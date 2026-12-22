/* Settings of the person who is signed in; for the head teacher also the other teachers. */
import { api, change, html, Icon, phoneText, plural, signedOut, t, toast, useApp, useState } from './lib.js';
import { forgetFiles } from './api.js';
import { takes } from './audio.js';
import { Action, Avatar, Confirm, Dialog, Head, Input, Password, Submit, useForm } from './ui.js';
import { errorText } from './text.js';
import { Lang } from './sign-in.js';
import { LinkDialog } from './students.js';
import { PhoneCalendar } from './calendar.js';

export const signOut = async () => {
  try {
    await api('POST', '/logout');
  } catch (err) {
    return toast(errorText(err), { bad: true });
  }
  forgetFiles();
  takes.clear();
  history.replaceState(null, '', '#/');
  signedOut();
};

const Me = ({ s }) => {
  const teacher = s.role === 'teacher';
  const form = useForm({ name: s.me.name, phone: s.me.phone && phoneText(s.me.phone) }, (v, fail) =>
    change('PATCH', '/me', teacher ? v : { name: v.name }, { onError: fail, done: t('Сохранено.', 'Сақталды.') }),
  );
  return html`
    <section class="card glass" aria-labelledby="me-h">
      <h2 class="h3" id="me-h">${t('О вас', 'Сіз туралы')}</h2>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${Input} form=${form} name="name" label=${t('Имя', 'Есіміңіз')} type="text" autocomplete="name" maxlength="80" />
        ${
          teacher &&
          html`<${Input} form=${form} name="phone" label=${t('Телефон для учениц', 'Шәкірттерге арналған телефон')} optional=${true} hint=${t('На него ведёт кнопка «Написать устазе».', '«Ұстазға жазу» батырмасы осыған апарады.')} type="tel" autocomplete="tel" />`
        }
        <p class="hint">${t('Вход: ', 'Кіру: ')}${s.me.login.includes('@') ? s.me.login : phoneText(s.me.login)}</p>
        <div class="actions"><${Submit} form=${form}>${t('Сохранить', 'Сақтау')}<//></div>
      </form>
    </section>
  `;
};

const NewPassword = () => {
  const [open, setOpen] = useState(false);
  const form = useForm({ current: '', password: '' }, async (v, fail) => {
    const ok = await change('POST', '/password', v, {
      onError: fail,
      done: t('Пароль изменён. На других устройствах нужно войти снова.', 'Құпиясөз өзгерді. Басқа құрылғыларда қайта кіру керек.'),
    });
    if (!ok) return;
    form.set('current', '');
    form.set('password', '');
    setOpen(false);
  });
  if (!open)
    return html`<button type="button" class="btn glassy self" onClick=${() => setOpen(true)}>${t('Сменить пароль', 'Құпиясөзді өзгерту')}</button>`;
  return html`
    <form class="form" method="post" onSubmit=${form.submit} novalidate>
      <${Password} form=${form} name="current" label=${t('Нынешний пароль', 'Қазіргі құпиясөз')} autocomplete="current-password" />
      <${Password} form=${form} label=${t('Новый пароль', 'Жаңа құпиясөз')} hint=${t('Не меньше 8 знаков.', 'Кемінде 8 таңба.')} autocomplete="new-password" />
      <div class="actions">
        <${Submit} form=${form}>${t('Сменить пароль', 'Құпиясөзді өзгерту')}<//>
        <button type="button" class="btn glassy" onClick=${() => setOpen(false)}>${t('Отмена', 'Болдырмау')}</button>
      </div>
    </form>
  `;
};

const NewTeacher = ({ onClose, onMade }) => {
  const form = useForm({ name: '', phone: '' }, async (v, fail) => {
    const out = await change('POST', '/teachers', v, { onError: fail });
    if (out) onMade({ name: v.name.trim(), id: out.id, token: out.token });
  });
  return html`
    <${Dialog} title=${t('Новая устаза', 'Жаңа ұстаз')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <p>${t('У неё будет свой кабинет: свои ученицы, расписание и задания.', 'Оның өз кабинеті болады: өз шәкірттері, кестесі және тапсырмалары.')}</p>
        <${Input} form=${form} name="name" label=${t('Имя', 'Есімі')} type="text" maxlength="80" autocomplete="off" />
        <${Input} form=${form} name="phone" label=${t('Телефон', 'Телефон')} optional=${true} type="tel" autocomplete="off" placeholder="+7 701 000 00 00" />
        <div class="actions end"><${Submit} form=${form}>${t('Добавить и получить ссылку', 'Қосып, сілтеме алу')}<//></div>
      </form>
    <//>
  `;
};

