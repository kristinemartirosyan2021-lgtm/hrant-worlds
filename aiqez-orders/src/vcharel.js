// Վճարման էջը՝ /vcharel#<token>։ Token-ը #-ից հետո է, որ սերվերի գրանցումներում չմնա։
import qrcode from 'qrcode-generator';
import { TYPES, TYPE_NAMES, formatMoney } from './calc.js';
import { el } from './dom.js';
import { initLang } from './lang.js';

const TEXTS = {
  hy: {
    pay: 'Վճարել', qr: 'QR կոդով', scan: 'Ուրիշ հեռախոսից՝ նկարեք այս QR-ը բանկի հավելվածով։ Նույն հեռախոսից՝ պահեք էկրանի նկարը և ընտրեք այն բանկի հավելվածում։',
    copySum: 'Պատճենել գումարը', demo: 'ՓՈՐՁՆԱԿԱՆ ԷՋ։ Իրական գումար մի փոխանցեք։',
    page: 'AIQEZ — վճարում', amount: 'Վճարման գումարը', how: 'Ինչպես վճարել',
    steps: '1. Ընտրեք ձևը՝ QR կամ համար։ 2. Փոխանցեք գումարը ձեր հավելվածից։ 3. Վերադարձեք և սեղմեք «Վճարեցի»։',
    paid: 'Վճարեցի', note: 'Սեղմեք միայն փոխանցելուց հետո։ Գումարը կստուգեմ և կգրեմ ձեզ։', sending: 'Ուղարկվում է…',
    copy: 'Պատճենել համարը', copied: '✓ Պատճենված է', manual: 'Սեղմած պահեք համարը՝ պատճենելու համար',
    loading: 'Բեռնվում է…', missing: 'Այս հղումն այլևս չի գործում։ Գրեք ինձ, և նորը կուղարկեմ։',
    failed: 'Չհաջողվեց։ Ստուգեք ինտերնետը և նորից փորձեք։', done: 'Այս պատվերն ամբողջությամբ վճարված է։ Շնորհակալություն ❤️',
    claimed: 'Շնորհակալություն ❤️ Գումարը կստուգեմ և կգրեմ ձեզ։', none: 'Վճարման համարը կգրեմ ձեզ նամակով։',
    kinds: { idram: 'Idram', phone: 'Հեռախոսահամարով', card: 'Քարտին', telcell: 'Telcell' },
  },
  ru: {
    pay: 'Оплатить', qr: 'По QR-коду', scan: 'С другого телефона: отсканируйте QR в приложении банка. С этого телефона: сделайте скриншот и выберите его в приложении банка.',
    copySum: 'Скопировать сумму', demo: 'ДЕМО-СТРАНИЦА. Не переводите настоящие деньги.',
    page: 'AIQEZ — оплата', amount: 'Сумма к оплате', how: 'Как оплатить',
    steps: '1. Выберите способ: QR или номер. 2. Переведите сумму в своём приложении. 3. Вернитесь и нажмите «Я оплатил(а)».',
    paid: 'Я оплатил(а)', note: 'Нажмите только после перевода. Я проверю оплату и напишу вам.', sending: 'Отправка…',
    copy: 'Скопировать номер', copied: '✓ Скопировано', manual: 'Удерживайте номер, чтобы скопировать',
    loading: 'Загрузка…', missing: 'Эта ссылка больше не работает. Напишите мне, и я пришлю новую.',
    failed: 'Не удалось. Проверьте интернет и попробуйте ещё раз.', done: 'Этот заказ полностью оплачен. Спасибо ❤️',
    claimed: 'Спасибо ❤️ Я проверю оплату и напишу вам.', none: 'Номер для оплаты я пришлю вам в сообщении.',
    kinds: { idram: 'Idram', phone: 'По номеру телефона', card: 'На карту', telcell: 'Telcell' },
  },
  en: {
    pay: 'Pay', qr: 'By QR code', scan: 'From another phone: scan this QR in your bank app. On this phone: take a screenshot and pick it in your bank app.',
    copySum: 'Copy amount', demo: 'DEMO PAGE. Do not send real money.',
    page: 'AIQEZ — payment', amount: 'Amount to pay', how: 'How to pay',
    steps: '1. Choose QR or number. 2. Send the amount from your app. 3. Come back and tap “I have paid”.',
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
// /vcharel#demo՝ ցուցադրական էջ. բազային չի դիմում և ոչինչ չի ուղարկում
const demo = token === 'demo';
const demoInfo = () => ({
  type: TYPES[0],
  left: 15000,
  currency: 'AMD',
  methods: [
    { kind: 'qr', number: '', note: '', url: `${location.origin}/vcharel?lang=${lang}#demo` },
    { kind: 'card', number: '0000000000000000', note: '' },
  ],
});
let lang = 'hy';
let info = null;
let status = 'loading';

/** 4 թվանշանով խմբեր՝ միայն քարտի համարը, որ հեշտ կարդացվի */
const pretty = (m) => (m.kind === 'card' ? m.number.replace(/(.{4})(?=.)/g, '$1 ') : m.number);

/** Կոճակ, որ պատճենում է value-ն և ինքն է հայտնում արդյունքը */
function copyButton(label, value, className = 'secondary') {
  const button = el('button', {
    type: 'button', className, textContent: label,
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(value);
        button.textContent = TEXTS[lang].copied;
      } catch {
        button.textContent = TEXTS[lang].manual;
      }
    },
  });
  return button;
}

function qrCanvas(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const cell = 8;
  const size = (count + 8) * cell; // 4 քառակուսի դատարկ եզր՝ ըստ QR-ի ստանդարտի
  const canvas = el('canvas', { className: 'pay-qr', width: size, height: size, role: 'img', 'aria-label': 'QR' });
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size, size);
  c.fillStyle = '#000';
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) if (qr.isDark(y, x)) c.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell);
  }
  return canvas;
}

function methodCard(m) {
  const t = TEXTS[lang];
  const note = m.note ? el('p', { className: 'type', textContent: m.note }) : null;
  if (m.kind === 'qr') {
    return el('div', { className: 'message' },
      el('strong', { textContent: t.qr }), note,
      /^https:\/\//i.test(m.url)
        ? el('a', { className: 'primary', href: m.url, target: '_blank', rel: 'noopener noreferrer', textContent: t.pay })
        : null,
      qrCanvas(m.url),
      el('p', { className: 'hint', textContent: t.scan }));
  }
  return el('div', { className: 'message' },
    el('strong', { textContent: t.kinds[m.kind] }),
    el('p', { className: 'pay-number', textContent: pretty(m) }),
    note,
    copyButton(t.copy, m.number));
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
  $('demo').hidden = !demo;
  $('copy-sum').replaceChildren(copyButton(t.copySum, String(info.left)));
  $('methods').replaceChildren(
    ...(info.methods.length ? info.methods.map(methodCard) : [el('p', { className: 'hint', textContent: t.none })]));
}

initLang(TEXTS, (next) => { lang = next; render(); });

$('paid').addEventListener('click', async () => {
  const button = $('paid');
  button.disabled = true;
  button.textContent = TEXTS[lang].sending;
  $('pay-error').hidden = true;
  const ok = demo || await fetch('/api/paid', {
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
  if (demo) {
    info = demoInfo();
    return 'pay';
  }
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
