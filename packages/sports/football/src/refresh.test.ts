import { createSeason, playRound, refreshCompetitors, seasonPlayers, type Competitor, type Season } from '@sportsim/core';
import { describe, expect, it } from 'vitest';
import { football } from './index';
import { footballLeague } from './league';
import { playerSeasonRows } from './stats';

function playRounds(season: Season, count: number): Season {
  let current = season;
  for (let i = 0; i < count; i += 1) current = playRound(football, current);
  return current;
}

const started = playRounds(createSeason(football, { league: footballLeague(), seed: 'refresh' }), 5);

/** The same clubs, with one change made to Liverpool. */
function withLiverpool(change: (club: Competitor) => Competitor): Competitor[] {
  return started.competitors.map((club) => (club.id === 'liverpool' ? change(club) : club));
}

describe('refreshCompetitors', () => {
  it('takes edits from the next match on, and leaves played results exactly as they were', () => {
    const edited = withLiverpool((club) => ({ ...club, manager: { name: 'A New Manager', style: 'lowBlock', ratings: { tactics: 60 } } }));
    const refreshed = refreshCompetitors(started, edited)!;

    expect(refreshed.results).toBe(started.results);
    expect(refreshed.nextRound).toBe(started.nextRound);
    expect(refreshed.competitors.find((club) => club.id === 'liverpool')!.manager!.name).toBe('A New Manager');

    // And the next round is played with the edited club.
    const after = playRound(football, refreshed);
    expect(after.results.slice(0, started.results.length)).toEqual(started.results);
    expect(after.results.length).toBeGreaterThan(started.results.length);
  });

  it('keeps the stats of a player who was removed after playing', () => {
    const liverpool = started.competitors.find((club) => club.id === 'liverpool')!;
    const appeared = new Set(started.results.flatMap((result) => (result.players ?? []).map((line) => line.playerId)));
    const removed = liverpool.squad!.find((player) => appeared.has(player.id))!;

    const refreshed = refreshCompetitors(started, withLiverpool((club) => ({ ...club, squad: club.squad!.filter((player) => player.id !== removed.id) })))!;

    expect(refreshed.formerPlayers?.map((player) => player.id)).toContain(removed.id);
    expect(seasonPlayers(refreshed).get(removed.id)?.name).toBe(removed.name);
    expect(playerSeasonRows(refreshed).some((row) => row.player.id === removed.id)).toBe(true);
  });

  it('does not archive anyone when nobody left', () => {
    const refreshed = refreshCompetitors(started, started.competitors)!;
    expect(refreshed.formerPlayers).toBeUndefined();
  });

  it('refuses to change which clubs are in the league part-way through', () => {
    const fewer = started.competitors.filter((club) => club.id !== 'burnley');
    expect(refreshCompetitors(started, fewer)).toBeUndefined();

    const swapped = started.competitors.map((club) => (club.id === 'burnley' ? { ...club, id: 'some-other-club' } : club));
    expect(refreshCompetitors(started, swapped)).toBeUndefined();
  });

  it('picks up a renamed league and season label', () => {
    const refreshed = refreshCompetitors(started, started.competitors, { name: 'My League', season: '2030/31' })!;
    expect(refreshed.leagueName).toBe('My League');
    expect(refreshed.leagueSeason).toBe('2030/31');
  });
});
