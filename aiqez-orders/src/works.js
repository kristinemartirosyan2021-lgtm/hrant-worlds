// Աշխատանքների հանրային էջը։ Միայն կարդում է works աղյուսակը։
import { TYPES, TYPE_NAMES } from './calc.js';
import { el } from './dom.js';
import { initLang } from './lang.js';

const TEXTS = {
  hy: {
    page: 'AIQEZ — աշխատանքներ', title: 'Իմ աշխատանքները', intro: 'Երգեր, տեսանյութեր և մուլտֆիլմեր՝ ստեղծված պատվերով։',
    order: 'Պատվիրել', like: 'Ուզում եմ այսպիսին', open: 'Դիտել', all: 'Բոլորը',
    empty: 'Շուտով այստեղ կլինեն աշխատանքներս։', error: 'Չհաջողվեց բեռնել։ Թարմացրեք էջը։',
  },
  ru: {
    page: 'AIQEZ — работы', title: 'Мои работы', intro: 'Песни, видео и мультфильмы, созданные на заказ.',
    order: 'Заказать', like: 'Хочу такое же', open: 'Смотреть', all: 'Все',
    empty: 'Скоро здесь появятся мои работы.', error: 'Не удалось загрузить. Обновите страницу.',
  },
  en: {
    page: 'AIQEZ — works', title: 'My works', intro: 'Songs, videos and cartoons made to order.',
    order: 'Order', like: 'I want one like this', open: 'Watch', all: 'All',
    empty: 'My works will appear here soon.', error: 'Could not load. Please refresh the page.',
  },
};

const $ = (id) => document.getElementById(id);
const base = import.meta.env.VITE_SUPABASE_URL?.trim();
const fileUrl = (path) => `${base}/storage/v1/object/public/works/${path}`;

let lang = 'hy';
let works = null; // null՝ բեռնվում է
let failed = false;
let type = null;

function card(w) {
  const t = TEXTS[lang];
  const index = TYPES.indexOf(w.order_type);
  const video = w.media_kind === 'video';
  const params = new URLSearchParams({ lang, type: index, like: w.title });
  const node = el('article', { className: 'work' },
    w.cover && !video ? el('img', { src: fileUrl(w.cover), alt: w.title, loading: 'lazy' }) : null,
    video ? el('video', { src: fileUrl(w.media), controls: true, playsInline: true, preload: w.cover ? 'none' : 'metadata' }) : null,
    el('div', { className: 'work-body' },
      el('h3', { textContent: w.title }),
      el('p', { className: 'type', textContent: TYPE_NAMES[lang][index] ?? w.order_type }),
      w.media_kind === 'audio' ? el('audio', { src: fileUrl(w.media), controls: true, preload: 'none' }) : null,
      w.link ? el('a', { className: 'secondary', href: w.link, target: '_blank', rel: 'noopener noreferrer', textContent: `▶ ${t.open}` }) : null,
      el('a', { className: 'plain', href: `/patver?${params}`, textContent: t.like })));
  if (video && w.cover) node.querySelector('video').poster = fileUrl(w.cover);
  return node;
}

function render() {
  const t = TEXTS[lang];
  $('order').href = `/patver?lang=${lang}`;
  $('empty').hidden = !failed && (works === null || works.length > 0);
  $('empty').textContent = failed ? t.error : t.empty;
  if (!works) return;
  const used = TYPES.filter((x) => works.some((w) => w.order_type === x));
  const chip = (value, text) => el('button', {
    type: 'button', textContent: text, 'aria-pressed': type === value, onclick: () => { type = value; render(); },
  });
  $('types').replaceChildren(
    ...(used.length > 1 ? [chip(null, t.all), ...used.map((x) => chip(x, TYPE_NAMES[lang][TYPES.indexOf(x)]))] : []),
  );
  $('works').replaceChildren(...works.filter((w) => !type || w.order_type === type).map(card));
}

initLang(TEXTS, (next) => { lang = next; render(); });

// Մի երգը կամ վիդեոն միացնելիս մյուսները կանգնում են
document.addEventListener('play', (e) => {
  for (const m of document.querySelectorAll('audio, video')) if (m !== e.target) m.pause();
}, true);

try {
  const res = await fetch(
    `${base}/rest/v1/works?select=id,title,order_type,link,cover,media,media_kind&order=created_at.desc&limit=200`,
    { headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim() } },
  );
  if (!res.ok) throw new Error(res.status);
  works = await res.json();
} catch (err) {
  console.error(err);
  failed = true;
}
render();
