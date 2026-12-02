import { Rng, createSeason, playSeason, standings, type Competitor, type Fixture, type FixtureResult } from '@sportsim/core';
import { describe, expect, it } from 'vitest';
import { FullMatch } from './full';
import { football } from './index';
import { footballCompetitors, footballLeague } from './league';
import { withSquads } from './squad';

const fixture: Fixture = { id: 'full-test', round: 1, competitorIds: ['liverpool', 'burnley'] };
// The bundled league, real squads included.
const clubs = footballLeague().competitors;
const pair = [clubs.find((c) => c.id === 'liverpool')!, clubs.find((c) => c.id === 'burnley')!];

function play(seed: string, sides: Competitor[] = pair): FixtureResult {
  return football.simulate(fixture, sides, new Rng(seed));
}

function goals(result: FixtureResult): number {
  return result.competitors.reduce((sum, side) => sum + (side.score ?? 0), 0);
}

describe('FullMatch', () => {
  it('is deterministic for a given seed', () => {
    expect(play('full-1')).toEqual(play('full-1'));
  });

  it('produces a result the live feed agrees with exactly', () => {
    const fast = football.simulate(fixture, pair, new Rng('agree'));

    const live = football.createLive(fixture, pair, new Rng('agree'));
    const collected = [];
    while (!live.done) collected.push(...live.step());
    const final = live.snapshot();

    expect(final.competitors).toEqual(fast.competitors);
    expect(final.players).toEqual(fast.players);
    expect(collected).toEqual(fast.events);
  });

  it('attributes every goal to a player on the pitch', () => {
    for (let i = 0; i < 60; i += 1) {
      const result = play(`attr-${i}`);
      const lines = result.players ?? [];
      const onPitch = new Set(lines.map((line) => line.playerId));

      const goalEvents = result.events.filter((event) => event.type === 'goal');
      expect(goalEvents).toHaveLength(goals(result));
      for (const event of goalEvents) expect(onPitch.has(event.playerId!)).toBe(true);

      const credited = lines.reduce((sum, line) => sum + (line.stats.goals ?? 0), 0);
      expect(credited).toBe(goals(result));
    }
  });

  it('never credits more assists than goals, per side', () => {
    for (let i = 0; i < 60; i += 1) {
      const result = play(`assists-${i}`);
      for (const side of result.competitors) {
        const assists = (result.players ?? [])
          .filter((line) => line.competitorId === side.competitorId)
          .reduce((sum, line) => sum + (line.stats.assists ?? 0), 0);
        expect(assists).toBeLessThanOrEqual(side.score ?? 0);
      }
    }
  });

  it('keeps the box score internally consistent', () => {
    for (let i = 0; i < 60; i += 1) {
      const result = play(`box-${i}`);
      for (const side of result.competitors) {
        const s = side.stats;
        expect(s.sot ?? 0).toBeGreaterThanOrEqual(side.score ?? 0);
        expect(s.shots ?? 0).toBeGreaterThanOrEqual(s.sot ?? 0);
        expect(s.passAccuracy ?? 0).toBeGreaterThanOrEqual(0);
        expect(s.passAccuracy ?? 0).toBeLessThanOrEqual(100);
      }
      const possession = result.competitors.reduce((sum, side) => sum + (side.stats.possession ?? 0), 0);
      expect(possession).toBeGreaterThanOrEqual(99);
      expect(possession).toBeLessThanOrEqual(101);
    }
  });

  it('gives all twenty-two starters a line with minutes played', () => {
    const result = play('lines');
    const lines = result.players ?? [];
    expect(lines).toHaveLength(22);
    for (const line of lines) {
      expect(line.stats.minutes).toBeGreaterThan(0);
      expect(line.stats.minutes).toBeLessThanOrEqual(90);
    }
  });

  it('takes a sent-off player out of the match', () => {
    // Search for a match with a red card, then check the player stopped there.
    for (let i = 0; i < 400; i += 1) {
      const result = play(`red-${i}`);
      const red = result.events.find((event) => event.type === 'red');
      if (!red) continue;

      const line = result.players!.find((entry) => entry.playerId === red.playerId)!;
      expect(line.stats.minutes).toBe(red.t);
      // Nothing he does can be recorded after the minute he went off.
      const later = result.events.filter((event) => event.playerId === red.playerId && event.t > red.t);
      expect(later).toHaveLength(0);
      return;
    }
    throw new Error('No red card in 400 matches; the discipline model has changed');
  });

  it('sends a player off for a second booking', () => {
    for (let i = 0; i < 1500; i += 1) {
      const result = play(`second-${i}`);
      const second = result.events.find((event) => event.type === 'red' && event.detail?.startsWith('Second'));
      if (!second) continue;

      const yellows = result.events.filter((event) => event.type === 'yellow' && event.playerId === second.playerId);
      expect(yellows).toHaveLength(1);
      return;
    }
    throw new Error('No second yellow in 1500 matches; the discipline model has changed');
  });

  it('plays clubs that have no squad by generating one', () => {
    const bare = footballCompetitors().slice(0, 2);
    const result = football.simulate({ ...fixture, competitorIds: bare.map((c) => c.id) }, bare, new Rng('bare'));
    expect(result.players).toHaveLength(22);
  });

  it('runs to ninety minutes plus added time', () => {
    const match = new FullMatch(fixture, pair, new Rng('clock'));
    expect(match.duration).toBeGreaterThanOrEqual(92);
    expect(match.duration).toBeLessThanOrEqual(96);
    while (!match.done) match.step();
    expect(match.clock).toBe(match.duration);
  });

  it('makes the better side win far more often, but not always', () => {
    let wins = 0;
    for (let i = 0; i < 300; i += 1) {
      const [home, away] = play(`gap-${i}`).competitors;
      if ((home?.score ?? 0) > (away?.score ?? 0)) wins += 1;
    }
    expect(wins / 300).toBeGreaterThan(0.55);
    expect(wins / 300).toBeLessThan(0.92);
  });
});

