// Checks dev mode on a DEV=1 server: /dev starts a match against bot teams, and in every listed mini game
// the bots get moving on their own. A host-made room stays a real game.
//   node scripts/dev.mjs [ws://localhost:4323/ws]
import WebSocket from 'ws';
import assert from 'node:assert/strict';

const URL = process.argv[2] ?? 'ws://localhost:4323/ws';
/** How long the bots get to change something on screen once controls open. */
const MOVE_WITHIN_MS = 5000;

function client() {
  const ws = new WebSocket(URL);
  let last = null;
  const waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(String(d));
    if (m.t === 'state') last = m.view;
    for (const w of [...waiters]) if (w.pred(m)) waiters.splice(waiters.indexOf(w), 1), w.resolve(m);
  });
  const next = (pred, ms = 5000) =>
    new Promise((resolve, reject) => {
      waiters.push({ pred, resolve });
      setTimeout(() => reject(new Error('timed out')), ms);
    });
  return {
    open: new Promise((r) => ws.on('open', r)),
    next,
    send: (m) => ws.send(JSON.stringify(m)),
    state: (pred, ms) => (last && pred(last) ? Promise.resolve(last) : next((m) => m.t === 'state' && pred(m.view), ms).then((m) => m.view)),
    close: () => ws.close(),
  };
}

// A host-made room is never a dev room.
const real = client();
await real.open;
real.send({ t: 'create' });
assert.equal((await real.state(() => true)).dev, false, 'host rooms have no bots');
real.close();

const starter = client();
await starter.open;
starter.send({ t: 'devStart' });
const started = await starter.next((m) => m.t === 'devStarted' || m.t === 'error');
assert.equal(started.t, 'devStarted', started.msg ?? 'devStart refused: is the server running with DEV=1?');
starter.close();

const host = client();
await host.open;
host.send({ t: 'host', code: started.code, hostToken: started.hostToken });
let v = await host.state((v) => v.phase === 'playing');
assert.equal(v.dev, true);
assert.equal(v.teams.length, 3, 'tester team plus two bot teams');

const games = (await import('../src/shared/games/index.ts')).GAME_IDS;
for (const game of games) {
  host.send({ t: 'play', game });
  v = await host.state((v) => v.round?.game === game && !v.round.result);
  const before = JSON.stringify(v.round.state);
  const wait = v.round.startsAt - Date.now() + MOVE_WITHIN_MS;
  await host.state((v) => v.round && (v.round.result || JSON.stringify(v.round.state) !== before), wait);
  host.send({ t: 'stop' });
  await host.state((v) => v.round === null);
  console.log(`✓ ${game}: bots playing`);
}
host.close();
console.log('dev ok');
