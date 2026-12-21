import { MinHeap } from '../dsa/MinHeap.js';
import { Quadtree } from '../dsa/Quadtree.js';
import { findRoute } from '../dsa/routing.js';
import { HANDLING_MINUTES, SAFETY_MINUTES, matchDonation } from '../dsa/matching.js';
import { BOUNDS, buildCity } from '../data/city.js';
import { CATEGORIES, MAX_DONATION_KG, TRANSITIONS } from '../data/constants.js';
import { seedState } from '../data/seed.js';

export const STORAGE_KEY = 'food-rescue-network/v1';
const LOADING_MINUTES = 4; // the first part of HANDLING_MINUTES; the rest is hand-over
const ACTIVE = ['assigned', 'in_transit'];

const ok = (extra) => ({ ok: true, ...extra });
const fail = (error, errors = {}) => ({ ok: false, error, errors });

/**
 * The engine owns the application state and the live data structures:
 *   heap      donations waiting for a match, earliest expiry on top
 *   quadtree  every NGO, indexed by location
 *   graph     the road network, including closures
 * The UI calls these methods and never edits state directly. The engine has no
 * React or browser dependency, so the tests drive exactly the code the app runs.
 */
export class Engine {
  constructor({ storage = null, now = () => Date.now() } = {}) {
    this.storage = storage;
    this.now = now;
    this.listeners = new Set();
    this.version = 0;
    this.subscribe = (fn) => {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    };
    this.getVersion = () => this.version;
    if (!this.#restore()) this.reset();
  }

  // Setup and persistence

  reset() {
    this.#hydrate(seedState(this.now(), buildCity()));
    // Match one donation through the normal workflow so a delivery is waiting.
    const match = this.recommend();
    if (match?.best) this.confirmMatch(match.donation.id, match.best.ngo.id);
    this.#log('system', 'Demo data loaded');
    this.#commit();
  }

  #hydrate(state) {
    this.state = state;
    this.graph = buildCity();
    state.blocked.forEach((id) => this.graph.setBlocked(id, true));
    this.heap = MinHeap.from(state.donations.filter((d) => d.status === 'available'), (d) => d.expiresAt, (d) => d.id);
    this.quadtree = new Quadtree(BOUNDS);
    state.ngos.forEach((n) => this.quadtree.insert({ id: n.id, x: n.x, y: n.y }));
  }

