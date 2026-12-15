---
name: mini-game
description: Build or change a mini game in the upgraded-octo-pancake party game, where teams play rounds on their phones while a shared screen shows the action, and each round awards the host-set points for 1st, 2nd and 3rd. Games are either versus (everyone plays live at once) or trial (each player does their own timed or scored run while the round is open). Use this whenever the user wants a new game, round, minigame, time trial, score attack, head-to-head or party-game idea added to this project, or wants to change how an existing game (Tap Race, Target Rush) plays, looks or ranks teams, even if they don't say "mini game".
---

# Mini games for upgraded-octo-pancake

A match is a board game on the Tube map (`src/shared/board/`, `src/server/board.ts`). After every
board move the board starts a random **versus** game for everyone (never the same one twice in a row),
then a random **trial** game if any team stopped on a 🎮 game station. Any new game joins those pools by
its kind automatically. For each game the room:

1. builds the game with the teams that have players, opens controls after a 3s countdown,
2. ticks it every 100ms and routes each phone's `{t:'input', data}` to it,
3. when the game returns a result (teams best first, ties grouped), turns places into points using
   the host's 1st/2nd/3rd setting (`src/shared/scoring.ts`), adds them to team scores, shows results.

All of that — countdown, results, scoreboard, points, stop, handing back to the board — lives in
`src/server/room.ts` and `src/client/round.tsx`. A game supplies only its rules and views, so adding one never touches those files.

## First, pick the kind

| | **Versus** | **Trial** |
|---|---|---|
| Who plays when | every team at the same moment, live | each player, their own run, whenever they like while the round is open |
| What wins | the game decides (first to finish, last standing, most captured…) | best time or score; `better: 'lower' \| 'higher'` |
| Big screen | the action itself (race, arena, tug of war) | live leaderboard of teams and players, built for you |
| You write | the whole `MiniGame` and both views | one run: `TrialDef` + a `RunPad` |
| Worked example | Tap Race | Target Rush |

Choose **versus** when players affect each other or the fun is watching it unfold together.
Choose **trial** for anything solo by nature — reaction, accuracy, memory, puzzles, "how fast can you…"
— and when people shouldn't have to wait for each other or crowd the TV at the same moment.
If the request doesn't say, pick the one that suits the idea and say which.

Read the example for your kind before writing anything, and copy its shape:

| Part | Tap Race (versus) | Target Rush (trial) |
|---|---|---|
| Shared types | `src/shared/games/taprace.ts` — state, mine, input | `src/shared/games/targetrush.ts` — constants, run view |
| Server | `src/server/games/taprace.ts` — a `GameFactory` | `src/server/games/targetrush.ts` — `trial(id, def)` |
| Client | `src/client/games/TapRace.tsx` — `Big`, `Pad` | `src/client/games/TargetRush.tsx` — `trialClient(id, RunPad)` |

Register every game in `src/shared/games/index.ts` (`GameViews` + `GAMES`), `src/server/games/index.ts`
(`FACTORIES`) and `src/client/games/index.ts` (`CLIENT_GAMES`). A trial's `GameViews` entry is
`{ state: TrialState; mine: TrialMine<YourRunView> }`.

## Trivia games

Any game built on questions (quizzes, true/false, buzzers, "closest number") is a **trivia** game, and
takes every question from the one shared question list that hosts plan on the host page (❓) or at
`/plan` (`src/shared/trivia.ts`, kept by the hub in `src/server/questions.ts`, saved to
`data/questions.json`). Never ship a game with its own questions. To build one:

- Mark it in `GAMES` with `trivia: { minQuestions }`, the fewest questions a round can work with. With
  fewer in the list, the board leaves the game out and the dev picker greys it out.
- Call `setup.questions(n)` once, at the start, for up to `n` questions (ones not asked yet this match
  come first). Use however many come back. Each has `text`, 2–4 `answers` and `correct`.
- Keep the right answer out of `state()` and `mine()` until answering closes. Every phone receives
  `state()`.
