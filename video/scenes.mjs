/**
 * The video, scene by scene: what is said (narration) and what is shown.
 *
 *   slide : a page of slides.html, held for the length of the narration
 *   shot  : a still screenshot of the game after `setup`
 *   live  : real-time recording of the game while `run(dur)` plays (dur = narration seconds)
 *
 * In-page helpers (window.__v): sleep, press, hold, until, scrollTo, slide (see make-video.mjs).
 */

const panelScroll = (selector, offset = 70) => `(() => {
  const m = document.getElementById('fuzzy-modal');
  const el = document.querySelector('#fuzzy-panel ${selector}');
  m.scrollTop = el.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop - ${offset};
})()`;

export const scenes = [
  // ------------------------------------------------------------------ PART A
  {
    id: 'title', type: 'slide', slide: 'title',
    text: "Hi! This is Cendol Rush, a 3D browser game about running a Malaysian cendol stall. Every customer's satisfaction is decided by a Mamdani fuzzy inference system. First, I'll demonstrate the app. Then I'll explain its market and value.",
  },
  {
    id: 'start', type: 'shot', setup: 'app',
    text: 'The start screen has two modes. Start day, to play the game, and the Fuzzy Logic Sandbox, to test the fuzzy system directly.',
  },
  {
    id: 'gameplay', type: 'live', setup: 'app',
    run: () => `(async () => {
      const v = __v, g = cendol.game;
      document.getElementById('btn-play').click();
      await v.until(() => g.customers.all.size > 0);
      for (const c of g.customers.all) c.order = { gula: 45, santan: 70, condiments: ['durian'] };
      await v.until(() => g.selectedWaiting());
      await v.sleep(1800);
      // wait on the game's own state, not fixed delays (game time can run slower than real time)
      const b = () => g.bowl;
      v.press('KeyQ'); await v.until(() => b().hasIce); await v.sleep(500);
      v.press('KeyW'); await v.until(() => b().hasJelly); await v.sleep(600);
      v.key('KeyE'); await v.until(() => b().santan >= 69.6); v.key('KeyE', false); await v.sleep(600);
      v.key('KeyR'); await v.until(() => b().gula >= 44.6); v.key('KeyR', false); await v.sleep(600);
      v.press('KeyD'); await v.until(() => b().condiments.includes('durian')); await v.sleep(1000);
      v.press('Space');
      await v.until(() => g.lastResult);
      await v.sleep(1400);
      const r = g.lastResult;
      return r && { satisfaction: r.satisfaction, kind: r.kind, inputs: r.inputs };
    })()`,
    text: "Let's play. A customer walks up and orders. This one wants normal sweetness, extra santan, and durian on top. I shave the ice, add the green cendol jelly, then hold to pour the santan and the gula melaka, stopping at the red markers. I add the durian, and serve. Speed matters here: the wait time keeps growing, and the shaved ice warms up by zero point zero four degrees every second.",
    expect: (r) => r && r.kind === 'happy',
  },
  {
    id: 'panel', type: 'shot', setup: `document.getElementById('fuzzy-modal').scrollTop = 0`,
    text: 'The customer is happy, and the fuzzy explanation panel opens automatically. At the top are the five crisp inputs measured from this serving: wait time, gula accuracy, santan accuracy, ice temperature, and how well the requested condiments were added.',
  },
  {
    id: 'fuzzify', type: 'live', setup: panelScroll('.fz-inputs'),
    // hold on the first charts, then scroll down 380 px to reveal the rest
    run: (dur) => `(async () => { await __v.sleep(${dur * 0.35 * 1000}); await __v.scrollTo('#fuzzy-modal', 380, ${dur * 0.5 * 1000}, true); })()`,
    text: 'Step one is fuzzification. Each input is mapped onto three linguistic terms, using triangular and trapezoidal membership functions. The dashed line marks the crisp value, and each dot shows its degree of membership. For example, a wait time of about ten seconds is fully short, and zero okay.',
  },
  {
    id: 'rules', type: 'live', setup: panelScroll('.fz-rules', 50),
    run: (dur) => `(async () => { await __v.sleep(${dur * 0.25 * 1000}); await __v.scrollTo('#fuzzy-modal', 520, ${dur * 0.6 * 1000}, true); })()`,
    text: 'Step two is rule evaluation. The system has thirty one IF THEN rules. AND takes the minimum of the membership degrees, and OR takes the maximum. The highlighted rows are the rules that fired, with their firing strength. Here, rules two and five say happy, and rule twenty four rewards the durian.',
  },
  {
    id: 'output', type: 'shot', setup: panelScroll('.fz-out', 170),
    text: 'Step three. Each fired rule clips its output set at its firing strength. The clipped sets are combined using the maximum, and the centroid of that combined shape is the final crisp output. Here it is eighty four point seven, which is happy. That score sets the tip and the stall rating.',
  },
  {
    id: 'sandbox', type: 'live',
    setup: `(async () => {
      document.getElementById('btn-sandbox').click();
      await __v.sleep(400);
      [...document.querySelectorAll('.chip')].find((b) => b.textContent.includes('Test 1')).click();
      document.getElementById('screen-sandbox').scrollTop = 0;
      await __v.sleep(400);
    })()`,
    run: (dur) => `(async () => {
      const v = __v, D = ${dur} * 1000;
      await v.sleep(D * 0.30);
      await v.slide('waitTime', 20, 250, D * 0.16);
      await v.sleep(D * 0.03);
      await v.slide('iceTemp', 1, 9, D * 0.14);
      await v.sleep(D * 0.12);
      [...document.querySelectorAll('.chip')].find((b) => b.textContent.includes('forgotten')).click();
    })()`,
    text: "In the Fuzzy Logic Sandbox, I can change the input values directly with sliders. With a short wait, accurate syrups and icy ice, satisfaction is eighty four point seven: happy. Now I increase the wait time and let the ice melt. Different rules fire, and the score drops to about twenty nine: angry. And if the customer's condiments are forgotten, rule twenty five pulls even a perfect bowl down to fifty.",
  },
  {
    id: 'summary', type: 'slide', slide: 'summary',
    text: "To sum up how the final output is produced. The crisp inputs are fuzzified. The rules are evaluated with min and max. The results are clipped and aggregated, and the centroid gives one crisp satisfaction score. The engine is checked by forty five automated tests, including hand calculated cases like eighty four point seven and fifteen point three.",
  },

  // ------------------------------------------------------------------ PART B
  {
    id: 'market', type: 'slide', slide: 'market',
    text: "Now, part two: the market and value of Cendol Rush.",
  },
  {
    id: 'users', type: 'slide', slide: 'users',
    text: 'Our target users are, first, hawkers and small food and beverage businesses, like dessert stalls and cafes, who want to understand what really drives customer satisfaction. Second, F and B trainers and culinary schools, who need a safe way to train new staff. And third, educators and students learning fuzzy logic.',
  },
  {
    id: 'problem', type: 'slide', slide: 'problem',
    text: "The problem is that customer satisfaction is vague. Customers say a bit slow, or slightly too sweet, not exact numbers. Crisp rules jump suddenly and feel unfair, and small businesses rarely have enough data to train a machine learning model. Fuzzy logic solves this with linguistic terms and expert rules. It needs no training data, and every score can be explained rule by rule.",
  },
  {
    id: 'value', type: 'slide', slide: 'value',
    text: "The value for users: an explainable satisfaction score, clear insight into how speed and quality trade off, and a fun, risk free way to train staff without wasting real ingredients. And it runs in any web browser, with no installation.",
  },
  {
    id: 'revenue', type: 'slide', slide: 'revenue',
    text: "Our revenue model is freemium. The game and sandbox are free for students and players. A Pro plan for stalls and outlets adds their own menu and rules, a staff training dashboard and reports, at a proposed twenty nine ringgit per outlet per month. Culinary schools and universities can buy an annual institution licence.",
  },
  {
    id: 'swot', type: 'slide', slide: 'swot',
    text: "A brief SWOT. Strengths: explainable reasoning, no training data needed, and it's lightweight and fun. Weaknesses: the rules and membership functions are set by hand, and it is still a one product prototype. Opportunities: SME digitalisation in Malaysia, gamified training, and linking to QR ordering data. Threats: established point of sale and feedback platforms, tight budgets for small stalls, and the need for real data to prove accuracy.",
  },
  {
    id: 'roadmap', type: 'slide', slide: 'roadmap',
    text: 'Finally, our growth roadmap from project to real product. Now, we have a working prototype. In the next three to six months, we add a menu and rule editor so any stall can model its own desserts and drinks. Within a year, we pilot with local hawkers, collect real ratings, and tune the membership functions, for example with ANFIS. In year two, we launch a subscription web and mobile app, integrated with point of sale and QR ordering.',
  },
  {
    id: 'thanks', type: 'slide', slide: 'thanks',
    text: 'Terima kasih, and thank you for watching Cendol Rush!',
  },
];
