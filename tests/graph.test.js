import test from 'node:test';
import assert from 'node:assert/strict';
import { Graph, buildPath, dijkstra } from '../src/dsa/Graph.js';
import { findRoute } from '../src/dsa/routing.js';
import { buildCity, crossesRiver } from '../src/data/city.js';

function sample() {
  const g = new Graph();
  ['A', 'B', 'C', 'D', 'E'].forEach((id) => g.addNode({ id, x: 0, y: 0 }));
  const edge = (a, b, km) => g.addEdge({ id: a + b, a, b, km, minutes: km });
  edge('A', 'B', 4); edge('A', 'C', 1); edge('C', 'B', 2); edge('B', 'D', 5); edge('C', 'D', 8);
  return g; // E is isolated
}

/** Independent reference algorithm: Bellman-Ford. */
function bellmanFord(g, source, metric) {
  const dist = new Map([...g.nodes.keys()].map((id) => [id, Infinity]));
  dist.set(source, 0);
  for (let i = 0; i < g.nodes.size; i++) {
    for (const e of g.edges.values()) {
      if (e.blocked) continue;
      dist.set(e.b, Math.min(dist.get(e.b), dist.get(e.a) + e[metric]));
      dist.set(e.a, Math.min(dist.get(e.a), dist.get(e.b) + e[metric]));
    }
  }
  return dist;
}

const sameDistance = (a, b) => a === b || Math.abs(a - b) < 1e-9;

test('dijkstra: finds the known shortest path A-C-B-D with cost 8', () => {
  const path = buildPath(dijkstra(sample(), 'A', { metric: 'km' }), 'D');
  assert.deepEqual(path.nodes, ['A', 'C', 'B', 'D']);
  assert.equal(path.cost, 8);
});

test('dijkstra: source equals target, and unreachable nodes', () => {
  const run = dijkstra(sample(), 'A');
  assert.deepEqual(buildPath(run, 'A'), { nodes: ['A'], edges: [], cost: 0 });
  assert.equal(buildPath(run, 'E'), null);
});

test('dijkstra: blocked roads are avoided', () => {
  const g = sample();
  g.setBlocked('CB', true);
  const path = buildPath(dijkstra(g, 'A', { metric: 'km' }), 'D');
  assert.equal(path.cost, 9);
  assert.ok(!path.edges.includes('CB'));
});

test('dijkstra: negative weights are refused', () => {
  const g = sample();
  assert.throws(() => g.addEdge({ id: 'bad', a: 'A', b: 'D', km: -1, minutes: 1 }), /non-negative/);
});

test('dijkstra: matches Bellman-Ford from every junction, with random closures', () => {
  for (const metric of ['km', 'minutes']) {
    const g = buildCity();
    for (const id of g.nodes.keys()) {
      for (const e of g.edges.values()) e.blocked = Math.random() < 0.2;
      const { dist } = dijkstra(g, id, { metric });
      const expected = bellmanFord(g, id, metric);
      for (const n of g.nodes.keys()) assert.ok(sameDistance(dist.get(n), expected.get(n)), `${id} to ${n}`);
    }
  }
});

test('city: every junction is reachable and only bridges cross the river', () => {
  const g = buildCity();
  assert.ok([...dijkstra(g, 'J1').dist.values()].every(Number.isFinite));
  for (const e of g.edges.values()) {
    assert.equal(crossesRiver(g.nodes.get(e.a), g.nodes.get(e.b)), e.kind === 'bridge', e.id);
  }
});

test('route: legs join up door to door and add up to the reported totals', () => {
  const g = buildCity();
  const from = { x: 4.35, y: 3.05 };
  const to = { x: 6.55, y: 3.7 };
  const route = findRoute(g, from, to);
  assert.deepEqual([route.legs[0].from, route.legs.at(-1).to], [from, to]);
  route.legs.slice(1).forEach((leg, i) => assert.deepEqual(leg.from, route.legs[i].to));
  assert.ok(sameDistance(route.km, route.legs.reduce((s, l) => s + l.km, 0)));
  assert.ok(route.km > Math.hypot(2.2, 0.65) * 1.5, 'the river forces a real detour');
});

test('route: closing all three bridges makes the other bank unreachable', () => {
  const g = buildCity();
  for (const e of g.edges.values()) if (e.kind === 'bridge') e.blocked = true;
  assert.equal(findRoute(g, { x: 4.35, y: 3.05 }, { x: 6.55, y: 3.7 }), null);
});
