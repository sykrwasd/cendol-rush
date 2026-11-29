/**
 * The six customer characters and everything they say (from the voice script).
 * Pure data + logic: no DOM, no audio, so it is easy to test.
 *
 * Each line has the recorded file name (public/voices/<file>.mp3) and its text.
 *  - Order lines may carry `order`: what that sentence asks for, so the order matches
 *    what the customer says (e.g. Afiq "Santan kurang sikit" -> low santan).
 *  - Reaction lines may carry `when`: the situation they fit (e.g. Akif "MANA DURIAN SAYA?!"
 *    only when the durian was forgotten). Lines without `when` fit any situation.
 */
import { CONDIMENTS, ORDER_MIN_ML, ORDER_MAX_ML } from '../fuzzy/cendolFIS.js';

const L = (file, text, extra = {}) => ({ file, text, ...extra });

// order constraints
const LOW = [ORDER_MIN_ML, 45];
const NORMAL = [50, 60];
const HIGH = [65, ORDER_MAX_ML];

export const PERSONAS = {
  umar: {
    name: 'Umar', role: 'Pelanggan tetap', about: 'Normal, friendly, a regular who comes every day.', look: { color: 0x9ccfb8, hat: 'straw' },
    order: [
      L('umar_order_1', 'Bang, cendol satu!'),
      L('umar_order_2', 'Biasa ye bang, macam semalam.', { order: { gula: NORMAL, santan: NORMAL, condiments: [] } }),
      L('umar_order_3', 'Gula melaka lebih sikit.', { order: { gula: HIGH } }),
      L('umar_order_4', 'Ais banyak-banyak bang.'),
    ],
    wait: [L('umar_wait_1', 'Lambat lah bang...'), L('umar_wait_2', 'Bang, saya dah lama tunggu ni.'), L('umar_wait_3', 'Ramai sangat ke orang hari ni?')],
    happy: [L('umar_happy_1', 'Wah, sedapnya! Terbaik bang!'), L('umar_happy_2', 'Ni baru cendol!'), L('umar_happy_3', 'Memang tak pernah kecewa.')],
    soso: [L('umar_soso_1', 'Hmm... boleh lah.'), L('umar_soso_2', 'Kurang manis sikit ni.', { when: 'notSweet' })],
    angry: [
      L('umar_angry_1', 'Apa ni bang, ais dah cair!', { when: 'melted' }),
      L('umar_angry_2', 'Ni bukan yang saya order!', { when: ['wrong', 'missing'] }),
      L('umar_angry_3', 'Tak datang dah lepas ni.'),
    ],
  },
  azhad: {
    name: 'Azhad', role: 'Pakcik', about: "Slow, old-uncle voice. Calls the seller 'nak'.", look: { color: 0xc9bfa8, hat: 'songkok' },
    order: [
      L('azhad_order_1', 'Nak, cendol satu ye.'),
      // "manis sikit" read as "a little sweet" = less gula
      L('azhad_order_2', 'Pakcik nak yang manis sikit.', { order: { gula: LOW } }),
      L('azhad_order_3', 'Letak pulut, pakcik suka.', { order: { include: ['pulut'] } }),
      L('azhad_order_4', 'Santan pekat sikit nak.', { order: { santan: HIGH } }),
    ],
    wait: [L('azhad_wait_1', 'Lamanya nak...'), L('azhad_wait_2', 'Pakcik dah tua ni, jangan lambat.'), L('azhad_wait_3', 'Haih, budak-budak sekarang...')],
    happy: [L('azhad_happy_1', 'Pandai kamu buat, nak.'), L('azhad_happy_2', 'Sedap macam zaman dulu!'), L('azhad_happy_3', 'Alhamdulillah, puas hati pakcik.')],
    soso: [L('azhad_soso_1', 'Boleh la, boleh la.'), L('azhad_soso_2', 'Zaman pakcik dulu lagi sedap.')],
    angry: [
      L('azhad_angry_1', 'Ish, ini cendol ke air sejuk?', { when: 'melted' }),
      L('azhad_angry_2', 'Mana pulut pakcik?!', { when: 'missing:pulut' }),
      L('azhad_angry_3', 'Pakcik nak jumpa tauke!'),
    ],
  },
  thaqif: {
    name: 'Thaqif', role: 'Student kelam-kabut', about: 'Fast, panicky, late for class.', look: { color: 0xb8d8e8, hat: 'cap' },
    order: [
      L('thaqif_order_1', 'Bang, cepat sikit, kelas lagi 5 minit!'),
      L('thaqif_order_2', 'Cendol satu, laju bang!'),
      L('thaqif_order_3', 'Takyah letak apa-apa, cepat je.', { order: { condiments: [] } }),
      L('thaqif_order_4', 'Bang, ada student discount tak?'),
    ],
    wait: [L('thaqif_wait_1', 'Alamak, lambat masuk kelas ni!'), L('thaqif_wait_2', 'Bang please, cepat bang!'), L('thaqif_wait_3', 'Lecturer dah masuk dah ni...')],
    happy: [L('thaqif_happy_1', 'Laju! Terima kasih bang!', { when: 'fast' }), L('thaqif_happy_2', 'Sedap gila, okay bye!'), L('thaqif_happy_3', 'Fuh, sempat lagi.')],
    soso: [L('thaqif_soso_1', 'Okay lah, takde masa nak komplen.'), L('thaqif_soso_2', 'Hmm, boleh lah untuk harga student.')],
    angry: [
      L('thaqif_angry_1', 'Dah lah lambat, tak sedap pulak!', { when: 'slow' }),
      L('thaqif_angry_2', 'Saya terlepas kelas sebab abang!', { when: 'slow' }),
      L('thaqif_angry_3', 'Bagi rating satu bintang!'),
    ],
  },
  akif: {
    name: 'Akif', role: 'Peminat durian', about: 'Obsessed with durian. Extra excited or extra upset about it.', look: { color: 0xf2c14e, hat: 'none' },
    order: [
      L('akif_order_1', 'Bang, cendol durian satu!', { order: { include: ['durian'] } }),
      L('akif_order_2', 'Durian banyak-banyak bang!', { order: { include: ['durian'] } }),
      L('akif_order_3', 'Durian double boleh?', { order: { include: ['durian'] } }),
      L('akif_order_4', 'Takde durian, saya tak nak.', { order: { include: ['durian'] } }),
    ],
    wait: [L('akif_wait_1', 'Dah bau durian, tapi cendol tak sampai lagi...'), L('akif_wait_2', 'Bang, durian saya mana?'), L('akif_wait_3', 'Tunggu durian pun lama ni.')],
    // his happy lines praise the durian, so they need it to be in the bowl
    happy: [L('akif_happy_1', 'Durian dia, fuh! Padu!', { when: 'has:durian' }), L('akif_happy_2', 'Ni lah syurga durian!', { when: 'has:durian' }), L('akif_happy_3', 'Raja buah, raja cendol!', { when: 'has:durian' })],
    soso: [L('akif_soso_1', 'Durian sikit sangat lah bang.'), L('akif_soso_2', 'Boleh, tapi durian kurang.', { when: 'missing:durian' })],
    angry: [
      L('akif_angry_1', 'MANA DURIAN SAYA?!', { when: 'missing:durian' }),
      L('akif_angry_2', 'Cendol tanpa durian? Tak boleh!', { when: 'missing:durian' }),
      L('akif_angry_3', 'Saya order durian bang, bukan sagu!', { when: ['missing:durian', 'extra:sagu'] }),
    ],
  },
  afiq: {
    name: 'Afiq', role: 'Kaki diet', about: 'On a diet, picky about sugar and santan.', look: { color: 0xa7c957, hat: 'none' },
    order: [
      L('afiq_order_1', 'Santan kurang sikit, saya diet.', { order: { santan: LOW } }),
      L('afiq_order_2', 'Gula melaka sikit je ye.', { order: { gula: LOW } }),
      L('afiq_order_3', 'Ais lebih, gula kurang.', { order: { gula: LOW } }),
      L('afiq_order_4', 'Ada versi less sugar tak bang?', { order: { gula: LOW } }),
    ],
    wait: [L('afiq_wait_1', 'Takpe, saya tunggu, kira cardio.'), L('afiq_wait_2', 'Bang, lama lagi ke?'), L('afiq_wait_3', 'Kalori dah terbakar menunggu ni.')],
    happy: [L('afiq_happy_1', 'Perfect, tak terlalu manis!'), L('afiq_happy_2', 'Sedap, dan sihat... rasanya.'), L('afiq_happy_3', 'Okay, cheat day berbaloi!')],
    soso: [L('afiq_soso_1', 'Manis sangat ni bang.', { when: 'tooSweet' }), L('afiq_soso_2', 'Santan banyak sangat lah.', { when: 'tooMuchSantan' })],
    angry: [
      L('afiq_angry_1', 'Saya cakap kurang gula!', { when: 'tooSweet' }),
      L('afiq_angry_2', 'Ni diabetes dalam mangkuk ni!', { when: 'tooSweet' }),
      L('afiq_angry_3', 'Rosak diet saya hari ni!'),
    ],
  },
  farhan: {
    name: 'Farhan', role: 'Drama king', about: 'Chill when ordering, over-dramatic when reacting.', look: { color: 0xd9b8e8, hat: 'none' },
    order: [
      L('farhan_order_1', 'Yo bang, cendol satu, chill-chill.'),
      L('farhan_order_2', 'Bang, yang paling sedap satu.'),
      L('farhan_order_3', 'Tambah sagu boleh?', { order: { include: ['sagu'] } }),
      L('farhan_order_4', 'Surprise me bang.'),
    ],
    wait: [L('farhan_wait_1', 'Aku dah tua menunggu kat sini...'), L('farhan_wait_2', 'Bang, matahari dah terbenam dah ni.'), L('farhan_wait_3', 'Takpe... aku sabar... sangat sabar...')],
    happy: [L('farhan_happy_1', 'Bang... ni masterpiece!'), L('farhan_happy_2', 'Rasa nak menangis, sedap sangat!'), L('farhan_happy_3', 'Lima bintang! Abang legend!')],
    soso: [L('farhan_soso_1', 'Meh. Average.'), L('farhan_soso_2', 'Tak sedap, tak teruk. Neutral.')],
    angry: [L('farhan_angry_1', 'Hancur hati aku bang!'), L('farhan_angry_2', 'Ini pengkhianatan!'), L('farhan_angry_3', 'Aku report kat Google Review!')],
  },
  afiqah: {
    name: 'Afiqah', role: 'Foodie', look: { color: 0xf7c6b6, hat: 'tudung', hatColor: 0xd06a8a },
    about: 'Food reviewer. Rates everything out of ten, describes every taste, always wants the perfect photo.',
    order: [
      L('afiqah_order_1', 'Bang, cendol satu! Nak buat review ni.'),
      L('afiqah_order_2', 'Gula melaka asli kan bang? Lebih sikit tau.', { order: { gula: HIGH } }),
      L('afiqah_order_3', 'Santan pekat-pekat, baru sedap!', { order: { santan: HIGH } }),
      L('afiqah_order_4', 'Letak sagu dengan pulut, nak rasa semua.', { order: { include: ['sagu', 'pulut'] } }),
    ],
    wait: [L('afiqah_wait_1', 'Lapar dah ni bang...'), L('afiqah_wait_2', 'Bang, perut saya dah berbunyi ni.'), L('afiqah_wait_3', 'Takpe, saya ambil gambar gerai dulu.')],
    happy: [L('afiqah_happy_1', 'Fuh! Lemak manis dia cukup rasa!'), L('afiqah_happy_2', 'Sepuluh per sepuluh! Nak post ni.'), L('afiqah_happy_3', 'Wah, cendol dia lembut, tak keras!')],
    soso: [L('afiqah_soso_1', 'Hmm, boleh lah. Enam per sepuluh.'), L('afiqah_soso_2', 'Rasa dia... biasa-biasa je.')],
    angry: [
      L('afiqah_angry_1', 'Ais dah cair, gambar pun tak cantik!', { when: 'melted' }),
      L('afiqah_angry_2', 'Mana topping saya?!', { when: 'missing' }),
      L('afiqah_angry_3', 'Kena bagi satu bintang ni bang.'),
    ],
  },
};

