// Հաճախորդի ձևը։ Բազային չի դիմում, ուղարկում է միայն /api/request ֆունկցիային։
import { TYPES, todayISO } from './calc.js';

const TEXTS = {
  hy: {
    page: 'AIQEZ — պատվիրել', title: 'Պատվիրել', intro: 'Լրացրեք ձևը, և ես շուտով կկապվեմ ձեզ հետ։',
    name: 'Ձեր անունը', contact: 'Instagram կամ հեռախոս', type: 'Ի՞նչ եք ուզում պատվիրել',
    due: 'Ո՞ր օրվա համար (եթե գիտեք)', details: 'Պատմեք ձեր գաղափարի մասին՝ ում համար է, ինչ առիթով',
    price: 'Գինը կհամաձայնեցնենք նամակագրությամբ։', send: 'Ուղարկել', sending: 'Ուղարկվում է…',
    doneTitle: 'Շնորհակալություն 🎉', doneText: 'Ձեր հայտն ստացված է։ Շուտով կգրեմ ձեզ։', again: 'Նոր հայտ ուղարկել',
    errName: 'Գրեք ձեր անունը։', errContact: 'Գրեք ձեր Instagram-ը կամ հեռախոսահամարը։',
    errDate: 'Ընտրեք այսօրվանից ոչ շուտ օր։', errLimit: 'Շատ հայտեր եք ուղարկել։ Մեկ րոպեից նորից փորձեք։',
    errSend: 'Չուղարկվեց։ Ստուգեք ինտերնետը և նորից փորձեք։',
    types: ['AI երգ', 'Տեսանյութ', 'Նկարի անիմացիա', 'Մուլտֆիլմ', 'Այլ'],
  },
  ru: {
    page: 'AIQEZ — заказать', title: 'Оформить заказ', intro: 'Заполните форму, и я скоро свяжусь с вами.',
    name: 'Ваше имя', contact: 'Instagram или телефон', type: 'Что хотите заказать?',
    due: 'К какой дате (если знаете)', details: 'Расскажите о вашей идее: для кого, по какому поводу',
    price: 'Цену обсудим в переписке.', send: 'Отправить', sending: 'Отправка…',
    doneTitle: 'Спасибо 🎉', doneText: 'Ваша заявка получена. Скоро напишу вам.', again: 'Отправить ещё одну заявку',
    errName: 'Напишите ваше имя.', errContact: 'Укажите ваш Instagram или номер телефона.',
    errDate: 'Выберите дату не раньше сегодняшней.', errLimit: 'Слишком много заявок. Попробуйте через минуту.',
    errSend: 'Не удалось отправить. Проверьте интернет и попробуйте ещё раз.',
    types: ['AI-песня', 'Видео', 'Анимация фото', 'Мультфильм', 'Другое'],
  },
  en: {
    page: 'AIQEZ — order', title: 'Place an order', intro: 'Fill in the form and I will contact you soon.',
    name: 'Your name', contact: 'Instagram or phone', type: 'What would you like to order?',
    due: 'Needed by (if you know)', details: 'Tell me about your idea: who it is for and the occasion',
    price: 'We will agree on the price in messages.', send: 'Send', sending: 'Sending…',
    doneTitle: 'Thank you 🎉', doneText: 'Your request has been received. I will message you soon.', again: 'Send another request',
    errName: 'Please enter your name.', errContact: 'Please enter your Instagram or phone number.',
    errDate: 'Please choose today or a later date.', errLimit: 'Too many requests. Please try again in a minute.',
    errSend: 'Could not send. Check your connection and try again.',
    types: ['AI song', 'Video', 'Photo animation', 'Cartoon', 'Other'],
  },
};

const form = document.getElementById('request-form');
const done = document.getElementById('done');
const errorBox = form.querySelector('.error');
const field = (name) => form.elements.namedItem(name);
// Բազայում տեսակը միշտ հայերեն է, հաճախորդը տեսնում է իր լեզվով
field('order_type').append(...TYPES.map((t) => new Option(t, t)));
field('due_date').min = todayISO();

let lang;
let errorKey = '';

function setError(key) {
  errorKey = key;
  errorBox.textContent = key ? TEXTS[lang][key] : '';
  errorBox.hidden = !key;
}

function setLang(next) {
  lang = next;
  const t = TEXTS[lang];
  document.documentElement.lang = lang;
  document.title = t.page;
  for (const node of document.querySelectorAll('[data-t]')) node.textContent = t[node.dataset.t];
  [...field('order_type').options].forEach((o, i) => (o.textContent = t.types[i]));
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  setError(errorKey);
}

document.getElementById('langs').addEventListener('click', (e) => {
  if (e.target.dataset.lang) setLang(e.target.dataset.lang);
});

const browserLang = navigator.language.slice(0, 2);
setLang(TEXTS[browserLang] ? browserLang : 'hy');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  setError('');
  const data = Object.fromEntries(new FormData(form));
  const fail = (name, key) => { setError(key); field(name).focus(); };
  if (!data.name.trim()) return fail('name', 'errName');
  if (!data.contact.trim()) return fail('contact', 'errContact');
  if (!field('due_date').validity.valid) return fail('due_date', 'errDate');

  const button = form.querySelector('[type=submit]');
  button.disabled = true;
  button.textContent = TEXTS[lang].sending;
  try {
    const res = await fetch('/api/request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...data, lang }),
    });
    if (res.ok) {
      form.reset();
      form.hidden = true;
      done.hidden = false;
      scrollTo(0, 0);
    } else {
      setError(res.status === 429 ? 'errLimit' : 'errSend');
    }
  } catch {
    setError('errSend');
  } finally {
    button.disabled = false;
    button.textContent = TEXTS[lang].send;
  }
});

document.getElementById('again').addEventListener('click', () => {
  done.hidden = true;
  form.hidden = false;
});
