import { Graph } from '../dsa/Graph.js';

/**
 * SIMULATED DATA. "Greenfield City" is fictional. Coordinates are kilometres on
 * a flat 12 x 8 km local grid (x grows east, y grows south).
 */
export const CITY = { name: 'Greenfield City', width: 12, height: 8 };
export const BOUNDS = { x: 0, y: 0, w: CITY.width, h: CITY.height };
export const ACCESS_SPEED_KMH = 15;

/** Centre line of the river. Only bridges cross it. */
export const RIVER = [
  [5.0, 0], [5.45, 1.2], [5.1, 2.6], [4.95, 3.6], [5.5, 4.8], [6.05, 6.0], [5.9, 7.0], [6.2, 8],
].map(([x, y]) => ({ x, y }));

export const PARKS = [
  { name: 'Orchard Park', x: 1.05, y: 2.3, w: 1.0, h: 0.85 },
  { name: 'Mill Green', x: 10.1, y: 5.0, w: 0.95, h: 0.8 },
  { name: 'East Common', x: 9.95, y: 0.95, w: 1.05, h: 0.85 },
];

// Rows run north to south. Columns 0-2 are the west bank, 3-6 the east bank.
const GRID = [
  [[0.7, 0.6], [2.2, 0.7], [3.8, 0.6], [6.7, 0.7], [8.3, 0.6], [9.8, 0.7], [11.3, 0.6]],
  [[0.8, 2.0], [2.3, 1.9], [3.9, 1.9], [6.5, 1.8], [8.1, 2.0], [9.7, 1.9], [11.2, 2.1]],
  [[0.6, 3.4], [2.3, 3.4], [3.8, 3.3], [6.4, 3.2], [8.2, 3.3], [9.9, 3.4], [11.4, 3.3]],
  [[0.8, 4.7], [2.2, 4.6], [4.0, 4.7], [6.9, 4.6], [8.3, 4.7], [9.8, 4.7], [11.2, 4.8]],
  [[0.7, 6.1], [2.4, 6.0], [4.2, 6.0], [7.2, 6.0], [8.4, 6.0], [9.9, 6.1], [11.3, 6.0]],
  [[0.8, 7.4], [2.3, 7.3], [4.1, 7.4], [7.1, 7.3], [8.6, 7.4], [10.0, 7.3], [11.2, 7.4]],
];
const nodeId = (r, c) => `J${r * 7 + c + 1}`;

const SPEED = { main: 40, street: 24, bridge: 30 }; // km/h
const MAIN_ROWS = [1, 3];
const MAIN_COLS = [1, 4];
const BRIDGES = { 1: 'North Bridge', 3: 'Central Bridge', 5: 'South Bridge' };
const MISSING = new Set(['J1-J2', 'J19-J20', 'J29-J30', 'J13-J20', 'J24-J31', 'J35-J42']);
const DIAGONALS = [['J15', 'J23'], ['J5', 'J13'], ['J26', 'J34'], ['J10', 'J16']];

/** Build the road network. Same input every time, so the city never changes. */
export function buildCity() {
  const graph = new Graph();
  GRID.forEach((row, r) => row.forEach(([x, y], c) => graph.addNode({ id: nodeId(r, c), x, y })));

  const road = (a, b, kind, name) => {
    const id = `${a}-${b}`;
    if (MISSING.has(id)) return;
    const p = graph.nodes.get(a);
    const q = graph.nodes.get(b);
    const km = Math.hypot(p.x - q.x, p.y - q.y);
    graph.addEdge({ id, a, b, kind, name, km, minutes: (km / SPEED[kind]) * 60 });
  };

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      if (c === 2) {
        if (BRIDGES[r]) road(nodeId(r, 2), nodeId(r, 3), 'bridge', BRIDGES[r]);
      } else if (c < 6) {
        road(nodeId(r, c), nodeId(r, c + 1), MAIN_ROWS.includes(r) ? 'main' : 'street');
      }
      if (r < 5) road(nodeId(r, c), nodeId(r + 1, c), MAIN_COLS.includes(c) ? 'main' : 'street');
    }
  }
  DIAGONALS.forEach(([a, b]) => road(a, b, 'street'));
  return graph;
}

export function crossesRiver(p, q) {
  for (let i = 0; i < RIVER.length - 1; i++) if (segmentsCross(p, q, RIVER[i], RIVER[i + 1])) return true;
  return false;
}

function segmentsCross(a, b, c, d) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}
