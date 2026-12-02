/**
 * Measure an engine against real-world averages.
 *
 * Plays a full Premier League season several times over and prints per-match
 * averages beside the figures the engine is meant to reproduce. Run it after
 * changing any engine constant.
 *
 *   npm run calibrate
 *   npm run calibrate -- --engine=quick --seasons=3
 */
import {
  Rng,
  createSeason,
  playSeason,
  playerTotals,
  standings,
  type Competitor,
  type FixtureResult,
} from '@sportsim/core';
import { football, footballLeague, footballQuick, withSquads } from '@sportsim/football';

function arg(name: string, fallback: string): string {
  const match = process.argv.find((value) => value.startsWith(`--${name}=`));
  return match ? match.slice(name.length + 3) : fallback;
}

const engine = arg('engine', 'full') === 'quick' ? footballQuick : football;
const seasons = Number(arg('seasons', '5'));

/**
 * Premier League per-match averages, both sides combined unless noted.
 * Rounded figures from recent seasons; the ranges are what counts as on target.
 */
const TARGETS: Array<{ key: string; label: string; low: number; high: number }> = [
  { key: 'goals', label: 'Goals', low: 2.6, high: 3.0 },
  { key: 'shots', label: 'Shots', low: 23, high: 28 },
  { key: 'sot', label: 'Shots on target', low: 7.8, high: 9.5 },
  { key: 'xg', label: 'xG', low: 2.5, high: 3.0 },
  { key: 'corners', label: 'Corners', low: 9, high: 11.5 },
  { key: 'fouls', label: 'Fouls', low: 18.5, high: 23.5 },
  { key: 'yellow', label: 'Yellow cards', low: 3.3, high: 4.5 },
  { key: 'red', label: 'Red cards', low: 0.07, high: 0.18 },
  { key: 'passes', label: 'Passes per team', low: 400, high: 520 },
  { key: 'passAccuracy', label: 'Pass accuracy %', low: 78, high: 86 },
  { key: 'tackles', label: 'Tackles per team', low: 14, high: 22 },
  { key: 'homeWin', label: 'Home win %', low: 40, high: 49 },
  { key: 'draw', label: 'Draw %', low: 20, high: 28 },
  { key: 'awayWin', label: 'Away win %', low: 27, high: 35 },
];

const sums: Record<string, number> = {};
const add = (key: string, value: number) => (sums[key] = (sums[key] ?? 0) + value);

let matches = 0;
let champions = '';
let bottom = 0;
let golden = 0;
let assisted = 0;
let goalsTotal = 0;
const started = Date.now();

for (let i = 0; i < seasons; i += 1) {
  const season = playSeason(engine, createSeason(engine, { seed: `calibrate-${i}` }));

  for (const result of season.results as FixtureResult[]) {
    const [home, away] = result.competitors;
    if (!home || !away) continue;
    matches += 1;

    const h = home.score ?? 0;
    const a = away.score ?? 0;
    add('goals', h + a);
    add(h > a ? 'homeWin' : h === a ? 'draw' : 'awayWin', 100);

    for (const key of ['shots', 'sot', 'xg', 'corners', 'fouls', 'yellow', 'red']) {
      add(key, (home.stats[key] ?? 0) + (away.stats[key] ?? 0));
    }
    // Passing figures are per team, so average the two sides.
    add('passes', ((home.stats.passes ?? 0) + (away.stats.passes ?? 0)) / 2);
    add('passAccuracy', ((home.stats.passAccuracy ?? 0) + (away.stats.passAccuracy ?? 0)) / 2);
    add('tackles', ((home.stats.tackles ?? 0) + (away.stats.tackles ?? 0)) / 2);
  }

  const table = standings(engine, season);
  const top = table[0];
  bottom += table[table.length - 1]?.points ?? 0;
  champions += `${season.competitors.find((club) => club.id === top?.competitorId)?.short ?? '?'}(${top?.points}) `;

  const totals = playerTotals(season.results);
  golden += Math.max(0, ...totals.map((entry) => entry.stats.goals ?? 0));
  goalsTotal += totals.reduce((sum, entry) => sum + (entry.stats.goals ?? 0), 0);
  assisted += totals.reduce((sum, entry) => sum + (entry.stats.assists ?? 0), 0);
}

