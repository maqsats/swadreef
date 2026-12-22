/* Lessons in the calendar of her phone: a file, or an address the calendar follows by itself. */
import { api, change, download, getLang, html, Icon, t, toast, useState } from './lib.js';
import { Action, Confirm, copy } from './ui.js';
import { errorText } from './text.js';

export const PhoneCalendar = ({ s }) => {
  const [sure, ask] = useState(false);
  const token = s.me.calendar;
  const url = token && new URL(`api/calendar/${token}?lang=${getLang()}`, location.href.split('#')[0]).href;
  const file = async () => {
    try {
      const { ics } = await api('GET', '/calendar?lang=' + getLang());
      download('swadreef.ics', ics, 'text/calendar;charset=utf-8');
      toast(t('Откройте файл, и уроки появятся в календаре.', 'Файлды ашсаңыз, сабақтар күнтізбеде шығады.'));
    } catch (err) {
      toast(errorText(err), { bad: true });
    }
  };
  return html`
    <section class="card glass" aria-labelledby="cal-h">
      <h2 class="h3" id="cal-h">${t('Уроки в календаре телефона', 'Сабақтар телефон күнтізбесінде')}</h2>
      ${
        DEMO
          ? html`<p class="hint">${t('В настоящем кабинете календарь обновляется сам: перенесённый урок переедет и там. В демо можно скачать файл.', 'Нағыз кабинетте күнтізбе өзі жаңарады: ауыстырылған сабақ онда да ауысады. Демода файлды жүктеп алуға болады.')}</p>`
          : token
            ? html`
              <p class="hint">${t('Календарь обновляется сам, обычно за несколько часов. Это личная ссылка: кто её знает, видит время ваших уроков.', 'Күнтізбе өзі жаңарады, әдетте бірнеше сағатта. Бұл жеке сілтеме: оны білген адам сабақ уақытыңызды көреді.')}</p>
              <div class="copy-row">
                <input class="input" type="text" readonly value=${url} aria-label=${t('Ссылка календаря', 'Күнтізбе сілтемесі')} onFocus=${(e) => e.target.select()} />
                <button type="button" class="round" aria-label=${t('Скопировать ссылку', 'Сілтемені көшіру')} onClick=${() => copy(url)}><${Icon} name="copy" /></button>
              </div>
              <div class="actions"><a class="btn" href=${url.replace(/^https?:/, 'webcal:')}><${Icon} name="calendar" /><span>${t('Добавить на iPhone или Mac', 'iPhone немесе Mac-қа қосу')}</span></a></div>
              <p class="hint">${t('Для Google Календаря скопируйте ссылку и на компьютере выберите «Другие календари», «Добавить по URL».', 'Google Күнтізбе үшін сілтемені көшіріп, компьютерде «Басқа күнтізбелер», «URL арқылы қосу» таңдаңыз.')}</p>
            `
            : html`
              <p class="hint">${t('Телефон напомнит за 30 минут, а перенесённый урок сам переедет в календаре.', 'Телефон 30 минут бұрын еске салады, ал ауыстырылған сабақ күнтізбеде өзі ауысады.')}</p>
              <div class="actions"><${Action} icon="calendar" run=${() => change('POST', '/calendar')}>${t('Подключить календарь', 'Күнтізбені қосу')}<//></div>
            `
      }
      <div class="links">
        <${Action} class=${DEMO ? 'btn' : 'link'} icon="download" run=${file}>${t('Скачать файл с уроками', 'Сабақтар файлын жүктеп алу')}<//>
        ${token && html`<button type="button" class="link" onClick=${() => ask(true)}><${Icon} name="close" /><span>${t('Отключить ссылку', 'Сілтемені өшіру')}</span></button>`}
      </div>
    </section>
    ${
      sure &&
      html`<${Confirm}
      title=${t('Отключить ссылку календаря?', 'Күнтізбе сілтемесін өшіру керек пе?')}
      text=${t('Календари, которые её используют, перестанут обновляться.', 'Оны қолданатын күнтізбелер жаңармайтын болады.')}
      yes=${t('Отключить', 'Өшіру')}
      run=${() => change('DELETE', '/calendar', undefined, { done: t('Ссылка отключена.', 'Сілтеме өшірілді.') })}
      onClose=${() => ask(false)}
    />`
    }
  `;
};
