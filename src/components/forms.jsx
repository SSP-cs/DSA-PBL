import { useState } from 'react';
import { flushSync } from 'react-dom';
import { CATEGORIES } from '../data/constants.js';
import { useEngine, useUi } from '../store/useEngine.js';
import { CityMap } from './CityMap.jsx';
import { Field } from './ui.jsx';

const DONOR_TYPES = ['Restaurant', 'Bakery', 'Cafeteria', 'Cafe', 'Grocery', 'Event venue'];
const NGO_TYPES = ['NGO', 'Shelter', 'Community kitchen', "Children's home", 'Care home', 'Food bank'];

/** datetime-local inputs work in local time without a zone. */
const toInput = (t) => {
  const d = new Date(t);
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromInput = (s) => (s ? new Date(s).getTime() : NaN);

function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const set = (patch) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))));
  };
  return { values, errors, set, setErrors, bind: (name) => ({ value: values[name], onChange: (e) => set({ [name]: e.target.value }) }) };
}

function LocationPicker({ form }) {
  const { values, errors, set, bind } = form;
  const placed = values.x !== '' && values.y !== '';
  return (
    <fieldset className="location">
      <legend>Location</legend>
      <CityMap labels={false} title="Click to set the location" onPick={(x, y) => set({ x, y })} pin={placed ? { x: Number(values.x), y: Number(values.y) } : null} />
      <div className="row">
        <Field label="East (km)" error={errors.x} hint="0 to 12">{(p) => <input {...p} type="number" step="any" {...bind('x')} />}</Field>
        <Field label="South (km)" error={errors.y} hint="0 to 8">{(p) => <input {...p} type="number" step="any" {...bind('y')} />}</Field>
      </div>
      <p className="hint">Click the map or type coordinates on the city grid.</p>
    </fieldset>
  );
}

function FormShell({ form, submit, action, onDone, onSuccess, children }) {
  const { notify } = useUi();
  const onSubmit = (event) => {
    event.preventDefault();
    const formEl = event.currentTarget;
    const result = submit();
    if (!result.ok && Object.keys(result.errors).length) {
      // Messages sit beside the fields; take the user to the first one.
      flushSync(() => form.setErrors(result.errors));
      formEl.querySelector('.invalid input, .invalid select')?.focus();
      return;
    }
    if (notify(result, onSuccess?.(result))) onDone(result);
  };
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid"><div className="form-col">{children}</div><LocationPicker form={form} /></div>
      <div className="actions end">
        <button type="button" className="btn" onClick={() => onDone()}>Cancel</button>
        <button className="btn primary">{action}</button>
      </div>
    </form>
  );
}

