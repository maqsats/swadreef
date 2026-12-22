/*
 * Sound: a recorder for readings and voice answers, and a player that shows the moments a teacher has marked.
 * Recordings are made in MP4 where the browser can, because every phone plays it; otherwise in WebM.
 */
import { duration, html, Icon, t, useEffect, useLayoutEffect, useRef, useState } from './lib.js';
import { fileUrl } from './api.js';
import { errorText, marks } from './text.js';

const FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
const LONGEST = 15 * 60; // seconds

/* ───── recorder ───── */

/** Recordings made but not sent yet, by what they are for. They survive a look at another page. */
export const takes = new Map(); // key: { blob, seconds, url }
let recording = false;
addEventListener('beforeunload', (e) => {
  if (takes.size || recording) e.preventDefault();
});

/**
 * state: idle | asking | recording | ready. `meter` is a ref for an element whose --level follows the voice.
 * key: what the recording is for. One that was still running when she left the screen is kept under it as well.
 */
export const useRecorder = (key) => {
  const kept = takes.get(key) ?? null;
  const [state, setState] = useState(kept ? 'ready' : 'idle');
  const [seconds, setSeconds] = useState(kept?.seconds ?? 0);
  const [take, setTake] = useState(kept); // { blob, seconds, url }
  const [error, setError] = useState('');
  const meter = useRef();
  const now = useRef(null); // what has to be switched off when the recording ends
  const gone = useRef(false);

  useLayoutEffect(() => {
    if (take) takes.set(key, { ...takes.get(key), ...take });
  }, [take]);
  const release = () => {
    const r = now.current;
    now.current = null;
    if (!r) return;
    recording = false;
    clearInterval(r.timer);
    cancelAnimationFrame(r.frame);
    r.stream.getTracks().forEach((track) => track.stop());
    r.sound?.close().catch(() => {});
    r.awake?.release().catch(() => {});
  };
  useEffect(
    () => () => {
      gone.current = true;
      if (now.current?.recorder.state === 'recording') now.current.recorder.stop();
      release();
    },
    [],
  );

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder)
      return setError(t('Этот браузер не умеет записывать. Отправьте готовый файл.', 'Бұл браузер жаза алмайды. Дайын файлды жіберіңіз.'));
    setState('asking');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err) {
      setState('idle');
      return setError(
        err.name === 'NotFoundError'
          ? t('Микрофон не найден. Отправьте готовый файл.', 'Микрофон табылмады. Дайын файлды жіберіңіз.')
          : t(
              'Нет доступа к микрофону. Разрешите его для этого сайта в настройках браузера.',
              'Микрофонға рұқсат жоқ. Браузер баптауларында осы сайтқа рұқсат беріңіз.',
            ),
      );
    }
    if (gone.current) return stream.getTracks().forEach((track) => track.stop());
    const type = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const recorder = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 64000 });
    const parts = [];
    const began = performance.now();
    const length = () => (performance.now() - began) / 1000;
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    recorder.onstop = () => {
      const s = Math.round(length());
      release();
      const blob = new Blob(parts, { type: recorder.mimeType });
      if (gone.current) {
        if (blob.size && s >= 1) takes.set(key, { blob, seconds: s, url: URL.createObjectURL(blob) });
        return;
      }
      if (!blob.size || s < 1) {
        setState('idle');
        return setError(t('Запись слишком короткая.', 'Жазба тым қысқа.'));
      }
      setTake({ blob, seconds: s, url: URL.createObjectURL(blob) });
      setSeconds(s);
      setState('ready');
    };
    const r = { stream, recorder };
    now.current = r;
    r.timer = setInterval(() => {
      setSeconds(Math.floor(length()));
      if (length() >= LONGEST) stop();
    }, 250);
    /* the voice level, so she sees that the microphone hears her */
    try {
      r.sound = new AudioContext();
      const analyser = r.sound.createAnalyser();
      analyser.fftSize = 512;
      r.sound.createMediaStreamSource(stream).connect(analyser);
      const wave = new Uint8Array(analyser.fftSize);
      const draw = () => {
        analyser.getByteTimeDomainData(wave);
        const peak = wave.reduce((max, x) => Math.max(max, Math.abs(x - 128)), 0) / 128;
        meter.current?.style.setProperty('--level', Math.min(1, peak * 1.8).toFixed(2));
        r.frame = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      /* no meter, the recording itself works */
    }
    /* the screen must not go dark in the middle of a page */
    navigator.wakeLock?.request('screen').then(
      (lock) => (now.current === r ? (r.awake = lock) : lock.release()),
      () => {},
    );
    setSeconds(0);
    recorder.start(1000);
    recording = true;
    setState('recording');
  };
  const stop = () => now.current?.recorder.state === 'recording' && now.current.recorder.stop();
  const reset = () => {
    if (take) URL.revokeObjectURL(take.url);
    takes.delete(key);
    setTake(null);
    setSeconds(0);
    setError('');
    setState('idle');
  };
  /** A ready file instead of a recording. */
  const use = async (file) => {
    setError('');
    const url = URL.createObjectURL(file);
    try {
      setTake({ blob: file, seconds: Math.round(await measure(url)), url });
      setState('ready');
    } catch {
      URL.revokeObjectURL(url);
      setError(t('Этот файл не открывается как аудио.', 'Бұл файл аудио ретінде ашылмайды.'));
    }
  };
  return { state, seconds, take, error, meter, start, stop, reset, use };
};

