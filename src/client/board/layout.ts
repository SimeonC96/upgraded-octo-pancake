/**
 * Draws the schematic: routes each stretch of track at 0°, 45° or 90° (with one bend where two
 * stations aren't in line), runs lines that share track side by side, and places station names where
 * they clash least with lines, stations and each other. Computed once, when the board first loads.
 */
import { LINES, LINKS, MAP_H, MAP_W, STATIONS, shortName } from '../../shared/board/map.ts';

type Pt = [number, number];

export const LINE_W = 3.4;
const LINE_COLOR = Object.fromEntries(LINES.map((l) => [l.id, l.color]));
export const lineColor = (id: string) => LINE_COLOR[id] ?? '#888';
const LINE_ORDER = Object.fromEntries(LINES.map((l, i) => [l.id, i]));

const EPS = 0.01;

/** Track between two stations, as one stretch per line, already offset from its neighbours. */
export interface Track {
  color: string;
  points: Pt[];
}

/** A station with one line through it gets a tick; more than one, an interchange ring. */
export const isInterchange = (id: string) => STATIONS[id].lines.length > 1 || LINKS[id].length > 2;

// ── routing ──────────────────────────────────────────────

function candidates(a: Pt, b: Pt): Pt[][] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < EPS || ay < EPS || Math.abs(ax - ay) < EPS) return [[a, b]];
  const d = Math.min(ax, ay);
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  // The straight part runs along whichever axis is longer.
  const straight: Pt = ax > ay ? [sx * (ax - d), 0] : [0, sy * (ay - d)];
  const diag: Pt = [sx * d, sy * d];
  const at = (p: Pt, v: Pt, k = 1): Pt => [p[0] + v[0] * k, p[1] + v[1] * k];
  const half1 = at(a, straight, 0.5);
  return [
    [a, half1, at(half1, diag), b],
    [a, at(a, diag), b],
    [a, at(a, straight), b],
  ];
}

/** Length along which two segments lie on the same line. */
function overlap(p1: Pt, p2: Pt, q1: Pt, q2: Pt): number {
  const ux = p2[0] - p1[0];
  const uy = p2[1] - p1[1];
  const len = Math.hypot(ux, uy);
  if (len < EPS) return 0;
  const cross = (x: number, y: number) => (ux * y - uy * x) / len;
  if (Math.abs(cross(q1[0] - p1[0], q1[1] - p1[1])) > 0.5 || Math.abs(cross(q2[0] - p1[0], q2[1] - p1[1])) > 0.5) return 0;
  const t = (q: Pt) => ((q[0] - p1[0]) * ux + (q[1] - p1[1]) * uy) / len;
  const [lo, hi] = [Math.min(t(q1), t(q2)), Math.max(t(q1), t(q2))];
  return Math.max(0, Math.min(len, hi) - Math.max(0, lo));
}

const pairs = (() => {
  const out: { a: string; b: string; lines: string[] }[] = [];
  for (const [a, links] of Object.entries(LINKS)) for (const l of links) if (a < l.to) out.push({ a, b: l.to, lines: [...l.lines].sort((x, y) => LINE_ORDER[x] - LINE_ORDER[y]) });
  return out;
})();

/** Each pair of neighbours' centre-line route, bent where needed so it doesn't run along other track. */
export const ROUTES: Map<string, Pt[]> = (() => {
  const routes = new Map<string, Pt[]>();
  const placed: [Pt, Pt][] = [];
  const pos = (id: string): Pt => [STATIONS[id].x, STATIONS[id].y];
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  // Straight stretches first: they have no choice to make.
  const sorted = [...pairs].sort((p, q) => candidates(pos(p.a), pos(p.b)).length - candidates(pos(q.a), pos(q.b)).length);
  for (const { a, b } of sorted) {
    let best: Pt[] = [];
    let bestCost = Infinity;
    candidates(pos(a), pos(b)).forEach((route, i) => {
      let cost = i * 0.1; // prefer the even split
      for (let k = 1; k < route.length; k++) for (const [q1, q2] of placed) cost += overlap(route[k - 1], route[k], q1, q2);
      if (cost < bestCost) [best, bestCost] = [route, cost];
    });
    routes.set(key(a, b), best);
    for (let k = 1; k < best.length; k++) placed.push([best[k - 1], best[k]]);
  }
  return routes;
})();

/** Moves a polyline sideways by `d`, keeping its corners mitred. */
function offset(points: Pt[], d: number): Pt[] {
  if (Math.abs(d) < EPS) return points;
  const normals = points.slice(1).map((p, i) => {
    const q = points[i];
    const len = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    return [-(p[1] - q[1]) / len, (p[0] - q[0]) / len] as Pt;
  });
  return points.map((p, i) => {
    const n1 = normals[Math.max(0, i - 1)];
    const n2 = normals[Math.min(normals.length - 1, i)];
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + (d * (n1[0] + n2[0])) / k, p[1] + (d * (n1[1] + n2[1])) / k] as Pt;
  });
}

