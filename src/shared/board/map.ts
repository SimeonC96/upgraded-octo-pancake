/**
 * The board: the London Underground's Zones 1–2 (plus a few 2/3 boundary ends), drawn as our own
 * diagram from real station names and connections. Each line is listed as runs of adjacent stations;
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

/** Approximate real positions (latitude, longitude); the board spreads the centre out from these. */
const LATLNG: Record<string, [number, number]> = {
  'Baker Street': [51.5226, -0.1571],
  Marylebone: [51.5225, -0.1631],
  'Edgware Road (Bakerloo)': [51.5203, -0.1701],
  'Edgware Road': [51.5199, -0.1679],
  Paddington: [51.5154, -0.1755],
  'Great Portland Street': [51.5238, -0.1439],
  'Euston Square': [51.5258, -0.1359],
  Euston: [51.5282, -0.1337],
  "King's Cross St Pancras": [51.5308, -0.1238],
  'Warren Street': [51.5247, -0.1384],
  'Goodge Street': [51.5205, -0.1347],
  "Regent's Park": [51.5234, -0.1466],
  'Oxford Circus': [51.5152, -0.1415],
  'Bond Street': [51.5142, -0.1494],
  'Marble Arch': [51.5136, -0.1586],
  'Lancaster Gate': [51.5119, -0.1756],
  Queensway: [51.5107, -0.1871],
  Bayswater: [51.5121, -0.1879],
  'Notting Hill Gate': [51.5094, -0.1967],
  'High Street Kensington': [51.5009, -0.1925],
  'Gloucester Road': [51.4945, -0.1829],
  'South Kensington': [51.4941, -0.1738],
  Knightsbridge: [51.5015, -0.1607],
  'Hyde Park Corner': [51.5027, -0.1527],
  'Green Park': [51.5067, -0.1428],
  'Piccadilly Circus': [51.5098, -0.1342],
  'Leicester Square': [51.5113, -0.1281],
  'Covent Garden': [51.5129, -0.1243],
  'Tottenham Court Road': [51.5165, -0.131],
  Holborn: [51.5174, -0.1201],
  'Russell Square': [51.523, -0.1244],
  'Chancery Lane': [51.5185, -0.1111],
  "St Paul's": [51.5146, -0.0973],
  Bank: [51.5133, -0.0886],
  Monument: [51.5108, -0.0863],
  'Liverpool Street': [51.5178, -0.0823],
  Moorgate: [51.5186, -0.0886],
  'Old Street': [51.5263, -0.0873],
  Angel: [51.5322, -0.1058],
  Barbican: [51.5204, -0.0979],
  Farringdon: [51.5203, -0.1053],
  Aldgate: [51.5143, -0.0755],
  'Aldgate East': [51.5154, -0.0726],
  'Tower Hill': [51.5098, -0.0766],
  'Cannon Street': [51.5113, -0.0904],
  'Mansion House': [51.5122, -0.094],
  Blackfriars: [51.512, -0.1031],
  Temple: [51.5111, -0.1141],
  Embankment: [51.5074, -0.1223],
  'Charing Cross': [51.508, -0.1247],
  Westminster: [51.501, -0.1254],
  "St James's Park": [51.4994, -0.1335],
  Victoria: [51.4965, -0.1447],
  'Sloane Square': [51.4924, -0.1565],
  Pimlico: [51.4893, -0.1334],
  Vauxhall: [51.4861, -0.1253],
  Waterloo: [51.5036, -0.1143],
  'Lambeth North': [51.4991, -0.1115],
  'Elephant & Castle': [51.4943, -0.1001],
  Kennington: [51.4884, -0.1053],
  Borough: [51.5011, -0.0943],
  'London Bridge': [51.5052, -0.0864],
  Southwark: [51.5041, -0.1052],
  'Nine Elms': [51.48, -0.1287],
  'Battersea Power Station': [51.4794, -0.1415],
  Whitechapel: [51.5195, -0.0597],
  "Earl's Court": [51.492, -0.1934],
  'Kensal Green': [51.5306, -0.225],
  "Queen's Park": [51.5341, -0.2047],
  'Kilburn Park': [51.5351, -0.1939],
  'Maida Vale': [51.5298, -0.1854],
  'Warwick Avenue': [51.5235, -0.1835],
  'Royal Oak': [51.519, -0.188],
  'Westbourne Park': [51.521, -0.2011],
  'Ladbroke Grove': [51.5172, -0.2107],
  'Latimer Road': [51.5139, -0.2172],
  'Wood Lane': [51.5098, -0.2244],
  "Shepherd's Bush Market": [51.5058, -0.2265],
  'Goldhawk Road': [51.5018, -0.2267],
  'Hammersmith (H&C)': [51.4936, -0.2251],
  Hammersmith: [51.4923, -0.2229],
  'Ravenscourt Park': [51.4942, -0.2359],
  'Stamford Brook': [51.495, -0.2459],
  'Turnham Green': [51.4951, -0.2547],
  'Barons Court': [51.4905, -0.2139],
  'West Kensington': [51.4904, -0.2065],
  'Kensington (Olympia)': [51.4983, -0.2106],
  'West Brompton': [51.4872, -0.1953],
  'Fulham Broadway': [51.4804, -0.195],
  'Parsons Green': [51.4753, -0.2011],
  'Putney Bridge': [51.4682, -0.2089],
  'East Putney': [51.459, -0.211],
  'Holland Park': [51.5075, -0.206],
  "Shepherd's Bush": [51.5046, -0.2187],
  'White City': [51.512, -0.2239],
  'East Acton': [51.5168, -0.2474],
  'North Acton': [51.5237, -0.2597],
  'Bethnal Green': [51.527, -0.0549],
  'Mile End': [51.5249, -0.0332],
  Stratford: [51.5416, -0.0033],
  'Stepney Green': [51.5216, -0.0465],
  'Bow Road': [51.5269, -0.0247],
  'Bromley-by-Bow': [51.5248, -0.0119],
  'West Ham': [51.528, 0.0056],
  'Canning Town': [51.5147, 0.0082],
  'North Greenwich': [51.5005, 0.0039],
  'Canary Wharf': [51.5036, -0.0187],
  'Canada Water': [51.4982, -0.0502],
  Bermondsey: [51.4979, -0.0637],
  Kilburn: [51.5472, -0.2047],
  'West Hampstead': [51.5469, -0.1906],
  'Finchley Road': [51.5472, -0.1803],
  'Swiss Cottage': [51.5432, -0.1747],
  "St John's Wood": [51.5347, -0.174],
  Hampstead: [51.5568, -0.178],
  'Belsize Park': [51.5504, -0.1642],
  'Chalk Farm': [51.5441, -0.1538],
  'Camden Town': [51.5392, -0.1426],
  'Mornington Crescent': [51.5342, -0.1387],
  Archway: [51.5653, -0.1353],
  'Tufnell Park': [51.5567, -0.1374],
  'Kentish Town': [51.5507, -0.1402],
  'Caledonian Road': [51.5481, -0.1188],
  'Holloway Road': [51.5526, -0.1132],
  Arsenal: [51.5586, -0.1059],
  'Finsbury Park': [51.5642, -0.1065],
  'Manor House': [51.5712, -0.0958],
  'Highbury & Islington': [51.546, -0.104],
  Oval: [51.4819, -0.1126],
  Stockwell: [51.4723, -0.1229],
  'Clapham North': [51.4649, -0.1299],
  'Clapham Common': [51.4618, -0.1384],
  'Clapham South': [51.4527, -0.148],
  Brixton: [51.4627, -0.1145],
};