  #restore() {
    try {
      const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null');
      if (saved?.version !== 1) return false;
      this.#hydrate(saved);
      return true;
    } catch {
      return false; // unreadable data: start again from the demo set
    }
  }

  #commit() {
    this.version++;
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state));
      this.saveError = false;
    } catch {
      this.saveError = true;
    }
    this.listeners.forEach((fn) => fn());
  }

  #log(kind, text) {
    this.state.activity = [{ id: `${this.now()}-${Math.random()}`, at: this.now(), kind, text }, ...this.state.activity].slice(0, 60);
  }

  // Lookups

  donor(id) { return this.state.donors.find((d) => d.id === id); }
  ngo(id) { return this.state.ngos.find((n) => n.id === id); }
  donation(id) { return this.state.donations.find((d) => d.id === id); }
  delivery(id) { return this.state.deliveries.find((d) => d.id === id); }
  incoming(ngoId) { return this.state.deliveries.filter((d) => d.ngoId === ngoId && ACTIVE.includes(d.status)); }

  /** Free space, with food already on its way counted as used. */
  freeCapacity(ngo) {
    return ngo.capacity - ngo.stored - this.incoming(ngo.id).reduce((s, d) => s + d.quantity, 0);
  }

  outstandingNeed(ngo, category) {
    const coming = this.incoming(ngo.id).filter((d) => d.category === category).reduce((s, d) => s + d.quantity, 0);
    return Math.max(0, (ngo.needs[category] ?? 0) - coming);
  }

  // Donors and donations

  registerDonor(input) {
    const errors = { ...validateName(input.name, this.state.donors), ...validatePlace(input) };
    if (!input.contact?.trim()) errors.contact = 'Enter a contact person';
    if (Object.keys(errors).length) return fail('Check the highlighted fields', errors);
    const donor = {
      id: `R-${this.state.donors.length + 1}`, name: input.name.trim(), type: input.type || 'Restaurant',
      contact: input.contact.trim(), x: Number(input.x), y: Number(input.y), createdAt: this.now(),
    };
    this.state.donors.push(donor);
    this.#log('donor', `${donor.name} registered as a donor`);
    this.#commit();
    return ok({ donor });
  }

  addDonation(input) {
    const now = this.now();
    const errors = validatePlace(input);
    const quantity = Number(input.quantity);
    if (!this.donor(input.donorId)) errors.donorId = 'Choose a donor';
    if (!CATEGORIES.includes(input.category)) errors.category = 'Choose a food category';
    if (!input.title?.trim()) errors.title = 'Describe the food';
    if (!(quantity > 0)) errors.quantity = 'Enter a quantity above 0 kg';
    else if (quantity > MAX_DONATION_KG) errors.quantity = `Split donations above ${MAX_DONATION_KG} kg`;
    if (!Number.isFinite(input.preparedAt)) errors.preparedAt = 'Enter a preparation time';
    else if (input.preparedAt > now + 60e3) errors.preparedAt = 'Preparation time cannot be in the future';
    if (!Number.isFinite(input.expiresAt)) errors.expiresAt = 'Enter an expiry time';
    else if (input.expiresAt <= now) errors.expiresAt = 'Expiry time must be in the future';
    else if (input.expiresAt <= input.preparedAt) errors.expiresAt = 'Expiry must be after preparation';
    if (Object.keys(errors).length) return fail('Check the highlighted fields', errors);

    const donation = {
      id: `D-${++this.state.seq}`, donorId: input.donorId, title: input.title.trim(), category: input.category, quantity,
      x: Number(input.x), y: Number(input.y), preparedAt: input.preparedAt, expiresAt: input.expiresAt, createdAt: now,
      status: 'available', declinedNgoIds: [], ngoId: null, deliveryId: null, closedAt: null,
    };
    this.state.donations.push(donation);
    this.heap.insert(donation);
    this.#log('heap', `${donation.id} inserted into the heap, ${plural(this.heap.swaps, 'swap')}; ${this.heap.peek().id} is on top`);
    this.#commit();
    return ok({ donation });
  }

  cancelDonation(id) { return this.#leaveQueue(id, 'cancelled'); }

  /** Set a donation aside so the next most urgent one can be processed. */
  holdDonation(id) { return this.#leaveQueue(id, 'on_hold'); }

  #leaveQueue(id, status) {
    const donation = this.donation(id);
    if (!donation) return fail('Donation not found');
    const moved = this.#transition(donation, status);
    if (!moved.ok) return moved;
    if (this.heap.remove(id)) this.#log('heap', `${id} removed from the heap (${status.replace('_', ' ')}), ${plural(this.heap.swaps, 'swap')}`);
    this.#commit();
    return ok();
  }

  requeueDonation(id) {
    const donation = this.donation(id);
    if (!donation) return fail('Donation not found');
    if (donation.status !== 'on_hold') return fail('Only donations on hold can be returned to the queue');
    this.#requeue(donation);
    this.#commit();
    return ok();
  }

  #requeue(donation) {
    this.#transition(donation, 'available');
    Object.assign(donation, { declinedNgoIds: [], ngoId: null, deliveryId: null });
    this.heap.insert(donation);
    this.#log('heap', `${donation.id} returned to the heap, ${plural(this.heap.swaps, 'swap')}`);
  }

  #transition(donation, next) {
    if (!TRANSITIONS[donation.status].includes(next)) {
      return fail(`${donation.id} is ${donation.status.replace('_', ' ')} and cannot become ${next.replace('_', ' ')}`);
    }
    donation.status = next;
    if (['delivered', 'cancelled', 'expired'].includes(next)) donation.closedAt = this.now();
    return ok();
  }

  // NGOs

  saveNgo(input, id = null) {
    const existing = id && this.ngo(id);
    if (id && !existing) return fail('NGO not found');
    const errors = { ...validateName(input.name, this.state.ngos, id), ...validatePlace(input) };
    const capacity = Number(input.capacity);
    const accepts = CATEGORIES.filter((c) => input.accepts?.includes(c));
    const needs = {};
    if (!accepts.length) errors.accepts = 'Choose at least one food category';
    for (const c of accepts) {
      needs[c] = Number(input.needs?.[c] || 0);
      if (!(needs[c] >= 0)) errors.accepts = `Enter 0 or more for ${c.toLowerCase()}`;
    }
    const used = existing ? existing.capacity - this.freeCapacity(existing) : 0;
    if (!(capacity > 0)) errors.capacity = 'Enter a capacity above 0 kg';
    else if (capacity < used) errors.capacity = `${used} kg is already stored or on its way`;
    const moved = existing && (existing.x !== Number(input.x) || existing.y !== Number(input.y));
    if (moved && this.incoming(id).length) errors.x = 'Location is fixed while deliveries are on their way';
    if (Object.keys(errors).length) return fail('Check the highlighted fields', errors);

    const fields = { name: input.name.trim(), type: input.type || 'NGO', x: Number(input.x), y: Number(input.y), accepts, needs, capacity };
    let ngo = existing;
    if (existing) {
      if (moved) this.quadtree.remove(existing);
      Object.assign(existing, fields);
    } else {
      ngo = { id: `N-${this.state.ngos.length + 1}`, ...fields, stored: 0, active: true, createdAt: this.now() };
      this.state.ngos.push(ngo);
    }
    if (!existing || moved) {
      this.quadtree.insert({ id: ngo.id, x: ngo.x, y: ngo.y });
      this.#log('quadtree', `${ngo.name} indexed in the quadtree at (${ngo.x}, ${ngo.y})`);
    } else {
      this.#log('ngo', `${ngo.name} updated`);
    }
    this.#commit();
    return ok({ ngo });
  }

  toggleNgo(id) {
    const ngo = this.ngo(id);
    if (!ngo) return fail('NGO not found');
    ngo.active = !ngo.active;
    this.#log('ngo', `${ngo.name} ${ngo.active ? 'activated' : 'deactivated'}`);
    this.#commit();
    return ok();
  }

  /** Food on the shelf has been served, so the space is free again. */
  serveStock(id) {
    const ngo = this.ngo(id);
    if (!ngo) return fail('NGO not found');
    if (!ngo.stored) return fail('There is no stored food to serve');
    this.#log('ngo', `${ngo.name} served ${ngo.stored} kg from storage`);
    ngo.stored = 0;
    this.#commit();
    return ok();
  }

  // Matching

  /** Run the matcher for a donation; by default the heap root. */
  recommend(donation = this.heap.peek()) {
    if (!donation) return null;
    const { radiusKm, metric } = this.state.settings;
    return matchDonation({
      donation, quadtree: this.quadtree, graph: this.graph, now: this.now(), radiusKm, metric,
      ngoView: (id) => {
        const ngo = this.ngo(id);
        return { ngo, freeKg: this.freeCapacity(ngo), needKg: this.outstandingNeed(ngo, donation.category) };
      },
    });
  }

  confirmMatch(donationId, ngoId) {
    const top = this.heap.peek();
    if (!top || top.id !== donationId) return fail('Only the most urgent donation can be matched');
    // Evaluate again: capacity, roads or the clock may have moved on.
    const choice = this.recommend(top).candidates.find((c) => c.ngo.id === ngoId);
    if (!choice) return fail('This NGO is no longer a feasible match');

    this.heap.extractMin();
    this.#log('heap', `${top.id} extracted from the heap, ${plural(this.heap.swaps, 'swap')}`);
    const delivery = {
      id: `T-${donationId.slice(2)}-${this.state.deliveries.length + 1}`, donationId, donorId: top.donorId, ngoId,
      category: top.category, quantity: top.quantity, status: 'assigned', route: choice.route, straightKm: choice.straightKm,
      totalMinutes: choice.etaMinutes, score: choice.score, elapsed: 0, resumedAt: null, createdAt: this.now(), deliveredAt: null,
    };
    this.#transition(top, 'matched');
    Object.assign(top, { ngoId, deliveryId: delivery.id });
    this.state.deliveries.push(delivery);
    this.#log('match', `${top.id} matched to ${choice.ngo.name}, score ${Math.round(choice.score)}`);
    this.#commit();
    return ok({ delivery });
  }

  declineMatch(donationId, ngoId) {
    const donation = this.donation(donationId);
    if (donation?.status !== 'available') return fail('This donation is no longer waiting for a match');
    if (!donation.declinedNgoIds.includes(ngoId)) donation.declinedNgoIds.push(ngoId);
    this.#log('match', `${this.ngo(ngoId).name} declined for ${donationId}`);
    this.#commit();
    return ok();
  }

  clearDeclines(donationId) {
    this.donation(donationId).declinedNgoIds = [];
    this.#commit();
    return ok();
  }

  // Deliveries

  dispatch(deliveryId) {
    const delivery = this.delivery(deliveryId);
    if (delivery?.status !== 'assigned') return fail('This delivery cannot be dispatched');
    const donation = this.donation(delivery.donationId);
    if (!delivery.route) return fail('No open road reaches this NGO. Reopen a road or undo the match');
    const minutesLeft = (donation.expiresAt - this.now()) / 60e3;
    if (minutesLeft < delivery.totalMinutes + SAFETY_MINUTES) return fail('Not enough shelf life left to deliver safely. Undo the match to try another NGO');
    this.#transition(donation, 'in_transit');
    Object.assign(delivery, { status: 'in_transit', elapsed: 0, resumedAt: this.now() });
    this.#log('delivery', `${delivery.id} left for ${this.ngo(delivery.ngoId).name}`);
    this.#commit();
    return ok();
  }

  /** Undo a match before dispatch: free the reservation and requeue the food. */
  unassign(deliveryId) {
    const delivery = this.delivery(deliveryId);
    if (delivery?.status !== 'assigned') return fail('Only deliveries that have not left can be undone');
    delivery.status = 'cancelled';
    this.#requeue(this.donation(delivery.donationId));
    this.#commit();
    return ok();
  }

  /** Where a vehicle is now. The position comes only from the route's own legs. */
  progress(delivery, now = this.now()) {
    const running = delivery.status === 'in_transit' ? ((now - delivery.resumedAt) / 1000) * this.state.settings.simRate : 0;
    const total = delivery.totalMinutes;
    const elapsed = delivery.status === 'delivered' ? total : Math.min(total, delivery.elapsed + running);
    const legs = delivery.route?.legs ?? [];
    let driving = elapsed - LOADING_MINUTES;
    let km = 0;
    let spot = legs[0]?.from;
    for (const leg of legs) {
      if (driving <= 0) break;
      const f = leg.minutes ? Math.min(1, driving / leg.minutes) : 1;
      spot = { x: leg.from.x + (leg.to.x - leg.from.x) * f, y: leg.from.y + (leg.to.y - leg.from.y) * f };
      km += leg.km * f;
      driving -= leg.minutes;
    }
    const phase = elapsed < LOADING_MINUTES ? 'Loading at donor' : elapsed >= total - (HANDLING_MINUTES - LOADING_MINUTES) ? 'Handing over' : 'On the road';
    return { elapsed, fraction: elapsed / total, minutesLeft: total - elapsed, km, spot, phase, done: elapsed >= total };
  }

  /** Called on a timer: finish deliveries and expire food that ran out of time. */
  tick() {
    const now = this.now();
    let changed = false;

    for (const delivery of this.state.deliveries) {
      if (delivery.status !== 'in_transit' || !this.progress(delivery, now).done) continue;
      const donation = this.donation(delivery.donationId);
      const ngo = this.ngo(delivery.ngoId);
      Object.assign(delivery, { status: 'delivered', deliveredAt: now });
      this.#transition(donation, 'delivered');
      ngo.stored += delivery.quantity;
      if (delivery.category in ngo.needs) ngo.needs[delivery.category] = Math.max(0, ngo.needs[delivery.category] - delivery.quantity);
      this.#log('delivery', `${delivery.quantity} kg delivered to ${ngo.name}`);
      changed = true;
    }

    // Expired food gathers at the heap root, so only the root needs checking.
    while (this.heap.size && this.heap.peek().expiresAt <= now) {
      const donation = this.heap.extractMin();
      this.#transition(donation, 'expired');
      this.#log('heap', `${donation.id} expired and left the heap`);
      changed = true;
    }
    for (const donation of this.state.donations) {
      if (!['matched', 'on_hold'].includes(donation.status) || donation.expiresAt > now) continue;
      if (donation.deliveryId) this.delivery(donation.deliveryId).status = 'cancelled';
      this.#transition(donation, 'expired');
      this.#log('delivery', `${donation.id} expired before it was dispatched`);
      changed = true;
    }
    if (changed) this.#commit();
    return changed;
  }

  // Roads and settings

  toggleRoad(edgeId) {
    const edge = this.graph.edges.get(edgeId);
    if (!edge) return fail('Road not found');
    this.graph.setBlocked(edgeId, !edge.blocked);
    this.state.blocked = [...this.graph.edges.values()].filter((e) => e.blocked).map((e) => e.id);
    this.#log('graph', `${edge.name ?? `Road ${edgeId}`} ${edge.blocked ? 'closed' : 'reopened'}`);
    this.#rerouteWaiting();
    this.#commit();
    return ok({ edge });
  }

  /** Deliveries that have not left yet get a fresh Dijkstra route. */
  #rerouteWaiting() {
    for (const delivery of this.state.deliveries.filter((d) => d.status === 'assigned')) {
      delivery.route = findRoute(this.graph, this.donation(delivery.donationId), this.ngo(delivery.ngoId), this.state.settings.metric);
      if (delivery.route) delivery.totalMinutes = delivery.route.minutes + HANDLING_MINUTES;
    }
  }

  updateSettings(patch) {
    if (patch.simRate) {
      // Bank the progress made so far at the old speed.
      const now = this.now();
      this.state.deliveries.filter((d) => d.status === 'in_transit').forEach((d) => {
        d.elapsed = this.progress(d, now).elapsed;
        d.resumedAt = now;
      });
    }
    this.state.settings = { ...this.state.settings, ...patch };
    if (patch.metric) this.#rerouteWaiting();
    this.#commit();
  }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function validateName(name, list, ownId) {
  if (!name?.trim()) return { name: 'Enter a name' };
  const taken = list.some((x) => x.id !== ownId && x.name.toLowerCase() === name.trim().toLowerCase());
  return taken ? { name: 'This name is already registered' } : {};
}

function validatePlace({ x, y }) {
  const inside = (v, max) => v !== '' && v != null && Number(v) >= 0 && Number(v) <= max;
  const errors = {};
  if (!inside(x, BOUNDS.w)) errors.x = `Enter 0 to ${BOUNDS.w}`;
  if (!inside(y, BOUNDS.h)) errors.y = `Enter 0 to ${BOUNDS.h}`;
  return errors;
}
