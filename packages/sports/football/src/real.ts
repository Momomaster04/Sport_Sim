import { Rng, type Player, type PlayerPosition } from '@sportsim/core';
import { pinOverall, type AttributeKey } from './attributes';
import { generateAttributes, generateHeight } from './squad';

/**
 * Style tags describe what kind of player someone is, beyond how good he is.
 *
 * A tag lifts the attributes that define that style. Because the overall is
 * pinned to the given rating afterwards, a tag reshapes a player rather than
 * making him better: a pacy winger and a creative one of the same rating are
 * equally good, just good at different things.
 */
export type PlayerTag =
  | 'pace'
  | 'finisher'
  | 'creator'
  | 'dribbler'
  | 'aerial'
  | 'ballWinner'
  | 'crosser'
  | 'engine'
  | 'physical'
  | 'sweeper'
  | 'shotStopper'
  | 'leader'
  | 'aggressive'
  | 'calm'
  | 'injuryProne'
  | 'consistent';

const TAG_EFFECTS: Record<PlayerTag, Partial<Record<AttributeKey, number>>> = {
  pace: { pace: 8 },
  finisher: { finishing: 6, composure: 4 },
  creator: { vision: 6, passing: 4 },
  dribbler: { dribbling: 7 },
  aerial: { heading: 7, strength: 3 },
  ballWinner: { tackling: 6, workRate: 4 },
  crosser: { crossing: 8 },
  engine: { stamina: 7, workRate: 5 },
  physical: { strength: 7 },
  sweeper: { passing: 6, composure: 4 },
  shotStopper: { reflexes: 4, oneOnOnes: 4 },
  leader: { composure: 4, positioning: 3 },
  aggressive: { aggression: 18 },
  calm: { aggression: -15 },
  injuryProne: { injuryProneness: 22 },
  consistent: { consistency: 14 },
};

/** A real player as written in a dataset: name, position, age, overall, style. */
export type PlayerSpec = [name: string, position: PlayerPosition, age: number, overall: number, tags?: PlayerTag[]];

/** Letters that are not accented forms of a Latin letter, so NFD leaves them alone. */
const TRANSLITERATE: Record<string, string> = {
  ø: 'o', Ø: 'o', æ: 'ae', Æ: 'ae', đ: 'd', Đ: 'd', ı: 'i', ł: 'l', Ł: 'l', ß: 'ss', þ: 'th', ð: 'd',
};

function slug(text: string): string {
  return text
    .replace(/[øØæÆđĐıłŁßþð]/g, (letter) => TRANSLITERATE[letter] ?? letter)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function clamp(value: number): number {
  return Math.round(Math.min(99, Math.max(1, value)));
}

/**
 * Turn a written player into a full one.
 *
 * Attributes are generated around his rating from the usual profile for his
 * position, shaped by his tags, and then pinned so his overall is exactly the
 * rating given. Seeded from his club and name, so he comes out the same every
 * time and his id is stable for saves.
 */
export function buildPlayer(clubId: string, [name, position, age, rating, tags = []]: PlayerSpec, knownHeight?: number): Player {
  const id = `${clubId}-${slug(name)}`;
  const rng = new Rng(`real:${id}`);
  // A known height is used as is; otherwise one is drawn for the position.
  const height = knownHeight ?? generateHeight(position, rng);
  const ratings: Record<string, number> = generateAttributes(position, rating, age, rng, height);

  for (const tag of tags) {
    for (const [key, change] of Object.entries(TAG_EFFECTS[tag])) {
      ratings[key] = clamp((ratings[key] ?? 50) + change);
    }
  }

  return pinOverall({ id, name, position, age, height, ratings }, rating);
}

/** Build a squad, taking each player's height from the table where it is known. */
export function buildSquad(
  clubId: string,
  specs: readonly PlayerSpec[],
  heights: Readonly<Record<string, number>> = {},
): Player[] {
  return specs.map((spec) => buildPlayer(clubId, spec, heights[spec[0]]));
}
