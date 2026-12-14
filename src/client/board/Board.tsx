import { STATIONS, nextStops, shortName } from '../../shared/board/map.ts';
import { EFFECTS, EVENTS, ITEMS, ITEM_IDS, MAX_ITEMS, type BoardView, type Landing, type TeamBoard } from '../../shared/board/rules.ts';
import type { CommonView, PlayerView, TeamInfo } from '../../shared/protocol.ts';
import { useNow, type Send } from '../net.ts';
import { Scoreboard, TeamMark, byScore, cls, secsLeft } from '../ui.tsx';
import { BoardMap, EFFECT_FILL, lineColor, routeTip, tokenAt } from './BoardMap.tsx';

const PHASE: Record<BoardView['phase'], string> = {
  move: 'Plan your route',
  travel: 'All aboard',
  land: 'Stops',
  game: 'Mini game',
  over: 'Final scores',
};

const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

/** One line on what happened where a team stopped. */
function landingText(l: Landing): string {
  if (l.event) return `${EVENTS[l.event].icon} ${EVENTS[l.event].name}${l.blocked ? ' ☂️' : ''}`;
  if (l.effect === 'home') return '🏠 Home';
  if (l.effect === 'bonus') return `⭐ +${l.points}`;
  if (l.effect) return `${EFFECTS[l.effect].icon} ${EFFECTS[l.effect].name}`;
  return '';
}

function status(board: BoardView, t: TeamBoard): string {
  if (board.phase === 'move') return t.skip ? '🚦' : t.ready ? '✓' : t.dice ? `${t.path.length}/${t.stops}` : '…';
  if (board.phase === 'land' && t.landing) return landingText(t.landing) + (t.landing.shopping ? ' 🛒' : '');
  return '';
}

function Clock({ board, now }: { board: BoardView; now: number }) {
  if (!['move', 'land'].includes(board.phase)) return null;
  return <span class="board-clock">{secsLeft(board.endsAt, now)}</span>;
}

function Items({ items }: { items: TeamBoard['items'] }) {
  return <span class="items">{items.map((i) => ITEMS[i].icon).join('')}</span>;
}

/** The board on the TV and the host page: the whole map, and every team beside it. */
export function BoardBig({ v, board }: { v: CommonView; board: BoardView }) {
  const now = useNow(board.phase === 'travel' ? 50 : 250);
  if (board.phase === 'over')
    return (
      <div class="board-over">
        <h2>{PHASE.over}</h2>
        <Scoreboard v={v} big />
      </div>
    );
  const at = new Map(board.teams.map((t) => [t.teamId, t]));
  return (
    <div class="board-big">
      <BoardMap v={v} board={board} now={now} />
      <aside class="board-side">
        <div class="row spread board-head">
          <span>
            Round {board.round}/{board.rounds}
          </span>
          <Clock board={board} now={now} />
        </div>
        <div class="board-phase">{PHASE[board.phase]}</div>
        <ol class="plain board-teams">
          {byScore(v.teams).map((team) => {
            const t = at.get(team.id);
            if (!t) return null;
            return (
              <li key={team.id} style={{ '--c': team.color }}>
                <TeamMark team={team} size={34} />
                <span class="grow">
                  <b>{team.name}</b>
                  <span class="muted small">
                    {shortName(STATIONS[t.at].name)} <Items items={t.items} />
                  </span>
                </span>
                <span class="board-status">{status(board, t)}</span>
                <span class="board-score">{team.score}</span>
              </li>
            );
          })}
        </ol>
        <Legend />
      </aside>
    </div>
  );
}

function Legend() {
  return (
    <ul class="plain legend">
      {(Object.keys(EFFECTS) as (keyof typeof EFFECTS)[]).map((e) => (
        <li key={e}>
          <span class="fx-dot" style={{ background: EFFECT_FILL[e] }}>
            {EFFECTS[e].icon}
          </span>
          {EFFECTS[e].name}
        </li>
      ))}
    </ul>
  );
}

