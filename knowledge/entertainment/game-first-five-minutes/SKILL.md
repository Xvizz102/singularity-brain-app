---
id: entertainment/game-first-five-minutes
name: game-first-five-minutes
description: Designs or repairs the first five minutes of a game so a new player acts at once, understands why, gets a first win and wants to return. Use for tutorials, onboarding, first session, early drop-off.
branch: entertainment
outputs: [first five minutes, game onboarding, game tutorial, players in the first, design of the game]
inputs: [core loop, platform and input, audience age, how long loading takes, what returns a player tomorrow]
tokens: 1914
sources:
  - https://create.roblox.com/docs/production/game-design/onboarding
  - https://create.roblox.com/docs/production/game-design/onboarding-techniques
  - https://developer.apple.com/app-store/onboarding-for-games/
---

# First five minutes of a game

## Use when / Do not use when
Use for anything a new player meets between launch and minute five.
Do not use for long-term progression, economy or monetization. No skill covers them yet.

## Inputs
Needed: the core loop in three verbs (dig, sell, upgrade), platform and controls, age, load time, the reason to come back. If unknown, assume a phone, one thumb, a player of 10 or older who reads nothing and can quit at any second.

## Stop reading
Steps 1 to 3 give the timeline. That is enough to start. Read Decisions when a step does not fit the genre.

## Steps
1. Write the loop and the stake in two lines. Stake = what the player gains or can lose, visible on screen: "Your pet can be stolen" beats "Welcome to the island".
2. Build this timeline (times are heuristics; test them):

| Time | The player | The game |
|---|---|---|
| 0-5 s | sees the world, not a menu | covers loading, then shows the stake in one shot |
| 5-10 s | does the first action | one arrow or glow, one word ("Dig") |
| 10-60 s | completes the loop once | a reward with sound and motion |
| 1-3 min | repeats it faster, buys first upgrade | the upgrade visibly changes the next loop |
| 3-5 min | sees the next goal and gets a win | a rare reward or unlock, then a reason to return |

3. Start at launch: no studio logos, legal screens, account forms or settings before play. Move disclaimers to the store page or settings. Any intro scene can be skipped with a tap, click or button and lasts at most 7 s (heuristic).
4. Loading: keep a cover up until the first scene is complete, load the rest in the background, and give up waiting after a few seconds rather than hang. Nothing may move or make sound under the cover.
5. Teach one action at a time, at the moment it is needed. Show it in the world (arrow, glowing trail, highlighted button); text at most 6 words (heuristic). Players avoid reading instructions.
6. Explain why together with what: "Dig to find treasure you can sell", shown as a chest opening, before "Hold to dig".
7. Help only the stuck. Log how long each step takes in playtests; if most players act within 10 s, show the hint at 11 s, once.
8. Make failure impossible or cheap in the first loop: no death, no lost progress, restart under 2 s.
9. Ask for notifications, rating, friends or purchases only after the first win, never during teaching.
10. Keep first thresholds low so the first level-up or unlock lands inside 2 minutes. End the five minutes on a high moment with an open goal ("Egg hatches in 10 min", "Next island: 40 coins away").
11. Log a funnel: joined, moved, first action, first reward, first upgrade, minute 5. Fix the step with the biggest drop first; compare variants with an A/B test. Judge by day-1 return.

12. Make it buildable. The reader is a developer, so give numbers, not adjectives:
    - each input and its response: "hold to charge, full in 1 s; release casts";
    - waits and timers: bite delay, hint delay, animation length in seconds;
    - a table of the first 3 upgrades and first 5 rewards with price and value, so that the first upgrade is affordable after 1 to 2 loops and the second by minute 3;
    - one surprise between minute 1 and 3 that the player fails to get once and wins later (a big fish that escapes, then a rematch);
    - what advances each step: a player action, never the clock.
    Write the design for this game. Do not paste the rules of this skill into the deliverable.

## Decisions
- Puzzle: the first level cannot be failed and teaches exactly one rule.
- Action or obstacle game: movement and one hazard first; combat moves arrive one per encounter.
- Building or tycoon: give a half-built base so the first purchase finishes something visible.
- Story game: put the player in control within 10 s, tell the story while they play.
- Multiplayer: first loop solo or against bots, then other players.
- Returning player: skip everything already learned.

## Do not
- Do not open with a wall of text or a chain of popups. Players tap through without reading and then do not know what to do.
- Do not lock all input during a long scripted tutorial. It reads as a video, and they leave.
- Do not teach a feature the player cannot use yet. It is forgotten.
- Do not test only with a warm cache and a developer account. New players get the cold load.
- Do not let daily-reward or shop windows cover the first action.
- Do not rely on sound or color alone for a hint.

## Example
A treasure-diving game on phones.
```
0 s    Cover, then a 4 s shot of the bay: sunken ship, one line "Gold below". Tap skips.
4 s    Player stands on the dock. Glow trail to the water. Word: "Dive".
12 s   In water, one button pulses: "Grab". A coin bag is 3 m away.
25 s   Grab -> burst, sound, counter +10.
45 s   Surface at the dock: "Sell". Coins fly to the counter.
70 s   First upgrade, bigger air tank, costs exactly what the first dive earned. Dive is visibly longer.
3 min  A glint deeper than the tank allows: the next goal.
4.5 min Guaranteed rare chest. "Next tank: 60 coins."
Funnel: join, dive, grab, sell, upgrade, chest.
```

## Done when
- [ ] On a cold start the first input is possible within 10 s after the cover lifts.
- [ ] A tester who is told nothing completes the loop within 60 s; watched, not asked.
- [ ] No text longer than 6 words is needed to progress.
- [ ] No menu, form, shop or permission prompt appears before the first reward.
- [ ] The six funnel events appear in the log in order.
- [ ] The session at minute 5 shows an open next goal.
