// Վճարման էջը՝ /vcharel#<token>։ Token-ը #-ից հետո է, որ սերվերի գրանցումներում չմնա։
import { TYPES, TYPE_NAMES, formatMoney } from './calc.js';
import { el } from './dom.js';
import { initLang } from './lang.js';

const TEXTS = {
  hy: {
    page: 'AIQEZ — վճարում', amount: 'Վճարման գումարը', how: 'Ինչպես վճարել',
    steps: '1. Պատճենեք համարը։ 2. Փոխանցեք գումարը ձեր հավելվածից։ 3. Վերադարձեք և սեղմեք «Վճարեցի»։',
    paid: 'Վճարեցի', note: 'Սեղմեք միայն փոխանցելուց հետո։ Գումարը կստուգեմ և կգրեմ ձեզ։', sending: 'Ուղարկվում է…',
    copy: 'Պատճենել համարը', copied: '✓ Պատճենված է', manual: 'Սեղմած պահեք համարը՝ պատճենելու համար',
    loading: 'Բեռնվում է…', missing: 'Այս հղումն այլևս չի գործում։ Գրեք ինձ, և նորը կուղարկեմ։',
    failed: 'Չհաջողվեց։ Ստուգեք ինտերնետը և նորից փորձեք։', done: 'Այս պատվերն ամբողջությամբ վճարված է։ Շնորհակալություն ❤️',
    claimed: 'Շնորհակալություն ❤️ Գումարը կստուգեմ և կգրեմ ձեզ։', none: 'Վճարման համարը կգրեմ ձեզ նամակով։',
    kinds: { idram: 'Idram', phone: 'Հեռախոսահամարով', card: 'Քարտին', telcell: 'Telcell' },
  },
  ru: {
    page: 'AIQEZ — оплата', amount: 'Сумма к оплате', how: 'Как оплатить',
    steps: '1. Скопируйте номер. 2. Переведите сумму в своём приложении. 3. Вернитесь и нажмите «Я оплатил(а)».',
    paid: 'Я оплатил(а)', note: 'Нажмите только после перевода. Я проверю оплату и напишу вам.', sending: 'Отправка…',
    copy: 'Скопировать номер', copied: '✓ Скопировано', manual: 'Удерживайте номер, чтобы скопировать',
    loading: 'Загрузка…', missing: 'Эта ссылка больше не работает. Напишите мне, и я пришлю новую.',
    failed: 'Не удалось. Проверьте интернет и попробуйте ещё раз.', done: 'Этот заказ полностью оплачен. Спасибо ❤️',
    claimed: 'Спасибо ❤️ Я проверю оплату и напишу вам.', none: 'Номер для оплаты я пришлю вам в сообщении.',
    kinds: { idram: 'Idram', phone: 'По номеру телефона', card: 'На карту', telcell: 'Telcell' },
  },
  en: {
    page: 'AIQEZ — payment', amount: 'Amount to pay', how: 'How to pay',
    steps: '1. Copy the number. 2. Send the amount from your app. 3. Come back and tap “I have paid”.',
    paid: 'I have paid', note: 'Tap only after you have sent the money. I will check and message you.', sending: 'Sending…',
    copy: 'Copy number', copied: '✓ Copied', manual: 'Press and hold the number to copy it',
    loading: 'Loading…', missing: 'This link no longer works. Message me and I will send a new one.',
    failed: 'Something went wrong. Check your connection and try again.', done: 'This order is fully paid. Thank you ❤️',
    claimed: 'Thank you ❤️ I will check the payment and message you.', none: 'I will send you the payment number in a message.',
    kinds: { idram: 'Idram', phone: 'By phone number', card: 'To card', telcell: 'Telcell' },
  },
};

const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
let lang = 'hy';
let info = null;
let status = 'loading';

/** 4 թվանշանով խմբեր՝ միայն քարտի համարը, որ հեշտ կարդացվի */
const pretty = (m) => (m.kind === 'card' ? m.number.replace(/(.{4})(?=.)/g, '$1 ') : m.number);

function methodCard(m) {
  const t = TEXTS[lang];
  const button = el('button', {
    type: 'button', className: 'secondary', textContent: t.copy,
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(m.number);
        button.textContent = t.copied;
      } catch {
        button.textContent = t.manual;
      }
    },
  });
  return el('div', { className: 'message' },
    el('strong', { textContent: t.kinds[m.kind] }),
    el('p', { className: 'pay-number', textContent: pretty(m) }),
    m.note ? el('p', { className: 'type', textContent: m.note }) : null,
    button);
}

function render() {
  const t = TEXTS[lang];
  $('pay').hidden = status !== 'pay';
  $('message').hidden = status === 'pay';
  $('pay-error').hidden = true;
  if (status !== 'pay') {
    $('message').textContent = t[status];
    return;
  }
  $('pay-type').textContent = TYPE_NAMES[lang][TYPES.indexOf(info.type)] ?? info.type;
  $('pay-amount').textContent = formatMoney(info.left, info.currency);
  $('methods').replaceChildren(
    ...(info.methods.length ? info.methods.map(methodCard) : [el('p', { className: 'hint', textContent: t.none })]));
}

initLang(TEXTS, (next) => { lang = next; render(); });

$('paid').addEventListener('click', async () => {
  const button = $('paid');
  button.disabled = true;
  button.textContent = TEXTS[lang].sending;
  $('pay-error').hidden = true;
  const ok = await fetch('/api/paid', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }),
  }).then((r) => r.ok, () => false);
  button.disabled = false;
  button.textContent = TEXTS[lang].paid;
  if (ok) {
    status = 'claimed';
    render();
    scrollTo(0, 0);
  } else {
    $('pay-error').textContent = TEXTS[lang].failed;
    $('pay-error').hidden = false;
  }
});

async function loadInfo() {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return 'missing';
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL.trim()}/rest/v1/rpc/pay_info`, {
    method: 'POST',
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: token }),
  });
  if (!res.ok) throw new Error(res.status);
  info = await res.json();
  if (!info) return 'missing';
  if (!info.left) return 'done';
  return info.claimed ? 'claimed' : 'pay';
}

try {
  status = await loadInfo();
} catch (err) {
  console.error(err);
  status = 'failed';
}
render();