let championPoints = 0;
for (const part of champions.trim().split(' ')) championPoints += Number(part.match(/\((\d+)\)/)?.[1] ?? 0);

const elapsed = Date.now() - started;
console.log(`\n${engine === football ? 'Full' : 'Quick'} engine · ${seasons} seasons · ${matches} matches · ${elapsed}ms\n`);
console.log(`${'Measure'.padEnd(20)}${'Sim'.padStart(9)}   Target`);
console.log('-'.repeat(46));

let misses = 0;
for (const target of TARGETS) {
  const value = (sums[target.key] ?? 0) / matches;
  const ok = value >= target.low && value <= target.high;
  if (!ok) misses += 1;
  const shown = value >= 100 ? value.toFixed(0) : value.toFixed(2);
  console.log(`${target.label.padEnd(20)}${shown.padStart(9)}   ${target.low}–${target.high} ${ok ? '' : '  <-- off'}`);
}

if (goalsTotal > 0) {
  console.log(`${'Assisted goals %'.padEnd(20)}${((assisted / goalsTotal) * 100).toFixed(1).padStart(9)}   65–78`);
  // Real winners over the last decade ran from 22 to 36, averaging about 27.
  console.log(`${'Golden boot (avg)'.padEnd(20)}${(golden / seasons).toFixed(1).padStart(9)}   22–36`);
}
console.log(`${'Last place pts (avg)'.padEnd(20)}${(bottom / seasons).toFixed(1).padStart(9)}   18–32`);
const championAvg = championPoints / seasons;
const championOk = championAvg >= 84 && championAvg <= 98;
if (!championOk) misses += 1;
console.log(`${'Champion pts (avg)'.padEnd(20)}${championAvg.toFixed(1).padStart(9)}   84–98 ${championOk ? '' : '  <-- off'}`);
console.log(`\nChampions: ${champions}`);

/**
 * How much talent matters. League averages alone cannot catch an engine where
 * the better side hammers the weaker one every week while even games balance
 * the totals out, so these play fixed matchups and check the shape of the
 * results. The ranges are estimates of real patterns rather than published
 * figures, hence their width.
 */
interface Matchup {
  label: string;
  home: Competitor;
  away: Competitor;
  checks: Array<{ label: string; read: (m: MatchupStats) => number; low: number; high: number }>;
}

interface MatchupStats {
  win: number;
  draw: number;
  goalsFor: number;
  goalsAgainst: number;
  byFourPlus: number;
  bySixPlus: number;
  possession: number;
  shotRatio: number;
}

function club(id: string, attack: number, midfield: number, defence: number): Competitor {
  return { id, name: id, short: id.slice(0, 3).toUpperCase(), ratings: { attack, midfield, defence } };
}

const realClub = (id: string) => footballLeague().competitors.find((entry) => entry.id === id)!;

