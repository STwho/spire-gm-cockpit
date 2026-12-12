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
    hint: '肉体创伤与精疲力竭；护甲提供的免费槽也在 Blood 上（场景结束自动清除）。',
  },
  mind: {
    en: 'Mind',
    zh: '心智',
    short: 'MND',
    hint: '精神压力、理智动摇、癫狂与秘术反噬。',
  },
  silver: {
    en: 'Silver',
    zh: '银币',
    short: 'SLV',
    hint: '金钱、物资消耗、债务与重要装备受损。',
  },
  shadow: {
    en: 'Shadow',
    zh: '暗影',
    short: 'SHD',
    hint: '隐秘性丧失、官方或守卫盯梢、假身份暴露。',
  },
  reputation: {
    en: 'Reputation',
    zh: '声望',
    short: 'REP',
    hint: '在街区社群或派系中的社会地位与信任受损。',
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

/**
 * Official Spire rule (p.10-12 & p.13):
 * Standard: GM rolls 1d10; fallout triggers if d10 < totalCountableStress (so 0-1 cannot trigger).
 * Less Lethal variant (p.13): check against the countable stress of the resistance that just took stress.
 */
export function getAgentFalloutThreshold(
  agent: Agent,
  lessLethal: boolean,
  targetResistance?: ResistanceKey
): number {
  if (!lessLethal) {
    return getAgentTotalCountableStress(agent);
  }
  const key = targetResistance || agent.lastTriggeredResistance || 'blood';
  return getTrackCountableStress(agent.tracks[key]);
}

export function getRiskTier(totalCountable: number): RiskTier {
  if (totalCountable <= 1) return 'safe';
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
      return { en: 'SAFE', zh: '安全 (0–1)' };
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

  const triggerCountable = getTrackCountableStress(agent.tracks[triggerResistance]);
  const takeTrigger = Math.min(remaining, triggerCountable);
  result[triggerResistance] = takeTrigger;
  remaining -= takeTrigger;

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

/**
 * Rulebook p.25: "Stress marked to armour is removed at the end of the situation."
 * Clears up to blood.freeSlots from blood.stress while keeping countable stress intact.
 */
export function clearBloodArmourStress(track: ResistanceTrack): number {
  if (track.freeSlots <= 0 || track.stress <= 0) return track.stress;
  const absorbedByFree = Math.min(track.freeSlots, track.stress);
  return Math.max(0, track.stress - absorbedByFree);
}

export function createEmptyTracks(
  freeSlots: Partial<Record<ResistanceKey, number>> = {}
): Record<ResistanceKey, ResistanceTrack> {
  return {
    blood: { freeSlots: freeSlots.blood ?? 0, stress: 0 },
    mind: { freeSlots: freeSlots.mind ?? 0, stress: 0 },
    silver: { freeSlots: freeSlots.silver ?? 0, stress: 0 },
    shadow: { freeSlots: freeSlots.shadow ?? 0, stress: 0 },
    reputation: { freeSlots: freeSlots.reputation ?? 0, stress: 0 },
  };
}
