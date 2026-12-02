import { Rng, type Competitor, type Fixture, type FixtureResult } from '@sportsim/core';
import { describe, expect, it } from 'vitest';
import { CLUBS_2025_26 } from './data/premier-league-2025-26-clubs';
import { football } from './index';
import { footballCompetitors, footballLeague } from './league';
import { generateSquad } from './squad';
import { NEUTRAL, STYLES, awayFactor, effectsFor, homeFactor, isStyle, styleOf, type StyleId } from './styles';

/**
 * Two clubs of identical quality, built from the same squad, so that any
 * difference in results comes from the style, the ground or the manager alone.
 */
function twin(id: string, style: StyleId, extra: Partial<Competitor> = {}): Competitor {
  const base: Competitor = { id: 'twin', name: 'Twin', short: 'TWN', ratings: { attack: 80, midfield: 80, defence: 80 } };
  const squad = generateSquad(base, 'twin').map((player) => ({ ...player, id: player.id.replace('twin', id) }));
  return { ...base, ...extra, id, name: id, short: id.slice(0, 3).toUpperCase(), squad, manager: { name: id, style, ratings: { tactics: 75 } } };
}

function play(home: Competitor, away: Competitor, runs: number): FixtureResult[] {
  const fixture: Fixture = { id: 'style-test', round: 1, competitorIds: [home.id, away.id] };
  return Array.from({ length: runs }, (_, i) => football.simulate(fixture, [home, away], new Rng(`style-${home.id}-${away.id}-${i}`)));
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const homeStat = (results: FixtureResult[], key: string) => mean(results.map((r) => r.competitors[0]?.stats[key] ?? 0));
const playerStat = (results: FixtureResult[], clubId: string, key: string) =>
  mean(results.map((r) => (r.players ?? []).filter((line) => line.competitorId === clubId).reduce((sum, line) => sum + (line.stats[key] ?? 0), 0)));

describe('style effects', () => {
  it('leaves a balanced side exactly as the engine was calibrated', () => {
    expect(effectsFor(twin('balanced', 'balanced'))).toEqual(NEUTRAL);
  });

  it('lets a better manager get more of his style out of a side', () => {
    const sharp = effectsFor({ ...twin('a', 'possession'), manager: { name: 'a', style: 'possession', ratings: { tactics: 95 } } });
    const blunt = effectsFor({ ...twin('b', 'possession'), manager: { name: 'b', style: 'possession', ratings: { tactics: 55 } } });
    expect(sharp.patience).toBeGreaterThan(blunt.patience);
    expect(blunt.patience).toBeGreaterThan(NEUTRAL.patience);
  });

  it('treats an unknown style as balanced', () => {
    const odd = { ...twin('odd', 'balanced'), manager: { name: 'odd', style: 'tiki-taka-plus' } };
    expect(styleOf(odd)).toBe('balanced');
    expect(isStyle('lowBlock')).toBe(true);
    expect(isStyle('nonsense')).toBe(false);
  });

  it('scales home advantage by the ground and the visitors', () => {
    const fortress = { ...twin('f', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, home: 66 } };
    const neutralGround = { ...twin('n', 'balanced') };
    const goodTravellers = { ...twin('t', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, away: 60 } };
    expect(homeFactor(fortress)).toBeCloseTo(1.32);
    expect(homeFactor(neutralGround)).toBe(1);
    expect(awayFactor(goodTravellers)).toBeCloseTo(0.8);
  });
});

describe('how styles play', () => {
  const runs = 250;

  it('lets a possession side keep the ball against a low block', () => {
    const results = play(twin('poss', 'possession'), twin('block', 'lowBlock'), runs);
    expect(homeStat(results, 'possession')).toBeGreaterThan(58);
  });

  it('makes a direct side go long far more than a possession side', () => {
    const opponent = twin('opp', 'balanced');
    const direct = play(twin('dir', 'direct'), opponent, runs);
    const patient = play(twin('pos', 'possession'), opponent, runs);
    expect(playerStat(direct, 'dir', 'longBalls')).toBeGreaterThan(playerStat(patient, 'pos', 'longBalls') * 3);
  });

  it('leaves space behind a high line for long balls', () => {
    // Only the line changes between the two runs. Comparing a high press with a
    // low block directly would mix in a second, real effect: a side being
    // pressed is forced to go long from its own defence, through worse passers
    // under pressure, so its long balls are worse whatever the line.
    const effects = STYLES.highPress.effects as { line: number };
    const original = effects.line;
    const completion = (results: FixtureResult[]) =>
      playerStat(results, 'dir', 'aerialsWon') / playerStat(results, 'dir', 'longBalls');

    try {
      const highLine = completion(play(twin('dir', 'direct'), twin('press', 'highPress'), runs));
      effects.line = 0;
      const flatLine = completion(play(twin('dir', 'direct'), twin('press', 'highPress'), runs));
      expect(highLine).toBeGreaterThan(flatLine + 0.03);
    } finally {
      effects.line = original;
    }
  });

  it('makes a low block harder to create chances against than a balanced side', () => {
    const attacker = twin('att', 'possession');
    const vsBlock = play(attacker, twin('block', 'lowBlock'), runs);
    const vsBalanced = play(attacker, twin('bal', 'balanced'), runs);
    expect(homeStat(vsBlock, 'xg')).toBeLessThan(homeStat(vsBalanced, 'xg'));
  });
});

describe('home advantage by ground', () => {
  // Goal difference rather than wins: a few points of home-win rate is a real
  // difference but easily lost in the noise of who happens to win each match.
  const homeMargin = (results: FixtureResult[]) =>
    mean(results.map((r) => (r.competitors[0]?.score ?? 0) - (r.competitors[1]?.score ?? 0)));

  it('gives a home side more lift at a fortress than at a quiet ground', () => {
    const visitor = twin('visitor', 'balanced');
    const fortress = { ...twin('fortress', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, home: 70 } };
    const quiet = { ...twin('quiet', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, home: 35 } };
    expect(homeMargin(play(fortress, visitor, 1500))).toBeGreaterThan(homeMargin(play(quiet, visitor, 1500)));
   }, 60_000);

  it('lets a side that travels well blunt that lift', () => {
    const host = { ...twin('host', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, home: 65 } };
    const tourists = { ...twin('tourists', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, away: 70 } };
    const homebodies = { ...twin('homebodies', 'balanced'), ratings: { attack: 80, midfield: 80, defence: 80, away: 30 } };
    expect(homeMargin(play(host, tourists, 1500))).toBeLessThan(homeMargin(play(host, homebodies, 1500)));
   }, 60_000);

  it('gives no edge at all on neutral ground', () => {
    const a = twin('a', 'balanced');
    const b = twin('b', 'balanced');
    const fixture: Fixture = { id: 'neutral', round: 1, competitorIds: ['a', 'b'], neutral: true };
    const results = Array.from({ length: 1500 }, (_, i) => football.simulate(fixture, [a, b], new Rng(`neutral-${i}`)));
    expect(Math.abs(homeMargin(results))).toBeLessThan(0.08);
   }, 60_000);
});

describe('height in a direct game', () => {
  it('lets a tall target man win more long balls than a short one', () => {
    const opponent = twin('opp', 'balanced');
    const withHeight = (id: string, height: number) => {
      const side = twin(id, 'direct');
      return { ...side, squad: side.squad!.map((player) => (player.position === 'FW' ? { ...player, height } : player)) };
    };
    const tall = play(withHeight('tall', 196), opponent, 250);
    const short = play(withHeight('short', 170), opponent, 250);
    expect(playerStat(tall, 'tall', 'aerialsWon')).toBeGreaterThan(playerStat(short, 'short', 'aerialsWon'));
  });
});

describe('2025/26 club identity', () => {
  it('gives every club a manager, a known style and a ground', () => {
    for (const club of footballLeague().competitors) {
      expect(club.manager?.name, club.name).toBeTruthy();
      expect(isStyle(club.manager?.style), `${club.name} style`).toBe(true);
      expect(club.venue?.name, club.name).toBeTruthy();
      expect(club.ratings.home, club.name).toBeGreaterThan(0);
      expect(club.ratings.away, club.name).toBeGreaterThan(0);
    }
  });

  it('only lists clubs that are in the league', () => {
    const ids = new Set(footballCompetitors().map((club) => club.id));
    for (const id of Object.keys(CLUBS_2025_26)) expect(ids.has(id), id).toBe(true);
  });

  it('uses every style somewhere in the league', () => {
    const used = new Set(footballLeague().competitors.map(styleOf));
    for (const style of Object.keys(STYLES)) expect(used.has(style as StyleId), style).toBe(true);
  });
});
