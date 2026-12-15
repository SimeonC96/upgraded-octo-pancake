#!/usr/bin/env node
// Background service: GitHub tells it when an issue mentions @claude, and it runs
// issue-bot.sh --issue N for that issue, one run at a time.
//
// Events reach this machine through `gh webhook forward` (the cli/gh-webhook extension), which
// the service runs and restarts itself: nothing has to be reachable from the internet. Each event
// is checked against a secret made fresh at every start, and only mentions by ALLOWED_USERS
// count. The bot re-reads the issue from GitHub and checks the author again (including their
// write access), so an event only says where to look. At start, and every CATCHUP_INTERVAL seconds, the service also runs one poll of
// all open issues to catch any mentions it missed while it was down.
//
// It runs in the Docker container described in README.md here.
//
// Settings (environment): REPO=owner/name (default: the repo this is checked out in),
// WEBHOOK_PORT=4324, CATCHUP_INTERVAL=3600 (0 turns it off), WEBHOOK_SECRET (default: random
// at each start; set it only for testing), and the issue-bot.sh settings, which are passed on.
import { spawn, execFileSync } from 'node:child_process';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const bot = join(root, 'issue-bot.sh');
const port = Number(process.env.WEBHOOK_PORT || 4324);
const catchupSeconds = Number(process.env.CATCHUP_INTERVAL ?? 3600);
const secret = process.env.WEBHOOK_SECRET || randomBytes(32).toString('hex');
const mention = /(^|[^A-Za-z0-9_])@claude\b/i;
const marker = '<!-- claude-issue-bot -->';
const allowed = new Set((process.env.ALLOWED_USERS ?? '').split(',').map((u) => u.trim().toLowerCase()).filter(Boolean));
if (allowed.size === 0) {
  console.error('set ALLOWED_USERS to the GitHub logins whose @claude mentions the bot acts on');
  process.exit(1);
}
const isAllowed = (user) => allowed.has(String(user?.login ?? '').toLowerCase());
const repo = process.env.REPO || execFileSync('gh',
  ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], { cwd: root, encoding: 'utf8' }).trim();

const log = (...args) => console.log(new Date().toISOString(), ...args);

// Jobs run one at a time: an issue number, or 'all' for a poll of every open issue.
const queue = [];
let running = null;
let stopping = false;

function enqueue(job) {
  if (stopping || queue.includes(job)) return;
  queue.push(job);
  next();
}

function next() {
  if (running || stopping || queue.length === 0) return;
  const job = queue.shift();
  const args = job === 'all' ? ['--once'] : ['--issue', String(job)];
  log(job === 'all' ? 'checking every open issue' : `checking issue #${job}`);
  // Its own process group, so stopping the service can stop Claude too and let the bot report it.
  running = spawn(bot, args, { cwd: root, stdio: 'inherit', detached: true });
  running.on('exit', (code, signal) => {
    if (code !== 0) log(`issue bot ${args.join(' ')} ended with ${signal ?? `status ${code}`}`);
    running = null;
    next();
  });
}

function signatureOk(body, header) {
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const given = Buffer.from(String(header ?? ''));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function handle(event, payload) {
  log(`received ${event}${payload.action ? ` (${payload.action})` : ''}${payload.issue ? ` for #${payload.issue.number}` : ''}`);
  const issue = payload.issue;
  if (!issue || issue.pull_request) return;
  if (event === 'issues' && ['opened', 'edited', 'reopened'].includes(payload.action)) {
    if (isAllowed(payload.sender) && isAllowed(issue.user) && mention.test(`${issue.title}\n${issue.body ?? ''}`)) {
      enqueue(issue.number);
    }
  } else if (event === 'issue_comment' && ['created', 'edited'].includes(payload.action)) {
    const body = payload.comment?.body ?? '';
    if (isAllowed(payload.comment?.user) && !body.includes(marker) && mention.test(body)) enqueue(issue.number);
  }
}

const server = createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/webhook') {
    res.writeHead(404).end();
    return;
  }
  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > 26_000_000) req.destroy();
    else chunks.push(chunk);
  });
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    if (!signatureOk(body, req.headers['x-hub-signature-256'])) {
      log('ignored a request with a bad signature');
      res.writeHead(401).end();
      return;
    }
    res.writeHead(202).end();
    try {
      handle(req.headers['x-github-event'], JSON.parse(body));
    } catch (err) {
      log('couldn\'t read an event:', err.message);
    }
  });
});

// `gh webhook forward` adds a temporary webhook to the repo and relays its events here.
// It is restarted when it stops, waiting longer each time it fails quickly.
let forwarder = null;
let delay = 5_000;
function forward() {
  if (stopping) return;
  const started = Date.now();
  forwarder = spawn(
    'gh',
    ['webhook', 'forward', `--repo=${repo}`, '--events=issues,issue_comment',
      `--url=http://127.0.0.1:${port}/webhook`, `--secret=${secret}`],
    { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] },
  );
  forwarder.on('exit', (code, signal) => {
    forwarder = null;
    if (stopping) return;
    delay = Date.now() - started > 60_000 ? 5_000 : Math.min(delay * 2, 300_000);
    log(`gh webhook forward ended with ${signal ?? `status ${code}`}; restarting in ${delay / 1000}s`);
    // Mentions made while it was down are found by a poll once it's back.
    setTimeout(() => { forward(); enqueue('all'); }, delay);
  });
}

function stop(signal) {
  if (stopping) return;
  stopping = true;
  log(`stopping (${signal})`);
  server.close();
  // SIGINT lets gh delete its temporary webhook from the repo.
  forwarder?.kill('SIGINT');
  if (running) {
    try { process.kill(-running.pid, 'SIGTERM'); } catch {}
  }
  const done = () => { if (!forwarder && !running) process.exit(0); };
  forwarder?.on('exit', done);
  running?.on('exit', done);
  done();
  setTimeout(() => process.exit(0), 25_000).unref();
}
process.on('SIGTERM', () => stop('SIGTERM'));
process.on('SIGINT', () => stop('SIGINT'));

server.listen(port, '127.0.0.1', () => {
  log(`listening on 127.0.0.1:${port} for ${repo} issues mentioning @claude`);
  forward();
  enqueue('all');
  if (catchupSeconds > 0) setInterval(() => enqueue('all'), catchupSeconds * 1000).unref();
});
