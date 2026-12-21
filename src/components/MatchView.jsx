import { WEIGHTS } from '../dsa/matching.js';
import { duration, num } from './ui.jsx';

const REJECT_LABEL = { declined: 'Declined', category: 'Category', need: 'No need', capacity: 'Capacity', route: 'No route', expiry: 'Expiry' };

export const marksFor = (match) => {
  const marks = new Map();
  match.rejected.forEach((r) => marks.set(r.ngo.id, 'no'));
  match.candidates.forEach((c, i) => marks.set(c.ngo.id, i ? 'ok' : 'best'));
  return marks;
};

/** The five stages of one matching run, each with its real numbers. */
export function Pipeline({ match, engine }) {
  const last = match.searches.at(-1);
  const total = match.candidates.length + match.rejected.length;
  const count = (...stages) => match.rejected.filter((r) => stages.includes(r.stage)).length;
  const filtered = count('declined', 'category', 'need', 'capacity');
  const steps = [
    ['Min-heap', match.donation.id, engine.heap.peek()?.id === match.donation.id ? 'expires first' : 'previewed, not at the root'],
    ['Quadtree', `${total} nearby`, `within ${num(last.radius, 1)} km, ${last.stats.pointsTested} of ${engine.quadtree.size} points tested`],
    ['Filters', `${total - filtered} suitable`, `${filtered} ruled out by category, need or capacity`],
    ['Dijkstra', `${total - filtered - count('route')} routed`, `one run over ${engine.graph.nodes.size} junctions`],
    ['Greedy score', match.best ? `${Math.round(match.best.score)} / 100` : 'No match', match.best ? match.best.ngo.name : `${count('expiry')} too slow, ${count('route')} unreachable`],
  ];
  return <ol className="pipeline">{steps.map(([name, value, note]) => <li key={name}><b>{name}</b><strong>{value}</strong><span>{note}</span></li>)}</ol>;
}

export function ScoreBreakdown({ candidate }) {
  return (
    <div className="score">
      {Object.entries(WEIGHTS).map(([key, w]) => (
        <div key={key} title={w.help}>
          <span>{w.label}</span>
          <div className="meter"><span style={{ width: `${candidate.factors[key] * 100}%` }} /></div>
          <b>{num(candidate.parts[key], 1)}<small> / {w.points}</small></b>
        </div>
      ))}
    </div>
  );
}

/** Every NGO the quadtree returned: ranked candidates first, then rejections with reasons. */
export function DecisionTable({ match, chosenId, onChoose }) {
  return (
    <div className="table-wrap">
      <table className={onChoose ? 'selectable' : ''}>
        <thead><tr><th>Rank</th><th>NGO</th><th className="n">Straight line</th><th className="n">By road</th><th className="n">Delivery time</th><th className="n">Free space</th><th className="n">Needs</th><th>Decision</th></tr></thead>
        <tbody>
          {match.candidates.map((c, i) => (
            <tr key={c.ngo.id} className={c.ngo.id === chosenId ? 'selected' : ''} onClick={() => onChoose?.(c.ngo.id)}>
              <td><span className={`rank ${i ? '' : 'first'}`}>{i + 1}</span></td>
              <td>{onChoose ? <button className="cell-link" onClick={() => onChoose(c.ngo.id)}>{c.ngo.name}</button> : <strong>{c.ngo.name}</strong>}</td>
              <td className="n">{num(c.straightKm, 1)} km</td><td className="n">{num(c.route.km, 1)} km</td>
              <td className="n">{duration(c.etaMinutes)}</td><td className="n">{num(c.freeKg)} kg</td><td className="n">{num(c.needKg)} kg</td>
              <td><strong>Score {Math.round(c.score)}</strong></td>
            </tr>
          ))}
          {match.rejected.map((r) => (
            <tr key={r.ngo.id} className="rejected">
              <td /><td>{r.ngo.name}</td>
              <td className="n">{num(r.straightKm, 1)} km</td><td className="n">{r.route ? `${num(r.route.km, 1)} km` : ''}</td>
              <td className="n">{r.etaMinutes ? duration(r.etaMinutes) : ''}</td><td className="n">{num(r.freeKg)} kg</td><td className="n">{r.stage === 'category' ? '' : `${num(r.needKg)} kg`}</td>
              <td className="wrap"><b className="reject">{REJECT_LABEL[r.stage]}</b> {r.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
