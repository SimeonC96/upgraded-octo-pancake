/**
 * The board: the London Underground's Zones 1–2 (plus a few 2/3 boundary ends), drawn as our own
 * schematic diagram from real station names and connections. Each line is listed as runs of adjacent stations;
 * stations that more than one run passes through are where teams can change direction or line.
 * Separate stations that share a name in real life (Edgware Road, Hammersmith) stay separate.
 */

export interface LineDef {
  id: string;
  name: string;
  color: string;
  runs: string[][];
}

export const LINES: LineDef[] = [
  {
    id: 'bakerloo',
    name: 'Bakerloo',
    color: '#B36305',
    runs: [
      ['Kensal Green', "Queen's Park", 'Kilburn Park', 'Maida Vale', 'Warwick Avenue', 'Paddington', 'Edgware Road (Bakerloo)', 'Marylebone', 'Baker Street', "Regent's Park", 'Oxford Circus', 'Piccadilly Circus', 'Charing Cross', 'Embankment', 'Waterloo', 'Lambeth North', 'Elephant & Castle'],
    ],
  },
  {
    id: 'central',
    name: 'Central',
    color: '#E32017',
    runs: [
      ['North Acton', 'East Acton', 'White City', "Shepherd's Bush", 'Holland Park', 'Notting Hill Gate', 'Queensway', 'Lancaster Gate', 'Marble Arch', 'Bond Street', 'Oxford Circus', 'Tottenham Court Road', 'Holborn', 'Chancery Lane', "St Paul's", 'Bank', 'Liverpool Street', 'Bethnal Green', 'Mile End', 'Stratford'],
    ],
  },
  {
    id: 'circle',
    name: 'Circle',
    color: '#FFD300',
    runs: [
      ['Hammersmith (H&C)', 'Goldhawk Road', "Shepherd's Bush Market", 'Wood Lane', 'Latimer Road', 'Ladbroke Grove', 'Westbourne Park', 'Royal Oak', 'Paddington', 'Edgware Road', 'Baker Street', 'Great Portland Street', 'Euston Square', "King's Cross St Pancras", 'Farringdon', 'Barbican', 'Moorgate', 'Liverpool Street', 'Aldgate', 'Tower Hill', 'Monument', 'Cannon Street', 'Mansion House', 'Blackfriars', 'Temple', 'Embankment', 'Westminster', "St James's Park", 'Victoria', 'Sloane Square', 'South Kensington', 'Gloucester Road', 'High Street Kensington', 'Notting Hill Gate', 'Bayswater', 'Paddington'],
    ],
  },
  {
    id: 'district',
    name: 'District',
    color: '#00782A',
    runs: [
      ['Turnham Green', 'Stamford Brook', 'Ravenscourt Park', 'Hammersmith', 'Barons Court', 'West Kensington', "Earl's Court", 'Gloucester Road', 'South Kensington', 'Sloane Square', 'Victoria', "St James's Park", 'Westminster', 'Embankment', 'Temple', 'Blackfriars', 'Mansion House', 'Cannon Street', 'Monument', 'Tower Hill', 'Aldgate East', 'Whitechapel', 'Stepney Green', 'Mile End', 'Bow Road', 'Bromley-by-Bow', 'West Ham'],
      ["Earl's Court", 'High Street Kensington', 'Notting Hill Gate', 'Bayswater', 'Paddington', 'Edgware Road'],
      ["Earl's Court", 'Kensington (Olympia)'],
      ["Earl's Court", 'West Brompton', 'Fulham Broadway', 'Parsons Green', 'Putney Bridge', 'East Putney'],
    ],
  },
  {
    id: 'hammersmith-city',
    name: 'Hammersmith & City',
    color: '#F3A9BB',
    runs: [
      ['Hammersmith (H&C)', 'Goldhawk Road', "Shepherd's Bush Market", 'Wood Lane', 'Latimer Road', 'Ladbroke Grove', 'Westbourne Park', 'Royal Oak', 'Paddington', 'Edgware Road', 'Baker Street', 'Great Portland Street', 'Euston Square', "King's Cross St Pancras", 'Farringdon', 'Barbican', 'Moorgate', 'Liverpool Street', 'Aldgate East', 'Whitechapel', 'Stepney Green', 'Mile End', 'Bow Road', 'Bromley-by-Bow', 'West Ham'],
    ],
  },
  {
    id: 'jubilee',
    name: 'Jubilee',
    color: '#A0A5A9',
    runs: [
      ['Kilburn', 'West Hampstead', 'Finchley Road', 'Swiss Cottage', "St John's Wood", 'Baker Street', 'Bond Street', 'Green Park', 'Westminster', 'Waterloo', 'Southwark', 'London Bridge', 'Bermondsey', 'Canada Water', 'Canary Wharf', 'North Greenwich', 'Canning Town', 'West Ham', 'Stratford'],
    ],
  },
  {
    id: 'metropolitan',
    name: 'Metropolitan',
    color: '#9B0056',
    runs: [['Finchley Road', 'Baker Street', 'Great Portland Street', 'Euston Square', "King's Cross St Pancras", 'Farringdon', 'Barbican', 'Moorgate', 'Liverpool Street', 'Aldgate']],
  },
  {
    id: 'northern',
    name: 'Northern',
    color: '#000000',
    runs: [
      ['Hampstead', 'Belsize Park', 'Chalk Farm', 'Camden Town'],
      ['Archway', 'Tufnell Park', 'Kentish Town', 'Camden Town'],
      ['Camden Town', 'Mornington Crescent', 'Euston', 'Warren Street', 'Goodge Street', 'Tottenham Court Road', 'Leicester Square', 'Charing Cross', 'Embankment', 'Waterloo', 'Kennington'],
      ['Camden Town', 'Euston', "King's Cross St Pancras", 'Angel', 'Old Street', 'Moorgate', 'Bank', 'London Bridge', 'Borough', 'Elephant & Castle', 'Kennington'],
      ['Kennington', 'Oval', 'Stockwell', 'Clapham North', 'Clapham Common', 'Clapham South'],
      ['Kennington', 'Nine Elms', 'Battersea Power Station'],
    ],
  },
  {
    id: 'piccadilly',
    name: 'Piccadilly',
    color: '#003688',
    runs: [
      ['Hammersmith', 'Barons Court', "Earl's Court", 'Gloucester Road', 'South Kensington', 'Knightsbridge', 'Hyde Park Corner', 'Green Park', 'Piccadilly Circus', 'Leicester Square', 'Covent Garden', 'Holborn', 'Russell Square', "King's Cross St Pancras", 'Caledonian Road', 'Holloway Road', 'Arsenal', 'Finsbury Park', 'Manor House'],
    ],
  },
  {
    id: 'victoria',
    name: 'Victoria',
    color: '#0098D4',
    runs: [['Finsbury Park', 'Highbury & Islington', "King's Cross St Pancras", 'Euston', 'Warren Street', 'Oxford Circus', 'Green Park', 'Victoria', 'Pimlico', 'Vauxhall', 'Stockwell', 'Brixton']],
  },
  {
    id: 'waterloo-city',
    name: 'Waterloo & City',
    color: '#95CDBA',
    runs: [['Waterloo', 'Bank']],
  },
];

