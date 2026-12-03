# Roadmap

Everything planned for Sport Sim, in the order it is being built. Items are
ticked off as they land. The football engine's logic comes first; then
competitions, history and other sports build on it.

## Done

- [x] Shared engine core: seeded simulation, scheduling, seasons, standings
- [x] Season, live match and sandbox modes
- [x] Simulate one match, a hand-picked group, a round, or a whole season
- [x] Editable leagues and seasons, with JSON import and export
- [x] Squads with named players; goals, assists and cards credited by name
- [x] Player-based match engine: possession chains and player duels
- [x] Twenty-three attributes per player, with a FIFA-style overall rating
- [x] Height, acceleration, agility and jumping, used for aerial duels,
      beating a man, and getting away on the break
- [x] Playing styles: balanced, possession, counter-attack, direct, high press
      and low block, each changing possession, passing, tempo and chances,
      and balanced so that no style is strictly better
- [x] Style matchups that emerge from play: direct beats a high press,
      counter-attacks punish possession sides, a low block blunts chances
- [x] Sides being pressed hard go long more, and long balls are aerial duels
      where height counts
- [x] Sustained pressure: keeping the ball in the final third builds towards
      better chances
- [x] Managers, with a preferred style and a tactics rating for how well
      their side plays it
- [x] Home advantage per ground, and away strength per club
- [x] Player match ratings on the familiar 1-10 scale, judged against what
      each position normally produces, with player of the match
- [x] Detailed player stats: expected goals and assists, progressive passes
      and carries, tackles, interceptions, clearances, blocks, aerial duels,
      clean sheets, and goals prevented from post-shot expected goals
- [x] Stats tab: every player by category, in totals or per 90, with team
      stats, the team of the week and the team of the season
- [x] Match reports with every player's rating, live and after the match
- [x] Realistic talent gaps: the better side usually wins, hammerings are
      possible when the gap is huge, but not routine
- [x] Game state: a side ahead protects its lead, a side behind pushes
- [x] Counter-attacks
- [x] Quick sim kept alongside the full engine
- [x] Calibration script and tests that keep results realistic
- [x] Real 2025/26 Premier League squads, as at the close of the summer 2025
      window, with our own ratings (never copied from FIFA, EA FC or Football
      Manager) and no photos, badges or kits

## 1. The season

- [ ] One-off match: both sides fresh and at full strength. Season: form,
      fatigue and injuries carry over from match to match
- [ ] Player and team form, including bad runs over several weeks
- [ ] Morale and confidence, including the manager's effect on them
- [ ] Motivation: title races, relegation fights, derbies, nothing to play for
- [ ] Fatigue and match fitness, which makes rotation matter
- [ ] Injuries
- [ ] Suspensions from bookings and red cards
- [ ] Consistency attribute controlling how much a player varies

## 2. Conditions

- [ ] Stadium effects
- [ ] Weather and pitch conditions

## 3. In-match control

- [ ] Substitutions
- [ ] Tactical changes during a match
- [ ] Interactive sim that pauses on key moments
- [ ] Season predictions: simulate the rest of a season many times over for
      title, Europe and relegation odds, updated every round. Needs a fast
      engine, so the quick sim would be retuned to reproduce the full
      engine's results; otherwise the quick sim is retired

## 4. Competitions

- [ ] Domestic cups: FA Cup and League Cup, with knockout draws, extra time
      and penalties
- [ ] European competition: the Champions League, plus the Europa League and
      Conference League, with their league phase and knockouts
- [ ] Other leagues: La Liga, Serie A, Bundesliga, Ligue 1 and more, so clubs
      from different leagues can meet in Europe

## 5. Beyond one season

- [ ] Transfers
- [ ] Owners: budgets, ambition, patience, sacking a manager, new-manager
      bounce
- [ ] Player development and ageing between seasons
- [ ] Historical seasons from 2015/16 onward
- [ ] January 2026 transfers, mid-season manager changes, and later squad changes

## 6. More sports

- [ ] Basketball
- [ ] American football
- [ ] Formula 1

## Known issues

- [ ] Quick sim has fallen behind: on the real squads its champions only
      reach about 70 points and a mid-table side can win the league, it
      ignores playing styles and per-ground home advantage, and it produces no
      ratings or minutes. Kept only for the season predictions idea above
- [ ] Two calibration measures sit just over their line: Liverpool out-shoot
      Burnley about 4.1 to 1 (ceiling 4), and a La Liga sized gap is won 97.3%
      of the time (ceiling 97)
- [ ] Ratings run about three points higher than FIFA's scale
- [ ] The project folder is inside OneDrive, which syncs `node_modules`
