import { Rng, type Competitor, type Player, type PlayerPosition } from '@sportsim/core';
import {
  ATTRIBUTE_KEYS,
  GENERATION_PROFILES,
  attributesOf,
  overall,
  quickRatings,
  type AttributeKey,
} from './attributes';

/**
 * Name pools used to build squads.
 *
 * Deliberately generic and drawn from the range of nationalities a league
 * tends to field. Combinations are random, so any resemblance to a particular
 * professional is coincidence rather than an attempt to model them.
 */
const FIRST_NAMES = [
  'Adam', 'Alex', 'Andre', 'Antoine', 'Bruno', 'Callum', 'Carlos', 'Daniel', 'Diego', 'Dominic',
  'Eduardo', 'Elias', 'Emre', 'Felix', 'Finn', 'Gabriel', 'Hugo', 'Ibrahim', 'Isaac', 'Jack',
  'Jamal', 'Jonas', 'Jordan', 'Kai', 'Karim', 'Kevin', 'Leo', 'Lucas', 'Luka', 'Marco',
  'Mateo', 'Mathias', 'Mohammed', 'Nathan', 'Nico', 'Oliver', 'Omar', 'Oscar', 'Pablo', 'Pedro',
  'Rafael', 'Reece', 'Ryan', 'Samuel', 'Sebastian', 'Sofiane', 'Thomas', 'Tobias', 'Victor', 'Yusuf',
];

const LAST_NAMES = [
  'Almeida', 'Andersen', 'Bakker', 'Bennett', 'Bianchi', 'Brandt', 'Carter', 'Castro', 'Chevalier', 'Costa',
  'Delgado', 'Dimitrov', 'Doyle', 'Duarte', 'Ferreira', 'Fischer', 'Gallagher', 'Garcia', 'Haugen', 'Hayes',
  'Horvat', 'Ibrahim', 'Jansen', 'Keller', 'Kovac', 'Laurent', 'Lindqvist', 'Marchetti', 'Mendes', 'Moreau',
  'Navarro', 'Nowak', 'Okafor', 'Pereira', 'Petrov', 'Ramos', 'Reid', 'Ricci', 'Rossi', 'Sanchez',
  'Schneider', 'Silva', 'Sorensen', 'Traore', 'Vargas', 'Vermeulen', 'Walsh', 'Weber', 'Wright', 'Zieliński',
];

/** Squad shape: how many of each position a club carries. */
const SQUAD_PLAN: Array<{ position: PlayerPosition; count: number; starters: number }> = [
  { position: 'GK', count: 3, starters: 1 },
  { position: 'DF', count: 8, starters: 4 },
  { position: 'MF', count: 7, starters: 3 },
  { position: 'FW', count: 5, starters: 3 },
];

/**
 * The depth chart. Starters are close to each other in quality, as they are at
 * a real club; the larger drop comes between the starters and the bench, and
 * again for each step down the bench after that.
 */
const STARTER_STEP = 1.5;
const BENCH_DROP = 4;
const BENCH_STEP: Record<PlayerPosition, number> = { GK: 5, DF: 2.5, MF: 2.5, FW: 2.5 };

/** Which club rating sets the quality of each position group. */
const POSITION_SOURCE: Record<PlayerPosition, 'attack' | 'midfield' | 'defence'> = {
  GK: 'defence',
  DF: 'defence',
  MF: 'midfield',
  FW: 'attack',
};

/** Attributes a unit adjustment should leave alone: the hidden and negative ones. */
const UNSHIFTED = new Set<AttributeKey>(['aggression', 'consistency', 'injuryProneness']);

function clamp(value: number): number {
  return Math.round(Math.min(99, Math.max(1, value)));
}

/** Typical height by position, in centimetres, as mean and spread. */
const HEIGHTS: Record<PlayerPosition, [number, number]> = {
  GK: [191, 4],
  DF: [185, 5],
  MF: [179, 5],
  FW: [181, 6],
};

/** A plausible height for a player in a position. */
export function generateHeight(position: PlayerPosition, rng: Rng): number {
  const [mean, spread] = HEIGHTS[position];
  return Math.round(Math.min(205, Math.max(160, rng.normal(mean, spread))));
}

/**
 * Generate one player's full attribute set around a quality level.
 *
 * Height shapes the physical side: a tall player tends to head the ball and
 * jump better, and to turn a little less sharply.
 */
