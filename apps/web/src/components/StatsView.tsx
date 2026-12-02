import type { PlayerPosition, Season } from '@sportsim/core';
import {
  derived,
  per90,
  playerSeasonRows,
  teamOfTheSeason,
  teamOfTheWeek,
  teamSeasonRows,
  type PlayerSeasonRow,
  type XIPick,
} from '@sportsim/football';
import { useMemo, useState } from 'react';
import { Button, Card, CardHeader, EmptyState, Tab, TeamDot } from './ui';

interface Props {
  season: Season;
}

interface Column {
  key: string;
  label: string;
  title?: string;
  value: (row: PlayerSeasonRow) => number | undefined;
  /** A ratio or average: shown as is, never turned into a per-90 figure. */
  rate?: boolean;
  digits?: number;
}

const total = (key: string) => (row: PlayerSeasonRow) => row.totals[key] ?? 0;
const ratio = (key: string) => (row: PlayerSeasonRow) => derived(row.totals)[key];

const CATEGORIES: Array<{ id: string; label: string; position?: PlayerPosition; columns: Column[] }> = [
  {
    id: 'overview',
    label: 'Overview',
    columns: [
      { key: 'apps', label: 'Apps', value: (row) => row.appearances, rate: true, digits: 0 },
      { key: 'minutes', label: 'Mins', value: (row) => row.minutes, rate: true, digits: 0 },
      { key: 'goals', label: 'Goals', value: total('goals') },
      { key: 'assists', label: 'Ast', title: 'Assists', value: total('assists') },
      { key: 'rating', label: 'Rating', title: 'Average match rating', value: (row) => row.rating, rate: true, digits: 2 },
      { key: 'motm', label: 'POTM', title: 'Player of the match awards', value: total('motm') },
    ],
  },
  {
    id: 'attacking',
    label: 'Attacking',
    columns: [
      { key: 'goals', label: 'Goals', value: total('goals') },
      { key: 'xg', label: 'xG', title: 'Expected goals', value: total('xg'), digits: 2 },
      { key: 'shots', label: 'Shots', value: total('shots') },
      { key: 'sot', label: 'On tgt', title: 'Shots on target', value: total('sot') },
      { key: 'conversion', label: 'Conv %', title: 'Goals per shot', value: ratio('conversion'), rate: true, digits: 1 },
      { key: 'goalsMinusXg', label: 'G − xG', title: 'Goals scored above or below expected', value: ratio('goalsMinusXg'), rate: true, digits: 2 },
    ],
  },
  {
    id: 'creating',
    label: 'Creating',
    columns: [
      { key: 'assists', label: 'Ast', title: 'Assists', value: total('assists') },
      { key: 'xa', label: 'xA', title: 'Expected assists: the xG of the shots a player set up', value: total('xa'), digits: 2 },
      { key: 'keyPasses', label: 'Key', title: 'Passes that led to a shot', value: total('keyPasses') },
      { key: 'progPasses', label: 'Prog', title: 'Progressive passes: passes that moved the ball up a third', value: total('progPasses') },
      { key: 'passAccuracy', label: 'Pass %', value: ratio('passAccuracy'), rate: true, digits: 1 },
      { key: 'crosses', label: 'Crosses', value: total('crosses') },
    ],
  },
  {
    id: 'dribbling',
    label: 'Dribbling',
    columns: [
      { key: 'dribbles', label: 'Dribbles', title: 'Successful dribbles past a man', value: total('dribbles') },
      { key: 'progCarries', label: 'Carries', title: 'Progressive carries into the final third', value: total('progCarries') },
      { key: 'dispossessed', label: 'Lost', title: 'Times dispossessed', value: total('dispossessed') },
    ],
  },
  {
    id: 'defending',
    label: 'Defending',
    columns: [
      { key: 'tackles', label: 'Tackles', value: total('tackles') },
      { key: 'interceptions', label: 'Int', title: 'Interceptions', value: total('interceptions') },
      { key: 'clearances', label: 'Clr', title: 'Clearances', value: total('clearances') },
      { key: 'blocks', label: 'Blocks', value: total('blocks') },
      { key: 'aerialsWon', label: 'Aerials', title: 'Aerial duels won', value: total('aerialsWon') },
      { key: 'recoveries', label: 'Rec', title: 'Ball recoveries', value: total('recoveries') },
    ],
  },
  {
    id: 'goalkeeping',
    label: 'Goalkeeping',
    position: 'GK',
    columns: [
      { key: 'saves', label: 'Saves', value: total('saves') },
      { key: 'savePercent', label: 'Save %', value: ratio('savePercent'), rate: true, digits: 1 },
      { key: 'conceded', label: 'Conc', title: 'Goals conceded', value: total('conceded') },
      { key: 'cleanSheet', label: 'CS', title: 'Clean sheets', value: total('cleanSheet') },
      { key: 'xgFaced', label: 'PSxG', title: 'Post-shot expected goals faced', value: total('xgFaced'), digits: 2 },
      { key: 'goalsPrevented', label: 'Prevented', title: 'Goals prevented: post-shot xG faced minus goals conceded', value: ratio('goalsPrevented'), rate: true, digits: 2 },
    ],
  },
  {
    id: 'discipline',
    label: 'Discipline',
    columns: [
      { key: 'fouls', label: 'Fouls', value: total('fouls') },
      { key: 'yellow', label: 'Yellow', value: total('yellow') },
      { key: 'red', label: 'Red', value: total('red') },
    ],
  },
];