export const TRACKS: Track[] = (() => {
  const out: Track[] = [];
  const centre: Pt = [MAP_W / 2, MAP_H / 2];
  for (const { a, b, lines } of pairs) {
    const route = ROUTES.get(`${a}|${b}`)!;
    // Lines keep the same order outwards from the middle of the map, so they don't cross at corners.
    const [p, q] = [route[0], route[route.length - 1]];
    const left: Pt = [-(q[1] - p[1]), q[0] - p[0]];
    const mid: Pt = [(p[0] + q[0]) / 2 - centre[0], (p[1] + q[1]) / 2 - centre[1]];
    const side = left[0] * mid[0] + left[1] * mid[1] >= 0 ? 1 : -1;
    lines.forEach((line, i) => out.push({ color: lineColor(line), points: offset(route, side * (i - (lines.length - 1) / 2) * LINE_W) }));
  }
  return out;
})();

// ── labels ───────────────────────────────────────────────

export const LABEL_SIZE = 8;
const CHAR_W = LABEL_SIZE * 0.6;
const GAP = 7;

export interface Label {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  /** Unit vector from the station towards its name, for the station's tick. */
  dir: Pt;
}

type Box = [number, number, number, number]; // x0 y0 x1 y1

const DIRS: [Pt, number][] = [
  [[1, 0], 0],
  [[-1, 0], 0.5],
  [[0, -1], 1],
  [[0, 1], 1],
  [[1, -1], 1.5],
  [[1, 1], 1.5],
  [[-1, -1], 2],
  [[-1, 1], 2],
];

function labelAt(x: number, y: number, dir: Pt, w: number): { box: Box; label: Label } {
  const h = LABEL_SIZE + 1;
  const diag = dir[0] !== 0 && dir[1] !== 0;
  const g = diag ? GAP * 0.75 : GAP;
  const ax = x + dir[0] * g;
  const ay = y + dir[1] * g + (dir[1] * h) / 2;
  const anchor = dir[0] > 0 ? 'start' : dir[0] < 0 ? 'end' : 'middle';
  const x0 = anchor === 'start' ? ax : anchor === 'end' ? ax - w : ax - w / 2;
  const len = Math.hypot(dir[0], dir[1]);
  return { box: [x0, ay - h / 2, x0 + w, ay + h / 2], label: { x: ax, y: ay, anchor, dir: [dir[0] / len, dir[1] / len] } };
}

/** Overlap of two names, counting a little clearance around each so they never touch. */
const PAD = 3;
const area = (a: Box, b: Box) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + 2 * PAD) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + 2 * PAD);

/** Whether a segment crosses a box (Liang–Barsky). */
function hits(b: Box, p: Pt, q: Pt): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  for (const [pp, qq] of [
    [-dx, p[0] - b[0]],
    [dx, b[2] - p[0]],
    [-dy, p[1] - b[1]],
    [dy, b[3] - p[1]],
  ]) {
    if (Math.abs(pp) < EPS) {
      if (qq < 0) return false;
      continue;
    }
    const r = qq / pp;
    if (pp < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return false;
  }
  return true;
}

export const LABELS: Record<string, Label> = (() => {
  const out: Record<string, Label> = {};
  const segments: [Pt, Pt][] = [];
  for (const route of ROUTES.values()) for (let k = 1; k < route.length; k++) segments.push([route[k - 1], route[k]]);
  const stations = Object.values(STATIONS);
  const order = [...stations].sort((a, b) => LINKS[b.id].length - LINKS[a.id].length || shortName(b.name).length - shortName(a.name).length);
  const boxes = new Map<string, Box>();
  const place = (s: (typeof stations)[number]) => {
    const w = shortName(s.name).length * CHAR_W;
    let best: { box: Box; label: Label } | null = null;
    let bestCost = Infinity;
    for (const [dir, pref] of DIRS) {
      const c = labelAt(s.x, s.y, dir, w);
      const [x0, y0, x1, y1] = c.box;
      let cost = pref;
      if (x0 < 4 || y0 < 4 || x1 > MAP_W - 4 || y1 > MAP_H - 4) cost += 1000;
      for (const [id, b] of boxes) if (id !== s.id) cost += area(c.box, b) * 2;
      for (const o of stations) {
        if (o === s) continue;
        const ox = Math.max(x0, Math.min(o.x, x1));
        const oy = Math.max(y0, Math.min(o.y, y1));
        if (Math.hypot(o.x - ox, o.y - oy) < 7) cost += 60;
      }
      for (const [p, q] of segments) if (hits(c.box, p, q)) cost += 25;
      if (cost < bestCost) [best, bestCost] = [c, cost];
    }
    boxes.set(s.id, best!.box);
    out[s.id] = best!.label;
  };
  // Greedy first, then a few passes where each name moves if the others now leave it a better spot.
  for (let pass = 0; pass < 4; pass++) for (const s of order) place(s);
  return out;
})();

/** The drawn route from one station to its neighbour, in travel order. */
export function routeBetween(a: string, b: string): Pt[] {
  const r = ROUTES.get(a < b ? `${a}|${b}` : `${b}|${a}`);
  if (!r) return [
    [STATIONS[a].x, STATIONS[a].y],
    [STATIONS[b].x, STATIONS[b].y],
  ];
  return a < b ? r : [...r].reverse();
}

/** A point `k` (0–1) of the way along a polyline. */
export function along(points: Pt[], k: number): { x: number; y: number } {
  const lens = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let d = Math.max(0, Math.min(1, k)) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const t = lens[i] ? Math.min(1, d / lens[i]) : 0;
      return { x: points[i][0] + (points[i + 1][0] - points[i][0]) * t, y: points[i][1] + (points[i + 1][1] - points[i][1]) * t };
    }
    d -= lens[i];
  }
  return { x: points[0][0], y: points[0][1] };
}
