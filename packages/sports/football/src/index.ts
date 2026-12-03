import {
  emptyRow,
  rankRows,
  runToCompletion,
  type Competitor,
  type Fixture,
  type FixtureResult,
  type Rng,
  type SportDefinition,
  type StandingsRow,
} from '@sportsim/core';
import { FootballMatch } from './engine';
import { FullMatch } from './full';
import { footballLeague } from './league';
import { setUnitRating, unitRatings, type Unit } from './squad';

const TABLE_COLUMNS = ['w', 'd', 'l', 'gf', 'ga', 'gd'] as const;

const POINTS_FOR_WIN = 3;
const POINTS_FOR_DRAW = 1;

/** Build the league table from every result played so far. */
function footballStandings(results: FixtureResult[], competitors: Competitor[]): StandingsRow[] {
  const rows = new Map<string, StandingsRow>(
    competitors.map((competitor) => [competitor.id, emptyRow(competitor.id, TABLE_COLUMNS)]),
  );

  for (const result of results) {
    if (result.inProgress) continue;
    const [home, away] = result.competitors;
    if (!home || !away) continue;

    const homeRow = rows.get(home.competitorId);
    const awayRow = rows.get(away.competitorId);
    if (!homeRow || !awayRow) continue;

    const homeGoals = home.score ?? 0;
    const awayGoals = away.score ?? 0;

    for (const [row, scored, conceded] of [
      [homeRow, homeGoals, awayGoals],
      [awayRow, awayGoals, homeGoals],
    ] as const) {
      row.played += 1;
      row.columns.gf = (row.columns.gf ?? 0) + scored;
      row.columns.ga = (row.columns.ga ?? 0) + conceded;
      row.columns.gd = (row.columns.gf ?? 0) - (row.columns.ga ?? 0);

      if (scored > conceded) {
        row.columns.w = (row.columns.w ?? 0) + 1;
        row.points += POINTS_FOR_WIN;
      } else if (scored === conceded) {
        row.columns.d = (row.columns.d ?? 0) + 1;
        row.points += POINTS_FOR_DRAW;
      } else {
        row.columns.l = (row.columns.l ?? 0) + 1;
      }
    }
  }

  return rankRows([...rows.values()], [{ key: 'points' }, { key: 'gd' }, { key: 'gf' }]);
}

/** Everything both engines share: scoring, table and data. */
const shared = {
  id: 'football',
  name: 'Football',
  format: 'pair',
  clockUnit: 'min',
  scoreLabel: 'Goals',

  ratingKeys: [
    { key: 'attack', label: 'Attack', title: 'Strength of the forwards' },
    { key: 'midfield', label: 'Midfield', title: 'Strength of the midfielders' },
    { key: 'defence', label: 'Defence', title: 'Strength of the defenders and goalkeeper' },
  ],

  standingsColumns: [
    { key: 'w', label: 'W', title: 'Won' },
    { key: 'd', label: 'D', title: 'Drawn' },
    { key: 'l', label: 'L', title: 'Lost' },
    { key: 'gf', label: 'GF', title: 'Goals for' },
    { key: 'ga', label: 'GA', title: 'Goals against' },
    { key: 'gd', label: 'GD', title: 'Goal difference' },
  ],

  standings: footballStandings,
  defaultLeague: footballLeague,

  // A club's attack, midfield and defence come from its players, so reading
  // one averages the unit and writing one shifts every player in it. A club
  // with no squad keeps a plain stored rating.
  readRating(competitor: Competitor, key: string): number {
    return unitRatings(competitor)[key as Unit] ?? competitor.ratings[key] ?? 70;
  },

  writeRating(competitor: Competitor, key: string, value: number): Competitor {
    const stored = { ...competitor, ratings: { ...competitor.ratings, [key]: value } };
    return competitor.squad?.length ? setUnitRating(stored, key as Unit, value) : stored;
  },
} satisfies Partial<SportDefinition>;

/**
 * The full engine: possession chains and player duels. This is the default,
 * and the one every season-level feature is built on.
 */
export const football: SportDefinition = {
  ...shared,

  boxScoreColumns: [
    { key: 'possession', label: 'Poss %' },
    { key: 'shots', label: 'Shots' },
    { key: 'sot', label: 'On target' },
    { key: 'xg', label: 'xG' },
    { key: 'passes', label: 'Passes' },
    { key: 'passAccuracy', label: 'Pass %' },
    { key: 'tackles', label: 'Tackles' },
    { key: 'corners', label: 'Corners' },
    { key: 'fouls', label: 'Fouls' },
    { key: 'yellow', label: 'Yellow' },
    { key: 'red', label: 'Red' },
  ],

  simulate(fixture: Fixture, competitors: Competitor[], rng: Rng): FixtureResult {
    return runToCompletion(new FullMatch(fixture, competitors, rng));
  },

  createLive(fixture: Fixture, competitors: Competitor[], rng: Rng) {
    return new FullMatch(fixture, competitors, rng);
  },
};

/**
 * The quick engine: a chance roll every minute from four team numbers.
 * Much faster and less detailed, kept for bulk simulation and comparison.
 */
export const footballQuick: SportDefinition = {
  ...shared,

  boxScoreColumns: [
    { key: 'possession', label: 'Poss %' },
    { key: 'shots', label: 'Shots' },
    { key: 'sot', label: 'On target' },
    { key: 'xg', label: 'xG' },
    { key: 'corners', label: 'Corners' },
    { key: 'fouls', label: 'Fouls' },
    { key: 'yellow', label: 'Yellow' },
    { key: 'red', label: 'Red' },
  ],

  simulate(fixture: Fixture, competitors: Competitor[], rng: Rng): FixtureResult {
    return runToCompletion(new FootballMatch(fixture, competitors, rng));
  },

  createLive(fixture: Fixture, competitors: Competitor[], rng: Rng) {
    return new FootballMatch(fixture, competitors, rng);
  },
};

export { FootballMatch } from './engine';
export { bundledLeagues, footballCompetitors, footballLeague } from './league';
export { FullMatch } from './full';
export { matchRating } from './ratings';
export { derived, per90, playerSeasonRows, teamOfTheSeason, teamOfTheWeek, teamSeasonRows } from './stats';
export type { PlayerSeasonRow, TeamSeasonRow, XIPick } from './stats';
export type { MatchContext } from './ratings';
export { STYLE_IDS, STYLES, awayFactor, effectsFor, execution, homeFactor, isStyle, styleOf } from './styles';
export type { StyleEffects, StyleId } from './styles';
export { buildPlayer, buildSquad } from './real';
export type { PlayerSpec, PlayerTag } from './real';
export {
  ATTRIBUTE_GROUPS,
  ATTRIBUTE_INFO,
  ATTRIBUTE_KEYS,
  attributesOf,
  isLegacy,
  overall,
  quickRatings,
} from './attributes';
export type { AttributeKey, Attributes } from './attributes';
export {
  bestAt,
  effectiveRatings,
  generateHeight,
  generateSquad,
  setUnitRating,
  shiftUnit,
  startingEleven,
  unitRatings,
  withSquads,
} from './squad';
export type { Unit } from './squad';
