# 🍧 Cendol Rush

A browser game for the **Fuzzy Logic Systems** course. You run a Malaysian cendol stall:
customers queue up, each orders a cendol with their own gula melaka and santan levels (and
sometimes durian, sagu or pulut on top), and you shave the ice, add the jelly, pour the santan and
gula, add any condiments, and serve. A **Mamdani fuzzy inference
system (FIS)** turns each serving into a satisfaction score from 0 to 100. That score sets the
customer's tip, their reaction and the stall's rating.

Built with **Vite + Three.js** in vanilla JavaScript (ES modules). Everything in 3D is made from
Three.js primitives, with no model files. The fuzzy engine is a pure JS module with no Three.js or
DOM dependency, so it can be unit-tested and explained on its own.

---

## Running it

```bash
npm install
npm run dev        # start the game at http://localhost:5173
npm test           # run the Vitest suite for the fuzzy engine
npm run build      # production build in dist/
npm run preview    # serve the production build
npm run export-fis # regenerate fis-config.json from src/fuzzy/cendolFIS.js
```

Node 18 or newer is required.

## How to play

| Step | Keyboard | Mouse / touch |
|---|---|---|
| Select a customer at the counter | `1` `2` `3` (or `Tab` to cycle) | click the customer or their bubble |
| Shave ice | `Q` | click the ice shaver, or the **Shave ice** button |
| Add cendol jelly | `W` | click the jelly tub |
| Pour santan (hold) | hold `E` | hold the santan jug or the button |
| Pour gula melaka (hold) | hold `R` | hold the gula jug or the button |
| Add / remove condiment | `D` durian · `S` sagu · `A` pulut | click the dish in front of the bowl, or its button |
| Serve | `Space` | click the bowl |
| Discard bowl | `X` | **Discard** button |
| Fuzzy explanation panel | `F` | **Fuzzy** button |
| Pause | `P` / `Esc` | **Pause** button |
| Mute | `M` | |

* Each order asks for **30–80 ml** of gula and of santan. The bubble shows the order in words
  (*"Kurang manis, lebih santan"*) and as bars. The pour meters show a red marker at the target.
* Syrup pours at 25 ml/s. Let go at the marker.
* Some customers also want **condiments**: durian, sagu or pulut (none 45 % of the time, one 35 %,
  two 20 %). Their bubble lists them and the matching buttons are marked *wanted*. Condiment keys
  toggle, so pressing one again takes it back out. Add them any time after the ice is shaved.
  Getting them all right makes the customer happier (R24), getting only some is neutral (R26), and
  forgetting them makes the customer angry (R25).
* Shaved ice starts at 0 °C and warms by **0.04 °C per second** until you serve it. Customers also
  dislike waiting, so speed and quality are linked.
* A day lasts **3 minutes**. Customers arrive about every 11 s at opening and every 4.5 s by
  closing. If 5 people are already queuing, new arrivals walk away.
* At the end of the day you see total earnings, average satisfaction and a star rating.
* **Cute sound effects** (synthesised with WebAudio, no audio files and no speech):
  * a shop-door *ding-dong* and a curious chirp when a customer reaches the counter;
  * after serving, chirpy "chatter" whose pitch follows the FIS mood, plus a jingle: a sparkly
    arpeggio for **happy**, a shrugging *hmm-hm* for **neutral**, a low grumble for **angry**;
  * a bubbly pop for each condiment (rising when added, falling when removed), a cash-register
    *ka-ching* for tips, a sad *wah-wah* when someone leaves a full queue, and a tick-tock over the
    last 10 seconds of the day.

  A short text line under the reaction emoji says what the customer thinks (e.g. *"Thank you!"*,
  *"Hey, where's my durian?"*). Mute everything with `M`.

### Customers and their voices

Every customer is one of the characters below, each voiced by a member of the team. Who comes to the stall is set in `ACTIVE_PERSONAS` in `src/game/personas.js`. The same
character is never at the stall twice at once, and whoever has come least often today comes next.

| Character | Who they are |
|---|---|
| **Umar** | Pelanggan tetap: friendly regular |
| **Azhad** | Pakcik: slow old uncle, calls you "nak" |
| **Thaqif** | Student kelam-kabut: always late for class |
| **Akif** | Peminat durian: always wants durian |
| **Afiq** | Kaki diet: picky about sugar and santan |
| **Farhan** | Drama king: chill orders, dramatic reactions |
| **Afiqah** | Foodie: rates everything out of ten, wants the perfect photo (coming soon, not recorded yet) |

