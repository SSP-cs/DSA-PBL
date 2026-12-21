import { useState } from 'react';
import { Play, Undo2 } from 'lucide-react';
import { useEngine, useNow, useUi } from '../store/useEngine.js';
import { CityMap, MapLegend } from '../components/CityMap.jsx';
import { clockTime, duration, Empty, Meter, num, PageHead, Panel, Segmented, Status, TimeLeft } from '../components/ui.jsx';

const ORDER = { in_transit: 0, assigned: 1, delivered: 2 };

export default function Deliveries() {
  const { engine, state } = useEngine();
  const { notify, param, go } = useUi();
  const now = useNow(200);
  const [picked, setPicked] = useState(null);

  const list = state.deliveries.filter((d) => d.status !== 'cancelled').sort((a, b) => ORDER[a.status] - ORDER[b.status] || (b.deliveredAt ?? b.createdAt) - (a.deliveredAt ?? a.createdAt));
  const active = list.filter((d) => d.status !== 'delivered');
  const done = list.filter((d) => d.status === 'delivered');
  const current = list.find((d) => d.id === (picked ?? param)) ?? list[0];

  if (!current) return <><PageHead title="Deliveries" /><Empty title="No deliveries yet"><p>Confirm a match to create the first delivery.</p><button className="btn primary" onClick={() => go('matching')}>Go to matching</button></Empty></>;

  const donation = engine.donation(current.donationId);
  const donor = engine.donor(current.donorId);
  const ngo = engine.ngo(current.ngoId);
  const p = engine.progress(current, now);
  const start = { ...donor, x: donation.x, y: donation.y };

  return (
    <>
      <PageHead title="Deliveries" note="Vehicles are simulated and follow the route Dijkstra returned.">
        <span className="inline">1 second equals</span>
        <Segmented label="Simulation speed" value={state.settings.simRate} onChange={(simRate) => engine.updateSettings({ simRate })} options={[[1, '1 min'], [2, '2 min'], [5, '5 min']]} />
      </PageHead>

      <div className="grid wide-left top">
        <Panel>
          <CityMap
            donors={[start]} ngos={[ngo]}
            routes={[...active.filter((d) => d.id !== current.id && d.status === 'in_transit').map((d) => ({ route: d.route, tone: 'alt' })), ...(current.route ? [{ route: current.route }] : [])]}
            vehicles={[...active.filter((d) => d.status === 'in_transit'), ...(current.status === 'delivered' ? [current] : [])]}
          />
          <MapLegend route vehicle />
        </Panel>

        <Panel className="trip">
          <div className="rec-head"><div><small>{current.id}</small><h2>{donation.title}</h2><p>{current.quantity} kg, {current.category.toLowerCase()}</p></div><Status value={donation.status} /></div>
          <ol className="stops"><li><b>{donor.name}</b><span>Pick up</span></li><li><b>{ngo.name}</b><span>Drop off</span></li></ol>
          {current.route ? (
            <>
              <dl className="facts">
                <div><dt>Distance</dt><dd>{num(current.route.km, 1)} km</dd></div>
                <div><dt>Total time</dt><dd>{duration(current.totalMinutes)}</dd></div>
                {current.status !== 'delivered' && <div><dt>Shelf life</dt><dd><TimeLeft expiresAt={donation.expiresAt} now={now} /></dd></div>}
              </dl>
              {current.status !== 'assigned' && (
                <div className="progress">
                  <Meter value={p.fraction * 100} max={100} label="Delivery progress" />
                  <p>{current.status === 'delivered' ? <><strong>Delivered</strong><span>{clockTime(current.deliveredAt)}</span></> : <><strong>{p.phase}</strong><span>{num(p.km, 1)} km driven, {duration(p.minutesLeft)} to go</span></>}</p>
                </div>
              )}
              <h3>Route, by junction</h3>
              <p className="path">{current.route.nodes.join(' → ')}</p>
            </>
          ) : <p className="alert">Road closures have cut off this NGO. Reopen a road on the city map or undo the match.</p>}
          {current.status === 'assigned' && (
            <>
              <button className="btn primary block" onClick={() => notify(engine.dispatch(current.id), 'Vehicle dispatched')}><Play size={16} />Start delivery</button>
              <button className="btn block" onClick={() => notify(engine.unassign(current.id), `${donation.id} is back in the queue`)}><Undo2 size={16} />Undo match</button>
            </>
          )}
          {current.status === 'delivered' && state.donations.some((d) => d.status === 'available') && <button className="btn primary block" onClick={() => go('matching')}>Match next donation</button>}
        </Panel>
      </div>

      <h2 className="section-title">Active deliveries</h2>
      <DeliveryTable rows={active} engine={engine} now={now} currentId={current.id} onPick={setPicked} empty="No active deliveries. Confirm a match to create one." />
      <h2 className="section-title">Completed</h2>
      <DeliveryTable rows={done.slice(0, 12)} engine={engine} now={now} currentId={current.id} onPick={setPicked} empty="Nothing delivered yet." />
      {done.length > 12 && <p className="hint">Showing the latest 12 of {done.length}.</p>}
    </>
  );
}

function DeliveryTable({ rows, engine, now, currentId, onPick, empty }) {
  if (!rows.length) return <p className="hint">{empty}</p>;
  return (
    <div className="table-wrap">
      <table className="selectable">
        <thead><tr><th>Delivery</th><th>From</th><th>To</th><th className="n">Quantity</th><th className="n">Distance</th><th className="n">Time</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id} className={d.id === currentId ? 'selected' : ''} onClick={() => onPick(d.id)}>
              <td><button className="cell-link" onClick={() => onPick(d.id)}>{engine.donation(d.donationId).title}</button><small>{d.id}</small></td>
              <td>{engine.donor(d.donorId).name}</td><td>{engine.ngo(d.ngoId).name}</td>
              <td className="n">{d.quantity} kg</td><td className="n">{d.route ? `${num(d.route.km, 1)} km` : 'No route'}</td><td className="n">{duration(d.totalMinutes)}</td>
              <td><Status value={engine.donation(d.donationId).status} />{d.status === 'in_transit' && <small>{Math.round(engine.progress(d, now).fraction * 100)}% complete</small>}{d.deliveredAt && <small>{clockTime(d.deliveredAt)}</small>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
