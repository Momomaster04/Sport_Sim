import { Rng, type Player, type PlayerPosition } from '@sportsim/core';

/**
 * Every attribute a footballer carries, on a 1-99 scale.
 *
 * Each one has a job in the full match engine; nothing here is decoration.
 * Aggression and injury proneness are the two where higher is worse, so they
 * are left out of a player's overall rating.
 */
export const ATTRIBUTE_KEYS = [
  'finishing',
  'composure',
  'heading',
  'passing',
  'vision',
  'crossing',
  'dribbling',
  'tackling',
  'positioning',
  'workRate',
  'pace',
  'strength',
  'stamina',
  'acceleration',
  'agility',
  'jumping',
  'aggression',
  'reflexes',
  'handling',
  'oneOnOnes',
  'commandOfArea',
  'consistency',
  'injuryProneness',
] as const;

export type AttributeKey = (typeof ATTRIBUTE_KEYS)[number];
export type Attributes = Record<AttributeKey, number>;

export interface AttributeInfo {
  label: string;
  /** Three-letter abbreviation for compact tables. */
  short: string;
  /** What the attribute does in the engine, shown as a tooltip. */
  title: string;
}

export const ATTRIBUTE_INFO: Record<AttributeKey, AttributeInfo> = {
  finishing: { label: 'Finishing', short: 'FIN', title: 'Turning a chance into a goal' },
  composure: { label: 'Composure', short: 'CMP', title: 'Finishing under pressure and in one-on-ones' },
  heading: { label: 'Heading', short: 'HEA', title: 'Headed chances from crosses and corners' },
  passing: { label: 'Passing', short: 'PAS', title: 'Moving the ball up the pitch and keeping it' },
  vision: { label: 'Vision', short: 'VIS', title: 'Through balls and key passes' },
  crossing: { label: 'Crossing', short: 'CRO', title: 'Delivery from wide areas' },
  dribbling: { label: 'Dribbling', short: 'DRI', title: 'Carrying the ball past a defender' },
  tackling: { label: 'Tackling', short: 'TAC', title: 'Winning the ball in a duel' },
  positioning: { label: 'Positioning', short: 'POS', title: 'Interceptions and cutting out chances' },
  workRate: { label: 'Work rate', short: 'WRK', title: 'Pressing and tracking back' },
  pace: { label: 'Pace', short: 'PAC', title: 'Winning races and running in behind' },
  strength: { label: 'Strength', short: 'STR', title: 'Physical and aerial duels' },
  stamina: { label: 'Stamina', short: 'STA', title: 'How quickly a player tires' },
  acceleration: { label: 'Acceleration', short: 'ACC', title: 'The first few yards: getting away from a marker' },
  agility: { label: 'Agility', short: 'AGI', title: 'Turning and carrying the ball in tight spaces' },
  jumping: { label: 'Jumping', short: 'JUM', title: 'How high a player gets for a header' },
  aggression: { label: 'Aggression', short: 'AGG', title: 'Fouls and cards. Higher means more of both' },
  reflexes: { label: 'Reflexes', short: 'REF', title: 'Shot stopping' },
  handling: { label: 'Handling', short: 'HAN', title: 'Holding shots rather than spilling rebounds' },
  oneOnOnes: { label: 'One-on-ones', short: '1V1', title: 'Stopping breakaways' },
  commandOfArea: { label: 'Command of area', short: 'CMD', title: 'Claiming crosses and corners' },
  consistency: { label: 'Consistency', short: 'CON', title: 'How much form varies from match to match' },
  injuryProneness: { label: 'Injury proneness', short: 'INJ', title: 'Injury risk. Higher means more injuries' },
};

export const ATTRIBUTE_GROUPS: Array<{ id: string; label: string; keys: AttributeKey[] }> = [
  { id: 'attacking', label: 'Attacking', keys: ['finishing', 'composure', 'heading'] },
  { id: 'creating', label: 'Creating', keys: ['passing', 'vision', 'crossing', 'dribbling'] },
  { id: 'defending', label: 'Defending', keys: ['tackling', 'positioning', 'workRate'] },
  { id: 'physical', label: 'Physical', keys: ['pace', 'acceleration', 'agility', 'strength', 'jumping', 'stamina'] },
  { id: 'discipline', label: 'Discipline', keys: ['aggression'] },
  { id: 'goalkeeping', label: 'Goalkeeping', keys: ['reflexes', 'handling', 'oneOnOnes', 'commandOfArea'] },
  { id: 'hidden', label: 'Hidden', keys: ['consistency', 'injuryProneness'] },
];