* **Orders match what they say.** Afiq's *"Santan kurang sikit, saya diet"* gives a low-santan order,
  Akif always asks for durian, and Thaqif's *"Takyah letak apa-apa"* has no condiments.
* **Reactions fit what happened.** The FIS decides happy / so-so / angry, and the character then
  picks a line that fits the bowl. Akif shouts *"MANA DURIAN SAYA?!"* only if the durian was
  forgotten, Afiq says *"Saya cakap kurang gula!"* only if it is too sweet, and Thaqif's
  *"Laju! Terima kasih bang!"* is for fast service.
* **Waiting:** after 10 s and again after 25 s at the counter, customers complain
  (*"Lambat lah bang..."*). If someone else is talking, they wait their turn rather than skip it.
* The line is always shown as text in their bubble. If a recording exists, it also plays.
  Lines that haven't been recorded yet stay text-only. Turn voices off on the start screen, or
  mute with `M`.

**Adding recordings** (file names as in the voice script, e.g. `akif_angry_1`):

1. Put the files in `voices-raw/`, in any format (m4a, mp3, wav…). Sub-folders, letter case and
   phone double extensions (`.m4a.mp4`) are all fine.
2. Run `npm run voices`. It trims the silence, evens out the volume, saves MP3s to
   `public/voices/`, and lists which lines are still missing.

### Fuzzy Logic Sandbox

On the start screen, **Fuzzy Logic Sandbox** opens five sliders for the five inputs (condimentMatch also has a
*not applicable* checkbox for "no request"). The FIS runs live
as you move them and the full explanation panel updates underneath. Preset buttons load the
hand-checked test cases, so the fuzzy logic can be checked without playing.

---

## Project structure

```
src/
  fuzzy/
    engine.js       generic Mamdani FIS: MFs, fuzzify, rules, implication, aggregation, centroid
    cendolFIS.js    cendol variables, MFs and rule base (plain config), crisp-input helpers
  game/
    scene.js        renderer, camera, lights, street environment
    stall.js        stall, counter, ice shaver, jelly tub, bowl, jugs + animations
    customers.js    capsule customers, queue and counter slots
    game.js         day loop, preparation steps, serving, scoring
    input.js        keyboard, mouse, touch and raycast picking
    sfx.js          synthesised WebAudio sound effects
    personas.js     the characters: their lines, the orders they imply, reaction picking
    voices.js       plays recorded voice clips (skips lines not recorded yet)
    customerLines.js generic reaction line if a character has none that fits
  ui/
    fuzzyPanel.js   fuzzy explanation panel (logic transparency)
    mfChart.js      2D-canvas membership-function and output charts
    sandbox.js      slider sandbox mode
    hud.js          HUD, meters, action buttons
    orderBubbles.js order bubbles and reaction pop-ups that follow customers
  main.js           wires everything together
tests/fuzzy.test.js Vitest tests for the FIS
tests/customerLines.test.js tests for the reaction lines
tests/personas.test.js tests for the characters (orders match lines, reactions fit)
scripts/voices.js   npm run voices: prepares recordings and lists missing ones
scripts/export-fis.js writes fis-config.json
fis-config.json     the FIS config as JSON, for the progress report
```

---

## The fuzzy inference system

### Operators

| Step | Operator |
|---|---|
| AND | min |
| OR | max |
| Implication | min (clipping) |
| Aggregation | max |
| Defuzzification | centroid, sampling the output universe at 1-unit steps (x = 0, 1, …, 100) |

### Input variables and membership functions

Triangles are written as (a, b, c) and trapezoids as (a, b, c, d).

**waitTime**: seconds from reaching the counter to being served, universe 0–300 s

| Term | MF |
|---|---|
| short | trapezoid (0, 0, 30, 90) |
| okay | triangle (60, 120, 180) |
| long | trapezoid (150, 210, 300, 300) |

**gulaAccuracy** and **santanAccuracy**: universe 0–100 %, same terms for both

| Term | MF |
|---|---|
| off | trapezoid (0, 0, 40, 60) |
| close | triangle (50, 70, 90) |
| perfect | trapezoid (80, 95, 100, 100) |

**iceTemp**: universe 0–10 °C

| Term | MF |
|---|---|
| icy | trapezoid (0, 0, 2, 4) |
| cool | triangle (3, 5, 7) |
| melted | trapezoid (6, 8, 10, 10) |

**condimentMatch**: how much of the requested condiments (durian, sagu, pulut) was added,
universe 0–100 %. 0 means requested but none added, 100 means all added. **Nothing
requested → `null` (not applicable).** The variable is marked `optional: true`; a `null` input has
μ = 0 in every term, so no rule that needs it can fire.

