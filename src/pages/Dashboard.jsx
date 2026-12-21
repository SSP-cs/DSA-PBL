import { ArrowRight, Plus } from 'lucide-react';
import { useEngine, useNow, useUi } from '../store/useEngine.js';
import { computeMetrics } from '../store/metrics.js';
import { KG_PER_MEAL, NEAR_EXPIRY_MINUTES } from '../data/constants.js';
import { CityMap, MapLegend } from '../components/CityMap.jsx';
import { COLOR, DayColumns, RowBars } from '../components/charts.jsx';
import { Empty, num, PageHead, Panel, TimeLeft } from '../components/ui.jsx';

const LOG_LABEL = { heap: 'Heap', quadtree: 'Quadtree', graph: 'Graph', match: 'Match', delivery: 'Delivery', ngo: 'NGO', donor: 'Donor', system: 'System' };

export default function Dashboard() {
  const { engine, state } = useEngine();
  const { go, openDonation } = useUi();
  const now = useNow();
  const m = computeMetrics(engine, now);
  const queue = engine.heap.toSortedArray();
  const active = state.deliveries.filter((d) => ['assigned', 'in_transit'].includes(d.status));
  const counts = {};
  queue.forEach((d) => { counts[d.donorId] = (counts[d.donorId] ?? 0) + 1; });

  const stats = [
    ['Total donations', num(m.totalDonations), `${m.availableCount} in the queue`],
    ['Available food', `${num(m.availableKg)} kg`, 'waiting for a match'],
    ['Meals distributed', num(m.meals), `at ${KG_PER_MEAL} kg per meal`],
    ['Food saved', `${num(m.deliveredKg)} kg`, `${Math.round(m.rescueRate * 100)}% delivered, rest expired`],
    ['Active NGOs', num(m.activeNgos), `of ${m.totalNgos} registered`],
    ['Pending deliveries', num(m.pending), `${m.inTransit} on the road`],
    ['Near expiry', num(m.nearExpiry), `under ${NEAR_EXPIRY_MINUTES / 60} hours left`, m.nearExpiry > 0],
  ];

  return (
    <>
      <PageHead title="Dashboard">
        <button className="btn" onClick={openDonation}><Plus size={17} />Add donation</button>
        <button className="btn primary" onClick={() => go('matching')}>Match next donation<ArrowRight size={17} /></button>
      </PageHead>

      <dl className="stats">
        {stats.map(([label, value, note, warn]) => <div key={label} className={warn ? 'warn' : ''}><dt>{label}</dt><dd>{value}<small>{note}</small></dd></div>)}
      </dl>

      <div className="grid wide-left">
        <Panel title="Live network" action={<MapLegend route vehicle />}>
          <CityMap
            donors={state.donors} ngos={state.ngos} counts={counts} labels={false}
            routes={active.filter((d) => d.route).map((d) => ({ route: d.route, tone: d.status === 'assigned' ? 'waiting' : '' }))}
            vehicles={active.filter((d) => d.status === 'in_transit')}
            onNgo={(n) => go('ngos', n.id)} onDonor={() => go('donors')}
          />
        </Panel>
        <Panel title="Expiring first" note="Read from the min-heap, earliest expiry on top">
          {queue.length ? (
            <ol className="queue">
              {queue.slice(0, 7).map((d) => (
                <li key={d.id}>
                  <div><strong>{d.title}</strong><span>{engine.donor(d.donorId).name}, {d.quantity} kg</span></div>
                  <TimeLeft expiresAt={d.expiresAt} now={now} />
                </li>
              ))}
            </ol>
          ) : <Empty title="The queue is empty"><p>Every donation has been handled.</p><button className="btn" onClick={openDonation}>Add donation</button></Empty>}
          {queue.length > 7 && <button className="link" onClick={() => go('donors')}>See all {queue.length}</button>}
        </Panel>
      </div>

      <div className="grid thirds">
        <Panel title="Food delivered" note="Kilograms per day. Past days are simulated">
          <DayColumns data={m.days} series={[{ key: 'delivered', name: 'Delivered', color: COLOR.green }]} label="Kilograms delivered per day" />
        </Panel>
        <Panel title="Delivered by category" note="Kilograms, all time">
          <RowBars data={m.categories} dataKey="kg" unit=" kg" label="Delivered" rowHeight={46} />
        </Panel>
        <Panel title="Algorithm activity" note="What the data structures just did">
          <ul className="log">
            {state.activity.slice(0, 7).map((a) => <li key={a.id}><b>{LOG_LABEL[a.kind]}</b><span>{a.text}</span></li>)}
          </ul>
        </Panel>
      </div>
    </>
  );
}
