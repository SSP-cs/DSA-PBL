import { dijkstra } from './Graph.js';
import { accessNode, routeFrom } from './routing.js';

/**
 * Greedy matching engine.
 *
 * Greedy choice: always serve the donation that expires first (Min-Heap root)
 * and give it the highest-scoring feasible NGO right now, without revisiting
 * earlier decisions. This is fast and easy to explain, but it is a heuristic:
 * it does not guarantee the best total over all donations. A min-cost flow
 * could, at a much higher cost.
 *
 * Per donation, with N NGOs, k shortlisted, and a road graph of V nodes, E edges:
 *   heap peek O(1) + quadtree about O(log N + k) + Dijkstra O((V + E) log V)
 *   + scoring and sorting O(k log k)
 */

/** Points available per criterion. They add up to 100. */
export const WEIGHTS = {
  need: { points: 30, label: 'NGO requirement', help: "Share of the donation covered by the NGO's outstanding need for this category" },
  time: { points: 25, label: 'Delivery time', help: 'Shorter door-to-door time scores higher; 60 minutes or more scores 0' },
  shelf: { points: 20, label: 'Shelf life left', help: 'Share of the remaining shelf life still left on arrival' },
  capacity: { points: 15, label: 'Storage headroom', help: 'Share of total storage still free after accepting this donation' },
  proximity: { points: 10, label: 'Proximity', help: 'Straight-line distance relative to the search radius' },
};

export const HANDLING_MINUTES = 6; // loading at the donor and hand-over at the NGO
export const SAFETY_MINUTES = 15; // food must arrive at least this long before expiry

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/**
 * @param ngoView (id) => { ngo, freeKg, needKg }, both net of reservations
 * @returns best, ranked candidates, rejected NGOs with reasons, and search stats
 */
export function matchDonation({ donation, quadtree, graph, ngoView, now, radiusKm = 4, maxRadiusKm = 15, metric = 'minutes' }) {
  const start = accessNode(graph, donation);
  // A single run gives the shortest route from this donor to every intersection.
  const run = start && dijkstra(graph, start.id, { metric });
  const searches = [];
  let radius = radiusKm;
  let outcome;

  // Widen the search only when the current radius holds no feasible NGO.
  while (true) {
    const { found, stats } = quadtree.queryCircle(donation.x, donation.y, radius, (p) => ngoView(p.id).ngo.active);
    outcome = evaluate(found, radius);
    searches.push({ radius, found: found.length, feasible: outcome.candidates.length, stats });
    if (outcome.candidates.length || radius >= maxRadiusKm) break;
    radius = Math.min(maxRadiusKm, radius * 1.6);
  }

  return { ...outcome, best: outcome.candidates[0] ?? null, searches, radius, donation, evaluatedAt: now };

  function evaluate(found, searchRadius) {
    const candidates = [];
    const rejected = [];
    const minutesLeft = (donation.expiresAt - now) / 60000;

    for (const hit of found) {
      const { ngo, freeKg, needKg } = ngoView(hit.id);
      const info = { ngo, freeKg, needKg, straightKm: hit.distance };
      const reject = (stage, reason) => rejected.push({ ...info, stage, reason });

      // Hard constraints, cheapest first. Failing any one rules the NGO out.
      if (donation.declinedNgoIds?.includes(ngo.id)) { reject('declined', 'Declined by the coordinator'); continue; }
      if (!ngo.accepts.includes(donation.category)) { reject('category', `Does not accept ${donation.category.toLowerCase()}`); continue; }
      if (needKg <= 0) { reject('need', `Has no outstanding need for ${donation.category.toLowerCase()}`); continue; }
      if (freeKg < donation.quantity) { reject('capacity', `Only ${round1(freeKg)} kg free, needs ${donation.quantity} kg`); continue; }
      info.route = run && routeFrom(graph, run, donation, ngo);
      if (!info.route) { reject('route', 'No open road reaches this NGO'); continue; }
      info.etaMinutes = info.route.minutes + HANDLING_MINUTES;
      info.spareMinutes = minutesLeft - info.etaMinutes;
      if (info.spareMinutes < SAFETY_MINUTES) {
        reject('expiry', `Takes ${Math.round(info.etaMinutes)} min; food expires in ${Math.max(0, Math.round(minutesLeft))} min (${SAFETY_MINUTES} min safety margin)`);
        continue;
      }

      // Soft criteria, each scaled to 0..1 and then weighted.
      const factors = {
        need: clamp01(needKg / donation.quantity),
        time: clamp01(1 - info.etaMinutes / 60),
        shelf: clamp01(info.spareMinutes / minutesLeft),
        capacity: clamp01((freeKg - donation.quantity) / ngo.capacity),
        proximity: clamp01(1 - hit.distance / searchRadius),
      };
      const parts = Object.fromEntries(Object.entries(factors).map(([k, f]) => [k, f * WEIGHTS[k].points]));
      const score = Object.values(parts).reduce((a, b) => a + b, 0);
      candidates.push({ ...info, factors, parts, score });
    }

    // Ties go to the faster delivery.
    candidates.sort((a, b) => b.score - a.score || a.etaMinutes - b.etaMinutes);
    return { candidates, rejected };
  }
}

const round1 = (n) => Math.round(n * 10) / 10;
