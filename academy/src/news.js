/* Announcements: the teacher writes a few words to everybody or to one group, students see them on their first screen. */
import { cap, change, clock, dateShort, DAY, dayOf, dueText, html, Icon, t, useState } from './lib.js';
import { Action, Area, Confirm, Dialog, Input, Select, Submit, useForm, Words } from './ui.js';

/** What a student has not read yet, on top of her first screen. */
export const FreshNews = ({ s }) =>
  s.news
    .filter((n) => !n.seen)
    .map(
      (n) => html`
        <article key=${n.id} class="card glass news" data-news=${n.id}>
          <p class="eyebrow">${t('Объявление', 'Хабарландыру')}</p>
          <${Words} text=${n.text} />
          <div class="actions">
            <${Action} class="btn sm" icon="check" run=${() => change('POST', `/news/${n.id}/seen`, undefined, { onError: (err) => err.status === 404 /* taken back meanwhile: it goes from the screen */ })}>${t('Понятно', 'Түсінікті')}<//>
            <span class="hint">${s.teacher.name}, ${dateShort(n.created_at)}</span>
          </div>
        </article>
      `,
    );
/** What she has read stays at hand until its day. */
export const ReadNews = ({ s }) => {
  const list = s.news.filter((n) => n.seen);
  return (
    list.length > 0 &&
    html`<details class="card glass more">
      <summary>${t('Объявления', 'Хабарландырулар')}</summary>
      ${list.map((n) => html`<div key=${n.id} class="news-old"><${Words} text=${n.text} /><p class="hint">${dateShort(n.created_at)}</p></div>`)}
    </details>`
  );
};

const NewNews = ({ s, onClose }) => {
  const groups = s.classes.filter((c) => c.kind === 'group');
  const form = useForm({ text: '', class_id: '', until: dayOf(clock() + 7 * DAY) }, async (v, fail) => {
    const ok = await change(
      'POST',
      '/news',
      { ...v, class_id: v.class_id || null },
      {
        onError: fail,
        done: t('Объявление на первом экране учениц.', 'Хабарландыру шәкірттердің алғашқы экранында.'),
      },
    );
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${t('Новое объявление', 'Жаңа хабарландыру')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${Area} form=${form} name="text" label=${t('Что сказать', 'Не айту керек')} rows=${4} max=${1000} placeholder=${t('Например: в пятницу уроков не будет', 'Мысалы: жұма күні сабақ болмайды')} />
        ${groups.length > 0 && html`<${Select} form=${form} name="class_id" label=${t('Кому', 'Кімге')} options=${[['', t('Всем ученицам', 'Барлық шәкіртке')], ...groups.map((g) => [g.id, g.title])]} />`}
        <${Input} form=${form} name="until" label=${t('Показывать до', 'Қай күнге дейін көрсету')} type="date" min=${dayOf(clock())} />
        <div class="actions end"><${Submit} form=${form}>${t('Опубликовать', 'Жариялау')}<//></div>
      </form>
    <//>
  `;
};

/** The teacher's announcements with who has read them. */
export const News = ({ s }) => {
  const [dialog, show] = useState(null); // 'new', or an announcement to remove
  const close = () => show(null);
  return html`
    <section class="card glass" aria-labelledby="news-h">
      <div class="row">
        <h2 class="h3" id="news-h">${t('Объявления', 'Хабарландырулар')}</h2>
        <button type="button" class="round small" aria-label=${t('Написать объявление', 'Хабарландыру жазу')} title=${t('Написать объявление', 'Хабарландыру жазу')} onClick=${() => show('new')}><${Icon} name="plus" /></button>
      </div>
      ${
        s.news.length
          ? s.news.map((n) => {
              const people = s.students.filter((x) => !x.archived && (!n.class_id || x.class_id === n.class_id));
              const not = people.filter((x) => !n.seen.includes(x.id));
              const group = n.class_id && s.classes.find((c) => c.id === n.class_id)?.title;
              return html`
                <div key=${n.id} class="news-old" data-news=${n.id}>
                  <${Words} text=${n.text} />
                  <div class="row">
                    <p class="hint">
                      ${group ? group + '. ' : ''}${t(`Видно ${dueText(n.until)}.`, `${cap(dueText(n.until))} көрінеді.`)}${' '}
                      ${
                        !people.length
                          ? group
                            ? t('В группе пока нет учениц.', 'Топта әзірге шәкірт жоқ.')
                            : t('Учениц пока нет.', 'Әзірге шәкірт жоқ.')
                          : not.length
                            ? t(
                                `Прочитали ${people.length - not.length} из ${people.length}. Ещё нет: ${not.map((x) => x.name).join(', ')}.`,
                                `Оқығаны: ${people.length - not.length} / ${people.length}. Әлі оқымаған: ${not.map((x) => x.name).join(', ')}.`,
                              )
                            : t('Прочитали все.', 'Барлығы оқыды.')
                      }
                    </p>
                    <button type="button" class="round small" aria-label=${t('Убрать объявление', 'Хабарландыруды алып тастау')} onClick=${() => show(n)}><${Icon} name="trash" /></button>
                  </div>
                </div>
              `;
            })
          : html`<p class="hint">${t('Каникулы, открытый урок, новое время: напишите один раз, и увидят все.', 'Демалыс, ашық сабақ, жаңа уақыт: бір рет жазсаңыз, бәрі көреді.')}</p>`
      }
    </section>
    ${dialog === 'new' && html`<${NewNews} s=${s} onClose=${close} />`}
    ${
      dialog?.id &&
      html`<${Confirm}
      title=${t('Убрать объявление?', 'Хабарландыруды алып тастау керек пе?')}
      text=${t('Ученицы его больше не увидят.', 'Шәкірттер оны енді көрмейді.')}
      yes=${t('Убрать', 'Алып тастау')}
      run=${() => change('DELETE', '/news/' + dialog.id, undefined, { done: t('Объявление убрано.', 'Хабарландыру алынды.') })}
      onClose=${close}
    />`
    }
  `;
};