/* Browsers write recordings without their length. Jumping far past the end makes them work it out. */
const lengthOf = (audio) =>
  new Promise((resolve, reject) => {
    const done = () => {
      audio.ontimeupdate = null;
      audio.currentTime = 0;
      resolve(audio.duration);
    };
    audio.onerror = () => reject(new Error('unreadable'));
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) return resolve(audio.duration);
      audio.ontimeupdate = () => Number.isFinite(audio.duration) && done();
      audio.currentTime = 1e7;
    };
  });
const measure = (url) => {
  const audio = new Audio();
  const length = lengthOf(audio);
  audio.src = url;
  return length;
};

export const RecordingNow = ({ rec, stopLabel }) => html`
  <div class="rec" role="group" aria-label=${t('Идёт запись', 'Жазылып жатыр')}>
    <span class="rec-dot" ref=${rec.meter} aria-hidden="true"></span>
    <b class="rec-time">${duration(rec.seconds)}</b>
    <span class="hint">${t('Идёт запись', 'Жазылып жатыр')}</span>
    <button type="button" class="btn danger" onClick=${rec.stop}><${Icon} name="stop" /><span>${stopLabel}</span></button>
  </div>
`;

/* ───── player ───── */
let playing = null; // only one thing sounds at a time
const SPEEDS = [1, 0.75, 0.5, 1.25];

/**
 * fileId or src: what to play; seconds: its length as known in advance.
 * moments: [{ at, mark, text }] shown on the track. control: a ref that gets { seek(at), time() }.
 */
