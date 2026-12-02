import type { Competitor } from '@sportsim/core';

/**
 * How a side sets out to play.
 *
 * A style is a set of decisions, not a quality: it changes how patient a side
 * is, how often it goes long, how hard it presses, how deep it defends and how
 * high its line is. It does not make anyone better at football. What makes a
 * style good or bad on the day is the opponent: a high press leaves space for
 * a direct side's long balls, a low block blunts a patient possession side and
 * then counters into the room it leaves. Those matchups emerge from these
 * values meeting in the engine rather than being written down anywhere.
 */
export const STYLE_IDS = ['balanced', 'possession', 'counter', 'direct', 'highPress', 'lowBlock'] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export interface StyleEffects {
  /** Multiplier on keeping the ball rather than forcing it forward. */
  patience: number;
  /** Chance, in the side's own half, of going long instead of building up. */
  longBall: number;
  /** Multiplier on trying for a chance once in the final third. */
  risk: number;
  /** Multiplier on breaking forward after winning the ball deep. */
  counter: number;
  /** Logit added to closing down an opponent in its own third, and in midfield. */
  pressHigh: number;
  pressMiddle: number;
  /** Rating points of extra resistance when defending the side's own box. */
  block: number;
  /**
   * How high the defensive line sits, in rating points handed to the
   * opponent's balls in behind, long balls and breaks. Negative means a deep
   * line that leaves no space behind it.
   */
  line: number;
}

export const NEUTRAL: StyleEffects = {
  patience: 1,
  longBall: 0.04,
  risk: 1,
  counter: 1,
  pressHigh: 0,
  pressMiddle: 0,
  block: 0,
  line: 0,
};

export const STYLES: Record<StyleId, { label: string; summary: string; effects: StyleEffects }> = {
  balanced: {
    label: 'Balanced',
    summary: 'No strong lean either way: adapts to the game in front of it.',
    effects: NEUTRAL,
  },
  possession: {
    label: 'Possession',
    summary: 'Patient build-up and long spells on the ball; hunts it back the moment it is lost, but plays a high line.',
    effects: { patience: 1.35, longBall: 0.02, risk: 1.05, counter: 1, pressHigh: 0.7, pressMiddle: 0.35, block: 0, line: 1.5 },
  },
  counter: {
    label: 'Counter-attack',
    summary: 'Gives up the ball, stays compact, and breaks quickly when it wins it back.',
    effects: { patience: 0.75, longBall: 0.08, risk: 1.05, counter: 1, pressHigh: -0.5, pressMiddle: -0.2, block: 1.5, line: -0.5 },
  },
  direct: {
    label: 'Direct',
    summary: 'Goes long early and attacks second balls, skipping a press rather than playing through it.',
    effects: { patience: 0.85, longBall: 0.22, risk: 1.05, counter: 1.05, pressHigh: 0, pressMiddle: 0.1, block: 1, line: 0 },
  },
  highPress: {
    label: 'High press',
    summary: 'Hunts the ball high up the pitch to force mistakes near goal, leaving space behind.',
    effects: { patience: 1, longBall: 0.06, risk: 1.05, counter: 1.1, pressHigh: 1.1, pressMiddle: 0.4, block: -0.5, line: 1.5 },
  },
  lowBlock: {
    label: 'Low block',
    summary: 'Defends deep and narrow, gives up territory, and counters into the space behind.',
    effects: { patience: 0.78, longBall: 0.09, risk: 1, counter: 1.15, pressHigh: -0.6, pressMiddle: -0.6, block: 1.2, line: -1.5 },
  },
};

export function isStyle(value: unknown): value is StyleId {
  return typeof value === 'string' && (STYLE_IDS as readonly string[]).includes(value);
}

/** A manager of ordinary ability for this level, for clubs without one. */
export const DEFAULT_TACTICS = 75;

/**
 * How fully a side plays its style. A better manager gets his side to carry
 * out more of it, so the same style is a sharper weapon under a better coach.
 */
export function execution(club: Competitor): number {
  const tactics = club.manager?.ratings?.tactics ?? DEFAULT_TACTICS;
  return Math.min(1.3, Math.max(0.6, tactics / DEFAULT_TACTICS));
}

/** The style a club plays, as chosen by its manager. */
export function styleOf(club: Competitor): StyleId {
  return isStyle(club.manager?.style) ? club.manager.style : 'balanced';
}

/**
 * The tendencies a club actually brings to a match: its style, scaled by how
 * well its manager gets it carried out.
 */
export function effectsFor(club: Competitor): StyleEffects {
  const raw = STYLES[styleOf(club)].effects;
  const scale = execution(club);
  const lean = (key: keyof StyleEffects) => NEUTRAL[key] + (raw[key] - NEUTRAL[key]) * scale;

  return {
    patience: lean('patience'),
    longBall: Math.max(0, lean('longBall')),
    risk: lean('risk'),
    counter: lean('counter'),
    pressHigh: lean('pressHigh'),
    pressMiddle: lean('pressMiddle'),
    block: lean('block'),
    line: lean('line'),
  };
}

/**
 * Home advantage and away resilience, on the usual scale with 50 as the league
 * norm. A ground worth 66 gives a third more lift than an average one; a side
 * that travels well at 60 takes a fifth off whatever lift it faces.
 */
export function homeFactor(club: Competitor): number {
  return Math.max(0.3, (club.ratings.home ?? 50) / 50);
}

export function awayFactor(club: Competitor): number {
  return Math.min(1.5, Math.max(0.5, 1 - ((club.ratings.away ?? 50) - 50) / 50));
}
