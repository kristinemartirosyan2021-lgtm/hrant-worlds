// Արագ պատվեր. տեսակ, առիթ, անուն, կապ և ուղարկել՝ նույն էջում
import { TYPES, TYPE_NAMES } from './calc.js';
import { el } from './dom.js';
import { sendRequest } from './request.js';

const TEXTS = {
  hy: {
    heading: 'Արագ պատվեր', what: 'Ի՞նչ եք ուզում', why: 'Ի՞նչ առիթով', name: 'Ձեր անունը', contact: 'Instagram կամ հեռախոս',
    send: 'Ուղարկել պատվերը', sending: 'Ուղարկվում է…', more: 'Ուզում եմ ավելի մանրամասն գրել', like: 'Այսպիսին՝',
    note: 'Կգրեմ ձեզ և կհամաձայնեցնենք գինն ու մանրամասները։', close: 'Փակել',
    done: 'Շնորհակալություն 🎉 Պատվերն ուղարկված է։ Շուտով կգրեմ ձեզ։',
    errType: 'Ընտրեք՝ ինչ եք ուզում։', errName: 'Գրեք ձեր անունը։', errContact: 'Գրեք ձեր Instagram-ը կամ հեռախոսահամարը։',
    errLimit: 'Շատ հայտեր եք ուղարկել։ Մեկ րոպեից նորից փորձեք։', errSend: 'Չուղարկվեց։ Ստուգեք ինտերնետը և նորից փորձեք։',
    occasions: ['Ծննդյան օր', 'Սեր', 'Հարսանիք', 'Երեխայի համար', 'Բիզնես', 'Ուրիշ առիթ'],
  },
  ru: {
    heading: 'Быстрый заказ', what: 'Что хотите?', why: 'По какому поводу?', name: 'Ваше имя', contact: 'Instagram или телефон',
    send: 'Отправить заказ', sending: 'Отправка…', more: 'Хочу написать подробнее', like: 'Такое же:',
    note: 'Я напишу вам, и мы обсудим цену и детали.', close: 'Закрыть',
    done: 'Спасибо 🎉 Заказ отправлен. Скоро напишу вам.',
    errType: 'Выберите, что вы хотите.', errName: 'Напишите ваше имя.', errContact: 'Укажите ваш Instagram или номер телефона.',
    errLimit: 'Слишком много заявок. Попробуйте через минуту.', errSend: 'Не удалось отправить. Проверьте интернет и попробуйте ещё раз.',
    occasions: ['День рождения', 'Любовь', 'Свадьба', 'Для ребёнка', 'Бизнес', 'Другой повод'],
  },
  en: {
    heading: 'Quick order', what: 'What would you like?', why: 'What is the occasion?', name: 'Your name', contact: 'Instagram or phone',
    send: 'Send order', sending: 'Sending…', more: 'I want to write more details', like: 'Like this:',
    note: 'I will message you to agree on the price and details.', close: 'Close',
    done: 'Thank you 🎉 Your order has been sent. I will message you soon.',
    errType: 'Please choose what you would like.', errName: 'Please enter your name.', errContact: 'Please enter your Instagram or phone number.',
    errLimit: 'Too many requests. Please try again in a minute.', errSend: 'Could not send. Check your connection and try again.',
    occasions: ['Birthday', 'Love', 'Wedding', 'For a child', 'Business', 'Other'],
  },
};

export const OCCASIONS = Object.fromEntries(Object.entries(TEXTS).map(([k, t]) => [k, t.occasions]));

const $ = (id) => document.getElementById(id);
const dialog = $('quick-dialog');
const form = $('quick-form');
const errorBox = form.querySelector('.error');

let lang;
let choice; // { type, occasion, like }

const chips = (names, selected, pick) => names.map((text, i) =>
  el('button', { type: 'button', textContent: text, 'aria-pressed': selected === i, onclick: () => { pick(i); render(); } }));

function setError(key) {
  errorBox.textContent = key ? TEXTS[lang][key] : '';
  errorBox.hidden = !key;
  if (key) errorBox.scrollIntoView({ block: 'nearest' });
}

function render() {
  const t = TEXTS[lang];
  for (const node of dialog.querySelectorAll('[data-q]')) node.textContent = t[node.dataset.q];
  dialog.querySelector('.close').setAttribute('aria-label', t.close);
  $('quick-like').hidden = !choice.like;
  $('quick-like').textContent = `${t.like} ${choice.like}`;
  $('quick-types').replaceChildren(...chips(TYPE_NAMES[lang], choice.type, (i) => { choice.type = i; }));
  $('quick-occasions').replaceChildren(
    ...chips(t.occasions, choice.occasion, (i) => { choice.occasion = choice.occasion === i ? null : i; }));
  const params = new URLSearchParams({ lang });
  if (choice.type !== null) params.set('type', choice.type);
  if (choice.like) params.set('like', choice.like);
  $('quick-more').href = `/patver?${params}`;
}

/** type և occasion՝ համարը ցուցակում կամ null, like՝ աշխատանքի անունը կամ գաղափարը */
export function openQuick(pageLang, { type = null, occasion = null, like = '' } = {}) {
  lang = pageLang;
  choice = { type, occasion, like };
  form.hidden = false;
  $('quick-done').hidden = true;
  setError('');
  render();
  dialog.showModal();
  dialog.scrollTop = 0;
}

for (const b of dialog.querySelectorAll('.close')) b.addEventListener('click', () => dialog.close());

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setError('');
  const { name, contact, website } = form.elements;
  if (choice.type === null) return setError('errType');
  if (!name.value.trim()) { setError('errName'); return name.focus(); }
  if (!contact.value.trim()) { setError('errContact'); return contact.focus(); }

  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  button.textContent = TEXTS[lang].sending;
  // Մանրամասները տիրոջ համար միշտ հայերեն են
  const details = [
    choice.occasion === null ? '' : `Առիթը՝ ${TEXTS.hy.occasions[choice.occasion]}`,
    choice.like ? `Ուզում է այսպիսին՝ ${choice.like}` : '',
  ].filter(Boolean).join('\n');
  const error = await sendRequest({
    name: name.value, contact: contact.value, website: website.value, order_type: TYPES[choice.type], details, lang,
  });
  button.disabled = false;
  button.textContent = TEXTS[lang].send;
  if (error) return setError(error);
  form.hidden = true; // անունն ու կապը մնում են, որ երկրորդ պատվերն ավելի արագ լինի
  $('quick-done').hidden = false;
  dialog.scrollTop = 0;
});
