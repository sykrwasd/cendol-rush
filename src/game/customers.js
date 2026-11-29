/**
 * Capsule-shaped customers, the queue and the three counter slots.
 */
import * as THREE from 'three';
import { mesh } from './scene.js';
import { ORDER_MIN_ML, ORDER_MAX_ML, CONDIMENTS } from '../fuzzy/cendolFIS.js';
import { PERSONAS, personaOrder } from './personas.js';
import { lineup } from './lineup.js';

// The camera looks along +z, so +x is screen-left: slot 1 is on the left.
export const SLOT_X = [1.5, 0, -1.5];
const SLOT_Z = 1.05;
const QUEUE_START = new THREE.Vector3(3.3, 0, 1.95);
const QUEUE_STEP = new THREE.Vector3(0.75, 0, 0.28);
export const MAX_QUEUE = 5;
const SPAWN = new THREE.Vector3(10, 0, 2.9);
const EXIT = new THREE.Vector3(-11, 0, 2.9);
const SPEED = 1.9;

const BODY_COLORS = [0xf4a6a0, 0x9ccfb8, 0xb8d8e8, 0xf2c14e, 0xd9b8e8, 0xf7b267, 0x8fc6c0, 0xe8a0c8, 0xa7c957];
const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Random order: target ml for gula and santan (multiples of 5 within 30–80) and
 * optional condiments: none 45 % of the time, one 35 %, two 20 %.
 */
export function randomOrder() {
  const steps = (ORDER_MAX_ML - ORDER_MIN_ML) / 5;
  const ml = () => ORDER_MIN_ML + Math.floor(Math.random() * (steps + 1)) * 5;
  const r = Math.random();
  const count = r < 0.45 ? 0 : r < 0.8 ? 1 : 2;
  const condiments = [...CONDIMENTS].sort(() => Math.random() - 0.5).slice(0, count);
  condiments.sort((a, b) => CONDIMENTS.indexOf(a) - CONDIMENTS.indexOf(b));
  return { gula: ml(), santan: ml(), condiments };
}

export function describeOrder({ gula, santan }) {
  const g = gula < 45 ? 'Kurang manis' : gula > 65 ? 'Lebih manis' : 'Manis biasa';
  const s = santan < 45 ? 'kurang santan' : santan > 65 ? 'lebih santan' : 'santan biasa';
  return `${g}, ${s}`;
}

/** Display info for each condiment (label, swatch colour, key). */
export const CONDIMENT_INFO = {
  durian: { label: 'Durian', color: '#e8c33a', key: 'D' },
  sagu: { label: 'Sagu', color: '#cfe3e8', key: 'S' },
  pulut: { label: 'Pulut', color: '#f4efe4', key: 'A' },
};

/**
 * The capsule customer model (also used for the character roster avatars).
 * @param look { color, hat: 'songkok' | 'straw' | 'cap' | 'tudung' | 'none', hatColor? }
 */
export function buildBody({ color, hat = 'none', hatColor }) {
  const g = new THREE.Group();
  const skin = pick(SKIN);
  const body = mesh(new THREE.CapsuleGeometry(0.27, 0.62, 6, 14), color, { roughness: 0.6 });
  body.position.y = 0.58;
  g.add(body);
  // face plate (skin) on the front
  const face = mesh(new THREE.SphereGeometry(0.235, 16, 12, -Math.PI / 2.4, Math.PI / 1.2, Math.PI / 5, Math.PI / 2.6), skin, { cast: false });
  face.position.set(0, 0.86, 0.045);
  g.add(face);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x20140c, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeMat);
    eye.position.set(s * 0.085, 0.92, 0.27);
    eye.scale.set(1, 1.3, 0.6);
    g.add(eye);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.55 }));
    blush.position.set(s * 0.14, 0.85, 0.262);
    blush.rotation.y = s * 0.45;
    g.add(blush);
  }
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x5a1e10 });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 10, Math.PI), mouthMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.84, 0.272);
  const frown = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 5, 10, Math.PI), mouthMat);
  frown.position.set(0, 0.79, 0.272);
  const flat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.01), mouthMat);
  flat.position.set(0, 0.82, 0.275);
  g.add(smile, frown, flat);

  // arms
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.06, 0.25, 4, 8), color);
    arm.position.set(s * 0.31, 0.55, 0.02);
    arm.rotation.z = s * 0.25;
    g.add(arm);
  }

  // headwear
  if (hat === 'songkok') {
    const songkok = mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.13, 16), 0x1a1a1a);
    songkok.position.y = 1.2;
    g.add(songkok);
  } else if (hat === 'straw') {
    const brim = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 18), 0xe8c872, { flat: true });
    brim.position.y = 1.15;
    const crown = mesh(new THREE.ConeGeometry(0.24, 0.22, 14), 0xe0bb5a, { flat: true });
    crown.position.y = 1.26;
    g.add(brim, crown);
  } else if (hat === 'tudung') {
    // A cap over the top of the head plus a drape round the sides and back, open at the
    // front so the face shows (+z is the face; phi = PI/2 points that way in SphereGeometry).
    const col = hatColor ?? pick([0x7a4b9c, 0x3f7a6a, 0xd06a8a, 0x3a6fb0]);
    const opts = { mat: { side: THREE.DoubleSide } };
    const open = Math.PI * 0.3; // half-width of the face opening
    const tudung = new THREE.Group();
    const cap = mesh(new THREE.SphereGeometry(0.31, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), col, opts);
    const drape = mesh(new THREE.SphereGeometry(0.31, 20, 14, Math.PI / 2 + open, Math.PI * 2 - 2 * open, 0, Math.PI * 0.68), col, opts);
    drape.scale.set(1.04, 1.08, 1.04); // falls a little wider and lower than the head
    tudung.add(cap, drape);
    tudung.position.y = 0.88;
    tudung.rotation.x = -0.12;
    g.add(tudung);
    face.position.z = 0.06;
  } else if (hat === 'cap') {
    const cap = mesh(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), pick([0xc2412d, 0x3a6fb0, 0x2f5f24]));
    cap.position.y = 1.07;
    const peak = mesh(new THREE.BoxGeometry(0.26, 0.02, 0.18), cap.material.color.getHex());
    peak.position.set(0, 1.08, 0.25);
    g.add(cap, peak);
  }
  g.userData.mouths = { smile, frown, flat };
  g.userData.bodyMesh = body;
  // wrap so the figure can be scaled independently of the breathing animation
  const outer = new THREE.Group();
  g.scale.setScalar(1.3);
  outer.add(g);
  outer.userData = g.userData;
  return outer;
}