/**
 * Calibration guards. Ranges are a little wider than the targets in
 * scripts/calibrate.ts so the suite does not flake, but tight enough that a
 * change which makes football stop looking like football fails here.
 */
describe('full engine calibration', () => {
  const results: FixtureResult[] = [];
  const tables: number[] = [];
  for (let i = 0; i < 2; i += 1) {
    const season = playSeason(football, createSeason(football, { seed: `guard-${i}` }));
    results.push(...season.results);
    tables.push(standings(football, season)[0]!.points);
  }

  const perMatch = (key: string) =>
    results.reduce((sum, r) => sum + r.competitors.reduce((s, c) => s + (c.stats[key] ?? 0), 0), 0) / results.length;
  const perTeam = (key: string) => perMatch(key) / 2;

  it('scores like a top division', () => {
    const avg = results.reduce((sum, r) => sum + goals(r), 0) / results.length;
    expect(avg).toBeGreaterThan(2.4);
    expect(avg).toBeLessThan(3.2);
  });

  it('produces realistic shot volumes', () => {
    expect(perMatch('shots')).toBeGreaterThan(21);
    expect(perMatch('shots')).toBeLessThan(31);
    expect(perMatch('sot')).toBeGreaterThan(7);
    expect(perMatch('sot')).toBeLessThan(10.5);
  });

  it('credits tackles at a real rate, not every ball won', () => {
    expect(perTeam('tackles')).toBeGreaterThan(12);
    expect(perTeam('tackles')).toBeLessThan(25);
  });

  it('passes like a modern side', () => {
    expect(perTeam('passes')).toBeGreaterThan(380);
    expect(perTeam('passes')).toBeLessThan(540);
    expect(perTeam('passAccuracy')).toBeGreaterThan(76);
    expect(perTeam('passAccuracy')).toBeLessThan(88);
  });

  it('keeps discipline in a real range', () => {
    expect(perMatch('fouls')).toBeGreaterThan(17);
    expect(perMatch('fouls')).toBeLessThan(25);
    expect(perMatch('yellow')).toBeGreaterThan(3);
    expect(perMatch('yellow')).toBeLessThan(5);
    expect(perMatch('red')).toBeLessThan(0.3);
  });

  it('gives the home side an edge, without making it decisive', () => {
    const home = results.filter((r) => (r.competitors[0]?.score ?? 0) > (r.competitors[1]?.score ?? 0)).length;
    const away = results.filter((r) => (r.competitors[1]?.score ?? 0) > (r.competitors[0]?.score ?? 0)).length;
    expect(home).toBeGreaterThan(away);
    expect(away / results.length).toBeGreaterThan(0.25);
  });

  it('crowns a champion with a believable points total', () => {
    for (const points of tables) {
      expect(points).toBeGreaterThan(75);
      expect(points).toBeLessThan(106);
    }
  });
});

/**
 * How much talent matters. League averages cannot catch an engine where the
 * better side hammers the weaker one every week while even games balance the
 * totals out, so these pin the shape of results across fixed matchups.
 */
describe('full engine talent gaps', () => {
  function club(id: string, attack: number, midfield: number, defence: number): Competitor {
    return { id, name: id, short: id.slice(0, 3).toUpperCase(), ratings: { attack, midfield, defence } };
  }

  function sample(home: Competitor, away: Competitor, runs: number) {
    const sides = withSquads([home, away], 'gap-test');
    const match: Fixture = { id: 'gap-test', round: 1, competitorIds: [home.id, away.id] };
    let wins = 0;
    let bySix = 0;
    let goalsFor = 0;
    let shotsFor = 0;
    let shotsAgainst = 0;

    for (let i = 0; i < runs; i += 1) {
      const result = football.simulate(match, sides, new Rng(`gap-test-${home.id}-${i}`));
      const [h, a] = result.competitors;
      const hs = h?.score ?? 0;
      const as = a?.score ?? 0;
      if (hs > as) wins += 1;
      if (hs - as >= 6) bySix += 1;
      goalsFor += hs;
      shotsFor += h?.stats.shots ?? 0;
      shotsAgainst += a?.stats.shots ?? 0;
    }

    return { win: wins / runs, bySix: bySix / runs, goalsFor: goalsFor / runs, shotRatio: shotsFor / Math.max(1, shotsAgainst) };
  }

  it('keeps freak scorelines out of even matches', () => {
    const even = sample(club('even-a', 80, 80, 80), club('even-b', 80, 80, 80), 400);
    expect(even.bySix).toBeLessThan(0.01);
  });

  it('lets a top side beat a bottom side most weeks without hammering them every week', () => {
    // The real squads, so this pins the fixture people would actually ask about.
    const [liverpool, burnley] = pair as [Competitor, Competitor];
    const gap = sample(liverpool, burnley, 400);
    expect(gap.win).toBeGreaterThan(0.7);
    expect(gap.win).toBeLessThan(0.95);
    expect(gap.goalsFor).toBeLessThan(3.4);
    expect(gap.shotRatio).toBeLessThan(5);
    expect(gap.bySix).toBeLessThan(0.06);
  });

  it('makes a hammering possible, but not routine, when the gap is huge', () => {
    const huge = sample(club('giant', 90, 90, 88), club('minnow', 70, 70, 70), 400);
    expect(huge.bySix).toBeGreaterThan(0.01);
    expect(huge.bySix).toBeLessThan(0.25);
  });
});
