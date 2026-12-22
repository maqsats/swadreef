/* The letter trainer: short rounds of ten questions about how a letter is called, looks and where it comes from. */
import {
  change,
  clock,
  html,
  Icon,
  MINUTE,
  recall,
  remember,
  t,
  toast,
  useApp,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from './lib.js';
import { makhrajPoints } from '../../site/js/content/makhraj.js';
import { Meter } from './ui.js';
import { joined, letter, letterName, letters } from './quran.js';

const ROUND = 10;
const place = (l) => makhrajPoints()[l.point].name;
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
/* Hard letters come up most often, then new ones; the known ones now and then */
const WEIGHT = { new: 3, 0: 5, 1: 4, 2: 2, 3: 1 };
const choose = (known) =>
  letters
    .map((l) => ({ l, at: Math.random() ** (1 / WEIGHT[known[l.id] ?? 'new']) }))
    .sort((a, b) => b.at - a.at)
    .slice(0, ROUND)
    .map((x) => x.l);

/* Four answers: the right one and first of all letters it is mistaken for. What the answers say must differ */
const others = (l, say) => {
  const out = [l];
  for (const x of [...shuffle(l.like.map(letter)), ...shuffle(letters)]) {
    if (out.length === 4) break;
    if (!out.some((y) => y.id === x.id || say(y) === say(x))) out.push(x);
  }
  return shuffle(out);
};
const ask = (l) => {
  const kind = ['name', 'form', 'find', 'place'][Math.floor(Math.random() * 4)];
  const forms = joined(l);
  if (kind === 'form' && forms.length) {
    const [glyph, where] = forms[Math.floor(Math.random() * forms.length)];
    return { kind, l, glyph, where, options: others(l, (x) => x.id) };
  }
  if (kind === 'place') return { kind, l, options: others(l, (x) => x.point) };
  return { kind: kind === 'form' ? 'name' : kind, l, options: others(l, (x) => x.id) };
};
const WHERE = () => ({
  start: t('так она выглядит в начале слова', 'сөз басында осылай жазылады'),
  middle: t('так она выглядит в середине слова', 'сөз ортасында осылай жазылады'),
  end: t('так она выглядит в конце слова', 'сөз соңында осылай жазылады'),
});
export const letterLevel = (n) =>
  n === undefined ? t('новая', 'жаңа') : n === 0 ? t('трудная', 'қиын') : n < 3 ? t('учу', 'үйреніп жүрмін') : t('знаю', 'білемін');

const Glyph = ({ children }) => html`<span lang="ar" dir="rtl">${children}</span>`;

const Question = ({ q, n, onAnswer, onNext }) => {
  const [chosen, choose] = useState(null);
  const next = useRef();
  const heading = useRef();
  const right = chosen === q.l.id;
  /* a new question is read aloud; after an answer the next one is a press away */
  useLayoutEffect(() => (chosen ? next : heading).current.focus(), [chosen]);
  const title = {
    name: () => t('Как называется эта буква?', 'Бұл қай әріп?'),
    form: () => t('Какая это буква?', 'Бұл қай әріп?'),
    find: () => t(`Где буква «${letterName(q.l)}»?`, `«${letterName(q.l)}» әрпі қайсы?`),
    place: () => t(`Откуда выходит «${letterName(q.l)}»?`, `«${letterName(q.l)}» қайдан шығады?`),
  }[q.kind]();
  return html`
    <section class="card glass quiz" aria-labelledby="q-h" data-kind=${q.kind} data-letter=${q.l.id}>
      <div class="row"><span class="hint">${t(`Вопрос ${n + 1} из ${ROUND}`, `${n + 1}-сұрақ, барлығы ${ROUND}`)}</span></div>
      <${Meter} value=${((n + (chosen ? 1 : 0)) / ROUND) * 100} label=${t(`Пройдено ${n} из ${ROUND}`, `${n} / ${ROUND} өтті`)} />
      <h2 class="h3" id="q-h" tabindex="-1" ref=${heading}>${title}</h2>
      ${q.kind !== 'find' && html`<p class="glyph"><${Glyph}>${q.glyph ?? q.l.char}<//></p>`}
      ${q.where && html`<p class="hint center">${WHERE()[q.where]}</p>`}
      <div class=${'answers' + (q.kind === 'find' ? ' glyphs' : q.kind === 'place' ? ' long' : '')}>
        ${q.options.map((x) => {
          const state = !chosen ? '' : x.id === q.l.id ? ' ok' : x.id === chosen ? ' again' : ' off';
          return html`<button
            key=${x.id}
            type="button"
            class=${'answer' + state}
            data-answer=${x.id}
            aria-disabled=${chosen ? 'true' : undefined}
            onClick=${() => {
              if (chosen) return;
              choose(x.id);
              onAnswer(q.l.id, x.id === q.l.id);
            }}
          >
            ${q.kind === 'find' ? html`<${Glyph}>${x.char}<//>` : html`<span>${q.kind === 'place' ? place(x) : letterName(x)}</span>`}
            ${chosen && (x.id === q.l.id || x.id === chosen) && html`<${Icon} name=${x.id === q.l.id ? 'check' : 'close'} />`}
          </button>`;
        })}
      </div>
      ${
        chosen &&
        html`<div class=${'verdict-line' + (right ? '' : ' again')} role="status">
        <p>
          <b>${right ? t('Верно!', 'Дұрыс!') : t('Не совсем.', 'Дәл емес.')}</b>
          ${' '}<${Glyph}>${q.l.char}<//> ${t('это', '-')} «${letterName(q.l)}», ${t('выходит отсюда', 'шығатын жері')}: ${place(q.l).toLowerCase()}.
        </p>
        <button type="button" class="btn" ref=${next} onClick=${onNext}>${n + 1 === ROUND ? t('Итог', 'Қорытынды') : t('Дальше', 'Әрі қарай')}</button>
      </div>`
      }
    </section>
  `;
};

/* Answers wait on this device until the academy has them, so neither a closed page nor a lost network takes them away */
const KEY = 'sw-letters-';
let sending = false;
const send = async (who, loud = false) => {
  const answers = recall(KEY + who);
  if (!answers || sending) return;
  sending = true;
  const ok = await change(
    'POST',
    '/trainer',
    { answers },
    {
      onError: (err) => {
        if (loud && err.code === 'network')
          toast(t('Нет связи. Ответы сохранены и отправятся позже сами.', 'Байланыс жоқ. Жауаптар сақталды, кейін өзі жіберіледі.'));
        return err.code === 'network' || !loud;
      },
    },
  );
  sending = false;
  if (!ok) return;
  /* what she has answered meanwhile stays */
  const left = Object.entries(recall(KEY + who) ?? {}).filter(([id, right]) => answers[id] !== right);
  remember(KEY + who, left.length ? Object.fromEntries(left) : null);
};
/** Sends what is still waiting: when she comes, when the network is back, and when she leaves the page. */
export const useAnswers = (who) =>
  useEffect(() => {
    const now = () => void send(who);
    const leaving = () => document.visibilityState === 'hidden' && now();
    now();
    addEventListener('online', now);
    document.addEventListener('visibilitychange', leaving);
    return () => {
      removeEventListener('online', now);
      document.removeEventListener('visibilitychange', leaving);
    };
  }, [who]);

const Round = ({ who, known, onEnd }) => {
  const [questions] = useState(() => choose(known).map(ask));
  const [n, setN] = useState(0);
  const wrong = useRef([]);
  /* leaving in the middle keeps what was answered */
  useEffect(() => () => void send(who, true), []);
  return html`<${Question}
    key=${n}
    q=${questions[n]}
    n=${n}
    onAnswer=${(id, right) => {
      remember(KEY + who, { ...recall(KEY + who), [id]: right });
      if (!right) wrong.current.push(id);
    }}
    onNext=${() => (n + 1 < ROUND ? setN(n + 1) : onEnd(wrong.current))}
  />`;
};

/** All the letters with how well each is known; a press shows one in 3D. */
export const LetterMap = ({ known, link = true }) => html`
  <ul class="letters">
    ${letters.map((l) => {
      const level = known[l.id];
      const inside = html`
        <${Glyph}>${l.char}<//><small>${letterName(l)}</small>
        <span class="dots" aria-hidden="true">${[1, 2, 3].map((x) => html`<i key=${x} class=${level >= x ? 'on' : ''}></i>`)}</span>
        <span class="sr">, ${letterLevel(level)}</span>
      `;
      const cls = 'letter' + (level === undefined ? '' : level === 0 ? ' hard' : level === 3 ? ' known' : ' half');
      return html`<li key=${l.id}>${link ? html`<a class=${cls} href=${'#/practice/' + l.id}>${inside}</a>` : html`<span class=${cls}>${inside}</span>`}</li>`;
    })}
  </ul>
`;

/* the last result is still there when she comes back from the model, where it sends her */
let last = null; // { who, wrong, at }

export const Trainer = () => {
  const s = useApp();
  const who = s.me.id;
  /* { round } while it goes on, { wrong } when it is over */
  const [play, setPlay] = useState(() => (last?.who === who && clock() - last.at < 15 * MINUTE ? last : null));
  const top = useRef();
  const known = letters.filter((l) => s.letters[l.id] === 3).length;
  const hard = letters.filter((l) => s.letters[l.id] === 0);
  const start = () => {
    last = null;
    setPlay({ round: Math.random() });
  };
  const end = (wrong) => {
    last = { who, wrong, at: clock() };
    setPlay({ ...last, fresh: true });
  };
  useEffect(() => {
    if (!play?.fresh) return;
    top.current.focus({ preventScroll: true });
    top.current.closest('section').scrollIntoView({ block: 'nearest' });
  }, [play]);
  if (play?.round) return html`<div class="narrow"><${Round} key=${play.round} who=${who} known=${s.letters} onEnd=${end} /></div>`;
  return html`
    <div class="cols">
      <div class="stack">
        ${
          play?.wrong
            ? html`<section class="card glass dark lesson" aria-labelledby="end-h">
              <p class="eyebrow">${t('Итог', 'Қорытынды')}</p>
              <h2 id="end-h" tabindex="-1" ref=${top}>${t(`${ROUND - play.wrong.length} из ${ROUND} верно`, `${ROUND - play.wrong.length} / ${ROUND} дұрыс`)}</h2>
              <p>${play.wrong.length ? t('Посмотрите в 3D, откуда выходят трудные буквы, и попробуйте ещё раз.', 'Қиын әріптердің қайдан шығатынын 3D-де қарап, қайта байқап көріңіз.') : t('МашаАллах, без единой ошибки!', 'МашаАллаһ, бірде-бір қате жоқ!')}</p>
              ${
                play.wrong.length > 0 &&
                html`<div class="pills">
                ${play.wrong.map(letter).map((l) => html`<a key=${l.id} class="btn sm glassy on-dark" href=${'#/practice/' + l.id}><${Glyph}>${l.char}<//><span>${letterName(l)}</span></a>`)}
              </div>`
              }
              <div class="actions"><button type="button" class="btn sand" onClick=${start}><${Icon} name="repeat" /><span>${t('Ещё раунд', 'Тағы бір раунд')}</span></button></div>
            </section>`
            : html`<section class="card glass" aria-labelledby="start-h">
              <h2 class="h3" id="start-h">${t('Раунд из десяти вопросов', 'Он сұрақтан тұратын раунд')}</h2>
              <p>${t('Название, вид в слове и место каждой буквы. Трудные буквы встречаются чаще.', 'Әр әріптің атауы, сөздегі түрі және шығатын жері. Қиын әріптер жиірек кездеседі.')}</p>
              ${hard.length > 0 && html`<p class="hint">${t('Сейчас трудные: ', 'Қазір қиыны: ')}${hard.map((l) => letterName(l)).join(', ')}</p>`}
              <div class="actions"><button type="button" class="btn" onClick=${start}><${Icon} name="play" /><span>${t('Начать', 'Бастау')}</span></button></div>
            </section>`
        }
      </div>
      <section class="card glass" aria-labelledby="map-h">
        <div class="row"><h2 class="h3" id="map-h">${t('Ваши буквы', 'Сіздің әріптеріңіз')}</h2><b class="big">${known}<small> / ${letters.length}</small></b></div>
        <p class="hint">${t('Три точки: буква известна. Оранжевые пока путаются. Нажмите на букву, чтобы увидеть её место.', 'Үш нүкте: әріп белгілі. Қызғылт сары әріптер әлі шатасады. Орнын көру үшін әріпті басыңыз.')}</p>
        <${LetterMap} known=${s.letters} />
      </section>
    </div>
  `;
};