- Tag each answer with the question number (Quiz's `{ q, answer }`) so a late tap can't count on the
  next question.

Quiz (`src/server/games/quiz.ts`, `src/client/games/Quiz.tsx`) is the worked example.
`node scripts/questions.mjs <ws url>` checks the list end to end against a DEV=1 server.

## Designing the game

Settle these before writing code; if the request leaves one open, choose something sensible and say so.

- **The one action.** A phone shows one or two big controls: tap, hold, pick one of 2–4 options,
  tilt, draw. People play standing up, holding a drink, glancing at the TV. If it needs more
  explanation than the one-line `blurb`, it's too complicated.
- **Fair to uneven teams.** Points go to teams, and teams differ in size. Versus: scale the goal by
  players online at the start (Tap Race's lane length) or compare per-player averages, never a raw sum.
  Trial: `aggregate: 'average'` (default) counts every player, and one who skips counts as the round's
  worst, so a team can't hide its weaker players; `'best'` rewards a team's star.
- **It always ends.** A round that can hang stalls the party. Versus: a time limit (20–90s) plus an
  early finish once the outcome is settled. Trial: `windowMs` (about 45–90s) and `runMs` per run;
  the round also ends once every online player has used their `attempts`.
- **The big screen tells the story.** Team colours and photos (`TeamMark`), who's ahead, the clock.
  Phones show only what that player needs.

## Building a versus game

**Server** (`src/server/games/<id>.ts`): `export function <name>(setup: GameSetup): MiniGame<'<id>'>`,
contract in `src/server/games/types.ts`:

- `input(p, data, now)` — `data` is whatever a phone sent: check its shape, and ignore (return null)
  anything malformed, late or from a team not in `setup.teams`. Return a string only for a toast the
  player should see.
- `tick(now)` runs timers; return true only when something on screen changed.
- `result()` is null while running, then every team in `setup.teams` exactly once, best first,
  tied teams in one group.
- `state()` (every screen, ~10×/s while it changes — keep it small and JSON-safe), `mine(p)` (one phone).
- `bot(p, now)` — a move a plausible player might make now, or null. Dev mode and the checker play
  the game with it, so it must be able to finish a round, imperfectly enough to produce stragglers and ties.

**Client** (`src/client/games/<Name>.tsx`), exported as `ClientGame<'<id>'>`:

- `Big({ v, state, now })` — no controls; shown in `.round-stage` on the main screen and the host
  page. Scale up under `.screen` in CSS for the TV. Clock: `secsLeft(state.endsAt, now)`.
- `Pad({ v, state, mine, move, now })` — call `move(data)` per action.

## Building a trial game

**Server**: `export const <name> = trial<'<id>', Run, RunView>('<id>', { ... })` with a `TrialDef`
(`src/server/games/trial.ts`). `trial()` handles starting runs, attempts, the window, the team
leaderboard and the result; you describe one run:

- `start(p, now, rng)` builds a run (random layouts come from `rng`, so a run can't be precomputed).
- `input(run, move, now)` — check `move`'s shape. If a move refers to a step (the target index, the
  question number), include it, so double taps and late taps can't count twice (see Target Rush's `hit`).
- `over(run, now)` — the run finished by itself. Runs also stop at `runMs` and when the window closes.
- `score(run, endedAt)` — a number, or null if the run doesn't count (an unfinished time trial).
  Times are in ms; `GAMES` sets `better` and `format: 'time' | 'points'` for display.
- `view(run)` — what the runner's phone needs; `bot(run, now, rng)` — as for versus.

**Client**: `export const <Name> = trialClient<'<id>', RunView>('<id>', RunPad)`. The leaderboard,
Start/Again, best time and tries left are drawn for you; `RunPad({ view, move, now })` draws one run.

## Both kinds

- Use `now` from the arguments, never `Date.now()`, and `setup.rng` / `rng`, never `Math.random()`,
  so the checker can run games on a fake clock and repeat failures.
- Measure speed on the server; never trust times a phone reports. Rate-limit mashing (Tap Race's
  `MIN_TAP_GAP_MS`).
- Phone views must fit 390×664 with no scrolling: root element class `pad` (a flex column filling the
  space under the team bar), main control `flex: 1`. Use `onPointerDown` for anything fast (click waits
  for touch-up), `navigator.vibrate?.(8)` for feel, and show the player's own effect at once.
- Styles go at the end of `src/client/style.css` under `/* ── <Name> ── */`, using the theme variables
  (`--card`, `--accent`, `--muted`) and `var(--c)` for the team colour.
- UI copy stays short: a word or two per label, no explanatory paragraphs, nothing said twice. The
  countdown and results are drawn for you; don't repeat them.

## Checking it

Run all of these; each catches something the others don't.

```sh
npm run check                                                            # types
node --disable-warning=ExperimentalWarning scripts/check-games.ts <id>   # plays it with bots: ends, ranks every team once, survives junk input
node --disable-warning=ExperimentalWarning scripts/check-board.ts        # the board still runs whole matches
npm run build && DEV=1 PORT=4398 node --disable-warning=ExperimentalWarning src/server/index.ts &   # a scratch server; stop it after
node --disable-warning=ExperimentalWarning scripts/dev.mjs ws://localhost:4398/ws   # bots move in every game
node scripts/round.mjs ws://localhost:4398/ws && node scripts/lobby.mjs ws://localhost:4398/ws   # rounds score over WebSockets
```

Then play it: open `/dev` — a match for you against two bot teams, the host page beside a 390×664
phone frame, all running inside the page (so it also works on the Vercel deploy) — and pick the game
from the host's list (dev only, shown while captains plan a move). Serve `dist` for it with
`npx vite preview --port 4399` and stop that afterwards; this repo deploys straight to prod rather than
keeping a local server. Game code must therefore stay browser-safe: no `node:` imports under
`src/server/games/`, `room.ts` or `hub.ts`. Screenshot it the same way (give parallel
runs different `SHOT_PORT`s):

```sh
SHOT_JS="[...document.querySelectorAll('.game-btn')].find(b => b.textContent.includes('<Name>')).click(); new Promise(r => setTimeout(r, 5000))" \
  SHOT_EVAL="[document.querySelector('.dev-phone').scrollHeight, document.querySelector('.dev-phone').clientHeight]" \
  node scripts/shot.mjs http://localhost:4399/dev dev.png 1280 800 ".dev-phone .page.play"
```

`SHOT_EVAL` must print two equal numbers (the phone doesn't scroll). For a trial, extend `SHOT_JS` to
click `.dev-phone .start-btn` and look at the run too. For the TV, seed a room over WebSockets (the
setup at the top of `scripts/round.mjs`) and shoot `/screen?room=CODE` at 1600×900; check it reads
from across a room and that 20-character team names fit.

Commit when done, authored as the repo's configured user, with a sentence-case subject saying what
the game is.
