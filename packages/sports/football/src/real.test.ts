import { describe, expect, it } from 'vitest';
import { attributesOf, overall } from './attributes';
import { PREMIER_LEAGUE_2025_26 } from './data/premier-league-2025-26';
import { HEIGHTS_2025_26 } from './data/premier-league-2025-26-heights';
import { footballCompetitors, footballLeague } from './league';
import { buildPlayer, type PlayerSpec } from './real';
import { startingEleven } from './squad';

const league = footballLeague();

describe('Premier League 2025/26 data', () => {
  it('has a squad for every club in the league', () => {
    for (const club of footballCompetitors()) {
      expect(PREMIER_LEAGUE_2025_26[club.id], `no squad data for ${club.id}`).toBeDefined();
    }
  });

  it('only lists clubs that are in the league', () => {
    const ids = new Set(footballCompetitors().map((club) => club.id));
    for (const clubId of Object.keys(PREMIER_LEAGUE_2025_26)) {
      expect(ids.has(clubId), `squad data for unknown club ${clubId}`).toBe(true);
    }
  });

  it('gives every club enough players to field a full eleven', () => {
    for (const club of league.competitors) {
      const squad = club.squad ?? [];
      const count = (position: string) => squad.filter((player) => player.position === position).length;
      expect(count('GK'), `${club.name} goalkeepers`).toBeGreaterThanOrEqual(1);
      expect(count('DF'), `${club.name} defenders`).toBeGreaterThanOrEqual(4);
      expect(count('MF'), `${club.name} midfielders`).toBeGreaterThanOrEqual(3);
      expect(count('FW'), `${club.name} forwards`).toBeGreaterThanOrEqual(3);
      expect(startingEleven(squad)).toHaveLength(11);
    }
  });

  it('never lists the same player at two clubs', () => {
    const seen = new Map<string, string>();
    for (const [clubId, specs] of Object.entries(PREMIER_LEAGUE_2025_26)) {
      for (const [name] of specs) {
        expect(seen.get(name), `${name} is listed at ${seen.get(name)} and ${clubId}`).toBeUndefined();
        seen.set(name, clubId);
      }
    }
  });

  it('gives every player a unique id', () => {
    const ids = league.competitors.flatMap((club) => (club.squad ?? []).map((player) => player.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lands every player on the overall he was written with', () => {
    for (const [clubId, specs] of Object.entries(PREMIER_LEAGUE_2025_26)) {
      for (const spec of specs) {
        const player = buildPlayer(clubId, spec);
        expect(Math.abs(overall(player) - spec[3]), `${spec[0]} overall`).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('Premier League 2025/26 heights', () => {
  const names = new Set(Object.values(PREMIER_LEAGUE_2025_26).flatMap((specs) => specs.map(([name]) => name)));

  it('has a height for every player in the squads', () => {
    for (const name of names) expect(HEIGHTS_2025_26[name], `no height for ${name}`).toBeDefined();
  });

  it('only lists heights for players who are in the squads', () => {
    // A name spelt differently here would silently fall back to a made-up height.
    for (const name of Object.keys(HEIGHTS_2025_26)) expect(names.has(name), `${name} is not in any squad`).toBe(true);
  });

  it('keeps every height believable', () => {
    for (const [name, height] of Object.entries(HEIGHTS_2025_26)) {
      expect(height, name).toBeGreaterThanOrEqual(160);
      expect(height, name).toBeLessThanOrEqual(210);
    }
  });

  it('puts the listed height on the built player', () => {
    const vanDijk = league.competitors.find((club) => club.id === 'liverpool')!.squad!.find((p) => p.name === 'Virgil van Dijk')!;
    expect(vanDijk.height).toBe(193);
  });
});

describe('buildPlayer', () => {
  it('builds the same player every time', () => {
    const spec: PlayerSpec = ['Test Player', 'FW', 25, 80, ['pace']];
    expect(buildPlayer('club', spec)).toEqual(buildPlayer('club', spec));
  });

  it('makes a stable id from club and name, accents removed', () => {
    expect(buildPlayer('arsenal', ['Martin Ødegaard', 'MF', 26, 88]).id).toBe('arsenal-martin-odegaard');
    expect(buildPlayer('afc-bournemouth', ['Đorđe Petrović', 'GK', 25, 80]).id).toBe('afc-bournemouth-dorde-petrovic');
    expect(buildPlayer('brighton', ['Ferdi Kadıoğlu', 'DF', 25, 80]).id).toBe('brighton-ferdi-kadioglu');
    expect(buildPlayer('everton', ['Jake O\'Brien', 'DF', 24, 76]).id).toBe('everton-jake-o-brien');
  });

  it('lets tags reshape a player without making him better', () => {
    const plain = buildPlayer('club', ['Same Rating', 'FW', 25, 82]);
    const quick = buildPlayer('club', ['Same Rating', 'FW', 25, 82, ['pace']]);

    expect(overall(plain)).toBe(overall(quick));
    expect(attributesOf(quick).pace).toBeGreaterThan(attributesOf(plain).pace);
  });

  it('makes a taller player better in the air, rating for rating', () => {
    const short = buildPlayer('club', ['Air Test', 'DF', 26, 80], 172);
    const tall = buildPlayer('club', ['Air Test', 'DF', 26, 80], 196);
    expect(attributesOf(tall).jumping).toBeGreaterThan(attributesOf(short).jumping);
    expect(attributesOf(tall).agility).toBeLessThan(attributesOf(short).agility);
    expect(overall(tall)).toBe(overall(short));
  });

  it('makes discipline tags move aggression in opposite directions', () => {
    const hot = buildPlayer('club', ['Hot Head', 'MF', 27, 80, ['aggressive']]);
    const cool = buildPlayer('club', ['Hot Head', 'MF', 27, 80, ['calm']]);
    expect(attributesOf(hot).aggression).toBeGreaterThan(attributesOf(cool).aggression + 20);
  });
});
