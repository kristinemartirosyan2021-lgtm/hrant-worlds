// Աշխատանքների հանրային էջը՝ արագ պատվերով։ Բազայից միայն կարդում է works աղյուսակը։
import { TYPES, TYPE_NAMES } from './calc.js';
import { el } from './dom.js';
import { initLang, pageParams } from './lang.js';
import { openQuick, OCCASIONS } from './quick.js';
import { initGame } from './game.js';
import songArt from './art/song.svg';
import videoArt from './art/video.svg';
import photoArt from './art/photo.svg';
import cartoonArt from './art/cartoon.svg';
import otherArt from './art/other.svg';

const TEXTS = {
  hy: {
    page: 'AIQEZ — երգեր, վիդեոներ, մուլտֆիլմեր', title: 'Նվիրիր այն, ինչ ոչ ոք չունի',
    intro: 'Ձեր պատմությունից՝ երգ, վիդեո կամ մուլտֆիլմ։ Ընտրեք և պատվիրեք մեկ րոպեում։',
    start: 'Պատվիրել հիմա', toGame: '🎮 Խաղալ', pick: 'Ի՞նչ ստեղծենք', forWhat: 'Ի՞նչ առիթով', works: 'Իմ աշխատանքները',
    order: 'Պատվիրել', like: 'Ուզում եմ այսպիսին', open: 'Դիտել', all: 'Բոլորը', share: 'Ուղարկել ընկերոջը', copied: 'Հղումը պատճենված է',
    error: 'Չհաջողվեց բեռնել։ Թարմացրեք էջը։',
    services: ['Ձեր խոսքերով ու անուններով', 'Կարճ վիդեո ձեր գաղափարով', 'Ձեր նկարը կկենդանանա', 'Ձեր հերոսներով', 'Ուրիշ գաղափա՞ր ունեք'],
    ideaTitle: 'Գաղափար չունե՞ք', ideaText: 'Սեղմեք կոճակը, և ես ձեզ համար կմտածեմ։', ideaNext: '🎲 Նոր գաղափար', ideaOrder: 'Պատվիրել սա',
    gameTitle: 'Բռնիր նոտաները', gameText: 'Շարժեք ականջակալը մատով։ 🎵 1 միավոր, ⭐ 3 միավոր, 💣 հանում է 2-ը։',
    score: 'Միավոր', play: '▶ Սկսել խաղը', again: '↻ Նորից խաղալ', gameOrder: 'Պատվիրել իմ երգը', soundOn: 'Ձայնը միացնել', soundOff: 'Ձայնն անջատել',
    result: (n) => `Դուք հավաքեցիք ${n} միավոր`, record: 'Նոր ռեկորդ 🏆',
    howTitle: 'Ինչպես է աշխատում',
    steps: [['Ընտրում եք', 'Երգ, վիդեո կամ մուլտֆիլմ և առիթը։'], ['Գրում ենք իրար', 'Պայմանավորվում ենք մանրամասների ու գնի շուրջ։'], ['Ստանում եք', 'Պատրաստի աշխատանքն ուղարկում եմ ձեզ։']],
    faqTitle: 'Հաճախ տրվող հարցեր',
    faq: [['Ի՞նչ է պետք ինձնից', 'Միայն գաղափարը՝ ում համար է, ինչ առիթով, ինչ անուններ կամ պատմություն ավելացնել։'], ['Ինչքա՞ն արժե', 'Կախված է աշխատանքից։ Ուղարկեք պատվերը, և գինը կգրեմ նախքան սկսելը։'], ['Ե՞րբ պատրաստ կլինի', 'Օրը պայմանավորվում ենք միասին։ Եթե շտապ է, գրեք միանգամից։']],
  },
  ru: {
    page: 'AIQEZ — песни, видео, мультфильмы', title: 'Подарите то, чего нет ни у кого',
    intro: 'Из вашей истории — песня, видео или мультфильм. Выберите и закажите за минуту.',
    start: 'Заказать сейчас', toGame: '🎮 Играть', pick: 'Что создадим?', forWhat: 'По какому поводу?', works: 'Мои работы',
    order: 'Заказать', like: 'Хочу такое же', open: 'Смотреть', all: 'Все', share: 'Отправить другу', copied: 'Ссылка скопирована',
    error: 'Не удалось загрузить. Обновите страницу.',
    services: ['С вашими словами и именами', 'Короткое видео по вашей идее', 'Ваше фото оживёт', 'С вашими героями', 'Есть другая идея?'],
    ideaTitle: 'Нет идеи?', ideaText: 'Нажмите кнопку, и я придумаю за вас.', ideaNext: '🎲 Новая идея', ideaOrder: 'Заказать это',
    gameTitle: 'Поймай ноты', gameText: 'Двигайте наушники пальцем. 🎵 1 очко, ⭐ 3 очка, 💣 отнимает 2.',
    score: 'Очки', play: '▶ Начать игру', again: '↻ Играть ещё', gameOrder: 'Заказать мою песню', soundOn: 'Включить звук', soundOff: 'Выключить звук',
    result: (n) => `Ваш результат: ${n}`, record: 'Новый рекорд 🏆',
    howTitle: 'Как это работает',
    steps: [['Выбираете', 'Песню, видео или мультфильм и повод.'], ['Переписываемся', 'Договариваемся о деталях и цене.'], ['Получаете', 'Отправляю вам готовую работу.']],
    faqTitle: 'Частые вопросы',
    faq: [['Что нужно от меня?', 'Только идея: для кого, по какому поводу, какие имена или историю добавить.'], ['Сколько стоит?', 'Зависит от работы. Отправьте заказ, и я назову цену до начала.'], ['Когда будет готово?', 'Договоримся о дате вместе. Если срочно, напишите сразу.']],
  },
  en: {
    page: 'AIQEZ — songs, videos, cartoons', title: 'Give a gift no one else has',
    intro: 'Your story as a song, a video or a cartoon. Pick one and order in a minute.',
    start: 'Order now', toGame: '🎮 Play', pick: 'What shall we create?', forWhat: 'What is the occasion?', works: 'My works',
    order: 'Order', like: 'I want one like this', open: 'Watch', all: 'All', share: 'Send to a friend', copied: 'Link copied',
    error: 'Could not load. Please refresh the page.',
    services: ['With your words and names', 'A short video from your idea', 'Your photo comes alive', 'Starring your characters', 'Something else in mind?'],
    ideaTitle: 'No idea yet?', ideaText: 'Tap the button and I will think of one for you.', ideaNext: '🎲 New idea', ideaOrder: 'Order this',
    gameTitle: 'Catch the notes', gameText: 'Move the headphones with your finger. 🎵 1 point, ⭐ 3 points, 💣 takes away 2.',
    score: 'Score', play: '▶ Start the game', again: '↻ Play again', gameOrder: 'Order my song', soundOn: 'Turn sound on', soundOff: 'Turn sound off',
    result: (n) => `Your score: ${n}`, record: 'New record 🏆',
    howTitle: 'How it works',
    steps: [['You choose', 'A song, video or cartoon, and the occasion.'], ['We chat', 'We agree on the details and the price.'], ['You receive it', 'I send you the finished work.']],
    faqTitle: 'Common questions',
    faq: [['What do you need from me?', 'Just the idea: who it is for, the occasion, and any names or story to include.'], ['How much is it?', 'It depends on the work. Send an order and I will tell you the price before I start.'], ['When will it be ready?', 'We agree on a date together. If it is urgent, say so right away.']],
  },
};

