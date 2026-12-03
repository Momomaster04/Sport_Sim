import { describe, expect, it } from 'vitest';
import { backfill, builtInDatasets, exportDataset, parseDataset } from './datasets';

const minimal = {
  name: 'Test League',
  competitors: [
    { name: 'Alpha FC', short: 'ALP', ratings: { attack: 80, midfield: 78, defence: 76 } },
    { name: 'Beta United', short: 'BET', ratings: { attack: 70, midfield: 71, defence: 72 } },
  ],
};

describe('parseDataset', () => {
  it('accepts a well formed league', () => {
    const league = parseDataset(minimal);
    expect(league?.name).toBe('Test League');
    expect(league?.competitors).toHaveLength(2);
    expect(league?.id).toBe('test-league');
    // Double round robin is the sensible default for a league.
    expect(league?.doubleRoundRobin).toBe(true);
  });

  it('rejects anything that is not a league', () => {
    for (const bad of [null, undefined, 42, 'league', [], {}, { name: 'No clubs' }]) {
      expect(parseDataset(bad)).toBeUndefined();
    }
  });

  it('rejects a league with fewer than two clubs', () => {
    expect(parseDataset({ name: 'Lonely', competitors: [minimal.competitors[0]] })).toBeUndefined();
  });

  it('drops malformed clubs rather than failing the whole import', () => {
    const league = parseDataset({
      name: 'Mixed',
      competitors: [...minimal.competitors, null, 'nonsense', { short: 'NAM' }, { name: '   ' }],
    });
    expect(league?.competitors).toHaveLength(2);
  });

  it('derives ids and abbreviations when they are missing', () => {
    const league = parseDataset({
      name: 'Derived',
      competitors: [{ name: 'Real Something' }, { name: 'Another Club' }],
    });
    expect(league?.competitors[0]?.id).toBe('real-something');
    expect(league?.competitors[0]?.short).toBe('REA');
  });

  it('clamps ratings into range and discards non numbers', () => {
    const league = parseDataset({
      name: 'Clamped',
      competitors: [
        { name: 'High', ratings: { attack: 400, midfield: -20, defence: 'nonsense' } },
        { name: 'Low', ratings: { attack: 50 } },
      ],
    });
    const high = league?.competitors[0];
    expect(high?.ratings.attack).toBe(99);
    expect(high?.ratings.midfield).toBe(1);
    expect(high?.ratings.defence).toBeUndefined();
  });

  it('only accepts a colour that looks like a hex value', () => {
    const league = parseDataset({
      name: 'Colours',
      competitors: [
        { name: 'Good', color: '#ff0000' },
        { name: 'Bad', color: 'javascript:alert(1)' },
      ],
    });
    expect(league?.competitors[0]?.color).toBe('#ff0000');
    expect(league?.competitors[1]?.color).toBeUndefined();
  });

  it('reads squads and defaults an unknown position to midfield', () => {
    const league = parseDataset({
      name: 'Squads',
      competitors: [
        {
          name: 'With Squad',
          squad: [
            { name: 'A Keeper', position: 'GK', ratings: { keeping: 80 } },
            { name: 'Odd Position', position: 'WIZARD' },
            { name: '', position: 'FW' },
          ],
        },
        { name: 'Without Squad' },
      ],
    });

    const squad = league?.competitors[0]?.squad;
    // The nameless player is dropped; the unknown position falls back.
    expect(squad).toHaveLength(2);
    expect(squad?.[0]?.position).toBe('GK');
    expect(squad?.[1]?.position).toBe('MF');
    expect(league?.competitors[1]?.squad).toBeUndefined();
  });

  it('keeps the season label and honours an explicit single round robin', () => {
    const league = parseDataset({ ...minimal, season: '2015/16', doubleRoundRobin: false });
    expect(league?.season).toBe('2015/16');
    expect(league?.doubleRoundRobin).toBe(false);
  });

  it('truncates absurdly long names', () => {
    const league = parseDataset({ ...minimal, name: 'x'.repeat(500) });
    expect(league?.name.length).toBe(60);
  });
});