| Term | MF |
|---|---|
| none | trapezoid (0, 0, 20, 40) |
| partial | triangle (20, 50, 80) |
| full | trapezoid (60, 80, 100, 100) |

### Output variable

**satisfaction**: universe 0–100

| Term | MF |
|---|---|
| angry | trapezoid (0, 0, 20, 40) |
| neutral | triangle (30, 50, 70) |
| happy | trapezoid (60, 80, 100, 100) |

### Rule base

| # | Rule |
|---|---|
| R1 | IF waitTime is long AND iceTemp is melted THEN satisfaction is angry |
| R2 | IF gulaAccuracy is perfect AND santanAccuracy is perfect AND iceTemp is icy THEN satisfaction is happy |
| R3 | IF gulaAccuracy is close AND waitTime is okay THEN satisfaction is neutral |
| R4 | IF gulaAccuracy is off OR santanAccuracy is off THEN satisfaction is angry |
| R5 | IF waitTime is short AND gulaAccuracy is perfect THEN satisfaction is happy |
| R6 | IF iceTemp is cool AND santanAccuracy is close THEN satisfaction is neutral |
| R7 | IF waitTime is long AND gulaAccuracy is close THEN satisfaction is neutral |
| R8 | IF iceTemp is melted AND gulaAccuracy is perfect THEN satisfaction is neutral |
| R9 | IF waitTime is short AND iceTemp is icy AND santanAccuracy is close THEN satisfaction is happy |
| R10 | IF waitTime is long AND iceTemp is cool THEN satisfaction is angry |
| R11 | IF iceTemp is melted AND santanAccuracy is close THEN satisfaction is angry |
| R12 | IF iceTemp is melted AND gulaAccuracy is close THEN satisfaction is angry |
| R13 | IF iceTemp is melted AND santanAccuracy is perfect THEN satisfaction is neutral |
| R14 | IF waitTime is okay AND iceTemp is cool THEN satisfaction is neutral |
| R15 | IF waitTime is long AND iceTemp is icy THEN satisfaction is neutral |
| R16 | IF gulaAccuracy is close AND santanAccuracy is close THEN satisfaction is neutral |
| R17 | IF iceTemp is cool AND gulaAccuracy is close THEN satisfaction is neutral |
| R18 | IF waitTime is okay AND santanAccuracy is close THEN satisfaction is neutral |
| R19 | IF waitTime is okay AND gulaAccuracy is perfect AND santanAccuracy is perfect THEN satisfaction is happy |
| R20 | IF waitTime is long AND gulaAccuracy is perfect AND santanAccuracy is perfect THEN satisfaction is neutral |
| R21 | IF waitTime is short AND iceTemp is cool AND santanAccuracy is perfect THEN satisfaction is happy |
| R22 | IF waitTime is short AND iceTemp is icy AND gulaAccuracy is close AND santanAccuracy is perfect THEN satisfaction is happy |
| R23 | IF iceTemp is icy AND gulaAccuracy is perfect AND santanAccuracy is close THEN satisfaction is happy |
| R24 | IF condimentMatch is full THEN satisfaction is happy |
| R25 | IF condimentMatch is none THEN satisfaction is angry |
| R26 | IF condimentMatch is partial THEN satisfaction is neutral |
| R27 | IF condimentMatch is full AND waitTime is long THEN satisfaction is neutral |
| R28 | IF condimentMatch is full AND iceTemp is melted THEN satisfaction is neutral |
| R29 | IF condimentMatch is none AND gulaAccuracy is perfect AND santanAccuracy is perfect THEN satisfaction is neutral |
| R30 | IF condimentMatch is partial AND waitTime is short THEN satisfaction is happy |
| R31 | IF condimentMatch is partial AND iceTemp is melted THEN satisfaction is angry |

R1–R9 are the original rule base. R10–R23 were added to make the rule base **complete**: with
R1–R9 alone, some input combinations fired no rule at all (see the design notes). The new rules
fall into three groups:

* **Slow service and warming ice (R10–R15).** Long waits with ice that is no longer icy make
  customers angry. A melted bowl with only *close* syrups is angry, and one with perfect santan is
  neutral (R13 mirrors R8 for santan). Long waits with fresh ice are neutral.
* **Syrup accuracy (R16–R18).** Both syrups *close*, or one *close* with cool ice or an *okay*
  wait, give a neutral customer. R17 mirrors R6 and R18 mirrors R3, with the two syrups swapped.
* **Good bowls at different speeds (R19–R23).** Perfect syrups make the customer happy after an
  *okay* wait but only neutral after a *long* one. Fast, nearly perfect bowls are happy.

