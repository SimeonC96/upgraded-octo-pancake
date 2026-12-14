/** Points for 1st, 2nd and 3rd; every other place scores nothing. */
export type PlacePoints = [number, number, number];

export const DEFAULT_POINTS: PlacePoints = [3, 2, 1];
export const MAX_PLACE_POINTS = 100;

export interface Placing {
  teamId: string;
  /** 1 = first. Tied teams share a place, and the places after them are skipped (1, 2, 2, 4). */
  place: number;
  points: number;
}

/** Turns a game's result (teams best first, tied teams grouped) into places and points. */
export function score(result: string[][], points: PlacePoints): Placing[] {
  const out: Placing[] = [];
  for (const group of result) {
    const place = out.length + 1;
    for (const teamId of group) out.push({ teamId, place, points: points[place - 1] ?? 0 });
  }
  return out;
}

export function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${(!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
}