/** The board on a phone: a map around the team, and the captain's controls. */
export function BoardPad({ v, board, send }: { v: PlayerView; board: BoardView; send: Send }) {
  const now = useNow(board.phase === 'travel' ? 50 : 250);
  const me = v.players.find((p) => p.id === v.me)!;
  const team = v.teams.find((t) => t.id === me.teamId)!;
  const t = board.teams.find((x) => x.teamId === team.id);
  if (board.phase === 'over' || !t)
    return (
      <div class="pad">
        <div class="round-title">{PHASE.over}</div>
        <Scoreboard v={v} />
      </div>
    );
  const captain = team.captainId === me.id;
  const move = (m: Parameters<Send>[0] & { t: 'board' }) => send(m);
  const planning = board.phase === 'move' && captain && !t.ready && !t.skip && !!t.dice && t.path.length < t.stops;
  const [tip, prev] = routeTip(t);
  const choices = planning ? nextStops(tip, prev) : undefined;
  const focusAt = board.phase === 'move' ? STATIONS[tip] : tokenAt(board, t, now);
  return (
    <div class="board-pad">
      <div class="row spread board-head">
        <span>
          Round {board.round}/{board.rounds} · {PHASE[board.phase]}
        </span>
        <Clock board={board} now={now} />
      </div>
      <div class="pad-map">
        <BoardMap
          v={v}
          board={board}
          now={now}
          focus={{ ...focusAt, size: 220 }}
          plan={board.phase === 'move' ? t : undefined}
          choices={choices}
          onPick={(step) => move({ t: 'board', move: { step } })}
          named={tip}
        />
      </div>
      <div class="row spread pad-info">
        <span>
          {t.dice && board.phase === 'move' && (
            <span class="dice">
              {t.dice.map((d) => DICE[d]).join('')} {t.path.length}/{t.stops}
            </span>
          )}
        </span>
        <span>
          <Items items={t.items} /> <b>{team.score}</b> pts
        </span>
      </div>
      <Controls v={v} board={board} t={t} team={team} captain={captain} send={send} />
    </div>
  );
}

function Controls({ board, t, team, captain, send }: { v: PlayerView; board: BoardView; t: TeamBoard; team: TeamInfo; captain: boolean; send: Send }) {
  const move = (m: Extract<Parameters<Send>[0], { t: 'board' }>['move']) => send({ t: 'board', move: m });
  if (board.phase === 'move') {
    if (t.skip) return <div class="pad-note">🚦 {EVENTS.delay.text}</div>;
    if (t.ready) return <div class="pad-note muted">Waiting for other teams</div>;
    if (!captain) return <div class="pad-note muted">Captain is planning</div>;
    if (!t.dice)
      return (
        <button class="primary big" onClick={() => move({ roll: true })}>
          🎲 Roll
        </button>
      );
    const [tip, prev] = routeTip(t);
    const done = t.path.length === t.stops;
    return (
      <div class="stack">
        {!done && (
          <div class="stop-grid">
            {nextStops(tip, prev).map((l) => (
              <button key={l.to} class="stop-btn" onClick={() => move({ step: l.to })}>
                <span class="stop-lines">
                  {l.lines.map((id) => (
                    <i key={id} style={{ background: lineColor(id) }} />
                  ))}
                </span>
                {shortName(STATIONS[l.to].name)}
              </button>
            ))}
          </div>
        )}
        <div class="row">
          <button class="ghost grow" disabled={!t.path.length} onClick={() => move({ undo: true })}>
            Undo
          </button>
          <button class="primary grow" disabled={!done} onClick={() => move({ go: true })}>
            Go
          </button>
        </div>
      </div>
    );
  }
  if (board.phase === 'land' && t.landing) {
    const l = t.landing;
    const info = l.event && !l.blocked ? EVENTS[l.event].text : '';
    return (
      <div class="stack">
        {landingText(l) && (
          <div class="pad-note landing">
            <b>{landingText(l)}</b>
            {info && <span class="muted"> {info}</span>}
          </div>
        )}
        {l.shopping && captain && (
          <>
            <div class="shop">
              {ITEM_IDS.map((id) => (
                <button key={id} class="shop-btn" disabled={team.score < ITEMS[id].price || t.items.length >= MAX_ITEMS} onClick={() => move({ buy: id })}>
                  <span class="shop-icon">{ITEMS[id].icon}</span>
                  <b>{ITEMS[id].name}</b>
                  <span class="muted small">{ITEMS[id].desc}</span>
                  <span class="price">{ITEMS[id].price} pts</span>
                </button>
              ))}
            </div>
            <button class="primary" onClick={() => move({ done: true })}>
              Done
            </button>
          </>
        )}
      </div>
    );
  }
  return <div class={cls('pad-note', 'muted')}>{board.phase === 'game' ? 'Mini game next' : ''}</div>;
}
