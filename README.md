# Sport Sim

A multi-sport match and season simulator that runs entirely in the browser.

Pick a competition, simulate it, and dig into the numbers. Every result comes
out of a seeded probability engine, so a given seed always replays the exact
same season — results are reproducible, shareable and testable.

## Planned sports

| Sport | Status |
| --- | --- |
| Football | Engine complete |
| Basketball | Planned |
| American Football | Planned |
| Formula 1 | Planned |

## Modes

- **Season** — simulate a full league, round by round or all at once, with a
  live table, fixtures and results.
- **Live match** — watch a single fixture play out minute by minute with a
  running play-by-play feed.
- **Sandbox** — tune competitor ratings and run thousands of simulations to see
  how win probabilities shift.
- **Stats** — every player's season by category, in totals or per 90, team
  stats, and the team of the week and of the season.

Every match produces player ratings on the familiar 1-10 scale and a player of
the match, viewable live or afterwards from any result.

## How it is put together

The project separates a sport's *rules* from everything built on top of them.
Scheduling, season state, standings, the UI and persistence are written once in
`@sportsim/core` and shared; each sport supplies only its own match engine
behind a single interface.

```
packages/core            scheduling, season state, standings, seeded RNG
packages/sports/football  football match engine and league data
apps/web                 React front end
scripts/report.ts        simulate a season and print the table to a terminal
```

Adding a sport means implementing one `SportDefinition` — a `simulate`, a
`createLive`, a `standings` and some column metadata. Nothing else has to
change.

### Determinism

Each fixture derives its generator from the season seed plus the fixture id,
rather than threading a single generator through the whole season. That means a
match plays out identically no matter what order rounds are simulated in, or
how many times a single fixture is replayed in live mode.

The test suite enforces the consequence of this: stepping a match through the
live feed must produce byte-for-byte the same result as the fast season sim.

## Getting started

```bash
npm install
npm run dev
```

Other useful commands:

```bash
npm test                  # run the test suite
npm run report            # simulate a season and print the table
npm run report -- --seed=2026
npm run typecheck         # type check every package
```

Requires Node 22 or newer.

## Calibration

Engines are tuned against real-world rates and the test suite guards them, so a
change that makes football stop looking like football fails the tests.
`npm run calibrate` plays several seasons on the real 2025/26 squads, then fixed
matchups that check how much talent matters. Current full-engine output:

- 2.76 goals, 26 shots and 9 on target per match; 432 passes per side at 78%
- 20 fouls, 4 yellow cards and a red card every seven matches or so
- champions on about 88 points, bottom side on about 23
- Liverpool beat Burnley at home 88% of the time, 2.5–0.4 on average
- a gap the size of La Liga's biggest produces a 6–0 or worse about one game
  in eighteen; evenly matched sides almost never do
- each playing style has its real fingerprint: possession sides hold about
  61% of the ball, low blocks about 40%. With equal squads every style earns
  between 1.30 and 1.45 points a game, so none is strictly better

## Data

The bundled season is the 2025/26 Premier League, with squads as they stood when
the summer 2025 window closed. Player and club names identify real people and
teams factually. Every rating is this project's own estimate; none is taken from
FIFA, EA Sports FC, Football Manager or any other game or ratings database, and
no photos, badges or kits are used. Squads drift, so correct them in the editor.

## Licence

MIT
