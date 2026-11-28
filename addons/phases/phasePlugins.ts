import { CosmosGameState } from '@resources/types/cosmos';
import { SCENARIO_PACK } from '@autoload/contentPacks';
import { PhasePlugin, PhasePluginRegistry, PhaseTelemetryMetric } from '@scripts/core/PhasePluginRegistry';
import { evaluatePlanetArchetype, synthesizeMainAlien } from '@autoload/causalEngine';
import { solveJuliaAtmosphericPhysics } from '@scripts/physics/juliaPhysicsSolver';

function getSelectedWorld(state: CosmosGameState) {
  return (
    state.candidateWorlds.find((w) => w.id === state.phase2.selectedWorldType) ||
    state.candidateWorlds[3] ||
    state.candidateWorlds[0]
  );
}

export const phase1GenesisPlugin: PhasePlugin = {
  phaseId: 1,
  shortLabel: 'I · Genesis',
  title: 'Phase I · Cosmic Genesis',
  consoleTabLabel: 'Physics',
  visualMode: 'babylon_genesis_3d',
  isUnlocked: () => true,
  isArchiveLocked: (state) => state.phase1Locked,
  getLockHint: () => 'Available at Genesis start',
  getPresets: () => SCENARIO_PACK[1],
  getTelemetry: (state): PhaseTelemetryMetric[] => [
    {
      id: 'sun-mass',
      label: 'Sun',
      value: `${state.phase1.sunMassSolar.toFixed(2)} M☉`,
      tone: 'amber',
    },
    {
      id: 'sun-lum',
      label: 'Lum',
      value: `${state.phase1.sunLuminositySolar.toFixed(2)} L☉`,
      tone: 'slate',
    },
    {
      id: 'inflation',
      label: 'φ',
      value: state.phase1.inflationFieldPhi.toFixed(2),
      tone: 'slate',
    },
    {
      id: 'cp-asym',
      label: 'CP',
      value: `${(state.phase1.cpAsymmetry * 100).toFixed(0)}%`,
      tone: 'slate',
    },
    {
      id: 'entropy',
      label: 'Entropy',
      value: `${state.entropyIndex}%`,
      tone: 'rose',
    },
  ],
};

export const phase2OrbitsPlugin: PhasePlugin = {
  phaseId: 2,
  shortLabel: 'II · Orbits',
  title: 'Phase II · Orbits & Eye',
  consoleTabLabel: 'Planet',
  visualMode: 'scientific_charts',
  isUnlocked: (state) => state.maxUnlockedPhase >= 2,
  isArchiveLocked: (state) => state.phase2.worldLockedInStone,
  getLockHint: () => 'Execute a turn in Phase I to ignite your star and unlock Phase II',
  getPresets: () => SCENARIO_PACK[2],
  getTelemetry: (state): PhaseTelemetryMetric[] => {
    const world = getSelectedWorld(state);
    return [
      {
        id: 'orbit',
        label: 'Orbit',
        value: `#${world.orbitNumber} (${world.name.split(' ')[0]})`,
        tone: 'sky',
      },
      {
        id: 'pressure',
        label: 'P₀',
        value: `${state.phase2.atmosphericPhysics.surfacePressureBar} bar`,
        tone: 'slate',
      },
      {
        id: 'temp',
        label: 'T',
        value: `${state.phase2.atmosphericPhysics.surfaceTempC}°C`,
        tone: 'amber',
      },
      {
        id: 'eye',
        label: 'Eye',
        value: state.phase2.ocular.kokosjaSlepotaActive ? 'No Rods' : '3-Cone+Rods',
        tone: state.phase2.ocular.kokosjaSlepotaActive ? 'rose' : 'emerald',
      },
      {
        id: 'entropy',
        label: 'Entropy',
        value: `${state.entropyIndex}%`,
        tone: 'rose',
      },
    ];
  },
  onEnterPhase: (next) => {
    next.phase1Locked = true;
    if (!next.phase1.sunIgnited) {
      next.phase1.sunIgnited = true;
      next.phase1.starSpectralClass = `${next.phase1.sunMassSolar.toFixed(2)} M☉ Yellow G-Type Sun`;
    }
    return next;
  },
};

export const phase3ColonyPlugin: PhasePlugin = {
  phaseId: 3,
  shortLabel: 'III · Colony',
  title: 'Phase III · Voxel Colony',
  consoleTabLabel: 'Colony',
  visualMode: 'babylon_voxel_3d',
  isUnlocked: (state) => state.maxUnlockedPhase >= 3,
  isArchiveLocked: () => false,
  getLockHint: () =>
    'Execute a turn in Phase II to seed planetary chemistry and unlock Phase III',
  getPresets: () => SCENARIO_PACK[3],
  getTelemetry: (state): PhaseTelemetryMetric[] => [
    {
      id: 'ore',
      label: 'Ore',
      value: String(state.phase3.resources.stoneOre),
      tone: 'slate',
    },
    {
      id: 'trees',
      label: 'Trees',
      value: `${state.phase3.resources.treesRemainingOnIsland}%`,
      tone: 'emerald',
    },
    {
      id: 'doner',
      label: 'Döner',
      value: String(state.phase3.resources.donerKebabs),
      tone: 'amber',
    },
  ],
  onEnterPhase: (next) => {
    next.phase1Locked = true;
    next.phase2.worldLockedInStone = true;
    next.phase2.atmosphericPhysics = solveJuliaAtmosphericPhysics(
      next.phase1,
      next.phase2,
      next.candidateWorlds,
      next.phase3.climate.fossilFuelBurned
    );
    const evalRes = evaluatePlanetArchetype(next.phase2, next.phase3.climate.seaLevelY);
    next.phase2.emergentArchetype = evalRes.archetype;
    next.phase2.diagnosticAlerts = evalRes.alerts;
    next.mainAlien = synthesizeMainAlien(next.phase1, next.phase2);
    return next;
  },
};

export function createDefaultPhaseRegistry(): PhasePluginRegistry {
  return new PhasePluginRegistry()
    .register(phase1GenesisPlugin)
    .register(phase2OrbitsPlugin)
    .register(phase3ColonyPlugin);
}

export const phasePluginRegistry = createDefaultPhaseRegistry();