/**
 * Where each station sits on the board's schematic grid: lines run only straight across, straight
 * down or at 45°, like the Tube diagram. Our own layout of the network, not a copy of TfL's artwork.
 * Units are grid steps; the board scales them to fit. Neighbours that aren't in line get a bend.
 */
const GRID: Record<string, [number, number]> = {
  // Bakerloo north, Jubilee north
  'Kensal Green': [4, 2],
  "Queen's Park": [6, 2],
  'Kilburn Park': [8, 4],
  'Maida Vale': [8, 6],
  'Warwick Avenue': [8, 8],
  Kilburn: [10, 0],
  'West Hampstead': [12, 2],
  'Finchley Road': [14, 4],
  'Swiss Cottage': [16, 6],
  "St John's Wood": [16, 8],
  'Edgware Road (Bakerloo)': [10, 8],
  Marylebone: [12, 8],
  // Northern north
  Hampstead: [17, -1],
  'Belsize Park': [19, 1],
  'Chalk Farm': [21, 3],
  Archway: [22, -2],
  'Tufnell Park': [22, 0],
  'Kentish Town': [22, 2],
  'Camden Town': [22, 4],
  'Mornington Crescent': [20, 6],
  Euston: [22, 8],
  // Piccadilly and Victoria north
  'Caledonian Road': [24, 8],
  'Holloway Road': [24, 6],
  Arsenal: [24, 4],
  'Finsbury Park': [26, 2],
  'Manor House': [28, 0],
  'Highbury & Islington': [26, 8],
  Angel: [27, 10],
  'Old Street': [30, 10],
  // Circle north side
  Paddington: [8, 10],
  'Edgware Road': [11, 10],
  'Baker Street': [14, 10],
  'Great Portland Street': [17, 10],
  'Euston Square': [20, 10],
  "King's Cross St Pancras": [24, 10],
  Farringdon: [26, 12],
  Barbican: [28, 12],
  Moorgate: [30, 12],
  'Liverpool Street': [32, 14],
  // Hammersmith & City west
  'Royal Oak': [6, 10],
  'Westbourne Park': [3.5, 10],
  'Ladbroke Grove': [1, 10],
  'Latimer Road': [-1, 12],
  'Wood Lane': [-1, 14],
  "Shepherd's Bush Market": [-1, 17],
  'Goldhawk Road': [-1, 18.5],
  'Hammersmith (H&C)': [-1, 20],
  // Circle west side
  Bayswater: [8, 13],
  'Notting Hill Gate': [8, 16],
  'High Street Kensington': [8, 19],
  'Gloucester Road': [8, 22],
  // Central
  'North Acton': [-5, 14],
  'East Acton': [-3, 16],
  'White City': [1, 16],
  "Shepherd's Bush": [3.5, 16],
  'Holland Park': [6, 16],
  Queensway: [10, 16],
  'Lancaster Gate': [12, 16],
  'Marble Arch': [14, 16],
  'Bond Street': [16, 16],
  'Oxford Circus': [18, 16],
  'Tottenham Court Road': [22, 16],
  Holborn: [24, 16],
  'Chancery Lane': [26, 16],
  "St Paul's": [28, 16],
  Bank: [30, 16],
  'Bethnal Green': [39, 12],
  // West End
  "Regent's Park": [18, 14],
  'Warren Street': [22, 12],
  'Goodge Street': [22, 14],
  'Russell Square': [24, 13],
  'Hyde Park Corner': [14, 18],
  'Green Park': [16, 18],
  'Piccadilly Circus': [20, 18],
  'Leicester Square': [22, 18],
  'Covent Garden': [24, 18],
  'Charing Cross': [22, 20],
  Knightsbridge: [12, 20],
  // River: Circle and District south side
  'South Kensington': [10, 22],
  'Sloane Square': [13, 22],
  Victoria: [16, 22],
  "St James's Park": [18, 22],
  Westminster: [20, 22],
  Embankment: [22, 22],
  Temple: [25, 22],
  Blackfriars: [27, 22],
  'Mansion House': [28.5, 22],
  'Cannon Street': [31.5, 22],
  Monument: [33, 22],
  'Tower Hill': [35, 20],
  Aldgate: [35, 17],
  // East
  'Aldgate East': [38, 17],
  Whitechapel: [40, 17],
  'Stepney Green': [42, 17],
  'Mile End': [44, 17],
  'Bow Road': [45, 18],
  'Bromley-by-Bow': [46, 19],
  'West Ham': [47, 20],
  Stratford: [47, 14],
  'Canning Town': [44, 23],
  'North Greenwich': [39, 28],
  'Canary Wharf': [36.5, 28],
  'Canada Water': [34, 28],
  Bermondsey: [32, 26],
  'London Bridge': [30, 24],
  Southwark: [26, 24],
  Waterloo: [22, 24],
  // South
  'Lambeth North': [24, 26],
  Borough: [28, 26],
  'Elephant & Castle': [26, 28],
  Kennington: [24, 30],
  'Nine Elms': [22, 30],
  'Battersea Power Station': [18, 30],
  Oval: [22, 32],
  Stockwell: [20, 32],
  Brixton: [22, 34],
  'Clapham North': [18, 34],
  'Clapham Common': [16, 34],
  'Clapham South': [14, 34],
  Pimlico: [18, 24],
  Vauxhall: [20, 26],
  // District west and south-west
  'Turnham Green': [-5.5, 26.5],
  'Stamford Brook': [-4, 25],
  'Ravenscourt Park': [-2.5, 23.5],
  Hammersmith: [-1, 22],
  'Barons Court': [1, 22],
  'West Kensington': [3, 24],
  "Earl's Court": [5, 22],
  'Kensington (Olympia)': [5, 19],
  'West Brompton': [5, 24],
  'Fulham Broadway': [5, 26],
  'Parsons Green': [5, 28],
  'Putney Bridge': [5, 30],
  'East Putney': [5, 32],
};

