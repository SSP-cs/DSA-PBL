import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useEngine, useNow, useUi } from '../store/useEngine.js';
import { SAFETY_MINUTES } from '../dsa/matching.js';
import { CityMap } from '../components/CityMap.jsx';
import { DecisionTable, marksFor, Pipeline, ScoreBreakdown } from '../components/MatchView.jsx';
import { duration, Empty, num, PageHead, Panel, TimeLeft } from '../components/ui.jsx';

const lower = (s) => s[0].toLowerCase() + s.slice(1);

export default function Matching() {
  const { engine, state } = useEngine();
  const { notify, go, openDonation } = useUi();
  const now = useNow();
  const [choice, setChoice] = useState(null);
  const match = engine.recommend();

  if (!match) {
    return (
      <>
        <PageHead title="Matching" />
        <Empty title="No donations are waiting">
          <p>The min-heap is empty. Add a donation to match it with an NGO.</p>
          <div className="actions"><button className="btn primary" onClick={openDonation}>Add donation</button><button className="btn" onClick={() => go('deliveries')}>View deliveries</button></div>
        </Empty>
      </>
    );
  }

  const { donation, best } = match;
  const chosen = match.candidates.find((c) => c.ngo.id === choice) ?? best;
  const donor = engine.donor(donation.donorId);
  const nearest = [...match.candidates, ...match.rejected].sort((a, b) => a.straightKm - b.straightKm)[0];
  const next = engine.heap.toSortedArray()[1];

  const confirm = () => {
    const result = engine.confirmMatch(donation.id, chosen.ngo.id);
    if (notify(result, `${donation.id} matched to ${chosen.ngo.name}`)) go('deliveries', result.delivery.id);
  };
  const hold = () => notify(engine.holdDonation(donation.id), `${donation.id} is on hold. Return it to the queue from Donors`);
  const reject = () => {
    notify(engine.declineMatch(donation.id, chosen.ngo.id), `${chosen.ngo.name} rejected for this donation`);
    setChoice(null);
  };

  return (
    <>
      <PageHead title="Matching">
        <label className="inline">Search radius <select value={state.settings.radiusKm} onChange={(e) => engine.updateSettings({ radiusKm: Number(e.target.value) })}>{[2, 3, 4, 6].map((r) => <option key={r} value={r}>{r} km</option>)}</select></label>
        <label className="inline">Optimise routes for <select value={state.settings.metric} onChange={(e) => engine.updateSettings({ metric: e.target.value })}><option value="minutes">Travel time</option><option value="km">Distance</option></select></label>
      </PageHead>

      <section className="focus">
        <div><small>Most urgent donation</small><h2>{donation.title}</h2><p>{donor.name}, {donation.category.toLowerCase()}, {donation.quantity} kg</p></div>
        <div className="focus-side"><TimeLeft expiresAt={donation.expiresAt} now={now} />{next && <span>Next up: {next.title}, {duration((next.expiresAt - now) / 60000)} left</span>}</div>
      </section>
      <Pipeline match={match} engine={engine} />

      <div className="grid wide-left top">
        <Panel>
          <CityMap
            donors={[{ ...donor, x: donation.x, y: donation.y }]} ngos={state.ngos.filter((n) => n.active)} marks={marksFor(match)}
            circle={{ x: donation.x, y: donation.y, r: match.radius }}
            routes={[...match.candidates.filter((c) => c !== chosen).map((c) => ({ route: c.route, tone: 'alt' })), ...(chosen ? [{ route: chosen.route }] : [])]}
          />
          <ul className="legend under"><li><i className="k-best" />Best match</li><li><i className="k-ngo" />Other candidate</li><li><i className="k-no" />Rejected</li><li><i className="k-radius" />Quadtree search area</li><li><i className="k-route" />Selected route</li></ul>
        </Panel>

        {chosen ? (
          <Panel className="recommend">
            <div className="rec-head">
              <div><small>{chosen === best ? 'Recommended NGO' : 'Your choice, not the top score'}</small><h2>{chosen.ngo.name}</h2><p>{chosen.ngo.type}</p></div>
              <div className="big-score">{Math.round(chosen.score)}<small>/ 100</small></div>
            </div>
            <ul className="reasons">
              <li><Check size={16} />Accepts {donation.category.toLowerCase()} and needs {num(chosen.needKg)} kg</li>
              <li><Check size={16} />{num(chosen.freeKg)} kg of storage free for {donation.quantity} kg</li>
              <li><Check size={16} />{num(chosen.route.km, 1)} km by road, {num(chosen.straightKm, 1)} km in a straight line</li>
              <li><Check size={16} />Delivered in {duration(chosen.etaMinutes)}, {duration(chosen.spareMinutes)} before expiry</li>
            </ul>
            {nearest.ngo.id !== chosen.ngo.id && (
              <p className="why-not"><strong>Why not the nearest?</strong> {nearest.ngo.name} is {num(nearest.straightKm, 1)} km away but {nearest.reason ? `was ruled out: ${lower(nearest.reason)}.` : `scores ${Math.round(nearest.score)}.`}</p>
            )}
            <h3>Score breakdown</h3>
            <ScoreBreakdown candidate={chosen} />
            <button className="btn primary block" onClick={confirm}>Confirm match<ArrowRight size={17} /></button>
            <div className="actions split">
              <button className="btn" onClick={reject}>Reject this NGO</button>
              <button className="btn" onClick={hold}>Put on hold</button>
            </div>
          </Panel>
        ) : (
          <Panel className="recommend">
            <Empty title="No NGO can take this donation">
              <p>All {match.rejected.length} NGOs within {num(match.radius)} km were ruled out. The reasons are listed below.</p>
              {donation.declinedNgoIds.length > 0 && <button className="btn primary" onClick={() => notify(engine.clearDeclines(donation.id), 'Rejected NGOs are back in consideration')}>Reconsider rejected NGOs</button>}
              <button className="btn" onClick={hold}>Put on hold and continue</button>
            </Empty>
          </Panel>
        )}
      </div>

      <h2 className="section-title">Every NGO considered</h2>
      <DecisionTable match={match} chosenId={chosen?.ngo.id} onChoose={setChoice} />
      <p className="hint">Each NGO is checked for category, need, storage, an open road and expiry, with a {SAFETY_MINUTES} minute margin. Those that pass are scored. Select a ranked NGO to compare its route.</p>
    </>
  );
}
