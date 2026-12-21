/**
 * SIMULATED DATA. Every organisation, person and quantity below is invented for
 * demonstration. Expiry times are generated relative to the moment of seeding.
 */
import { findRoute } from '../dsa/routing.js';
import { HANDLING_MINUTES } from '../dsa/matching.js';

const DONORS = [
  ['Spice Route Kitchen', 'Restaurant', 'Kavya R.', 4.35, 3.05],
  ['Daily Crust Bakery', 'Bakery', 'Imran S.', 2.6, 1.5],
  ['Campus Central Canteen', 'Cafeteria', 'Leela P.', 8.6, 2.9],
  ['Harvest Table', 'Restaurant', 'Dev M.', 9.3, 5.7],
  ['Green Basket Market', 'Grocery', 'Nisha T.', 1.2, 5.3],
  ['Lakeview Banquets', 'Event venue', 'Arun K.', 10.7, 2.5],
  ['Sunrise Dairy Cafe', 'Cafe', 'Meera J.', 7.3, 6.7],
  ['Corner Deli', 'Cafe', 'Joel F.', 2.9, 6.8],
];

// name, type, x, y, needs by accepted category (kg), capacity, stored, active
const NGOS = [
  ['Asha Shelter Home', 'Shelter', 6.55, 3.7, { 'Cooked meals': 60, Bakery: 20, 'Fresh produce': 25 }, 120, 30, true],
  ["Little Steps Children's Home", "Children's home", 3.1, 2.4, { Dairy: 30, Bakery: 25, 'Fresh produce': 20 }, 90, 35, true],
  ['Seva Community Kitchen', 'Community kitchen', 1.6, 3.9, { 'Cooked meals': 80, 'Fresh produce': 60, 'Packaged food': 40, Dairy: 20 }, 200, 60, true],
  ['Evergreen Senior Care', 'Care home', 3.4, 3.75, { 'Cooked meals': 18, Dairy: 15 }, 40, 26, true],
  ['Open Door Night Shelter', 'Shelter', 3.5, 5.2, { 'Cooked meals': 45, Bakery: 30, 'Packaged food': 30 }, 110, 20, true],
  ['Hope Harbour Foundation', 'NGO', 7.6, 2.5, { 'Fresh produce': 50, 'Packaged food': 60, Dairy: 25 }, 160, 70, true],
  ["Umeed Women's Shelter", 'Shelter', 9.1, 1.4, { 'Cooked meals': 35, Dairy: 20, Bakery: 15 }, 80, 22, true],
  ['Riverside Relief Centre', 'NGO', 7.6, 5.3, { 'Cooked meals': 70, 'Packaged food': 80, Bakery: 40 }, 220, 95, true],
  ['Bright Futures Hostel', "Children's home", 10.4, 3.9, { 'Cooked meals': 40, 'Fresh produce': 30, Dairy: 25 }, 100, 40, true],
  ['Shared Plate Network', 'Food bank', 10.8, 6.6, { 'Packaged food': 120, 'Fresh produce': 90, Bakery: 50 }, 300, 110, true],
  ['Northside Food Pantry', 'Food bank', 1.4, 1.2, { 'Packaged food': 70, Bakery: 45, 'Fresh produce': 40 }, 180, 65, true],
  ['Mercy Street Kitchen', 'Community kitchen', 8.9, 6.6, { 'Cooked meals': 55, Dairy: 20, 'Fresh produce': 35 }, 130, 48, true],
  ['Old Town Night Shelter', 'Shelter', 1.5, 6.7, { 'Cooked meals': 40, Bakery: 25 }, 90, 15, true],
  ['Kindred Recovery House', 'Care home', 3.0, 0.95, { 'Cooked meals': 25, Dairy: 10 }, 50, 12, false],
];

