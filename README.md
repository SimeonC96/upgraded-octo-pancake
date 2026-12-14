# upgraded-octo-pancake
A party game to be played and controlled via mobile and viewed on a host screen

## Running

```sh
npm install
./restart.sh        # builds the client and serves on :4323
```

Open `/host` on the host computer. Players scan the room QR to create a team (they become captain); the captain's phone then shows the team QR for everyone else to join. `/screen?room=CODE` is the big shared screen, showing every QR.

QR codes point at the LAN address. Set `PUBLIC_URL=http://<address>:4323 ./restart.sh` to use another one.

`node scripts/lobby.mjs` checks the team flow against the running server.
