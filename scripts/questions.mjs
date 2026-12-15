// Checks the shared question list over WebSockets against a running DEV=1 server: planners see it and
// every change, bad lists are refused, every room's host sees the count, trivia games ask only listed
// questions (Quiz and The Hoglets Express) and are refused when the list is too short. Puts the list back afterwards.
//   node scripts/questions.mjs [ws://localhost:4323/ws]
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
    state: (pred, ms) => (last && pred(last) ? Promise.resolve(last) : next((m) => m.t === 'state' && pred(m.view), ms).then((m) => m.view)),
    close: () => ws.close(),
  };
}

const q = (id, text, correct = 0) => ({ id, text, answers: [`${text} right`, `${text} wrong`, `${text} also wrong`], correct });

const planner = client();
const other = client();
await Promise.all([planner.open, other.open]);
planner.send({ t: 'plan' });
const original = (await planner.next((m) => m.t === 'questions')).questions;
assert.ok(original.length > 0, 'starts with a list');

// Only planners may change it.
other.send({ t: 'setQuestions', questions: [] });
await wait(200);
other.send({ t: 'plan' });
assert.deepEqual((await other.next((m) => m.t === 'questions')).questions, original, 'a non-planner changed nothing');

// Bad lists are refused.
planner.send({ t: 'setQuestions', questions: [{ id: 'x', text: 'Q', answers: ['only one'], correct: 0 }] });
assert.match((await planner.next((m) => m.t === 'error')).msg, /answers each/);
planner.send({ t: 'setQuestions', questions: [q('a', 'A'), q('a', 'B')] });
assert.match((await planner.next((m) => m.t === 'error')).msg, /Duplicate/);

// A room's host sees the shared count, and it follows changes made anywhere.
const host = client();
await host.open;
host.send({ t: 'create', dev: true });
await host.next((m) => m.t === 'created');
assert.equal((await host.state(() => true)).questions, original.length);

const mine = [q('m1', 'First'), q('m2', 'Second', 1), q('m3', 'Third', 2)];
planner.send({ t: 'setQuestions', questions: mine });
assert.deepEqual((await other.next((m) => m.t === 'questions')).questions, mine, 'every planner gets the change');
await host.state((v) => v.questions === 3);

// A trivia game asks only listed questions.
const { code } = await host.state(() => true);
const cap = client();
await cap.open;
cap.send({ t: 'newTeam', code, name: 'Ann', teamName: 'Quizzers' });
await cap.next((m) => m.t === 'joined');
cap.send({ t: 'readyUp' });
await host.state((v) => v.players.every((p) => p.ready) && v.players.length === 1);
host.send({ t: 'start' });
await host.state((v) => v.phase === 'playing');
host.send({ t: 'play', game: 'quiz' });
let v = await host.state((v) => v.round?.game === 'quiz');
const asked = new Set();
await wait(v.round.startsAt - Date.now() + 100);
for (let i = 0; i < 3; i++) {
  v = await host.state((v) => v.round.state.n === i && v.round.state.phase === 'ask');
  asked.add(v.round.state.text);
  assert.equal(v.round.state.correct, null, 'answer hidden while asking');
  const pv = await cap.state((x) => x.round?.state.n === i);
  assert.equal(pv.round.state.correct, null);
  cap.send({ t: 'input', data: { q: i, answer: mine.find((x) => x.text === v.round.state.text).correct } });
  v = await host.state((v) => v.round.state.n === i && v.round.state.phase === 'reveal');
}
assert.deepEqual([...asked].sort(), ['First', 'Second', 'Third'], 'asks each listed question once');
v = await host.state((v) => v.round.result, 8000);
assert.ok(v.teams[0].score > 0, 'right answers scored');

// Too few questions: trivia games are refused.
planner.send({ t: 'setQuestions', questions: mine.slice(0, 2) });
await host.state((v) => v.questions === 2);
await host.state((v) => v.round === null, 9000);
host.send({ t: 'play', game: 'quiz' });
assert.equal((await host.next((m) => m.t === 'error')).msg, 'Add questions first');
host.send({ t: 'play', game: 'hogletsexpress' });
assert.equal((await host.next((m) => m.t === 'error')).msg, 'Add questions first', 'every trivia game needs the list');

// Every trivia game asks from the list: The Hoglets Express too.
planner.send({ t: 'setQuestions', questions: mine });
await host.state((v) => v.questions === 3);
host.send({ t: 'play', game: 'hogletsexpress' });
v = await host.state((v) => v.round?.game === 'hogletsexpress');
assert.ok(['First', 'Second', 'Third'].includes(v.round.state.text), `asked "${v.round.state.text}"`);
assert.equal(v.round.state.total, 3, 'as many questions as the list has');
host.send({ t: 'stop' });
await host.state((v) => v.round === null);

planner.send({ t: 'setQuestions', questions: original });
await other.next((m) => m.t === 'questions');
for (const c of [planner, other, host, cap]) c.close();
console.log('questions ok');
