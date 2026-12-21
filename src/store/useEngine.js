import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { Engine } from './engine.js';

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // storage disabled: the app still runs, without saving
  }
}

export const engine = new Engine({ storage: browserStorage() });

/** Subscribe a component to every engine change. */
export function useEngine() {
  const version = useSyncExternalStore(engine.subscribe, engine.getVersion);
  return { engine, state: engine.state, version };
}

/** Current time, refreshed on an interval so countdowns stay honest. */
export function useNow(interval = 5000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return now;
}

export const UiContext = createContext(null);
/** { notify(result or text, successText), go(page, param), openDonation(), param } */
export const useUi = () => useContext(UiContext);