/** The five ratings squads carried before the full attribute set existed. */
const LEGACY_KEYS = ['attack', 'creativity', 'defending', 'physical', 'keeping'] as const;

/**
 * How each attribute is generated for each position, as [weight, offset].
 *
 * Weight is how closely the attribute tracks the player's quality: 1 means a
 * good player is good at it, 0 means quality makes no difference. Offset
 * shifts it up or down, which is how a striker ends up a poor tackler however
 * good he is. Attributes left out of a profile track quality at half weight.
 *
 * The overall rating reads attributes back through these same profiles, which
 * is what keeps a generated player's overall equal to the quality he was
 * generated at.
 */
export type Profile = Partial<Record<AttributeKey, [number, number]>>;

const OUTFIELD_KEEPING: Profile = {
  reflexes: [0, -30],
  handling: [0, -30],
  oneOnOnes: [0, -30],
  commandOfArea: [0, -30],
};

export const GENERATION_PROFILES: Record<PlayerPosition, Profile> = {
  GK: {
    reflexes: [1, 0], handling: [0.95, 0], oneOnOnes: [0.9, 0], commandOfArea: [0.85, 0],
    positioning: [0.6, 0], passing: [0.35, -5], composure: [0.5, 0], strength: [0.5, 0],
    pace: [0.15, -5], stamina: [0.3, 0], workRate: [0.2, -5], vision: [0.2, -5],
    acceleration: [0.2, -5], agility: [0.6, 0], jumping: [0.6, 0],
    crossing: [0, -25], dribbling: [0.1, -15], finishing: [0, -30], heading: [0.1, -15], tackling: [0.1, -20],
  },
  DF: {
    tackling: [1, 0], positioning: [0.95, 0], strength: [0.8, 0], heading: [0.85, 0],
    pace: [0.6, 0], passing: [0.55, 0], workRate: [0.7, 0], composure: [0.55, 0], stamina: [0.65, 0],
    acceleration: [0.5, 0], agility: [0.4, -3], jumping: [0.8, 0],
    crossing: [0.35, -5], dribbling: [0.3, -5], vision: [0.3, -5], finishing: [0.15, -12],
    ...OUTFIELD_KEEPING,
  },
  MF: {
    passing: [1, 0], vision: [0.9, 0], dribbling: [0.75, 0], workRate: [0.8, 0], stamina: [0.8, 0],
    acceleration: [0.6, 0], agility: [0.65, 0], jumping: [0.4, -5],
    composure: [0.7, 0], tackling: [0.6, -3], positioning: [0.6, -3], finishing: [0.5, -5],
    crossing: [0.55, -3], pace: [0.6, 0], strength: [0.5, 0], heading: [0.35, -5],
    ...OUTFIELD_KEEPING,
  },
  FW: {
    finishing: [1, 0], composure: [0.85, 0], dribbling: [0.8, 0], pace: [0.8, 0], heading: [0.6, 0],
    acceleration: [0.8, 0], agility: [0.7, 0], jumping: [0.55, 0],
    strength: [0.55, 0], vision: [0.55, -3], passing: [0.55, -3], crossing: [0.45, -5],
    workRate: [0.5, 0], stamina: [0.65, 0], tackling: [0.15, -15], positioning: [0.2, -12],
    ...OUTFIELD_KEEPING,
  },
};

/**
 * The attributes that define each position, and how much each counts towards
 * the overall rating. Like FIFA, an overall is built only from what matters
 * for the position: a centre back is not marked down for poor finishing.
 */
