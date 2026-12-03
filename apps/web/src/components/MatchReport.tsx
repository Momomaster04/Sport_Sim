import { playerIndex, type Competitor, type FixtureResult, type Player, type PlayerPosition } from '@sportsim/core';
import { useMemo } from 'react';
import { TeamDot } from './ui';

interface Props {
  result: FixtureResult;
  competitors: Competitor[];
  /** Players no longer in a squad who may still appear in older results. */
  formerPlayers?: Player[] | undefined;
}

const ORDER: Record<PlayerPosition, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

/** Colour a match rating the way rating services do. */
function tone(rating: number): string {
  if (rating >= 8) return 'bg-accent/25 text-accent';
  if (rating >= 7) return 'bg-emerald-400/10 text-emerald-200';
  if (rating >= 6) return 'bg-pitch-700/60 text-emerald-100/80';
  return 'bg-red-500/15 text-red-300';
}

/** The headline things a player did, in a few characters. */
function contributions(stats: Readonly<Record<string, number>>, position: PlayerPosition): string {
  const parts: string[] = [];
  const add = (count: number | undefined, label: string) => {
    if (count) parts.push(count > 1 ? `${count} ${label}` : label);
  };
  add(stats.goals, stats.goals && stats.goals > 1 ? 'goals' : 'goal');
  add(stats.assists, stats.assists && stats.assists > 1 ? 'assists' : 'assist');
  if (position === 'GK') add(stats.saves, stats.saves && stats.saves > 1 ? 'saves' : 'save');
  if (stats.red) parts.push('sent off');
  else if (stats.yellow) parts.push('booked');
  return parts.join(' · ');
}

/** Every player's rating for one match, side by side, with the player of the match. */
export function MatchReport({ result, competitors, formerPlayers }: Props) {
  const players = useMemo(() => {
    const index = playerIndex(competitors);
    for (const player of formerPlayers ?? []) if (!index.has(player.id)) index.set(player.id, player);
    return index;
  }, [competitors, formerPlayers]);
  const lines = result.players ?? [];
  if (lines.length === 0) return null;

  const motm = lines.find((line) => line.stats.motm);
  const motmPlayer = motm ? players.get(motm.playerId) : undefined;

  return (
    <div className="space-y-3 px-5 py-4">
      {motmPlayer && motm ? (
        <p className="text-xs text-emerald-100/60">
          Player of the match: <span className="font-semibold text-accent">{motmPlayer.name}</span>{' '}
          <span className="nums text-emerald-100/45">{motm.stats.rating?.toFixed(1)}</span>
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {result.competitors.map((side) => {
          const club = competitors.find((entry) => entry.id === side.competitorId);
          const squad = lines
            .filter((line) => line.competitorId === side.competitorId)
            .map((line) => ({ line, player: players.get(line.playerId) }))
            .filter((entry) => entry.player)
            .sort((a, b) => ORDER[a.player!.position] - ORDER[b.player!.position]);

          return (
            <div key={side.competitorId}>
              <div className="mb-1.5 flex items-center gap-2 text-[11px] tracking-wider text-emerald-100/45 uppercase">
                <TeamDot color={club?.color} />
                {club?.name ?? side.competitorId}
              </div>
              <ul className="divide-y divide-pitch-800/60">
                {squad.map(({ line, player }) => {
                  const rating = line.stats.rating ?? 6;
                  return (
                    <li key={line.playerId} className="flex items-center gap-2 py-1 text-sm">
                      <span className="w-6 text-[10px] text-emerald-100/35">{player!.position}</span>
                      <span className="min-w-0 flex-1 truncate text-emerald-50">
                        {player!.name}
                        {line.stats.motm ? <span className="ml-1 text-accent" title="Player of the match">★</span> : null}
                      </span>
                      <span className="hidden text-[11px] text-emerald-100/45 sm:inline">{contributions(line.stats, player!.position)}</span>
                      <span className={`nums w-9 rounded px-1 py-0.5 text-center text-xs font-semibold ${tone(rating)}`}>{rating.toFixed(1)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
