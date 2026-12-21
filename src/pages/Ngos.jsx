import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useEngine, useUi } from '../store/useEngine.js';
import { NgoForm } from '../components/forms.jsx';
import { CityMap } from '../components/CityMap.jsx';
import { Empty, Meter, Modal, PageHead, Panel, Segmented, Status } from '../components/ui.jsx';

export default function Ngos() {
  const { engine, state } = useEngine();
  const { notify, param } = useUi();
  const [selectedId, setSelected] = useState(param ?? state.ngos[0].id);
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null); // null, 'new' or an NGO

  const selected = engine.ngo(selectedId) ?? state.ngos[0];
  const incoming = engine.incoming(selected.id);
  const rows = state.ngos.filter((n) => filter === 'all' || n.active === (filter === 'active'));

  return (
    <>
      <PageHead title="NGOs and shelters">
        <button className="btn primary" onClick={() => setEditing('new')}><Plus size={17} />Add NGO</button>
      </PageHead>
      <div className="toolbar"><Segmented label="Show" value={filter} onChange={setFilter} options={[['all', 'All'], ['active', 'Active'], ['inactive', 'Inactive']]} /></div>

      <div className="grid wide-left top">
        <div className="table-wrap">
          <table className="selectable">
            <thead><tr><th>NGO</th><th>Accepts</th><th>Storage used</th><th className="n">Incoming</th><th>Active</th></tr></thead>
            <tbody>
              {rows.map((n) => {
                const used = n.capacity - engine.freeCapacity(n);
                return (
                  <tr key={n.id} className={n.id === selected.id ? 'selected' : ''} onClick={() => setSelected(n.id)}>
                    <td><button className="cell-link" onClick={() => setSelected(n.id)}>{n.name}</button><small>{n.type}</small></td>
                    <td className="wrap">{n.accepts.join(', ')}</td>
                    <td className="cap"><Meter value={used} max={n.capacity} label={`${n.name} storage`} tone={used / n.capacity > 0.85 ? 'high' : ''} /><small>{used} of {n.capacity} kg</small></td>
                    <td className="n">{engine.incoming(n.id).length || ''}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <button role="switch" aria-checked={n.active} aria-label={`${n.name} active`} className="switch" onClick={() => { const r = engine.toggleNgo(n.id); notify(r, n.active ? `${n.name} activated` : `${n.name} deactivated. The matcher will skip it`); }}><i /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!rows.length && <Empty title="No NGOs here"><p>Choose a different filter.</p></Empty>}
        </div>

        <Panel title={selected.name} note={`${selected.type} at ${selected.x}, ${selected.y} km`} action={<button className="btn small" onClick={() => setEditing(selected)}><Pencil size={14} />Edit</button>} className="sticky">
          <CityMap ngos={[selected]} labels={false} selected={selected.id} title={`Location of ${selected.name}`} />
          <h3>Still needed</h3>
          <ul className="need-list">
            {selected.accepts.map((c) => <li key={c}><span>{c}</span><b>{engine.outstandingNeed(selected, c)} kg</b></li>)}
          </ul>
          <h3>Storage</h3>
          <Meter value={selected.capacity - engine.freeCapacity(selected)} max={selected.capacity} label="Storage used" />
          <p className="storage-note">{selected.stored} kg stored, {incoming.reduce((s, d) => s + d.quantity, 0)} kg on its way, {engine.freeCapacity(selected)} kg free</p>
          {selected.stored > 0 && <button className="link" onClick={() => notify(engine.serveStock(selected.id), 'Stored food served, space is free again')}>Mark stored food as served</button>}
          <h3>Incoming donations</h3>
          {incoming.length ? (
            <ul className="incoming">
              {incoming.map((d) => <li key={d.id}><div><strong>{engine.donation(d.donationId).title}</strong><span>{d.quantity} kg from {engine.donor(d.donorId).name}</span></div><Status value={engine.donation(d.donationId).status} /></li>)}
            </ul>
          ) : <p className="hint">Nothing on its way.</p>}
        </Panel>
      </div>

      {editing && (
        <Modal title={editing === 'new' ? 'Add an NGO' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <NgoForm ngo={editing === 'new' ? null : editing} onDone={(r) => { setEditing(null); if (r) setSelected(r.ngo.id); }} />
        </Modal>
      )}
    </>
  );
}