describe('parseDataset managers and grounds', () => {
  it('keeps a manager, his style and ratings, and the ground', () => {
    const league = parseDataset({
      name: 'With Identity',
      competitors: [
        { name: 'Home Side', manager: { name: 'A Coach', style: 'lowBlock', ratings: { tactics: 81 } }, venue: { name: 'The Ground', capacity: 30000 } },
        { name: 'Away Side' },
      ],
    });
    const club = league?.competitors[0];
    expect(club?.manager).toEqual({ name: 'A Coach', style: 'lowBlock', ratings: { tactics: 81 } });
    expect(club?.venue).toEqual({ name: 'The Ground', capacity: 30000 });
    expect(league?.competitors[1]?.manager).toBeUndefined();
  });

  it('drops a manager or ground with no name', () => {
    const league = parseDataset({
      name: 'Nameless',
      competitors: [{ name: 'A', manager: { style: 'direct' }, venue: { capacity: 100 } }, { name: 'B' }],
    });
    expect(league?.competitors[0]?.manager).toBeUndefined();
    expect(league?.competitors[0]?.venue).toBeUndefined();
  });
});

describe('backfill', () => {
  const reference = builtInDatasets('football');
  const bundled = reference[0]!;

  // A copy of the bundled season as it would have been saved before managers,
  // grounds and heights existed.
  const oldCopy = {
    ...bundled,
    id: 'old-copy',
    competitors: bundled.competitors.map(({ manager: _m, venue: _v, ...club }) => ({
      ...club,
      ratings: { attack: club.ratings.attack!, midfield: club.ratings.midfield!, defence: club.ratings.defence! },
      squad: club.squad!.map(({ height: _h, ...player }) => player),
    })),
  };

  it('fills in managers, grounds and home and away strength from the matching club', () => {
    const filled = backfill(oldCopy, reference);
    const liverpool = filled.competitors.find((club) => club.id === 'liverpool')!;
    expect(liverpool.manager?.name).toBe('Arne Slot');
    expect(liverpool.venue?.name).toBe('Anfield');
    expect(liverpool.ratings.home).toBe(66);
  });

  it('fills in every missing height, from the matching player where there is one', () => {
    const filled = backfill(oldCopy, reference);
    const vanDijk = filled.competitors.find((club) => club.id === 'liverpool')!.squad!.find((player) => player.name === 'Virgil van Dijk')!;
    expect(vanDijk.height).toBe(193);
    for (const club of filled.competitors) for (const player of club.squad ?? []) expect(player.height).toBeGreaterThan(150);
  });

  it('gives a player with no match a typical height for his position, the same every time', () => {
    const stranger = { id: 'nobody', name: 'Nobody', short: 'NOB', ratings: {}, squad: [{ id: 'nobody-1', name: 'Unknown', position: 'GK' as const, ratings: {} }] };
    const league = { id: 'x', name: 'X', doubleRoundRobin: true, competitors: [stranger] };
    const first = backfill(league, reference).competitors[0]!.squad![0]!.height;
    expect(first).toBeGreaterThan(175);
    expect(backfill(league, reference).competitors[0]!.squad![0]!.height).toBe(first);
  });

  it('never overwrites anything already set', () => {
    const edited = {
      ...oldCopy,
      competitors: oldCopy.competitors.map((club) =>
        club.id === 'liverpool'
          ? { ...club, manager: { name: 'My Manager', style: 'direct' }, ratings: { ...club.ratings, home: 90 }, squad: club.squad.map((p) => ({ ...p, height: 150 })) }
          : club,
      ),
    };
    const liverpool = backfill(edited, reference).competitors.find((club) => club.id === 'liverpool')!;
    expect(liverpool.manager?.name).toBe('My Manager');
    expect(liverpool.ratings.home).toBe(90);
    expect(liverpool.squad!.every((player) => player.height === 150)).toBe(true);
  });
});

describe('exportDataset', () => {
  it('round trips through JSON', () => {
    const league = parseDataset({ ...minimal, season: '2025/26' });
    const reparsed = parseDataset(JSON.parse(exportDataset(league!)));
    expect(reparsed).toEqual(league);
  });

  it('does not export the custom flag, so an import is judged on its own', () => {
    const league = { ...parseDataset(minimal)!, custom: true };
    expect(JSON.parse(exportDataset(league))).not.toHaveProperty('custom');
  });
});
