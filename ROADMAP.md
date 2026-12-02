# Roadmap

Everything planned for Sport Sim, in the order it is being built. Items are
ticked off as they land.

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
- [x] Realistic talent gaps: the better side usually wins, hammerings are
      possible when the gap is huge, but not routine
- [x] Game state: a side ahead protects its lead, a side behind pushes
- [x] Counter-attacks
- [x] Quick sim kept alongside the full engine
- [x] Calibration script and tests that keep results realistic
- [x] Real 2025/26 Premier League squads, as at the close of the summer 2025
      window, with our own ratings (never copied from FIFA, EA FC or Football
      Manager) and no photos, badges or kits

## 1. Club identity

- [ ] Playing styles: possession, counter-attack, direct, high press, low block,
      each changing possession, shots and chance quality
- [ ] Weaker sides go direct over a press instead of passing into it
- [ ] Style matchups: a weaker side with the right style or the right players
      can trouble a stronger side that lacks the tools to break it down
- [ ] Managers: choose the style, and affect morale
- [ ] Home advantage per club, from the stadium and crowd, not one value for
      everyone
- [ ] Away strength per club: some sides travel better than others

## 2. Stats

- [ ] Player match ratings (6.0 to 10.0), Player of the Match, Team of the
      Week, season averages
- [ ] Stats hub with basic and advanced stats: attacking, creating and
      midfield, dribbling, defending, goalkeeping, discipline
- [ ] Per-90 figures and team stats
- [ ] New tracked stats: expected assists, progressive passes, clearances,
      clean sheets, goals prevented

## 3. The season

- [ ] One-off match: both sides fresh and at full strength. Season: form,
      fatigue and injuries carry over from match to match
- [ ] Player and team form, including bad runs over several weeks
- [ ] Morale and confidence
- [ ] Motivation: title races, relegation fights, derbies, nothing to play for
- [ ] Fatigue and match fitness, which makes rotation matter
- [ ] Injuries
- [ ] Suspensions from bookings and red cards
- [ ] Consistency attribute controlling how much a player varies

## 4. Conditions

- [ ] Stadium effects
- [ ] Weather and pitch conditions

## 5. In-match control

- [ ] Substitutions
- [ ] Tactical changes during a match
- [ ] Interactive sim that pauses on key moments

## 6. Beyond one season

- [ ] Transfers
- [ ] Owners: budgets, ambition, patience, sacking a manager, new-manager
      bounce
- [ ] Player development and ageing between seasons
- [ ] Historical seasons from 2015/16 onward
- [ ] January 2026 transfers and later squad changes

## 7. More sports

- [ ] Basketball
- [ ] American football
- [ ] Formula 1

## Known issues

- [ ] Quick sim has fallen behind: on the real squads its champions only
      reach about 70 points and a mid-table side can win the league. It was
      tuned on placeholder data. Retune it, or retire it
- [ ] Ratings run about three points higher than FIFA's scale
- [ ] The project folder is inside OneDrive, which syncs `node_modules`
