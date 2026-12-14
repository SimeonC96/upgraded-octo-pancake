import { useState } from 'preact/hooks';
import { store, useRoom } from '../net.ts';
import { Loading } from '../ui.tsx';

/** DEV=1 only: starts a match with you and two bot teams, then opens the host page with your phone beside it. */
export function Dev() {
  const [error, setError] = useState<string | null>(null);
  useRoom(
    () => ({ t: 'devStart' }),
    (m) => {
      if (m.t === 'devStarted') {
        store.set('party:host', JSON.stringify({ code: m.code, hostToken: m.hostToken }));
        store.set(`party:player:${m.code}`, m.token);
        location.replace('/host');
      } else if (m.t === 'error') setError(m.msg);
    },
  );
  return <Loading text={error ?? 'Starting test match…'} />;
}
