import { Rng, type Competitor, type LeagueTemplate, type Player, type PlayerPosition, type SportId } from '@sportsim/core';
import { bundledLeagues, generateHeight } from '@sportsim/football';

const VERSION = 1;
const KEY = `sportsim:${VERSION}:datasets`;

const POSITIONS: PlayerPosition[] = ['GK', 'DF', 'MF', 'FW'];

/** Datasets that ship with the app, which cannot be deleted or overwritten. */
export function builtInDatasets(sportId: SportId): LeagueTemplate[] {
  const all = sportId === 'football' ? bundledLeagues() : [];
  return all.map((league) => ({ ...league, custom: false }));
}

/**
 * Fill in what an older copy is missing.
 *
 * A copied or imported season is frozen at the moment it was made, so one made
 * before managers, grounds or heights existed has none of them, and nothing
 * else would ever add them. Gaps are filled from the matching club or player
 * in the bundled season, and a player with no match gets a typical height for
 * his position. Only gaps are filled: anything already set, including every
 * edit made by hand, is left exactly as it is.
 */
export function backfill(league: LeagueTemplate, reference: readonly LeagueTemplate[]): LeagueTemplate {
  const clubs = new Map(reference.flatMap((entry) => entry.competitors).map((club) => [club.id, club]));
  const players = new Map(
    reference.flatMap((entry) => entry.competitors).flatMap((club) => (club.squad ?? []).map((player) => [player.id, player] as const)),
  );

  return {
    ...league,
    competitors: league.competitors.map((club) => {
      const match = clubs.get(club.id);
      const filled: Competitor = { ...club, ratings: { ...club.ratings } };

      if (match) {
        if (!filled.manager && match.manager) filled.manager = structuredClone(match.manager);
        if (!filled.venue && match.venue) filled.venue = { ...match.venue };
        for (const key of ['home', 'away']) {
          if (filled.ratings[key] === undefined && match.ratings[key] !== undefined) filled.ratings[key] = match.ratings[key]!;
        }
      }

      if (filled.squad) {
        filled.squad = filled.squad.map((player) => {
          if (player.height !== undefined) return player;
          const known = players.get(player.id)?.height;
          return { ...player, height: known ?? generateHeight(player.position, new Rng(`height:${player.id}`)) };
        });
      }

      return filled;
    }),
  };
}

function readCustom(): LeagueTemplate[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Re-validate on read: stored data can predate a schema change.
    return parsed.flatMap((entry) => {
      const league = parseDataset(entry);
      if (!league) return [];
      const reference = league.sportId === 'football' || league.sportId === undefined ? builtInDatasets('football') : [];
      return [{ ...backfill(league, reference), custom: true }];
    });
  } catch {
    return [];
  }
}

function writeCustom(datasets: LeagueTemplate[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(datasets));
  } catch {
    // A full or unavailable store should not interrupt editing.
  }
}

/** Every dataset available for a sport: the bundled ones first, then yours. */
export function listDatasets(sportId: SportId): LeagueTemplate[] {
  const custom = readCustom().filter((league) => (league.sportId ?? 'football') === sportId);
  return [...builtInDatasets(sportId), ...custom];
}

export function findDataset(sportId: SportId, id: string): LeagueTemplate | undefined {
  return listDatasets(sportId).find((league) => league.id === id);
}

/** Save a dataset of your own, replacing any earlier version of it. */
export function saveDataset(league: LeagueTemplate): LeagueTemplate {
  const stored: LeagueTemplate = { ...league, custom: true };
  const rest = readCustom().filter((entry) => entry.id !== stored.id);
  writeCustom([...rest, stored]);
  return stored;
}

export function deleteDataset(id: string): void {
  writeCustom(readCustom().filter((entry) => entry.id !== id));
}

/** A unique id derived from a name, so two datasets never collide. */
function uniqueId(name: string, taken: ReadonlySet<string>): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'league';

  if (!taken.has(base)) return base;
  for (let suffix = 2; ; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * Copy a dataset under a new name and season.
 *
 * This is the usual way to build a historical season: start from the closest
 * existing one, then edit the clubs and ratings rather than typing twenty
 * clubs and several hundred players from nothing.
 */
export function cloneDataset(source: LeagueTemplate, name: string, season: string): LeagueTemplate {
  const taken = new Set(listDatasets(source.sportId ?? 'football').map((entry) => entry.id));
  return {
    ...structuredClone(source),
    id: uniqueId(`${name}-${season}`, taken),
    name,
    season,
    custom: true,
  };
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asRatings(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null) return {};
  const ratings: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      ratings[key] = Math.min(99, Math.max(1, Math.round(raw)));
    }
  }
  return ratings;
}

