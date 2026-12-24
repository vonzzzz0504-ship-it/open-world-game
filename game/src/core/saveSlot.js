// One saved voyage, kept in the browser when it allows that and quietly skipped when it does not.
import { SAVE_KEY } from '../config.js';

export function loadVoyage() {
  try {
    const voyage = JSON.parse(window.localStorage.getItem(SAVE_KEY));
    return voyage && Array.isArray(voyage.lamps) && Array.isArray(voyage.glass) && Number.isFinite(voyage.sea) ? voyage : null;
  } catch {
    return null;
  }
}

export function saveVoyage(voyage) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(voyage));
  } catch {
    // A sandboxed page has no storage; the voyage simply lasts as long as the tab.
  }
}
