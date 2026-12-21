import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, STORAGE_KEY } from '../src/store/engine.js';
import { computeMetrics } from '../src/store/metrics.js';
import { WEIGHTS } from '../src/dsa/matching.js';

const MIN = 60e3;

function setup() {
  const clock = { t: new Date(2026, 0, 15, 12).getTime() };
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const engine = new Engine({ storage, now: () => clock.t });
  const add = (patch = {}) => engine.addDonation({
    donorId: 'R-1', title: 'Test food', category: 'Cooked meals', quantity: 10, x: 4.35, y: 3.05,
    preparedAt: clock.t - 60 * MIN, expiresAt: clock.t + 180 * MIN, ...patch,
  });
  return { engine, clock, storage, data, add };
}
const reasonFor = (match, name) => match.rejected.find((r) => r.ngo.name === name)?.stage;

test('queue: a new donation with the earliest expiry becomes the heap root', () => {
  const { engine, clock, add } = setup();
  const before = engine.heap.peek().id;
  const { donation } = add({ expiresAt: clock.t + 40 * MIN });
  assert.notEqual(engine.heap.peek().id, before);
  assert.equal(engine.heap.peek().id, donation.id);
  const order = engine.heap.toSortedArray().map((d) => d.expiresAt);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('queue: cancelling removes from the heap and is final', () => {
  const { engine, add } = setup();
  const { donation } = add();
  assert.ok(engine.cancelDonation(donation.id).ok);
  assert.equal(engine.heap.has(donation.id), false);
  assert.equal(engine.cancelDonation(donation.id).ok, false);
  assert.equal(engine.requeueDonation(donation.id).ok, false);
});

test('queue: hold sets a donation aside, requeue returns it', () => {
  const { engine } = setup();
  const top = engine.heap.peek().id;
  engine.holdDonation(top);
  assert.notEqual(engine.heap.peek().id, top);
  engine.requeueDonation(top);
  assert.equal(engine.heap.peek().id, top);
});

test('queue: expired donations leave the heap on the next tick', () => {
  const { engine, clock, add } = setup();
  const { donation } = add({ expiresAt: clock.t + 5 * MIN });
  clock.t += 6 * MIN;
  assert.ok(engine.tick());
  assert.equal(engine.donation(donation.id).status, 'expired');
  assert.equal(engine.heap.has(donation.id), false);
});

test('validation: bad donations are refused with a message per field', () => {
  const { engine, clock, add } = setup();
  const size = engine.heap.size;
  const { errors } = add({ donorId: 'nope', title: ' ', category: 'Bricks', quantity: -3, x: 99, y: '', expiresAt: clock.t - MIN });
  assert.deepEqual(Object.keys(errors).sort(), ['category', 'donorId', 'expiresAt', 'quantity', 'title', 'x', 'y']);
  assert.ok(add({ preparedAt: clock.t + 60 * MIN }).errors.preparedAt);
  assert.ok(add({ preparedAt: NaN, expiresAt: NaN }).errors.expiresAt);
  assert.equal(engine.heap.size, size);
});

test('validation: donor and NGO forms', () => {
  const { engine } = setup();
  assert.deepEqual(Object.keys(engine.registerDonor({ name: 'Spice Route Kitchen', contact: '', x: 1, y: 1 }).errors).sort(), ['contact', 'name']);
  assert.ok(engine.registerDonor({ name: 'New Cafe', contact: 'A', x: 1, y: 1 }).ok);
  const bad = engine.saveNgo({ name: '', accepts: [], capacity: 0, x: -1, y: 1 });
  assert.deepEqual(Object.keys(bad.errors).sort(), ['accepts', 'capacity', 'name', 'x']);
});

test('matching: a nearer NGO without capacity loses to a farther one with it', () => {
  const { engine } = setup();
  const match = engine.recommend(); // 32 kg cooked meals from Spice Route Kitchen
  assert.equal(match.donation.quantity, 32);
  assert.equal(reasonFor(match, 'Evergreen Senior Care'), 'capacity');
  const evergreen = match.rejected.find((r) => r.ngo.name === 'Evergreen Senior Care');
  assert.ok(evergreen.straightKm < match.best.straightKm);
});

test('matching: category, inactivity and need rules', () => {
  const { engine } = setup();
  const match = engine.recommend();
  assert.equal(reasonFor(match, 'Hope Harbour Foundation'), 'category');
  match.candidates.forEach((c) => assert.ok(c.ngo.accepts.includes('Cooked meals') && c.freeKg >= 32 && c.needKg > 0));

  engine.toggleNgo(match.best.ngo.id);
  const after = engine.recommend();
  assert.ok(![...after.candidates, ...after.rejected].some((c) => c.ngo.id === match.best.ngo.id));

  after.best.ngo.needs['Cooked meals'] = 0;
  assert.equal(reasonFor(engine.recommend(), after.best.ngo.name), 'need');
});

test('matching: NGOs that cannot be reached before expiry are rejected', () => {
  const { engine, clock, add } = setup();
  add({ expiresAt: clock.t + 33 * MIN });
  const match = engine.recommend();
  assert.ok(match.rejected.some((r) => r.stage === 'expiry'));
  match.candidates.forEach((c) => assert.ok(c.etaMinutes + 15 <= 33));
  const { donation } = add({ expiresAt: clock.t + 10 * MIN });
  assert.equal(engine.recommend(donation).best, null);
});

test('matching: scores are the sum of weighted parts, sorted, and weights total 100', () => {
  const { engine } = setup();
  assert.equal(Object.values(WEIGHTS).reduce((s, w) => s + w.points, 0), 100);
  const { candidates } = engine.recommend();
  candidates.forEach((c, i) => {
    assert.ok(Math.abs(c.score - Object.values(c.parts).reduce((a, b) => a + b)) < 1e-9);
    assert.ok(c.score >= 0 && c.score <= 100);
    if (i) assert.ok(candidates[i - 1].score >= c.score);
  });
});

test('matching: the search widens when nobody nearby fits', () => {
  const { engine } = setup();
  engine.updateSettings({ radiusKm: 1 });
  const match = engine.recommend();
  assert.ok(match.searches.length > 1);
  assert.ok(match.best);
});

test('matching: declining moves on to the next candidate, and can be undone', () => {
  const { engine } = setup();
  const first = engine.recommend();
  engine.declineMatch(first.donation.id, first.best.ngo.id);
  const second = engine.recommend();
  assert.equal(second.best.ngo.id, first.candidates[1].ngo.id);
  assert.equal(reasonFor(second, first.best.ngo.name), 'declined');
  engine.clearDeclines(first.donation.id);
  assert.equal(engine.recommend().best.ngo.id, first.best.ngo.id);
});

test('matching: only the heap root can be matched, and only to a feasible NGO', () => {
  const { engine } = setup();
  const [top, second] = engine.heap.toSortedArray();
  assert.equal(engine.confirmMatch(second.id, 'N-1').ok, false);
  assert.equal(engine.confirmMatch(top.id, 'N-4').ok, false);
});

test('capacity: food on its way is reserved, so an NGO is never overfilled', () => {
  const { engine } = setup();
  while (engine.heap.size) {
    const match = engine.recommend();
    if (match.best) assert.ok(engine.confirmMatch(match.donation.id, match.best.ngo.id).ok);
    else engine.holdDonation(match.donation.id);
    engine.state.ngos.forEach((n) => assert.ok(engine.freeCapacity(n) >= 0, n.name));
  }
});

test('end to end: match, dispatch, drive the Dijkstra route, deliver, update totals', () => {
  const { engine, clock } = setup();
  const before = computeMetrics(engine, clock.t);
  const { donation, best } = engine.recommend();
  const stored = best.ngo.stored;
  const need = best.ngo.needs['Cooked meals'];
  const { delivery } = engine.confirmMatch(donation.id, best.ngo.id);
  assert.equal(donation.status, 'matched');
  assert.equal(engine.heap.has(donation.id), false);
  assert.ok(engine.dispatch(delivery.id).ok);
  assert.equal(engine.dispatch(delivery.id).ok, false);
  assert.equal(donation.status, 'in_transit');
  assert.equal(engine.cancelDonation(donation.id).ok, false);

  // Sample the vehicle through the trip: always on a leg of the route, never backwards.
  let lastKm = 0;
  while (!engine.progress(delivery).done) {
    const { spot, km } = engine.progress(delivery);
    const onRoute = delivery.route.legs.some((l) => {
      const len = Math.hypot(l.to.x - l.from.x, l.to.y - l.from.y);
      return Math.abs(Math.hypot(spot.x - l.from.x, spot.y - l.from.y) + Math.hypot(spot.x - l.to.x, spot.y - l.to.y) - len) < 1e-6;
    });
    assert.ok(onRoute && km >= lastKm);
    lastKm = km;
    clock.t += 200;
  }
  const end = engine.progress(delivery);
  assert.ok(Math.abs(end.spot.x - best.ngo.x) < 1e-9 && Math.abs(end.km - delivery.route.km) < 1e-9);

  engine.tick();
  assert.equal(donation.status, 'delivered');
  assert.equal(best.ngo.stored, stored + 32);
  assert.equal(best.ngo.needs['Cooked meals'], Math.max(0, need - 32));
  const after = computeMetrics(engine, clock.t);
  assert.equal(after.deliveredKg, before.deliveredKg + 32);
  assert.equal(after.meals, before.meals + 64);
  assert.equal(after.availableKg, before.availableKg - 32);
});

test('delivery: undoing a match frees the space and requeues the food', () => {
  const { engine } = setup();
  const { donation, best } = engine.recommend();
  const free = engine.freeCapacity(best.ngo);
  const { delivery } = engine.confirmMatch(donation.id, best.ngo.id);
  assert.equal(engine.freeCapacity(best.ngo), free - 32);
  engine.unassign(delivery.id);
  assert.equal(engine.freeCapacity(best.ngo), free);
  assert.equal(engine.heap.peek().id, donation.id);
});

test('delivery: late dispatch is refused, and undispatched food expires', () => {
  const { engine, clock } = setup();
  const delivery = engine.state.deliveries.find((d) => d.status === 'assigned');
  const donation = engine.donation(delivery.donationId);
  clock.t = donation.expiresAt - 20 * MIN;
  assert.equal(engine.dispatch(delivery.id).ok, false);
  clock.t = donation.expiresAt + 1;
  engine.tick();
  assert.equal(donation.status, 'expired');
  assert.equal(delivery.status, 'cancelled');
});

test('delivery: changing the speed mid-trip does not move the vehicle', () => {
  const { engine, clock } = setup();
  const delivery = engine.state.deliveries.find((d) => d.status === 'assigned');
  engine.dispatch(delivery.id);
  clock.t += 5000;
  const { elapsed } = engine.progress(delivery);
  engine.updateSettings({ simRate: 5 });
  assert.ok(Math.abs(engine.progress(delivery).elapsed - elapsed) < 1e-9);
});

test('roads: a closure reroutes waiting deliveries', () => {
  const { engine } = setup();
  const delivery = engine.state.deliveries.find((d) => d.status === 'assigned');
  const closed = delivery.route.edges[0];
  engine.toggleRoad(closed);
  assert.ok(!delivery.route.edges.includes(closed));
});

test('ngos: moving an NGO re-indexes it in the quadtree', () => {
  const { engine } = setup();
  const ngo = engine.ngo('N-11');
  assert.ok(engine.saveNgo({ ...ngo, x: 11, y: 7.5 }, ngo.id).ok);
  assert.equal(engine.quadtree.size, engine.state.ngos.length);
  assert.ok(engine.quadtree.queryCircle(11, 7.5, 0.1).found.some((p) => p.id === 'N-11'));
  assert.equal(engine.quadtree.queryCircle(1.4, 1.2, 0.1).found.length, 0);
});

test('persistence: a reload restores state and rebuilds the structures', () => {
  const { engine, clock, storage, add } = setup();
  const { donation } = add({ expiresAt: clock.t + 30 * MIN });
  engine.toggleRoad('J10-J11');
  const again = new Engine({ storage, now: () => clock.t });
  assert.equal(again.heap.peek().id, donation.id);
  assert.equal(again.heap.size, engine.heap.size);
  assert.equal(again.graph.edges.get('J10-J11').blocked, true);
  assert.ok(again.cancelDonation(donation.id).ok);
  assert.equal(again.donation(donation.id).status, 'cancelled');
});

test('persistence: corrupt saved data falls back to the demo set', () => {
  const { data, storage, clock } = setup();
  data.set(STORAGE_KEY, '{broken');
  assert.ok(new Engine({ storage, now: () => clock.t }).state.donors.length > 0);
});
