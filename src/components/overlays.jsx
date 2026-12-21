/** SVG layers drawn on top of the city map by the map page and the DSA Lab. */

const key = (b) => `${b.x},${b.y},${b.w}`;

/** Quadtree cells. With query stats, searched and skipped cells are told apart. */
export function QuadtreeOverlay({ tree, stats, scale: s }) {
  const visited = new Set(stats?.visited.map(key));
  const rect = (b) => ({ x: b.x * s, y: b.y * s, width: b.w * s, height: b.h * s });
  return (
    <g className="qt">
      {stats?.pruned.map((b) => <rect key={`p${key(b)}`} {...rect(b)} className="pruned" />)}
      {tree.nodes().map((n) => <rect key={key(n.bounds)} {...rect(n.bounds)} className={n.leaf && visited.has(key(n.bounds)) ? 'cell searched' : 'cell'} />)}
    </g>
  );
}

/** Dijkstra state after one step: settled, queued and untouched junctions. */
export function GraphOverlay({ graph, step, source, target, metric, path, weights, scale: s }) {
  const queued = new Set(step.queue.map((q) => q.id));
  const relaxed = new Set(step.relaxed.map((r) => r.edgeId));
  const treeEdges = new Set([...step.prev.values()].map((p) => p.edgeId));
  const onPath = new Set(path?.edges);
  return (
    <g className="gx">
      {[...graph.edges.values()].map((e) => {
        const [a, b] = [graph.nodes.get(e.a), graph.nodes.get(e.b)];
        const cls = onPath.has(e.id) ? 'path' : relaxed.has(e.id) ? 'relaxed' : treeEdges.has(e.id) ? 'tree' : '';
        return (
          <g key={e.id}>
            {cls && <line x1={a.x * s} y1={a.y * s} x2={b.x * s} y2={b.y * s} className={cls} />}
            {weights && !e.blocked && <text x={((a.x + b.x) / 2) * s} y={((a.y + b.y) / 2) * s + 5} className="weight">{e[metric].toFixed(1)}</text>}
          </g>
        );
      })}
      {[...graph.nodes.values()].map((n) => {
        const d = step.dist.get(n.id);
        const state = n.id === step.node ? 'current' : step.settled.has(n.id) ? 'settled' : queued.has(n.id) ? 'queued' : '';
        return (
          <g key={n.id} transform={`translate(${n.x * s} ${n.y * s})`} className={`node ${state} ${n.id === source || n.id === target ? 'end' : ''}`}>
            <circle r="21" />
            <text y="6">{n.id.slice(1)}</text>
            {Number.isFinite(d) && <text y="-28" className="dist">{d.toFixed(1)}</text>}
          </g>
        );
      })}
    </g>
  );
}
