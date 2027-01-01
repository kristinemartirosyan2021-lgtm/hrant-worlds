// Մաքուր հաշվարկներ՝ առանց էկրանի և բազայի։ Ստուգվում են test/calc.test.js-ով։

export const CURRENCIES = { AMD: '֏', RUB: '₽', USD: '$' };

export const STATUSES = {
  new: 'Նոր',
  progress: 'Ընթացքի մեջ',
  ready: 'Պատրաստ',
  delivered: 'Հանձնված',
  cancelled: 'Չեղարկված',
};

export const TYPES = ['AI երգ', 'Տեսանյութ', 'Նկարի անիմացիա', 'Մուլտֆիլմ', 'Այլ'];

// Նույն հերթականությամբ, ինչ TYPES-ը
export const TYPE_NAMES = {
  hy: TYPES,
  ru: ['AI-песня', 'Видео', 'Анимация фото', 'Мультфильм', 'Другое'],
  en: ['AI song', 'Video', 'Photo animation', 'Cartoon', 'Other'],
};

// Գումարները պահում ենք ամբողջ կոպեկ/ցենտով, որ 0.1 + 0.2 չդառնա 0.30000000000000004
const cents = (n) => Math.round(Number(n) * 100);

/** Մնացած պարտքը։ Չեղարկվածը պարտք չունի, ավելի վճարվածը՝ նույնպես։ */
export function debt(o) {
  if (o.status === 'cancelled') return 0;
  return Math.max(0, cents(o.price) - cents(o.paid)) / 100;
}

/** Ըստ արժույթի՝ { AMD: { received, due }, ... }։ Արժույթները երբեք չեն գումարվում իրար։ */
export function totals(orders) {
  const out = {};
  for (const c of Object.keys(CURRENCIES)) out[c] = { received: 0, due: 0 };
  for (const o of orders) {
    out[o.currency].received += cents(o.paid);
    out[o.currency].due += cents(debt(o));
  }
  for (const t of Object.values(out)) {
    t.received /= 100;
    t.due /= 100;
  }
  return out;
}

const isOpen = (o) => o.status !== 'delivered' && o.status !== 'cancelled';

export const isOverdue = (o, today) => isOpen(o) && Boolean(o.due_date) && o.due_date < today;

export const FILTERS = {
  all: { label: 'Բոլորը', test: () => true },
  todo: { label: 'Անելու', test: (o) => o.status === 'new' || o.status === 'progress' },
  debt: { label: 'Պարտք մնացած', test: (o) => debt(o) > 0 },
  overdue: { label: 'Ուշացած', test: isOverdue },
  delivered: { label: 'Հանձնված', test: (o) => o.status === 'delivered' },
};

export const inMonth = (o, month) => !month || o.order_date.startsWith(month);

export function matches(o, query) {
  const q = query.trim().replace(/^@/, '').toLowerCase();
  return !q || o.client.toLowerCase().includes(q) || o.instagram.toLowerCase().includes(q);
}

/** Նախ բաց պատվերները՝ մոտ հանձնման օրով, հետո փակվածները՝ նորից հին։ */
export function sortOrders(orders) {
  return [...orders].sort((a, b) => {
    if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
    if (isOpen(a)) {
      const byDue = (a.due_date || '9999').localeCompare(b.due_date || '9999');
      if (byDue) return byDue;
    }
    return b.order_date.localeCompare(a.order_date);
  });
}

const pad = (n) => String(n).padStart(2, '0');

/** Այսօրվա օրը հեռախոսի ժամով (ոչ UTC)՝ YYYY-MM-DD։ */
export const todayISO = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

export const formatDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '');

