import type {
  Competitor,
  Fixture,
  FixtureResult,
  LiveSim,
  Player,
  PlayerPosition,
  PlayerStatLine,
  Rng,
  SimEvent,
} from '@sportsim/core';
import { attributesOf, heightScore, type Attributes } from './attributes';
import { matchRating } from './ratings';
import { generateSquad, startingEleven } from './squad';
import { awayFactor, effectsFor, homeFactor, type StyleEffects } from './styles';

/**
 * The full match engine.
 *
 * Where the quick engine rolls for a chance every minute, this one plays the
 * match as possession chains. A side holds the ball in one of three zones of
 * the pitch and tries to move it forward; every action is a duel between the
 * player on the ball and the opponent closing him down, decided by the
 * attributes that matter for that action. A shot only happens if a side works
 * the ball into a position to take one, so a side can dominate the ball and
 * create nothing, or sit deep and score on the break.
 *
 * The constants below were tuned against Premier League averages; the
 * calibration tests in full.test.ts fail if the output drifts away from them.
 */

/**
 * Rating points added to the home side in every duel it takes part in, at an
 * average ground against an average traveller. Each club's ground and away
 * record scale it up or down.
 */
const HOME_EDGE = 0.905;
/**
 * Spread of each side's on-the-day performance, in rating points. Drawn once
 * per match and applied to every duel, it is what lets a weaker side have the
 * game of its season and a favourite have an off day.
 */
const MATCH_FORM_SD = 2.13;
/** How sharply a rating gap tilts a duel. Per rating point, on the logit scale. */
const DUEL_SCALE = 0.116;
/**
 * Advantage in a single duel saturates. Being twenty points better does not
 * win twice as many duels as being ten points better: an outclassed defender
 * still gets a foot in, still blocks, still gets in the way. Small gaps pass
 * through almost unchanged, so even matches are unaffected; only the gaps that
 * used to compound into weekly hammerings are flattened.
 */
const ADVANTAGE_CAP = 14;
/**
 * How strongly the score changes a side's approach. A side ahead protects its
 * lead and a side behind pushes, and both grow stronger as time runs out.
 */
const MENTALITY_PER_GOAL = 0.45;
/**
 * Sustained pressure. Each pass a side completes while keeping the ball in the
 * final third pulls the defence around a little more, and makes its next
 * attacking action a little likelier to come off, up to a limit. This is what
 * patient possession buys: not fewer attacks, but better ones.
 */
const PRESSURE_STEP = 1.6;
const PRESSURE_LIMIT = 5;
/** How far a side protecting a lead drops deep, in rating points of resistance. */
const LOW_BLOCK = 5;
/**
 * Counter-attacks. Winning the ball in your own third while the opponent is
 * upfield sometimes means breaking straight into their final third against a
 * defence that is outnumbered. It is how weaker sides score against stronger
 * ones, so it is what keeps an underdog's goals realistic.
 */
const COUNTER_RATE = 0.22;
/** How much an outnumbered defence struggles, on the logit scale. */
const COUNTER_EDGE = 0.9;

/** Base logits for each action between evenly matched players. */
const BIAS = {
  recycleDeep: 3.6,
  buildUp: 1.7,
  recycleMid: 3.4,
  progress: 0.05,
  carry: -0.5,
  recycleFinal: 2.9,
  throughBall: -2.2,
  cross: -1.1,
  dribble: -1.1,
  /** Losing the ball to pressure before any pass is played, by zone. */
  pressDeep: -3.9,
  pressMiddle: -2.2,
  pressFinal: -1.45,
  /** A long ball from the back finding its man, between evenly matched players. */
  longBall: 0.45,
} as const;

/** How often each action is chosen, by zone. Each row sums to 1. */
const CHOICES = {
  deep: { recycle: 0.55, buildUp: 0.45 },
  middle: { recycle: 0.6, progress: 0.3, carry: 0.1 },
  final: { recycle: 0.55, throughBall: 0.1, cross: 0.17, dribble: 0.15, longShot: 0.035, keepInFinal: 0.5 },
} as const;

/** Seconds each action takes, including the dead time around it. */
const DURATION = { recycle: 3.2, buildUp: 4, progress: 4, carry: 4, final: 3.8, shot: 25, corner: 30, foul: 30 } as const;

type ShotKind = 'through' | 'open' | 'header' | 'long' | 'corner' | 'freekick' | 'rebound' | 'penalty';

/** Expected goals for each kind of chance before the players involved adjust it. */
const BASE_XG: Record<ShotKind, number> = {
  through: 0.3,
  open: 0.13,
  header: 0.09,
  long: 0.035,
  corner: 0.075,
  freekick: 0.055,
  rebound: 0.32,
  penalty: 0.76,
};

const SHOT_DESCRIPTION: Record<ShotKind, string> = {
  through: 'through on goal',
  open: 'after beating his man',
  header: 'header',
  long: 'from distance',
  corner: 'from a corner',
  freekick: 'direct free kick',
  rebound: 'rebound',
  penalty: 'penalty',
};

/** Of shots that are not goals: how many are saved, and how many blocked. */
const SAVED_SHARE = 0.26;
const BLOCKED_SHARE = 0.25;

/** Discipline, scaled by the offender's aggression relative to an average of 55. */
const FOUL_ON_TACKLE = 0.36;
/** A defender who has been beaten sometimes pulls the attacker back instead. */
const TACTICAL_FOUL = 0.12;
const BOOKING_ON_FOUL = 0.2;
const STRAIGHT_RED_ON_FOUL = 0.002;
/**
 * How a lost ball is credited. Most balls won under pressure are a bad touch
 * or a loose ball rather than a tackle, and most failed passes run loose or out
 * rather than being intercepted. Crediting every one as a tackle or an
 * interception would give defenders numbers several times the real ones.
 */
