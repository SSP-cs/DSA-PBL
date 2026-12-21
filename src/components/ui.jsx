import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { NEAR_EXPIRY_MINUTES, STATUS } from '../data/constants.js';

export const num = (n, digits = 0) => n.toLocaleString('en', { maximumFractionDigits: digits, minimumFractionDigits: digits });

export function duration(minutes) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`;
}

export const clockTime = (t) => new Date(t).toLocaleString('en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function PageHead({ title, children, note }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{note && <p>{note}</p>}</div>
      {children && <div className="actions">{children}</div>}
    </header>
  );
}

export function Panel({ title, note, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {title && <div className="panel-head"><div><h2>{title}</h2>{note && <p>{note}</p>}</div>{action}</div>}
      {children}
    </section>
  );
}

export function Status({ value }) {
  const { label, tone } = STATUS[value];
  return <span className={`status ${tone}`}><i aria-hidden="true" />{label}</span>;
}

/** Time left before expiry. The wording carries the state, not just the colour. */
export function TimeLeft({ expiresAt, now }) {
  const minutes = (expiresAt - now) / 60000;
  if (minutes <= 0) return <span className="time-left now">Expired</span>;
  return <span className={`time-left ${minutes < 60 ? 'now' : minutes < NEAR_EXPIRY_MINUTES ? 'soon' : ''}`}>{duration(minutes)} left</span>;
}

export function Meter({ value, max, label, tone = '' }) {
  const percent = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`meter ${tone}`} role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="empty"><strong>{title}</strong>{children}</div>;
}

export function Segmented({ label, value, options, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export function Field({ label, error, hint, children, className = '' }) {
  const id = useId();
  return (
    <div className={`field ${error ? 'invalid' : ''} ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': error || hint ? `${id}-note` : undefined })}
      {(error || hint) && <small id={`${id}-note`}>{error || hint}</small>}
    </div>
  );
}

export function Modal({ title, onClose, narrow, children }) {
  const ref = useRef();
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} className={narrow ? 'narrow' : ''} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="dialog-head">
        <h2 id={id}>{title}</h2>
        <button className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </div>
      {children}
    </dialog>
  );
}
