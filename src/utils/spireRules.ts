import {
  Agent,
  FalloutSeverity,
  ResistanceKey,
  ResistanceTrack,
  RiskTier,
} from '../types/spire';

export const RESISTANCE_ORDER: ResistanceKey[] = [
  'blood',
  'mind',
  'silver',
  'shadow',
  'reputation',
];

export const RESISTANCE_META: Record<
  ResistanceKey,
  {
    en: string;
    zh: string;
    short: string;
    hint: string;
  }
> = {
  blood: {
    en: 'Blood',
    zh: '血肉',
    short: 'BLD',
    hint: '肉体创伤、流血与耐力；Blood 免费槽兼作护甲 (Armor)。',
  },
  mind: {
    en: 'Mind',
    zh: '心智',
    short: 'MND',
    hint: '恐惧、理智、秘术反噬与精神崩溃。',
  },
  silver: {
    en: 'Silver',
    zh: '银币',
    short: 'SLV',
    hint: '财富耗损、债务、装备损毁与物资短缺。',
  },
  shadow: {
    en: 'Shadow',
    zh: '暗影',
    short: 'SHD',
    hint: '潜行暴露、行踪败露、被盯上或掩护破损。',
  },
  reputation: {
    en: 'Reputation',
    zh: '声望',
    short: 'REP',
    hint: '名声受损、人脉背叛、教团或黑帮信任裂痕。',
  },
};

export const SEVERITY_META: Record<
  FalloutSeverity,
  { en: string; zh: string; clearAmount: number; rangeText: string }
> = {
  minor: {
    en: 'Minor',
    zh: '轻微',
    clearAmount: 3,
    rangeText: '2–4',
  },
  moderate: {
    en: 'Moderate',
    zh: '中度',
    clearAmount: 5,
    rangeText: '5–8',
  },
  severe: {
    en: 'Severe',
    zh: '严重',
    clearAmount: 7,
    rangeText: '9+',
  },
};

export function getTrackCountableStress(track: ResistanceTrack): number {
  return Math.max(0, track.stress - track.freeSlots);
}

export function getAgentTotalCountableStress(agent: Agent): number {
  return RESISTANCE_ORDER.reduce(
    (sum, key) => sum + getTrackCountableStress(agent.tracks[key]),
    0
  );
}

export function getRiskTier(totalCountable: number): RiskTier {
  if (totalCountable <= 0) return 'safe';
  if (totalCountable === 1) return 'edge';
  if (totalCountable <= 4) return 'minor';
  if (totalCountable <= 8) return 'moderate';
  return 'severe';
}

export function getSuggestedSeverity(totalCountable: number): FalloutSeverity {
  if (totalCountable <= 4) return 'minor';
  if (totalCountable <= 8) return 'moderate';
  return 'severe';
}

export function getRiskLabel(tier: RiskTier): { en: string; zh: string } {
  switch (tier) {
    case 'safe':
      return { en: 'SAFE', zh: '安全' };
    case 'edge':
      return { en: 'EDGE (1)', zh: '临界' };
    case 'minor':
      return { en: 'MINOR', zh: '轻微风险' };
    case 'moderate':
      return { en: 'MODERATE', zh: '中度风险' };
    case 'severe':
      return { en: 'SEVERE', zh: '严重危机' };
  }
}

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Compute default 3 / 5 / 7 stress clearing distribution across tracks.
 * Prioritizes countable stress on triggerResistance first, then distributes
 * remaining quota across highest countable stress tracks without digging into freeSlots.
 */
export function computeDefaultStressClear(
  agent: Agent,
  triggerResistance: ResistanceKey,
  quota: number
): Record<ResistanceKey, number> {
  const result: Record<ResistanceKey, number> = {
    blood: 0,
    mind: 0,
    silver: 0,
    shadow: 0,
    reputation: 0,
  };

  let remaining = Math.max(0, quota);

  // 1. Prioritize triggerResistance countable stress
  const triggerCountable = getTrackCountableStress(agent.tracks[triggerResistance]);
  const takeTrigger = Math.min(remaining, triggerCountable);
  result[triggerResistance] = takeTrigger;
  remaining -= takeTrigger;

  // 2. Sort remaining resistances by countable stress descending
  if (remaining > 0) {
    const others = RESISTANCE_ORDER.filter((k) => k !== triggerResistance).sort(
      (a, b) =>
        getTrackCountableStress(agent.tracks[b]) -
        getTrackCountableStress(agent.tracks[a])
    );

    for (const key of others) {
      if (remaining <= 0) break;
      const countable = getTrackCountableStress(agent.tracks[key]);
      const take = Math.min(remaining, countable);
      result[key] = take;
      remaining -= take;
    }
  }

  return result;
}

export function createEmptyTracks(
  freeSlots: Partial<Record<ResistanceKey, number>> = {}
): Record<ResistanceKey, ResistanceTrack> {
  return {
    blood: { freeSlots: freeSlots.blood ?? 1, stress: 0 },
    mind: { freeSlots: freeSlots.mind ?? 1, stress: 0 },
    silver: { freeSlots: freeSlots.silver ?? 0, stress: 0 },
    shadow: { freeSlots: freeSlots.shadow ?? 1, stress: 0 },
    reputation: { freeSlots: freeSlots.reputation ?? 0, stress: 0 },
  };
}