const PRESS_WIN_IS_TACKLE = 0.05;
const FAILED_PASS_IS_INTERCEPTION = 0.3;
/** A booked player plays more carefully: fewer fouls, and fewer of those punished. */
const BOOKED_FOUL_FACTOR = 0.6;
const BOOKED_CARD_FACTOR = 0.3;
/** Share of fouls in the final third that happen inside the box. */
const PENALTY_SHARE = 0.035;

/**
 * How strongly aggression scales discipline. Damped so that the most
 * aggressive players foul more often without fouling and being booked so
 * much more that their cards compound into a red every few games.
 */
function temper(aggression: number): number {
  return 0.6 + 0.4 * (aggression / 55);
}

type Zone = 0 | 1 | 2;
type Side = 0 | 1;
type Weights = Partial<Record<PlayerPosition, number>>;

/** Who is likely to have the ball in each zone, and who is likely to be closing him down. */
const CARRIER: Record<Zone, Weights> = {
  0: { GK: 0.25, DF: 1, MF: 0.55, FW: 0.05 },
  1: { DF: 0.35, MF: 1, FW: 0.35 },
  2: { DF: 0.15, MF: 1, FW: 1 },
};

const CLOSER: Record<Zone, Weights> = {
  0: { FW: 1, MF: 0.6, DF: 0.05 },
  1: { MF: 1, DF: 0.45, FW: 0.3 },
  2: { DF: 1, MF: 0.4 },
};

interface OnPitch {
  player: Player;
  attributes: Readonly<Attributes>;
  yellow: number;
  sentOffAt?: number;
}

interface TeamState {
  competitor: Competitor;
  eleven: OnPitch[];
  score: number;
  shots: number;
  sot: number;
  xg: number;
  corners: number;
  fouls: number;
  yellow: number;
  red: number;
  passes: number;
  passesCompleted: number;
  tackles: number;
  /** Times the side worked the ball into the final third. */
  entries: number;
  possessionSeconds: number;
}