**No redundant rules.** An AND rule is *redundant* if another rule with the same consequent needs
only some of its conditions, because min over more conditions can never beat min over fewer.
An earlier version of R21 (short AND cool AND gula perfect AND santan perfect → happy) was
redundant: R5 (short AND gula perfect → happy) always fired at least as strongly. R21 now needs
only short, cool and santan perfect, so it adds something R5 doesn't. A test checks every pair
of rules for this.

**R24–R26 (condiments)**: a customer who asked for condiments and got them all is happy (R24).
One whose condiments were all left out is angry (R25). One who got only some of them is neutral
(R26). Each adds its consequent on top of whatever the other rules say, so the result is a blend:

* R24 can lift a bad bowl but never makes it perfect. The angry case (R1 and R4 at 1) moves from
  15.3 to exactly 50 once the condiments are right.
* R25 can drag a good bowl down but never makes it hopeless. The happy case (R2 and R5 at 1) falls
  from 84.7 to exactly 50 if the requested condiments are forgotten.

* R26 pulls a result towards the middle. The happy case with half the condiments gives **71.11**
  (the centroid of max(neutral, happy)).

Both 50s are exact because *angry* and *happy* are mirror images about x = 50:
(466.5 + 2583.5) / (30.5 + 30.5) = 3050 / 61 = 50. *Neutral* is symmetric about 50 too, so adding
it at full strength keeps the result at 50.

**R27–R31 (condiments × service)** make condiments interact with the rest of the bowl:

| Rule | Situation | Effect |
|---|---|---|
| R27 | right condiments, long wait | neutral: toppings don't make up for the wait |
| R28 | right condiments, melted ice | neutral: toppings on a melted bowl |
| R29 | condiments forgotten, syrups perfect | neutral: a good bowl softens R25 a little |
| R30 | some condiments, served fast | happy: speed makes up for a missing topping |
| R31 | some condiments, melted ice | angry: half-done *and* melted |

Example (R27): long wait (250 s), perfect syrups, icy ice, all condiments added. R2, R24 (happy)
and R15, R20, R27 (neutral) fire, so the output is the centroid of max(neutral, happy) = **71.11**.

For the perfect, fast bowl (wait 20 s, syrups 95 %, ice 1 °C) the condiments decide the outcome
(R29 and R30 also fire in the last two rows without changing the numbers):

| Condiments | condimentMatch | Extra rule | Satisfaction |
|---|---|---|---|
| none requested | n/a | none | 84.70 |
| requested, all added | 100 | R24 happy | 84.70 |
| requested, half added | 50 | R26 neutral | 71.11 |
| requested, none added | 0 | R25 angry | 50.00 |

**Why "no request" is `null` and not a number.** The three terms cover the whole 0–100 range
(none 0–40, partial 20–80, full 60–100), so every number belongs to at least one of them. Any
number chosen for "no request" would fire R24, R25 or R26 and change the score of customers who
never asked for condiments. The engine therefore supports a *not applicable* input: it has
membership 0 in every term, so rules that need it simply don't fire.

Each of the 3⁴ = 81 combinations of the four original inputs' terms fires at least one rule (among
R1–R23) whatever condimentMatch is (including n/a), so condimentMatch can only add to the result
(through R24–R31), never leave it empty. Every value is also covered: each input's terms overlap across its universe, so every crisp
value belongs to at least one term with μ > 0, and that term combination's rule then fires. The
tests check all 81 combinations and a grid over the whole input space.

### From gameplay to crisp inputs

```
gulaAccuracy   = clamp(100 − |poured − ordered| / ordered_max_range × 100, 0, 100)
santanAccuracy = same formula for santan
ordered_max_range = 80 − 30 = 50 ml          (orders range from 30 to 80 ml)
waitTime       = game seconds from reaching the counter until served
iceTemp        = 0.04 °C × seconds since the ice was shaved   (0 °C when shaved, capped at 10)
condimentMatch = clamp(100 × (requested ones added − unrequested ones added) / number requested, 0, 100)
                 (null = not applicable when nothing was requested, so R24–R26 stay off)
```

Condiment example: asked for durian + sagu. Adding nothing gives 0 % (none 1.0, R25 fires). Adding
durian only gives 50 % (partial 1.0, R26 fires). Adding both gives 100 % (full 1.0, R24 fires). Adding both plus pulut gives 50 % again (R26), because
the unrequested pulut counts against you.

Example: ordered 50 ml, poured 55 ml, so accuracy = 100 − 5/50 × 100 = **90 %** (close 0.0,
perfect 0.67).