export const PERSONA_IDS = Object.keys(PERSONAS);

/**
 * Who comes to the stall.
 * TEMPORARY (afiqah branch): only Afiqah, to try her out on her own. The other six are
 * switched off here; main still has all of them:
 *   ['umar', 'azhad', 'thaqif', 'akif', 'afiq', 'farhan']
 */
export const ACTIVE_PERSONAS = ['afiqah'];

const KINDS = ['order', 'wait', 'happy', 'soso', 'angry'];

/** All 15 lines of one character, each with its kind ('order', 'happy', …). */
export const linesOf = (id) => KINDS.flatMap((kind) => PERSONAS[id][kind].map((l) => ({ ...l, kind })));

/** Every line's file name, e.g. "umar_order_1" (90 in total). */
export function allVoiceFiles() {
  return PERSONA_IDS.flatMap((id) => linesOf(id).map((l) => l.file));
}

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const mlIn = ([lo, hi], rnd) => lo + Math.floor(rnd() * ((hi - lo) / 5 + 1)) * 5;

/**
 * A new order for this character: pick one of their order lines, then build an order
 * that matches it (gula/santan ranges, required or forbidden condiments).
 * @param base a random order { gula, santan, condiments } to start from
 */
export function personaOrder(personaId, base, rnd = Math.random) {
  const line = pick(PERSONAS[personaId].order, rnd);
  const o = { gula: base.gula, santan: base.santan, condiments: [...base.condiments] };
  const c = line.order ?? {};
  if (c.gula) o.gula = mlIn(c.gula, rnd);
  if (c.santan) o.santan = mlIn(c.santan, rnd);
  if (c.condiments) o.condiments = [...c.condiments];
  for (const extra of c.include ?? []) {
    if (!o.condiments.includes(extra)) o.condiments = [extra, ...o.condiments].slice(0, 2);
  }
  o.condiments.sort((a, b) => CONDIMENTS.indexOf(a) - CONDIMENTS.indexOf(b));
  return { order: o, line };
}

