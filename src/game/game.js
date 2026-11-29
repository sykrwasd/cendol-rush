/**
 * Game rules: day timer, customer arrivals, bowl preparation, serving and scoring.
 * The FIS is the only thing that decides how satisfied a customer is.
 */
import { evaluateSatisfaction, pourAccuracy, iceTemperature, condimentMatch, CONDIMENTS, cendolConfig } from '../fuzzy/cendolFIS.js';
import { aggregate, centroid, clamp, dominantTerm } from '../fuzzy/engine.js';
import { sfx } from './sfx.js';
import { reactionLine } from './customerLines.js';
import { personaReaction, personaWaitLine } from './personas.js';
import { playVoice, stopVoice, voiceBusy, PRIORITY } from './voices.js';

/** Seconds at the counter after which a customer complains (once at each). */
export const WAIT_LINE_AT = [10, 25];

export const DAY_LENGTH = 180; // seconds (3 minutes)
export const POUR_RATE = 25; // ml per second while holding
export const MAX_POUR = 100; // ml
const SHAVE_TIME = 1.2;
const JELLY_TIME = 0.45;
export const PRICE = 3.5; // RM per bowl
export const MAX_TIP = 2.5; // RM

// The centroid of a Mamdani FIS can never reach the ends of the output universe.
// The achievable range is [centroid(angry alone), centroid(happy alone)] ≈ [15.3, 84.7].
const centroidOf = (term) => {
  const { xs, ys } = aggregate(cendolConfig.output, [{ strength: 1, consequent: { term } }]);
  return centroid(xs, ys);
};
export const SAT_FLOOR = centroidOf('angry');
export const SAT_CEIL = centroidOf('happy');
export const normaliseSatisfaction = (s) => clamp((s - SAT_FLOOR) / (SAT_CEIL - SAT_FLOOR), 0, 1);
export const tipFor = (s) => Math.round(normaliseSatisfaction(s) * MAX_TIP * 10) / 10;
export const starsFor = (avg) => (avg === null ? 0 : Math.round((1 + 4 * normaliseSatisfaction(avg)) * 2) / 2);

/** Seconds until the next arrival: every ~11 s at opening, every ~4.5 s at closing. */
const arrivalInterval = (t) => (11 - 6.5 * Math.min(1, t / DAY_LENGTH)) * (0.8 + Math.random() * 0.4);

const emptyBowl = () => ({ stage: 'empty', progress: 0, hasIce: false, hasJelly: false, santan: 0, gula: 0, shavedAt: 0, iceTemp: 0, condiments: [] });

export class Game {
  constructor({ stall, customers, bubbles, hud, onServed, onEnd }) {
    Object.assign(this, { stall, customers, bubbles, hud, onServed, onEnd });
    this.phase = 'idle';
    this.reset();
  }

  reset() {
    this.time = 0;
    this.money = 0;
    this.tips = 0;
    this.served = 0;
    this.satisfactions = [];
    this.walkAways = 0;
    this.nextSpawn = 1.5;
    this.bowl = emptyBowl();
    this.busy = 0; // seconds of shave/jelly animation remaining
    this.pouring = { santan: false, gula: false };
    this.selected = null;
    this.lastResult = null;
    this.lastTick = null;
    this.customers.reset();
    this.bubbles.clear();
    this.stall.setPouring('santan', false);
    this.stall.setPouring('gula', false);
    this.stall.setShaving(false);
    this.stall.setBowl(this.bowl);
  }

  start() {
    this.reset();
    this.phase = 'playing';
  }

  stop() {
    this.phase = 'idle';
    this.stopPouring();
    stopVoice();
  }

  get avg() {
    return this.satisfactions.length ? this.satisfactions.reduce((a, b) => a + b, 0) / this.satisfactions.length : null;
  }

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  enabled() {
    const b = this.bowl;
    const free = this.busy <= 0;
    return {
      shave: b.stage === 'empty',
      jelly: free && b.hasIce && !b.hasJelly,
      santan: free && b.hasJelly && b.gula === 0 && b.santan < MAX_POUR,
      gula: free && b.santan > 0 && b.gula < MAX_POUR,
      serve: free && b.gula > 0 && !!this.selectedWaiting(),
      discard: b.stage !== 'empty' && b.stage !== 'shaving',
      // condiments can be toggled on any time after the ice is in the bowl
      ...Object.fromEntries(CONDIMENTS.map((c) => [c, free && b.hasIce])),
    };
  }

  nextStep() {
    const b = this.bowl;
    if (b.stage === 'empty') return 'shave';
    if (this.busy > 0) return null;
    if (!b.hasJelly) return 'jelly';
    if (b.santan === 0) return 'santan';
    if (b.gula === 0) return 'gula';
    const want = this.selectedWaiting()?.order.condiments ?? [];
    return want.find((c) => !b.condiments.includes(c)) ?? 'serve';
  }

  selectedWaiting() {
    return this.selected && this.selected.state === 'atCounter' ? this.selected : null;
  }

