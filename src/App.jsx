import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChartColumn, CircleAlert, CircleCheck, GitCompareArrows, HeartHandshake, LayoutDashboard, Map as MapIcon, Network, RotateCcw, Store, Truck } from 'lucide-react';
import { engine, UiContext, useEngine } from './store/useEngine.js';
import { Modal } from './components/ui.jsx';
import { DonationForm } from './components/forms.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Donors from './pages/Donors.jsx';
import Ngos from './pages/Ngos.jsx';
import Matching from './pages/Matching.jsx';
import MapPage from './pages/MapPage.jsx';
import Deliveries from './pages/Deliveries.jsx';
import Analytics from './pages/Analytics.jsx';
import Lab from './pages/Lab.jsx';

const PAGES = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, page: Dashboard },
  { id: 'donors', label: 'Donors', icon: Store, page: Donors },
  { id: 'ngos', label: 'NGOs', icon: HeartHandshake, page: Ngos },
  { id: 'matching', label: 'Matching', icon: GitCompareArrows, page: Matching },
  { id: 'map', label: 'City map', icon: MapIcon, page: MapPage },
  { id: 'deliveries', label: 'Deliveries', icon: Truck, page: Deliveries },
  { id: 'analytics', label: 'Analytics', icon: ChartColumn, page: Analytics },
  { id: 'lab', label: 'DSA Lab', icon: Network, page: Lab },
];

const readHash = () => {
  const [id, param] = window.location.hash.replace(/^#\/?/, '').split('/');
  return { page: PAGES.find((p) => p.id === id) ?? PAGES[0], param };
};

export default function App() {
  const { state } = useEngine();
  const [route, setRoute] = useState(readHash);
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const toastTimer = useRef();

  useEffect(() => {
    const onHash = () => { setRoute(readHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    const timer = setInterval(() => engine.tick(), 400);
    return () => { window.removeEventListener('hashchange', onHash); clearInterval(timer); };
  }, []);

  const notify = useCallback((result, success) => {
    const bad = typeof result === 'object' && !result.ok;
    const text = bad ? result.error : success ?? result;
    clearTimeout(toastTimer.current);
    setToast({ bad, text });
    toastTimer.current = setTimeout(() => setToast(null), bad ? 6000 : 3500);
    return !bad;
  }, []);

  const ui = useMemo(() => ({
    notify,
    go: (id, param) => { window.location.hash = `/${id}${param ? `/${param}` : ''}`; },
    openDonation: () => setDialog('donation'),
    param: route.param,
  }), [notify, route.param]);

  const waiting = {
    matching: state.donations.filter((d) => d.status === 'available').length,
    deliveries: state.deliveries.filter((d) => ['assigned', 'in_transit'].includes(d.status)).length,
  };
  const Page = route.page.page;

  return (
    <UiContext.Provider value={ui}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
      <aside className="sidebar">
        <a className="brand" href="#/dashboard">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6v20M16 6l-8 9M16 6l8 9M8 15v8M24 15v8" /></svg>
          <span>Food Rescue <br />Network</span>
        </a>
        <nav aria-label="Main">
          {PAGES.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#/${id}`} aria-current={route.page.id === id ? 'page' : undefined}>
              <Icon size={18} aria-hidden="true" /><span>{label}</span>
              {waiting[id] > 0 && <em aria-label={`${waiting[id]} waiting`}>{waiting[id]}</em>}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <p>Simulated city and organisations. Saved in this browser only.</p>
          <button onClick={() => setDialog('reset')}><RotateCcw size={15} aria-hidden="true" /> Reset demo data</button>
        </div>
      </aside>

      <main id="main" tabIndex={-1}><Page key={route.page.id} /></main>

      {dialog === 'donation' && (
        <Modal title="Add a donation" onClose={() => setDialog(null)}>
          <DonationForm onDone={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === 'reset' && (
        <Modal title="Reset demo data?" narrow onClose={() => setDialog(null)}>
          <p>This clears every donor, NGO, donation and delivery you added and loads a fresh sample set with new expiry times.</p>
          <div className="actions end">
            <button className="btn" onClick={() => setDialog(null)}>Keep my data</button>
            <button className="btn danger" onClick={() => { engine.reset(); setDialog(null); notify('Demo data reset'); }}>Reset demo data</button>
          </div>
        </Modal>
      )}
      <div className="toast-region" role="status">
        {toast && <div className={`toast ${toast.bad ? 'bad' : ''}`}>{toast.bad ? <CircleAlert size={18} /> : <CircleCheck size={18} />}{toast.text}</div>}
        {!toast && engine.saveError && <div className="toast bad"><CircleAlert size={18} />Changes are not being saved: browser storage is full or disabled</div>}
      </div>
    </UiContext.Provider>
  );
}
