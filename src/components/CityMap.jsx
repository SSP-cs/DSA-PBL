import { memo, useEffect, useRef, useState } from 'react';
import { HeartHandshake, Store, Truck } from 'lucide-react';
import { CITY, PARKS, RIVER } from '../data/city.js';
import { useEngine } from '../store/useEngine.js';

const S = 100; // SVG units per kilometre
const W = CITY.width * S;
const H = CITY.height * S;
const line = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${(p.x * S).toFixed(1)} ${(p.y * S).toFixed(1)}`).join('');

const ROAD_WIDTH = { main: 13, bridge: 13, street: 8 };

/** River, parks and roads. Only redrawn when a road opens or closes. */
const BaseMap = memo(function BaseMap({ graph, blockedKey, onRoad }) {
  const edges = [...graph.edges.values()];
  const path = (e) => line([graph.nodes.get(e.a), graph.nodes.get(e.b)]);
  return (
    <g data-blocked={blockedKey}>
      <rect width={W} height={H} className="m-land" />
      {PARKS.map((p) => <g key={p.name}><rect x={p.x * S} y={p.y * S} width={p.w * S} height={p.h * S} rx="10" className="m-park" /><text x={(p.x + p.w / 2) * S} y={(p.y + p.h / 2) * S + 5} className="m-place">{p.name}</text></g>)}
      <path d={line(RIVER)} className="m-river" />
      {edges.map((e) => <path key={e.id} d={path(e)} className={`m-casing ${e.kind}`} strokeWidth={ROAD_WIDTH[e.kind] + (e.kind === 'bridge' ? 8 : 3)} />)}
      {edges.map((e) => <path key={e.id} d={path(e)} className="m-road" strokeWidth={ROAD_WIDTH[e.kind]} />)}
      {edges.filter((e) => e.blocked).map((e) => <path key={e.id} d={path(e)} className="m-blocked" />)}
      {onRoad && edges.map((e) => (
        <path key={e.id} d={path(e)} className="m-hit" onClick={() => onRoad(e.id)}>
          <title>{`${e.name ?? 'Road'}, ${e.km.toFixed(1)} km. Click to ${e.blocked ? 'reopen' : 'close'}`}</title>
        </path>
      ))}
    </g>
  );
});

/** Moves along the delivery's own route legs, reading its position every frame. */
function Vehicle({ delivery }) {
  const { engine } = useEngine();
  const ref = useRef();
  useEffect(() => {
    let frame;
    const move = () => {
      const { spot } = engine.progress(delivery);
      if (spot) ref.current?.setAttribute('transform', `translate(${spot.x * S} ${spot.y * S})`);
      frame = requestAnimationFrame(move);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [delivery, engine]);
  return (
    <g ref={ref} className="m-vehicle" data-vehicle={delivery.id}>
      <circle r="24" /><Truck x={-13} y={-13} width={26} height={26} />
    </g>
  );
}

export function RouteLine({ route, tone = '' }) {
  if (!route) return null;
  const [first, last] = [route.legs[0], route.legs.at(-1)];
  const road = route.legs.slice(1, -1);
  const d = road.length ? line([road[0].from, ...road.map((l) => l.to)]) : '';
  return (
    <g className={`m-route ${tone}`}>
      {d && <path d={d} className="edge" />}
      <path d={line([first.from, first.to])} className="access" />
      <path d={line([last.from, last.to])} className="access" />
      {d && <path d={d} className="core" data-route={route.nodes.join(' ')} />}
    </g>
  );
}

/**
 * The simulated city as an SVG, drawn from the same graph Dijkstra runs on.
 * @param marks  Map of ngoId -> 'best' | 'ok' | 'no', to show matching results
 */
export function CityMap({
  donors = [], ngos = [], routes = [], vehicles = [], circle, marks, labels = true, selected, counts,
  onPick, onRoad, onDonor, onNgo, pin, under, over, title = 'Map of Greenfield City',
}) {
  const { engine, state } = useEngine();
  const [hover, setHover] = useState(null);

  const pick = (event) => {
    if (!onPick) return;
    const box = event.currentTarget.getBoundingClientRect();
    const round = (n) => Math.round(n * 100) / 100;
    onPick(round(((event.clientX - box.left) / box.width) * CITY.width), round(((event.clientY - box.top) / box.height) * CITY.height));
  };

  const marker = (item, kind) => {
    const mark = marks?.get(item.id);
    const handler = kind === 'donor' ? onDonor : onNgo;
    const press = handler && (() => handler(item));
    const Icon = kind === 'donor' ? Store : HeartHandshake;
    const count = counts?.[item.id];
    const cls = ['m-marker', kind, mark, kind === 'ngo' && !item.active && 'off', selected === item.id && 'selected', marks && kind === 'ngo' && !mark && 'dim', handler && 'press'].filter(Boolean).join(' ');
    return (
      <g
        key={item.id} className={cls} transform={`translate(${item.x * S} ${item.y * S})`}
        onMouseEnter={() => setHover({ item, kind })} onMouseLeave={() => setHover(null)}
        onFocus={() => setHover({ item, kind })} onBlur={() => setHover(null)}
        onClick={press} onKeyDown={press && ((e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } })}
        tabIndex={press ? 0 : undefined} role={press ? 'button' : undefined} aria-label={press ? item.name : undefined}
      >
        {kind === 'donor' ? <rect x="-19" y="-19" width="38" height="38" rx="9" /> : <circle r="20" />}
        <Icon x={-12} y={-12} width={24} height={24} />
        {count > 0 && <g className="count"><circle cx="19" cy="-19" r="12" /><text x="19" y="-14">{count}</text></g>}
        {labels && <text y="40" className="m-label">{item.name}</text>}
      </g>
    );
  };

  return (
    <div className={`city-map ${onPick ? 'picking' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} role={onPick || onNgo || onDonor ? 'group' : 'img'} aria-label={title} onClick={pick}>
        <BaseMap graph={engine.graph} blockedKey={state.blocked.join()} onRoad={onRoad} />
        {circle && <circle cx={circle.x * S} cy={circle.y * S} r={circle.r * S} className="m-radius" />}
        {under?.(S)}
        {routes.map((r, i) => <RouteLine key={i} {...r} />)}
        {ngos.map((n) => marker(n, 'ngo'))}
        {donors.map((d) => marker(d, 'donor'))}
        {vehicles.map((d) => <Vehicle key={d.id} delivery={d} />)}
        {pin && <g className="m-pin" transform={`translate(${pin.x * S} ${pin.y * S})`}><circle r="22" /><circle r="8" /></g>}
        {over?.(S)}
        {!over && <g className="m-scale"><path d={`M${W - 130} ${H - 26}h100`} /><text x={W - 80} y={H - 36}>1 km</text></g>}
      </svg>
      {hover && (
        <div className={`map-tip ${hover.item.y < 2 ? 'below' : ''}`} style={{ left: `${Math.max(12, Math.min(88, (hover.item.x / CITY.width) * 100))}%`, top: `${(hover.item.y / CITY.height) * 100}%` }}>
          <strong>{hover.item.name}</strong>
          {hover.kind === 'donor'
            ? <span>{hover.item.type}{counts ? `, ${counts[hover.item.id] ?? 0} waiting` : ''}</span>
            : <span>{hover.item.active ? `${engine.freeCapacity(hover.item)} of ${hover.item.capacity} kg free` : 'Inactive'}<br />{hover.item.accepts.join(', ')}</span>}
        </div>
      )}
    </div>
  );
}

export function MapLegend({ route, vehicle }) {
  return (
    <ul className="legend">
      <li><i className="k-donor" />Donor</li>
      <li><i className="k-ngo" />NGO or shelter</li>
      {route && <li><i className="k-route" />Dijkstra route</li>}
      {vehicle && <li><i className="k-vehicle" />Vehicle</li>}
    </ul>
  );
}
