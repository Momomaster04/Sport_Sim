import { Rng, createSeason, playSeason, type FixtureResult } from '@sportsim/core';
import { describe, expect, it } from 'vitest';
import { football } from './index';
import { footballLeague } from './league';
import { matchRating } from './ratings';
import { derived, per90, playerSeasonRows, teamOfTheSeason, teamOfTheWeek, teamSeasonRows } from './stats';

const league = footballLeague();
const liverpool = league.competitors.find((club) => club.id === 'liverpool')!;
const burnley = league.competitors.find((club) => club.id === 'burnley')!;
const play = (seed: string): FixtureResult =>
  football.simulate({ id: 'stats', round: 1, competitorIds: ['liverpool', 'burnley'] }, [liverpool, burnley], new Rng(seed));

describe('engine stats', () => {
  it('adds each side of player xG up to the team xG', () => {
    for (let i = 0; i < 40; i += 1) {
      const result = play(`xg-${i}`);
      for (const side of result.competitors) {
        const players = (result.players ?? []).filter((line) => line.competitorId === side.competitorId);
        const sum = players.reduce((total, line) => total + (line.stats.xg ?? 0), 0);
        expect(Math.abs(sum - (side.stats.xg ?? 0))).toBeLessThan(0.1);
      }
    }
  });

  it('names exactly one player of the match, and only at full time', () => {
    const result = play('motm');
    expect((result.players ?? []).filter((line) => line.stats.motm)).toHaveLength(1);

    const live = football.createLive({ id: 'live', round: 1, competitorIds: ['liverpool', 'burnley'] }, [liverpool, burnley], new Rng('motm'));
    for (let minute = 0; minute < 30; minute += 1) live.step();
    expect((live.snapshot().players ?? []).some((line) => line.stats.motm)).toBe(false);
  });

  it('gives a clean sheet only to a side that conceded nothing', () => {
    for (let i = 0; i < 60; i += 1) {
      const result = play(`cs-${i}`);
      for (const side of result.competitors) {
        const conceded = result.competitors.find((other) => other !== side)?.score ?? 0;
        const lines = (result.players ?? []).filter((line) => line.competitorId === side.competitorId);
        if (conceded > 0) for (const line of lines) expect(line.stats.cleanSheet ?? 0).toBe(0);
      }
    }
  });

  it('rates every player who played, within the scale', () => {
    for (const line of play('ratings').players ?? []) {
      expect(line.stats.rating).toBeGreaterThanOrEqual(3);
      expect(line.stats.rating).toBeLessThanOrEqual(10);
    }
  });

  it('evens out goals prevented across a season of goalkeepers', () => {
    const season = playSeason(football, createSeason(football, { seed: 'prevented' }));
    const keepers = playerSeasonRows(season).filter((row) => row.player.position === 'GK');
    const prevented = keepers.reduce((sum, row) => sum + (derived(row.totals).goalsPrevented ?? 0), 0);
    const matches = keepers.reduce((sum, row) => sum + row.appearances, 0);
    expect(Math.abs(prevented / matches)).toBeLessThan(0.1);
  });
});

