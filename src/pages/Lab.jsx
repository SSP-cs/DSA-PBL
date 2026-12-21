import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, StepBack, StepForward } from 'lucide-react';
import { useEngine, useNow, useUi } from '../store/useEngine.js';
import { MinHeap } from '../dsa/MinHeap.js';
import { Quadtree } from '../dsa/Quadtree.js';
import { buildPath, dijkstra } from '../dsa/Graph.js';
import { Stack } from '../dsa/Stack.js';
import { Queue } from '../dsa/Queue.js';
import { LinkedList } from '../dsa/LinkedList.js';
import { accessNode } from '../dsa/routing.js';
import { WEIGHTS } from '../dsa/matching.js';
import { BOUNDS } from '../data/city.js';
import { CityMap } from '../components/CityMap.jsx';
import { DecisionTable, marksFor, Pipeline, ScoreBreakdown } from '../components/MatchView.jsx';
import { GraphOverlay, QuadtreeOverlay } from '../components/overlays.jsx';
import { duration, Empty, num, PageHead, Panel, Segmented } from '../components/ui.jsx';

const TABS = [
  ['heap', 'Min-heap'],
  ['quadtree', 'Quadtree'],
  ['dijkstra', 'Dijkstra'],
  ['matching', 'Greedy matching'],
  ['stack', 'Stack'],
  ['queue', 'Queue'],
  ['list', 'Linked list'],
];

export default function Lab() {
  const { param, go } = useUi();
  const tab = TABS.some(([id]) => id === param) ? param : 'heap';
  const View = {
    heap: HeapLab,
    quadtree: QuadtreeLab,
    dijkstra: DijkstraLab,
    matching: MatchingLab,
    stack: StackLab,
    queue: QueueLab,
    list: LinkedListLab,
  }[tab];
  return (
    <>
      <PageHead title="DSA Lab" note="Step through the same structures the app runs on. Nothing here changes your data.">
        <Segmented label="Algorithm" value={tab} options={TABS} onChange={(id) => go('lab', id)} />
      </PageHead>
      <View />
    </>
  );
}

/** Step through a list of recorded frames. */
function usePlayer(length, speed = 800) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const at = Math.min(index, Math.max(0, length - 1));
  useEffect(() => {
    if (!playing) return undefined;
    if (at >= length - 1) { setPlaying(false); return undefined; }
    const timer = setTimeout(() => setIndex(at + 1), speed);
    return () => clearTimeout(timer);
  }, [playing, at, length, speed]);
  return { at, playing, setPlaying, seek: (i) => { setPlaying(false); setIndex(Math.max(0, Math.min(length - 1, i))); }, restart: () => { setIndex(0); setPlaying(true); }, last: length - 1 };
}

function Player({ player }) {
  const { at, last, playing, seek, setPlaying, restart } = player;
  return (
    <div className="player">
      <button className="icon-btn" aria-label="First step" onClick={() => seek(0)} disabled={at === 0}><SkipBack size={17} /></button>
      <button className="icon-btn" aria-label="Previous step" onClick={() => seek(at - 1)} disabled={at === 0}><StepBack size={17} /></button>
      <button className="icon-btn play" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? setPlaying(false) : at >= last ? restart() : setPlaying(true))}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      <button className="icon-btn" aria-label="Next step" onClick={() => seek(at + 1)} disabled={at >= last}><StepForward size={17} /></button>
      <button className="icon-btn" aria-label="Last step" onClick={() => seek(last)} disabled={at >= last}><SkipForward size={17} /></button>
      <input type="range" aria-label="Step" min="0" max={last} value={at} onChange={(e) => seek(Number(e.target.value))} />
      <span>{at + 1} of {last + 1}</span>
    </div>
  );
}

function Complexity({ rows, children }) {
  return (
    <Panel title="Complexity" className="complexity">
      <dl>{rows.map(([op, cost]) => <div key={op}><dt>{op}</dt><dd>{cost}</dd></div>)}</dl>
      <p className="hint">{children}</p>
    </Panel>
  );
}

