import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { Hub, type Client as HubClient } from './hub.ts';
import { QuestionBank } from './questions.ts';
import { cleanQuestions } from '../shared/trivia.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { ClientMsg, ServerMsg } from '../shared/protocol.ts';

const PORT = Number(process.env.PORT ?? 4323);
/** DEV=1 allows /dev rooms, where bot teams play every round with the tester. */
const DEV = process.env.DEV === '1';
const HOST = process.env.HOST ?? '0.0.0.0';
const DIST = path.resolve(import.meta.dirname, '../../dist');
const PUBLIC_URL = process.env.PUBLIC_URL ?? `http://${lanAddress()}:${PORT}`;
/** Changes with every client build (index.html names the hashed bundles), so open pages know to reload. */
const BUILD = (() => {
  try {
    return createHash('sha1').update(readFileSync(path.join(DIST, 'index.html'))).digest('hex').slice(0, 12);
  } catch {
    return 'dev';
  }
})();

/** Picks the address phones on the same network can reach, skipping Docker bridges. */
function lanAddress(): string {
  const addrs = Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a!.address);
  return (
    addrs.find((a) => a.startsWith('192.168.')) ??
    addrs.find((a) => a.startsWith('10.')) ??
    addrs[0] ??
    'localhost'
  );
}

// ── static files ───────────────────────────────────────────────

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

async function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
  const { pathname } = new URL(req.url ?? '/', 'http://x');
  let file = path.join(DIST, path.normalize(decodeURIComponent(pathname)));
  if (!file.startsWith(DIST)) return void res.writeHead(404).end();
  const ext = path.extname(file);
  try {
    if (!(await stat(file)).isFile()) throw new Error('not a file');
  } catch {
    if (ext) return void res.writeHead(404).end();
    file = path.join(DIST, 'index.html'); // client-side routes: /host, /play, /screen
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(503, { 'content-type': 'text/plain' }).end('Client not built. Run npm run build.');
  }
}

// ── rooms ──────────────────────────────────────────────────────

/** The question list everybody shares, kept across restarts. */
const QUESTIONS_FILE = process.env.QUESTIONS_FILE ?? path.resolve(import.meta.dirname, '../../data/questions.json');

function loadQuestions() {
  try {
    const list = cleanQuestions(JSON.parse(readFileSync(QUESTIONS_FILE, 'utf8')));
    if (typeof list !== 'string') return list;
    console.error(`${QUESTIONS_FILE}: ${list}; using the starter questions`);
  } catch {
    // No file yet: the starter questions until someone plans their own.
  }
  return null;
}

const bank = new QuestionBank(loadQuestions(), (list) => {
  try {
    mkdirSync(path.dirname(QUESTIONS_FILE), { recursive: true });
    writeFileSync(QUESTIONS_FILE, JSON.stringify(list, null, 2));
  } catch (e) {
    console.error(`couldn't save ${QUESTIONS_FILE}`, e);
  }
});

const hub = new Hub(PUBLIC_URL, DEV, undefined, bank);
const roomFor = (code: unknown) => hub.roomFor(code);

setInterval(() => hub.tick(Date.now()), 100);
setInterval(() => hub.sweep(Date.now()), 60_000);

interface Client extends HubClient {
  ws: WebSocket;
}

const PHOTO_LIMIT = 256 * 1024;

async function readBody(req: http.IncomingMessage, limit: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function uploadPhoto(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
  const text = (status: number, body: string) => res.writeHead(status, { 'content-type': 'text/plain' }).end(body);
  const room = roomFor(url.searchParams.get('room'));
  if (!room) return text(404, 'Room not found');
  const body = await readBody(req, PHOTO_LIMIT);
  if (!body) return text(413, 'Photo too large');
  const kind = url.searchParams.get('kind') === 'team' ? 'team' : 'player';
  const err = room.setPhoto(String(req.headers['x-player-token'] ?? ''), kind, body);
  return err ? text(403, err) : text(204, '');
}

function servePhoto(res: http.ServerResponse, code: string, kind: 'team' | 'player', id: string) {
  const jpeg = roomFor(code)?.photo(kind, id);
  if (!jpeg) return void res.writeHead(404).end();
  // URLs carry ?v=<version>, so a new photo gets a new URL.
  res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400, immutable' }).end(jpeg);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'POST' && url.pathname === '/api/photo') return void uploadPhoto(req, res, url);
  const photo = url.pathname.match(/^\/photo\/([A-Z]{4})\/(team|player)\/([\w-]+)$/);
  if (photo) return servePhoto(res, photo[1], photo[2] as 'team' | 'player', photo[3]);
  void serveStatic(req, res);
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 }) // room for the whole question list;

wss.on('connection', (ws) => {
  const c: Client = {
    ws,
    room: null,
    role: 'screen',
    playerId: null,
    send: (msg: ServerMsg) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
  };
  c.send({ t: 'build', id: BUILD });
  ws.on('close', () => hub.disconnect(c));
  ws.on('message', (data) => {
    let m: ClientMsg;
    try {
      m = JSON.parse(String(data));
    } catch {
      return;
    }
    if (m && typeof m === 'object' && typeof m.t === 'string') hub.handle(c, m);
  });
});

// Drop sockets that stop answering pings (phones that slept mid-connection).
const alive = new WeakMap<WebSocket, boolean>();
wss.on('connection', (ws) => {
  alive.set(ws, true);
  ws.on('pong', () => alive.set(ws, true));
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.get(ws)) {
      ws.terminate();
      continue;
    }
    alive.set(ws, false);
    ws.ping();
  }
}, 20_000);

server.listen(PORT, HOST, () => console.log(`party${DEV ? ' (DEV)' : ''} on http://${HOST}:${PORT} · players join at ${PUBLIC_URL}`));