export const MAP_W = 1000;
export const MAP_H = 700;
const MARGIN = 30;
/** Below 1 spreads the crowded centre out and pulls the suburbs in, like a schematic map. */
const SPREAD = 0.55;
const CENTRE: [number, number] = [51.511, -0.125];
/** Closest two stations may sit, in board units. */
const MIN_GAP = 18;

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

function project(): Record<string, [number, number]> {
  const cos = Math.cos((CENTRE[0] * Math.PI) / 180);
  const raw = Object.entries(LATLNG).map(([name, [lat, lng]]) => {
    const x = (lng - CENTRE[1]) * cos;
    const y = CENTRE[0] - lat;
    return [name, x, y] as const;
  });
  const maxR = Math.max(...raw.map(([, x, y]) => Math.hypot(x, y)));
  const spread = raw.map(([name, x, y]) => {
    const r = Math.hypot(x, y);
    const k = r ? (maxR * (r / maxR) ** SPREAD) / r : 0;
    return [name, x * k, y * k] as const;
  });
  const xs = spread.map(([, x]) => x);
  const ys = spread.map(([, , y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((MAP_W - 2 * MARGIN) / (x1 - x0), (MAP_H - 2 * MARGIN) / (y1 - y0));
  const ox = (MAP_W - (x1 - x0) * s) / 2;
  const oy = (MAP_H - (y1 - y0) * s) / 2;
  const pts = spread.map(([name, x, y]) => [name, ox + (x - x0) * s, oy + (y - y0) * s] as [string, number, number]);
  // Real neighbours can be metres apart; push any pair closer than MIN_GAP apart so dots and labels stay readable.
  for (let pass = 0; pass < 60; pass++) {
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j][1] - pts[i][1];
        const dy = pts[j][2] - pts[i][2];
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= MIN_GAP) continue;
        const push = (MIN_GAP - d) / 2;
        pts[i][1] -= (dx / d) * push;
        pts[i][2] -= (dy / d) * push;
        pts[j][1] += (dx / d) * push;
        pts[j][2] += (dy / d) * push;
      }
  }
  return Object.fromEntries(pts.map(([name, x, y]) => [name, [Math.round(x), Math.round(y)]]));
}

const POS = project();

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