export const Player = ({ fileId, src, seconds, moments = [], control, label }) => {
  const audio = useRef();
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(seconds || 0);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const ready = useRef();

  useEffect(() => {
    const el = new Audio();
    audio.current = el;
    let live = true;
    setError('');
    el.preload = 'auto';
    const load = (url) => {
      if (!live) return;
      const known = lengthOf(el);
      el.src = url;
      return known.then((s) => live && setLength(s));
    };
    /* fetched before the first press: phones only allow sound that starts within the press itself */
    ready.current = (src ? Promise.resolve(src) : fileUrl(fileId)).then(load).catch((err) => {
      if (live) setError(err.code ? errorText(err) : t('Запись не открывается.', 'Жазба ашылмайды.'));
    });
    const follow = () => live && el.currentTime < 1e6 && setAt(el.currentTime);
    el.addEventListener('timeupdate', follow);
    el.addEventListener('seeked', follow);
    el.addEventListener('play', () => {
      if (playing && playing !== el) playing.pause();
      playing = el;
      if (live) setOn(true);
    });
    el.addEventListener('pause', () => live && setOn(false));
    el.addEventListener('ended', () => live && setOn(false));
    return () => {
      live = false;
      el.pause();
      el.removeAttribute('src');
      el.load();
      if (playing === el) playing = null;
    };
  }, [fileId, src, attempt]);

  const play = () => {
    const el = audio.current;
    if (!el.paused) return el.pause();
    if (el.ended) el.currentTime = 0;
    /* pressed before the file has arrived: play as soon as it has */
    if (el.readyState < 2) ready.current?.then(() => audio.current === el && el.play().catch(() => {}));
    else el.play().catch(() => {});
  };
  const seek = (to, start = false) => {
    const el = audio.current;
    const go = () => {
      el.currentTime = to;
      setAt(to);
      if (start && el.paused) el.play().catch(() => {});
    };
    if (el.readyState >= 1 && Number.isFinite(el.duration)) go();
    else ready.current?.then(() => audio.current === el && go());
  };
  if (control)
    control.current = { seek: (to) => seek(to, true), time: () => audio.current?.currentTime ?? 0, pause: () => audio.current?.pause() };

  if (error)
    return html`<div class="player broken">
      <${Icon} name="audio" /><span>${error}</span>
      <button type="button" class="link" onClick=${() => setAttempt(attempt + 1)}>${t('Ещё раз', 'Қайтадан')}</button>
    </div>`;
  const max = Math.max(length, 0.1);
  return html`
    <div class=${'player' + (on ? ' on' : '')} role="group" aria-label=${label ?? t('Запись чтения', 'Оқу жазбасы')}>
      <button type="button" class="play" aria-label=${on ? t('Пауза', 'Кідірту') : t('Слушать', 'Тыңдау')} onClick=${play}>
        <${Icon} name=${on ? 'pause' : 'play'} />
      </button>
      <div class="track">
        <input
          type="range"
          min="0"
          max=${max}
          step="0.1"
          value=${Math.min(at, max)}
          style=${{ '--p': (Math.min(at, max) / max) * 100 + '%' }}
          aria-label=${t('Место в записи', 'Жазбадағы орын')}
          aria-valuetext=${duration(at)}
          onInput=${(e) => seek(Number(e.target.value))}
          onKeyDown=${(e) => {
            const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
            if (!step) return;
            e.preventDefault();
            seek(Math.max(0, Math.min(max, at + step)));
          }}
        />
        ${moments.map((m) => html`<i key=${m.at + m.text} class=${'dot' + (m.mark ? ' again' : '')} style=${{ '--x': (Math.min(m.at, max) / max) * 100 + '%' }}></i>`)}
      </div>
      <span class="clock">${duration(on || at ? at : length)}</span>
      <button
        type="button"
        class="speed"
        aria-label=${t(`Скорость ${speed}. Изменить`, `Жылдамдық ${speed}. Өзгерту`)}
        onClick=${() => {
          const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
          audio.current.playbackRate = next;
          audio.current.defaultPlaybackRate = next;
          setSpeed(next);
        }}
      >
        ${String(speed).replace('.', ',')}×
      </button>
    </div>
  `;
};

/** The marked moments as a list; a press plays the recording from just before that place. */
export const Moments = ({ moments, control, onRemove }) =>
  moments.length > 0 &&
  html`<ul class="moments">
    ${moments.map(
      (m, i) =>
        html`<li key=${m.at + '-' + i}>
          <button type="button" class="moment" onClick=${() => control.current?.seek(Math.max(0, m.at - 1))}>
            <span class="stamp"><${Icon} name="play" />${duration(m.at)}</span>
            <span>${m.mark && html`<b>${marks()[m.mark].name}</b>`}${m.mark && m.text ? ': ' : ''}${m.text}</span>
          </button>
          ${
            onRemove &&
            html`<button type="button" class="round small" aria-label=${t('Убрать отметку', 'Белгіні алып тастау')} onClick=${() => onRemove(i)}>
            <${Icon} name="close" />
          </button>`
          }
        </li>`,
    )}
  </ul>`;