export const MAP_W = 1000;
export const MAP_H = 700;
const MARGIN = 34;

/** Grid → board units, fitted to the board. */
const FIT = (() => {
  const xs = Object.values(GRID).map(([x]) => x);
  const ys = Object.values(GRID).map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const unit = Math.min((MAP_W - 2 * MARGIN) / (x1 - x0), (MAP_H - 2 * MARGIN) / (y1 - y0));
  return { unit, ox: (MAP_W - (x1 - x0) * unit) / 2 - x0 * unit, oy: (MAP_H - (y1 - y0) * unit) / 2 - y0 * unit };
})();
/** One grid step in board units. */
export const GRID_UNIT = FIT.unit;

export const stationId = (name: string) => name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface Station {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Lines calling here. */
  lines: string[];
}

export interface Link {
  to: string;
  /** Lines running between the two stations. */
  lines: string[];
}

const POS: Record<string, [number, number]> = Object.fromEntries(
  Object.entries(GRID).map(([name, [x, y]]) => [name, [FIT.ox + x * FIT.unit, FIT.oy + y * FIT.unit]]),
);

export const STATIONS: Record<string, Station> = {};
export const LINKS: Record<string, Link[]> = {};
export const LINE_BY_ID: Record<string, LineDef> = Object.fromEntries(LINES.map((l) => [l.id, l]));

