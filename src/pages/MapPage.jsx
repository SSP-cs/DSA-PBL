import { useState } from 'react';
import { useEngine, useUi } from '../store/useEngine.js';
import { findRoute } from '../dsa/routing.js';
import { CityMap, MapLegend } from '../components/CityMap.jsx';
import { QuadtreeOverlay } from '../components/overlays.jsx';
import { duration, num, PageHead, Panel } from '../components/ui.jsx';

export default function MapPage() {
  const { engine, state } = useEngine();
  const { notify } = useUi();
  const [donorId, setDonor] = useState(state.donors[0].id);
  const [ngoId, setNgo] = useState('N-1');
  const [radius, setRadius] = useState(3);
  const [show, setShow] = useState({ labels: true, quadtree: false, deliveries: true });

  const donor = engine.donor(donorId) ?? state.donors[0];
  const ngo = engine.ngo(ngoId) ?? state.ngos[0];
  const { metric } = state.settings;
  const route = findRoute(engine.graph, donor, ngo, metric);
  const near = engine.quadtree.queryCircle(donor.x, donor.y, radius, (p) => engine.ngo(p.id).active);
  const marks = new Map(near.found.map((p) => [p.id, 'ok']));
  if (!marks.has(ngo.id)) marks.set(ngo.id, 'ok');
  const active = state.deliveries.filter((d) => ['assigned', 'in_transit'].includes(d.status) && d.route);
  const bridges = [...engine.graph.edges.values()].filter((e) => e.kind === 'bridge');
  const otherClosed = state.blocked.filter((id) => !bridges.some((b) => b.id === id));
  const counts = {};
  engine.heap.items.forEach((d) => { counts[d.donorId] = (counts[d.donorId] ?? 0) + 1; });

  const toggleRoad = (id) => {
    const result = engine.toggleRoad(id);
    notify(result, `${result.edge.name ?? 'Road'} ${result.edge.blocked ? 'closed. Routes recalculated' : 'reopened'}`);
  };

  return (
    <>
      <PageHead title="City map" note="Greenfield City is a simulated road network. Select a donor and an NGO, or click any road to close it." />
      <div className="grid wide-left top">
        <Panel>
          <CityMap
            donors={state.donors} ngos={state.ngos} counts={counts} labels={show.labels} marks={marks} selected={donor.id}
            circle={{ x: donor.x, y: donor.y, r: radius }}
            routes={[...(show.deliveries ? active.map((d) => ({ route: d.route, tone: 'waiting' })) : []), ...(route ? [{ route }] : [])]}
            vehicles={show.deliveries ? active.filter((d) => d.status === 'in_transit') : []}
            onDonor={(d) => setDonor(d.id)} onNgo={(n) => setNgo(n.id)} onRoad={toggleRoad}
            under={show.quadtree ? (s) => <QuadtreeOverlay tree={engine.quadtree} stats={near.stats} scale={s} /> : undefined}
          />
          <div className="map-foot">
            <MapLegend route vehicle />
            <div className="checks">
              {[['labels', 'Names'], ['deliveries', 'Active deliveries'], ['quadtree', 'Quadtree grid']].map(([k, text]) => (
                <label key={k}><input type="checkbox" checked={show[k]} onChange={() => setShow({ ...show, [k]: !show[k] })} />{text}</label>
              ))}
            </div>
          </div>
        </Panel>

        <div className="side">
          <Panel title="Shortest route">
            <div className="form-col">
              <label className="field"><span>From donor</span><select value={donor.id} onChange={(e) => setDonor(e.target.value)}>{state.donors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
              <label className="field"><span>To NGO</span><select value={ngo.id} onChange={(e) => setNgo(e.target.value)}>{state.ngos.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
              <label className="field"><span>Optimise for</span><select value={metric} onChange={(e) => engine.updateSettings({ metric: e.target.value })}><option value="minutes">Travel time</option><option value="km">Distance</option></select></label>
            </div>
            {route ? (
              <dl className="facts">
                <div><dt>By road</dt><dd>{num(route.km, 1)} km</dd></div>
                <div><dt>Driving</dt><dd>{duration(route.minutes)}</dd></div>
                <div><dt>Straight line</dt><dd>{num(Math.hypot(donor.x - ngo.x, donor.y - ngo.y), 1)} km</dd></div>
                <div className="full"><dt>Junctions</dt><dd className="path">{route.nodes.join(' → ')}</dd></div>
              </dl>
            ) : <p className="alert">No open road connects these two places. Reopen a road to restore the route.</p>}
          </Panel>

          <Panel title="Nearby NGOs" note={`${near.found.length} active within ${radius} km. The quadtree tested ${near.stats.pointsTested} of ${engine.quadtree.size} points.`}>
            <label className="range"><span className="sr">Search radius</span><input type="range" min="1" max="8" step="0.5" value={radius} onChange={(e) => setRadius(Number(e.target.value))} /><b>{radius} km</b></label>
          </Panel>

          <Panel title="Road closures">
            <ul className="closures">
              {bridges.map((b) => (
                <li key={b.id}><span>{b.name}</span><button className="btn small" onClick={() => toggleRoad(b.id)}>{b.blocked ? 'Reopen' : 'Close'}</button></li>
              ))}
              {otherClosed.map((id) => <li key={id}><span>Road {id}</span><button className="btn small" onClick={() => toggleRoad(id)}>Reopen</button></li>)}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
