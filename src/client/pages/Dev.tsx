import { useState } from 'preact/hooks';
import { store, useRoom } from '../net.ts';
import { Loading } from '../ui.tsx';
import { Host } from './Host.tsx';

/**
 * Starts a match for you against two bot teams, then shows the host page with your phone beside it.
 * The game runs inside this page (see enableLocal), so reloading starts a fresh match.
 */
export function Dev() {
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useRoom(
    () => (started ? null : { t: 'devStart' }),
    (m) => {
      if (m.t === 'devStarted') {
        store.set('party:host', JSON.stringify({ code: m.code, hostToken: m.hostToken }));
        store.set(`party:player:${m.code}`, m.token);
        setStarted(true);
      } else if (m.t === 'error' && !started) setError(m.msg);
    },
  );
  return started ? <Host /> : <Loading text={error ?? 'Starting test match…'} />;
}
