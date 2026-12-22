/* Which of the five tone colours (tokens.css --tone-1..5) marks each tajweed rule.
   Rules that appear together in one lesson never share a colour:
     nun      izhar 1, idgham 4, iqlab 3, ikhfa 5            mim      ikhfa 5, idgham 4, izhar 1
     madd     natural 5, muttasil 1, munfasil 4, arid 3, lazim 2
     qalqala  sughra 5, kubra 3, akbar 2 (the stronger the bounce, the warmer)
     allah    tafkhim 2 (heavy, warm), tarqiq 4 (light, cool)
   The same rule keeps its colour across lessons (izhar, idgham, ikhfa in nun and mim). */
const TONES = {
  izhar: 1,
  idgham: 4,
  iqlab: 3,
  ikhfa: 5,
  'madd-natural': 5,
  'madd-muttasil': 1,
  'madd-munfasil': 4,
  'madd-arid': 3,
  'madd-lazim': 2,
  'qalqala-sughra': 5,
  'qalqala-kubra': 3,
  'qalqala-akbar': 2,
  tafkhim: 2,
  tarqiq: 4,
};

/** Class that sets --hue and --hue-bg for a rule's tone key (hue-1 when the key is unknown). */
export const hue = (tone) => `hue-${TONES[tone] || 1}`;