const KEY_ATTRIBUTES: Record<PlayerPosition, Partial<Record<AttributeKey, number>>> = {
  GK: { reflexes: 35, handling: 25, oneOnOnes: 22, commandOfArea: 18 },
  DF: { tackling: 32, positioning: 30, heading: 20, strength: 18 },
  MF: { passing: 30, vision: 24, dribbling: 18, workRate: 16, stamina: 12 },
  FW: { finishing: 38, composure: 22, dribbling: 20, pace: 20 },
};

function clamp(value: number): number {
  return Math.round(Math.min(99, Math.max(1, value)));
}

/** True when a player still carries only the original five ratings. */
export function isLegacy(player: Player): boolean {
  return player.ratings.finishing === undefined && LEGACY_KEYS.some((key) => player.ratings[key] !== undefined);
}

/**
 * Build the full attribute set from the original five ratings.
 *
 * Each of the old ratings fans out to the attributes it stood for: attack
 * becomes finishing and composure, creativity becomes passing and vision, and
 * so on. A small amount of variation, seeded from the player's id, stops every
 * converted player having suspiciously identical numbers, while keeping the
 * conversion repeatable.
 */
function fromLegacy(player: Player): Attributes {
  const r = player.ratings;
  const attack = r.attack ?? 50;
  const creativity = r.creativity ?? 50;
  const defending = r.defending ?? 50;
  const physical = r.physical ?? 50;
  const keeping = r.keeping ?? 30;
  const rng = new Rng(`legacy:${player.id}`);
  const jitter = () => rng.normal(0, 2.5);

  return {
    finishing: clamp(attack + jitter()),
    composure: clamp((attack + creativity) / 2 + jitter()),
    heading: clamp((player.position === 'DF' ? (defending + physical) / 2 : (attack + physical) / 2) + jitter()),
    passing: clamp(creativity + jitter()),
    vision: clamp(creativity + jitter()),
    crossing: clamp(creativity - 3 + jitter()),
    dribbling: clamp((attack + creativity) / 2 + jitter()),
    tackling: clamp(defending + jitter()),
    positioning: clamp((player.position === 'GK' ? keeping : defending) + jitter()),
    workRate: clamp((defending + physical) / 2 + jitter()),
    pace: clamp(physical + jitter()),
    strength: clamp(physical + jitter()),
    stamina: clamp(physical + jitter()),
    acceleration: clamp(physical + jitter()),
    agility: clamp((physical + creativity) / 2 + jitter()),
    jumping: clamp(physical + jitter()),
    aggression: clamp(52 + jitter() * 3),
    reflexes: clamp(keeping + jitter()),
    handling: clamp(keeping + jitter()),
    oneOnOnes: clamp(keeping + jitter()),
    commandOfArea: clamp(keeping + jitter()),
    consistency: clamp(60 + jitter() * 2),
    injuryProneness: clamp(35 + jitter() * 3),
  };
}

/** Attributes added after squads were first saved, and what each grew out of. */
const DERIVATIONS: Partial<Record<AttributeKey, (known: Partial<Attributes>) => number | undefined>> = {
  acceleration: (a) => a.pace,
  agility: (a) => (a.dribbling !== undefined && a.pace !== undefined ? (a.dribbling + a.pace) / 2 : undefined),
  jumping: (a) => (a.heading !== undefined && a.strength !== undefined ? (a.heading + a.strength) / 2 : undefined),
};

function derived(key: AttributeKey, known: Partial<Attributes>): number {
  const value = DERIVATIONS[key]?.(known);
  return value === undefined ? 50 : clamp(value);
}

/**
 * How a height reads on the attribute scale: 180cm is average, and each
 * centimetre either side is worth two and a half points.
 */
export function heightScore(height: number | undefined): number {
  return clamp(50 + ((height ?? 181) - 180) * 2.5);
}

/**
 * Derived values are cached per player object. That is safe because players
 * are never edited in place anywhere in the project: every edit builds a new
 * object, so a cached entry can never go stale. The cached attributes are
 * frozen so that a future in-place edit fails loudly rather than silently
 * corrupting the cache.
 */
const attributeCache = new WeakMap<Player, Readonly<Attributes>>();
const overallCache = new WeakMap<Player, number>();

