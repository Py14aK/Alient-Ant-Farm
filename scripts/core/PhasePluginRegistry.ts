import { CosmicPhase, CosmosGameState } from '@resources/types/cosmos';
import { PromptInspirationPreset } from '@autoload/contentPacks';

export interface PhaseTelemetryMetric {
  id: string;
  label: string;
  value: string;
  tone: 'amber' | 'sky' | 'emerald' | 'rose' | 'slate';
}

export interface PhasePlugin {
  readonly phaseId: CosmicPhase;
  readonly shortLabel: string;
  readonly title: string;
  readonly consoleTabLabel: string;
  readonly visualMode: 'babylon_genesis_3d' | 'scientific_charts' | 'babylon_voxel_3d';
  isUnlocked(state: CosmosGameState): boolean;
  isArchiveLocked(state: CosmosGameState): boolean;
  getLockHint(state: CosmosGameState): string;
  getPresets(state: CosmosGameState): PromptInspirationPreset[];
  getTelemetry(state: CosmosGameState): PhaseTelemetryMetric[];
  onEnterPhase?(state: CosmosGameState): CosmosGameState;
}

/**
 * Modular registry for separable cosmic phase plugins (Phase I, II, III).
 * Keeps phase gating, telemetry extraction, and transition hooks decoupled from UI components.
 */
export class PhasePluginRegistry {
  private readonly plugins = new Map<CosmicPhase, PhasePlugin>();

  public register(plugin: PhasePlugin): this {
    this.plugins.set(plugin.phaseId, plugin);
    return this;
  }

  public get(phaseId: CosmicPhase): PhasePlugin {
    const plugin = this.plugins.get(phaseId);
    if (!plugin) {
      throw new Error(`Phase plugin ${phaseId} is not registered.`);
    }
    return plugin;
  }

  public list(): PhasePlugin[] {
    return ([1, 2, 3] as CosmicPhase[])
      .map((id) => this.plugins.get(id))
      .filter((p): p is PhasePlugin => Boolean(p));
  }

  public canUnlockPhase(state: CosmosGameState, targetPhase: CosmicPhase): boolean {
    const plugin = this.get(targetPhase);
    return targetPhase <= state.maxUnlockedPhase && plugin.isUnlocked(state);
  }

  public isArchiveLocked(state: CosmosGameState, phaseId: CosmicPhase): boolean {
    return this.get(phaseId).isArchiveLocked(state);
  }

  public transitionToPhase(
    state: CosmosGameState,
    targetPhase: CosmicPhase
  ): CosmosGameState {
    if (!this.canUnlockPhase(state, targetPhase)) {
      return state;
    }
    const next: CosmosGameState = JSON.parse(JSON.stringify(state));
    next.phase = targetPhase;
    next.phaseTransitionBanner = null;
    const plugin = this.get(targetPhase);
    return plugin.onEnterPhase ? plugin.onEnterPhase(next) : next;
  }
}
