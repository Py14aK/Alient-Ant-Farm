import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Matrix,
  Mesh,
  MeshBuilder,
  PointerEventTypes,
  Quaternion,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { AutonomousAgent, CosmosGameState } from '@resources/types/cosmos';
import { BabylonStageHandle, initializeBabylonEngine } from '@scripts/core/babylonEngine';
import { createColonySpriteTexture, createVoxelAtlasTexture } from './voxelTextures';

export interface BabylonInspectedEntity {
  title: string;
  subtitle: string;
  details: string;
}

export interface BabylonColonyEngineOptions {
  canvas: HTMLCanvasElement;
  getState: () => CosmosGameState;
  onInspectEntity: (info: BabylonInspectedEntity | null) => void;
}

const GRID_X = 20;
const GRID_Z = 20;
const GRID_Y = 8;
const MAX_VOXELS = GRID_X * GRID_Z * GRID_Y;
const WEATHER_COUNT = 220;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [1, 1, 1];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

function getSteppedCliffSurfaceY(x: number, z: number, sliceY: number): number {
  if (x >= 13) return Math.min(sliceY - 1, 5);
  if ((x === 11 || x === 12) && z >= 8 && z <= 11) return Math.min(sliceY - 1, 4);
  if (x <= 3 && z >= 5 && z <= 15) return Math.min(sliceY - 1, 2);
  return Math.min(sliceY - 1, 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Babylon.js 3D Engine Adapter for Phase III Voxel Ant-Farm Colony.
 * Built atop core `initializeBabylonEngine`, using ThinInstances for voxels
 * in 1 draw call and FixedTimestepLoop for deterministic simulation motion.
 */
export class BabylonColonyEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly getState: () => CosmosGameState;
  private readonly onInspectEntity: (info: BabylonInspectedEntity | null) => void;
  private readonly stage: BabylonStageHandle;
  private readonly isSoftwareGl: boolean;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;

  private readonly spriteCache = new Map<string, DynamicTexture>();
  private readonly structuresRoot: TransformNode;
  private readonly agentsRoot: TransformNode;
  private readonly harvestersRoot: TransformNode;

  private readonly voxelMaster: Mesh;
  private readonly voxelMatrices = new Float32Array(MAX_VOXELS * 16);
  private readonly voxelColors = new Float32Array(MAX_VOXELS * 4);

  private readonly seaLevelMesh: Mesh;
  private readonly starFieldMesh: Mesh;
  private readonly weatherMaster: Mesh;
  private readonly weatherMat: StandardMaterial;
  private readonly weatherPositions = new Float32Array(WEATHER_COUNT * 3);
  private readonly weatherMatrices = new Float32Array(WEATHER_COUNT * 16);

  private readonly arrowMeshes: Mesh[] = [];
  private readonly harvesters: TransformNode[] = [];
  private readonly agentNodes: Array<{ node: TransformNode; agent: AutonomousAgent }> = [];
  private readonly dynamicNodesToDispose: Array<TransformNode | Mesh> = [];

  private lastVoxelSignature = '';
  private disposed = false;

  constructor(options: BabylonColonyEngineOptions) {
    this.canvas = options.canvas;
    this.getState = options.getState;
    this.onInspectEntity = options.onInspectEntity;

    this.stage = initializeBabylonEngine({
      canvas: this.canvas,
      preservePixelArt: true,
      clearColor: new Color4(0.025, 0.038, 0.058, 1),
      enableFog: true,
      fogDensity: 0.0055,
      fixedHz: 30,
      softwareFrameIntervalMs: 140,
      observeResize: false,
    });
    this.isSoftwareGl = this.stage.isSoftwareGl;
    this.scene = this.stage.scene;

    // Tight 28-deg isometric-style RTS camera
    this.camera = new ArcRotateCamera(
      'colonyArcCam',
      Math.PI / 4,
      Math.PI / 3.05,
      44,
      new Vector3(0, -0.8, 0),
      this.scene
    );
    this.camera.fov = (28 * Math.PI) / 180;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 320;
    this.camera.lowerRadiusLimit = 12;
    this.camera.upperRadiusLimit = 85;
    this.camera.lowerBetaLimit = 0.2;
    this.camera.upperBetaLimit = Math.PI / 2.25;
    this.camera.inertia = this.isSoftwareGl ? 0 : 0.72;
    this.camera.attachControl(this.canvas, true);

    const hemi = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 1.45;
    hemi.diffuse = Color3.FromHexString('#F0F9FF');
    hemi.groundColor = Color3.FromHexString('#334155');

    const keyLight = new DirectionalLight(
      'keyLight',
      new Vector3(-0.55, -1.0, -0.48).normalize(),
      this.scene
    );
    keyLight.intensity = 1.95;
    keyLight.diffuse = Color3.FromHexString('#FFFBEB');

    const rimLight = new DirectionalLight(
      'rimLight',
      new Vector3(0.55, -0.65, 0.6).normalize(),
      this.scene
    );
    rimLight.intensity = 0.8;
    rimLight.diffuse = Color3.FromHexString('#BAE6FD');

    // Starfield via single-draw-call ThinInstances
    this.starFieldMesh = this.buildStarField();

    // Voxel terrain master mesh (ThinInstances)
    this.voxelMaster = MeshBuilder.CreateBox(
      'voxelMaster',
      { width: 0.98, height: 0.96, depth: 0.98 },
      this.scene
    );
    this.voxelMaster.isPickable = false;
    const voxelMat = new StandardMaterial('voxelAtlasMat', this.scene);
    voxelMat.diffuseTexture = createVoxelAtlasTexture(this.scene);
    voxelMat.specularColor = Color3.Black();
    voxelMat.emissiveColor = new Color3(0.14, 0.14, 0.16);
    this.voxelMaster.material = voxelMat;

    // Ocean / sea-level volume
    this.seaLevelMesh = MeshBuilder.CreateBox(
      'seaLevel',
      { width: GRID_X + 0.4, height: 1.0, depth: GRID_Z + 0.4 },
      this.scene
    );
    this.seaLevelMesh.position.set(-0.5, -1.8, -0.5);
    this.seaLevelMesh.isPickable = false;
    const seaMat = new StandardMaterial('seaMat', this.scene);
    seaMat.diffuseColor = Color3.FromHexString('#0044AA');
    seaMat.emissiveColor = Color3.FromHexString('#002266');
    seaMat.alpha = 0.62;
    seaMat.specularColor = Color3.Black();
    this.seaLevelMesh.material = seaMat;

    this.structuresRoot = new TransformNode('structuresRoot', this.scene);
    this.agentsRoot = new TransformNode('agentsRoot', this.scene);
    this.harvestersRoot = new TransformNode('harvestersRoot', this.scene);

    // 4 active mineral/vespene SCV harvesters
    for (let h = 0; h < 4; h++) {
      const scv = this.createBillboardUnitNode(
        'alien_colonist',
        '#F59E0B',
        '#38BDF8',
        '#00FF00',
        1.65,
        h < 3 ? 'MINING MINERALS' : 'HARVESTING GAS',
        this.harvestersRoot
      );
      this.harvesters.push(scv);
    }

    // Weather rain/ash thin-instanced particles
    this.weatherMaster = MeshBuilder.CreateBox(
      'weatherDropMaster',
      { width: 0.1, height: 0.34, depth: 0.1 },
      this.scene
    );
    this.weatherMaster.isPickable = false;
    this.weatherMat = new StandardMaterial('weatherMat', this.scene);
    this.weatherMat.emissiveColor = Color3.FromHexString('#38BDF8');
    this.weatherMat.disableLighting = true;
    this.weatherMat.alpha = 0.78;
    this.weatherMaster.material = this.weatherMat;
    for (let i = 0; i < WEATHER_COUNT; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 22;
      this.weatherPositions[i * 3 + 1] = Math.random() * 14;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }

    // Ballistic volley projectiles
    const arrowMat = new StandardMaterial('arrowMat', this.scene);
    arrowMat.emissiveColor = Color3.FromHexString('#00FFFF');
    arrowMat.disableLighting = true;
    for (let i = 0; i < 10; i++) {
      const arrow = MeshBuilder.CreateBox(
        `arrow-${i}`,
        { width: 0.12, height: 0.12, depth: 0.45 },
        this.scene
      );
      arrow.material = arrowMat;
      arrow.isPickable = false;
      arrow.setEnabled(false);
      this.arrowMeshes.push(arrow);
    }

    // Ray picking for units
    this.scene.onPointerObservable.add((pointerInfo) => {
      if (pointerInfo.type !== PointerEventTypes.POINTERDOWN) return;
      const pick = this.scene.pick(
        this.scene.pointerX,
        this.scene.pointerY,
        (mesh) => Boolean(mesh.metadata?.agent)
      );
      const ag = pick?.pickedMesh?.metadata?.agent as AutonomousAgent | undefined;
      if (ag) {
        this.onInspectEntity({
          title: ag.label,
          subtitle: `COLONY UNIT: ${ag.role.replace(/_/g, ' ').toUpperCase()} · ${ag.faction.toUpperCase()}`,
          details: `Order: ${ag.state.toUpperCase()} · HP: ${ag.hp}/${ag.maxHp} · Speed: ${ag.speed.toFixed(2)}${ag.statusEffect ? ` · [${ag.statusEffect}]` : ''}`,
        });
      }
    });

    this.stage.startLoop(
      (fixedDt, _tick, simTime) => {
        this.stepSimulation(fixedDt, simTime, this.getState());
      },
      () => {
        if (!this.lastVoxelSignature) {
          this.stepSimulation(
            this.stage.loop.fixedDtSec,
            this.stage.loop.getSnapshot().simTimeSec,
            this.getState()
          );
        }
      }
    );
  }

  private buildStarField(): Mesh {
    const starCount = 420;
    const starMaster = MeshBuilder.CreateBox('starMaster', { size: 0.42 }, this.scene);
    starMaster.isPickable = false;
    const starMat = new StandardMaterial('starMat', this.scene);
    starMat.emissiveColor = Color3.White();
    starMat.disableLighting = true;
    starMaster.material = starMat;

    const matrices = new Float32Array(starCount * 16);
    const colors = new Float32Array(starCount * 4);
    const tmpMat = Matrix.Identity();
    const tmpScale = Vector3.One();
    const tmpPos = Vector3.Zero();

    for (let i = 0; i < starCount; i++) {
      const r = 72 + Math.random() * 52;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      tmpPos.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
      Matrix.ComposeToRef(tmpScale, Quaternion.Identity(), tmpPos, tmpMat);
      tmpMat.copyToArray(matrices, i * 16);

      const brightness = 0.65 + Math.random() * 0.35;
      colors[i * 4] = brightness;
      colors[i * 4 + 1] = brightness;
      colors[i * 4 + 2] = 1;
      colors[i * 4 + 3] = 1;
    }

    starMaster.thinInstanceSetBuffer('matrix', matrices, 16, true);
    starMaster.thinInstanceSetBuffer('color', colors, 4, true);
    starMaster.thinInstanceCount = starCount;
    starMaster.thinInstanceRefreshBoundingInfo(true);
    return starMaster;
  }

  private createBillboardUnitNode(
    kind: string,
    primaryHex: string,
    secondaryHex: string,
    selectionHex: string,
    scaleSize: number,
    statusBadge: string | undefined,
    parent: TransformNode,
    agent?: AutonomousAgent
  ): TransformNode {
    const root = new TransformNode(`unit-${kind}`, this.scene);
    root.parent = parent;

    const ring = MeshBuilder.CreateTorus(
      'selRing',
      { diameter: scaleSize * 0.84, thickness: 0.055, tessellation: 20 },
      this.scene
    );
    ring.parent = root;
    ring.position.y = 0.06;
    ring.isPickable = false;
    const ringMat = new StandardMaterial('ringMat', this.scene);
    ringMat.emissiveColor = Color3.FromHexString(selectionHex);
    ringMat.disableLighting = true;
    ringMat.alpha = 0.9;
    ring.material = ringMat;

    const spritePlane = MeshBuilder.CreatePlane(
      'spritePlane',
      { size: scaleSize },
      this.scene
    );
    spritePlane.parent = root;
    spritePlane.position.y = scaleSize * 0.52;
    spritePlane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    spritePlane.isPickable = Boolean(agent);
    if (agent) {
      spritePlane.metadata = { agent };
    }

    const spriteTex = createColonySpriteTexture(
      this.scene,
      this.spriteCache,
      kind,
      primaryHex,
      secondaryHex,
      statusBadge
    );
    const spriteMat = new StandardMaterial('spriteMat', this.scene);
    spriteMat.diffuseTexture = spriteTex;
    spriteMat.emissiveTexture = spriteTex;
    spriteMat.useAlphaFromDiffuseTexture = true;
    spriteMat.disableLighting = true;
    spriteMat.backFaceCulling = false;
    spritePlane.material = spriteMat;

    return root;
  }

  private clearDynamicNodes(): void {
    for (const node of this.dynamicNodesToDispose) {
      node.dispose(false, true);
    }
    this.dynamicNodesToDispose.length = 0;
    this.agentNodes.length = 0;
  }

  private rebuildVoxelWorld(st: CosmosGameState): void {
    const p2 = st.phase2;
    const p3 = st.phase3;
    const sliceZ = Math.min(GRID_Z, Math.max(3, Math.round((p3.cutawaySliceZ / 24) * GRID_Z)));
    const sliceY = Math.min(GRID_Y, Math.max(2, Math.round((p3.cutawaySliceY / 10) * GRID_Y)));

    const hasDrought =
      p3.weather.precipitation === 'drought' ||
      p3.implementedFeatures.some((f) => f.voxelEffect === 'drought_heat');
    const hasRoad =
      p3.implementedFeatures.some((f) => f.voxelEffect === 'transit_road') ||
      p3.implementedFeatures.some((f) => f.voxelEffect === 'square_wheel_cart');
    const hasMud = p3.weather.mudCoverage >= 35 || p3.weather.precipitation === 'rain';
    const isVenus = p2.emergentArchetype === 'venusian_greenhouse';
    const isGreatFire = p2.greatFireActive || p2.emergentArchetype === 'great_fire_inferno';
    const densityScaleY = p2.densityG >= 1.75 ? 0.68 : p2.densityG <= 0.55 ? 1.22 : 1.0;

    const tmpMatrix = Matrix.Identity();
    const tmpScale = Vector3.One();
    const tmpPos = Vector3.Zero();

    let idx = 0;
    for (let x = 0; x < GRID_X; x++) {
      for (let z = 0; z < sliceZ; z++) {
        const surfaceY = getSteppedCliffSurfaceY(x, z, sliceY);

        for (let y = 0; y <= surfaceY; y++) {
          const isMainTunnel =
            (y === 1 && (Math.abs(x - 10) <= 1 || Math.abs(z - 10) <= 1)) ||
            (y === 2 && x >= 14 && x <= 17 && z >= 8 && z <= 12);

          if (isMainTunnel && z < sliceZ - 1 && x > 1 && x < GRID_X - 2) {
            if (y === 1 && (x + z) % 2 === 0) {
              tmpPos.set(x - GRID_X / 2, (y - 3) * densityScaleY, z - GRID_Z / 2);
              tmpScale.set(0.85, 0.35 * densityScaleY, 0.85);
              Matrix.ComposeToRef(tmpScale, Quaternion.Identity(), tmpPos, tmpMatrix);
              tmpMatrix.copyToArray(this.voxelMatrices, idx * 16);

              const [r, g, b] = hexToRgb('#6B21A8');
              this.voxelColors[idx * 4] = r;
              this.voxelColors[idx * 4 + 1] = g;
              this.voxelColors[idx * 4 + 2] = b;
              this.voxelColors[idx * 4 + 3] = 1;
              idx++;
            }
            continue;
          }

          tmpPos.set(x - GRID_X / 2, (y - 3) * densityScaleY, z - GRID_Z / 2);
          tmpScale.set(1, densityScaleY, 1);
          Matrix.ComposeToRef(tmpScale, Quaternion.Identity(), tmpPos, tmpMatrix);
          tmpMatrix.copyToArray(this.voxelMatrices, idx * 16);

          const isPolarIceTile =
            z <= 1 && x >= 14 && y === surfaceY && p3.climate.polarIceRemaining > 20;
          const isZergCreepAroundNexus =
            y === surfaceY && x >= 14 && x <= 17 && z >= 8 && z <= 12;

          let hex = '#6F5740';
          if (isPolarIceTile) {
            hex = '#E0F7FA';
          } else if (y === 0) {
            hex = '#3B302B';
          } else if (y < surfaceY) {
            hex = y % 2 === 0 ? '#7D5A3F' : '#654631';
          } else if ((x === 11 || x === 12) && z >= 8 && z <= 11) {
            hex = '#94A3B8';
          } else if (isZergCreepAroundNexus) {
            hex = (x + z) % 2 === 0 ? '#7E22CE' : '#6B21A8';
          } else if (hasRoad && (z === 9 || z === 10)) {
            hex = '#64748B';
          } else if (hasMud && x >= 5 && x <= 11 && z >= 6 && z <= 13) {
            hex = '#5C3D2E';
          } else if (x >= 13) {
            hex = isVenus ? '#EAB308' : (x + z) % 2 === 0 ? '#B57F52' : '#9E6D45';
          } else if (hasDrought || isGreatFire) {
            hex = (x + z) % 3 === 0 ? '#DC2626' : '#B45309';
          } else {
            hex = (x + z) % 2 === 0 ? '#5C7A46' : '#6F5740';
          }

          const [r, g, b] = hexToRgb(hex);
          this.voxelColors[idx * 4] = r;
          this.voxelColors[idx * 4 + 1] = g;
          this.voxelColors[idx * 4 + 2] = b;
          this.voxelColors[idx * 4 + 3] = 1;
          idx++;
        }
      }
    }

    this.voxelMaster.thinInstanceSetBuffer('matrix', this.voxelMatrices, 16, false);
    this.voxelMaster.thinInstanceSetBuffer('color', this.voxelColors, 4, false);
    this.voxelMaster.thinInstanceCount = idx;
    this.voxelMaster.thinInstanceRefreshBoundingInfo(true);

    const waterSurfaceY = (-1.6 + (p3.climate.seaLevelY - 1.0) * 0.95) * densityScaleY;
    this.seaLevelMesh.position.y = waterSurfaceY;

    this.clearDynamicNodes();

    const highGroundY = (5 - 3 + 0.5) * densityScaleY;
    const lowGroundY = (3 - 3 + 0.5) * densityScaleY;

    const nexus = this.createBillboardUnitNode(
      'command_nexus',
      st.mainAlien.primaryColorHex,
      st.mainAlien.secondaryColorHex,
      '#00FF00',
      3.2,
      'COMMAND CENTER',
      this.structuresRoot
    );
    nexus.position.set(15.5 - GRID_X / 2, highGroundY, 10 - GRID_Z / 2);
    this.dynamicNodesToDispose.push(nexus);

    const expNexus = this.createBillboardUnitNode(
      'command_nexus',
      '#38BDF8',
      '#F59E0B',
      '#00FF00',
      2.6,
      'NATURAL EXPANSION',
      this.structuresRoot
    );
    expNexus.position.set(6.5 - GRID_X / 2, lowGroundY, 7.5 - GRID_Z / 2);
    this.dynamicNodesToDispose.push(expNexus);

    [
      [18, 6],
      [18.5, 7.5],
      [18.5, 9],
      [18, 10.5],
      [5, 4],
      [6.5, 3.8],
      [8, 4],
    ].forEach(([mx, mz]) => {
      const my = mx >= 13 ? highGroundY : lowGroundY;
      const minNode = this.createBillboardUnitNode(
        'mineral_patch',
        '#00CCFF',
        '#FFFFFF',
        '#00CCFF',
        1.75,
        'MINERALS 1500',
        this.structuresRoot
      );
      minNode.position.set(mx - GRID_X / 2, my, mz - GRID_Z / 2);
      this.dynamicNodesToDispose.push(minNode);
    });

    [
      [16.5, 13.8, highGroundY],
      [4.5, 8.5, lowGroundY],
    ].forEach(([gx, gz, gy]) => {
      const geyser = this.createBillboardUnitNode(
        'vespene_geyser',
        '#00FF00',
        '#15803D',
        '#00FF00',
        2.1,
        'VESPENE GEYSER',
        this.structuresRoot
      );
      geyser.position.set(gx - GRID_X / 2, gy, gz - GRID_Z / 2);
      this.dynamicNodesToDispose.push(geyser);
    });

    const hutMelted = p3.implementedFeatures.some(
      (f) => f.voxelEffect === 'mud_leaf_hut' && f.status === 'loophole_quirk'
    );
    const hutNode = this.createBillboardUnitNode(
      hutMelted ? 'melted_mud_hut' : 'mud_leaf_hut',
      '#78350F',
      '#22C55E',
      hutMelted ? '#FF2222' : '#00FF00',
      2.0,
      hutMelted ? 'MELTED BUNKER!' : 'MUD-LEAF BUNKER',
      this.structuresRoot
    );
    hutNode.position.set(9 - GRID_X / 2, lowGroundY, 12.5 - GRID_Z / 2);
    this.dynamicNodesToDispose.push(hutNode);

    const donerNode = this.createBillboardUnitNode(
      'doner_automaton',
      '#EF4444',
      '#F59E0B',
      '#FFAA00',
      2.15,
      'STEAM DÖNER DEPOT',
      this.structuresRoot
    );
    donerNode.position.set(14 - GRID_X / 2, highGroundY, 12.5 - GRID_Z / 2);
    this.dynamicNodesToDispose.push(donerNode);

    p3.agents.slice(0, 26).forEach((ag) => {
      const selColor =
        ag.faction === 'player1'
          ? '#00FF00'
          : ag.faction === 'player2'
            ? '#00CCFF'
            : ag.faction === 'entropy'
              ? '#FF2222'
              : '#00FF00';

      const scale =
        ag.role === 'sky_whale'
          ? 2.7
          : ag.role === 'square_wheel_wagon'
            ? 2.05
            : 1.75;

      const unitNode = this.createBillboardUnitNode(
        ag.role,
        st.mainAlien.primaryColorHex,
        st.mainAlien.secondaryColorHex,
        selColor,
        scale,
        ag.label,
        this.agentsRoot,
        ag
      );
      this.dynamicNodesToDispose.push(unitNode);
      this.agentNodes.push({ node: unitNode, agent: ag });
    });
  }

  private stepSimulation(fixedDt: number, elapsed: number, st: CosmosGameState): void {
    this.starFieldMesh.setEnabled(!st.phase2.ocular.kokosjaSlepotaActive);

    const sig = [
      st.globalTurn,
      st.phase,
      st.phase3.cutawaySliceZ,
      st.phase3.cutawaySliceY,
      st.phase3.implementedFeatures.length,
      st.phase3.weather.precipitation,
      st.phase2.densityG,
      st.phase3.resources.treesRemainingOnIsland,
      st.phase3.climate.seaLevelY,
      st.phase3.climate.polarIceRemaining,
    ].join('-');

    if (sig !== this.lastVoxelSignature) {
      this.lastVoxelSignature = sig;
      this.rebuildVoxelWorld(st);
    }

    const densityScaleY =
      st.phase2.densityG >= 1.75 ? 0.68 : st.phase2.densityG <= 0.55 ? 1.22 : 1.0;
    const highGroundY = (5 - 3 + 0.55) * densityScaleY;

    // 1. Harvester shuttles
    this.harvesters.forEach((scv, hIdx) => {
      const cycle = (Math.sin(elapsed * 2.4 + hIdx * 1.6) + 1) * 0.5;
      if (hIdx < 3) {
        const hx = lerp(15.5, 18.2, cycle) - GRID_X / 2;
        const hz = lerp(10, 6.5 + hIdx * 1.5, cycle) - GRID_Z / 2;
        scv.position.set(hx, highGroundY, hz);
      } else {
        const hx = lerp(15.5, 16.5, cycle) - GRID_X / 2;
        const hz = lerp(10, 13.8, cycle) - GRID_Z / 2;
        scv.position.set(hx, highGroundY, hz);
      }
    });

    // 2. Autonomous units
    this.agentNodes.forEach(({ node, agent }, i) => {
      const isSquareWheel = agent.role === 'square_wheel_wagon' && agent.speed < 0.6;
      const speedMod =
        agent.role === 'orc_raider' && st.phase3.weather.mudCoverage >= 35 ? 0.4 : 1.0;
      const offset = Math.sin(elapsed * 2.0 * agent.speed * speedMod + i * 1.7) * 2.5;

      const gx =
        agent.x -
        GRID_X / 2 +
        (agent.role === 'square_wheel_wagon' ? offset * 1.3 : offset * 0.55);
      const gz =
        agent.z -
        GRID_Z / 2 +
        (agent.role === 'square_wheel_wagon' ? 0 : Math.cos(elapsed * 1.4 + i) * 0.85);

      const hopY = isSquareWheel ? Math.abs(Math.sin(elapsed * 9 + i)) * 0.32 : 0;

      const gy =
        agent.role === 'sky_whale'
          ? (4.6 + Math.sin(elapsed * 1.6 + i) * 0.45) * densityScaleY
          : agent.role === 'tunnel_digger'
            ? -1.4 * densityScaleY
            : agent.role === 'elven_archer' || gx >= 3
              ? 2.5 * densityScaleY + hopY
              : 0.55 * densityScaleY + hopY;

      node.position.set(gx, gy, gz);
    });

    // 3. Ballistic projectiles
    const archersActive = st.phase3.agents.some((a) => a.role === 'elven_archer');
    const windScatter = (st.phase3.weather.arrowScatterPenalty / 100) * 3.2;
    const highGDrop = st.phase2.densityG >= 1.65 ? 0.55 : 1.0;

    this.arrowMeshes.forEach((arrow, idx) => {
      if (!archersActive) {
        arrow.setEnabled(false);
        return;
      }
      arrow.setEnabled(true);
      const t = (elapsed * 1.1 + idx * 0.1) % 1;
      const startX = 3.5;
      const endX = startX - 8.5 * highGDrop;
      const curX = lerp(startX, endX, t);
      const curY =
        2.8 * densityScaleY * (1 - t) +
        0.8 * densityScaleY * t +
        Math.sin(t * Math.PI) * (2.2 * highGDrop);
      const curZ = -3 + (idx % 5) * 1.5 + Math.sin(idx * 4 + elapsed) * windScatter * t;

      arrow.position.set(curX, curY, curZ);
      arrow.lookAt(new Vector3(endX, 0.8, curZ + windScatter));
    });

    // 4. Weather particles (ThinInstances)
    const precip = st.phase3.weather.precipitation;
    const weatherActive = precip !== 'none' || st.phase2.greatFireActive;
    this.weatherMaster.setEnabled(weatherActive);
    if (weatherActive) {
      this.weatherMat.emissiveColor = Color3.FromHexString(
        st.phase2.greatFireActive
          ? '#EF4444'
          : precip === 'acid_rain'
            ? '#EAB308'
            : precip === 'drought'
              ? '#D97706'
              : '#38BDF8'
      );
      const windX = (st.phase3.weather.windSpeed / 100) * 6.0;
      const tmpMatrix = Matrix.Identity();
      const tmpScale = Vector3.One();
      const tmpPos = Vector3.Zero();

      for (let i = 0; i < WEATHER_COUNT; i++) {
        let px = this.weatherPositions[i * 3] + fixedDt * windX;
        let py =
          this.weatherPositions[i * 3 + 1] - fixedDt * (precip === 'drought' ? 1.5 : 9.5);
        const pz = this.weatherPositions[i * 3 + 2];

        if (py < -2) {
          py = 12;
          px = (Math.random() - 0.5) * 20;
        }
        if (px > 11) px = -11;

        this.weatherPositions[i * 3] = px;
        this.weatherPositions[i * 3 + 1] = py;
        tmpPos.set(px, py, pz);
        Matrix.ComposeToRef(tmpScale, Quaternion.Identity(), tmpPos, tmpMatrix);
        tmpMatrix.copyToArray(this.weatherMatrices, i * 16);
      }

      this.weatherMaster.thinInstanceSetBuffer('matrix', this.weatherMatrices, 16, false);
      this.weatherMaster.thinInstanceCount = WEATHER_COUNT;
    }
  }

  public resize(): void {
    if (this.disposed) return;
    this.stage.resize();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearDynamicNodes();
    this.spriteCache.forEach((tex) => tex.dispose());
    this.spriteCache.clear();
    this.stage.dispose();
  }
}