let nextId = 1;

export class Customer {
  /**
   * @param order    { gula, santan, condiments }
   * @param persona  character id from personas.js (who they are and what they say)
   * @param orderLine the line they say when ordering
   */
  constructor(order, persona = null, orderLine = null) {
    this.id = nextId++;
    this.order = order;
    this.persona = persona;
    this.orderLine = orderLine;
    this.waitLinesSaid = 0;
    this.group = buildBody(persona ? PERSONAS[persona].look : { color: pick(BODY_COLORS), hat: 'none' });
    this.group.userData.customer = this;
    this.group.position.copy(SPAWN);
    this.path = [];
    this.state = 'walking'; // walking | queue | atCounter | reacting | leaving | gone
    this.slot = -1;
    this.arrivedAt = null; // game time when reaching the counter
    this.walkPhase = Math.random() * 10;
    this.reaction = null;
    this.reactT = 0;
    this.selected = false;
    this.setMood('smile');
  }

  setMood(m) {
    const { mouths } = this.group.userData;
    for (const [k, v] of Object.entries(mouths)) v.visible = k === m;
  }

  walk(points, onArrive) {
    this.path = points.map((p) => p.clone());
    this.onArrive = onArrive;
  }

  react(kind) {
    this.reaction = kind;
    this.reactT = 0;
    this.state = 'reacting';
    this.setMood(kind === 'happy' ? 'smile' : kind === 'angry' ? 'frown' : 'flat');
  }

  /** World position of the top of the head (for overlays). */
  headPosition(out = new THREE.Vector3()) {
    return out.copy(this.group.position).add(new THREE.Vector3(0, 1.85, 0));
  }

  update(dt, t) {
    const g = this.group;
    const body = g;
    if (this.path.length) {
      const target = this.path[0];
      const d = target.clone().sub(g.position);
      d.y = 0;
      const dist = d.length();
      const step = SPEED * dt;
      if (dist <= step) {
        g.position.x = target.x;
        g.position.z = target.z;
        this.path.shift();
        if (!this.path.length) {
          const cb = this.onArrive;
          this.onArrive = null;
          cb?.(this);
        }
      } else {
        d.normalize();
        g.position.x += d.x * step;
        g.position.z += d.z * step;
        const yaw = Math.atan2(d.x, d.z);
        g.rotation.y += shortestAngle(g.rotation.y, yaw) * Math.min(1, dt * 10);
      }
      this.walkPhase += dt * 11;
      g.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07;
      body.rotation.z = Math.sin(this.walkPhase) * 0.06;
    } else {
      // idle: face the counter (towards -z) and breathe
      const face = this.state === 'atCounter' || this.state === 'reacting' ? Math.PI : -Math.PI / 2;
      g.rotation.y += shortestAngle(g.rotation.y, face) * Math.min(1, dt * 8);
      g.position.y = 0;
      body.rotation.z *= 0.9;
      const s = 1 + Math.sin(t * 2.2 + this.id) * 0.015;
      g.scale.set(1, s, 1);
    }

    if (this.state === 'reacting') {
      this.reactT += dt;
      const k = this.reactT;
      if (this.reaction === 'happy') g.position.y = Math.abs(Math.sin(k * 10)) * 0.28 * Math.max(0, 1 - k / 1.6);
      if (this.reaction === 'angry') g.position.x = SLOT_X[this.slot] + Math.sin(k * 45) * 0.06 * Math.max(0, 1 - k / 1.4);
      if (this.reaction === 'neutral') g.rotation.x = Math.sin(k * 8) * 0.08 * Math.max(0, 1 - k / 1.2);
    }

    // highlight the selected customer
    const glow = this.selected ? 0.18 + Math.sin(t * 5) * 0.08 : 0;
    const bodyMesh = g.userData.bodyMesh;
    bodyMesh.material.emissive.setRGB(glow, glow * 0.9, glow * 0.4);
  }
}

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Handles spawning, the queue and the counter slots.
 * Callbacks: onArriveAtCounter(customer), onWalkAway(customer)
 */