export function generateAttributes(
  position: PlayerPosition,
  base: number,
  age: number,
  rng: Rng,
  height = 181,
): Record<AttributeKey, number> {
  const profile = GENERATION_PROFILES[position];
  const ratings = {} as Record<AttributeKey, number>;

  for (const key of ATTRIBUTE_KEYS) {
    const [weight, offset] = profile[key] ?? [0.5, 0];
    ratings[key] = 50 + (base - 50) * weight + offset + rng.normal(0, 3);
  }

  // Archetypes, so a squad has quick, slight players and strong, slower ones,
  // and forwards split between poachers and creators.
  const build = rng.normal(0, 4);
  ratings.pace += build;
  ratings.strength -= build * 0.7;

  if (position === 'FW' || position === 'MF') {
    const style = rng.normal(0, 3);
    ratings.finishing += style;
    ratings.vision -= style * 0.6;
  }

  const tall = height - 182;
  ratings.heading += tall * 0.35;
  ratings.jumping += tall * 0.25;
  ratings.agility -= tall * 0.2;

  ratings.aggression = 50 + (position === 'DF' || position === 'MF' ? 5 : 0) + rng.normal(0, 11);
  ratings.consistency = 50 + (base - 50) * 0.45 + rng.normal(0, 7);
  ratings.injuryProneness = 35 + (age - 26) * 0.8 + rng.normal(0, 10);

  for (const key of ATTRIBUTE_KEYS) ratings[key] = clamp(ratings[key]);
  return ratings;
}

/**
 * Build a full squad for a club.
 *
 * Seeded from the club id, so a club always gets the same squad. Goalkeepers
 * and defenders are built from the club's defence rating, midfielders from its
 * midfield and forwards from its attack, so a club rated strong up front and
 * weak at the back really does get that squad. Within each position players
 * are graded from first choice down to squad filler, centred so the starters
 * average the club's rating for that unit.
 */
export function generateSquad(club: Competitor, seed = 'squad'): Player[] {
  const rng = new Rng(`${seed}:${club.id}`);
  const players: Player[] = [];
  let shirt = 1;

  for (const { position, count, starters } of SQUAD_PLAN) {
    const unit = club.ratings[POSITION_SOURCE[position]] ?? 70;
    // Centre the starters on the club's rating, so a club rated 85 in midfield
    // fields a midfield that averages 85 rather than one led by an 85.
    const centre = (STARTER_STEP * (starters - 1)) / 2;

    for (let depth = 0; depth < count; depth += 1) {
      const level =
        depth < starters
          ? unit + centre - depth * STARTER_STEP
          : unit - centre - BENCH_DROP - (depth - starters) * BENCH_STEP[position];
      const base = level + rng.normal(0, 2.5);
      const age = rng.int(18, 35);
      const height = generateHeight(position, rng);

      players.push({
        id: `${club.id}-p${shirt}`,
        name: `${rng.pick(FIRST_NAMES)} ${rng.pick(LAST_NAMES)}`,
        position,
        number: shirt,
        age,
        height,
        ratings: generateAttributes(position, base, age, rng, height),
      });
      shirt += 1;
    }
  }

  return players;
}

/** Attach a generated squad to any club that does not already have one. */
export function withSquads(clubs: Competitor[], seed = 'squad'): Competitor[] {
  return clubs.map((club) => (club.squad?.length ? club : { ...club, squad: generateSquad(club, seed) }));
}

/** The strongest available players for a position, best first. */
export function bestAt(squad: readonly Player[], position: PlayerPosition, count: number): Player[] {
  return squad
    .filter((player) => player.position === position)
    .map((player) => ({ player, rating: overall(player) }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, count)
    .map((entry) => entry.player);
}

/** Cached per squad array, which like players is never edited in place. */
const elevenCache = new WeakMap<readonly Player[], readonly Player[]>();
const effectiveCache = new WeakMap<readonly Player[], Record<string, number>>();

/** A starting eleven in a 4-3-3, best available at each position. */
export function startingEleven(squad: readonly Player[]): Player[] {
  if (squad.length === 0) return [];

  let eleven = elevenCache.get(squad);
  if (!eleven) {
    eleven = [...bestAt(squad, 'GK', 1), ...bestAt(squad, 'DF', 4), ...bestAt(squad, 'MF', 3), ...bestAt(squad, 'FW', 3)];
    elevenCache.set(squad, eleven);
  }
  // A copy, so a caller cannot reorder the cached selection.
  return [...eleven];
}

function mean(values: readonly number[], fallback = 70): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : fallback;
}

