import test from 'node:test';
import assert from 'node:assert/strict';
import { FixedTimestepLoop } from '@scripts/core/FixedTimestepLoop';
import {
  LOOPHOLE_RULE_PACK,
  SCENARIO_PACK,
  WORLD_PACK,
  validateLoopholeRulesPack,
  validateScenariosPack,
  validateWorldsPack,
} from '@autoload/contentPacks';
import { phasePluginRegistry } from '@addons/phases/phasePlugins';
import {
  applyDeterministicAndAiWeave,
  createInitialCosmosState,
} from '@autoload/causalEngine';
import {
  createBabylonConfigDefaults,
  detectSoftwareWebGL,
} from '@scripts/core/babylonEngine';

test('FixedTimestepLoop advances deterministic ticks and clamps spiral-of-death deltas', () => {
  const loop = new FixedTimestepLoop(30, 0.1, 4);
  let steps = 0;

  // 0.05s at 30Hz (fixedDt = 1/30 ~ 0.0333s) -> 1 fixed step
  const res1 = loop.step(0.05, () => {
    steps += 1;
  });
  assert.equal(res1.ticksExecuted, 1);
  assert.equal(steps, 1);

  // Giant lag spike 5.0s should clamp to maxDeltaSec (0.1s) and maxStepsPerFrame (4)
  const res2 = loop.step(5.0, () => {
    steps += 1;
  });
  assert.ok(res2.ticksExecuted <= 4);
  assert.ok(res2.alpha >= 0 && res2.alpha <= 1);

  loop.reset();
  assert.equal(loop.getSnapshot().tickCount, 0);
});

test('JSON content packs load and validate worlds, scenarios, and loophole rules', () => {
  assert.equal(WORLD_PACK.length, 6);
  assert.ok(SCENARIO_PACK[1].length >= 2);
  assert.ok(SCENARIO_PACK[2].length >= 3);
  assert.ok(SCENARIO_PACK[3].length >= 5);
  assert.ok(LOOPHOLE_RULE_PACK.length >= 6);

  assert.throws(() => validateWorldsPack([]), /Invalid worlds\.json/);
  assert.throws(() => validateScenariosPack({}), /Invalid scenarios\.json/);
  assert.throws(() => validateLoopholeRulesPack([]), /Invalid loopholeRules\.json/);
});

test('PhasePluginRegistry enforces strict sequential unlock (Phase I -> II -> III) and archive locks', () => {
  let state = createInitialCosmosState();

  assert.equal(state.phase, 1);
  assert.equal(state.maxUnlockedPhase, 1);
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 1), true);
  assert.equal(phasePluginRegistry.get(1).visualMode, 'babylon_genesis_3d');
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 2), false);
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 3), false);

  // Attempting to skip directly to Phase 2 or 3 must be ignored
  const blocked = phasePluginRegistry.transitionToPhase(state, 2);
  assert.equal(blocked.phase, 1);

  // Execute Phase I turn -> unlocks Phase II without auto-jumping
  const p1Preset = SCENARIO_PACK[1][0];
  state = applyDeterministicAndAiWeave(
    state,
    p1Preset.p1Active,
    p1Preset.p1Passive,
    p1Preset.p2Active,
    p1Preset.p2Passive,
    null,
    'both'
  );
  assert.equal(state.phase, 1);
  assert.equal(state.maxUnlockedPhase, 2);
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 2), true);
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 3), false);

  // Advance to Phase II -> locks Phase I in Read-Only Archive
  state = phasePluginRegistry.transitionToPhase(state, 2);
  assert.equal(state.phase, 2);
  assert.equal(phasePluginRegistry.isArchiveLocked(state, 1), true);
  assert.equal(phasePluginRegistry.isArchiveLocked(state, 2), false);

  // Execute Phase II default preset ("without Kokošja Slepota") -> keeps rods active
  const p2HealthyPreset = SCENARIO_PACK[2][0];
  const healthyPhase2 = applyDeterministicAndAiWeave(
    state,
    p2HealthyPreset.p1Active,
    p2HealthyPreset.p1Passive,
    p2HealthyPreset.p2Active,
    p2HealthyPreset.p2Passive,
    null,
    'both'
  );
  assert.equal(healthyPhase2.phase2.ocular.rodsPresent, true);
  assert.equal(healthyPhase2.phase2.ocular.kokosjaSlepotaActive, false);

  // Execute Phase II turn (with Kokošja Slepota preset) -> unlocks Phase III
  const p2Preset = SCENARIO_PACK[2][1];
  state = applyDeterministicAndAiWeave(
    state,
    p2Preset.p1Active,
    p2Preset.p1Passive,
    p2Preset.p2Active,
    p2Preset.p2Passive,
    null,
    'both'
  );
  assert.equal(state.phase, 2);
  assert.equal(state.maxUnlockedPhase, 3);
  assert.equal(state.phase2.ocular.kokosjaSlepotaActive, true);
  assert.equal(phasePluginRegistry.canUnlockPhase(state, 3), true);

  // Advance to Phase III -> locks Phase II world in stone and enters Babylon voxel stage
  state = phasePluginRegistry.transitionToPhase(state, 3);
  assert.equal(state.phase, 3);
  assert.equal(phasePluginRegistry.isArchiveLocked(state, 2), true);
  assert.equal(phasePluginRegistry.get(3).visualMode, 'babylon_voxel_3d');

  // Execute Phase III wheel loophole turn -> spawns square-wheel wagon
  const p3Preset = SCENARIO_PACK[3][0];
  state = applyDeterministicAndAiWeave(
    state,
    p3Preset.p1Active,
    p3Preset.p1Passive,
    p3Preset.p2Active,
    p3Preset.p2Passive,
    null,
    'both'
  );
  assert.ok(state.phase3.agents.some((a) => a.role === 'square_wheel_wagon'));
});

test('Core babylonEngine helpers resolve safe defaults for hardware and software WebGL', () => {
  assert.equal(detectSoftwareWebGL(undefined), true);

  const softDefaults = createBabylonConfigDefaults(true);
  assert.equal(softDefaults.antialias, false);
  assert.equal(softDefaults.adaptToDeviceRatio, false);
  assert.equal(softDefaults.softwareFrameIntervalMs, 140);

  const pixelArtDefaults = createBabylonConfigDefaults(false, { preservePixelArt: true });
  assert.equal(pixelArtDefaults.antialias, false);
  assert.equal(pixelArtDefaults.adaptToDeviceRatio, false);

  const hwDefaults = createBabylonConfigDefaults(false, { antialias: true });
  assert.equal(hwDefaults.antialias, true);
  assert.equal(hwDefaults.adaptToDeviceRatio, true);
});

