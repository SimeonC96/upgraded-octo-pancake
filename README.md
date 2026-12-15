# upgraded-octo-pancake
A party game to be played and controlled via mobile and viewed on a host screen

## Running

```sh
npm install
./restart.sh        # builds the client and serves on :4323
```

Open `/host` on the host computer. Players scan the room QR to create a team (they become captain); the captain's phone then shows the team QR for everyone else to join. `/screen?room=CODE` is the big shared screen, showing every QR.

QR codes point at the LAN address. Set `PUBLIC_URL=http://<address>:4323 ./restart.sh` to use another one.

## The board

The match is played on a Tube map of Zones 1–2. Each team starts at its own home station. Every round, all captains roll at once, then pick a route stop by stop. Trains can't reverse between stations, but teams may change line at any junction. If a captain runs out of time, the route is finished at random. The main screen then replays every move, and whatever is at each team's last stop happens:

- 🏠 Home and 🛒 Shop: buy items with points. 🎲 Double Dice rolls two dice, ⚡ Express adds 3 stops, and ☂️ Umbrella blocks the next trouble. Dice items are used on the next roll.
- ⚠️ Trouble: a random event. 🚦 Miss a move, 🎫 lose 2 points, 🧳 lose an item, or ↩️ go back home.
- ⭐ Bonus: +2 points.
- 🎮 Game: a trial mini game is played this round.

Each round then plays a versus mini game. Most points after the set number of rounds wins (default 8, set in the lobby). The host can skip the current phase.

## Mini games

The board starts the mini games. The main screen and host page show each game, and phones get the controls. Each game awards the host's points for 1st, 2nd and 3rd (default 3/2/1).

Games come in two kinds:

- **Versus**: every team plays live at once. Example: Tap Race.
- **Trial**: each player does their own timed or scored run while the round is open, and teams rank by their players' bests. Example: Target Rush.

Trivia games (Quiz, The Hoglets Express) ask questions from one question list that every room shares. Hosts plan it with the ❓ button on the host page, or at `/plan`. The server saves it to `data/questions.json` (set `QUESTIONS_FILE` to move it). In `/dev` it is kept in the browser instead. It starts with a few Tube questions. A trivia game is skipped while the list is too short for a round.

To add a game, follow `.claude/skills/mini-game/SKILL.md`.

## Dev mode

Open `/dev` for a match against two bot teams, with the host page and your phone side by side. Bot captains move on the board too. While captains plan a move, you can also start any game from the host's list. The whole match runs inside the page, so `/dev` also works on static hosting such as Vercel. Reloading starts a fresh match.

Real games need the Node server. `vercel.json` only routes the app's pages; it can't host rooms for several phones. `DEV=1` on the server lets test scripts make bot rooms (`scripts/dev.mjs`).

## Checks

- `node --disable-warning=ExperimentalWarning scripts/check-games.ts` plays every game with bots.
- `node --disable-warning=ExperimentalWarning scripts/check-board.ts` plays whole board matches. It checks that routes follow the track, scores stay at 0 or above, and matches end. `scripts/check-map.ts` checks the map itself.
- `node scripts/questions.mjs` checks the shared question list and Quiz against a running `DEV=1` server.
- `node scripts/round.mjs` checks scored rounds and a board move, and `node scripts/lobby.mjs` checks the team flow, both against a running `DEV=1` server. `node --disable-warning=ExperimentalWarning scripts/dev.mjs` checks dev mode.

## Issue bot

Claude works on an issue when SimeonC96 mentions @claude in it or in a comment. It commits as your git identity, pushes to `main` and replies on the issue. It runs as a Docker container on your own machine: see [issue-bot/README.md](issue-bot/README.md).