const Teachers = ({ s }) => {
  const [dialog, show] = useState(null); // 'new', { invite: teacher + token }, { archive: teacher }
  const close = () => show(null);
  const others = s.teachers.filter((x) => x.id !== s.me.id && !x.archived);
  const gone = s.teachers.filter((x) => x.archived);
  const phoneOf = (id) => s.teachers.find((x) => x.id === id)?.phone;
  return html`
    <section class="card glass" aria-labelledby="teachers-h">
      <h2 class="h3" id="teachers-h">${t('Устазы академии', 'Академия ұстаздары')}</h2>
      ${
        others.length > 0
          ? html`<ul class="history">
            ${others.map(
              (x) => html`
                <li key=${x.id} data-teacher=${x.id}>
                  <${Avatar} name=${x.name} />
                  <span class="history-text"><b>${x.name}</b><small class="hint block">${x.joined ? `${x.students} ${plural(x.students, 'ученица', 'ученицы', 'учениц', 'шәкірт')}` : t('ещё не вошла', 'әлі кірмеген')}</small></span>
                  <${Action}
                    class="btn glassy sm"
                    icon="link"
                    run=${async () => {
                      const out = await change('POST', `/teachers/${x.id}/invite`);
                      if (out) show({ invite: { ...x, token: out.token, reset: x.joined } });
                    }}
                    >${t('Ссылка', 'Сілтеме')}<//
                  >
                  <button type="button" class="round small" aria-label=${t(`Отключить: ${x.name}`, `Өшіру: ${x.name}`)} onClick=${() => show({ archive: x })}><${Icon} name="archive" /></button>
                </li>
              `,
            )}
          </ul>`
          : html`<p class="hint">${t('Пока вы одна. Пригласите коллегу, и у неё будет свой кабинет.', 'Әзірге жалғызсыз. Әріптесіңізді шақырсаңыз, оның өз кабинеті болады.')}</p>`
      }
      <button type="button" class="link" onClick=${() => show('new')}><${Icon} name="plus" /><span>${t('Добавить устазу', 'Ұстаз қосу')}</span></button>
      ${
        gone.length > 0 &&
        html`<details class="more">
          <summary>${t('Отключённые', 'Өшірілгендер')}</summary>
          <ul class="history">
            ${gone.map(
              (x) => html`
                <li key=${x.id}>
                  <span class="history-text"><b>${x.name}</b></span>
                  <${Action} class="btn glassy sm" icon="repeat" run=${() => change('POST', `/teachers/${x.id}/restore`, undefined, { done: t('Устаза снова в академии. Если она не помнит пароль, отправьте ссылку.', 'Ұстаз академияға қайтты. Құпиясөзін ұмытса, сілтеме жіберіңіз.') })}>
                    ${t('Вернуть', 'Қайтару')}
                  <//>
                </li>
              `,
            )}
          </ul>
        </details>`
      }
      ${dialog === 'new' && html`<${NewTeacher} onClose=${close} onMade=${(invite) => show({ invite })} />`}
      ${dialog?.invite && html`<${LinkDialog} name=${dialog.invite.name} phone=${phoneOf(dialog.invite.id)} token=${dialog.invite.token} reset=${dialog.invite.reset} onClose=${close} />`}
      ${
        dialog?.archive &&
        html`<${Confirm}
        title=${t('Отключить устазу?', 'Ұстазды өшіру керек пе?')}
        text=${t(`${dialog.archive.name} больше не сможет войти в кабинет. Её можно будет вернуть.`, `${dialog.archive.name} енді кабинетке кіре алмайды. Кейін қайтаруға болады.`)}
        yes=${t('Отключить', 'Өшіру')}
        run=${() => change('POST', `/teachers/${dialog.archive.id}/archive`, undefined, { done: t('Устаза отключена.', 'Ұстаз өшірілді.') })}
        onClose=${close}
      />`
      }
    </section>
  `;
};

export const Profile = () => {
  const s = useApp();
  return html`
    <${Head} title=${t('Профиль', 'Профиль')} />
    <div class="cols">
      <div class="stack">
        <${Me} s=${s} />
        ${s.teachers && html`<${Teachers} s=${s} />`}
      </div>
      <div class="stack">
        <section class="card glass" aria-labelledby="lang-h">
          <h2 class="h3" id="lang-h">${t('Язык', 'Тіл')}</h2>
          <${Lang} />
        </section>
        <${PhoneCalendar} s=${s} />
        <section class="card glass" aria-labelledby="safe-h">
          <h2 class="h3" id="safe-h">${t('Вход и безопасность', 'Кіру және қауіпсіздік')}</h2>
          <${NewPassword} />
          <div class="quiet">
            <${Action}
              class="link"
              run=${async () => {
                const out = await change('POST', '/logout-others');
                if (out)
                  toast(
                    out.closed
                      ? t(`Закрыто входов: ${out.closed}.`, `Жабылған кіру саны: ${out.closed}.`)
                      : t('Вы вошли только здесь.', 'Сіз тек осы жерде кіргенсіз.'),
                  );
              }}
              >${t('Выйти на других устройствах', 'Басқа құрылғылардан шығу')}<//
            >
            <${Action} class="link" icon="exit" run=${signOut}>${t('Выйти', 'Шығу')}<//>
          </div>
        </section>
      </div>
    </div>
  `;
};
