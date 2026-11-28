import { CandidateCelestialBody, CelestialWorldType, CosmicPhase } from '@resources/types/cosmos';
import worldsJson from '@resources/packs/worlds.json';
import scenariosJson from '@resources/packs/scenarios.json';
import loopholeRulesJson from '@resources/packs/loopholeRules.json';

export interface PromptInspirationPreset {
  label: string;
  p1Active: string;
  p1Passive: string;
  p2Active: string;
  p2Passive: string;
  badge: string;
}

export interface LoopholeRuleDefinition {
  id: string;
  category:
    | 'cosmos_physics'
    | 'ocular_biology'
    | 'anthropology_tech'
    | 'weather_ecology'
    | 'military_siege'
    | 'agriculture'
    | 'traffic_civic';
  triggerKeywords: string[];
  guardKeywords: string[];
  sabotageKeywords: string[];
  voxelEffect: string;
  quote: string;
  entropyWarning: string;
}

const VALID_WORLD_IDS = new Set<CelestialWorldType>([
  'scorched_inner',
  'venusian_rocky',
  'martian',
  'goldilocks_earth',
  'failed_star_moon',
  'comet',
]);

export function validateWorldsPack(raw: unknown): CandidateCelestialBody[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Invalid worlds.json pack: expected non-empty array.');
  }
  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid worlds.json entry at index ${idx}.`);
    }
    const w = item as CandidateCelestialBody;
    if (!VALID_WORLD_IDS.has(w.id)) {
      throw new Error(`Invalid world id "${String(w.id)}" in worlds.json.`);
    }
    if (typeof w.name !== 'string' || typeof w.orbitRadiusAU !== 'number') {
      throw new Error(`Missing required fields for world "${w.id}" in worlds.json.`);
    }
    return { ...w };
  });
}

export function validateScenariosPack(
  raw: unknown
): Record<CosmicPhase, PromptInspirationPreset[]> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid scenarios.json pack: expected object keyed by phase 1, 2, 3.');
  }
  const record = raw as Record<string, unknown>;
  const phases: CosmicPhase[] = [1, 2, 3];
  const result = {} as Record<CosmicPhase, PromptInspirationPreset[]>;

  for (const p of phases) {
    const list = record[String(p)];
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`Invalid scenarios.json: phase "${p}" must be a non-empty array.`);
    }
    result[p] = list.map((entry, idx) => {
      const preset = entry as PromptInspirationPreset;
      if (
        !preset ||
        typeof preset.label !== 'string' ||
        typeof preset.p1Active !== 'string' ||
        typeof preset.p2Active !== 'string'
      ) {
        throw new Error(`Malformed preset at phase ${p}, index ${idx} in scenarios.json.`);
      }
      return { ...preset };
    });
  }

  return result;
}

export function validateLoopholeRulesPack(raw: unknown): LoopholeRuleDefinition[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Invalid loopholeRules.json pack: expected non-empty array.');
  }
  return raw.map((entry, idx) => {
    const rule = entry as LoopholeRuleDefinition;
    if (
      !rule ||
      typeof rule.id !== 'string' ||
      !Array.isArray(rule.triggerKeywords) ||
      typeof rule.voxelEffect !== 'string'
    ) {
      throw new Error(`Malformed rule at index ${idx} in loopholeRules.json.`);
    }
    return {
      ...rule,
      triggerKeywords: [...rule.triggerKeywords],
      guardKeywords: Array.isArray(rule.guardKeywords) ? [...rule.guardKeywords] : [],
      sabotageKeywords: Array.isArray(rule.sabotageKeywords) ? [...rule.sabotageKeywords] : [],
    };
  });
}

export const WORLD_PACK: CandidateCelestialBody[] = validateWorldsPack(worldsJson);
export const SCENARIO_PACK: Record<CosmicPhase, PromptInspirationPreset[]> =
  validateScenariosPack(scenariosJson);
export const LOOPHOLE_RULE_PACK: LoopholeRuleDefinition[] =
  validateLoopholeRulesPack(loopholeRulesJson);

export function getLoopholeRuleById(id: string): LoopholeRuleDefinition | undefined {
  return LOOPHOLE_RULE_PACK.find((rule) => rule.id === id);
}