// Min-heap

function HeapLab() {
  const { engine } = useEngine();
  const now = useNow(30000);
  const load = () => MinHeap.from(engine.heap.items.map((d) => ({ id: d.id, key: d.expiresAt })), (x) => x.key, (x) => x.id);
  const [heap, setHeap] = useState(load);
  const [frames, setFrames] = useState([{ items: heap.items, indices: [], text: 'A copy of the live donation queue. Insert a donation or extract the root to watch the heap repair itself.' }]);
  const [extracted, setExtracted] = useState([]);
  const [minutes, setMinutes] = useState('45');
  const [count, setCount] = useState(1);
  const player = usePlayer(frames.length, 900);

  const run = (operation, finish) => {
    const recorded = [];
    heap.onStep = (f) => recorded.push(f);
    operation();
    heap.onStep = null;
    recorded.push({ items: [...heap.items], indices: [], text: finish() });
    setFrames(recorded);
    player.restart();
  };
  const top = () => (heap.size ? `${heap.peek().id} is at the root.` : 'The heap is empty.');
  const insert = (e) => {
    e.preventDefault();
    const value = Number(minutes);
    if (!(value > 0)) return;
    const id = `X-${count}`;
    setCount(count + 1);
    run(() => heap.insert({ id, key: Date.now() + value * 60000 }), () => `Inserted ${id} with ${heap.swaps} swap${heap.swaps === 1 ? '' : 's'}. ${top()}`);
  };
  const extract = () => {
    let min;
    run(() => { min = heap.extractMin(); }, () => `Extracted ${min.id} with ${heap.swaps} swap${heap.swaps === 1 ? '' : 's'}. ${top()}`);
    setExtracted((list) => [...list, min]);
  };
  const reset = () => {
    const fresh = load();
    setHeap(fresh);
    setExtracted([]);
    setFrames([{ items: [...fresh.items], indices: [], text: 'Reloaded from the live donation queue.' }]);
    player.seek(0);
  };

  const frame = frames[player.at];
  const left = (item) => duration((item.key - now) / 60000);

  return (
    <div className="grid wide-left top">
      <Panel>
        <HeapTree frame={frame} left={left} />
        <p className="narration" aria-live="polite">{frame.text}</p>
        <Player player={player} />
        <h3>Array behind the tree</h3>
        <ol className="heap-array" start={0}>
          {frame.items.map((item, i) => <li key={item.id} className={frame.indices.includes(i) ? 'hot' : ''}><small>{i}</small><b>{item.id}</b><span>{left(item)}</span></li>)}
        </ol>
      </Panel>
      <div className="side">
        <Panel title="Try it">
          <form className="inline-form" onSubmit={insert}>
            <label className="field"><span>New donation expires in (minutes)</span><input type="number" min="1" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
            <button className="btn primary" disabled={heap.size >= 15 || !(Number(minutes) > 0)}>Insert</button>
          </form>
          {heap.size >= 15 && <p className="hint">The drawing holds 15 items. Extract one to continue.</p>}
          <div className="actions split"><button className="btn" onClick={extract} disabled={!heap.size}>Extract minimum</button><button className="btn" onClick={reset}>Reload live queue</button></div>
          {extracted.length > 0 && <><h3>Extracted, in order</h3><p className="path">{extracted.map((x) => `${x.id} (${left(x)})`).join(' → ')}</p></>}
        </Panel>
        <Complexity rows={[['Peek', 'O(1)'], ['Insert', 'O(log n)'], ['Extract minimum', 'O(log n)'], ['Remove by ID', 'O(log n)'], ['Build from list', 'O(n)'], ['Space', 'O(n)']]}>
          Scanning an unsorted list for the most urgent donation costs O(n) every time. The heap keeps it at the root.
        </Complexity>
      </div>
    </div>
  );
}

