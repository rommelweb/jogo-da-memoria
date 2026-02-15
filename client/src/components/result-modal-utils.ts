import type { RankingEntry } from '@memoria/shared/protocol';

export interface PodiumEntry {
  place: number;
  entry: RankingEntry;
}

export function getWinnerNames(ranking: RankingEntry[], winnerIds: string[]): string[] {
  if (!ranking.length || !winnerIds.length) {
    return [];
  }
  const winnerSet = new Set(winnerIds);
  return ranking.filter((entry) => winnerSet.has(entry.playerId)).map((entry) => entry.playerName);
}

export function getTopScoreWinnerNames(ranking: RankingEntry[]): string[] {
  if (!ranking.length) {
    return [];
  }
  const topScore = ranking[0].points;
  return ranking.filter((entry) => entry.points === topScore).map((entry) => entry.playerName);
}

export function getPlayerPosition(ranking: RankingEntry[], playerId: string | null): number | null {
  if (!playerId) {
    return null;
  }
  const index = ranking.findIndex((entry) => entry.playerId === playerId);
  return index >= 0 ? index + 1 : null;
}

export function getPlayerPoints(ranking: RankingEntry[], playerId: string | null): number | null {
  if (!playerId) {
    return null;
  }
  const entry = ranking.find((item) => item.playerId === playerId);
  return entry ? entry.points : null;
}

export function buildRoundPointsMap(rankingRound: RankingEntry[]): Record<string, number> {
  return rankingRound.reduce<Record<string, number>>((acc, entry) => {
    acc[entry.playerId] = entry.points;
    return acc;
  }, {});
}

export function getPodium(ranking: RankingEntry[]): PodiumEntry[] {
  return ranking.slice(0, 3).map((entry, index) => ({
    place: index + 1,
    entry,
  }));
}