for (const line of LINES) {
  for (const run of line.runs) {
    run.forEach((name, i) => {
      const id = stationId(name);
      const pos = POS[name];
      if (!pos) throw new Error(`No position for ${name}`);
      const st = (STATIONS[id] ??= { id, name, x: pos[0], y: pos[1], lines: [] });
      if (!st.lines.includes(line.id)) st.lines.push(line.id);
      if (i === 0) return;
      const prev = stationId(run[i - 1]);
      for (const [a, b] of [
        [prev, id],
        [id, prev],
      ]) {
        const links = (LINKS[a] ??= []);
        const link = links.find((l) => l.to === b);
        if (!link) links.push({ to: b, lines: [line.id] });
        else if (!link.lines.includes(line.id)) link.lines.push(line.id);
      }
    });
  }
}

/** Where a team standing at `at`, having come from `from`, may go next: on, or anywhere at a junction. */
export function nextStops(at: string, from: string | null): Link[] {
  const links = LINKS[at] ?? [];
  // Trains don't reverse between stations: turning back is only allowed at the end of a line.
  if (from === null || links.length === 1) return links;
  return links.filter((l) => l.to !== from);
}

/** Display name, shortened for small screens. */
export const shortName = (name: string) =>
  name.replace(' St Pancras', '').replace('Road', 'Rd').replace('Street', 'St').replace('Square', 'Sq').replace('Court', 'Ct').replace(' (Bakerloo)', ' (Bak)');
