import {
  BUST_AT, COLOR_BLURB, COLOR_NAME, ROUNDS, SHOP, SOCK_COST, SHOP_LIMIT, TRACK, coinsAt, vpAt,
  type Color, type Tok,
} from '../../shared/games/vibecoders.ts';
import { TeamMark, cls, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

const phaseName = { draw: 'Draw', eval: 'Tally', shop: 'Shop', done: 'Done' } as const;

function Chip({ t, small }: { t: Tok; small?: boolean }) {
  return <i class={cls('vc-tok', `vc-${t.c}`, small && 'small')} title={COLOR_NAME[t.c]}>{t.v}</i>;
}

function Big({ v, state, now }: BigProps<'vibecoders'>) {
  const teams = v.teams
    .map((team) => {
      const ps = state.players.filter((p) => p.teamId === team.id);
      return { team, ps, avg: ps.length ? ps.reduce((s, p) => s + p.vp, 0) / ps.length : 0 };
    })
    .filter((x) => x.ps.length)
    .sort((a, b) => b.avg - a.avg);
  return (
    <div class="vibecoders">
      <div class="vc-banner">🧙 {state.banner}</div>
      <div class="vc-head">
        <span>Round {state.round}/{ROUNDS} · {phaseName[state.phase]}</span>
        {state.phase !== 'done' && <b class="game-clock">{secsLeft(state.endsAt, now)}</b>}
      </div>
      {teams.map(({ team, ps, avg }) => (
        <div key={team.id} class="vc-team" style={{ '--c': team.color }}>
          <div class="vc-team-head">
            <TeamMark team={team} size={36} />
            <span class="lane-name">{team.name}</span>
            <b>⭐ {avg.toFixed(1)}</b>
          </div>
          <div class="vc-players">
            {ps.map((p) => (
              <div key={p.id} class={cls('vc-pl', p.status)}>
                <span class="vc-pname">{v.players.find((x) => x.id === p.id)?.name ?? '?'}</span>
                <div class="track"><div class="trail" style={{ width: `${(p.pos / TRACK) * 100}%` }} /></div>
                <span class="vc-sum">{p.status === 'busted' ? '💥' : `${p.white}/${BUST_AT}`}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Pad({ v, state, mine, move, now }: PadProps<'vibecoders'>) {
  const busted = mine.status === 'busted';
  const header = (
    <div class="vc-stats">
      <span>R{state.round}/{ROUNDS} {phaseName[state.phase]} {state.phase !== 'done' && secsLeft(state.endsAt, now)}</span>
      <span class={cls(mine.white >= BUST_AT - 2 && 'hot')}>🫧 {mine.white}/{BUST_AT}</span>
      <span>💰{mine.coins}</span>
      <span>⭐{mine.vp}</span>
      <span>🧦{mine.socks}</span>
    </div>
  );
  const track = (
    <div class="vc-track">
      {Array.from({ length: TRACK }, (_, i) => i + 1).map((n) => (
        <b key={n} class={cls(n === mine.pos && 'here', n < mine.pos && 'past')}>
          {n}
          <small>{vpAt(n) > vpAt(n - 1) ? `⭐${vpAt(n)}` : ''}</small>
        </b>
      ))}
    </div>
  );
  const placed = <div class="vc-placed">{mine.placed.slice(-14).map((t, i) => <Chip key={i} t={t} small />)}</div>;

  if (state.phase === 'draw') {
    const done = mine.status !== 'draw';
    return (
      <div class="pad vc-pad">
        {header}
        {track}
        {placed}
        {mine.peek ? (
          <div class="vc-actions">
            <div class="muted center-text">Pick one to place</div>
            <div class="vc-peek">
              {mine.peek.map((t, i) => (
                <button key={i} class="vc-pick" onPointerDown={(e) => { e.preventDefault(); move({ pick: i }); navigator.vibrate?.(8); }}>
                  <Chip t={t} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div class="vc-actions">
            {done ? (
              <div class="center muted">{busted ? '💥 Crashed!' : '🚀 Shipped'}</div>
            ) : (
              <>
                <button class="vc-draw" onPointerDown={(e) => { e.preventDefault(); move({ draw: true }); navigator.vibrate?.(8); }}>
                  Draw · {mine.bag.length}
                </button>
                <div class="vc-row">
                  <button class="vc-ship" onPointerDown={(e) => { e.preventDefault(); move({ ship: true }); }}>🚀 Ship</button>
                  <button class="vc-undo" disabled={!mine.undo || mine.placed.at(-1)?.c !== 'w'} onPointerDown={(e) => { e.preventDefault(); move({ undo: true }); }}>
                    CTRL+Z {mine.undo ? '🧪' : '—'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
        <div class="vc-bag">{mine.bag.map((t, i) => <Chip key={i} t={t} small />)}</div>
      </div>
    );
  }

  if (state.phase === 'eval') {
    return (
      <div class="pad vc-pad">
        {header}
        <div class="vc-actions">
          {busted ? (
            <>
              <div class="center-text">💥 Busted: pick one</div>
              <div class="vc-row">
                <button class={cls('vc-ship', mine.took === 'coins' && 'on')} onPointerDown={() => move({ take: 'coins' })}>💰 {mine.roundCoins}</button>
                <button class={cls('vc-ship', mine.took === 'vp' && 'on')} onPointerDown={() => move({ take: 'vp' })}>⭐ {mine.roundVp}</button>
              </div>
            </>
          ) : (
            <div class="center-text">Safe! 💰 {coinsAt(mine.pos)} · ⭐ {vpAt(mine.pos)}</div>
          )}
        </div>
      </div>
    );
  }

  if (state.phase === 'shop') {
    return (
      <div class="pad vc-pad">
        {header}
        <div class="vc-shop">
          {(Object.keys(SHOP) as Exclude<Color, 'w'>[]).map((c) => (
            <div key={c} class="vc-shop-row">
              <Chip t={{ c, v: 0 }} small />
              <span class="vc-sname">{COLOR_NAME[c].split(' ')[0]}<small>{COLOR_BLURB[c]}</small></span>
              {SHOP[c].map((x) => (
                <button
                  key={x.v}
                  disabled={mine.ready || mine.bought.length >= SHOP_LIMIT || mine.bought.includes(c) || mine.coins < x.cost}
                  onPointerDown={() => move({ buy: { c, v: x.v } })}
                >
                  {x.v} · 💰{x.cost}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div class="vc-row">
          <button disabled={mine.socks < SOCK_COST || mine.undo} onPointerDown={() => move({ sock: 'undo' })}>🧦{SOCK_COST} CTRL+Z</button>
          <button disabled={mine.socks < SOCK_COST} onPointerDown={() => move({ sock: 'sleigh' })}>🧦{SOCK_COST} 🛷 +1</button>
        </div>
        <button class="vc-draw" disabled={mine.ready} onPointerDown={() => move({ ready: true })}>{mine.ready ? 'Ready ✓' : 'Ready'}</button>
      </div>
    );
  }

  return <div class="pad center">🎄 {v.teams.find((t) => t.id === v.players.find((p) => p.id === v.me)?.teamId)?.name}</div>;
}

export const VibeCoders: ClientGame<'vibecoders'> = { Big, Pad };