function logistic(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function saturate(gap: number): number {
  return ADVANTAGE_CAP * Math.tanh(gap / ADVANTAGE_CAP);
}

/** Pick one key from a set of weights with a single draw. */
function choose<K extends string>(rng: Rng, weights: Record<K, number>): K {
  const entries = Object.entries(weights) as Array<[K, number]>;
  const total = entries.reduce((sum, [, weight]) => sum + Math.max(0, weight), 0);
  let roll = rng.next() * total;
  for (const [key, weight] of entries) {
    roll -= Math.max(0, weight);
    if (roll < 0) return key;
  }
  return entries[entries.length - 1]![0];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class FullMatch implements LiveSim {
  readonly duration: number;

  private minute = 0;
  private seconds = 0;
  private possessor: Side = 0;
  private zone: Zone = 0;
  /** The last player to complete a pass in the current move, for assists. */
  private lastPasser: OnPitch | undefined;
  /** Set when the side on the ball is breaking against an outnumbered defence. */
  private onTheBreak = false;
  /** Passes completed in the final third in the current spell of pressure. */
  private pressure = 0;
  private readonly teams: [TeamState, TeamState];
  private readonly log: SimEvent[] = [];
  private produced: SimEvent[] = [];
  private readonly playerStats = new Map<string, Record<string, number>>();
  /** Each side's on-the-day swing, in rating points. */
  private readonly form: [number, number];
  /** How each side sets out to play, scaled by its manager. */
  private readonly styles: [StyleEffects, StyleEffects];
  /** Home advantage for this fixture: the ground, against these visitors. */
  private readonly homeEdge: number;

  constructor(
    private readonly fixture: Fixture,
    competitors: Competitor[],
    private readonly rng: Rng,
  ) {
    const [home, away] = competitors as [Competitor, Competitor];
    this.teams = [this.prepare(home), this.prepare(away)];
    this.styles = [effectsFor(home), effectsFor(away)];
    this.homeEdge = fixture.neutral ? 0 : HOME_EDGE * homeFactor(home) * awayFactor(away);
    // Added time, drawn up front so live and fast sims agree on the final whistle.
    this.duration = 90 + this.rng.int(2, 6);
    this.form = [this.rng.normal(0, MATCH_FORM_SD), this.rng.normal(0, MATCH_FORM_SD)];
  }

  get clock(): number {
    return this.minute;
  }

  get done(): boolean {
    return this.minute >= this.duration;
  }

  step(): SimEvent[] {
    if (this.done) return [];

    this.minute += 1;
    this.produced = [];

    const end = this.minute * 60;
    while (this.seconds < end) this.act();

    if (this.minute === 45) {
      this.emit({ t: 45, type: 'halftime', label: `Half time: ${this.scoreline()}` });
      this.restart(1, 0);
    }
    if (this.done) {
      this.emit({ t: this.duration, type: 'fulltime', label: `Full time: ${this.scoreline()}` });
    }

    return this.produced;
  }

  snapshot(): FixtureResult {
    const totalPossession = this.teams[0].possessionSeconds + this.teams[1].possessionSeconds || 1;

    return {
      fixtureId: this.fixture.id,
      round: this.fixture.round,
      inProgress: !this.done,
      events: [...this.log],
      competitors: this.teams.map((team) => ({
        competitorId: team.competitor.id,
        score: team.score,
        stats: {
          possession: Math.round((team.possessionSeconds / totalPossession) * 100),
          shots: team.shots,
          sot: team.sot,
          xg: Math.round(team.xg * 100) / 100,
          passes: team.passes,
          passAccuracy: team.passes ? Math.round((team.passesCompleted / team.passes) * 100) : 0,
          tackles: team.tackles,
          entries: team.entries,
          corners: team.corners,
          fouls: team.fouls,
          yellow: team.yellow,
          red: team.red,
        },
      })),
      players: this.playerLines(),
    };
  }

  /** The eleven each side started, for the UI to show a line-up. */
  lineups(): [Player[], Player[]] {
    return [this.teams[0].eleven.map((entry) => entry.player), this.teams[1].eleven.map((entry) => entry.player)];
  }

  // ---------------------------------------------------------------- setup

  private prepare(competitor: Competitor): TeamState {
    // A club without a squad gets one generated from its ratings, so the full
    // engine can still play quick what-if matchups between bare clubs.
    const squad = competitor.squad?.length ? competitor.squad : generateSquad(competitor, 'match');

    return {
      competitor,
      eleven: startingEleven(squad).map((player) => ({ player, attributes: attributesOf(player), yellow: 0 })),
      score: 0,
      shots: 0,
      sot: 0,
      xg: 0,
      corners: 0,
      fouls: 0,
      yellow: 0,
      red: 0,
      passes: 0,
      passesCompleted: 0,
      tackles: 0,
      entries: 0,
      possessionSeconds: 0,
    };
  }

  // ---------------------------------------------------------------- the chain

  /** Play one action for whichever side has the ball. */
  private act(): void {
    if (this.zone === 0) this.playDeep();
    else if (this.zone === 1) this.playMiddle();
    else this.playFinal();
  }

  /** In the side's own third: keep it, or try to play out. */
  private playDeep(): void {
    const carrier = this.pick(this.possessor, CARRIER[0]);
    const closer = this.pick(this.other, CLOSER[0]);
    if (!carrier || !closer) return this.spend(DURATION.recycle * this.tempo());

    const own = this.styles[this.possessor];
    const theirs = this.styles[this.other];
    if (this.dispossessed(carrier, closer, BIAS.pressDeep + theirs.pressHigh, 2)) return;

    // Going long skips the press entirely, which is why a side being hunted
    // high up does it more, whatever its usual style.
    if (this.rng.chance(clamp(own.longBall + 0.12 * Math.max(0, theirs.pressHigh), 0, 0.6))) {
      return this.longBall(carrier, closer);
    }

    const a = carrier.attributes;
    const d = closer.attributes;
    const m = this.mentality(this.possessor);
    const choice = choose(this.rng, {
      recycle: CHOICES.deep.recycle * own.patience * (1 - 0.4 * m),
      buildUp: CHOICES.deep.buildUp * (1 + 0.4 * m),
    });

    if (choice === 'recycle') {
      this.spend(DURATION.recycle * this.tempo());
      if (this.pass(carrier, BIAS.recycleDeep, a.passing, d.workRate)) return;
      return this.lose(closer, 'interception', 2);
    }

    this.spend(DURATION.buildUp);
    const attack = a.passing * 0.7 + a.vision * 0.15 + a.composure * 0.15;
    const press = d.workRate * 0.6 + d.pace * 0.4;
    // A harder press makes playing out from the back harder.
    if (this.pass(carrier, BIAS.buildUp - 0.5 * theirs.pressHigh, attack, press)) {
      this.bump(carrier, 'progPasses');
      this.zone = 1;
      return;
    }

    // Most failed build-up passes are lost in midfield; some are won high up
    // by the press, which is where pressing sides make their chances.
    this.lose(closer, 'interception', this.rng.chance(0.2) ? 2 : 1);
  }

  /** In midfield: keep it, pass forward, or carry it. */
  private playMiddle(): void {
    const carrier = this.pick(this.possessor, CARRIER[1]);
    const closer = this.pick(this.other, CLOSER[1]);
    if (!carrier || !closer) return this.spend(DURATION.recycle * this.tempo());

    const own = this.styles[this.possessor];
    if (this.dispossessed(carrier, closer, BIAS.pressMiddle + this.styles[this.other].pressMiddle, 1)) return;

    // A direct side also goes long from midfield, though less often.
    if (this.rng.chance(own.longBall * 0.4)) return this.longBall(carrier, closer);

    const a = carrier.attributes;
    const d = closer.attributes;
    const m = this.mentality(this.possessor);
    const choice = choose(this.rng, {
      recycle: CHOICES.middle.recycle * own.patience * (1 - 0.5 * m),
      progress: CHOICES.middle.progress * (1 + 0.5 * m),
      carry: CHOICES.middle.carry * (1 + 0.5 * m),
    });

    if (choice === 'recycle') {
      this.spend(DURATION.recycle * this.tempo());
      if (this.pass(carrier, BIAS.recycleMid, a.passing, d.workRate)) return;
      return this.lose(closer, 'interception', 1);
    }

    if (choice === 'progress') {
      this.spend(DURATION.progress);
      const attack = a.passing * 0.6 + a.vision * 0.4;
      const block = d.positioning * 0.6 + d.workRate * 0.4;
      if (this.pass(carrier, BIAS.progress, attack, block)) {
        this.bump(carrier, 'progPasses');
        this.enterFinalThird();
        return;
      }
      return this.lose(closer, 'interception', 1);
    }

    this.spend(DURATION.carry);
    if (this.duel(BIAS.carry, this.carryRating(a), this.tackleRating(d))) {
      this.bump(carrier, 'dribbles');
      this.bump(carrier, 'progCarries');
      if (this.tacticalFoul(closer)) return;
      this.enterFinalThird();
      return;
    }
    this.tackled(carrier, closer, 1);
  }

  /** In the final third: work a chance, or recycle and go again. */
  private playFinal(): void {
    const carrier = this.pick(this.possessor, CARRIER[2]);
    const closer = this.pick(this.other, CLOSER[2]);
    if (!carrier || !closer) return this.spend(DURATION.recycle * this.tempo());

    if (!this.onTheBreak && this.dispossessed(carrier, closer, BIAS.pressFinal, 0)) return;

    const a = carrier.attributes;
    const d = closer.attributes;
    const choices = CHOICES.final;
    const own = this.styles[this.possessor];
    const m = this.mentality(this.possessor);
    const go = (1 + 0.6 * m) * own.risk;
    const choice = choose(this.rng, {
      // Patience is about the build-up. Near goal every side is as willing to
      // try something; a patient side's edge is in staying up here longer.
      recycle: choices.recycle * (1 - 0.6 * m),
      throughBall: choices.throughBall * go,
      cross: choices.cross * go,
      dribble: choices.dribble * go,
      longShot: choices.longShot * go,
    });

    this.spend(DURATION.final);

    // A break lasts for this one action: every outcome below ends it, by a
    // shot, a lost ball, or, here, by slowing it down to recycle.
    if (choice === 'recycle') {
      this.onTheBreak = false;
      if (this.pass(carrier, BIAS.recycleFinal, a.passing, d.workRate)) {
        // The ball is either worked around the box, building pressure, or
        // played back and the spell is over. Patient sides keep it up there:
        // that sustained siege is what their possession is for.
        if (this.rng.chance(clamp(choices.keepInFinal * own.patience, 0.2, 0.85))) {
          this.pressure += 1;
        } else {
          this.zone = 1;
          this.pressure = 0;
        }
        return;
      }
      // Lost in our final third means won in their own.
      return this.lose(closer, 'interception', 0);
    }

    if (choice === 'throughBall') {
      // A high line leaves room in behind for the ball to be played into.
      const attack = a.vision * 0.6 + a.passing * 0.4 + this.styles[this.other].line;
      const cover = d.positioning * 0.65 + d.pace * 0.25 + d.acceleration * 0.1;
      if (this.pass(carrier, BIAS.throughBall, attack, cover)) {
        this.bump(carrier, 'progPasses');
        const runner = this.pick(this.possessor, { FW: 1, MF: 0.6 }, carrier, (x) => x.pace * 0.35 + x.acceleration * 0.2 + x.finishing * 0.45);
        if (runner) return this.shoot('through', runner, carrier);
      }
      return this.lose(closer, 'interception', 0);
    }

    if (choice === 'cross') {
      return this.cross(carrier, closer);
    }

    if (choice === 'dribble') {
      if (this.duel(BIAS.dribble, this.carryRating(a), this.tackleRating(d))) {
        this.bump(carrier, 'dribbles');
        if (this.tacticalFoul(closer)) return this.freeKick();
        return this.shoot('open', carrier, this.lastPasser, closer);
      }
      return this.tackled(carrier, closer, 0);
    }

    // Shots from distance mostly fall to midfielders arriving late.
    const shooter = this.pick(this.possessor, { MF: 1, FW: 0.6, DF: 0.2 }, undefined, (x) => x.finishing * 0.6 + x.composure * 0.4) ?? carrier;
    const provider = this.rng.chance(0.5) && this.lastPasser !== shooter ? this.lastPasser : undefined;
    this.shoot('long', shooter, provider, closer);
  }

  /**
   * A long ball from the back, over midfield to a forward.
   *
   * It is won or lost in the air: the target man against the defender
   * marking him, with height, jumping and strength all counting. A good
   * delivery helps, and a high line leaves room behind to aim for. A long ball
   * that is won puts the side straight into the final third; one that is lost
   * hands the ball to the defending side, often deep in its own half, which is
   * a chance for it to break.
   */
  private longBall(carrier: OnPitch, closer: OnPitch): void {
    this.spend(DURATION.buildUp);
    const team = this.teams[this.possessor];
    team.passes += 1;
    this.bump(carrier, 'passes');
    this.bump(carrier, 'longBalls');

    const target = this.pick(this.possessor, { FW: 1, MF: 0.3 }, carrier, (_, entry) => this.aerial(entry));
    const marker = this.pick(this.other, { DF: 1, MF: 0.2 }, undefined, (_, entry) => this.aerial(entry));
    if (!target || !marker) return this.lose(closer, 'interception', 1);

    const delivery = carrier.attributes.passing * 0.6 + carrier.attributes.vision * 0.4;
    const attack = this.aerial(target) * 0.6 + delivery * 0.4 + this.styles[this.other].line;
    const defence = this.aerial(marker) * 0.7 + marker.attributes.positioning * 0.3;

    if (this.duel(BIAS.longBall, attack, defence)) {
      team.passesCompleted += 1;
      this.bump(carrier, 'passesCompleted');
      this.bump(target, 'aerialsWon');
      this.bump(carrier, 'progPasses');
      this.lastPasser = carrier;
      this.enterFinalThird();
      return;
    }

    this.bump(marker, 'aerialsWon');
    this.bump(marker, 'clearances');
    this.lose(marker, 'recovery', this.rng.chance(0.5) ? 0 : 1);
  }

  /** A ball into the box: met with a header, cleared for a corner, or cleared away. */
  private cross(crosser: OnPitch, closer: OnPitch): void {
    this.bump(crosser, 'passes');
    this.bump(crosser, 'crosses');
    this.teams[this.possessor].passes += 1;

    const keeper = this.keeper(this.other);
    const claim = keeper ? keeper.attributes.commandOfArea * 0.8 + heightScore(keeper.player.height) * 0.2 : 50;
    const defence = this.aerial(closer) * 0.6 + claim * 0.4;

    if (this.duel(BIAS.cross, crosser.attributes.crossing, defence)) {
      this.bump(crosser, 'passesCompleted');
      this.teams[this.possessor].passesCompleted += 1;
      const target = this.pick(this.possessor, { FW: 1, MF: 0.4, DF: 0.35 }, crosser, (_, entry) => this.aerial(entry));
      if (target) return this.shoot('header', target, crosser);
    }

    this.bump(closer, 'clearances');
    if (this.rng.chance(0.25)) return this.corner();
    this.onTheBreak = false;
    this.turnover(0);
    this.tryCounter();
  }

  /** A corner: a header from it, or cleared and lost. */
  private corner(): void {
    this.teams[this.possessor].corners += 1;
    this.spend(DURATION.corner);

    const taker = this.best(this.possessor, (x) => x.crossing, ['MF', 'FW', 'DF']);
    const team = this.teams[this.possessor].competitor;
    this.emit({ t: this.minute, type: 'corner', competitorId: team.id, label: `${team.short} win a corner` });

    if (taker && this.rng.chance(0.35)) {
      const target = this.pick(this.possessor, { DF: 1, FW: 0.9, MF: 0.35 }, taker, (_, entry) => this.aerial(entry));
      if (target) return this.shoot('corner', target, taker);
    }
    this.turnover(0);
  }

  /** A foul won in the final third: a direct shot, or swung into the box. */
  private freeKick(): void {
    this.spend(DURATION.foul);

    if (this.rng.chance(PENALTY_SHARE)) {
      const taker = this.best(this.possessor, (x) => x.finishing * 0.6 + x.composure * 0.4, ['FW', 'MF']);
      if (taker) {
        const club = this.teams[this.possessor].competitor;
        this.emit({ t: this.minute, type: 'penalty', competitorId: club.id, label: `Penalty to ${club.short}` });
        return this.shoot('penalty', taker, undefined);
      }
    }

    if (this.rng.chance(0.25)) {
      const taker = this.best(this.possessor, (x) => x.finishing * 0.5 + x.composure * 0.3 + x.vision * 0.2, ['FW', 'MF']);
      if (taker) return this.shoot('freekick', taker, undefined);
    }

    const crosser = this.best(this.possessor, (x) => x.crossing, ['MF', 'FW', 'DF']);
    const closer = this.pick(this.other, CLOSER[2]);
    if (crosser && closer) return this.cross(crosser, closer);
    this.turnover(0);
  }

  /** Resolve a shot: goal, save, block or miss, and what happens to the ball next. */
  private shoot(kind: ShotKind, shooter: OnPitch, provider: OnPitch | undefined, defender?: OnPitch): void {
    this.onTheBreak = false;
    this.pressure = 0;
    const team = this.teams[this.possessor];
    const keeper = this.keeper(this.other);
    const s = shooter.attributes;
    const k = keeper?.attributes;
    this.spend(DURATION.shot);

    const skill = {
      through: s.finishing * 0.5 + s.composure * 0.5,
      open: s.finishing * 0.7 + s.composure * 0.3,
      header: this.aerial(shooter),
      corner: this.aerial(shooter),
      long: s.finishing * 0.6 + s.composure * 0.2 + s.strength * 0.2,
      freekick: s.finishing * 0.5 + s.composure * 0.3 + s.vision * 0.2,
      rebound: s.finishing * 0.6 + s.composure * 0.4,
      penalty: s.finishing * 0.4 + s.composure * 0.6,
    }[kind];

    const stopping = k
      ? {
          through: k.oneOnOnes,
          header: k.commandOfArea * 0.5 + k.reflexes * 0.5,
          corner: k.commandOfArea * 0.5 + k.reflexes * 0.5,
        }[kind as 'through' | 'header' | 'corner'] ?? k.reflexes * 0.85 + k.agility * 0.15
      : 20;

    // Penalties barely depend on the players: the spot does most of the work.
    let xg =
      kind === 'penalty'
        ? BASE_XG.penalty + (0.15 * (skill - 70)) / 100 - (0.12 * (stopping - 70)) / 100
        : BASE_XG[kind] * (1 + (1.4 * (skill - 70)) / 100) * (1 - (1.1 * (stopping - 70)) / 100);
    if (defender && (kind === 'open' || kind === 'long')) {
      xg *= 1 - (0.6 * (defender.attributes.positioning - 70)) / 100;
    }
    xg = clamp(xg, 0.01, 0.9);

    team.shots += 1;
    team.xg += xg;
    this.bump(shooter, 'xg', xg);
    // Post-shot expected goals: once a shot is known to be on target, the
    // chance it goes in, from this engine's own shot model. Summed over the
    // shots a keeper faces, it matches the goals he concedes on average, so
    // beating it means he genuinely kept out more than expected.
    const onTarget = xg / (xg + SAVED_SHARE * (1 - xg));
    if (provider && provider !== shooter) this.bump(provider, 'xa', xg);
    this.bump(shooter, 'shots');
    if (provider) this.bump(provider, 'keyPasses');

    const shooterRef = { playerId: shooter.player.id };
    const club = team.competitor;

    if (this.rng.chance(xg)) {
      team.sot += 1;
      team.score += 1;
      this.bump(shooter, 'sot');
      this.bump(shooter, 'goals');
      if (keeper) {
        this.bump(keeper, 'conceded');
        this.bump(keeper, 'xgFaced', onTarget);
      }
      if (provider && provider !== shooter) this.bump(provider, 'assists');

      const assist = provider && provider !== shooter ? ` · assist ${provider.player.name}` : '';
      this.emit({
        t: this.minute,
        type: 'goal',
        competitorId: club.id,
        ...shooterRef,
        scoring: true,
        label: `GOAL — ${shooter.player.name} (${club.short})`,
        detail: `${this.scoreline()} · ${SHOT_DESCRIPTION[kind]}${assist}`,
      });
      // The side that conceded kicks off.
      return this.restart(this.other, 0);
    }

    if (this.rng.chance(SAVED_SHARE)) {
      team.sot += 1;
      this.bump(shooter, 'sot');
      if (keeper) {
        this.bump(keeper, 'saves');
        this.bump(keeper, 'xgFaced', onTarget);
      }

      this.emit({
        t: this.minute,
        type: 'save',
        competitorId: club.id,
        ...shooterRef,
        label: `${shooter.player.name} ${kind === 'header' || kind === 'corner' ? 'heads' : 'shoots'} — saved${keeper ? ` by ${keeper.player.name}` : ''}`,
      });

      // A poor handler spills it; a rebound is the best chance in football.
      const spill = clamp(0.1 + (0.25 * (70 - (k?.handling ?? 40))) / 100, 0.02, 0.3);
      if (kind !== 'rebound' && this.rng.chance(spill)) {
        const follower = this.pick(this.possessor, { FW: 1, MF: 0.5 }, undefined, (x) => x.finishing);
        if (follower) return this.shoot('rebound', follower, undefined);
      }
      if (this.rng.chance(0.3)) return this.corner();
      return this.turnover(0);
    }

    if (this.rng.chance(BLOCKED_SHARE)) {
      // Credited without drawing from the generator, so recording it cannot
      // change how any match plays out.
      const blocker = defender ?? this.best(this.other, (x) => x.positioning, ['DF', 'MF']);
      if (blocker) this.bump(blocker, 'blocks');
      this.emit({ t: this.minute, type: 'blocked', competitorId: club.id, ...shooterRef, label: `${shooter.player.name}'s shot is blocked` });
      if (this.rng.chance(0.4)) return this.corner();
      return this.turnover(0);
    }

    this.emit({
      t: this.minute,
      type: 'miss',
      competitorId: club.id,
      ...shooterRef,
      label: `${shooter.player.name} ${kind === 'penalty' ? 'misses the penalty' : kind === 'header' || kind === 'corner' ? 'heads wide' : 'shoots wide'}`,
    });
    this.turnover(0);
  }

  // ---------------------------------------------------------------- duels and outcomes

  /** Resolve a duel. The home edge counts for the home side whichever way round it is. */
  private duel(bias: number, attack: number, defence: number): boolean {
    const pinned = this.zone === 2 ? Math.min(this.pressure, PRESSURE_LIMIT) * PRESSURE_STEP : 0;
    const gap = attack - defence + this.edge() - this.block() + pinned;
    const breakBonus = this.onTheBreak ? COUNTER_EDGE : 0;
    return this.rng.chance(logistic(bias + breakBonus + DUEL_SCALE * saturate(gap)));
  }

  /**
   * A side's approach given the score and the clock: below zero it is
   * protecting a lead, above zero it is chasing the game. Level games are
   * played straight. The effect starts mild and builds towards full time.
   */
  private mentality(side: Side): number {
    const opponent: Side = side === 0 ? 1 : 0;
    const lead = this.teams[side].score - this.teams[opponent].score;
    if (lead === 0) return 0;
    const urgency = 0.35 + 0.65 * Math.min(1, this.minute / 90);
    return clamp(-lead * MENTALITY_PER_GOAL * urgency, -1, 1);
  }

  /**
   * Extra resistance from a side sitting deep to protect a lead. It only
   * applies when that side is defending in its own final third, which is what
   * makes a low block hard to break down while leaving it short going forward.
   */
  private block(): number {
    if (this.zone !== 2) return 0;
    const defending = this.mentality(this.other);
    const protecting = defending < 0 ? -defending * LOW_BLOCK : 0;
    // A side set up to defend deep is harder to break down, lead or not.
    return protecting + this.styles[this.other].block;
  }

  /**
   * The rating swing in favour of the side on the ball: home advantage plus
   * the difference in how each side is playing today.
   */
  private edge(): number {
    const swing = this.form[this.possessor] - this.form[this.other];
    return (this.possessor === 0 ? this.homeEdge : -this.homeEdge) + swing;
  }

  /** Attempt a pass and record it either way. */
  private pass(passer: OnPitch, bias: number, attack: number, defence: number): boolean {
    const team = this.teams[this.possessor];
    team.passes += 1;
    this.bump(passer, 'passes');

    if (!this.duel(bias, attack, defence)) return false;

    team.passesCompleted += 1;
    this.bump(passer, 'passesCompleted');
    this.lastPasser = passer;
    return true;
  }

  /**
   * The closer tries to win the ball before the carrier can play. This is
   * how most possession is lost in real football: not a misplaced pass, but a
   * bad touch, a press, or being bundled off it. Keeping it separate from
   * passing is what lets pass accuracy and turnovers both look right.
   */
  private dispossessed(carrier: OnPitch, closer: OnPitch, bias: number, zoneForWinner: Zone): boolean {
    const c = carrier.attributes;
    const hold = c.dribbling * 0.3 + c.agility * 0.15 + c.composure * 0.35 + c.strength * 0.2;
    const win = closer.attributes.workRate * 0.5 + closer.attributes.tackling * 0.3 + closer.attributes.pace * 0.2;
    // The edge helps the side on the ball keep it.
    if (!this.rng.chance(logistic(bias + DUEL_SCALE * saturate(win - hold - this.edge() + this.block())))) return false;

    this.spend(DURATION.carry);
    this.bump(carrier, 'dispossessed');
    this.lose(closer, this.rng.chance(PRESS_WIN_IS_TACKLE) ? 'tackle' : 'recovery', zoneForWinner);
    return true;
  }

  /**
   * How good a player is in the air: timing and technique, how high he gets,
   * how strong he is in the challenge, and how tall he is to start with.
   */
  private aerial(entry: OnPitch): number {
    const a = entry.attributes;
    return a.heading * 0.45 + a.jumping * 0.3 + a.strength * 0.1 + heightScore(entry.player.height) * 0.15;
  }

  private carryRating(a: Readonly<Attributes>): number {
    return a.dribbling * 0.45 + a.agility * 0.2 + a.acceleration * 0.2 + a.pace * 0.15;
  }

  private tackleRating(d: Readonly<Attributes>): number {
    return d.tackling * 0.55 + d.acceleration * 0.15 + d.pace * 0.15 + d.strength * 0.15;
  }

  /** The ball is won cleanly; the winner's side takes over in the given zone of their own. */
  private lose(winner: OnPitch, how: 'interception' | 'tackle' | 'recovery', zoneForWinner: Zone): void {
    this.onTheBreak = false;
    if (how === 'tackle') {
      this.bump(winner, 'tackles');
      this.teams[this.other].tackles += 1;
    } else if (how === 'interception' && this.rng.chance(FAILED_PASS_IS_INTERCEPTION)) {
      this.bump(winner, 'interceptions');
    } else {
      this.bump(winner, 'recoveries');
    }
    // Winning it in your own third means the other side was upfield.
    const exposed = zoneForWinner === 0;
    this.turnover(zoneForWinner);
    if (exposed) this.tryCounter();
  }

  /**
   * After winning the ball deep, maybe break straight into the final third.
   * Likelier when the side that lost it was pushing forward, and when the
   * breaking forwards are quicker than the defenders chasing back.
   */
  private tryCounter(): void {
    const chasing = Math.max(0, this.mentality(this.other));
    const pace = (side: Side, positions: PlayerPosition[]) => {
      const group = this.active(side).filter((entry) => positions.includes(entry.player.position));
      const speed = (entry: OnPitch) => entry.attributes.pace * 0.6 + entry.attributes.acceleration * 0.4;
      return group.length ? group.reduce((sum, entry) => sum + speed(entry), 0) / group.length : 50;
    };
    const race = (pace(this.possessor, ['FW']) - pace(this.other, ['DF'])) / 100;
    // Sides built to break do it more, and a high line leaves more to run into.
    const set = this.styles[this.possessor].counter * (1 + 0.05 * this.styles[this.other].line);
    const chance = clamp(COUNTER_RATE * set * (1 + 0.6 * chasing) * (1 + race), 0.02, 0.5);

    if (!this.rng.chance(chance)) return;
    this.spend(DURATION.carry);
    this.onTheBreak = true;
    this.enterFinalThird();
  }

  /**
   * A carrier is stopped by a challenge. Sometimes the challenge is a foul,
   * which hands the ball back and may bring a card.
   */
  private tackled(carrier: OnPitch, tackler: OnPitch, zoneForWinner: Zone): void {
    const aggression = temper(tackler.attributes.aggression);
    const caution = tackler.yellow > 0 ? BOOKED_FOUL_FACTOR : 1;

    if (this.rng.chance(clamp(FOUL_ON_TACKLE * aggression * caution, 0.05, 0.6))) {
      this.foul(tackler, aggression);
      if (this.zone === 2) return this.freeKick();
      this.spend(DURATION.foul);
      return;
    }

    this.bump(carrier, 'dispossessed');
    this.lose(tackler, 'tackle', zoneForWinner);
  }

  /** A beaten defender may bring the attacker down rather than let him go. */
  private tacticalFoul(beaten: OnPitch): boolean {
    const aggression = temper(beaten.attributes.aggression);
    const caution = beaten.yellow > 0 ? BOOKED_FOUL_FACTOR : 1;
    if (!this.rng.chance(clamp(TACTICAL_FOUL * aggression * caution, 0.02, 0.3))) return false;
    this.foul(beaten, aggression);
    this.spend(DURATION.foul);
    return true;
  }

  private foul(offender: OnPitch, aggression: number): void {
    const side = this.other;
    const team = this.teams[side];
    team.fouls += 1;
    this.bump(offender, 'fouls');

    const club = team.competitor;
    const ref = { playerId: offender.player.id };

    if (this.rng.chance(STRAIGHT_RED_ON_FOUL * aggression)) {
      return this.sendOff(offender, side, `RED — ${offender.player.name} (${club.short})`, 'Straight red, down to ten');
    }

    const caution = offender.yellow > 0 ? BOOKED_CARD_FACTOR : 1;
    if (this.rng.chance(clamp(BOOKING_ON_FOUL * aggression * caution, 0.02, 0.4))) {
      offender.yellow += 1;
      team.yellow += 1;
      this.bump(offender, 'yellow');

      if (offender.yellow >= 2) {
        return this.sendOff(offender, side, `RED — ${offender.player.name} (${club.short})`, 'Second yellow, down to ten');
      }
      this.emit({ t: this.minute, type: 'yellow', competitorId: club.id, ...ref, label: `${offender.player.name} booked (${club.short})` });
    }
  }

  private sendOff(player: OnPitch, side: Side, label: string, detail: string): void {
    player.sentOffAt = this.minute;
    this.teams[side].red += 1;
    this.bump(player, 'red');
    this.emit({ t: this.minute, type: 'red', competitorId: this.teams[side].competitor.id, playerId: player.player.id, label, detail });
  }

  /** Possession changes hands; the new side starts in the given zone of their own. */
  private turnover(zoneForNewSide: Zone): void {
    this.pressure = 0;
    this.possessor = this.other;
    this.zone = zoneForNewSide;
    this.lastPasser = undefined;
    if (zoneForNewSide === 2) this.teams[this.possessor].entries += 1;
  }

  private enterFinalThird(): void {
    this.zone = 2;
    this.teams[this.possessor].entries += 1;
  }

  /** Restart from a kick-off or the start of a half. */
  private restart(side: Side, zone: Zone): void {
    this.onTheBreak = false;
    this.pressure = 0;
    this.possessor = side;
    this.zone = zone;
    this.lastPasser = undefined;
  }

  /**
   * How long a side takes over keeping the ball. Patient sides circulate it
   * slowly at the back and in midfield, direct and counter-attacking sides move
   * it on quickly, which is a large part of why their share of the ball
   * differs as much as it does. Around the opponent's box everyone is sharp:
   * slowing down there would only cost a patient side the chances its
   * possession is for.
   */
  private tempo(): number {
    const patience = this.styles[this.possessor].patience;
    if (this.zone === 0) return patience ** 1.1;
    if (this.zone === 1) return patience ** 0.6;
    return 1;
  }

  /** Let time pass, credited to whoever has the ball. */
  private spend(seconds: number): void {
    const elapsed = seconds * this.rng.range(0.6, 1.4);
    this.seconds += elapsed;
    this.teams[this.possessor].possessionSeconds += elapsed;
  }

  // ---------------------------------------------------------------- selection

  private get other(): Side {
    return this.possessor === 0 ? 1 : 0;
  }

  private active(side: Side): OnPitch[] {
    return this.teams[side].eleven.filter((entry) => entry.sentOffAt === undefined);
  }

  /**
   * Pick a player by position, optionally weighted further by an attribute.
   * Linear in the attribute: better players are likelier, but not so much
   * likelier that one striker takes nearly every chance his side makes.
   */
  private pick(
    side: Side,
    weights: Weights,
    exclude?: OnPitch,
    quality?: (attributes: Readonly<Attributes>, entry: OnPitch) => number,
  ): OnPitch | undefined {
    const pool = this.active(side).filter((entry) => entry !== exclude && (weights[entry.player.position] ?? 0) > 0);
    if (pool.length === 0) return undefined;

    return this.rng.weighted(pool, (entry) => {
      const positional = weights[entry.player.position] ?? 0;
      if (!quality) return positional;
      return positional * (quality(entry.attributes, entry) / 100);
    });
  }

  /** The single best active player for a job, such as taking corners. */
  private best(side: Side, rate: (attributes: Attributes) => number, positions: PlayerPosition[]): OnPitch | undefined {
    const pool = this.active(side).filter((entry) => positions.includes(entry.player.position));
    return pool.sort((a, b) => rate(b.attributes) - rate(a.attributes))[0];
  }

  /** The goalkeeper, or whoever has gone in goal if he has been sent off. */
  private keeper(side: Side): OnPitch | undefined {
    const active = this.active(side);
    return active.find((entry) => entry.player.position === 'GK') ?? active.find((entry) => entry.player.position === 'DF');
  }

  // ---------------------------------------------------------------- bookkeeping

  private bump(entry: OnPitch, key: string, amount = 1): void {
    const stats = this.playerStats.get(entry.player.id) ?? {};
    stats[key] = (stats[key] ?? 0) + amount;
    this.playerStats.set(entry.player.id, stats);
  }

  private emit(event: SimEvent): void {
    this.produced.push(event);
    this.log.push(event);
  }

  private playerLines(): PlayerStatLine[] {
    const fullTime = Math.min(this.minute, 90);
    const round2 = (value: number | undefined) => Math.round((value ?? 0) * 100) / 100;

    const lines = this.teams.flatMap((team, index) => {
      const against = this.teams[index === 0 ? 1 : 0].score;

      return team.eleven.map((entry) => {
        const recorded = this.playerStats.get(entry.player.id) ?? {};
        const minutes = entry.sentOffAt ?? fullTime;
        const stats: Record<string, number> = { ...recorded, minutes };

        for (const key of ['xg', 'xa', 'xgFaced']) {
          if (recorded[key] !== undefined) stats[key] = round2(recorded[key]);
        }
        // A clean sheet counts once the match is over, for anyone who played
        // the hour it takes for one to be his.
        if (this.done && against === 0 && minutes >= 60) stats.cleanSheet = 1;

        stats.rating = matchRating(stats, entry.player.position, { scored: team.score, conceded: against });
        return { playerId: entry.player.id, competitorId: team.competitor.id, stats };
      });
    });

    // Player of the match, once there is a match to judge. Ties go to the
    // player listed first, which keeps it repeatable.
    if (this.done) {
      const best = lines.reduce<PlayerStatLine | undefined>(
        (top, line) => (!top || (line.stats.rating ?? 0) > (top.stats.rating ?? 0) ? line : top),
        undefined,
      );
      if (best) best.stats.motm = 1;
    }
    return lines;
  }

  private scoreline(): string {
    const [home, away] = this.teams;
    return `${home.competitor.short} ${home.score} - ${away.score} ${away.competitor.short}`;
  }
}
