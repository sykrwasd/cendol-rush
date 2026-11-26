/**
 * HUD: day clock, money, served count, rating, prep meters, action buttons, toasts.
 */
const $ = (id) => document.getElementById(id);
const METER_MAX = 100;

export class HUD {
  constructor() {
    this.el = {
      hud: $('hud'),
      prep: $('prep'),
      time: $('hud-time'),
      money: $('hud-money'),
      served: $('hud-served'),
      rating: $('hud-rating'),
      last: $('hud-last'),
      target: $('prep-target'),
      ice: $('ice-gauge'),
      toast: $('toast'),
    };
    this.meters = {};
    for (const k of ['santan', 'gula']) {
      const root = $(`meter-${k}`);
      this.meters[k] = {
        fill: root.querySelector('.meter-fill'),
        mark: root.querySelector('.meter-mark'),
        val: root.querySelector('.meter-val'),
      };
    }
    this.buttons = Object.fromEntries(
      [...document.querySelectorAll('#actions .act')].map((b) => [b.dataset.action, b]),
    );
  }

  show(on) {
    this.el.hud.classList.toggle('hidden', !on);
    this.el.prep.classList.toggle('hidden', !on);
  }

  setStats({ timeLeft, money, served, avg }) {
    const s = Math.max(0, Math.ceil(timeLeft));
    this.el.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.el.time.classList.toggle('urgent', s <= 20);
    this.el.money.textContent = money.toFixed(2);
    this.el.served.textContent = served;
    this.el.rating.textContent = avg === null ? '–' : `${avg.toFixed(0)}/100`;
  }

  setLast(text) {
    this.el.last.classList.toggle('hidden', !text);
    this.el.last.innerHTML = text;
  }

  /**
   * @param bowl {stage, santan, gula, iceTemp, hasIce}
   * @param order selected customer's order or null
   * @param enabled map action -> bool, next = suggested next action
   */
  setPrep(bowl, order, enabled, next, holding, selectedLabel) {
    this.el.target.innerHTML = selectedLabel;
    for (const k of ['santan', 'gula']) {
      const m = this.meters[k];
      m.fill.style.width = `${Math.min(100, (bowl[k] / METER_MAX) * 100)}%`;
      m.val.textContent = `${bowl[k].toFixed(0)}${order ? ` / ${order[k]}` : ''} ml`;
      m.mark.classList.toggle('show', !!order);
      if (order) m.mark.style.left = `${(order[k] / METER_MAX) * 100}%`;
    }
    const ice = this.el.ice;
    ice.querySelector('b').textContent = bowl.hasIce ? `${bowl.iceTemp.toFixed(1)}°C` : '–';
    ice.classList.toggle('cool', bowl.hasIce && bowl.iceTemp >= 3 && bowl.iceTemp < 6);
    ice.classList.toggle('melted', bowl.hasIce && bowl.iceTemp >= 6);
    for (const [a, b] of Object.entries(this.buttons)) {
      b.disabled = !enabled[a];
      b.classList.toggle('next', a === next);
      b.classList.toggle('active', !!holding[a]);
      if (b.classList.contains('cond')) {
        b.classList.toggle('want', !!order?.condiments.includes(a)); // requested by the selected customer
        b.classList.toggle('on', bowl.condiments.includes(a)); // already in the bowl
      }
    }
  }

  toast(msg, ms = 1400) {
    const t = this.el.toast;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
}