/**
 * What went wrong (or right) with a serving, as tags the reaction lines can match.
 * @param ctx { order, added, inputs, poured }
 */
export function servingTags({ order = {}, added = [], inputs = {}, poured = {} } = {}) {
  const tags = new Set();
  const requested = order.condiments ?? [];
  for (const c of requested) tags.add(added.includes(c) ? `has:${c}` : `missing:${c}`);
  if (requested.some((c) => !added.includes(c))) tags.add('missing');
  for (const c of added) if (!requested.includes(c)) tags.add(`extra:${c}`);
  if (inputs.iceTemp >= 6) tags.add('melted');
  if (inputs.waitTime >= 60) tags.add('slow');
  if (inputs.waitTime <= 30) tags.add('fast');
  if (inputs.gulaAccuracy <= 60 || inputs.santanAccuracy <= 60) tags.add('wrong');
  if (poured.gula !== undefined && order.gula !== undefined) {
    if (poured.gula - order.gula > 7.5) tags.add('tooSweet');
    if (order.gula - poured.gula > 7.5) tags.add('notSweet');
  }
  if (poured.santan !== undefined && order.santan !== undefined && poured.santan - order.santan > 7.5) tags.add('tooMuchSantan');
  return tags;
}

const fits = (line, tags) => {
  if (!line.when) return false;
  const need = Array.isArray(line.when) ? line.when : [line.when];
  // a list means "any of these", except Akif's "durian, bukan sagu" which needs both
  return line.file === 'akif_angry_3' ? need.every((t) => tags.has(t)) : need.some((t) => tags.has(t));
};

/**
 * The line a character says after being served.
 * @param kind 'happy' | 'neutral' | 'angry' (the FIS output term)
 * @returns a line, or null if none of theirs fits (the caller then uses a generic one)
 */
export function personaReaction(personaId, kind, ctx = {}, rnd = Math.random) {
  const p = PERSONAS[personaId];
  const lines = p[kind === 'neutral' ? 'soso' : kind];
  const tags = servingTags(ctx);
  const specific = lines.filter((l) => fits(l, tags));
  if (specific.length) return pick(specific, rnd);
  const general = lines.filter((l) => !l.when);
  if (general.length) return pick(general, rnd);
  // nothing of this mood fits, e.g. Akif is happy overall but his durian is missing:
  // a so-so line about exactly that ("Boleh, tapi durian kurang.") is the honest answer
  const soso = kind === 'neutral' ? [] : p.soso.filter((l) => fits(l, tags));
  return soso.length ? pick(soso, rnd) : null;
}

/** A "hurry up" line for a customer who has waited too long (not the one they just said). */
export const personaWaitLine = (personaId, rnd = Math.random, avoidFile = null) =>
  pick(PERSONAS[personaId].wait.filter((l) => l.file !== avoidFile), rnd);