const POSITIONS: Array<PlayerPosition | 'all'> = ['all', 'GK', 'DF', 'MF', 'FW'];
const MINUTE_FLOORS = [0, 450, 900, 1800];

function show(value: number | undefined, digits: number): string {
  return value === undefined ? '–' : value.toFixed(digits);
}

export function StatsView({ season }: Props) {
  const rows = useMemo(() => playerSeasonRows(season), [season]);
  const teams = useMemo(() => teamSeasonRows(season), [season]);

  const [categoryId, setCategoryId] = useState('overview');
  const [perNinety, setPerNinety] = useState(false);
  const [clubId, setClubId] = useState('all');
  const [position, setPosition] = useState<PlayerPosition | 'all'>('all');
  const [minimumMinutes, setMinimumMinutes] = useState(0);
  const [sort, setSort] = useState<{ key: string; descending: boolean }>({ key: 'goals', descending: true });

  const category = CATEGORIES.find((entry) => entry.id === categoryId) ?? CATEGORIES[0]!;
  const columns = category.columns;
  const sortColumn = columns.find((column) => column.key === sort.key) ?? columns[0]!;

  /** A column's value, per 90 where that applies. */
  const valueOf = (column: Column, row: PlayerSeasonRow) => {
    const raw = column.value(row);
    if (raw === undefined || !perNinety || column.rate) return raw;
    return per90(raw, row.minutes);
  };

  const visible = rows
    .filter((row) => clubId === 'all' || row.club.id === clubId)
    .filter((row) => (category.position ? row.player.position === category.position : position === 'all' || row.player.position === position))
    .filter((row) => row.minutes >= minimumMinutes)
    .sort((a, b) => {
      const left = valueOf(sortColumn, a);
      const right = valueOf(sortColumn, b);
      // Players with no figure always sink to the bottom.
      if (left === undefined) return right === undefined ? 0 : 1;
      if (right === undefined) return -1;
      return sort.descending ? right - left : left - right;
    })
    .slice(0, 50);

  const playedRounds = [...new Set(season.results.map((result) => result.round))].sort((a, b) => a - b);
  const [weekRound, setWeekRound] = useState<number | null>(null);
  const shownWeek = weekRound ?? playedRounds[playedRounds.length - 1] ?? null;

  if (season.results.length === 0) {
    return (
      <Card>
        <EmptyState title="No matches played yet" body="Simulate some fixtures and every player's stats will appear here." />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Players"
          subtitle={`${rows.length} players have appeared · top 50 shown`}
          action={
            <span className="flex gap-1">
              <Button className={`px-2.5 py-1 text-xs ${!perNinety ? 'border-accent/50 text-accent' : ''}`} onClick={() => setPerNinety(false)}>
                Totals
              </Button>
              <Button className={`px-2.5 py-1 text-xs ${perNinety ? 'border-accent/50 text-accent' : ''}`} onClick={() => setPerNinety(true)}>
                Per 90
              </Button>
            </span>
          }
        />

        <nav aria-label="Stat category" className="flex gap-1 overflow-x-auto border-b border-pitch-700/50 px-3 py-2">
          {CATEGORIES.map((entry) => (
            <Tab
              key={entry.id}
              active={entry.id === categoryId}
              onClick={() => {
                setCategoryId(entry.id);
                setSort({ key: entry.columns[0]!.key === 'apps' ? 'goals' : entry.columns[0]!.key, descending: true });
              }}
            >
              {entry.label}
            </Tab>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-3 px-5 py-3 text-xs text-emerald-100/55">
          <label className="flex items-center gap-2">
            Club
            <select value={clubId} onChange={(event) => setClubId(event.target.value)} className="rounded-lg border border-pitch-700/70 bg-pitch-800 px-2 py-1 text-emerald-50">
              <option value="all">All clubs</option>
              {season.competitors.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </label>
          {!category.position ? (
            <label className="flex items-center gap-2">
              Position
              <select value={position} onChange={(event) => setPosition(event.target.value as PlayerPosition | 'all')} className="rounded-lg border border-pitch-700/70 bg-pitch-800 px-2 py-1 text-emerald-50">
                {POSITIONS.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry === 'all' ? 'All' : entry}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="flex items-center gap-2" title="Rates from a handful of minutes are mostly noise">
            Minutes
            <select value={minimumMinutes} onChange={(event) => setMinimumMinutes(Number(event.target.value))} className="rounded-lg border border-pitch-700/70 bg-pitch-800 px-2 py-1 text-emerald-50">
              {MINUTE_FLOORS.map((floor) => (
                <option key={floor} value={floor}>
                  {floor === 0 ? 'Any' : `${floor}+`}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="text-[11px] tracking-wider text-emerald-100/40 uppercase">
                <th className="py-2 pl-5 text-left font-medium">#</th>
                <th className="py-2 text-left font-medium">Player</th>
                <th className="px-2 py-2 text-left font-medium">Pos</th>
                {columns.map((column) => (
                  <th key={column.key} className="px-2 py-2 text-right font-medium" title={column.title}>
                    <button
                      type="button"
                      onClick={() => setSort((current) => ({ key: column.key, descending: current.key === column.key ? !current.descending : true }))}
                      className={`tracking-wider uppercase hover:text-emerald-50 ${sortColumn.key === column.key ? 'text-accent' : ''}`}
                    >
                      {column.label}
                      {sortColumn.key === column.key ? (sort.descending ? ' ↓' : ' ↑') : ''}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => (
                <tr key={row.player.id} className="border-t border-pitch-800/70 hover:bg-pitch-800/40">
                  <td className="nums py-1.5 pl-5 text-xs text-emerald-100/35">{index + 1}</td>
                  <td className="py-1.5">
                    <span className="flex items-center gap-2">
                      <TeamDot color={row.club.color} />
                      <span className="truncate text-emerald-50">{row.player.name}</span>
                      <span className="text-xs text-emerald-100/35">{row.club.short}</span>
                    </span>
                  </td>
                  <td className="px-2 py-1.5 text-xs text-emerald-100/50">{row.player.position}</td>
                  {columns.map((column) => {
                    const digits = perNinety && !column.rate ? 2 : (column.digits ?? 0);
                    return (
                      <td key={column.key} className={`nums px-2 py-1.5 text-right ${sortColumn.key === column.key ? 'font-semibold text-white' : 'text-emerald-100/75'}`}>
                        {show(valueOf(column, row), digits)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visible.length === 0 ? <EmptyState title="No players match" body="Loosen the filters to see more players." /> : null}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Team of the week"
            action={
              shownWeek !== null ? (
                <select
                  value={shownWeek}
                  onChange={(event) => setWeekRound(Number(event.target.value))}
                  className="rounded-lg border border-pitch-700/70 bg-pitch-800 px-2 py-1 text-xs text-emerald-50"
                >
                  {playedRounds.map((round) => (
                    <option key={round} value={round}>
                      Round {round}
                    </option>
                  ))}
                </select>
              ) : undefined
            }
          />
          {shownWeek !== null ? <Eleven picks={teamOfTheWeek(season, shownWeek)} digits={1} /> : null}
        </Card>
        <Card>
          <CardHeader title="Team of the season" subtitle="Best average rating, among regular starters" />
          <Eleven picks={teamOfTheSeason(season)} digits={2} />
        </Card>
      </div>

      <Card>
        <CardHeader title="Teams" subtitle="Per match, except goals and clean sheets" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="text-[11px] tracking-wider text-emerald-100/40 uppercase">
                <th className="py-2 pl-5 text-left font-medium">Team</th>
                {['P', 'GF', 'GA', 'xG', 'xGA', 'Poss %', 'Shots', 'Shots ag', 'Pass %', 'Tackles', 'CS'].map((label) => (
                  <th key={label} className="px-2 py-2 text-right font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...teams]
                .sort((a, b) => b.perMatch.xg! - b.xgAgainst / Math.max(1, b.played) - (a.perMatch.xg! - a.xgAgainst / Math.max(1, a.played)))
                .map((row) => {
                  const per = (value: number) => (row.played ? value / row.played : 0);
                  const cells = [
                    row.played.toFixed(0),
                    row.goalsFor.toFixed(0),
                    row.goalsAgainst.toFixed(0),
                    (row.perMatch.xg ?? 0).toFixed(2),
                    per(row.xgAgainst).toFixed(2),
                    (row.perMatch.possession ?? 0).toFixed(1),
                    (row.perMatch.shots ?? 0).toFixed(1),
                    per(row.shotsAgainst).toFixed(1),
                    (row.perMatch.passAccuracy ?? 0).toFixed(1),
                    (row.perMatch.tackles ?? 0).toFixed(1),
                    row.cleanSheets.toFixed(0),
                  ];
                  return (
                    <tr key={row.club.id} className="border-t border-pitch-800/70 hover:bg-pitch-800/40">
                      <td className="py-1.5 pl-5">
                        <span className="flex items-center gap-2">
                          <TeamDot color={row.club.color} />
                          <span className="text-emerald-50">{row.club.name}</span>
                        </span>
                      </td>
                      {cells.map((cell, index) => (
                        <td key={index} className="nums px-2 py-1.5 text-right text-emerald-100/75">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/** An eleven laid out by line, forwards at the top as on a pitch. */
function Eleven({ picks, digits }: { picks: XIPick[]; digits: number }) {
  if (picks.length === 0) return <EmptyState title="Not enough matches yet" body="Play more fixtures to pick an eleven." />;

  const lines: PlayerPosition[] = ['FW', 'MF', 'DF', 'GK'];
  return (
    <div className="space-y-3 px-4 py-4">
      {lines.map((line) => (
        <div key={line} className="flex flex-wrap justify-center gap-2">
          {picks
            .filter((pick) => pick.player.position === line)
            .map((pick) => (
              <div key={pick.player.id} className="w-[7.5rem] rounded-lg border border-pitch-700/60 bg-pitch-800/50 px-2 py-1.5 text-center">
                <div className="nums text-sm font-semibold text-accent">{pick.rating.toFixed(digits)}</div>
                <div className="truncate text-xs text-emerald-50" title={pick.player.name}>
                  {pick.player.name}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-100/40">
                  <TeamDot color={pick.club.color} />
                  {pick.club.short}
                </div>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}
