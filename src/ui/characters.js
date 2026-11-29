/**
 * Character roster (main menu): every customer character with a turning 3D avatar,
 * their personality from the voice script, and a 🔊 button that plays a random
 * recorded line while the avatar "talks".
 *
 * One small WebGL renderer draws each avatar in turn and copies it into that card's
 * 2D canvas, so six cards cost one WebGL context.
 */
import * as THREE from 'three';
import { PERSONAS, PERSONA_IDS, linesOf } from '../game/personas.js';
import { isInLineup, setInLineup, resetLineup, lineup, lineupChanged } from '../game/lineup.js';
import { buildBody } from '../game/customers.js';
import { hasVoice, playVoice, stopVoice, PRIORITY } from '../game/voices.js';

const W = 220; // avatar size in CSS px
const H = 240;
const KIND_LABEL = { order: 'Order', wait: 'Waiting', happy: 'Happy', soso: 'So-so', angry: 'Angry' };

export class CharacterRoster {
  /**
   * @param root     screen element to render into
   * @param isMuted  () => boolean (global mute)
   */
  constructor(root, { isMuted = () => false, onBack } = {}) {
    this.root = root;
    this.isMuted = isMuted;
    this.onBack = onBack;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.speaking = null; // persona id currently talking

    // shared renderer + studio lighting
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(W, H, false);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x7a5a3a, 1.6));
    const key = new THREE.DirectionalLight(0xffe0b0, 2.2);
    key.position.set(2, 3, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xb8e0ff, 0.8);
    rim.position.set(-3, 2, -2);
    this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
    this.camera.position.set(0, 1.25, 4.4);
    this.camera.lookAt(0, 0.98, 0);

    root.innerHTML = `
      <div class="ch-wrap">
        <header class="ch-header">
          <div>
            <h1>Characters</h1>
            <p>Meet the regulars of Cendol Rush. Press 🔊 to hear a random line in their own voice.
              Use the switch to choose who comes to the stall.</p>
            <div class="ch-lineup"><span class="ch-lineup-count"></span>
              <button class="btn small ghost" data-act="reset">↺ Reset lineup</button></div>
          </div>
          <button class="btn ghost" data-act="back">← Back to menu</button>
        </header>
        <div class="ch-grid"></div>
      </div>`;
    root.querySelector('[data-act="back"]').addEventListener('click', () => this.onBack?.());
    root.querySelector('[data-act="reset"]').addEventListener('click', () => {
      resetLineup();
      this.refresh();
    });

    this.cards = PERSONA_IDS.map((id, i) => this.buildCard(id, i));
  }

  buildCard(id, index) {
    const p = PERSONAS[id];
    const el = document.createElement('article');
    el.className = 'ch-card';
    el.innerHTML = `
      <div class="ch-stage">
        <canvas width="${W * this.dpr}" height="${H * this.dpr}" style="width:${W}px;height:${H}px"></canvas>
        <q class="ch-say"></q>
        <span class="ch-badge"></span>
      </div>
      <h2></h2>
      <div class="ch-role"></div>
      <p class="ch-about"></p>
      <div class="ch-foot">
        <span class="ch-count"></span>
        <button class="btn small ch-play" title="Play a random line">🔊 Play voice</button>
      </div>
      <label class="ch-toggle" title="Does this character come to the stall?">
        <input type="checkbox"><span class="ch-switch"></span><span class="ch-toggle-text"></span>
      </label>`;
    // text from data: set with textContent
    el.querySelector('h2').textContent = p.name;
    el.querySelector('.ch-role').textContent = p.role;
    el.querySelector('.ch-about').textContent = p.about;
    this.root.querySelector('.ch-grid').appendChild(el);

    const model = buildBody(p.look);
    const { smile, frown, flat } = model.userData.mouths;
    frown.visible = false;
    flat.visible = false;
    smile.visible = true;
    model.visible = false;
    this.scene.add(model);

    const card = {
      id,
      el,
      model,
      mouths: { smile, flat },
      ctx: el.querySelector('canvas').getContext('2d'),
      say: el.querySelector('.ch-say'),
      button: el.querySelector('.ch-play'),
      phase: index * 1.3, // so they don't all sway in sync
      talkT: 0,
    };
    card.button.addEventListener('click', () => this.speak(card));
    el.querySelector('.ch-stage').addEventListener('click', () => this.speak(card));
    card.toggle = el.querySelector('.ch-toggle input');
    card.toggle.addEventListener('change', () => {
      if (!setInLineup(id, card.toggle.checked)) {
        card.toggle.checked = true; // the last one in the lineup stays on
        this.showLine(card, 'At least one customer has to stay in the game!');
      }
      this.refresh();
    });
    return card;
  }

  /** Refresh recorded counts / availability (voice files may have changed). */
  refresh() {
    for (const c of this.cards) {
      const recorded = linesOf(c.id).filter((l) => hasVoice(l.file));
      const active = isInLineup(c.id);
      c.recorded = recorded;
      c.el.classList.toggle('inactive', !active);
      c.toggle.checked = active;
      c.el.querySelector('.ch-toggle-text').textContent = active ? 'In the game' : 'Day off';
      c.el.querySelector('.ch-badge').textContent = active ? 'In the game' : recorded.length ? 'Day off' : 'Coming soon';
      c.el.querySelector('.ch-badge').classList.toggle('soon', !active);
      c.el.querySelector('.ch-count').textContent = recorded.length ? `${recorded.length}/15 lines recorded` : 'Not recorded yet';
      c.button.disabled = !recorded.length;
    }
    const n = lineup().length;
    this.root.querySelector('.ch-lineup-count').textContent = `${n} of ${this.cards.length} characters in the game`;
    this.root.querySelector('[data-act="reset"]').hidden = !lineupChanged();
  }

  /** Play a random recorded line of this character and animate them talking. */
  speak(card) {
    if (!card.recorded?.length) return;
    if (this.isMuted()) {
      this.showLine(card, '🔇 Sound is muted (press M)');
      return;
    }
    // avoid repeating the line that was just played
    const pool = card.recorded.length > 1 ? card.recorded.filter((l) => l.file !== card.lastFile) : card.recorded;
    const line = pool[Math.floor(Math.random() * pool.length)];
    card.lastFile = line.file;
    for (const c of this.cards) {
      if (c === card) continue;
      this.stopTalking(c);
      c.say.classList.remove('show'); // only the one talking has a bubble
    }
    const audio = playVoice(line.file, PRIORITY.reaction, { force: true, onEnd: () => this.stopTalking(card) });
    if (!audio) return;
    this.speaking = card.id;
    card.talkT = 0;
    card.el.classList.add('talking');
    this.showLine(card, line.text, KIND_LABEL[line.kind]);
  }

  showLine(card, text, kind = '') {
    card.say.textContent = text;
    card.say.dataset.kind = kind;
    card.say.classList.remove('show');
    void card.say.offsetWidth; // restart the pop-in
    card.say.classList.add('show');
    clearTimeout(card.hideTimer);
    card.hideTimer = setTimeout(() => card.say.classList.remove('show'), 3500);
  }

  stopTalking(card) {
    card.el.classList.remove('talking');
    card.mouths.smile.visible = true;
    card.mouths.flat.visible = false;
    if (this.speaking === card.id) this.speaking = null;
  }

  show() {
    this.root.classList.remove('hidden');
    this.refresh();
  }

  hide() {
    stopVoice();
    for (const c of this.cards) this.stopTalking(c);
    this.root.classList.add('hidden');
  }

  /** Called every frame while the roster is open. */
  update(dt, t) {
    if (this.root.classList.contains('hidden')) return;
    for (const c of this.cards) {
      const m = c.model;
      const talking = this.speaking === c.id;
      c.talkT += dt;
      // gentle idle sway; a happy bounce and quick "mouth flaps" while talking
      m.rotation.y = Math.sin(t * 0.6 + c.phase) * 0.45;
      m.position.y = talking ? Math.abs(Math.sin(c.talkT * 9)) * 0.12 : Math.sin(t * 2 + c.phase) * 0.02;
      const s = 1 + (talking ? Math.sin(c.talkT * 18) * 0.025 : 0);
      m.scale.set(1, s, 1);
      if (talking) {
        const open = Math.floor(c.talkT / 0.11) % 2 === 0;
        c.mouths.smile.visible = !open;
        c.mouths.flat.visible = open;
      }
      // render this avatar alone and copy it into its card
      for (const o of this.cards) o.model.visible = o === c;
      this.renderer.render(this.scene, this.camera);
      c.ctx.clearRect(0, 0, c.ctx.canvas.width, c.ctx.canvas.height);
      c.ctx.drawImage(this.renderer.domElement, 0, 0);
    }
  }
}
