/**
 * What customers say after being served, shown as text under their reaction emoji.
 * Pure functions (no DOM, no audio), so they are easy to test.
 *
 *   reactionLine(kind, context) -> "Thank you!" / "It's okay, I guess." / "Hey, where's my durian?"
 */

const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

/** "durian", "durian and sagu", "durian, sagu and pulut" */
export function listWords(words) {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Reaction after being served.
 * @param {'happy'|'neutral'|'angry'} kind   output term chosen by the FIS
 * @param {object} ctx  { order, added, inputs } from the game (all optional)
 */
export function reactionLine(kind, ctx = {}, rnd = Math.random) {
  const requested = ctx.order?.condiments ?? [];
  const added = ctx.added ?? [];
  const missing = requested.filter((c) => !added.includes(c));
  const i = ctx.inputs ?? {};

  if (kind === 'happy') {
    if (requested.length && !missing.length) {
      return pick([`Yay, ${listWords(requested)}! Thank you!`, 'Just how I like it. Thank you!', 'Perfect, thank you so much!'], rnd);
    }
    if (missing.length) return pick([`Thank you! But no ${listWords(missing)}?`, `Yummy! Next time with ${listWords(missing)}, okay?`], rnd);
    return pick(['Thank you!', 'Yummy! Thank you!', 'So good, thanks!', 'Delicious! Thank you so much!'], rnd);
  }

  // Name the most obvious problem, if there is one
  if (missing.length) {
    const m = listWords(missing);
    return kind === 'angry'
      ? pick([`Hey, where's my ${m}?`, `You forgot my ${m}!`], rnd)
      : `No ${m}? Hmm, okay, thanks.`;
  }
  if (kind === 'angry') {
    if (i.iceTemp >= 6) return pick(["It's all melted!", 'The ice is gone!'], rnd);
    if (i.waitTime >= 150) return pick(['That took forever!', 'Too slow!'], rnd);
    if (i.gulaAccuracy <= 60 || i.santanAccuracy <= 60) return pick(["That's not what I ordered!", 'This tastes wrong!'], rnd);
    return pick(['Hmph!', 'Not good!'], rnd);
  }
  // neutral
  return pick(["It's okay, I guess.", 'Hmm, thanks.', 'Not bad.', 'Okay, thank you.'], rnd);
}