const ART = [songArt, videoArt, photoArt, cartoonArt, otherArt]; // TYPES-ի հերթականությամբ
const OCCASION_ICONS = ['🎂', '❤️', '💍', '🧒', '💼', '✨']; // quick.js-ի OCCASIONS-ի հերթականությամբ

// Գաղափարներ՝ [TYPES-ի համարը, առիթի համարը կամ null, տեքստը 3 լեզվով]
const IDEAS = [
  [0, 0, { hy: 'Ծննդյան երգ՝ ընկերոջ անունով ու ձեր ներսի կատակներով', ru: 'Песня на день рождения с именем друга и вашими шутками', en: 'A birthday song with your friend’s name and your inside jokes' }],
  [0, 1, { hy: 'Սիրային երգ՝ ձեր առաջին հանդիպման մասին', ru: 'Песня о любви про вашу первую встречу', en: 'A love song about the day you met' }],
  [2, null, { hy: 'Տատիկի ու պապիկի հին լուսանկարը՝ կենդանացած', ru: 'Ожившая старая фотография бабушки и дедушки', en: 'An old photo of your grandparents, brought to life' }],
  [3, 3, { hy: 'Մուլտֆիլմ, որտեղ ձեր երեխան սուպերհերոս է', ru: 'Мультфильм, где ваш ребёнок — супергерой', en: 'A cartoon where your child is the superhero' }],
  [1, 4, { hy: 'Կարճ գովազդ ձեր խանութի կամ սրճարանի համար', ru: 'Короткая реклама для вашего магазина или кафе', en: 'A short ad for your shop or café' }],
  [0, 2, { hy: 'Առաջին պարի երգ՝ հարսի ու փեսայի անուններով', ru: 'Песня для первого танца с именами молодожёнов', en: 'A first-dance song with the couple’s names' }],
  [0, 3, { hy: 'Օրորոցային՝ ձեր փոքրիկի անունով', ru: 'Колыбельная с именем вашего малыша', en: 'A lullaby with your baby’s name' }],
  [1, 0, { hy: 'Վիդեո շնորհավորանք մայրիկի համար', ru: 'Видеопоздравление для мамы', en: 'A video greeting for your mum' }],
  [3, null, { hy: 'Մուլտֆիլմ ձեր շան կամ կատվի արկածների մասին', ru: 'Мультфильм о приключениях вашей собаки или кошки', en: 'A cartoon about your dog’s or cat’s adventures' }],
];