### How the engine works (`src/fuzzy/engine.js`)

1. **Fuzzification**: `fuzzify(variable, x)` evaluates each term's triangle or trapezoid at the
   crisp value. Shoulder shapes (a = b or c = d) are handled by the plateau test.
2. **Rule evaluation**: `evaluateRule` applies `min` (AND) or `max` (OR) to the antecedent
   degrees to get each rule's firing strength.
3. **Implication**: each rule's consequent MF is clipped at its firing strength:
   `min(strength, μ(x))`.
4. **Aggregation**: the clipped sets are combined pointwise with `max` over x = 0…100.
5. **Defuzzification**: `centroid = Σ x·μ(x) / Σ μ(x)`.

`infer(fis, inputs)` returns the **whole trace**: clamped crisp inputs, every degree, every rule's
strength, the activation of each output term, the sampled aggregated shape and the crisp output.
The explanation panel draws directly from this trace.

### Design notes worth mentioning in the report

* **The output never reaches 0 or 100.** A centroid always sits inside its shape. With only *happy*
  firing at full strength the result is 2583.5 / 30.5 ≈ **84.70**. With only *angry* it is
  466.5 / 30.5 ≈ **15.30**. The game uses this achievable range [15.3, 84.7] to scale tips (up to
  RM 2.50 on top of the RM 3.50 price) and the 1–5 star rating.
* **Rule-base completeness.** The original nine rules left gaps. For example, with perfect syrups,
  an *okay* wait (120 s) and *cool* ice (5 °C), none of R1–R9 fires. The aggregated set is then
  empty and the centroid is undefined. R10–R23 close every gap. That case now fires R14 (neutral)
  and R19 (happy), giving 71.1; the sandbox preset **Okay wait · cool ice** shows it. The
  engine still handles an empty set safely: it returns the universe midpoint and sets
  `fired: false`, and the panel says so.
* **Speed and quality are coupled.** iceTemp depends on how long the bowl sits after shaving, so a
  slow player is penalised twice: through waitTime (e.g. R1, R5, R10, R19, R20) and through
  iceTemp (e.g. R1, R2, R11, R12, R14).
* The reaction (😄 / 😐 / 😠) is the output term in which the crisp satisfaction has the highest
  membership.

### Fuzzy explanation panel

The panel opens after every served customer (you can turn this off) and at any time with `F`.
The game is paused while it is open. It shows:

1. each input's membership functions, a dashed line at the crisp value, and a dot plus μ value
   for each term;
2. a table of all 31 rules showing the operator working (for example `min(1, 0.67)`) and the firing
   strength, with fired rules highlighted;
3. the output MFs (dashed), the clipped consequents, the aggregated shape (filled) and the
   centroid marker with its value.

Charts are drawn at at least 2× pixel density so screenshots stay sharp in a report.

---

## Tests

`npm test` runs `tests/fuzzy.test.js`, which covers:

* triangle and trapezoid values at the feet, slopes and peaks, including left and right shoulders;
* AND = min, OR = max, and rule evaluation with each operator;
* fuzzification of the cendol variables at overlapping points;
* min-implication clipping, max aggregation, and the empty-set centroid;
* **hand-checked full inferences**:
  * waitTime 20, gula 95, santan 95, ice 1: R2 and R5 fire (1.0), so the output is happy at **84.70**
  * waitTime 250, gula 30, santan 40, ice 9: R1 and R4 fire (1.0), so the output is angry at **15.30**
  * a partial-membership case (R3 = 0.67, R6 = 1, R16 = 0.75, …, all neutral, so the output is
    50) and a mixed happy/neutral case checked against a brute-force centroid;
* **no redundant rules**: no rule is subsumed by a more general rule with the same consequent;
* **R27 and R31**: R27 hand-checked against a brute-force centroid (71.11); R31 lowers the score;
* **R24–R26 / condiments**: the angry case plus full condiments and the happy case with
  forgotten condiments both give exactly 50 (mirror images, 3050 / 61); half the condiments fires
  R26 (checked against a brute-force centroid); "no request" (`null`) fires none of them; only
  optional inputs may be `null`; and the condimentMatch formula;
* **rule-base completeness**: all 81 term combinations fire at least one rule, and no point on a
  grid over the whole input space gives an empty output;
* the empty-set fallback (on a small custom FIS), input clamping, config validation, the
  crisp-input formulas, and that `fis-config.json` matches the source config.

You can also run the FIS from the browser console:
`cendol.fis.evaluate({ waitTime: 20, gulaAccuracy: 95, santanAccuracy: 95, iceTemp: 1 })`.
