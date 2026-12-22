/* Files and links of the lessons: the list everyone sees, and adding or changing them for the teacher. */
import { change, html, Icon, plural, t, toast, useApp, useRef, useState } from './lib.js';
import { fileUrl, upload } from './api.js';
import { Player } from './audio.js';
import { Check, Confirm, Dialog, Empty, Head, Input, Out, People, Seg, Submit, useForm } from './ui.js';
import { errorText } from './text.js';

const kind = (m) => (m.url ? 'link' : m.type === 'application/pdf' ? 'pdf' : m.type.startsWith('image/') ? 'image' : 'audio');
const size = (n) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} ${t('КБ', 'КБ')}`
    : `${(n / 1024 / 1024).toFixed(1).replace('.', ',').replace(',0', '')} ${t('МБ', 'МБ')}`;
const about = (m) => {
  const k = kind(m);
  if (k === 'link') return new URL(m.url).hostname.replace(/^www\./, '');
  return { pdf: 'PDF', image: t('Картинка', 'Сурет'), audio: t('Аудио', 'Аудио') }[k] + ', ' + size(m.size);
};

/* A new tab must open within the press itself, so it opens empty and gets its address when the file has arrived */
const openFile = async (m) => {
  const tab = open('', '_blank');
  try {
    const url = await fileUrl(m.file_id);
    if (tab) tab.location = url;
    else location.href = url;
  } catch (err) {
    tab?.close();
    toast(errorText(err), { bad: true });
  }
};

const Material = ({ m, children }) => {
  const [playing, play] = useState(false);
  const k = kind(m);
  const inner = html`
    <span class="file-ic"><${Icon} name=${k} /></span>
    <span class="file-text"><b>${m.title}</b><small>${about(m)}</small></span>
  `;
  return html`
    <li class="card glass file" data-material=${m.id}>
      ${
        k === 'link'
          ? html`<${Out} class="file-open" href=${m.url}>${inner}<//>`
          : html`<button type="button" class="file-open" aria-expanded=${k === 'audio' ? String(playing) : undefined} onClick=${() => (k === 'audio' ? play(!playing) : openFile(m))}>
            ${inner}
          </button>`
      }
      ${children} ${playing && html`<${Player} fileId=${m.file_id} label=${m.title} />`}
    </li>
  `;
};

export const MaterialList = ({ list }) => html`<ul class="files">${list.map((m) => html`<${Material} key=${m.id} m=${m} />`)}</ul>`;

/* ───── the teacher's page ───── */
const Audience = ({ form, students }) => html`
  <${Check} checked=${form.v.everyone} onChange=${(on) => form.set('everyone', on)}>
    ${t('Видят все мои ученицы, и новые тоже', 'Барлық шәкірттерім көреді, жаңалары да')}
  <//>
  ${
    !form.v.everyone &&
    html`<${People}
    label=${t('Кому открыть', 'Кімге ашу керек')}
    people=${students}
    value=${form.v.student_ids}
    onChange=${(v) => form.set('student_ids', v)}
    error=${form.error?.field === 'student_ids' && form.error.text}
  />`
  }
