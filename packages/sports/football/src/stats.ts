import {
  playerIndex,
  playerTotals,
  type Competitor,
  type FixtureResult,
  type Player,
  type PlayerPosition,
  type Season,
} from '@sportsim/core';

/**
 * Season statistics for players and teams.
 *
 * Engines report per-match lines; everything here is derived from those, so
 * it works the same for a season played round by round, all at once, or
 * fixture by fixture.
 */

export interface PlayerSeasonRow {
  player: Player;
  club: Competitor;
  appearances: number;
  minutes: number;
  /** Summed stat lines. */
  totals: Record<string, number>;
  /** Average match rating, or undefined before he has played. */
  rating: number | undefined;
}

/** Every player who has appeared, with his season totals. */
export function playerSeasonRows(season: Season): PlayerSeasonRow[] {
  const players = playerIndex(season.competitors);
  const clubs = new Map(season.competitors.map((club) => [club.id, club]));

  return playerTotals(season.results).flatMap((entry) => {
    const player = players.get(entry.playerId);
    const club = clubs.get(entry.competitorId);
    if (!player || !club) return [];

    const minutes = entry.stats.minutes ?? 0;
    const rating = entry.appearances > 0 && entry.stats.rating !== undefined ? entry.stats.rating / entry.appearances : undefined;

    return [{ player, club, appearances: entry.appearances, minutes, totals: entry.stats, rating }];
  });
}

/**
 * A stat per 90 minutes. Undefined below a minimum of minutes, where a rate is
 * more noise than signal: one goal in twenty minutes is not 4.5 a game.
 */
export function per90(value: number, minutes: number, minimumMinutes = 90): number | undefined {
  return minutes >= minimumMinutes ? (value / minutes) * 90 : undefined;
}

/** Ratios that cannot be summed across matches, worked out from the totals. */
export function derived(totals: Readonly<Record<string, number>>): Record<string, number | undefined> {
  const t = (key: string) => totals[key] ?? 0;
  const ratio = (top: number, bottom: number) => (bottom > 0 ? top / bottom : undefined);

  return {
    passAccuracy: ratio(t('passesCompleted') * 100, t('passes')),
    conversion: ratio(t('goals') * 100, t('shots')),
    onTargetShare: ratio(t('sot') * 100, t('shots')),
    goalsMinusXg: t('goals') - t('xg'),
    savePercent: ratio(t('saves') * 100, t('saves') + t('conceded')),
    goalsPrevented: t('xgFaced') - t('conceded'),
  };
}

export interface TeamSeasonRow {
  club: Competitor;
  played: number;
  /** Per-match averages of every team stat the engine reports. */
  perMatch: Record<string, number>;
  goalsFor: number;
  goalsAgainst: number;
  xgAgainst: number;
  shotsAgainst: number;
  cleanSheets: number;
}

/** Each club's season, from both sides of every match it played. */
export function teamSeasonRows(season: Season): TeamSeasonRow[] {
  const rows = new Map<string, TeamSeasonRow>(
    season.competitors.map((club) => [
      club.id,
      { club, played: 0, perMatch: {}, goalsFor: 0, goalsAgainst: 0, xgAgainst: 0, shotsAgainst: 0, cleanSheets: 0 },
    ]),
  );
  const sums = new Map<string, Record<string, number>>();

  for (const result of season.results) {
    if (result.inProgress) continue;
    const [first, second] = result.competitors;
    if (!first || !second) continue;

    for (const [mine, theirs] of [
      [first, second],
      [second, first],
    ] as const) {
      const row = rows.get(mine.competitorId);
      if (!row) continue;
      row.played += 1;
      row.goalsFor += mine.score ?? 0;
      row.goalsAgainst += theirs.score ?? 0;
      row.xgAgainst += theirs.stats.xg ?? 0;
      row.shotsAgainst += theirs.stats.shots ?? 0;
      if ((theirs.score ?? 0) === 0) row.cleanSheets += 1;

      const sum = sums.get(mine.competitorId) ?? {};
      for (const [key, value] of Object.entries(mine.stats)) sum[key] = (sum[key] ?? 0) + value;
      sums.set(mine.competitorId, sum);
    }
  }

  for (const row of rows.values()) {
    const sum = sums.get(row.club.id) ?? {};
    for (const [key, value] of Object.entries(sum)) row.perMatch[key] = row.played ? value / row.played : 0;
  }

  return [...rows.values()];
}

/** The shape every team of the week or season is picked in. */
const SHAPE: Array<[PlayerPosition, number]> = [
  ['GK', 1],
  ['DF', 4],
  ['MF', 3],
  ['FW', 3],
];

export interface XIPick {
  player: Player;
  club: Competitor;
  rating: number;
}

/** Pick the best-rated player at each slot of a 4-3-3 from a set of candidates. */
function pickEleven(candidates: XIPick[]): XIPick[] {
  const sorted = [...candidates].sort((a, b) => b.rating - a.rating);
  return SHAPE.flatMap(([position, count]) => sorted.filter((pick) => pick.player.position === position).slice(0, count));
}

/**
 * The team of the week: the best-rated eleven, in a 4-3-3, from every match
 * played in a round.
 */
export function teamOfTheWeek(season: Season, round: number): XIPick[] {
  const players = playerIndex(season.competitors);
  const clubs = new Map(season.competitors.map((club) => [club.id, club]));
  const lines = season.results
    .filter((result: FixtureResult) => result.round === round && !result.inProgress)
    .flatMap((result) => result.players ?? []);

  return pickEleven(
    lines.flatMap((line) => {
      const player = players.get(line.playerId);
      const club = clubs.get(line.competitorId);
      if (!player || !club || line.stats.rating === undefined || (line.stats.minutes ?? 0) < 45) return [];
      return [{ player, club, rating: line.stats.rating }];
    }),
  );
}

/**
 * The team of the season: the best average rating at each slot, among
 * players who have started at least a share of their club's matches, so a
 * single great cameo cannot make it.
 */
export function teamOfTheSeason(season: Season, minimumShare = 0.4): XIPick[] {
  const played = new Map(teamSeasonRows(season).map((row) => [row.club.id, row.played]));

  return pickEleven(
    playerSeasonRows(season).flatMap((row) => {
      const needed = Math.max(1, Math.ceil((played.get(row.club.id) ?? 0) * minimumShare));
      if (row.rating === undefined || row.appearances < needed) return [];
      return [{ player: row.player, club: row.club, rating: row.rating }];
    }),
  );
}
