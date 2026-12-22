/*
 * The landing works without this script: every text is in the HTML and every button is a real link.
 * The script adds what needs a browser: the liquid lens, the top bar state, closing the menu after a jump,
 * the pointer highlight on glass, review arrows, and composing the WhatsApp request from the form.
 */
const html = document.documentElement;
html.classList.replace('no-js', 'js');

/* Chromium on a computer can bend the backdrop with an SVG filter; elsewhere the glass stays frosted only */
if (matchMedia('(hover: hover) and (min-width: 48rem)').matches && navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium'))
  html.classList.add('lens-on');

/* Top bar: a firmer pane once the page has moved */
const bar = document.getElementById('bar');
const onScroll = () => bar?.classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* Menu: a jump to a section closes it */
const menu = document.getElementById('menu');
if (menu) {
  const native = typeof menu.showPopover === 'function';
  const close = () => (native ? menu.matches(':popover-open') && menu.hidePopover() : menu.classList.remove('open'));
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a[href*="#"]')) close();
  });
  /* Browsers without popovers: the same buttons open and close it, a press outside or Escape closes it */
  if (!native) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[popovertarget="menu"]');
      if (btn) menu.classList.toggle('open', btn.getAttribute('popovertargetaction') !== 'hide' && !menu.classList.contains('open'));
      else if (!e.target.closest('#menu')) close();
    });
    document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  }
}

/* Highlight that follows the pointer across a pane */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener(
    'pointermove',
    (e) => {
      const pane = e.target.closest?.('.shine');
      if (!pane) return;
      const r = pane.getBoundingClientRect();
      pane.style.setProperty('--mx', `${e.clientX - r.left}px`);
      pane.style.setProperty('--my', `${e.clientY - r.top}px`);
    },
    { passive: true },
  );
}

/* The section the reader is in is marked in the top bar */
const links = [...document.querySelectorAll('.nav a[href^="#"]')];
const targets = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if (targets.length && 'IntersectionObserver' in window) {
  const seen = new Map();
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => seen.set(en.target, en.isIntersecting));
      const current = targets.find((t) => seen.get(t));
      links.forEach((a) =>
        current && a.getAttribute('href') === '#' + current.id
          ? a.setAttribute('aria-current', 'location')
          : a.removeAttribute('aria-current'),
      );
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  targets.forEach((t) => io.observe(t));
}

/* Review arrows */
const strip = document.getElementById('reviews-list');
const arrows = document.querySelector('.scroller-nav');
if (strip && arrows) {
  arrows.hidden = false;
  const [prev, next] = arrows.querySelectorAll('button');
  const step = () => strip.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(strip).columnGap || 0);
  const sync = () => {
    prev.disabled = strip.scrollLeft < 8;
    next.disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8;
  };
  arrows.addEventListener('click', (e) => {
    const b = e.target.closest('[data-scroll]');
    if (b) strip.scrollBy({ left: step() * Number(b.dataset.scroll), behavior: 'smooth' });
  });
  strip.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync, { passive: true });
  sync();
}

/* ───── Enrolment: the form writes the WhatsApp message ───── */
const form = document.getElementById('enroll');
const dataEl = document.getElementById('enroll-data');
if (form && dataEl) {
  const D = JSON.parse(dataEl.textContent);
  const $ = (s) => document.querySelector(s);
  const send = $('#send');
  const copyBtn = $('#copy');
  const copyText = $('#copy-text');
  const status = $('#copy-status');
  const slotsBox = form.querySelector('[data-slots]');
  const groupNote = form.querySelector('[data-group]');
  const otherLabel = form.querySelector('label[for="other"]');
  const otherDefault = otherLabel.textContent;
  /* by id: form.name would be the form's own name attribute, not the field */
  const fields = { name: $('#name'), contact: $('#contact'), other: $('#other') };
  const picked = []; // slot values in the order they were chosen

  const val = (name) => Number(form.querySelector(`input[name="${name}"]:checked`)?.value ?? 0);
  const slotLabel = (v) => {
    const [d, h] = v.split('|');
    return D.days[d] + ' ' + h;
  };
  const state = () => {
    const format = val('format');
    const other = fields.other.value.trim();
    const time = [...(format === 1 ? [] : picked.map(slotLabel)), other].filter(Boolean).join(', ');
    return {
      program: D.options.program[val('program')],
      format,
      formatLabel: D.options.format[format],
      language: D.options.language[val('language')],
      name: fields.name.value.trim(),
      contact: fields.contact.value.trim(),
      time,
    };
  };
  const message = (s) =>
    [
      D.greeting,
      s.name && D.labels.name + s.name,
      D.labels.program + s.program,
      D.labels.format + s.formatLabel,
      D.labels.language + s.language,
      s.contact && D.labels.contact + s.contact,
      s.time && D.labels.time + s.time,
    ]
      .filter(Boolean)
      .join('\n');

  const render = () => {
    const s = state();
    const group = s.format === 1;
    slotsBox.hidden = group;
    groupNote.hidden = !group;
    otherLabel.textContent = group ? otherLabel.dataset.labelGroup : otherDefault;
    $('[data-r="program"]').textContent = s.program;
    $('[data-r="format"]').textContent = s.formatLabel;
    $('[data-r="language"]').textContent = s.language;
    $('[data-r="time"]').textContent = s.time || D.timeEmpty;
    $('[data-r="price"]').textContent = D.prices[s.format];
    const text = message(s);
    send.href = `https://wa.me/${D.phone}?text=${encodeURIComponent(text)}`;
    copyText.value = text;
  };

  /* Two times a week at most, one per day; a chosen time means individual lessons */
  form.addEventListener('change', (e) => {
    const box = e.target;
    status.textContent = '';
    if (box.name === 'slot') {
      const at = picked.indexOf(box.value);
      if (at > -1) picked.splice(at, 1);
      if (box.checked) {
        const day = box.value.split('|')[0];
        const sameDay = picked.find((v) => v.split('|')[0] === day);
        const drop = sameDay ?? (picked.length >= 2 ? picked[0] : null);
        if (drop) {
          picked.splice(picked.indexOf(drop), 1);
          form.querySelector(`input[name="slot"][value="${drop}"]`).checked = false;
          status.textContent = (sameDay ? D.replacedDay : D.replaced).replace('{slot}', slotLabel(drop));
        }
        picked.push(box.value);
        form.querySelector('input[name="format"][value="0"]').checked = true;
      }
    }
    render();
  });
  form.addEventListener('input', render);
  form.addEventListener('submit', (e) => e.preventDefault());

  /* Buttons on programme and price cards pre-select the form before the jump */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-prefill]');
    if (!a) return;
    const [program, format] = a.dataset.prefill.split(',').map(Number);
    if (program >= 0) form.querySelector(`input[name="program"][value="${program}"]`).checked = true;
    if (format >= 0) form.querySelector(`input[name="format"][value="${format}"]`).checked = true;
    render();
  });

  /* Without WhatsApp: copy the text, or show it to copy by hand */
  copyBtn.hidden = false;
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyText.value);
      copyText.hidden = true;
      status.textContent = D.copied;
    } catch {
      copyText.hidden = false;
      copyText.select();
      status.textContent = D.copyFailed;
    }
  });

  render();
}