function parsePlayer(value: unknown, index: number, clubId: string): Player | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  if (typeof raw.name !== 'string' || raw.name.trim() === '') return undefined;

  const position = POSITIONS.includes(raw.position as PlayerPosition)
    ? (raw.position as PlayerPosition)
    : 'MF';

  const player: Player = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `${clubId}-p${index + 1}`,
    name: raw.name.trim().slice(0, 60),
    position,
    ratings: asRatings(raw.ratings),
  };

  if (typeof raw.number === 'number') player.number = Math.round(raw.number);
  if (typeof raw.age === 'number') player.age = Math.round(raw.age);
  if (typeof raw.height === 'number' && raw.height >= 140 && raw.height <= 220) player.height = Math.round(raw.height);
  if (raw.custom === true) player.custom = true;

  return player;
}

function parseCompetitor(value: unknown, index: number): Competitor | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  if (typeof raw.name !== 'string' || raw.name.trim() === '') return undefined;

  const name = raw.name.trim().slice(0, 60);
  const id =
    typeof raw.id === 'string' && raw.id
      ? raw.id
      : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `club-${index + 1}`;

  const competitor: Competitor = {
    id,
    name,
    short: typeof raw.short === 'string' && raw.short ? raw.short.trim().slice(0, 4).toUpperCase() : name.slice(0, 3).toUpperCase(),
    ratings: asRatings(raw.ratings),
  };

  if (typeof raw.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(raw.color)) competitor.color = raw.color;

  if (typeof raw.manager === 'object' && raw.manager !== null) {
    const manager = raw.manager as Record<string, unknown>;
    if (typeof manager.name === 'string' && manager.name.trim()) {
      competitor.manager = { name: manager.name.trim().slice(0, 60), ratings: asRatings(manager.ratings) };
      // Kept as written: the sport decides what a style means, and treats one
      // it does not know as balanced.
      if (typeof manager.style === 'string') competitor.manager.style = manager.style.slice(0, 30);
    }
  }

  if (typeof raw.venue === 'object' && raw.venue !== null) {
    const venue = raw.venue as Record<string, unknown>;
    if (typeof venue.name === 'string' && venue.name.trim()) {
      competitor.venue = { name: venue.name.trim().slice(0, 80) };
      if (typeof venue.capacity === 'number' && venue.capacity > 0) competitor.venue.capacity = Math.round(venue.capacity);
    }
  }
  if (Array.isArray(raw.squad)) {
    const squad = raw.squad.flatMap((entry, slot) => {
      const player = parsePlayer(entry, slot, id);
      return player ? [player] : [];
    });
    if (squad.length > 0) competitor.squad = squad;
  }

  return competitor;
}

/**
 * Turn unknown JSON into a dataset, or undefined if it cannot be one.
 *
 * Written defensively because the input is a file someone picked: anything
 * malformed is dropped rather than trusted, and missing optional fields fall
 * back to sensible defaults instead of failing the whole import.
 */
export function parseDataset(value: unknown): LeagueTemplate | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;

  if (typeof raw.name !== 'string' || raw.name.trim() === '') return undefined;
  if (!Array.isArray(raw.competitors)) return undefined;

  const competitors = raw.competitors.flatMap((entry, index) => {
    const competitor = parseCompetitor(entry, index);
    return competitor ? [competitor] : [];
  });

  // A league needs at least two clubs to produce a single fixture.
  if (competitors.length < 2) return undefined;

  const name = raw.name.trim().slice(0, 60);
  const league: LeagueTemplate = {
    id:
      typeof raw.id === 'string' && raw.id
        ? raw.id
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'league',
    name,
    competitors,
    doubleRoundRobin: raw.doubleRoundRobin !== false,
  };

  if (typeof raw.season === 'string') league.season = raw.season.trim().slice(0, 20);
  if (typeof raw.sportId === 'string') league.sportId = raw.sportId as SportId;
  if (typeof raw.rounds === 'number') league.rounds = Math.round(asNumber(raw.rounds, 1));

  return league;
}

/** Pretty-printed JSON for download. */
export function exportDataset(league: LeagueTemplate): string {
  const { custom: _custom, ...rest } = league;
  return JSON.stringify(rest, null, 2);
}

/**
 * Read a dataset from JSON text and store it under a free id.
 *
 * Importing never overwrites an existing dataset: a clashing id gets a new
 * one, so bringing in a file twice gives two datasets rather than silently
 * replacing the one already there.
 */
export function importDataset(text: string): LeagueTemplate {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  const league = parseDataset(parsed);
  if (!league) {
    throw new Error('That file does not look like a league: it needs a name and at least two clubs.');
  }

  const sportId = league.sportId ?? 'football';
  const taken = new Set(listDatasets(sportId).map((entry) => entry.id));
  const id = taken.has(league.id) ? uniqueId(`${league.name}-${league.season ?? 'import'}`, taken) : league.id;

  return saveDataset({ ...league, id, sportId });
}
