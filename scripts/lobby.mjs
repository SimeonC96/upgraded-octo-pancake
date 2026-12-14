// Checks the team flow over WebSockets against a running server: node scripts/lobby.mjs [ws://localhost:4323/ws]
import WebSocket from 'ws';
import assert from 'node:assert/strict';

const URL = process.argv[2] ?? 'ws://localhost:4323/ws';

function client() {
  const ws = new WebSocket(URL);
  const inbox = [];
  const waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(String(d));
    const i = waiters.findIndex((w) => w.pred(m));
    if (i >= 0) waiters.splice(i, 1)[0].resolve(m);
    else inbox.push(m);
  });
  const next = (pred, ms = 2000) => {
    const i = inbox.findIndex(pred);
    if (i >= 0) return Promise.resolve(inbox.splice(i, 1)[0]);
    return new Promise((resolve, reject) => {
      waiters.push({ pred, resolve });
      setTimeout(() => reject(new Error('timed out')), ms);
    });
  };
  const open = new Promise((r) => ws.on('open', r));
  return {
    open,
    next,
    send: (m) => ws.send(JSON.stringify(m)),
    /** Next state that satisfies `pred`. */
    state: (pred = () => true) => next((m) => m.t === 'state' && pred(m.view)).then((m) => m.view),
    error: () => next((m) => m.t === 'error'),
    close: () => ws.close(),
  };
}

const host = client();
await host.open;
host.send({ t: 'create' });
const { code } = await host.next((m) => m.t === 'created');

// Room QR → new team, founder is captain.
const ann = client();
await ann.open;
ann.send({ t: 'newTeam', code, name: 'Ann', teamName: 'Pancakes' });
await ann.next((m) => m.t === 'joined');
let v = await ann.state((v) => v.role === 'player');
const team = v.teams[0];
assert.equal(team.captainId, v.me, 'founder captains');

// Duplicate name refused.
const eve = client();
await eve.open;
eve.send({ t: 'newTeam', code, name: 'Eve', teamName: 'pancakes' });
assert.equal((await eve.error()).msg, 'Team name taken');

// Team QR → joins that team, not captain.
const bob = client();
await bob.open;
bob.send({ t: 'join', code, name: 'Bob', teamId: team.id });
await bob.next((m) => m.t === 'joined');
v = await bob.state((v) => v.role === 'player' && v.players.length === 2);
assert.equal(v.players.find((p) => p.id === v.me).teamId, team.id);
assert.notEqual(v.teams[0].captainId, v.me);
const bobId = v.me;

// Only the captain kicks.
bob.send({ t: 'kick', playerId: v.teams[0].captainId });
assert.equal((await bob.error()).msg, 'Only the captain can remove players');

// Start needs everyone ready.
host.send({ t: 'start' });
assert.equal((await host.error()).msg, 'Not all teams are ready');
ann.send({ t: 'readyUp' });
bob.send({ t: 'readyUp' });
await host.state((v) => v.players.every((p) => p.ready));
host.send({ t: 'start' });
await host.state((v) => v.phase === 'playing');

// Mid-game: no new teams, no leaving, but the team QR still lets people in.
eve.send({ t: 'newTeam', code, name: 'Eve', teamName: 'Waffles' });
assert.equal((await eve.error()).msg, 'Game already started');
bob.send({ t: 'leaveTeam' });
assert.equal((await bob.error()).msg, 'Game already started');
eve.send({ t: 'join', code, name: 'Eve', teamId: team.id });
await eve.next((m) => m.t === 'joined');

// Back to the lobby: nobody ready; captain can kick, and the kicked phone drops to the join screen.
host.send({ t: 'end' });
await host.state((v) => v.phase === 'lobby' && v.players.every((p) => !p.ready));
ann.send({ t: 'kick', playerId: bobId });
await bob.state((v) => v.role === 'screen');

// Disband removes the team and everyone on it.
ann.send({ t: 'disband' });
v = await host.state((v) => v.teams.length === 0);
assert.equal(v.players.length, 0);
assert.ok(v.events.length > 5, 'host log records events');

for (const c of [host, ann, bob, eve]) c.close();
console.log('lobby ok');