const $ = (id) => document.getElementById(id);
const base = import.meta.env.VITE_SUPABASE_URL?.trim();
const fileUrl = (path) => `${base}/storage/v1/object/public/works/${path}`;

let lang = 'hy';
let works = null; // null՝ բեռնվում է
let failed = false;
let type = null;
let idea = IDEAS[Math.floor(Math.random() * IDEAS.length)];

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
        onclick: () => openQuick(lang, { type: index < 0 ? null : index, like: w.title }),
      }),
      el('button', { type: 'button', className: 'plain', textContent: t.share, onclick: () => share(w) })));
  if (video && w.cover) node.querySelector('video').poster = fileUrl(w.cover);
  return node;
}

function render() {
  const t = TEXTS[lang];
  const names = TYPE_NAMES[lang];
  $('services').replaceChildren(...names.map((name, i) =>
    el('button', { type: 'button', className: 'art-card', onclick: () => openQuick(lang, { type: i }) },
      el('img', { src: ART[i], alt: '', width: 400, height: 300 }),
      el('strong', { textContent: name }), el('span', { textContent: t.services[i] }))));
  $('occasions').replaceChildren(...OCCASIONS[lang].map((name, i) =>
    el('button', { type: 'button', className: `occasion o${i}`, onclick: () => openQuick(lang, { occasion: i }) },
      el('span', { textContent: OCCASION_ICONS[i], 'aria-hidden': 'true' }), name)));
  $('steps').replaceChildren(...t.steps.map(([head, text]) =>
    el('li', {}, el('strong', { textContent: head }), el('p', { textContent: text }))));
  $('faq').replaceChildren(...t.faq.map(([q, a]) =>
    el('details', {}, el('summary', { textContent: q }), el('p', { textContent: a }))));
  $('idea').textContent = idea[2][lang];
  game.setTexts(t);

  // Քանի դեռ աշխատանք չկա, դատարկ բաժին չենք ցույց տալիս
  $('works-section').hidden = !failed && !works?.length;
  $('empty').hidden = !failed;
  $('empty').textContent = t.error;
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

const game = initGame();
initLang(TEXTS, (next) => { lang = next; render(); });

for (const id of ['order', 'hero-order']) $(id).addEventListener('click', () => openQuick(lang));
$('game-order').addEventListener('click', () => openQuick(lang, { type: 0 }));
$('idea-next').addEventListener('click', () => {
  const others = IDEAS.filter((x) => x !== idea);
  idea = others[Math.floor(Math.random() * others.length)];
  $('idea').textContent = idea[2][lang];
});
$('idea-order').addEventListener('click', () => openQuick(lang, { type: idea[0], occasion: idea[1], like: idea[2][lang] }));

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