export function DonationForm({ onDone }) {
  const { engine, state } = useEngine();
  const [now] = useState(Date.now);
  const first = state.donors[0];
  const form = useForm({
    donorId: first.id, title: '', category: CATEGORIES[0], quantity: '', x: first.x, y: first.y,
    preparedAt: toInput(now - 3600e3), expiresAt: toInput(now + 3 * 3600e3),
  });
  const { values, errors, set, bind } = form;
  const chooseDonor = (e) => {
    const donor = engine.donor(e.target.value);
    set({ donorId: donor.id, x: donor.x, y: donor.y });
  };
  const presets = [['35 min', 35 / 60], ['2 h', 2], ['6 h', 6], ['1 day', 24]];

  return (
    <FormShell
      form={form} action="Add donation" onDone={onDone}
      submit={() => engine.addDonation({ ...values, preparedAt: fromInput(values.preparedAt), expiresAt: fromInput(values.expiresAt) })}
      onSuccess={(r) => {
        if (!r.ok) return '';
        const rank = engine.heap.toSortedArray().findIndex((d) => d.id === r.donation.id) + 1;
        return rank === 1 ? `${r.donation.id} added. It expires first, so it is now at the top of the queue` : `${r.donation.id} added at position ${rank} in the queue`;
      }}
    >
      <Field label="Donor" error={errors.donorId}>{(p) => <select {...p} value={values.donorId} onChange={chooseDonor}>{state.donors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field>
      <Field label="Food" error={errors.title}>{(p) => <input {...p} placeholder="Vegetable biryani trays" {...bind('title')} />}</Field>
      <div className="row">
        <Field label="Category" error={errors.category}>{(p) => <select {...p} {...bind('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
        <Field label="Quantity (kg)" error={errors.quantity}>{(p) => <input {...p} type="number" min="0" step="any" {...bind('quantity')} />}</Field>
      </div>
      <Field label="Prepared at" error={errors.preparedAt}>{(p) => <input {...p} type="datetime-local" {...bind('preparedAt')} />}</Field>
      <Field label="Expires at" error={errors.expiresAt}>{(p) => <input {...p} type="datetime-local" {...bind('expiresAt')} />}</Field>
      <div className="presets"><span>Expires in</span>{presets.map(([text, h]) => <button type="button" key={text} onClick={() => set({ expiresAt: toInput(Date.now() + h * 3600e3) })}>{text}</button>)}</div>
    </FormShell>
  );
}

export function DonorForm({ onDone }) {
  const { engine } = useEngine();
  const form = useForm({ name: '', type: DONOR_TYPES[0], contact: '', x: '', y: '' });
  const { values, errors, bind } = form;
  return (
    <FormShell form={form} action="Register donor" onDone={onDone} submit={() => engine.registerDonor(values)} onSuccess={(r) => (r.ok ? `${r.donor.name} registered` : '')}>
      <Field label="Business name" error={errors.name}>{(p) => <input {...p} {...bind('name')} />}</Field>
      <Field label="Type">{(p) => <select {...p} {...bind('type')}>{DONOR_TYPES.map((t) => <option key={t}>{t}</option>)}</select>}</Field>
      <Field label="Contact person" error={errors.contact}>{(p) => <input {...p} {...bind('contact')} />}</Field>
    </FormShell>
  );
}

export function NgoForm({ ngo, onDone }) {
  const { engine } = useEngine();
  const form = useForm(ngo ? { ...ngo, needs: { ...ngo.needs } } : { name: '', type: NGO_TYPES[0], x: '', y: '', capacity: '', accepts: [], needs: {} });
  const { values, errors, set, bind } = form;
  const toggle = (c) => set({ accepts: values.accepts.includes(c) ? values.accepts.filter((x) => x !== c) : [...values.accepts, c] });
  return (
    <FormShell form={form} action={ngo ? 'Save changes' : 'Add NGO'} onDone={onDone} submit={() => engine.saveNgo(values, ngo?.id)} onSuccess={(r) => (r.ok ? `${r.ngo.name} ${ngo ? 'updated' : 'added and indexed in the quadtree'}` : '')}>
      <Field label="Name" error={errors.name}>{(p) => <input {...p} {...bind('name')} />}</Field>
      <div className="row">
        <Field label="Type">{(p) => <select {...p} {...bind('type')}>{NGO_TYPES.map((t) => <option key={t}>{t}</option>)}</select>}</Field>
        <Field label="Storage capacity (kg)" error={errors.capacity}>{(p) => <input {...p} type="number" min="0" step="any" {...bind('capacity')} />}</Field>
      </div>
      <fieldset className={`needs ${errors.accepts ? 'invalid' : ''}`}>
        <legend>Food accepted and quantity required</legend>
        {CATEGORIES.map((c) => {
          const on = values.accepts.includes(c);
          return (
            <div key={c}>
              <label><input type="checkbox" checked={on} onChange={() => toggle(c)} />{c}</label>
              <input type="number" min="0" step="any" aria-label={`${c} required, kg`} placeholder="0" disabled={!on} value={on ? values.needs[c] ?? '' : ''} onChange={(e) => set({ needs: { ...values.needs, [c]: e.target.value }, accepts: values.accepts })} />
              <span>kg</span>
            </div>
          );
        })}
        {errors.accepts && <small>{errors.accepts}</small>}
      </fieldset>
    </FormShell>
  );
}
