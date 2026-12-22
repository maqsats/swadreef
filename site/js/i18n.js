/* Language state. Every piece of content is written as t(russian, kazakh) and resolved at render time. */
export const LANGS = ['ru', 'kk'];
const KEY = 'sw-lang';

let lang = 'ru';
try {
  const saved = globalThis.localStorage?.getItem(KEY);
  if (LANGS.includes(saved)) lang = saved;
} catch {
  /* storage can be unavailable; the default language still works */
}

export const getLang = () => lang;

export const setLang = (next) => {
  if (!LANGS.includes(next)) return;
  lang = next;
  try {
    globalThis.localStorage?.setItem(KEY, next);
  } catch {
    /* not saved, still switched for this visit */
  }
};

/** Pick the value for the current language. Works for strings, arrays and objects alike. */
export const t = (ru, kk) => (lang === 'kk' ? kk : ru);
