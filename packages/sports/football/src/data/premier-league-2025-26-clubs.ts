import type { StyleId } from '../styles';

/**
 * Club identity for the 2025/26 Premier League, as at the start of the season.
 *
 * Managers and grounds are facts. The style each manager is given, his tactics
 * rating, and each club's home and away strength are this project's own
 * judgements, on the usual scale with 50 as the league norm, and are meant to
 * be edited. Several of these clubs changed manager during the season; those
 * changes are not reflected here.
 */
export interface ClubIdentity {
  manager: string;
  style: StyleId;
  /** How well the manager gets his side to carry out its style. */
  tactics: number;
  venue: string;
  capacity: number;
  /** How much lift the ground gives the home side. */
  home: number;
  /** How well the side holds up away from home. */
  away: number;
}

export const CLUBS_2025_26: Record<string, ClubIdentity> = {
  liverpool: { manager: 'Arne Slot', style: 'possession', tactics: 89, venue: 'Anfield', capacity: 61276, home: 66, away: 57 },
  arsenal: { manager: 'Mikel Arteta', style: 'highPress', tactics: 90, venue: 'Emirates Stadium', capacity: 60704, home: 56, away: 58 },
  'manchester-city': { manager: 'Pep Guardiola', style: 'possession', tactics: 95, venue: 'Etihad Stadium', capacity: 53400, home: 54, away: 62 },
  chelsea: { manager: 'Enzo Maresca', style: 'possession', tactics: 84, venue: 'Stamford Bridge', capacity: 40173, home: 50, away: 54 },
  'newcastle-united': { manager: 'Eddie Howe', style: 'highPress', tactics: 84, venue: "St James' Park", capacity: 52258, home: 64, away: 46 },
  'aston-villa': { manager: 'Unai Emery', style: 'balanced', tactics: 88, venue: 'Villa Park', capacity: 42640, home: 57, away: 50 },
  'tottenham-hotspur': { manager: 'Thomas Frank', style: 'balanced', tactics: 82, venue: 'Tottenham Hotspur Stadium', capacity: 62850, home: 44, away: 50 },
  'manchester-united': { manager: 'Ruben Amorim', style: 'balanced', tactics: 80, venue: 'Old Trafford', capacity: 74197, home: 50, away: 48 },
  'brighton-and-hove-albion': { manager: 'Fabian Hürzeler', style: 'possession', tactics: 80, venue: 'American Express Stadium', capacity: 31876, home: 47, away: 51 },
  'nottingham-forest': { manager: 'Nuno Espírito Santo', style: 'counter', tactics: 81, venue: 'City Ground', capacity: 30404, home: 58, away: 50 },
  'crystal-palace': { manager: 'Oliver Glasner', style: 'counter', tactics: 83, venue: 'Selhurst Park', capacity: 25486, home: 54, away: 53 },
  'afc-bournemouth': { manager: 'Andoni Iraola', style: 'highPress', tactics: 84, venue: 'Vitality Stadium', capacity: 11307, home: 50, away: 49 },
  brentford: { manager: 'Keith Andrews', style: 'direct', tactics: 72, venue: 'Gtech Community Stadium', capacity: 17250, home: 50, away: 46 },
  fulham: { manager: 'Marco Silva', style: 'balanced', tactics: 80, venue: 'Craven Cottage', capacity: 27773, home: 45, away: 48 },
  'west-ham-united': { manager: 'Graham Potter', style: 'balanced', tactics: 79, venue: 'London Stadium', capacity: 62500, home: 40, away: 46 },
  everton: { manager: 'David Moyes', style: 'direct', tactics: 78, venue: 'Hill Dickinson Stadium', capacity: 52888, home: 52, away: 46 },
  'wolverhampton-wanderers': { manager: 'Vítor Pereira', style: 'counter', tactics: 75, venue: 'Molineux', capacity: 31750, home: 50, away: 46 },
  'leeds-united': { manager: 'Daniel Farke', style: 'balanced', tactics: 76, venue: 'Elland Road', capacity: 37608, home: 62, away: 42 },
  sunderland: { manager: 'Régis Le Bris', style: 'lowBlock', tactics: 76, venue: 'Stadium of Light', capacity: 49000, home: 60, away: 42 },
  burnley: { manager: 'Scott Parker', style: 'lowBlock', tactics: 74, venue: 'Turf Moor', capacity: 21944, home: 55, away: 44 },
};