const MATCHUPS: Matchup[] = [
  {
    label: 'Even sides (80 v 80)',
    home: club('even-home', 80, 80, 80),
    away: club('even-away', 80, 80, 80),
    checks: [
      { label: 'Won by 6+ %', read: (m) => m.bySixPlus, low: 0, high: 0.6 },
    ],
  },
  {
    // The real squads, so this checks exactly the fixture people would ask about.
    label: 'Liverpool v Burnley (real squads)',
    home: realClub('liverpool'),
    away: realClub('burnley'),
    checks: [
      // Betting markets typically price a top-three side at home to a bottom-three
      // side at roughly 80-87% to win; the range allows for the gap here.
      { label: 'Top side win %', read: (m) => m.win, low: 76, high: 90 },
      { label: 'Top side goals', read: (m) => m.goalsFor, low: 1.9, high: 2.9 },
      { label: 'Bottom side goals', read: (m) => m.goalsAgainst, low: 0.4, high: 1.0 },
      { label: 'Top side possession %', read: (m) => m.possession, low: 58, high: 70 },
      // A top side taking twenty shots to a bottom side's five is an ordinary
      // afternoon, so the ceiling sits at four to one.
      { label: 'Shot ratio', read: (m) => m.shotRatio, low: 1.8, high: 4.0 },
      { label: 'Won by 6+ %', read: (m) => m.bySixPlus, low: 0, high: 2.5 },
    ],
  },
  {
    // A wider gap than the Premier League has, as in La Liga or Ligue 1.
    label: 'Giant v minnow, La Liga style (89 v 70)',
    home: club('giant', 90, 90, 88),
    away: club('minnow', 70, 70, 70),
    checks: [
      // A wider gap than any real top division has, so near-certain but not certain.
      { label: 'Giant win %', read: (m) => m.win, low: 85, high: 97 },
      { label: 'Giant goals', read: (m) => m.goalsFor, low: 2.8, high: 4.5 },
      { label: 'Won by 6+ %', read: (m) => m.bySixPlus, low: 3, high: 15 },
    ],
  },
];

const SAMPLE = Number(arg('matchups', '1500'));
console.log(`\nHow much talent matters (${SAMPLE} matches each)\n`);

for (const matchup of MATCHUPS) {
  const sides = withSquads([matchup.home, matchup.away], 'calibrate-matchup');
  const fixture = { id: 'matchup', round: 1, competitorIds: [matchup.home.id, matchup.away.id] };
  const raw = { win: 0, draw: 0, goalsFor: 0, goalsAgainst: 0, byFourPlus: 0, bySixPlus: 0, possession: 0, shotsFor: 0, shotsAgainst: 0 };

  for (let i = 0; i < SAMPLE; i += 1) {
    const result = engine.simulate(fixture, sides, new Rng(`matchup:${matchup.label}:${i}`));
    const [home, away] = result.competitors;
    const h = home?.score ?? 0;
    const a = away?.score ?? 0;
    if (h > a) raw.win += 1;
    if (h === a) raw.draw += 1;
    if (h - a >= 4) raw.byFourPlus += 1;
    if (h - a >= 6) raw.bySixPlus += 1;
    raw.goalsFor += h;
    raw.goalsAgainst += a;
    raw.possession += home?.stats.possession ?? 0;
    raw.shotsFor += home?.stats.shots ?? 0;
    raw.shotsAgainst += away?.stats.shots ?? 0;
  }

  const stats: MatchupStats = {
    win: (raw.win / SAMPLE) * 100,
    draw: (raw.draw / SAMPLE) * 100,
    goalsFor: raw.goalsFor / SAMPLE,
    goalsAgainst: raw.goalsAgainst / SAMPLE,
    byFourPlus: (raw.byFourPlus / SAMPLE) * 100,
    bySixPlus: (raw.bySixPlus / SAMPLE) * 100,
    possession: raw.possession / SAMPLE,
    shotRatio: raw.shotsFor / Math.max(1, raw.shotsAgainst),
  };

  console.log(
    `${matchup.label}: W/D/L ${stats.win.toFixed(0)}/${stats.draw.toFixed(0)}/${(100 - stats.win - stats.draw).toFixed(0)}%, ` +
      `${stats.goalsFor.toFixed(2)}–${stats.goalsAgainst.toFixed(2)}, won by 4+ ${stats.byFourPlus.toFixed(1)}%`,
  );
  for (const check of matchup.checks) {
    const value = check.read(stats);
    const ok = value >= check.low && value <= check.high;
    if (!ok) misses += 1;
    console.log(`  ${check.label.padEnd(22)}${value.toFixed(2).padStart(7)}   ${check.low}–${check.high} ${ok ? '' : '  <-- off'}`);
  }
}

console.log(misses === 0 ? '\nAll measures on target.\n' : `\n${misses} measure(s) off target.\n`);
