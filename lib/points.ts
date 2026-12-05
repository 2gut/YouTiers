export const tierPoints: Record<string, number> = {
  HT1: 60,
  LT1: 44,
  HT2: 28,
  LT2: 16,
  HT3: 10,
  LT3: 6,
  HT4: 4,
  LT4: 3,
  HT5: 2,
  LT5: 1,
};

export const rankedTiers = Object.keys(tierPoints);

export function pointsForTier(tier: string) {
  return tierPoints[tier.toUpperCase()] ?? 0;
}

export function tierRank(tier: string) {
  const index = rankedTiers.indexOf(tier.toUpperCase());
  return index < 0 ? rankedTiers.length : index;
}
