import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { useEngine, useNow, useUi } from '../store/useEngine.js';
import { STATUS } from '../data/constants.js';
import { DonorForm } from '../components/forms.jsx';
import { clockTime, Empty, Modal, PageHead, Segmented, Status, TimeLeft } from '../components/ui.jsx';

const OPEN = ['available', 'on_hold', 'matched', 'in_transit'];

export default function Donors() {
  const { engine, state } = useEngine();
  const { notify, openDonation } = useUi();
  const now = useNow();
  const [tab, setTab] = useState('donations');
  const [status, setStatus] = useState('open');
  const [search, setSearch] = useState('');
  const [registering, setRegistering] = useState(false);
  const [cancelling, setCancelling] = useState(null);

  const rank = new Map(engine.heap.toSortedArray().map((d, i) => [d.id, i + 1]));
  const text = search.trim().toLowerCase();
  const rows = state.donations
    .filter((d) => (status === 'all' ? true : status === 'open' ? OPEN.includes(d.status) : d.status === status))
    .filter((d) => !text || `${d.id} ${d.title} ${d.category} ${engine.donor(d.donorId).name}`.toLowerCase().includes(text))
    .sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6) || b.createdAt - a.createdAt);

  return (
    <>
      <PageHead title="Donors and donations">
        <button className="btn" onClick={() => setRegistering(true)}>Register donor</button>
        <button className="btn primary" onClick={openDonation}><Plus size={17} />Add donation</button>
      </PageHead>
      <div className="toolbar">
        <Segmented label="View" value={tab} onChange={setTab} options={[['donations', 'Donations'], ['donors', `Donors (${state.donors.length})`]]} />
        {tab === 'donations' && (
          <>
            <label className="search"><Search size={16} aria-hidden="true" /><input aria-label="Search donations" placeholder="Search food, donor or ID" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
            <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="open">Open donations</option><option value="all">All donations</option>
              {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </>
        )}
      </div>

      {tab === 'donations' ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Queue</th><th>Donation</th><th>Donor</th><th>Category</th><th className="n">Quantity</th><th>Prepared</th><th>Expiry</th><th>Status</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>{rank.has(d.id) ? <span className={`rank ${rank.get(d.id) === 1 ? 'first' : ''}`}>{rank.get(d.id)}</span> : null}</td>
                  <td><strong>{d.title}</strong><small>{d.id}</small></td>
                  <td>{engine.donor(d.donorId).name}{d.ngoId && <small>to {engine.ngo(d.ngoId).name}</small>}</td>
                  <td>{d.category}</td>
                  <td className="n">{d.quantity} kg</td>
                  <td>{clockTime(d.preparedAt)}</td>
                  <td>{OPEN.includes(d.status) ? <TimeLeft expiresAt={d.expiresAt} now={now} /> : clockTime(d.expiresAt)}</td>
                  <td><Status value={d.status} /></td>
                  <td className="row-actions">
                    {d.status === 'on_hold' && <button className="btn small" onClick={() => notify(engine.requeueDonation(d.id), `${d.id} is back in the queue`)}>Return to queue</button>}
                    {['available', 'on_hold'].includes(d.status) && <button className="btn small quiet" aria-label={`Cancel ${d.title}`} onClick={() => setCancelling(d)}>Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty title="No donations match"><p>Change the status or search text.</p></Empty>}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Donor</th><th>Type</th><th>Contact</th><th>Location (km)</th><th className="n">Donations</th><th className="n">Food offered</th></tr></thead>
            <tbody>
              {state.donors.map((r) => {
                const given = state.donations.filter((d) => d.donorId === r.id && d.status !== 'cancelled');
                return (
                  <tr key={r.id}>
                    <td><strong>{r.name}</strong><small>{r.id}</small></td><td>{r.type}</td><td>{r.contact}</td>
                    <td>{r.x.toFixed(2)}, {r.y.toFixed(2)}</td><td className="n">{given.length}</td><td className="n">{given.reduce((s, d) => s + d.quantity, 0)} kg</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {registering && <Modal title="Register a donor" onClose={() => setRegistering(false)}><DonorForm onDone={(r) => { setRegistering(false); if (r) setTab('donors'); }} /></Modal>}
      {cancelling && (
        <Modal title="Cancel this donation?" narrow onClose={() => setCancelling(null)}>
          <p>{cancelling.title} ({cancelling.quantity} kg) will leave the queue. This cannot be undone.</p>
          <div className="actions end">
            <button className="btn" onClick={() => setCancelling(null)}>Keep donation</button>
            <button className="btn danger" onClick={() => { notify(engine.cancelDonation(cancelling.id), `${cancelling.id} cancelled and removed from the heap`); setCancelling(null); }}>Cancel donation</button>
          </div>
        </Modal>
      )}
    </>
  );
}
