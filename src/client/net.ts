import { useEffect, useRef, useState } from 'preact/hooks';
import type { ClientMsg, ServerMsg, View } from '../shared/protocol.ts';

let offset = 0;
/** The client build this page loaded with, as the server first reported it. */
let build: string | null = null;
/** Server clock, estimated from the timestamp on each state message. */
export const serverNow = () => Date.now() + offset;

/** /dev runs the game inside the page (src/client/local.ts) instead of talking to a server. */
let LOCAL = false;
export const isLocal = () => LOCAL;
/** Call before anything connects. Also keeps saved logins in memory, so /dev never clobbers a real host's. */
export function enableLocal() {
  LOCAL = true;
}
const memory = new Map<string, string>();

export const store = {
  get(k: string): string | null {
    if (LOCAL) return memory.get(k) ?? null;
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    if (LOCAL) return void memory.set(k, v);
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k: string) {
    if (LOCAL) return void memory.delete(k);
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};

export type Status = 'connecting' | 'open' | 'closed';
export type Send = (m: ClientMsg) => void;

/** WebSocket that reconnects on drop or when a sleeping phone wakes, replaying hello() each time. */
class Socket {
  private ws: WebSocket | null = null;
  private timer = 0;
  private retry = 0;
  private dead = false;
  private hello: () => ClientMsg | null;
  private onMsg: (m: ServerMsg) => void;
  private onStatus: (s: Status) => void;

  constructor(hello: () => ClientMsg | null, onMsg: (m: ServerMsg) => void, onStatus: (s: Status) => void) {
    this.hello = hello;
    this.onMsg = onMsg;
    this.onStatus = onStatus;
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    this.open();
  }

  private wake = () => {
    if (LOCAL || document.visibilityState !== 'visible') return;
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    clearTimeout(this.timer);
    this.open();
  };

  private local: import('./local.ts').LocalLink | null = null;

  private open() {
    if (this.dead) return;
    this.onStatus('connecting');
    if (LOCAL) {
      void import('./local.ts').then(({ connect }) => {
        if (this.dead) return;
        this.local = connect((m) => {
          if (m.t === 'state') offset = m.now - Date.now();
          this.onMsg(m);
        });
        this.onStatus('open');
        const h = this.hello();
        if (h) this.send(h);
      });
      return;
    }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.onStatus('open');
      const h = this.hello();
      if (h) this.send(h);
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data) as ServerMsg;
      if (m.t === 'state') offset = m.now - Date.now();
      if (m.t === 'build') {
        // The server came back with a newer client: load it rather than run the old one against it.
        if (build && build !== m.id) location.reload();
        build = m.id;
        return;
      }
      this.onMsg(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.dead) return;
      this.onStatus('closed');
      this.timer = window.setTimeout(() => this.open(), Math.min(5000, 400 * 2 ** this.retry++));
    };
  }

  send(m: ClientMsg) {
    if (this.local) this.local.send(m);
    else if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  close() {
    this.dead = true;
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    window.removeEventListener('online', this.wake);
    this.ws?.close();
    this.local?.close();
  }
}

export function useRoom(hello: () => ClientMsg | null, onMsg?: (m: ServerMsg, send: Send) => void) {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState<Status>('connecting');
  const [toast, setToast] = useState<string | null>(null);
  const sock = useRef<Socket | null>(null);
  const helloRef = useRef(hello);
  const msgRef = useRef(onMsg);
  helloRef.current = hello;
  msgRef.current = onMsg;

  const toastTimer = useRef(0);
  const notify = (msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  };

  useEffect(() => {
    const s = new Socket(
      () => helloRef.current(),
      (m) => {
        if (m.t === 'state') setView(m.view);
        else if (m.t === 'error' && !m.code) notify(m.msg);
        msgRef.current?.(m, (x) => s.send(x));
      },
      setStatus,
    );
    sock.current = s;
    return () => {
      clearTimeout(toastTimer.current);
      s.close();
    };
  }, []);

  const send: Send = (m) => sock.current?.send(m);
  return { view, status, toast, send, notify };
}

const PHOTO_PX = 320;

/** Center-crops the image to a square, shrinks it to a JPEG and uploads it as the player's or team's photo. */
export async function uploadPhoto(code: string, token: string, kind: 'team' | 'player', file: File) {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that photo");
  }
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_PX;
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, PHOTO_PX, PHOTO_PX);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new Error("Couldn't read that photo");
  if (LOCAL) {
    const { savePhoto } = await import('./local.ts');
    const err = savePhoto(code, token, kind, new Uint8Array(await blob.arrayBuffer()));
    if (err) throw new Error(err);
    return;
  }
  const res = await fetch(`/api/photo?room=${encodeURIComponent(code)}&kind=${kind}`, {
    method: 'POST',
    headers: { 'x-player-token': token, 'content-type': 'image/jpeg' },
    body: blob,
  });
  if (!res.ok) throw new Error((await res.text()) || 'Upload failed');
}

/** Re-renders every `ms` and returns the server's clock. */
export function useNow(ms = 250) {
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((x) => x + 1), ms);
    return () => clearInterval(i);
  }, [ms]);
  return serverNow();
}