  select(customer) {
    if (customer?.state !== 'atCounter') return;
    this.selected = customer;
    sfx.click();
  }

  selectSlot(slot) {
    const c = this.customers.waiting(slot);
    if (c) this.select(c);
    else this.hud.toast(`Nobody at counter ${slot + 1}`);
  }

  selectNext() {
    const waiting = [0, 1, 2].map((s) => this.customers.waiting(s)).filter(Boolean);
    if (!waiting.length) return;
    const i = waiting.indexOf(this.selected);
    this.select(waiting[(i + 1) % waiting.length]);
  }

  /** Auto-select the customer who has waited longest if nobody valid is selected. */
  autoSelect() {
    if (this.selectedWaiting()) return;
    const waiting = [0, 1, 2].map((s) => this.customers.waiting(s)).filter(Boolean);
    waiting.sort((a, b) => a.arrivedAt - b.arrivedAt);
    this.selected = waiting[0] ?? null;
  }

  action(name, down = true) {
    if (this.phase !== 'playing') return;
    const can = this.enabled();

    if (name === 'santan' || name === 'gula') {
      if (!down) return this.setPour(name, false);
      if (!can[name]) return this.refuse(name);
      return this.setPour(name, true);
    }
    if (!down) return;

    if (name.startsWith('select')) {
      if (name === 'selectNext') return this.selectNext();
      return this.selectSlot(Number(name.slice(-1)) - 1);
    }
    if (!can[name]) return this.refuse(name);

    const b = this.bowl;
    switch (name) {
      case 'shave':
        b.stage = 'shaving';
        b.progress = 0;
        this.busy = SHAVE_TIME;
        this.stall.setShaving(true);
        sfx.shave();
        break;
      case 'jelly':
        this.busy = JELLY_TIME;
        this.stall.dropJelly();
        sfx.plop();
        setTimeout(() => sfx.plop(), 200);
        break;
      case 'serve':
        this.serve();
        break;
      case 'durian':
      case 'sagu':
      case 'pulut':
        // toggle: add it, or take it back out if pressed again
        if (b.condiments.includes(name)) b.condiments = b.condiments.filter((c) => c !== name);
        else b.condiments = [...b.condiments, name];
        sfx.topping(name, b.condiments.includes(name));
        break;
      case 'discard':
        this.stopPouring();
        this.bowl = emptyBowl();
        this.hud.toast('Bowl discarded 🗑️');
        sfx.error();
        break;
    }
  }

  refuse(name) {
    const b = this.bowl;
    const msg = {
      shave: 'Finish or discard the current bowl first',
      jelly: b.hasJelly ? 'Jelly already added' : 'Shave the ice first (Q)',
      santan: b.gula > 0 ? 'Santan goes in before the gula' : b.santan >= MAX_POUR ? 'Bowl is full of santan' : 'Add ice and jelly first',
      gula: b.santan === 0 ? 'Pour the santan first (hold E)' : 'Bowl is full of gula',
      serve: b.gula > 0 ? 'Select a customer first (1/2/3)' : 'The cendol is not ready yet',
      discard: 'Nothing to discard',
      durian: 'Shave the ice first (Q)',
      sagu: 'Shave the ice first (Q)',
      pulut: 'Shave the ice first (Q)',
    }[name];
    if (this.busy > 0 && name !== 'shave') return;
    if (msg) this.hud.toast(msg);
    sfx.error();
  }

  setPour(which, on) {
    if (this.pouring[which] === on) return;
    this.pouring[which] = on;
    this.stall.setPouring(which, on);
    sfx.pour(which, on); // liquid pour: thick glugs for gula, lighter for santan
  }

  stopPouring() {
    this.setPour('santan', false);
    this.setPour('gula', false);
  }

  serve() {
    const c = this.selectedWaiting();
    const b = this.bowl;
    const inputs = {
      waitTime: this.time - c.arrivedAt,
      gulaAccuracy: pourAccuracy(b.gula, c.order.gula),
      santanAccuracy: pourAccuracy(b.santan, c.order.santan),
      iceTemp: b.iceTemp,
      condimentMatch: condimentMatch(c.order.condiments, b.condiments),
    };
    const trace = evaluateSatisfaction(inputs);
    const satisfaction = trace.output;
    const kind = dominantTerm(cendolConfig.output, satisfaction);
    const tip = tipFor(satisfaction);

    this.money += PRICE + tip;
    this.tips += tip;
    this.served += 1;
    this.satisfactions.push(satisfaction);

    this.customers.dismiss(c, kind);
    this.bubbles.remove(c);
    // The character's own line for this reaction, picked to fit what went wrong
    // (e.g. Akif "MANA DURIAN SAYA?!" when the durian was forgotten); a generic line otherwise.
    const ctx = { order: c.order, added: b.condiments, inputs, poured: { gula: b.gula, santan: b.santan } };
    const said = c.persona ? personaReaction(c.persona, kind, ctx) : null;
    const line = said?.text ?? reactionLine(kind, ctx);
    this.bubbles.reaction(c, kind, satisfaction, tip, line);
    sfx.react(kind); // chirpy chatter + happy sparkle / neutral "hmm-hm" / angry grumble
    playVoice(said?.file, PRIORITY.reaction, { muted: sfx.isMuted(), delay: 150 });
    setTimeout(() => sfx.cash(), 350);

    this.stopPouring();
    this.bowl = emptyBowl();
    this.selected = null;
    this.stall.wobble();

    this.lastResult = {
      customer: c.id,
      order: { ...c.order },
      poured: { gula: b.gula, santan: b.santan },
      added: [...b.condiments],
      inputs,
      trace,
      satisfaction,
      kind,
      tip,
    };
    this.hud.setLast(`#${c.id}: <b>${satisfaction.toFixed(1)}</b> ${{ happy: '😄', neutral: '😐', angry: '😠' }[kind]}`);
    this.onServed?.(this.lastResult);
  }

