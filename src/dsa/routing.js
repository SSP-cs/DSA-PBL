import { buildPath, dijkstra } from './Graph.js';
import { ACCESS_SPEED_KMH, crossesRiver } from '../data/city.js';

/**
 * Donors and NGOs do not sit exactly on an intersection, so each one joins the
 * road network at its nearest intersection on the same bank of the river. The
 * short link is a real part of the route and is counted in distance and time.
 * Linear scan, O(V).
 */
export function accessNode(graph, place) {
  let best = null;
  for (const node of graph.nodes.values()) {
    const km = Math.hypot(node.x - place.x, node.y - place.y);
    if ((!best || km < best.km) && !crossesRiver(place, node)) best = { id: node.id, km };
  }
  return best;
}

const accessLeg = (from, to, km) => ({ from, to, km, minutes: (km / ACCESS_SPEED_KMH) * 60, access: true });

/**
 * Turn a finished Dijkstra run into a drivable door-to-door route.
 * `legs` drive the animation, so the vehicle can only follow the real path.
 */
export function routeFrom(graph, run, origin, destination) {
  const start = accessNode(graph, origin);
  const end = accessNode(graph, destination);
  if (!start || !end) return null;
  const path = buildPath(run, end.id);
  if (!path) return null;

  const point = (p) => ({ x: p.x, y: p.y });
  const at = (id) => point(graph.nodes.get(id));
  const legs = [accessLeg(point(origin), at(start.id), start.km)];
  path.edges.forEach((edgeId, i) => {
    const edge = graph.edges.get(edgeId);
    legs.push({ from: at(path.nodes[i]), to: at(path.nodes[i + 1]), km: edge.km, minutes: edge.minutes, edgeId });
  });
  legs.push(accessLeg(at(end.id), point(destination), end.km));

  const sum = (key) => legs.reduce((s, l) => s + l[key], 0);
  return { nodes: path.nodes, edges: path.edges, legs, km: sum('km'), minutes: sum('minutes') };
}

/** One donor to one destination. */
export function findRoute(graph, origin, destination, metric = 'minutes') {
  const start = accessNode(graph, origin);
  return start && routeFrom(graph, dijkstra(graph, start.id, { metric }), origin, destination);
}
