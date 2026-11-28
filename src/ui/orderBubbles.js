/**
 * HTML order bubbles and reaction pop-ups that follow customers in 3D.
 */
import * as THREE from 'three';
import { describeOrder, CONDIMENT_INFO } from '../game/customers.js';
import { PERSONAS } from '../game/personas.js';


const BAR_MAX = 100; // bars are drawn on a 0–100 ml scale (same as the pour meters)
const v = new THREE.Vector3();

export class OrderBubbles {
  constructor(root, camera, onSelect) {
    this.root = root;
    this.camera = camera;
    this.onSelect = onSelect;
    this.map = new Map();
  }

  project(worldPos) {
    v.copy(worldPos).project(this.camera);
    return {
      x: ((v.x + 1) / 2) * this.root.clientWidth,
      y: ((1 - v.y) / 2) * this.root.clientHeight,
      visible: v.z < 1,
    };
  }

  add(customer) {
    const el = document.createElement('div');
    el.className = 'bubble';
    const { gula, santan, condiments } = customer.order;
    const extras = condiments.length
      ? `<div class="bubble-cond">+ ${condiments
          .map((c) => `<span style="--c:${CONDIMENT_INFO[c].color}">${CONDIMENT_INFO[c].label}</span>`)
          .join('')}</div>`
      : '';
    el.innerHTML = `
      <div class="bubble-head"><span class="slot">${customer.slot + 1}</span><span class="who"></span><span class="wait">0s</span></div>
      <q class="bubble-say"></q>
      <div class="bubble-desc">${describeOrder(customer.order)}</div>
      <div class="obar gula"><b>🍯</b><div class="obar-track"><i style="width:${(gula / BAR_MAX) * 100}%"></i></div><span>${gula}ml</span></div>
      <div class="obar santan"><b>🥥</b><div class="obar-track"><i style="width:${(santan / BAR_MAX) * 100}%"></i></div><span>${santan}ml</span></div>
      ${extras}`;
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.onSelect(customer);
    });
    // who they are and what they said (textContent: never parsed as HTML)
    const p = customer.persona && PERSONAS[customer.persona];
    const who = el.querySelector('.who');
    if (p) {
      who.textContent = p.name;
      who.title = p.role;
    } else who.remove();
    const say = el.querySelector('.bubble-say');
    if (customer.orderLine) say.textContent = customer.orderLine.text;
    else say.remove();
    this.root.appendChild(el);
    this.map.set(customer, { el, wait: el.querySelector('.wait'), say: customer.orderLine ? say : null });
  }

  /** Replace what the customer is saying in their bubble (e.g. a "hurry up" line). */
  say(customer, text) {
    const b = this.map.get(customer);
    if (!b?.say) return;
    b.say.textContent = text;
    b.say.classList.remove('complain');
    void b.say.offsetWidth; // restart the pop animation
    b.say.classList.add('complain');
  }

  remove(customer) {
    const b = this.map.get(customer);
    if (!b) return;
    b.el.remove();
    this.map.delete(customer);
  }

  clear() {
    for (const c of [...this.map.keys()]) this.remove(c);
    this.root.querySelectorAll('.reaction').forEach((n) => n.remove());
  }

  update(gameTime, selected) {
    for (const [c, b] of this.map) {
      const p = this.project(c.headPosition(v.clone()));
      b.el.style.left = `${p.x}px`;
      b.el.style.top = `${p.y}px`;
      b.el.style.display = p.visible ? '' : 'none';
      b.el.classList.toggle('selected', c === selected);
      const w = gameTime - c.arrivedAt;
      b.wait.textContent = `⏱ ${Math.floor(w)}s`;
      b.wait.className = `wait ${w > 150 ? 'long' : w > 60 ? 'okay' : ''}`;
    }
  }

  reaction(customer, kind, satisfaction, tip, line = '') {
    const el = document.createElement('div');
    el.className = 'reaction';
    const emoji = { happy: '😄', neutral: '😐', angry: '😠' }[kind];
    el.innerHTML = `${emoji}<small class="${kind}">${satisfaction.toFixed(0)} · +RM${tip.toFixed(2)}</small>`;
    if (line) {
      const q = document.createElement('q');
      q.textContent = line; // textContent: never treated as HTML
      el.appendChild(q);
    }
    const p = this.project(customer.headPosition(v.clone()));
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }

  walkAway(customer) {
    const el = document.createElement('div');
    el.className = 'reaction';
    el.innerHTML = `😤<small class="angry">Queue too long!</small>`;
    const p = this.project(customer.headPosition(v.clone()));
    el.style.left = `${Math.min(this.root.clientWidth - 80, p.x)}px`;
    el.style.top = `${p.y}px`;
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }
}


