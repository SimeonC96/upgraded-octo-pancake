import { MAP_H, MAP_W, STATIONS, shortName, type Link } from '../../shared/board/map.ts';
import { EFFECTS, STEP_MS, type BoardView, type StationEffect, type TeamBoard } from '../../shared/board/rules.ts';
import type { CommonView } from '../../shared/protocol.ts';
import { LABELS, LINE_W, TRACKS, along, isInterchange, lineColor, routeBetween } from './layout.ts';

export { lineColor };

export const EFFECT_FILL: Record<StationEffect, string> = {
  shop: '#2f7de1',
  event: '#ef6c00',
  bonus: '#f2b705',
  game: '#8b5cf6',
};

const STATION_LIST = Object.values(STATIONS);

/** Where a team's token is drawn: moving along its route while the screens replay the moves. */
export function tokenAt(board: BoardView, t: TeamBoard, now: number): { x: number; y: number } {
  const tr = board.travel;
  if (board.phase !== 'travel' || !tr || !t.path.length) return STATIONS[t.at];
  const route = [tr.from[t.teamId] ?? t.at, ...t.path];
  const f = Math.max(0, (now - tr.startedAt) / STEP_MS);
  const i = Math.min(Math.floor(f), route.length - 1);
  if (i >= route.length - 1) return STATIONS[route[route.length - 1]];
  return along(routeBetween(route[i], route[i + 1]), f - i);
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
}

export function BoardMap({ v, board, now, focus, plan, choices, onPick }: MapProps) {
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
      <g fill="none" stroke-width={LINE_W} stroke-linejoin="round">
        {TRACKS.map((t, i) => (
          <polyline key={i} points={t.points.join(' ')} stroke={t.color} />
        ))}
      </g>
      {plan && plan.path.length > 0 && (
        <polyline
          class="plan"
          points={[plan.at, ...plan.path]
            .flatMap((id, i, all) => (i ? routeBetween(all[i - 1], id).slice(1) : [[STATIONS[id].x, STATIONS[id].y]]))
            .join(' ')}
          stroke={colorOf(plan.teamId)}
        />
      )}
      {STATION_LIST.map((s) => {
        const effect = board.effects[s.id];
        const home = homes.get(s.id);
        const label = LABELS[s.id];
        return (
          <g key={s.id} class="station">
            {home && <circle cx={s.x} cy={s.y} r="10.5" fill="none" stroke={colorOf(home)} stroke-width="3.5" />}
            {effect ? (
              <>
                <circle cx={s.x} cy={s.y} r="6.5" fill={EFFECT_FILL[effect]} stroke="#fff" stroke-width="1.5" />
                <text x={s.x} y={s.y + 0.5} class="fx">
                  {EFFECTS[effect].icon}
                </text>
              </>
            ) : isInterchange(s.id) ? (
              <circle cx={s.x} cy={s.y} r="4.6" fill="#fff" stroke="#1d1d1f" stroke-width="1.8" />
            ) : (
              <line x1={s.x} y1={s.y} x2={s.x + label.dir[0] * 5} y2={s.y + label.dir[1] * 5} stroke={lineColor(s.lines[0])} stroke-width="3" />
            )}
            <text x={label.x} y={label.y} text-anchor={label.anchor} class="label">
              {shortName(s.name)}
            </text>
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
