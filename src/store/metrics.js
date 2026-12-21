import { CATEGORIES, KG_PER_MEAL, NEAR_EXPIRY_MINUTES } from '../data/constants.js';

const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
const startOfDay = (t) => new Date(t).setHours(0, 0, 0, 0);

/** Every figure on the dashboard and analytics pages, derived from live state. */
export function computeMetrics(engine, now) {
  const { donations, deliveries, ngos } = engine.state;
  const by = (status) => donations.filter((d) => d.status === status);
  const kg = (list) => sum(list, (d) => d.quantity);
  const queue = by('available');
  const delivered = by('delivered');
  const expired = by('expired');
  const done = deliveries.filter((d) => d.status === 'delivered');
  const deliveredKg = kg(delivered);
  const expiredKg = kg(expired);
  const roadKm = sum(done, (d) => d.route.km);

  const days = Array.from({ length: 8 }, (_, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (7 - i));
    const start = startOfDay(date);
    const inDay = (t) => t && startOfDay(t) === start;
    return {
      day: i === 7 ? 'Today' : date.toLocaleDateString('en', { weekday: 'short' }) + ' ' + date.getDate(),
      donated: kg(donations.filter((d) => d.status !== 'cancelled' && inDay(d.createdAt))),
      delivered: kg(delivered.filter((d) => inDay(d.closedAt))),
      expired: kg(expired.filter((d) => inDay(d.closedAt))),
    };
  });

  return {
    totalDonations: donations.length,
    donatedKg: kg(donations.filter((d) => d.status !== 'cancelled')),
    availableKg: kg(queue),
    availableCount: queue.length,
    deliveredKg,
    meals: Math.round(deliveredKg / KG_PER_MEAL),
    activeNgos: ngos.filter((n) => n.active).length,
    totalNgos: ngos.length,
    pending: deliveries.filter((d) => d.status === 'assigned').length,
    inTransit: deliveries.filter((d) => d.status === 'in_transit').length,
    nearExpiry: queue.filter((d) => d.expiresAt - now < NEAR_EXPIRY_MINUTES * 60e3).length,
    expiredCount: expired.length,
    expiredKg,
    matches: deliveries.filter((d) => d.status !== 'cancelled').length,
    completed: done.length,
    rescueRate: deliveredKg + expiredKg ? deliveredKg / (deliveredKg + expiredKg) : 0,
    avgMinutes: done.length ? sum(done, (d) => d.totalMinutes) / done.length : 0,
    avgKm: done.length ? roadKm / done.length : 0,
    kgPerKm: roadKm ? deliveredKg / roadKm : 0,
    detour: roadKm ? roadKm / sum(done, (d) => d.straightKm) : 0,
    days,
    categories: CATEGORIES.map((name) => ({ name, kg: kg(delivered.filter((d) => d.category === name)) })).sort((a, b) => b.kg - a.kg),
    utilisation: ngos.filter((n) => n.active).map((n) => {
      const used = n.capacity - engine.freeCapacity(n);
      return { name: n.name, used, capacity: n.capacity, percent: Math.round((used / n.capacity) * 100) };
    }).sort((a, b) => b.percent - a.percent),
  };
}