export class CustomerManager {
  constructor(scene, callbacks = {}) {
    this.appearances = {};
    this.scene = scene;
    this.cb = callbacks;
    this.slots = [null, null, null];
    this.queue = [];
    this.all = new Set();
    this.time = 0;
  }

  reset() {
    this.appearances = {}; // how many times each character came today
    for (const c of this.all) this.scene.remove(c.group);
    this.all.clear();
    this.slots = [null, null, null];
    this.queue = [];
  }

  queuePos(i) {
    return QUEUE_START.clone().add(QUEUE_STEP.clone().multiplyScalar(i));
  }

  /** Spawn a new customer. Returns false if the queue is full and they walk past. */
  /** One of the active characters, preferring one who is not already at the stall. */
  /**
   * Who comes next. Two rules:
   *  1. never someone who is already at the stall (no two Azhads at once), and
   *  2. whoever has come least often today, so everyone gets a fair turn.
   * Returns null when every character is already here: the next arrival waits.
   */
  pickPersona() {
    const present = new Set([...this.all].map((c) => c.persona)); // includes people still walking away
    const free = lineup().filter((id) => !present.has(id)); // only characters switched on
    if (!free.length) return null;
    const fewest = Math.min(...free.map((id) => this.appearances[id] ?? 0));
    return pick(free.filter((id) => (this.appearances[id] ?? 0) === fewest));
  }

  /** @returns true (joined the queue), false (queue full, walked away) or 'busy' (everyone is already here) */
  spawn() {
    const persona = this.pickPersona();
    if (!persona) return 'busy';
    this.appearances[persona] = (this.appearances[persona] ?? 0) + 1;
    const { order, line } = personaOrder(persona, randomOrder());
    const c = new Customer(order, persona, line);
    this.scene.add(c.group);
    this.all.add(c);
    if (this.queue.length >= MAX_QUEUE) {
      c.state = 'leaving';
      c.setMood('frown');
      c.walk([new THREE.Vector3(SPAWN.x - 2, 0, 3.6), new THREE.Vector3(EXIT.x, 0, 3.6)], () => this.remove(c));
      this.cb.onWalkAway?.(c);
      return false;
    }
    this.queue.push(c);
    c.state = 'walking';
    this.reflowQueue();
    return true;
  }

  reflowQueue() {
    this.queue.forEach((c, i) => {
      const p = this.queuePos(i);
      c.walk([p], () => { c.state = 'queue'; });
    });
  }

  freeSlot() {
    return this.slots.findIndex((s) => s === null);
  }

  /** Customer at a counter slot who is waiting to be served (or null). */
  waiting(slot) {
    const c = this.slots[slot];
    return c && c.state === 'atCounter' ? c : null;
  }

  update(dt, t, gameTime) {
    this.time = gameTime;
    // fill free slots from the queue
    let slot = this.freeSlot();
    while (slot !== -1 && this.queue.length) {
      const c = this.queue.shift();
      this.slots[slot] = c;
      c.slot = slot;
      c.state = 'walking';
      const x = SLOT_X[slot];
      c.walk([new THREE.Vector3(x, 0, 1.95), new THREE.Vector3(x, 0, SLOT_Z)], () => {
        c.state = 'atCounter';
        c.arrivedAt = this.time;
        this.cb.onArriveAtCounter?.(c);
      });
      this.reflowQueue();
      slot = this.freeSlot();
    }

    for (const c of this.all) {
      // mood while waiting mirrors the waitTime terms
      if (c.state === 'atCounter') {
        const w = gameTime - c.arrivedAt;
        c.setMood(w > 150 ? 'frown' : w > 60 ? 'flat' : 'smile');
      }
      c.update(dt, t);
      // after reacting for 1.5 s (game time), walk away and free the slot
      if (c.state === 'reacting' && c.reactT > 1.5) this.leave(c);
    }
  }

  /** Customer was served: react, then leave and free the slot. */
  dismiss(c, reaction) {
    c.react(reaction);
  }

  leave(c) {
    if (this.slots[c.slot] === c) this.slots[c.slot] = null;
    c.state = 'leaving';
    c.group.rotation.x = 0;
    const x = c.group.position.x;
    c.walk([new THREE.Vector3(x, 0, 2.7), new THREE.Vector3(EXIT.x, 0, 3.2)], () => this.remove(c));
  }

  remove(c) {
    this.scene.remove(c.group);
    this.all.delete(c);
    c.state = 'gone';
  }

  pickables() {
    return [...this.all].filter((c) => c.state === 'atCounter').map((c) => c.group);
  }
}