describe('matchRating', () => {
  const ordinary = { minutes: 90, passes: 30, passesCompleted: 23 };

  it('rates a quiet, ordinary game close to the middle of the scale', () => {
    const rating = matchRating(ordinary, 'FW', { scored: 1, conceded: 1 });
    expect(rating).toBeGreaterThan(6.2);
    expect(rating).toBeLessThan(7.2);
  });

  it('rates a hat-trick in a win as outstanding', () => {
    const rating = matchRating({ ...ordinary, goals: 3, shots: 5, sot: 4, xg: 1.4 }, 'FW', { scored: 3, conceded: 0 });
    expect(rating).toBeGreaterThan(8.8);
  });

  it('punishes a red card, however early it came', () => {
    const early = matchRating({ minutes: 20, red: 1 }, 'DF', { scored: 0, conceded: 2 });
    expect(early).toBeLessThan(5.5);
  });

  it('credits a keeper who kept out more than expected, even in defeat', () => {
    const heroic = matchRating({ minutes: 90, saves: 8, conceded: 2, xgFaced: 4 }, 'GK', { scored: 0, conceded: 2 });
    const beaten = matchRating({ minutes: 90, saves: 1, conceded: 2, xgFaced: 0.8 }, 'GK', { scored: 0, conceded: 2 });
    expect(heroic).toBeGreaterThan(beaten + 1);
  });

  it('favours a defender who kept a clean sheet over one who shipped three', () => {
    const tight = matchRating({ ...ordinary, cleanSheet: 1 }, 'DF', { scored: 1, conceded: 0 });
    const leaky = matchRating(ordinary, 'DF', { scored: 1, conceded: 3 });
    expect(tight).toBeGreaterThan(leaky + 0.5);
  });

  it('keeps a short appearance close to neutral', () => {
    const cameo = matchRating({ minutes: 15, dribbles: 3, keyPasses: 2 }, 'FW', { scored: 1, conceded: 1 });
    const full = matchRating({ minutes: 90, dribbles: 3, keyPasses: 2 }, 'FW', { scored: 1, conceded: 1 });
    expect(Math.abs(cameo - 6.85)).toBeLessThan(Math.abs(full - 6.85) + 0.5);
  });
});

describe('season stats', () => {
  const season = playSeason(football, createSeason(football, { seed: 'season-stats' }));

  it('works out per 90 and refuses tiny samples', () => {
    expect(per90(10, 900)).toBe(1);
    expect(per90(1, 20)).toBeUndefined();
  });

  it('derives ratios safely, with nothing to divide by', () => {
    expect(derived({ passes: 100, passesCompleted: 85 }).passAccuracy).toBe(85);
    expect(derived({}).passAccuracy).toBeUndefined();
    expect(derived({ saves: 3, conceded: 1 }).savePercent).toBe(75);
  });

  it('accounts for every goal in the player rows', () => {
    const goals = season.results.reduce((sum, result) => sum + result.competitors.reduce((inner, side) => inner + (side.score ?? 0), 0), 0);
    const scored = playerSeasonRows(season).reduce((sum, row) => sum + (row.totals.goals ?? 0), 0);
    expect(scored).toBe(goals);
  });

  it('gives every player who played an average rating', () => {
    for (const row of playerSeasonRows(season)) {
      expect(row.rating).toBeGreaterThan(3);
      expect(row.rating).toBeLessThan(10);
    }
  });

  it('balances the team table', () => {
    const rows = teamSeasonRows(season);
    expect(rows).toHaveLength(20);
    for (const row of rows) {
      expect(row.played).toBe(38);
      expect(row.cleanSheets).toBeLessThanOrEqual(38);
    }
    const scored = rows.reduce((sum, row) => sum + row.goalsFor, 0);
    const conceded = rows.reduce((sum, row) => sum + row.goalsAgainst, 0);
    expect(scored).toBe(conceded);
  });

  it('picks a team of the week in shape, from that round only', () => {
    const eleven = teamOfTheWeek(season, 5);
    expect(eleven).toHaveLength(11);
    const count = (position: string) => eleven.filter((pick) => pick.player.position === position).length;
    expect([count('GK'), count('DF'), count('MF'), count('FW')]).toEqual([1, 4, 3, 3]);

    const inRound = new Set(
      season.results.filter((result) => result.round === 5).flatMap((result) => (result.players ?? []).map((line) => line.playerId)),
    );
    for (const pick of eleven) expect(inRound.has(pick.player.id)).toBe(true);
  });

  it('keeps one-off cameos out of the team of the season', () => {
    const eleven = teamOfTheSeason(season);
    expect(eleven).toHaveLength(11);
    const rows = new Map(playerSeasonRows(season).map((row) => [row.player.id, row]));
    for (const pick of eleven) expect(rows.get(pick.player.id)!.appearances).toBeGreaterThanOrEqual(16);
  });
});
