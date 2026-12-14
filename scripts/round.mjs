// Plays a Tap Race round (versus) and a Target Rush round (trial) over WebSockets against a running DEV=1 server and checks
// the points it awards, then a board move:   node scripts/round.mjs [ws://localhost:4323/ws]
import WebSocket from 'ws';
import assert from 'node:assert/strict';

const URL = process.argv[2] ?? 'ws://localhost:4323/ws';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
    /** The latest state if it already passes, else the next one that does. */
    state: (pred, ms) => (last && pred(last) ? Promise.resolve(last) : next((m) => m.t === 'state' && pred(m.view), ms).then((m) => m.view)),
    error: () => next((m) => m.t === 'error'),
    close: () => ws.close(),
  };
}

const host = client();
await host.open;
host.send({ t: 'create', dev: true }); // only dev rooms pick games by hand
const { code } = await host.next((m) => m.t === 'created');

async function captain(name, teamName) {
  const c = client();
  await c.open;
  c.send({ t: 'newTeam', code, name, teamName });
  await c.next((m) => m.t === 'joined');
  c.send({ t: 'readyUp' });
  return c;
}
const fast = await captain('Ann', 'Fast');
const slow = await captain('Cat', 'Slow');
let v = await host.state((v) => v.players.length === 2 && v.players.every((p) => p.ready));
const team = (name) => v.teams.find((t) => t.name === name).id;

host.send({ t: 'settings', settings: { points: [5, 3, -1] } });
assert.match((await host.error()).msg, /Points must be/);
host.send({ t: 'settings', settings: { points: [5, 3, 1] } });
await host.state((v) => v.settings.points.join() === '5,3,1');

host.send({ t: 'start' });
await host.state((v) => v.phase === 'playing');
host.send({ t: 'play', game: 'nope' });
assert.equal((await host.error()).msg, 'Unknown game');

host.send({ t: 'play', game: 'taprace' });
v = await host.state((v) => v.round?.game === 'taprace');
const startsAt = v.round.startsAt;
// Taps during the countdown don't count.
fast.send({ t: 'input', data: { tap: true } });
await wait(startsAt - Date.now() + 100);
v = await host.state(() => true);
assert.ok(v.round.state.lanes.every((l) => l.taps === 0), 'countdown taps ignored');

const tap = async (c, n) => {
  for (let i = 0; i < n; i++) {
    c.send({ t: 'input', data: { tap: true } });
    await wait(55);
  }
};
const target = v.round.state.lanes[0].target;
await tap(fast, target);
await tap(slow, target);
v = await host.state((v) => v.round?.result, 5000);
assert.deepEqual(
  v.round.result.map((p) => [p.teamId, p.place, p.points]),
  [[team('Fast'), 1, 5], [team('Slow'), 2, 3]],
);
assert.equal(v.teams.find((t) => t.name === 'Fast').score, 5);
assert.equal(v.teams.find((t) => t.name === 'Slow').score, 3);
const pv = await fast.state((v) => v.round?.result);
assert.equal(pv.round.mine.taps, target, 'phone sees its own taps');

// A stopped round scores nothing.
host.send({ t: 'play', game: 'taprace' });
await host.state((v) => v.round && !v.round.result);
host.send({ t: 'stop' });
v = await host.state((v) => v.round === null);
assert.deepEqual(v.teams.map((t) => t.score).sort(), [3, 5]);

// A trial: both teams do their two Target Rush runs; quicker hits win, and the round ends once everyone is done.
host.send({ t: 'play', game: 'targetrush' });
v = await host.state((v) => v.round?.game === 'targetrush' && !v.round.result);
await wait(v.round.startsAt - Date.now() + 100);
const run = async (c, gap) => {
  c.send({ t: 'input', data: { start: true } });
  for (let i = 0; i < 10; i++) {
    await wait(gap);
    c.send({ t: 'input', data: { move: { hit: i } } });
  }
};
for (let k = 0; k < 2; k++) await Promise.all([run(fast, 20), run(slow, 60)]);
v = await host.state((v) => v.round?.result, 5000);
assert.deepEqual(
  v.round.result.map((p) => [p.teamId, p.place, p.points]),
  [[team('Fast'), 1, 5], [team('Slow'), 2, 3]],
);
assert.equal(v.teams.find((t) => t.name === 'Fast').score, 10);

// The board: only captains move; a route follows the track for exactly the roll; skip ends the move phase.
const { nextStops } = await import('../src/shared/board/map.ts');
v = await host.state((v) => v.board?.phase === 'move');
assert.equal(v.board.round, 1);
const mine = (v) => v.board.teams.find((t) => t.teamId === team('Fast'));
fast.send({ t: 'board', move: { roll: true } });
v = await host.state((v) => mine(v).dice);
const { stops, at: start } = mine(v);
assert.ok(stops >= 1 && stops <= 6);
for (let i = 0; i < stops; i++) {
  const t = mine(v);
  const tip = t.path.at(-1) ?? t.at;
  const prev = t.path.length >= 2 ? t.path.at(-2) : t.path.length ? t.at : null;
  fast.send({ t: 'board', move: { step: nextStops(tip, prev)[0].to } });
  v = await host.state((v) => mine(v).path.length === i + 1);
}
fast.send({ t: 'board', move: { step: 'nowhere' } });
fast.send({ t: 'board', move: { go: true } });
v = await host.state((v) => mine(v).ready);
assert.equal(mine(v).path.length, stops, 'route as long as the roll');
host.send({ t: 'skip' });
v = await host.state((v) => v.board.phase === 'travel');
assert.equal(mine(v).at, mine(v).path.at(-1), 'moved to the end of the route');
assert.equal(v.board.travel.from[team('Fast')], start);
assert.equal(v.board.teams.find((t) => t.teamId === team('Slow')).path.length, v.board.teams.find((t) => t.teamId === team('Slow')).stops, 'timed-out teams move anyway');

for (const c of [host, fast, slow]) c.close();
console.log('round ok');