/**
 * A player's full attributes, whatever shape the stored data is in.
 *
 * Squads saved or imported before the full set existed are converted on the
 * fly. An attribute added later is derived from the ones it grew out of, so a
 * player saved before acceleration existed gets his pace rather than a flat
 * 50. Anything else missing from a hand-edited player falls back to a middling
 * value, so the engine can always read every key.
 */
export function attributesOf(player: Player): Readonly<Attributes> {
  const cached = attributeCache.get(player);
  if (cached) return cached;

  let out: Attributes;
  if (isLegacy(player)) {
    out = fromLegacy(player);
  } else {
    out = {} as Attributes;
    const missing: AttributeKey[] = [];
    for (const key of ATTRIBUTE_KEYS) {
      const value = player.ratings[key];
      if (typeof value === 'number' && Number.isFinite(value)) out[key] = clamp(value);
      else missing.push(key);
    }
    for (const key of missing) out[key] = derived(key, out);
  }

  const frozen = Object.freeze(out);
  attributeCache.set(player, frozen);
  return frozen;
}

/**
 * A single headline number for a player at his position, FIFA style.
 *
 * Each key attribute is read back through the generation profile to estimate
 * the quality that would produce it, and those estimates are averaged. So a
 * striker whose finishing is 90 reads as a 90-quality striker, whether the
 * generator made him or someone typed him in.
 */
export function overall(player: Player): number {
  const cached = overallCache.get(player);
  if (cached !== undefined) return cached;

  const attributes = attributesOf(player);
  const profile = GENERATION_PROFILES[player.position];

  let total = 0;
  let weightSum = 0;
  for (const [key, importance] of Object.entries(KEY_ATTRIBUTES[player.position]) as Array<[AttributeKey, number]>) {
    const [weight, offset] = profile[key] ?? [1, 0];
    total += (50 + (attributes[key] - 50 - offset) / weight) * importance;
    weightSum += importance;
  }

  const rating = clamp(weightSum ? total / weightSum : 50);
  overallCache.set(player, rating);
  return rating;
}

/**
 * Adjust a player's key attributes so his overall lands on a target.
 *
 * Each key attribute moves by the gap scaled by how strongly it tracks quality
 * for his position, which moves the overall by almost exactly the gap. A
 * couple of passes absorb the rounding and the ends of the scale. Everything
 * else about the player, including his style, is left as it was.
 */
export function pinOverall(player: Player, target: number): Player {
  const profile = GENERATION_PROFILES[player.position];
  const keys = Object.keys(KEY_ATTRIBUTES[player.position]) as AttributeKey[];
  let current = player;

  for (let pass = 0; pass < 3; pass += 1) {
    const gap = target - overall(current);
    if (gap === 0) break;

    const ratings: Record<string, number> = { ...attributesOf(current) };
    for (const key of keys) {
      const [weight] = profile[key] ?? [1, 0];
      ratings[key] = clamp((ratings[key] ?? 50) + gap * weight);
    }
    current = { ...current, ratings };
  }

  return current;
}

/**
 * Collapse a player back to the original five ratings.
 *
 * The quick engine still reasons in those five, so this is what lets it play
 * squads that carry the full set. A legacy player is returned untouched rather
 * than round-tripped, so existing quick-sim results do not drift.
 */
export function quickRatings(player: Player): Record<(typeof LEGACY_KEYS)[number], number> {
  if (isLegacy(player)) {
    return {
      attack: player.ratings.attack ?? 50,
      creativity: player.ratings.creativity ?? 50,
      defending: player.ratings.defending ?? 50,
      physical: player.ratings.physical ?? 50,
      keeping: player.ratings.keeping ?? 30,
    };
  }

  const a = attributesOf(player);
  return {
    attack: a.finishing * 0.5 + a.composure * 0.2 + a.dribbling * 0.3,
    creativity: a.passing * 0.45 + a.vision * 0.35 + a.dribbling * 0.2,
    defending: a.tackling * 0.5 + a.positioning * 0.5,
    physical: (a.pace + a.strength + a.stamina) / 3,
    keeping: (a.reflexes + a.handling + a.oneOnOnes + a.commandOfArea) / 4,
  };
}