export function formatMoney(n, currency) {
  const [int, frac] = (cents(n) / 100).toFixed(2).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${grouped}${frac === '00' ? '' : `,${frac}`}\u00a0${CURRENCIES[currency]}`;
}

/** «15 000», «15000,50», «15000.5» → թիվ։ Դատարկը՝ 0, սխալը՝ NaN։ */
export function parseMoney(text) {
  const s = text.replace(/\s/g, '').replace(',', '.');
  if (s === '') return 0;
  return /^\d{1,12}(\.\d{1,2})?$/.test(s) ? Number(s) : NaN;
}

/** «@name», «instagram.com/name?x=1» → «name» */
export const cleanInstagram = (text) =>
  text
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
    .trim();

/**
 * Excel-ի համար CSV։ BOM-ը՝ որ հայերենը ճիշտ բացվի։
 * decimalComma՝ հայկական/ռուսական կարգավորում (բաժանիչը «;»), այլապես «,»։
 */
export function toCSV(orders, decimalComma) {
  const sep = decimalComma ? ';' : ',';
  const text = (v) => {
    // Բանաձև հիշեցնող տեքստը Excel-ը չպետք է գործարկի
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const num = (n) => {
    const s = String(cents(n) / 100);
    return decimalComma ? s.replace('.', ',') : s;
  };
  const head = [
    'Հաճախորդ', 'Instagram', 'Պատվերի տեսակ', 'Գին', 'Արժույթ', 'Վճարել է',
    'Մնացել է', 'Վիճակ', 'Պատվերի օր', 'Հանձնելու օր', 'Նշումներ',
  ].map(text);
  const rows = orders.map((o) => [
    text(o.client), text(o.instagram), text(o.order_type), num(o.price), text(CURRENCIES[o.currency]),
    num(o.paid), num(debt(o)), text(STATUSES[o.status]), formatDate(o.order_date),
    formatDate(o.due_date), text(o.notes),
  ]);
  return '\ufeff' + [head, ...rows].map((r) => r.join(sep)).join('\r\n') + '\r\n';
}

/** Հաճախորդի հայտից՝ պատվերի ձևի սկզբնական արժեքները։ Գինը լրացնում է տերը։ */
export function orderFromRequest(r, today) {
  const isPhone = /^[+\d][\d\s()+-]{5,}$/.test(r.contact);
  return {
    client: r.name,
    instagram: isPhone ? '' : cleanInstagram(r.contact),
    order_type: r.order_type,
    price: '',
    currency: 'AMD',
    paid: '',
    status: 'new',
    order_date: today,
    due_date: r.due_date && r.due_date >= today ? r.due_date : '',
    notes: [isPhone ? `Հեռախոս՝ ${r.contact}` : '', r.details].filter(Boolean).join('\n'),
  };
}

/** Բաց պատվերի հաջորդ վիճակը, փակվածի համար՝ null */
export const nextStatus = (o) => ({ new: 'progress', progress: 'ready', ready: 'delivered' })[o.status] ?? null;

/** Նույն Instagram-ը (կամ, եթե չկա, նույն անունը) նույն հաճախորդն է */
export const clientKey = (o) => (o.instagram ? `@${o.instagram.toLowerCase()}` : o.client.trim().toLowerCase());

/** Հաճախորդները՝ շատ պատվիրողից քիչ։ Չեղարկված պատվերը քանակի մեջ չի հաշվվում։ */
export function clientList(orders) {
  const map = new Map();
  for (const o of orders) {
    const key = clientKey(o);
    if (!map.has(key)) map.set(key, { key, name: o.client, orders: [] });
    map.get(key).orders.push(o);
  }
  return [...map.values()]
    .map((c) => ({ ...c, count: c.orders.filter((o) => o.status !== 'cancelled').length, totals: totals(c.orders) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const HOLIDAYS = [
  ['01-06', '⛪', 'Սուրբ Ծնունդ'],
  ['02-14', '❤️', 'Սիրահարների օր'],
  ['03-08', '🌷', 'Մարտի 8'],
  ['04-07', '💐', 'Մայրության և գեղեցկության օր'],
  ['06-01', '🎈', 'Երեխաների օր'],
  ['09-01', '🎒', 'Սեպտեմբերի 1'],
  ['12-31', '🎄', 'Նոր տարի'],
];

/** Մոտակա count տոները և քանի օր է մնացել */
export function nextHolidays(today, count) {
  const year = Number(today.slice(0, 4));
  return [year, year + 1]
    .flatMap((y) => HOLIDAYS.map(([day, icon, name]) => ({ icon, name, days: daysBetween(today, `${y}-${day}`) })))
    .filter((h) => h.days >= 0)
    .slice(0, count);
}
