# upgraded-octo-pancake
A party game to be played and controlled via mobile and viewed on a host screen

## Running

```sh
npm install
./restart.sh        # builds the client and serves on :4323
```

Open `/host` on the host computer. Players scan the room QR to create a team (they become captain); the captain's phone then shows the team QR for everyone else to join. `/screen?room=CODE` is the big shared screen, showing every QR.

QR codes point at the LAN address. Set `PUBLIC_URL=http://<address>:4323 ./restart.sh` to use another one.

## Mini games

Once the match starts, the host picks a mini game for each round. The main screen and host page show it, and phones get the controls. Each round awards the host's points for 1st, 2nd and 3rd (default 3/2/1).

Games come in two kinds:

- **Versus**: every team plays live at once. Example: Tap Race.
- **Trial**: each player does their own timed or scored run while the round is open, and teams rank by their players' bests. Example: Target Rush.

To add a game, follow `.claude/skills/mini-game/SKILL.md`.

## Dev mode

Open `/dev` for a match against two bot teams, with the host page and your phone side by side. You can play any game in the host's list. The whole match runs inside the page, so `/dev` also works on static hosting such as Vercel. Reloading starts a fresh match.

Real games need the Node server. `vercel.json` only routes the app's pages; it can't host rooms for several phones. `DEV=1` on the server lets test scripts make bot rooms (`scripts/dev.mjs`).

## Checks

- `node --disable-warning=ExperimentalWarning scripts/check-games.ts` plays every game with bots.
- `node scripts/round.mjs` and `node scripts/lobby.mjs` check a scored round and the team flow against the running server; `node --disable-warning=ExperimentalWarning scripts/dev.mjs` checks dev mode (needs `DEV=1`).
