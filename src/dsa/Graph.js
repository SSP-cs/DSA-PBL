import { MinHeap } from './MinHeap.js';

/**
 * Graph: weighted, undirected road network stored as an adjacency list.
 *
 * Nodes are intersections, edges are roads. Each road has a length and a speed,
 * so the same graph can be optimised for distance or for travel time.
 * An adjacency list needs O(V + E) space; a matrix would need O(V^2), which is
 * wasteful because an intersection only joins a handful of roads.
 */
export class Graph {
  constructor() {
    this.nodes = new Map(); // id -> { id, x, y }
    this.edges = new Map(); // edgeId -> { id, a, b, km, minutes, blocked, ... }
    this.adjacency = new Map(); // id -> [edgeId]
  }

  addNode(node) {
    this.nodes.set(node.id, node);
    if (!this.adjacency.has(node.id)) this.adjacency.set(node.id, []);
  }

  addEdge(edge) {
    if (!this.nodes.has(edge.a) || !this.nodes.has(edge.b)) throw new Error(`Edge ${edge.id} has an unknown endpoint`);
    if (edge.km < 0 || edge.minutes < 0) throw new Error('Dijkstra needs non-negative edge weights');
    this.edges.set(edge.id, { blocked: false, ...edge });
    this.adjacency.get(edge.a).push(edge.id);
    this.adjacency.get(edge.b).push(edge.id);
  }

  setBlocked(edgeId, blocked) {
    this.edges.get(edgeId).blocked = blocked;
  }

  /** Open roads leaving a node. */
  *neighbours(id) {
    for (const edgeId of this.adjacency.get(id)) {
      const edge = this.edges.get(edgeId);
      if (!edge.blocked) yield { edge, to: edge.a === id ? edge.b : edge.a };
    }
  }
}

/**
 * Dijkstra's single-source shortest paths, written from scratch on our MinHeap.
 *
 *   1. dist[source] = 0, everything else infinity.
 *   2. Extract the unsettled node with the smallest distance. Weights are never
 *      negative, so that distance is final.
 *   3. Relax its open roads: if going through it is shorter, update the
 *      neighbour's distance and decrease its key in the heap.
 *   4. Repeat until the heap is empty, or the target is settled.
 *
 * Time O((V + E) log V), space O(V). One run from a donor yields the cost to
 * every NGO, so the matcher does not need one run per candidate.
 *
 * @param metric 'minutes' or 'km'
 * @param trace  record every settle/relax for the DSA Lab
 */
export function dijkstra(graph, source, { target = null, metric = 'minutes', trace = false } = {}) {
  const dist = new Map();
  const prev = new Map(); // node -> { from, edgeId }
  const settled = new Set();
  const steps = [];
  const queue = new MinHeap((n) => n.d, (n) => n.id);

  for (const id of graph.nodes.keys()) dist.set(id, Infinity);
  dist.set(source, 0);
  queue.insert({ id: source, d: 0 });

  while (queue.size) {
    const { id } = queue.extractMin();
    settled.add(id);
    const relaxed = [];

    if (id !== target) {
      for (const { edge, to } of graph.neighbours(id)) {
        if (settled.has(to)) continue;
        const candidate = dist.get(id) + edge[metric];
        if (candidate < dist.get(to)) {
          relaxed.push({ to, edgeId: edge.id, from: dist.get(to), cost: candidate });
          dist.set(to, candidate);
          prev.set(to, { from: id, edgeId: edge.id });
          if (queue.has(to)) queue.update({ id: to, d: candidate });
          else queue.insert({ id: to, d: candidate });
        }
      }
    }

    if (trace) {
      steps.push({
        node: id,
        relaxed,
        settled: new Set(settled),
        dist: new Map(dist),
        prev: new Map(prev),
        queue: queue.toSortedArray(),
      });
    }
    if (id === target) break;
  }

  return { source, dist, prev, settled, steps };
}

/** Walk the predecessor links back from target to source. Null if unreachable. */
export function buildPath(result, target) {
  if (!Number.isFinite(result.dist.get(target) ?? Infinity)) return null;
  const nodes = [target];
  const edges = [];
  let at = target;
  while (at !== result.source) {
    const step = result.prev.get(at);
    edges.push(step.edgeId);
    nodes.push(step.from);
    at = step.from;
  }
  return { nodes: nodes.reverse(), edges: edges.reverse(), cost: result.dist.get(target) };
}
