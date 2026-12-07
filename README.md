# Golden Boot Arena

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/novialatifah1998/golden-boot-arena/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/novialatifah1998/golden-boot-arena/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete original 5-a-side soccer game that runs in a desktop browser from
static files, with no network requests. Ember Foxes vs Azure Herons, 90 seconds
on the clock, a match that can end in a win, a loss or a draw.

## Play it

Serve `game/` and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly from disk.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move the highlighted player (auto-switches to the Fox nearest the ball) |
| Space | Shoot at goal |
| Shift / X | Pass to a teammate |
| Mouse click | Shoot toward the click point |
| Enter | Kick off |
| P | Pause |
| M | Mute |
| R | Restart the match |

## The game

- A full pitch: striped grass, lines, penalty boxes, corner arcs, two goals
  with nets and posts the ball can rattle.
- Two teams of five — a keeper, two defenders, two forwards each — with AI
  teammates that support, press, tackle and shoot, and keepers that track the
  ball and rush out.
- Ball physics with dribbling, passing, shooting, steals and post bounces.
- A live scoreboard and clock, goal celebrations with confetti and a crowd
  swell, a half-time-free full-time whistle, and a result card with the
  scorers. Your best result is kept in the browser.
- All sounds are synthesised with WebAudio at play time; no audio files, no
  network, nothing fetched.

## Screenshots

`?shot=start`, `?shot=play`, `?shot=goal` and `?shot=end` render four fixed
scenes of the game (see `shots.json`). The screenshots in `screenshots/` are
real renders of this code.

## Build

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Licence

MIT — see `LICENSE`.
