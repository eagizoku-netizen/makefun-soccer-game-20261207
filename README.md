[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/eagizoku-netizen/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/eagizoku-netizen/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Lumen Strikers — Twilight Cup

A five-a-side soccer game under the floodlights at Meadow Lane. You are **Lumen** in
blue; **Ember** in red want the same ball. Two minutes on the clock, most goals wins.

## How to play

- **Move:** WASD or the arrow keys. The gold ring marks the player you control; control
  switches to the blue outfielder nearest the ball.
- **Pass or shoot:** Space, or click where you want the ball to go. Near the goal, Space
  shoots at the far corner; further out it finds the best-placed teammate.
- **Sprint:** hold Shift. Sprinting drains the gold stamina bar under your player; it
  refills while you jog.
- **Tackle:** Space or click while you have no ball lunges at the ball.
- **Pause:** P or Esc. **Restart:** R.

The red side plays its own game: the nearest two press the carrier, the keeper holds
his line and smothers tame shots, and a carrier who gets close shoots. After every
goal the crowd lights up, the teams reset, and the other side kicks off. At full time
the result screen shows the score and your best winning margin.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

No network requests: every file the game loads lives under `game/`, and the sounds are
synthesised with the Web Audio API.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot and the game loop
- `game/src/config.js` — all tuning numbers and colours
- `game/src/world.js` — the match rules: players, ball, goals, kickoffs, clock
- `game/src/ai.js` — plans for the red side and the off-ball blue players
- `game/src/input.js` — keyboard and pointer input
- `game/src/render.js` — drawing: pitch, stands, crowd, scoreboard, panels
- `game/src/audio.js` — kick, whistle and crowd sounds, made with Web Audio
- `game/src/shots.js` — the staged screenshot scenes (`?shot=cover|title|goal|fulltime`)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game (cover, title, goal, full time)

Built for the [make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
"Make the best soccer game". Original game, art, sounds and names; no assets from any
commercial game.

## License

MIT — see `LICENSE`.
