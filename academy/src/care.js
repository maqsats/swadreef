/* The parts of a student's page about life between lessons: reading at home, surahs, certificates, a message to her. */
import {
  change,
  cap,
  clock,
  dateShort,
  dayName,
  dayOf,
  daysTo,
  html,
  Icon,
  onDay,
  plural,
  startOf,
  t,
  time,
  useState,
  whatsapp,
} from './lib.js';
import { Action, Area, Confirm, Dialog, Input, Out, Submit, useForm } from './ui.js';
import { AddSurah, AyahsForm, ayahsText, Heard, knownText, minutesText, ReadingCalendar, SurahRow, weekOf } from './reading.js';
import { Certificates } from './papers.js';
import { surah, surahName } from './quran.js';
import { LetterMap } from './trainer.js';

/* ───── reading at home ───── */
export const AtHome = ({ d }) => {
  const { reading } = d;
  const last = reading.days.filter((x) => x.minutes || x.active).at(-1);
  const note = reading.days.filter((x) => x.note).at(-1);
  const tried = Object.keys(d.letters).length > 0;
  return html`
    <section class="card glass" aria-labelledby="home-h">
      <div class="row"><h2 class="h3" id="home-h">${t('Чтение дома', 'Үйдегі оқу')}</h2>${reading.streak > 0 && html`<p class="streak small"><${Icon} name="flame" /><span>${t(`${reading.streak} ${plural(reading.streak, 'день', 'дня', 'дней')} подряд`, `қатарынан ${reading.streak} күн`)}</span></p>`}</div>
      <p class="hint">
        ${
          last
            ? t(
                `За неделю ${minutesText(weekOf(reading))}, цель ${reading.goal} в день. Последний раз: ${dayName(startOf(last.day))}.`,
                `Бір аптада ${minutesText(weekOf(reading))}, күндік мақсаты ${reading.goal}. Соңғы рет: ${dayName(startOf(last.day))}.`,
              )
            : t('Она ещё не вела дневник чтения.', 'Ол әлі оқу күнделігін жүргізген жоқ.')
        }
      </p>
      ${last && html`<${ReadingCalendar} reading=${reading} />`}
      ${note && html`<p class="hint">${dateShort(startOf(note.day))}: ${note.note}</p>`}
      ${tried && html`<details class="more"><summary>${t('Буквы в тренажёре', 'Жаттықтырғыштағы әріптер')}</summary><${LetterMap} known=${d.letters} link=${false} /></details>`}
    </section>
  `;
};

