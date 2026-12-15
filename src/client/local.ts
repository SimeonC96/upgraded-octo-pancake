import { Hub, type Client } from '../server/hub.ts';
import { QuestionBank } from '../server/questions.ts';
import { cleanQuestions } from '../shared/trivia.ts';
import type { ClientMsg, ServerMsg } from '../shared/protocol.ts';

/**
 * /dev runs the whole game inside the page, so it works with no server (e.g. on Vercel's static
 * hosting). One hub plays the server, and every page component that would open a WebSocket gets an
 * in-memory connection to it instead. Loaded only on /dev.
 */
const photos = new Map<string, string>();
/** With no server, the shared question list lives in this browser. */
const QUESTIONS_KEY = 'party:questions';
const saved = (() => {
  try {
    const list = cleanQuestions(JSON.parse(localStorage.getItem(QUESTIONS_KEY) ?? 'null'));
    return typeof list === 'string' ? null : list;
  } catch {
    return null;
  }
})();
const bank = new QuestionBank(saved, (list) => localStorage.setItem(QUESTIONS_KEY, JSON.stringify(list)));
const hub = new Hub(location.origin, true, (code, kind, id, ver, jpeg) => {
  const key = `${code}/${kind}/${id}/${ver}`;
  let url = photos.get(key);
  if (!url) {
    url = URL.createObjectURL(new Blob([jpeg.slice()], { type: 'image/jpeg' }));
    photos.set(key, url);
  }
  return url;
}, bank);
setInterval(() => hub.tick(Date.now()), 100);

export interface LocalLink {
  send(m: ClientMsg): void;
  close(): void;
}

/** A connection that behaves like the WebSocket: messages are copied and arrive a moment later. */
export function connect(onMsg: (m: ServerMsg) => void): LocalLink {
  let open = true;
  const c: Client = {
    room: null,
    role: 'screen',
    playerId: null,
    send: (m: ServerMsg) => {
      const copy = JSON.stringify(m);
      queueMicrotask(() => open && onMsg(JSON.parse(copy)));
    },
  };
  return {
    send: (m) => {
      const copy = JSON.parse(JSON.stringify(m)) as ClientMsg;
      queueMicrotask(() => open && hub.handle(c, copy));
    },
    close: () => {
      open = false;
      hub.disconnect(c);
    },
  };
}

/** Stores a photo straight into the room, as the server's upload route would. */
export function savePhoto(code: string, token: string, kind: 'team' | 'player', jpeg: Uint8Array): string | null {
  const room = hub.roomFor(code);
  return room ? room.setPhoto(token, kind, jpeg) : 'Room not found';
}