`;

const Edit = ({ m, students, onClose }) => {
  const file = useRef();
  const [type, setType] = useState('file');
  const form = useForm(
    {
      title: m?.title ?? '',
      url: '',
      file: null,
      everyone: m ? m.student_ids === null : true,
      student_ids: (m?.student_ids ?? []).filter((id) => students.some((x) => x.id === id)),
    },
    async (v, fail) => {
      const body = { title: v.title, student_ids: v.everyone ? null : v.student_ids };
      if (!m) {
        if (type === 'link') body.url = v.url;
        else {
          if (!v.file) return form.setError({ field: 'file_id', text: t('Выберите файл.', 'Файлды таңдаңыз.') });
          try {
            body.file_id = (await upload(v.file, v.file.name)).id;
          } catch (err) {
            return form.setError({ field: 'file_id', text: errorText(err) });
          }
        }
      }
      const ok = await (m
        ? change('PATCH', `/materials/${m.id}`, body, { onError: fail, done: t('Сохранено.', 'Сақталды.') })
        : change('POST', '/materials', body, { onError: fail, done: t('Материал добавлен.', 'Материал қосылды.') }));
      if (ok) onClose();
    },
  );
  const named = useRef(''); // the title made from a file's name; another file makes another one
  const pick = (f) => {
    if (!f) return;
    form.set('file', f);
    form.setError(null);
    if (form.v.title.trim() && form.v.title !== named.current) return;
    named.current = f.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .slice(0, 200);
    form.set('title', named.current);
  };
  const fileError = form.error?.field === 'file_id' ? form.error.text : '';
  return html`
    <${Dialog} title=${m ? t('Изменить материал', 'Материалды өзгерту') : t('Новый материал', 'Жаңа материал')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        ${
          !m &&
          html`
          <${Seg}
            label=${t('Что добавить', 'Не қосу керек')}
            value=${type}
            onChange=${setType}
            options=${[
              ['file', t('Файл', 'Файл')],
              ['link', t('Ссылка', 'Сілтеме')],
            ]}
          />
          ${
            type === 'file'
              ? html`<div class=${'field' + (fileError ? ' bad' : '')}>
                <button
                  type="button"
                  class="drop"
                  onClick=${() => file.current.click()}
                  onDragOver=${(e) => e.preventDefault()}
                  onDrop=${(e) => (e.preventDefault(), pick(e.dataTransfer.files[0]))}
                >
                  <${Icon} name="upload" />
                  <span>${form.v.file ? form.v.file.name : t('Выбрать PDF, картинку или аудио', 'PDF, сурет немесе аудио таңдау')}</span>
                  <small>${form.v.file ? size(form.v.file.size) : t('до 25 МБ', '25 МБ-қа дейін')}</small>
                </button>
                <input ref=${file} type="file" hidden accept=".pdf,image/png,image/jpeg,image/webp,audio/*,.m4a,.mp3" onChange=${(e) => pick(e.target.files[0])} />
                ${fileError && html`<p class="error" role="alert">${fileError}</p>`}
              </div>`
              : html`<${Input} form=${form} name="url" label=${t('Адрес', 'Мекенжай')} type="url" inputmode="url" placeholder="https://" />`
          }
        `
        }
        <${Input} form=${form} name="title" label=${t('Название', 'Атауы')} type="text" maxlength="200" />
        <${Audience} form=${form} students=${students} />
        <div class="actions end"><${Submit} form=${form}>${m ? t('Сохранить', 'Сақтау') : t('Добавить', 'Қосу')}<//></div>
      </form>
    <//>
  `;
};

export const TeacherMaterials = () => {
  const s = useApp();
  const [dialog, show] = useState(null); // 'new', { edit: m }, { remove: m }
  const students = s.students.filter((x) => !x.archived);
  const close = () => show(null);
  const who = (m) => {
    if (m.student_ids === null) return t('все ученицы', 'барлық шәкірт');
    const list = students.filter((x) => m.student_ids.includes(x.id));
    return list.length === 1 ? list[0].name : `${list.length} ${plural(list.length, 'ученица', 'ученицы', 'учениц', 'шәкірт')}`;
  };
  return html`
    <${Head} title=${t('Файлы и ссылки', 'Файлдар мен сілтемелер')} lead=${t('Конспекты, схемы и аудио для учениц. Их можно прикрепить к заданию.', 'Шәкірттерге арналған конспектілер, сызбалар мен аудио. Оларды тапсырмаға тіркеуге болады.')}>
      <button type="button" class="btn" onClick=${() => show('new')}><${Icon} name="plus" /><span>${t('Добавить', 'Қосу')}</span></button>
    <//>
    ${
      s.materials.length
        ? html`<ul class="files">
          ${s.materials.map(
            (m) => html`
              <${Material} key=${m.id} m=${m}>
                <div class="file-foot">
                  <span class="hint">${t('Видят: ', 'Көреді: ')}${who(m)}</span>
                  <button type="button" class="round small" aria-label=${t(`Изменить: ${m.title}`, `Өзгерту: ${m.title}`)} onClick=${() => show({ edit: m })}><${Icon} name="edit" /></button>
                  <button type="button" class="round small" aria-label=${t(`Удалить: ${m.title}`, `Жою: ${m.title}`)} onClick=${() => show({ remove: m })}><${Icon} name="trash" /></button>
                </div>
              <//>
            `,
          )}
        </ul>`
        : html`<${Empty} icon="folder">${t('Пока пусто. Добавьте конспект, схему или запись для повторения.', 'Әзірге бос. Конспект, сызба немесе қайталауға жазба қосыңыз.')}<//>`
    }
    ${(dialog === 'new' || dialog?.edit) && html`<${Edit} m=${dialog.edit} students=${students} onClose=${close} />`}
    ${
      dialog?.remove &&
      html`<${Confirm}
      title=${t('Удалить материал?', 'Материалды жою керек пе?')}
      text=${t(`«${dialog.remove.title}» исчезнет у всех учениц и из заданий.`, `«${dialog.remove.title}» барлық шәкірттен және тапсырмалардан жойылады.`)}
      yes=${t('Удалить', 'Жою')}
      run=${() => change('DELETE', `/materials/${dialog.remove.id}`, undefined, { done: t('Материал удалён.', 'Материал жойылды.') })}
      onClose=${close}
    />`
    }
  `;
};