// donor index, description, category, kg, prepared (hours ago), expires (minutes from now)
const LIVE = [
  [2, 'Vegetable pulao and dal', 'Cooked meals', 24, 3, 74],
  [0, 'Paneer curry and rice trays', 'Cooked meals', 32, 2.5, 96],
  [5, 'Wedding buffet surplus', 'Cooked meals', 48, 3, 118],
  [6, 'Yoghurt and paneer tubs', 'Dairy', 14, 10, 205],
  [3, 'Roast vegetable platters', 'Cooked meals', 22, 1.5, 260],
  [1, 'Sourdough loaves and rolls', 'Bakery', 18, 8, 540],
  [7, 'Sandwich breads and bagels', 'Bakery', 12, 6, 720],
  [4, 'Tomatoes, greens and carrots', 'Fresh produce', 40, 20, 1580],
  [3, 'Canned soup and pasta', 'Packaged food', 55, 48, 8600],
];

const HOUR = 3600e3;
const DAY = 24 * HOUR;

export function seedState(now, graph) {
  let seq = 100;
  const donors = DONORS.map(([name, type, contact, x, y], i) => ({ id: `R-${i + 1}`, name, type, contact, x, y, createdAt: now - 60 * DAY }));
  const ngos = NGOS.map(([name, type, x, y, needs, capacity, stored, active], i) => ({
    id: `N-${i + 1}`, name, type, x, y, accepts: Object.keys(needs), needs: { ...needs }, capacity, stored, active, createdAt: now - 60 * DAY,
  }));
  const donations = [];
  const deliveries = [];

  // Seven days of past activity so the charts have something to show.
  const random = seededRandom(20);
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const activeNgos = ngos.filter((n) => n.active);
  for (let day = 7; day >= 1; day--) {
    const count = 4 + Math.floor(random() * 3);
    for (let i = 0; i < count; i++) {
      const [d, title, category] = LIVE[Math.floor(random() * LIVE.length)];
      const donor = donors[d];
      const quantity = 12 + Math.floor(random() * 34);
      const createdAt = midnight - day * DAY + (9 + random() * 11) * HOUR;
      const roll = random();
      const status = roll < 0.15 ? 'expired' : roll < 0.2 ? 'cancelled' : 'delivered';
      const donation = {
        id: `D-${++seq}`, donorId: donor.id, title, category, quantity, x: donor.x, y: donor.y,
        preparedAt: createdAt - 2 * HOUR, expiresAt: createdAt + 3.5 * HOUR, createdAt,
        status, declinedNgoIds: [], ngoId: null, deliveryId: null, closedAt: createdAt + (status === 'expired' ? 3.5 : 0.75) * HOUR,
      };
      if (status === 'delivered') {
        const options = activeNgos.filter((n) => n.accepts.includes(category));
        const ngo = options[Math.floor(random() * options.length)];
        const route = findRoute(graph, donor, ngo);
        const id = `T-${seq}`;
        Object.assign(donation, { ngoId: ngo.id, deliveryId: id });
        deliveries.push({
          id, donationId: donation.id, donorId: donor.id, ngoId: ngo.id, category, quantity, status: 'delivered', route,
          straightKm: Math.hypot(donor.x - ngo.x, donor.y - ngo.y), totalMinutes: route.minutes + HANDLING_MINUTES,
          score: null, elapsed: 0, resumedAt: null, createdAt, deliveredAt: donation.closedAt,
        });
      }
      donations.push(donation);
    }
  }

  for (const [d, title, category, quantity, preparedHours, expiresIn] of LIVE) {
    const donor = donors[d];
    donations.push({
      id: `D-${++seq}`, donorId: donor.id, title, category, quantity, x: donor.x, y: donor.y,
      preparedAt: now - preparedHours * HOUR, expiresAt: now + expiresIn * 60e3, createdAt: now,
      status: 'available', declinedNgoIds: [], ngoId: null, deliveryId: null, closedAt: null,
    });
  }

  return {
    version: 1, seededAt: now, seq, donors, ngos, donations, deliveries,
    blocked: [], activity: [], settings: { radiusKm: 4, metric: 'minutes', simRate: 2 },
  };
}

/** Small deterministic random generator (mulberry32), so every reset gives the same history. */
function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