function HeapTree({ frame, left }) {
  const { items, indices, type } = frame;
  const levels = Math.max(1, Math.ceil(Math.log2(items.length + 1)));
  const place = (i) => {
    const level = Math.floor(Math.log2(i + 1));
    const slots = 2 ** level;
    return { x: ((i + 1 - slots + 0.5) / slots) * 900, y: 44 + level * 98 };
  };
  if (!items.length) return <Empty title="The heap is empty"><p>Insert a donation to start.</p></Empty>;
  return (
    <svg className="heap-tree" viewBox={`0 0 900 ${levels * 98 + 6}`} role="img" aria-label={`Binary heap with ${items.length} items; ${items[0].id} at the root`}>
      {items.slice(1).map((_, k) => {
        const [a, b] = [place(k + 1), place(k >> 1)];
        return <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={indices.includes(k + 1) && indices.includes(k >> 1) ? 'hot' : ''} />;
      })}
      {items.map((item, i) => {
        const p = place(i);
        return (
          <g key={item.id} style={{ transform: `translate(${p.x}px, ${p.y}px)` }} className={`${i === 0 ? 'root' : ''} ${indices.includes(i) ? `hot ${type}` : ''}`}>
            <rect x="-50" y="-27" width="100" height="54" rx="12" /><text y="-3">{item.id}</text><text y="16" className="sub">{left(item)}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Quadtree

function QuadtreeLab() {
  const { engine, state } = useEngine();
  const [center, setCenter] = useState({ x: state.donors[0].x, y: state.donors[0].y, id: state.donors[0].id });
  const [radius, setRadius] = useState(2.5);
  const [capacity, setCapacity] = useState(2);
  const tree = useMemo(() => {
    const t = new Quadtree(BOUNDS, capacity);
    state.ngos.forEach((n) => t.insert({ id: n.id, x: n.x, y: n.y }));
    return t;
  }, [state.ngos.length, capacity]);
  const { found, stats } = tree.queryCircle(center.x, center.y, radius, (p) => engine.ngo(p.id).active);
  const nodes = tree.nodes();
  const marks = new Map(found.map((p) => [p.id, 'ok']));
  const sorted = [...found].sort((a, b) => a.distance - b.distance);

  return (
    <div className="grid wide-left top">
      <Panel>
        <CityMap
          donors={state.donors.filter((d) => d.id === center.id)} ngos={state.ngos} marks={marks} labels={false} circle={{ ...center, r: radius }}
          pin={center.id ? null : center} onPick={(x, y) => setCenter({ x, y })}
          under={(s) => <QuadtreeOverlay tree={tree} stats={stats} scale={s} />} title="Quadtree subdivisions. Click to move the search centre"
        />
        <ul className="legend under"><li><i className="k-cell" />Leaf searched</li><li><i className="k-pruned" />Quadrant skipped</li><li><i className="k-radius" />Search radius</li><li><i className="k-ngo" />NGO found</li></ul>
        <p className="narration">{stats.pruned.length} quadrant{stats.pruned.length === 1 ? '' : 's'} skipped with one rectangle check each, so {stats.pointsTested} of {tree.size} NGOs had their distance tested and {found.length} matched.</p>
      </Panel>
      <div className="side">
        <Panel title="Search" note="Choose a donor or click anywhere on the map">
          <div className="form-col">
            <label className="field"><span>Centre</span><select value={center.id ?? ''} onChange={(e) => { const d = engine.donor(e.target.value); setCenter({ x: d.x, y: d.y, id: d.id }); }}>{!center.id && <option value="">{center.x}, {center.y} km</option>}{state.donors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
            <label className="field"><span>Radius: {radius} km</span><input type="range" min="0.5" max="8" step="0.5" value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></label>
            <div className="field"><span>Points per leaf before it splits</span><Segmented label="Leaf capacity" value={capacity} onChange={setCapacity} options={[[1, '1'], [2, '2'], [4, '4']]} /></div>
          </div>
          <dl className="facts"><div><dt>Tree nodes</dt><dd>{nodes.length}</dd></div><div><dt>Depth</dt><dd>{Math.max(...nodes.map((n) => n.depth))}</dd></div><div><dt>Nodes checked</dt><dd>{stats.nodesVisited}</dd></div></dl>
        </Panel>
        <Panel title="Results" note="Straight-line distance, used only to shortlist">
          {sorted.length ? <ul className="need-list">{sorted.map((p) => <li key={p.id}><span>{engine.ngo(p.id).name}</span><b>{num(p.distance, 2)} km</b></li>)}</ul> : <p className="hint">No active NGO inside this radius.</p>}
        </Panel>
        <Complexity rows={[['Insert', 'O(log n) average'], ['Range query', 'O(log n + k) average'], ['Worst case', 'O(n)'], ['Space', 'O(n)']]}>
          n is the number of NGOs and k the number found. With only {tree.size} points the saving is small; it grows with the city.
        </Complexity>
      </div>
    </div>
  );
}

// Dijkstra

function DijkstraLab() {
  const { engine, state, version } = useEngine();
  const [donorId, setDonor] = useState(state.donors[0].id);
  const [ngoId, setNgo] = useState('N-1');
  const [metric, setMetric] = useState('minutes');
  const [weights, setWeights] = useState(true);
  const donor = engine.donor(donorId);
  const ngo = engine.ngo(ngoId) ?? state.ngos[0];

  const { source, target, run, path } = useMemo(() => {
    const s = accessNode(engine.graph, donor).id;
    const t = accessNode(engine.graph, ngo).id;
    const r = dijkstra(engine.graph, s, { target: t, metric, trace: true });
    return { source: s, target: t, run: r, path: buildPath(r, t) };
  }, [donor, ngo, metric, version]);

  const player = usePlayer(run.steps.length, 650);
  useEffect(() => { player.seek(0); }, [donorId, ngoId, metric]);
  const step = run.steps[player.at];
  const finished = player.at === player.last;
  const unit = metric === 'minutes' ? 'min' : 'km';
  const bridges = [...engine.graph.edges.values()].filter((e) => e.kind === 'bridge' && e.blocked);

  let text = `Settle ${step.node} at ${step.dist.get(step.node).toFixed(1)} ${unit}, the smallest distance in the queue. `;
  if (finished) text += path ? `That is the target, so the search stops after settling ${step.settled.size} of ${engine.graph.nodes.size} junctions.` : 'The queue is empty and the target was never reached.';
  else text += step.relaxed.length ? `Relax ${step.relaxed.map((r) => `${r.to} (${Number.isFinite(r.from) ? r.from.toFixed(1) : '∞'} to ${r.cost.toFixed(1)})`).join(', ')}.` : 'No neighbour gets a shorter distance.';

  return (
    <div className="grid wide-left top">
      <Panel>
        <CityMap labels={false} over={(s) => <GraphOverlay graph={engine.graph} step={step} source={source} target={target} metric={metric} weights={weights} path={finished ? path : null} scale={s} />} title="Road graph with Dijkstra state" />
        <ul className="legend under"><li><i className="k-current" />Settling now</li><li><i className="k-settled" />Settled</li><li><i className="k-queued" />In the queue</li><li><i className="k-relaxed" />Road relaxed</li><li><i className="k-route" />Shortest path</li></ul>
        <p className="narration" aria-live="polite">{text}</p>
        <Player player={player} />
      </Panel>
      <div className="side">
        <Panel title="Route">
          <div className="form-col">
            <label className="field"><span>Source</span><select value={donorId} onChange={(e) => setDonor(e.target.value)}>{state.donors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
            <label className="field"><span>Target</span><select value={ngo.id} onChange={(e) => setNgo(e.target.value)}>{state.ngos.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
            <label className="field"><span>Edge weight</span><select value={metric} onChange={(e) => setMetric(e.target.value)}><option value="minutes">Travel time (minutes)</option><option value="km">Distance (km)</option></select></label>
            <label className="check"><input type="checkbox" checked={weights} onChange={() => setWeights(!weights)} />Show edge weights</label>
          </div>
          {finished && path && <p className="path result"><strong>{path.cost.toFixed(1)} {unit}</strong> {path.nodes.join(' → ')}</p>}
          <p className="hint">From {source} to {target}. The short links from each building to its junction are added afterwards.{bridges.length > 0 && ` Closed: ${bridges.map((b) => b.name).join(', ')}.`}</p>
        </Panel>
        <Panel title="Priority queue" note="The same min-heap class, keyed on distance">
          {step.queue.length ? <ol className="pq">{step.queue.map((q) => <li key={q.id}><b>{q.id}</b><span>{q.d.toFixed(1)}</span></li>)}</ol> : <p className="hint">Empty.</p>}
        </Panel>
        <Complexity rows={[['Time', 'O((V + E) log V)'], ['Space', 'O(V + E)'], ['This city', `V = ${engine.graph.nodes.size}, E = ${engine.graph.edges.size}`]]}>
          Needs non-negative weights, which distances and times always are.
        </Complexity>
      </div>
    </div>
  );
}

// Matching

function MatchingLab() {
  const { engine } = useEngine();
  useNow(10000);
  const { openDonation } = useUi();
  const queue = engine.heap.toSortedArray();
  const [id, setId] = useState(queue[0]?.id);
  const donation = queue.find((d) => d.id === id) ?? queue[0];
  if (!donation) return <Empty title="No donations are waiting"><p>Add one to see how it would be matched.</p><button className="btn primary" onClick={openDonation}>Add donation</button></Empty>;
  const match = engine.recommend(donation);
  const donor = engine.donor(donation.donorId);

  return (
    <>
      <div className="toolbar"><label className="inline">Donation <select value={donation.id} onChange={(e) => setId(e.target.value)}>{queue.map((d, i) => <option key={d.id} value={d.id}>{i + 1}. {d.title}, {d.quantity} kg</option>)}</select></label></div>
      <Pipeline match={match} engine={engine} />
      {match.searches.length > 1 && <p className="narration">Nothing suitable at first, so the search widened: {match.searches.map((s) => `${num(s.radius, 1)} km (${s.feasible} feasible)`).join(', ')}.</p>}
      <div className="grid wide-left top">
        <Panel>
          <CityMap donors={[{ ...donor, x: donation.x, y: donation.y }]} ngos={engine.state.ngos.filter((n) => n.active)} marks={marksFor(match)} circle={{ x: donation.x, y: donation.y, r: match.radius }} routes={match.candidates.map((c, i) => ({ route: c.route, tone: i ? 'alt' : '' })).reverse()} />
          <ul className="legend under"><li><i className="k-best" />Best match</li><li><i className="k-ngo" />Other candidate</li><li><i className="k-no" />Rejected</li></ul>
        </Panel>
        <div className="side">
          {match.best && <Panel title={`${match.best.ngo.name}: ${Math.round(match.best.score)} / 100`} note="Highest score wins"><ScoreBreakdown candidate={match.best} /></Panel>}
          <Panel title="How points are given">
            <dl className="weights">{Object.values(WEIGHTS).map((w) => <div key={w.label}><dt>{w.label}, {w.points}</dt><dd>{w.help}.</dd></div>)}</dl>
          </Panel>
          <Complexity rows={[['Heap peek', 'O(1)'], ['Quadtree shortlist', 'O(log N + k)'], ['One Dijkstra run', 'O((V + E) log V)'], ['Rank candidates', 'O(k log k)']]}>
            Greedy means each donation gets its best NGO now, and earlier choices are never revisited. It is fast, but not guaranteed optimal across all donations.
          </Complexity>
        </div>
      </div>
      <h2 className="section-title">Decisions for this donation</h2>
      <DecisionTable match={match} />
    </>
  );
}

function StackLab() {
  const [stack] = useState(() => {
    const s = new Stack(8);
    s.push('Bread (12 kg)');
    s.push('Rice (20 kg)');
    s.push('Milk (8 L)');
    return s;
  });
  const [input, setInput] = useState('');
  const [log, setLog] = useState('LIFO: Last-In, First-Out');
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  const items = stack.toArray();

  return (
    <div className="split">
      <Panel title={`Stack (size ${stack.size()} / 8)`}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Item to push..."
            style={{ flex: 1, minWidth: 160, padding: '6px 10px' }}
          />
          <button
            className="btn"
            onClick={() => {
              const val = input.trim() || `Item #${stack.size() + 1}`;
              stack.push(val);
              setInput('');
              setLog(`Pushed "${val}" onto top of stack`);
              refresh();
            }}
          >
            Push
          </button>
          <button
            className="btn"
            onClick={() => {
              const val = stack.pop();
              setLog(val !== undefined ? `Popped "${val}" from top` : 'Stack is empty');
              refresh();
            }}
            disabled={stack.isEmpty()}
          >
            Pop
          </button>
          <button
            className="btn"
            onClick={() => setLog(stack.peek() !== undefined ? `Top item: "${stack.peek()}"` : 'Stack is empty')}
            disabled={stack.isEmpty()}
          >
            Peek
          </button>
          <button
            className="btn"
            onClick={() => {
              stack.clear();
              setLog('Cleared stack');
              refresh();
            }}
            disabled={stack.isEmpty()}
          >
            Clear
          </button>
        </div>
        <p className="muted" style={{ marginBottom: 12 }}>{log}</p>
        {items.length === 0 ? (
          <Empty title="Stack is empty" note="Push an item to see LIFO ordering." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {items.map((item, i) => (
              <div
                key={`${item}-${i}`}
                style={{
                  padding: '8px 12px',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                  background: i === 0 ? 'var(--accent-soft, rgba(59,130,246,0.12))' : 'transparent',
                }}
              >
                <span>{item}</span>
                <span className="muted">{i === 0 ? 'TOP' : `#${items.length - i}`}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <Complexity rows={[['Push', 'O(1)'], ['Pop', 'O(1)'], ['Peek', 'O(1)'], ['Space', 'O(N)']]}>
        A Stack follows Last-In, First-Out (LIFO). Useful for undo history and backtracking.
      </Complexity>
    </div>
  );
}

function QueueLab() {
  const [queue] = useState(() => {
    const q = new Queue();
    q.enqueue('Van #1 -> Hope Kitchen');
    q.enqueue('Van #2 -> City Shelter');
    q.enqueue('Van #3 -> St. Jude');
    return q;
  });
  const [input, setInput] = useState('');
  const [log, setLog] = useState('FIFO: First-In, First-Out');
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  const items = queue.toArray();

  return (
    <div className="split">
      <Panel title={`Queue (size ${queue.size()})`}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Dispatch to enqueue..."
            style={{ flex: 1, minWidth: 160, padding: '6px 10px' }}
          />
          <button
            className="btn"
            onClick={() => {
              const val = input.trim() || `Dispatch #${queue.size() + 1}`;
              queue.enqueue(val);
              setInput('');
              setLog(`Enqueued "${val}" at rear`);
              refresh();
            }}
          >
            Enqueue
          </button>
          <button
            className="btn"
            onClick={() => {
              const val = queue.dequeue();
              setLog(val !== undefined ? `Dequeued "${val}" from front` : 'Queue is empty');
              refresh();
            }}
            disabled={queue.isEmpty()}
          >
            Dequeue
          </button>
          <button
            className="btn"
            onClick={() => setLog(queue.peek() !== undefined ? `Front item: "${queue.peek()}"` : 'Queue is empty')}
            disabled={queue.isEmpty()}
          >
            Peek
          </button>
          <button
            className="btn"
            onClick={() => {
              queue.clear();
              setLog('Cleared queue');
              refresh();
            }}
            disabled={queue.isEmpty()}
          >
            Clear
          </button>
        </div>
        <p className="muted" style={{ marginBottom: 12 }}>{log}</p>
        {items.length === 0 ? (
          <Empty title="Queue is empty" note="Enqueue an item to see FIFO ordering." />
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {items.map((item, i) => (
              <div
                key={`${item}-${i}`}
                style={{
                  padding: '8px 12px',
                  border: '1px solid var(--line)',
                  borderRadius: 6,
                  background: i === 0 ? 'var(--accent-soft, rgba(16,185,129,0.12))' : 'transparent',
                }}
              >
                <div className="muted" style={{ fontSize: 11 }}>{i === 0 ? 'FRONT' : i === items.length - 1 ? 'REAR' : `#${i + 1}`}</div>
                <div>{item}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <Complexity rows={[['Enqueue', 'O(1)'], ['Dequeue', 'O(1) amortized'], ['Peek', 'O(1)'], ['Space', 'O(N)']]}>
        A Queue follows First-In, First-Out (FIFO) using a head pointer to avoid shifting on every dequeue.
      </Complexity>
    </div>
  );
}

function LinkedListLab() {
  const [list] = useState(() => {
    const l = new LinkedList();
    l.append('Donation #101');
    l.append('Matched -> Hope Kitchen');
    l.append('Dispatched Van #1');
    return l;
  });
  const [input, setInput] = useState('');
  const [log, setLog] = useState('Singly Linked List with head and tail pointers');
  const [, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);

  const items = list.toArray();

  return (
    <div className="split">
      <Panel title={`Linked List (size ${list.size()})`}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Node value..."
            style={{ flex: 1, minWidth: 160, padding: '6px 10px' }}
          />
          <button
            className="btn"
            onClick={() => {
              const val = input.trim() || `Node #${list.size() + 1}`;
              list.append(val);
              setInput('');
              setLog(`Appended "${val}" at tail`);
              refresh();
            }}
          >
            Append
          </button>
          <button
            className="btn"
            onClick={() => {
              const val = input.trim() || `Node #${list.size() + 1}`;
              list.prepend(val);
              setInput('');
              setLog(`Prepended "${val}" at head`);
              refresh();
            }}
          >
            Prepend
          </button>
          <button
            className="btn"
            onClick={() => {
              const val = list.removeFirst();
              setLog(val !== undefined ? `Removed head "${val}"` : 'List is empty');
              refresh();
            }}
            disabled={list.isEmpty()}
          >
            Remove Head
          </button>
          <button
            className="btn"
            onClick={() => {
              list.clear();
              setLog('Cleared linked list');
              refresh();
            }}
            disabled={list.isEmpty()}
          >
            Clear
          </button>
        </div>
        <p className="muted" style={{ marginBottom: 12 }}>{log}</p>
        {items.length === 0 ? (
          <Empty title="Linked List is empty" note="Append or prepend a node to build the chain." />
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {items.map((item, i) => (
              <div key={`${item}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ padding: '8px 12px', border: '1px solid var(--line)', borderRadius: 6 }}>
                  <div className="muted" style={{ fontSize: 11 }}>
                    {i === 0 && i === items.length - 1 ? 'HEAD / TAIL' : i === 0 ? 'HEAD' : i === items.length - 1 ? 'TAIL' : `NODE ${i}`}
                  </div>
                  <div>{item}</div>
                </div>
                {i < items.length - 1 && <span className="muted">-&gt;</span>}
              </div>
            ))}
            <span className="muted">-&gt; null</span>
          </div>
        )}
      </Panel>
      <Complexity rows={[['Append (tail)', 'O(1)'], ['Prepend (head)', 'O(1)'], ['Remove head', 'O(1)'], ['Find', 'O(N)']]}>
        A Singly Linked List links nodes sequentially via next pointers, with O(1) insertion at both ends.
      </Complexity>
    </div>
  );
}
