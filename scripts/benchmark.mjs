/** Measured cost of each structure against the simple alternative. Run: npm run bench */
import { MinHeap } from '../src/dsa/MinHeap.js';
import { Quadtree } from '../src/dsa/Quadtree.js';
import { Graph, dijkstra } from '../src/dsa/Graph.js';

const time = (fn, runs = 5) => {
  fn(); // warm up
  const samples = Array.from({ length: runs }, () => { const t = performance.now(); fn(); return performance.now() - t; });
  return samples.sort((a, b) => a - b)[runs >> 1];
};
const ms = (n) => `${n.toFixed(n < 1 ? 3 : 1)} ms`;

const heapRows = [1000, 4000, 16000].map((n) => {
  const items = Array.from({ length: n }, (_, i) => ({ id: `d${i}`, key: Math.random() }));
  const heap = time(() => { const h = new MinHeap(); items.forEach((x) => h.insert(x)); while (h.size) h.extractMin(); }, 3);
  const scan = time(() => {
    const list = [...items];
    while (list.length) {
      let best = 0;
      for (let i = 1; i < list.length; i++) if (list[i].key < list[best].key) best = i;
      list[best] = list[list.length - 1];
      list.pop();
    }
  }, 3);
  return { donations: n, 'min-heap': ms(heap), 'linear scan': ms(scan) };
});
console.log('Process every donation in expiry order');
console.table(heapRows);

const treeRows = [100, 1000, 10000, 50000].map((n) => {
  const tree = new Quadtree({ x: 0, y: 0, w: 100, h: 100 }, 4, 14);
  for (let i = 0; i < n; i++) tree.insert({ id: i, x: Math.random() * 100, y: Math.random() * 100 });
  let tested = 0;
  const queries = 200;
  for (let i = 0; i < queries; i++) tested += tree.queryCircle(Math.random() * 100, Math.random() * 100, 5).stats.pointsTested;
  return { NGOs: n, 'points tested by quadtree': Math.round(tested / queries), 'points tested by full scan': n, share: `${((tested / queries / n) * 100).toFixed(1)}%` };
});
console.log('Average radius query covering under 1% of the map');
console.table(treeRows);

const graphRows = [10, 30, 100].map((side) => {
  const g = new Graph();
  for (let i = 0; i < side * side; i++) g.addNode({ id: `${i}`, x: i % side, y: Math.floor(i / side) });
  const add = (a, b) => { const km = 1 + Math.random(); g.addEdge({ id: `${a}-${b}`, a: `${a}`, b: `${b}`, km, minutes: km }); };
  for (let i = 0; i < side * side; i++) { if (i % side < side - 1) add(i, i + 1); if (i + side < side * side) add(i, i + side); }
  return { junctions: side * side, roads: g.edges.size, 'Dijkstra, all destinations': ms(time(() => dijkstra(g, '0'))) };
});
console.log('Dijkstra on square road grids');
console.table(graphRows);
