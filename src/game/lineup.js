/**
 * The lineup: which characters come to the stall. Players switch characters on and off
 * on the Characters page; the choice is saved in the browser (localStorage).
 * ACTIVE_PERSONAS in personas.js is the default lineup.
 */
import { ACTIVE_PERSONAS, PERSONA_IDS } from './personas.js';

const KEY = 'cendol-rush.lineup';
const storage = () => (typeof localStorage !== 'undefined' ? localStorage : null);

function load() {
  try {
    const saved = JSON.parse(storage()?.getItem(KEY) ?? 'null');
    if (Array.isArray(saved)) {
      const known = saved.filter((id) => PERSONA_IDS.includes(id));
      if (known.length) return new Set(known);
    }
  } catch { /* nothing saved, or unreadable: use the default */ }
  return new Set(ACTIVE_PERSONAS);
}

let enabled = load();
const save = () => {
  try { storage()?.setItem(KEY, JSON.stringify([...enabled])); } catch { /* private mode etc. */ }
};

/** Characters in the game, in roster order. */
export const lineup = () => PERSONA_IDS.filter((id) => enabled.has(id));

export const isInLineup = (id) => enabled.has(id);

/**
 * Switch a character on or off.
 * @returns false if refused: the last character in the lineup cannot be switched off
 */
export function setInLineup(id, on) {
  if (!PERSONA_IDS.includes(id)) return false;
  if (!on && enabled.has(id) && enabled.size <= 1) return false;
  if (on) enabled.add(id);
  else enabled.delete(id);
  save();
  return true;
}

/** Back to the default lineup (ACTIVE_PERSONAS). */
export function resetLineup() {
  enabled = new Set(ACTIVE_PERSONAS);
  save();
}

/** Is the lineup different from the default? */
export const lineupChanged = () => {
  const d = new Set(ACTIVE_PERSONAS);
  return d.size !== enabled.size || [...enabled].some((id) => !d.has(id));
};
