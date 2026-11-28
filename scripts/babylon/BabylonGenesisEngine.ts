import {
  ArcRotateCamera,
  Color3,
  Color4,
  HemisphericLight,
  Matrix,
  Mesh,
  MeshBuilder,
  PointLight,
  Quaternion,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { CosmosGameState } from '@resources/types/cosmos';
import { computeGoldilocksBoundsAU } from '@scripts/physics/juliaPhysicsSolver';
import { BabylonStageHandle, initializeBabylonEngine } from '@scripts/core/babylonEngine';

export interface BabylonGenesisEngineOptions {
  canvas: HTMLCanvasElement;
  getState: () => CosmosGameState;
}

interface NebulaParticleSeed {
  radius: number;
  angle: number;
  heightOffset: number;
  speedMul: number;
  scale: number;
  colorTone: 'amber' | 'cyan' | 'violet' | 'white';
}

const NEBULA_PARTICLE_COUNT = 380;

/**
 * Babylon.js 3D Primordial Nebula & Stellar Ignition Forge for Phase I.
 * Built atop core `initializeBabylonEngine`, visualizing Cosmic Inflation (φ),
 * SU(3) quark confinement, Arrow of Time dynamics, Star Ignition, and
 * Goldilocks habitable boundary scaling in real time.
 */
export class BabylonGenesisEngine {
  private readonly stage: BabylonStageHandle;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly getState: () => CosmosGameState;

  private readonly coreLight: PointLight;
  private readonly nebulaMaster: Mesh;
  private readonly nebulaMatrices = new Float32Array(NEBULA_PARTICLE_COUNT * 16);
  private readonly nebulaColors = new Float32Array(NEBULA_PARTICLE_COUNT * 4);
  private readonly seeds: NebulaParticleSeed[] = [];

  private readonly starCore: Mesh;
  private readonly starCoreMat: StandardMaterial;
  private readonly coronaRing: Mesh;
  private readonly coronaMat: StandardMaterial;
  private readonly su3Ring: Mesh;
  private readonly su3Mat: StandardMaterial;
  private readonly goldilocksHalo: Mesh;
  private readonly goldilocksMat: StandardMaterial;
  private readonly orbitalRoot: TransformNode;

  private disposed = false;
  private initializedFrame = false;

  constructor(options: BabylonGenesisEngineOptions) {
    this.getState = options.getState;

    this.stage = initializeBabylonEngine({
      canvas: options.canvas,
      preservePixelArt: false,
      antialias: true,
      clearColor: new Color4(0.02, 0.032, 0.052, 1),
      enableFog: true,
      fogDensity: 0.006,
      fixedHz: 30,
      softwareFrameIntervalMs: 130,
      observeResize: true,
    });

    this.scene = this.stage.scene;

    this.camera = new ArcRotateCamera(
      'genesisArcCam',
      Math.PI / 4,
      Math.PI / 2.9,
      26,
      Vector3.Zero(),
      this.scene
    );
    this.camera.fov = (36 * Math.PI) / 180;
    this.camera.minZ = 0.1;
    this.camera.maxZ = 200;
    this.camera.lowerRadiusLimit = 10;
    this.camera.upperRadiusLimit = 52;
    this.camera.lowerBetaLimit = 0.25;
    this.camera.upperBetaLimit = Math.PI / 2.05;
    this.camera.inertia = this.stage.isSoftwareGl ? 0 : 0.72;
    this.camera.attachControl(options.canvas, true);

    const hemi = new HemisphericLight('genesisHemi', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.9;
    hemi.diffuse = Color3.FromHexString('#CBD5E1');
    hemi.groundColor = Color3.FromHexString('#0F172A');

    this.coreLight = new PointLight('stellarCoreLight', Vector3.Zero(), this.scene);
    this.coreLight.intensity = 1.4;
    this.coreLight.diffuse = Color3.FromHexString('#F59E0B');

    this.orbitalRoot = new TransformNode('genesisOrbitalRoot', this.scene);

    // 1. Protostellar / Ignited Star Core
    this.starCore = MeshBuilder.CreateSphere(
      'starCore',
      { diameter: 2.2, segments: 20 },
      this.scene
    );
    this.starCore.parent = this.orbitalRoot;
    this.starCoreMat = new StandardMaterial('starCoreMat', this.scene);
    this.starCoreMat.emissiveColor = Color3.FromHexString('#92400E');
    this.starCoreMat.diffuseColor = Color3.FromHexString('#F59E0B');
    this.starCoreMat.specularColor = Color3.Black();
    this.starCore.material = this.starCoreMat;

    // 2. Solar Corona / Inflation Shockwave Ring
    this.coronaRing = MeshBuilder.CreateTorus(
      'coronaRing',
      { diameter: 3.8, thickness: 0.09, tessellation: 48 },
      this.scene
    );
    this.coronaRing.parent = this.orbitalRoot;
    this.coronaMat = new StandardMaterial('coronaMat', this.scene);
    this.coronaMat.emissiveColor = Color3.FromHexString('#F59E0B');
    this.coronaMat.disableLighting = true;
    this.coronaMat.alpha = 0.5;
    this.coronaRing.material = this.coronaMat;

    // 3. SU(3) Strong Coupling Quark Confinement Ring (tilted)
    this.su3Ring = MeshBuilder.CreateTorus(
      'su3Ring',
      { diameter: 5.4, thickness: 0.06, tessellation: 48 },
      this.scene
    );
    this.su3Ring.parent = this.orbitalRoot;
    this.su3Ring.rotation.x = Math.PI / 5;
    this.su3Mat = new StandardMaterial('su3Mat', this.scene);
    this.su3Mat.emissiveColor = Color3.FromHexString('#38BDF8');
    this.su3Mat.disableLighting = true;
    this.su3Mat.alpha = 0.45;
    this.su3Ring.material = this.su3Mat;

    // 4. Projected Goldilocks Habitable Zone Ring (scales with sqrt(L))
    this.goldilocksHalo = MeshBuilder.CreateTorus(
      'goldilocksHalo',
      { diameter: 11.2, thickness: 0.14, tessellation: 64 },
      this.scene
    );
    this.goldilocksHalo.parent = this.orbitalRoot;
    this.goldilocksMat = new StandardMaterial('goldilocksMat', this.scene);
    this.goldilocksMat.emissiveColor = Color3.FromHexString('#10B981');
    this.goldilocksMat.disableLighting = true;
    this.goldilocksMat.alpha = 0.28;
    this.goldilocksHalo.material = this.goldilocksMat;

    // 5. Thin-Instanced Primordial Nebula & Quark-Gluon Cloud
    this.nebulaMaster = MeshBuilder.CreateBox(
      'nebulaParticleMaster',
      { size: 0.15 },
      this.scene
    );
    this.nebulaMaster.isPickable = false;
    const nebulaMat = new StandardMaterial('nebulaParticleMat', this.scene);
    nebulaMat.emissiveColor = Color3.White();
    nebulaMat.disableLighting = true;
    this.nebulaMaster.material = nebulaMat;

    for (let i = 0; i < NEBULA_PARTICLE_COUNT; i++) {
      const band = i % 4;
      const radius =
        band === 0
          ? 2.2 + Math.random() * 2.5
          : band === 1
            ? 4.0 + Math.random() * 4.5
            : 5.5 + Math.random() * 6.5;
      const colorTone: NebulaParticleSeed['colorTone'] =
        i % 7 === 0 ? 'white' : i % 3 === 0 ? 'cyan' : i % 5 === 0 ? 'violet' : 'amber';
      this.seeds.push({
        radius,
        angle: Math.random() * Math.PI * 2,
        heightOffset: (Math.random() - 0.5) * (band === 0 ? 1.8 : 3.2),
        speedMul: 0.4 + Math.random() * 0.9,
        scale: 0.55 + Math.random() * 1.15,
        colorTone,
      });
    }

    this.stage.startLoop(
      (fixedDt, _tick, simTime) => {
        this.stepSimulation(fixedDt, simTime, this.getState());
      },
      () => {
        if (!this.initializedFrame) {
          this.stepSimulation(
            this.stage.loop.fixedDtSec,
            this.stage.loop.getSnapshot().simTimeSec,
            this.getState()
          );
        }
      }
    );
  }

  private stepSimulation(_fixedDt: number, elapsed: number, st: CosmosGameState): void {
    this.initializedFrame = true;
    const p1 = st.phase1;
    const bounds = computeGoldilocksBoundsAU(p1.sunMassSolar);
    const starColor = Color3.FromHexString(p1.starColorHex || '#F59E0B');

    // Time Arrow controls orbital direction & oscillation character
    const timeDir =
      p1.timeArrow === 'reversible_echo'
        ? Math.sin(elapsed * 0.85)
        : p1.timeArrow === 'dilated'
          ? 0.25
          : 1.0;

    // 1. Stellar Core state (protostellar pulse vs ignited main-sequence fusion)
    const massScale = Math.max(0.7, Math.min(1.85, Math.pow(p1.sunMassSolar, 0.35)));
    const pulse = p1.sunIgnited
      ? 1 + Math.sin(elapsed * 3.4) * 0.035
      : 0.62 + Math.sin(elapsed * 1.8) * 0.07;

    this.starCore.scaling.setAll(massScale * pulse);
    if (p1.sunIgnited) {
      this.starCoreMat.emissiveColor = starColor.scale(0.95);
      this.starCoreMat.diffuseColor = starColor;
      this.coreLight.diffuse = starColor;
      this.coreLight.intensity = 2.6;
    } else {
      this.starCoreMat.emissiveColor = Color3.FromHexString('#78350F');
      this.starCoreMat.diffuseColor = Color3.FromHexString('#D97706');
      this.coreLight.diffuse = Color3.FromHexString('#D97706');
      this.coreLight.intensity = 1.1;
    }

    // 2. Corona & SU(3) Confinement Rings
    const phiExpand = 0.8 + (p1.inflationFieldPhi - 0.5) * 0.25;
    this.coronaRing.scaling.setAll(massScale * (p1.sunIgnited ? 1.25 : 0.92));
    this.coronaRing.rotation.y += 0.014 * timeDir;
    this.coronaRing.rotation.z = Math.sin(elapsed * 0.7) * 0.14;
    this.coronaMat.emissiveColor = starColor;
    this.coronaMat.alpha = p1.sunIgnited ? 0.75 : 0.35;

    const su3Scale = 0.85 + (p1.su3StrongCoupling - 0.5) * 0.3;
    this.su3Ring.scaling.setAll(su3Scale);
    this.su3Ring.rotation.y -= 0.018 * timeDir;
    this.su3Ring.rotation.x = Math.PI / 5 + Math.cos(elapsed * 0.6) * 0.12;
    this.su3Mat.alpha = p1.sunIgnited ? 0.65 : 0.42;

    // 3. Projected Goldilocks Habitable Ring (radius proportional to optimalAU)
    const goldScale = Math.max(0.65, Math.min(1.65, bounds.optimalAU / 16.5));
    this.goldilocksHalo.scaling.set(goldScale, 1, goldScale);
    this.goldilocksMat.alpha = p1.sunIgnited ? 0.62 : 0.22;

    // 4. Thin-Instanced Nebula & Protoplanetary Disk
    const collapseRatio = p1.sunIgnited ? 0.82 : 1.0 + (phiExpand - 1.0) * 0.22;
    const diskFlatten = p1.sunIgnited ? 0.34 : 1.0;
    const densityBoost = 0.55 + (p1.molecularCloudDensity / 100) * 0.75;

    const tmpMatrix = Matrix.Identity();
    const tmpScale = Vector3.One();
    const tmpPos = Vector3.Zero();

    for (let i = 0; i < NEBULA_PARTICLE_COUNT; i++) {
      const s = this.seeds[i];
      const orbitRate =
        (elapsed * 0.45 * s.speedMul * (p1.sunIgnited ? 1.25 : 0.6)) /
        Math.sqrt(Math.max(1.2, s.radius));
      const curAngle =
        p1.timeArrow === 'reversible_echo'
          ? s.angle + Math.sin(elapsed * 0.85 * s.speedMul) * 1.4
          : s.angle + orbitRate * (p1.timeArrow === 'dilated' ? 0.32 : 1.0);

      const radialBreath =
        p1.timeArrow === 'reversible_echo'
          ? 1 + Math.sin(elapsed * 1.6 + i) * 0.14
          : 1 + Math.sin(elapsed * 0.9 + s.angle) * 0.04;

      const r = s.radius * collapseRatio * radialBreath;
      const y = s.heightOffset * diskFlatten * Math.cos(elapsed * 0.5 + s.angle);

      tmpPos.set(Math.cos(curAngle) * r, y, Math.sin(curAngle) * r);
      const pScale = s.scale * densityBoost * (p1.sunIgnited ? 0.85 : 1.0);
      tmpScale.set(pScale, pScale, pScale);
      Matrix.ComposeToRef(tmpScale, Quaternion.Identity(), tmpPos, tmpMatrix);
      tmpMatrix.copyToArray(this.nebulaMatrices, i * 16);

      // Tint particles from nebula tones + active star color
      let cr = starColor.r;
      let cg = starColor.g;
      let cb = starColor.b;
      if (s.colorTone === 'cyan') {
        cr = 0.22;
        cg = 0.74;
        cb = 0.97;
      } else if (s.colorTone === 'violet') {
        cr = 0.66;
        cg = 0.48;
        cb = 0.96;
      } else if (s.colorTone === 'white') {
        cr = 0.92;
        cg = 0.95;
        cb = 1.0;
      }
      this.nebulaColors[i * 4] = cr;
      this.nebulaColors[i * 4 + 1] = cg;
      this.nebulaColors[i * 4 + 2] = cb;
      this.nebulaColors[i * 4 + 3] = 1;
    }

    this.nebulaMaster.thinInstanceSetBuffer('matrix', this.nebulaMatrices, 16, false);
    this.nebulaMaster.thinInstanceSetBuffer('color', this.nebulaColors, 4, false);
    this.nebulaMaster.thinInstanceCount = NEBULA_PARTICLE_COUNT;
    this.nebulaMaster.thinInstanceRefreshBoundingInfo(true);
  }

  public resetView(): void {
    if (this.disposed) return;
    this.camera.alpha = Math.PI / 4;
    this.camera.beta = Math.PI / 2.9;
    this.camera.radius = 26;
    this.camera.target.set(0, 0, 0);
  }

  public resize(): void {
    if (this.disposed) return;
    this.stage.resize();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stage.dispose();
  }
}