/**
 * Derive a club's quick-engine ratings from the eleven it fields.
 *
 * The quick engine reasons in four team numbers, so this collapses each player
 * to the original five ratings and averages them by unit.
 */
export function effectiveRatings(club: Competitor): Record<string, number> {
  const squad = club.squad ?? [];
  if (squad.length === 0) return club.ratings;

  const cached = effectiveCache.get(squad);
  if (cached) return cached;

  const eleven = startingEleven(squad);
  const quick = (position: PlayerPosition, key: keyof ReturnType<typeof quickRatings>) =>
    mean(eleven.filter((player) => player.position === position).map((player) => quickRatings(player)[key]));

  const ratings = {
    attack: quick('FW', 'attack') * 0.7 + quick('MF', 'attack') * 0.3,
    midfield: quick('MF', 'creativity') * 0.7 + quick('FW', 'creativity') * 0.15 + quick('DF', 'creativity') * 0.15,
    defence: quick('DF', 'defending') * 0.65 + quick('MF', 'defending') * 0.2 + quick('GK', 'keeping') * 0.15,
    keeping: quick('GK', 'keeping'),
  };
  effectiveCache.set(squad, ratings);
  return ratings;
}

/** The three units a club's strength is described in. */
export type Unit = 'attack' | 'midfield' | 'defence';

const UNIT_POSITIONS: Record<Unit, PlayerPosition[]> = {
  attack: ['FW'],
  midfield: ['MF'],
  defence: ['DF', 'GK'],
};

/**
 * A club's attack, midfield and defence as they actually stand: the average
 * overall of the eleven it would field in each unit.
 *
 * This is the honest version of the club ratings. Once a club has a squad,
 * its strength comes from its players, so this is what should be shown.
 */
export function unitRatings(club: Competitor): Record<Unit, number> {
  const squad = club.squad ?? [];
  if (squad.length === 0) {
    return {
      attack: club.ratings.attack ?? 70,
      midfield: club.ratings.midfield ?? 70,
      defence: club.ratings.defence ?? 70,
    };
  }

  const eleven = startingEleven(squad);
  const ratingOf = (positions: PlayerPosition[]) =>
    Math.round(mean(eleven.filter((player) => positions.includes(player.position)).map(overall)));

  return {
    attack: ratingOf(UNIT_POSITIONS.attack),
    midfield: ratingOf(UNIT_POSITIONS.midfield),
    defence: ratingOf(UNIT_POSITIONS.defence),
  };
}

/**
 * Raise or lower a whole unit by shifting every player in it.
 *
 * This is how a club-level rating change reaches a club that has a squad: the
 * players move, and the club's strength follows from them. Hidden and negative
 * attributes are left as they were.
 */
export function shiftUnit(club: Competitor, unit: Unit, delta: number): Competitor {
  if (!club.squad?.length || delta === 0) return club;

  const positions = UNIT_POSITIONS[unit];
  return {
    ...club,
    squad: club.squad.map((player) => {
      if (!positions.includes(player.position)) return player;

      const attributes = attributesOf(player);
      const ratings: Record<string, number> = {};
      for (const key of ATTRIBUTE_KEYS) {
        ratings[key] = UNSHIFTED.has(key) ? attributes[key] : clamp(attributes[key] + delta);
      }
      return { ...player, ratings };
    }),
  };
}

/**
 * Set a unit to a target rating by shifting it the difference.
 *
 * Overall ratings read attributes back through their profiles, so a shift of
 * one point can move a unit by slightly more than one. A second, corrective
 * pass absorbs that, and the clamp at the ends of the scale.
 */
export function setUnitRating(club: Competitor, unit: Unit, target: number): Competitor {
  let adjusted = club;
  for (let pass = 0; pass < 2; pass += 1) {
    const gap = Math.round(target - unitRatings(adjusted)[unit]);
    if (gap === 0) break;
    adjusted = shiftUnit(adjusted, unit, gap);
  }
  return adjusted;
}
