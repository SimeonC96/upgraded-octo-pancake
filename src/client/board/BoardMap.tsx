import { LINES, LINKS, MAP_H, MAP_W, STATIONS, shortName, type Link } from '../../shared/board/map.ts';
import { EFFECTS, STEP_MS, type BoardView, type StationEffect, type TeamBoard } from '../../shared/board/rules.ts';
import type { CommonView } from '../../shared/protocol.ts';

const LINE_W = 3.2;
const LINE_COLOR = Object.fromEntries(LINES.map((l) => [l.id, l.color]));
export const lineColor = (id: string) => LINE_COLOR[id] ?? '#888';

export const EFFECT_FILL: Record<StationEffect, string> = {
  shop: '#2f7de1',
  event: '#ef6c00',
  bonus: '#f2b705',
  game: '#8b5cf6',
};

/** Every track segment, once per line, nudged sideways where lines share track so each stays visible. */
const SEGMENTS = (() => {
  const out: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
  const done = new Set<string>();
  for (const [a, links] of Object.entries(LINKS))
    for (const l of links) {
      const key = a < l.to ? `${a}|${l.to}` : `${l.to}|${a}`;
      if (done.has(key)) continue;
      done.add(key);
      const [p, q] = a < l.to ? [STATIONS[a], STATIONS[l.to]] : [STATIONS[l.to], STATIONS[a]];
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / len;
      const ny = (q.x - p.x) / len;
      l.lines.forEach((line, i) => {
        const off = (i - (l.lines.length - 1) / 2) * LINE_W;
        out.push({ x1: p.x + nx * off, y1: p.y + ny * off, x2: q.x + nx * off, y2: q.y + ny * off, color: lineColor(line) });
      });
    }
  return out;
})();

const STATION_LIST = Object.values(STATIONS);

/** Where a team's token is drawn: moving along its route while the screens replay the moves. */
export function tokenAt(board: BoardView, t: TeamBoard, now: number): { x: number; y: number } {
  const tr = board.travel;
  if (board.phase !== 'travel' || !tr || !t.path.length) return STATIONS[t.at];
  const route = [tr.from[t.teamId] ?? t.at, ...t.path];
  const f = Math.max(0, (now - tr.startedAt) / STEP_MS);
  const i = Math.min(Math.floor(f), route.length - 1);
  if (i >= route.length - 1) return STATIONS[route[route.length - 1]];
  const a = STATIONS[route[i]];
  const b = STATIONS[route[i + 1]];
  const k = f - i;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/** The station a route currently ends at, and the one before it. */
export function routeTip(t: TeamBoard): [string, string | null] {
  const n = t.path.length;
  return [n ? t.path[n - 1] : t.at, n >= 2 ? t.path[n - 2] : n === 1 ? t.at : null];
}

interface MapProps {
  v: CommonView;
  board: BoardView;
  now: number;
  /** Crop around this point, `size` board units across. */
  focus?: { x: number; y: number; size: number };
  /** The planned route to draw (the phone's own team). */
  plan?: TeamBoard;
  /** Stops the captain can pick next, tappable on the map. */
  choices?: Link[];
  onPick?: (id: string) => void;
  /** Also name this station (where the route ends). */
  named?: string;
}

export function BoardMap({ v, board, now, focus, plan, choices, onPick, named }: MapProps) {
  let vb = `0 0 ${MAP_W} ${MAP_H}`;
  if (focus) {
    const w = focus.size;
    const h = focus.size * 0.8;
    const x = Math.max(0, Math.min(MAP_W - w, focus.x - w / 2));
    const y = Math.max(0, Math.min(MAP_H - h, focus.y - h / 2));
    vb = `${x} ${y} ${w} ${h}`;
  }
  const colorOf = (id: string) => v.teams.find((t) => t.id === id)?.color ?? '#888';
  const homes = new Map(board.teams.map((t) => [t.home, t.teamId]));
  const picks = new Set(choices?.map((c) => c.to));
  const labelled = (id: string) => id === named || picks.has(id) || homes.has(id) || STATIONS[id].lines.length > 1 || LINKS[id].length > 2;

  // Tokens sharing a spot fan out around it.
  const spots = new Map<string, TeamBoard[]>();
  const pos = new Map(board.teams.map((t) => [t.teamId, tokenAt(board, t, now)]));
  for (const t of board.teams) {
    const p = pos.get(t.teamId)!;
    const key = `${Math.round(p.x / 4)},${Math.round(p.y / 4)}`;
    spots.set(key, [...(spots.get(key) ?? []), t]);
  }

  return (
    <svg class="board-map" viewBox={vb} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Tube map">
      <rect x="0" y="0" width={MAP_W} height={MAP_H} rx="18" class="map-bg" />
      <g stroke-linecap="round">
        {SEGMENTS.map((s, i) => (
          <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.color} stroke-width={LINE_W} />
        ))}
      </g>
      {plan && plan.path.length > 0 && (
        <polyline
          class="plan"
          points={[plan.at, ...plan.path].map((id) => `${STATIONS[id].x},${STATIONS[id].y}`).join(' ')}
          stroke={colorOf(plan.teamId)}
        />
      )}
      {STATION_LIST.map((s) => {
        const effect = board.effects[s.id];
        const home = homes.get(s.id);
        return (
          <g key={s.id} class="station">
            {home && <circle cx={s.x} cy={s.y} r="10.5" fill="none" stroke={colorOf(home)} stroke-width="3.5" />}
            {effect ? (
              <>
                <circle cx={s.x} cy={s.y} r="7" fill={EFFECT_FILL[effect]} stroke="#fff" stroke-width="1.5" />
                <text x={s.x} y={s.y + 0.5} class="fx">
                  {EFFECTS[effect].icon}
                </text>
              </>
            ) : (
              <circle cx={s.x} cy={s.y} r={LINKS[s.id].length > 2 ? 4.5 : 3.2} fill="#fff" stroke="#1d1d1f" stroke-width={LINKS[s.id].length > 2 ? 1.8 : 1.2} />
            )}
            {labelled(s.id) && (
              <text x={s.x + 9} y={s.y + 3} class="label">
                {shortName(s.name)}
              </text>
            )}
          </g>
        );
      })}
      {choices?.map((c) => {
        const s = STATIONS[c.to];
        return <circle key={c.to} class="choice" cx={s.x} cy={s.y} r="11" onClick={() => onPick?.(c.to)} />;
      })}
      {[...spots.values()].flatMap((group) =>
        group.map((t, k) => {
          const p = pos.get(t.teamId)!;
          const a = (k / group.length) * Math.PI * 2 - Math.PI / 2;
          const r = group.length > 1 ? 9 : 0;
          const team = v.teams.find((x) => x.id === t.teamId);
          return (
            <g key={t.teamId} class="token" transform={`translate(${p.x + Math.cos(a) * r} ${p.y + Math.sin(a) * r})`}>
              <circle r="9" fill={colorOf(t.teamId)} />
              <text class="token-letter">{(team?.name ?? '?').slice(0, 1).toUpperCase()}</text>
            </g>
          );
        }),
      )}
    </svg>
  );
}