export const ByHeartOf = ({ x, d }) => {
  const [dialog, show] = useState(null); // 'add' or a surah's number
  const close = () => show(null);
  const one = d.surahs.find((y) => y.surah === dialog);
  const put = (n, ayahs, done, fail) => change('PUT', `/students/${x.id}/surahs/${n}`, { ayahs }, { onError: fail, done });
  const accept = (n, ayahs, fail) =>
    change(
      'POST',
      `/students/${x.id}/surahs/${n}/heard`,
      { ayahs },
      { onError: fail, done: t('Принято. Ученица увидит отметку.', 'Қабылданды. Шәкірт белгіні көреді.') },
    );
  const ask = t('Сколько аятов приняли с начала суры', 'Сүренің басынан неше аят қабылдадыңыз');
  return html`
    <section class="card glass" aria-labelledby="heart-h">
      <div class="row">
        <h2 class="h3" id="heart-h">${t('Наизусть', 'Жатқа')}</h2>
        ${!x.archived && html`<button type="button" class="round small" aria-label=${t('Добавить суру', 'Сүре қосу')} title=${t('Добавить суру', 'Сүре қосу')} onClick=${() => show('add')}><${Icon} name="plus" /></button>`}
      </div>
      ${
        d.surahs.length
          ? html`<p class="hint">${cap(knownText(d.surahs))}.</p>
            <ul class="surahs">
              ${d.surahs.map(
                (y) => html`
                  <${SurahRow} key=${y.surah} x=${y} onOpen=${x.archived ? null : () => show(y.surah)}>
                    <${Heard} x=${y} />
                    ${
                      y.heard < y.ayahs &&
                      !x.archived &&
                      html`<${Action} class="btn sm glassy" icon="check" aria-label=${t(`Принять: ${surahName(y.surah)}, ${ayahsText(y.ayahs)}`, `Қабылдау: ${surahName(y.surah)}, ${ayahsText(y.ayahs)}`)} run=${() => accept(y.surah, y.ayahs)}>${t('Принять', 'Қабылдау')}<//>`
                    }
                  <//>
                `,
              )}
            </ul>`
          : html`<p class="hint">${t('Сур пока нет. Их добавляет ученица, или вы сами, когда послушаете.', 'Әзірге сүре жоқ. Оларды шәкірт қосады немесе тыңдағаннан кейін өзіңіз қосасыз.')}</p>`
      }
    </section>
    ${dialog === 'add' && html`<${AddSurah} taken=${d.surahs.map((y) => y.surah)} ask=${ask} send=${(n, ayahs, fail) => put(n, ayahs, t('Сура добавлена и принята.', 'Сүре қосылып, қабылданды.'), fail)} onClose=${close} />`}
    ${
      one &&
      html`<${Dialog} key=${one.surah} title=${surahName(one.surah)} onClose=${close}>
      <p class="arabic" lang="ar" dir="rtl">${surah(one.surah).ar}</p>
      <p class="hint">
        ${t(`Ученица знает: ${ayahsText(one.ayahs)}.`, `Шәкірт білетіні: ${ayahsText(one.ayahs)}.`)}
        ${' '}${one.heard ? t(`Принято: ${ayahsText(one.heard)}.`, `Қабылданғаны: ${ayahsText(one.heard)}.`) : t('Вы ещё не принимали.', 'Сіз әлі қабылдаған жоқсыз.')}
      </p>
      <${AyahsForm} n=${one.surah} known=${one.ayahs} ask=${ask} label=${t('Принять', 'Қабылдау')} send=${async (n, fail) => (await accept(one.surah, n, fail)) && close()}>
        <${Action} class="link" icon="trash" run=${async () => (await put(one.surah, 0, t('Сура убрана из списка.', 'Сүре тізімнен алынды.'))) && close()}>${t('Убрать из списка', 'Тізімнен алу')}<//>
      <//>
    <//>`
    }
  `;
};

/* ───── certificates ───── */
const Give = ({ x, onClose }) => {
  const form = useForm({ title: '', note: '', issued_on: dayOf(clock()) }, async (v, fail) => {
    const out = await change('POST', `/students/${x.id}/certificates`, v, {
      onError: fail,
      done: t('Сертификат выдан, он в кабинете ученицы.', 'Сертификат берілді, ол шәкірттің кабинетінде.'),
    });
    if (out) onClose();
  });
  const ideas = t(
    ['Буквы и огласовки', 'Таджвид: основные правила', 'Чтение по мусхафу'],
    ['Әріптер мен харакаттар', 'Тәжуидтің негізгі ережелері', 'Мұсхафтан оқу'],
  );
  return html`
    <${Dialog} title=${t(`Сертификат: ${x.name}`, `Сертификат: ${x.name}`)} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${Input} form=${form} name="title" label=${t('За что', 'Не үшін')} type="text" maxlength="120" />
        <div class="pills">${ideas.map((text) => html`<button key=${text} type="button" class="pill-btn" onClick=${() => form.set('title', text)}>${text}</button>`)}</div>
        <${Area} form=${form} name="note" label=${t('Несколько слов', 'Бірнеше сөз')} optional=${true} max=${400} />
        <${Input} form=${form} name="issued_on" label=${t('Дата', 'Күні')} type="date" max=${dayOf(clock())} />
        <div class="actions end"><${Submit} form=${form}>${t('Выдать', 'Беру')}<//></div>
      </form>
    <//>
  `;
};

export const CertificatesOf = ({ x, d }) => {
  const [dialog, show] = useState(null); // 'give', or a certificate to take back
  return html`
    <section class="card glass" aria-labelledby="certs-h">
      <h2 class="h3" id="certs-h">${t('Сертификаты и отчёт', 'Сертификаттар мен есеп')}</h2>
      ${
        d.certificates.length > 0 &&
        html`<${Certificates} list=${d.certificates}>
        ${(c) => html`<button type="button" class="round small" aria-label=${t(`Отозвать сертификат: ${c.title}`, `Сертификатты қайтарып алу: ${c.title}`)} onClick=${() => show(c)}><${Icon} name="trash" /></button>`}
      <//>`
      }
      <div class="links">
        ${!x.archived && html`<button type="button" class="link" onClick=${() => show('give')}><${Icon} name="award" /><span>${t('Выдать сертификат', 'Сертификат беру')}</span></button>`}
        <a class="link" href=${'#/summary/' + x.id}><${Icon} name="print" /><span>${t('Отчёт за месяц для печати', 'Басып шығаруға арналған айлық есеп')}</span></a>
      </div>
    </section>
    ${dialog === 'give' && html`<${Give} x=${x} onClose=${() => show(null)} />`}
    ${
      dialog?.id &&
      html`<${Confirm}
      title=${t('Отозвать сертификат?', 'Сертификатты қайтарып алу керек пе?')}
      text=${t(`«${dialog.title}» исчезнет из кабинета ученицы.`, `«${dialog.title}» шәкірттің кабинетінен жойылады.`)}
      yes=${t('Отозвать', 'Қайтарып алу')}
      run=${() => change('DELETE', '/certificates/' + dialog.id, undefined, { done: t('Сертификат отозван.', 'Сертификат қайтарып алынды.') })}
      onClose=${() => show(null)}
    />`
    }
  `;
};

/* ───── a message with the words ready ───── */
export const Write = ({ s, x, onClose }) => {
  const c = s.classes.find((y) => y.id === x.class_id);
  const comes = (l) => !l.people.find((p) => p.id === x.id)?.away_at;
  const next = s.lessons.find((l) => l.class_id === x.class_id && l.status === 'planned' && l.starts_at > clock() && comes(l));
  const late = s.open.filter((a) => a.student_id === x.id && a.status !== 'sent' && daysTo(startOf(a.due)) <= 1);
  const { left, paid, used } = x.balance;
  const hello = t(`Ассаляму алейкум, ${x.name}!`, `Ассаламу алейкум, ${x.name}!`);
  const texts = [
    next && [
      'calendar',
      t('Напомнить об уроке', 'Сабақ туралы еске салу'),
      t(
        `${hello} Напоминаю: урок ${onDay(next.starts_at)} в ${time(next.starts_at)} по Астане.`,
        `${hello} Еске саламын: сабақ ${onDay(next.starts_at)}, Астана уақытымен ${time(next.starts_at)}.`,
      ) + (c?.meet_url ? t(` Ссылка: ${c.meet_url}`, ` Сілтеме: ${c.meet_url}`) : ''),
    ],
    late.length > 0 && [
      'task',
      t('Напомнить о задании', 'Тапсырма туралы еске салу'),
      t(
        `${hello} ${late.every((a) => a.audio) ? 'Жду ваше чтение' : 'Напоминаю о задании'}: ${late.map((a) => a.title).join('; ')}. Если что-то не получается, напишите мне.`,
        `${hello} ${late.every((a) => a.audio) ? 'Оқуыңызды күтемін' : 'Тапсырманы еске саламын'}: ${late.map((a) => a.title).join('; ')}. Бір нәрсе шықпай жатса, маған жазыңыз.`,
      ),
    ],
    left <= 1 &&
      (paid > 0 || used > 0) && [
        'wallet',
        t('Напомнить об оплате', 'Төлем туралы еске салу'),
        left > 0
          ? t(`${hello} В вашем пакете остался последний урок. Продлеваем?`, `${hello} Пакетіңізде соңғы сабақ қалды. Ұзартамыз ба?`)
          : t(`${hello} Ваш пакет уроков закончился. Продлеваем?`, `${hello} Сабақ пакетіңіз аяқталды. Ұзартамыз ба?`),
      ],
    ['whatsapp', t('Просто открыть переписку', 'Жазысуды ашу'), ''],
  ].filter(Boolean);
  return html`
    <${Dialog} title=${t(`Написать: ${x.name}`, `Жазу: ${x.name}`)} onClose=${onClose}>
      <ul class="attention messages">
        ${texts.map(
          ([icon, name, text]) =>
            html`<li key=${icon}><${Out} href=${whatsapp(x.phone, text)}><${Icon} name=${icon} /><span><b>${name}</b>${text && html`<small>${text}</small>`}</span><${Icon} name="right" /><//></li>`,
        )}
      </ul>
      <p class="hint">${t('Откроется WhatsApp с готовым текстом. Перед отправкой его можно изменить.', 'Дайын мәтінмен WhatsApp ашылады. Жібермес бұрын оны өзгертуге болады.')}</p>
    <//>
  `;
};
