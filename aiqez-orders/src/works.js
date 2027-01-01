// Աշխատանքների հանրային էջը՝ արագ պատվերով։ Բազայից միայն կարդում է works աղյուսակը։
import { TYPES, TYPE_NAMES } from './calc.js';
import { el } from './dom.js';
import { initLang, pageParams } from './lang.js';
import { openQuick } from './quick.js';

const TEXTS = {
  hy: {
    page: 'AIQEZ — աշխատանքներ', title: 'Ձեր գաղափարը՝ երգ, վիդեո կամ մուլտֆիլմ', intro: 'Սեղմեք, թե ինչ եք ուզում, և պատվիրեք մեկ րոպեում։',
    pick: 'Պատվիրել հիմա', works: 'Իմ աշխատանքները', share: 'Ուղարկել ընկերոջը', copied: 'Հղումը պատճենված է',
    order: 'Պատվիրել', like: 'Ուզում եմ այսպիսին', open: 'Դիտել', all: 'Բոլորը',
    empty: 'Շուտով այստեղ կլինեն աշխատանքներս։', error: 'Չհաջողվեց բեռնել։ Թարմացրեք էջը։',
  },
  ru: {
    page: 'AIQEZ — работы', title: 'Ваша идея — песня, видео или мультфильм', intro: 'Нажмите, что хотите, и закажите за минуту.',
    pick: 'Заказать сейчас', works: 'Мои работы', share: 'Отправить другу', copied: 'Ссылка скопирована',
    order: 'Заказать', like: 'Хочу такое же', open: 'Смотреть', all: 'Все',
    empty: 'Скоро здесь появятся мои работы.', error: 'Не удалось загрузить. Обновите страницу.',
  },
  en: {
    page: 'AIQEZ — works', title: 'Your idea as a song, video or cartoon', intro: 'Tap what you want and order in a minute.',
    pick: 'Order now', works: 'My works', share: 'Send to a friend', copied: 'Link copied',
    order: 'Order', like: 'I want one like this', open: 'Watch', all: 'All',
    empty: 'My works will appear here soon.', error: 'Could not load. Please refresh the page.',
  },
};

const ICONS = ['🎵', '🎬', '🖼️', '🧸', '✨']; // TYPES-ի հերթականությամբ

const $ = (id) => document.getElementById(id);
const base = import.meta.env.VITE_SUPABASE_URL?.trim();
const fileUrl = (path) => `${base}/storage/v1/object/public/works/${path}`;

let lang = 'hy';
let works = null; // null՝ բեռնվում է
let failed = false;
let type = null;

async function share(w) {
  const url = `${location.origin}/works?lang=${lang}&work=${w.id}`;
  try {
    if (navigator.share) return await navigator.share({ title: `AIQEZ — ${w.title}`, url });
    await navigator.clipboard.writeText(url);
    $('toast').textContent = TEXTS[lang].copied;
  } catch (err) {
    if (err.name === 'AbortError') return undefined; // մարդը փակեց ընտրության պատուհանը
    $('toast').textContent = url;
  }
  $('toast').classList.add('on');
  setTimeout(() => $('toast').classList.remove('on'), 3500);
  return undefined;
}

function card(w) {
  const t = TEXTS[lang];
  const index = TYPES.indexOf(w.order_type);
  const video = w.media_kind === 'video';
  const node = el('article', { className: 'work', id: `work-${w.id}` },
    w.cover && !video ? el('img', { src: fileUrl(w.cover), alt: w.title, loading: 'lazy' }) : null,
    video ? el('video', { src: fileUrl(w.media), controls: true, playsInline: true, preload: w.cover ? 'none' : 'metadata' }) : null,
    el('div', { className: 'work-body' },
      el('h3', { textContent: w.title }),
      el('p', { className: 'type', textContent: TYPE_NAMES[lang][index] ?? w.order_type }),
      w.media_kind === 'audio' ? el('audio', { src: fileUrl(w.media), controls: true, preload: 'none' }) : null,
      w.link ? el('a', { className: 'secondary', href: w.link, target: '_blank', rel: 'noopener noreferrer', textContent: `▶ ${t.open}` }) : null,
      el('button', {
        type: 'button', className: 'secondary', textContent: t.like,
        onclick: () => openQuick(lang, index < 0 ? null : index, w.title),
      }),
      el('button', { type: 'button', className: 'plain', textContent: t.share, onclick: () => share(w) })));
  if (video && w.cover) node.querySelector('video').poster = fileUrl(w.cover);
  return node;
}

function render() {
  const t = TEXTS[lang];
  $('services').replaceChildren(...TYPE_NAMES[lang].map((name, i) =>
    el('button', { type: 'button', onclick: () => openQuick(lang, i) },
      el('span', { className: 'icon', textContent: ICONS[i], 'aria-hidden': 'true' }), name)));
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

$('order').addEventListener('click', () => openQuick(lang));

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

// Ընկերոջ ուղարկած հղումով՝ միանգամից այդ աշխատանքի մոտ
document.getElementById(`work-${pageParams.get('work')}`)?.scrollIntoView();
