import type { PlayerPosition } from '@sportsim/core';

/**
 * Player match ratings, on the familiar 1-10 scale where 6.0 is a quiet,
 * unremarkable game, 7.0 a good one, 8.0 a standout, and anything above 9.0 a
 * performance people remember.
 *
 * A rating is built from what the player actually did, weighted by what his
 * position is for: a goal from a centre back is rarer, and worth more, than one
 * from a striker; a defender is judged on goals against in a way a forward is
 * not; a goalkeeper is credited for the expected goals he kept out, so a keeper
 * can earn a strong rating in a defeat.
 *
 * The weights are this project's own. What is calibrated is the output: the
 * distribution of ratings across a season is checked against how real rating
 * services behave, in scripts/calibrate.ts.
 */

export interface MatchContext {
  /** Goals his side scored and conceded. */
  scored: number;
  conceded: number;
}

const BASE = 6.0;
/**
 * The weights below judge who played well relative to whom. These two place
 * that judgement on the scale rating services use: how stretched ratings are,
 * and where a typical game sits. Both are set by calibration.
 */
const SPREAD = 0.6;
const CENTRE = 0.85;

/**
 * Small per-position corrections so each position averages the same rating.
 * Goals, assists, clean sheets and goals conceded are not judged against a
 * norm (they are the point of the game), and they land unevenly by position;
 * real rating systems even this out, so a centre back and a striker who both
 * had ordinary games rate the same. Measured, like the norms below.
 */
const POSITION_OFFSET: Record<PlayerPosition, number> = { GK: 0.07, DF: 0.09, MF: -0.08, FW: -0.16 };

/** What a goal is worth, by who scores it. */
const GOAL: Record<PlayerPosition, number> = { GK: 2, DF: 1.5, MF: 1.3, FW: 1.2 };

/** What a clean sheet is worth, by position. */
const CLEAN_SHEET: Record<PlayerPosition, number> = { GK: 0.5, DF: 0.4, MF: 0.1, FW: 0 };

/** What each goal conceded costs, by position. */
const CONCEDED: Record<PlayerPosition, number> = { GK: 0.2, DF: 0.15, MF: 0.03, FW: 0 };

/**
 * What each position typically produces per 90 minutes in this engine.
 *
 * Volume stats are judged against these, the way real rating systems judge
 * them: forty passes is an ordinary game for a midfielder and an outstanding
 * one for a striker. Without it, the positions that touch the ball most bank
 * rating points simply for doing their job. Measured from full seasons of the
 * real 2025/26 squads; re-measure if the engine's volumes change.
 */
const NORMS: Record<PlayerPosition, Record<string, number>> = {
  GK: { passes: 3.9, progPasses: 1.05, dispossessed: 0.24, saves: 3.0, passAccuracy: 0.745 },
  DF: {
    shots: 0.59, sot: 0.18, xg: 0.04, keyPasses: 0.26, passes: 32.8, progPasses: 7.0, progCarries: 0.41,
    dribbles: 0.44, dispossessed: 6.5, tackles: 2.46, interceptions: 1.69, clearances: 4.96, blocks: 0.48,
    aerialsWon: 2.2, recoveries: 13.8, fouls: 1.22, passAccuracy: 0.777,
  },
  MF: {
    shots: 1.3, sot: 0.42, xg: 0.11, keyPasses: 1.9, passes: 69.5, progPasses: 15.0, progCarries: 2.32,
    dribbles: 2.84, dispossessed: 12.7, tackles: 2.56, interceptions: 2.92, clearances: 1.12, blocks: 0.09,
    aerialsWon: 0.54, recoveries: 16.75, fouls: 1.34, passAccuracy: 0.86,
  },
  FW: {
    shots: 2.28, sot: 0.8, xg: 0.29, keyPasses: 0.74, passes: 29.7, progPasses: 2.79, progCarries: 0.93,
    dribbles: 1.59, dispossessed: 6.03, tackles: 0.42, interceptions: 0.95, clearances: 0, blocks: 0,
    aerialsWon: 2.14, recoveries: 3.45, fouls: 0.29, passAccuracy: 0.72,
  },
};

export function matchRating(stats: Readonly<Record<string, number>>, position: PlayerPosition, context: MatchContext): number {
  const s = (key: string) => stats[key] ?? 0;
  const minutes = s('minutes');
  if (minutes <= 0) return BASE;

  let rating = BASE;
  const norms = NORMS[position];
  // How far above or below the usual output for the position, over the
  // minutes actually played.
  const above = (key: string) => s(key) - (norms[key] ?? 0) * (minutes / 90);

  // The result: everyone shares a little in a win or a defeat.
  rating += context.scored > context.conceded ? 0.3 : context.scored < context.conceded ? -0.3 : 0;

  // Attacking. Goals and assists count in full: they are the point.
  const goals = s('goals');
  rating += goals * GOAL[position];
  rating += s('assists') * 0.75;
  rating += above('keyPasses') * 0.15;
  rating += (above('sot') - goals) * 0.1;
  rating -= (above('shots') - above('sot')) * 0.04;
  rating += above('xg') * 0.3;

  // Passing: accuracy against the position's norm, on a meaningful number.
  const passes = s('passes');
  if (passes >= 10) rating += (s('passesCompleted') / passes - (norms.passAccuracy ?? 0.8)) * 3;
  rating += above('progPasses') * 0.04;
  rating += above('progCarries') * 0.05;

  // Dribbling.
  rating += above('dribbles') * 0.1;
  rating -= above('dispossessed') * 0.06;

  // Defending.
  rating += above('tackles') * 0.12;
  rating += above('interceptions') * 0.12;
  rating += above('clearances') * 0.05;
  rating += above('blocks') * 0.15;
  rating += above('aerialsWon') * 0.04;
  rating += above('recoveries') * 0.02;

  // Goalkeeping: saves, and the expected goals kept out beyond what went in.
  if (position === 'GK') {
    // Saves against the norm: a busy afternoon is not by itself a great one,
    // and goals prevented already credits stops beyond what was expected.
    rating += above('saves') * 0.2;
    rating += (s('xgFaced') - s('conceded')) * 0.6;
  }

  // Goals against weigh on the back line, and a clean sheet is theirs.
  rating -= context.conceded * CONCEDED[position];
  if (s('cleanSheet') > 0) rating += CLEAN_SHEET[position];

  // Discipline.
  rating -= s('yellow') * 0.3;
  rating -= above('fouls') * 0.05;

  // A short appearance pulls the rating towards a neutral game: twenty
  // minutes is not enough to have been the best or worst player on the pitch.
  const exposure = Math.max(0.35, Math.min(1, minutes / 90));
  rating = BASE + CENTRE + POSITION_OFFSET[position] + (rating - BASE) * exposure * SPREAD;

  // A red card is not softened by the short appearance it caused.
  rating -= s('red') * 1.8;

  return Math.round(Math.min(10, Math.max(3, rating)) * 10) / 10;
}
