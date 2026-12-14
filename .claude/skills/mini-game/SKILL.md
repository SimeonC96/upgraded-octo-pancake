---
name: mini-game
description: Build or change a mini game in the upgraded-octo-pancake party game, where teams play rounds on their phones while a shared screen shows the action, and each round awards the host-set points for 1st, 2nd and 3rd. Use this whenever the user wants a new game, round, minigame or party-game idea added to this project, wants to change how an existing game (e.g. Tap Race) plays, looks or ranks teams, or asks for controls, a big-screen view or scoring for a game here, even if they don't say "mini game".
---

# Mini games for upgraded-octo-pancake

A match is a run of rounds. The host picks a game; for each round the room:

1. builds the game with the teams that have players, opens controls after a 3s countdown,
2. ticks it every 100ms and routes each phone's `{t:'input', data}` to it,
3. when the game returns a result (teams best first, ties grouped), turns places into points using
   the host's 1st/2nd/3rd setting (`src/shared/scoring.ts`), adds them to team scores, shows results.

Everything round-level — countdown, results, scoreboard, points, stop/next — already exists in
`src/server/room.ts` and `src/client/round.tsx`. A game only supplies its own rules and two views, so
don't touch those files to add a game. **Tap Race is the worked example**; read its four files first
and copy their shape:

| Part | Tap Race file | What it holds |
|---|---|---|
| Shared types | `src/shared/games/taprace.ts` | constants, `State` (all screens), `Mine` (one phone), the input shape |
| Server rules | `src/server/games/taprace.ts` | a factory returning a `MiniGame` (`src/server/games/types.ts`) |
| Views | `src/client/games/TapRace.tsx` | `Big` (main screen + host) and `Pad` (phone) |
| Registry | `src/shared/games/index.ts`, `src/server/games/index.ts`, `src/client/games/index.ts` | one line each |

## Designing the game

Pin these down before writing code; if the request leaves one open, pick something sensible and say so.

- **The one action.** A phone shows one or two big controls: tap, hold, pick one of 2–4 options,
  tilt, draw. People play this standing up, holding a drink, while watching the TV. Anything that
  needs instructions longer than the one-line `blurb` is too complicated.
- **How teams are ranked.** Points are per team, so the result must rank teams, not players.
  Teams can be different sizes, so make the ranking fair to them: scale targets by players online at the
  start (as Tap Race does), or rank by a team's average or best player, never by a raw sum.
  Ties are fine — put tied teams in one group and they share the place and its points.
- **When it ends.** Every round must end on its own: a time limit (20–90s suits a party) plus an
  early finish when the outcome is settled. A round that can hang blocks the whole party.
- **What the big screen shows.** The room watches the TV, so it should tell the story at a glance:
  team colours and photos (`TeamMark`), who's ahead, the clock. Phones show only what that player needs.

## Building it

1. **Shared types** (`src/shared/games/<id>.ts`): constants with comments, `<Name>State`,
   `<Name>Mine`, the input shape. Keep `State` small and JSON-safe; it goes to every screen ~10×/s
   while things change.
2. **Register** the id: add `<id>: { state; mine }` to `GameViews` and an entry to `GAMES`
   (`name`, `icon` emoji, `blurb` — one short line, shown on the host picker and the phone countdown).
3. **Server** (`src/server/games/<id>.ts`): `export function <name>(setup: GameSetup): MiniGame<'<id>'>`.
   Add it to `FACTORIES`. The contract, and why:
   - `input(p, data, now)` — `data` is whatever a phone sent, so check its shape before using it, and
     ignore (return null) anything malformed, late or from a team not in `setup.teams`. Return an error
     string only for something the player should see as a toast.
   - Use `now` from the arguments, never `Date.now()`, and `setup.rng`, never `Math.random()`, so the
     checker can run games on a fake clock and repeat failures.
   - `tick(now)` runs timers; return true only when something on screen changed.
   - `result()` is null while running, then every team in `setup.teams` exactly once. The room
     patches a bad result rather than crash, but the checker fails it.
   - `bot(p, now)` returns a move a plausible player might make now (or null). The checker plays the
     game with it, so it has to be able to finish the round — but not perfectly; a little randomness
     makes the check exercise ties and stragglers.
   - Don't trust timing from phones; anything speed-based is measured on the server (see
     `MIN_TAP_GAP_MS` for rate-limiting mashing).
4. **Views** (`src/client/games/<Name>.tsx`), exported as `ClientGame<'<id>'>` and added to `CLIENT_GAMES`:
   - `Big({ v, state, now })` — no controls. It renders inside `.round-stage` on both the main screen
     and the host page, so scale up under `.screen` in CSS for the TV. Show the clock with
     `secsLeft(state.endsAt, now)`.
   - `Pad({ v, state, mine, move, now })` — call `move(data)` for each action. Use `onPointerDown`
     for anything fast (click waits for touch-up), `navigator.vibrate?.(8)` for feel, and show the
     player's own effect immediately. It must fit 390×664 with no scrolling: give the root element
     class `pad` (a flex column that fills the space under the team bar) and the main control `flex: 1`.
   - The countdown and results are drawn for you; don't repeat them.
5. **Styles** go at the end of `src/client/style.css` under a `/* ── <Name> ── */` heading, using the
   theme variables (`--card`, `--accent`, `--muted`) and `var(--c)` for a team's colour.

UI copy stays short: labels of a word or two, no explanatory paragraphs, nothing said twice.

## Checking it

Run all of these; each catches something the others don't.

```sh
npm run check                                              # types
node --disable-warning=ExperimentalWarning scripts/check-games.ts <id>   # rules: plays the game with bots
./restart.sh                                               # rebuild + restart :4323 (leave it running)
node scripts/round.mjs && node scripts/lobby.mjs           # a real round over WebSockets still scores
node --disable-warning=ExperimentalWarning scripts/dev.mjs  # needs DEV=1: bots move in every game
```

`check-games.ts` plays 1 team, 2×2 and uneven teams on a fake clock, throws junk input at it, and
fails on a round that never ends or a result that misses or repeats a team.

Then play it yourself: restart with `DEV=1 ./restart.sh` and open `/dev`. That starts a match for you
against two bot teams (played through your `bot()`), with the host page and a 390×664 phone frame side
by side; pick the game from the host's list. For screenshots, seed a room and a round over WebSockets (copy the setup at the top of
`scripts/round.mjs`, then send `{t:'play', game:'<id>'}`), and screenshot while it runs:

```sh
node scripts/shot.mjs "http://localhost:4323/screen?room=CODE" big.png 1600 900 ".round-stage"
SHOT_STORAGE='{"party:player:CODE":"<token>"}' SHOT_EVAL="[document.documentElement.scrollHeight, innerHeight]" \
  node scripts/shot.mjs "http://localhost:4323/play?room=CODE" pad.png 390 664 ".pad"
```

The phone's `SHOT_EVAL` must print two equal numbers (no scrolling). Give parallel screenshots
different `SHOT_PORT`s. Check the main screen reads from across a room, and that team names up to 20
characters fit.

Commit when done, authored as the repo's configured user, with a sentence-case subject saying what
the game is.