  // ---------------------------------------------------------------------------
  // Per-frame update (only while playing and not paused)
  // ---------------------------------------------------------------------------

  update(dt, t) {
    if (this.phase !== 'playing') return;
    this.time += dt;

    // arrivals
    this.nextSpawn -= dt;
    if (this.nextSpawn <= 0 && this.time < DAY_LENGTH - 8) {
      const joined = this.customers.spawn();
      if (joined === 'busy') {
        this.nextSpawn = 1; // all characters are already here: check again in a second
      } else {
        if (!joined) this.walkAways += 1;
        this.nextSpawn = arrivalInterval(this.time);
      }
    }

    // bowl preparation
    const b = this.bowl;
    if (this.busy > 0) {
      this.busy -= dt;
      if (b.stage === 'shaving') {
        b.progress = Math.min(1, 1 - this.busy / SHAVE_TIME);
        if (this.busy <= 0) {
          b.stage = 'ice';
          b.hasIce = true;
          b.shavedAt = this.time; // ice is 0 °C at the moment it is shaved
          this.stall.setShaving(false);
        }
      } else if (this.busy <= 0) {
        b.hasJelly = true;
      }
    }
    if (b.hasIce) b.iceTemp = iceTemperature(this.time - b.shavedAt);

    for (const which of ['santan', 'gula']) {
      if (!this.pouring[which]) continue;
      b[which] = Math.min(MAX_POUR, b[which] + POUR_RATE * dt);
      if (b[which] >= MAX_POUR) this.setPour(which, false);
    }
    this.stall.setBowl(b);

    // customers
    this.customers.update(dt, t, this.time);
    // customers who wait too long complain ("Lambat lah bang...")
    for (const c of this.customers.all) {
      if (c.state !== 'atCounter' || !c.persona || c.waitLinesSaid >= WAIT_LINE_AT.length) continue;
      if (this.time - c.arrivedAt < WAIT_LINE_AT[c.waitLinesSaid]) continue;
      // someone else is talking: wait for them to finish instead of skipping the complaint
      if (voiceBusy(PRIORITY.wait)) continue;
      c.waitLinesSaid += 1;
      const w = personaWaitLine(c.persona, Math.random, c.lastWaitFile);
      c.lastWaitFile = w.file;
      this.bubbles.say(c, w.text);
      playVoice(w.file, PRIORITY.wait, { muted: sfx.isMuted() });
    }
    this.autoSelect();
    for (const c of this.customers.all) c.selected = c === this.selected;
    this.bubbles.update(this.time, this.selected);

    // HUD
    const sel = this.selectedWaiting();
    this.hud.setStats({ timeLeft: DAY_LENGTH - this.time, money: this.money, served: this.served, avg: this.avg });
    this.hud.setPrep(
      b,
      sel?.order ?? null,
      this.enabled(),
      this.nextStep(),
      this.pouring,
      sel ? `Serving <b>#${sel.slot + 1}</b> 🍯${sel.order.gula} 🥥${sel.order.santan}${sel.order.condiments.length ? ' + ' + sel.order.condiments.join(', ') : ''}` : 'Waiting for customers…',
    );

    // tick-tock for the last 10 seconds of the day
    const secsLeft = Math.ceil(DAY_LENGTH - this.time);
    if (secsLeft <= 10 && secsLeft > 0 && secsLeft !== this.lastTick) {
      this.lastTick = secsLeft;
      sfx.tick(secsLeft <= 3);
    }

    if (this.time >= DAY_LENGTH) this.endDay();
  }

  endDay() {
    this.phase = 'ended';
    this.stopPouring();
    sfx.end();
    this.onEnd?.({
      money: this.money,
      tips: this.tips,
      served: this.served,
      avg: this.avg,
      stars: starsFor(this.avg),
      walkAways: this.walkAways,
      best: this.satisfactions.length ? Math.max(...this.satisfactions) : null,
    });
  }
}
