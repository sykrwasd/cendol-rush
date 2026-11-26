/**
 * Keyboard, mouse and touch input -> game actions.
 *
 *   Q shave ice · W jelly · hold E santan · hold R gula · Space serve · X discard
 *   D durian · S sagu · A pulut (toggle condiments)
 *   1/2/3 select customer · Tab next customer · F fuzzy panel · P/Esc pause · M mute
 */
import * as THREE from 'three';

export const HOLD_ACTIONS = new Set(['santan', 'gula']);

const KEYMAP = {
  KeyQ: 'shave',
  KeyW: 'jelly',
  KeyE: 'santan',
  KeyR: 'gula',
  Space: 'serve',
  KeyX: 'discard',
  KeyD: 'durian',
  KeyS: 'sagu',
  KeyA: 'pulut',
  Digit1: 'select1',
  Digit2: 'select2',
  Digit3: 'select3',
  Numpad1: 'select1',
  Numpad2: 'select2',
  Numpad3: 'select3',
  Tab: 'selectNext',
  KeyF: 'fuzzy',
  KeyP: 'pause',
  Escape: 'escape',
  Enter: 'enter',
  KeyM: 'mute',
};

/**
 * @param {object} o
 * @param {HTMLElement} o.dom             canvas element for raycasting
 * @param {THREE.Camera} o.camera
 * @param {() => THREE.Object3D[]} o.pickables
 * @param {(action:string, down:boolean) => void} o.onAction   down=false only for hold releases
 * @param {(obj:THREE.Object3D|null) => void} o.onHover
 */
export function setupInput({ dom, camera, pickables, onAction, onHover }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const heldBy = new Map(); // action -> source ('key' | pointerId)

  const press = (action, source) => {
    if (HOLD_ACTIONS.has(action)) {
      if (heldBy.has(action)) return;
      heldBy.set(action, source);
    }
    onAction(action, true);
  };
  const release = (action, source) => {
    if (!HOLD_ACTIONS.has(action) || heldBy.get(action) !== source) return;
    heldBy.delete(action);
    onAction(action, false);
  };
  const releaseAll = () => {
    for (const [action] of heldBy) onAction(action, false);
    heldBy.clear();
  };

  // ---------- keyboard ----------
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (e.repeat) return;
    press(action, 'key');
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) release(action, 'key');
  });
  window.addEventListener('blur', releaseAll);

  // ---------- on-screen buttons (mouse + touch) ----------
  for (const btn of document.querySelectorAll('#actions .act')) {
    const action = btn.dataset.action;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      btn.setPointerCapture?.(e.pointerId);
      press(action, e.pointerId);
    });
    const up = (e) => release(action, e.pointerId);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- clicking the 3D stall / customers ----------
  const pick = (e) => {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables(), true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.action && !o.userData.customer) o = o.parent;
      if (o) return o;
    }
    return null;
  };

  dom.addEventListener('pointermove', (e) => {
    const o = pick(e);
    dom.style.cursor = o ? 'pointer' : 'default';
    onHover(o);
  });
  dom.addEventListener('pointerdown', (e) => {
    const o = pick(e);
    if (!o) return;
    e.preventDefault();
    if (o.userData.customer) {
      onAction('selectCustomer', true, o.userData.customer);
      return;
    }
    const action = o.userData.action;
    dom.setPointerCapture?.(e.pointerId);
    press(action, e.pointerId);
  });
  const up = (e) => {
    for (const [action, src] of [...heldBy]) if (src === e.pointerId) release(action, src);
  };
  dom.addEventListener('pointerup', up);
  dom.addEventListener('pointercancel', up);

  return { releaseAll };
}
