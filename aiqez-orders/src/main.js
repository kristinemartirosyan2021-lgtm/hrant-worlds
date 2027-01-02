import {
  supabase, isRecovery, fetchOrders, saveOrder, deleteOrder, fetchRequests, deleteRequest,
} from './db.js';
import { el } from './dom.js';
import { initGame } from './game.js';
import { initVault } from './vault.js';
import { randomIdea } from './ideas.js';
import songArt from './art/song.svg';
import videoArt from './art/video.svg';
import photoArt from './art/photo.svg';
import cartoonArt from './art/cartoon.svg';
import otherArt from './art/other.svg';
import { LANGS, messagesFor } from './messages.js';
import { pushSupported, pushEnabled, enablePush, disablePush } from './push.js';
import {
  CURRENCIES, STATUSES, TYPES, FILTERS, totals, debt, isOverdue, inMonth, matches, sortOrders,
  todayISO, daysBetween, formatDate, formatMoney, parseMoney, cleanInstagram, toCSV, orderFromRequest,
  nextStatus, clientKey, clientList, nextHolidays,
} from './calc.js';

const $ = (id) => document.getElementById(id);
const MONTHS = [
  'Հունվար', 'Փետրվար', 'Մարտ', 'Ապրիլ', 'Մայիս', 'Հունիս',
  'Հուլիս', 'Օգոստոս', 'Սեպտեմբեր', 'Հոկտեմբեր', 'Նոյեմբեր', 'Դեկտեմբեր',
];
const MONTHS_SHORT = ['Հնվ', 'Փտվ', 'Մրտ', 'Ապր', 'Մյս', 'Հնս', 'Հլս', 'Օգս', 'Սեպ', 'Հոկ', 'Նոյ', 'Դեկ'];

const ART = Object.fromEntries(TYPES.map((t, i) => [t, [songArt, videoArt, photoArt, cartoonArt, otherArt][i]]));

const initialState = () => ({
  orders: null, // null՝ դեռ չի բեռնվել
  requests: [],
  month: null, // 'YYYY-MM' կամ null
  client: null, // clientKey կամ null
  year: new Date().getFullYear(),
  currency: 'AMD',
  filter: 'all',
  query: '',
});
let state = initialState();

// ---------- Ընդհանուր ----------

function show(view) {
  for (const v of ['setup', 'login', 'password', 'app']) $(`view-${v}`).hidden = v !== view;
  for (const id of ['menu-open', 'add']) $(id).hidden = view !== 'app';
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  // popover-ը նորից բացում ենք, որ բաց պատուհանների վրայից երևա
  $('toast').hidePopover();
  $('toast').showPopover();
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').classList.remove('on'); $('toast').hidePopover(); }, 3500);
}

function setError(form, text) {
  const p = form.querySelector('.error');
  p.textContent = text;
  p.hidden = !text;
  if (text) p.scrollIntoView({ block: 'nearest' });
}

function confirmAsk(text, yes) {
  const d = $('confirm-dialog');
  $('confirm-text').textContent = text;
  $('confirm-yes').textContent = yes;
  d.returnValue = 'no';
  d.showModal();
  return new Promise((resolve) => {
    d.addEventListener('close', () => resolve(d.returnValue === 'yes'), { once: true });
  });
}

/** Քանի դեռ գործողությունն ընթանում է, ձևի կոճակներն անջատված են։ */
async function busy(form, fn) {
  const buttons = [...form.querySelectorAll('button')];
  buttons.forEach((b) => (b.disabled = true));
  try {
    await fn();
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

// ---------- Գլխավոր էջ ----------

const monthName = (m) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

function renderSummary(orders) {
  const sums = totals(orders);
  const used = Object.keys(CURRENCIES).filter((c) => orders.some((o) => o.currency === c));
  const shown = used.length ? used : ['AMD'];
  const active = orders.filter((o) => o.status !== 'cancelled').length;
  const cancelled = orders.length - active;
  const tile = (label, field) =>
    el('div', { className: `tile ${field}` }, el('h3', { textContent: label }),
      ...shown.map((c) => el('p', { className: 'sum', textContent: formatMoney(sums[c][field], c) })));

  const client = state.client && state.orders.find((o) => clientKey(o) === state.client)?.client;
  $('sum-title').textContent = [client, state.month && monthName(state.month)].filter(Boolean).join(' · ') || 'Ընդհանուր';
  $('clear-client').hidden = !client;
  $('clear-month').hidden = !state.month;
  $('summary').replaceChildren(
    tile('Ստացել եմ', 'received'),
    tile('Պիտի ստանամ', 'due'),
    el('p', { className: 'count' },
      'Պատվերներ՝ ', el('b', { textContent: active }),
      cancelled ? ` (և ${cancelled} չեղարկված)` : ''),
  );
}

function renderChart(orders) {
  $('year').textContent = state.year;
  $('currency').replaceChildren(
    ...Object.entries(CURRENCIES).map(([c, sign]) =>
      el('button', {
        type: 'button', textContent: sign, 'aria-pressed': state.currency === c,
        onclick: () => { state.currency = c; render(); },
      })),
  );

  const months = MONTHS.map((_, i) => {
    const key = `${state.year}-${String(i + 1).padStart(2, '0')}`;
    const inThis = orders.filter((o) => inMonth(o, key));
    return { key, count: inThis.length, ...totals(inThis)[state.currency] };
  });
  const max = Math.max(...months.map((m) => m.received + m.due), 0);

  $('chart').replaceChildren(
    ...months.map((m, i) => {
      const bar = el('span', { className: 'bar' });
      for (const part of ['due', 'received']) {
        if (!m[part]) continue;
        const seg = el('span', { className: part });
        seg.style.height = `${(m[part] / max) * 100}%`;
        bar.append(seg);
      }
      const money = (n) => formatMoney(n, state.currency);
      return el('button', {
        type: 'button', className: 'month', 'aria-pressed': state.month === m.key,
        'aria-label': `${monthName(m.key)}, պատվերներ՝ ${m.count}, ստացել եմ ${money(m.received)}, պիտի ստանամ ${money(m.due)}`,
        onclick: () => {
          state.month = state.month === m.key ? null : m.key;
          render();
          if (state.month) location.hash = 'orders';
        },
      },
      bar,
      el('span', { className: 'month-name', textContent: MONTHS_SHORT[i] }),
      el('span', { className: 'month-count', textContent: m.count || '·' }));
    }),
  );
}

function card(o, today) {
  const late = isOverdue(o, today);
  const left = debt(o);
  const money = (n) => formatMoney(n, o.currency);
  const next = nextStatus(o);
  const action = (text, onclick, cls = '') => el('button', { type: 'button', className: cls, textContent: text, onclick });
  const line = (label, value, cls = '') =>
    el('span', { className: `line ${cls}` }, el('span', { textContent: label }), el('b', { textContent: value }));

  return el('article', { className: `card${late ? ' late' : ''}` },
    el('button', { type: 'button', className: 'card-main', onclick: () => openForm(o) },
      el('span', { className: 'card-top' },
        el('img', { src: ART[o.order_type] ?? otherArt, alt: '', width: 76, height: 57 }),
        el('span', { className: 'card-title' },
          el('span', { className: 'card-head' },
            el('strong', { textContent: o.client }),
            el('span', { className: `badge ${o.status}`, textContent: STATUSES[o.status] })),
          el('span', { className: 'type', textContent: o.order_type }))),
      line('Գին', money(o.price)),
      line('Վճարել է', money(o.paid)),
      left ? line('Մնացել է', money(left)) : null,
      o.due_date ? line('Հանձնելու օր', formatDate(o.due_date), late ? 'red' : '') : null,
      late ? el('span', { className: 'late-note', textContent: `⚠ Ուշացել է ${daysBetween(o.due_date, today)} օր` }) : null),
    el('div', { className: 'card-actions' },
      next ? action(`→ ${STATUSES[next]}`, (e) => changeOrder(o, { status: next }, e.currentTarget)) : null,
      left ? action('Վճարեց ամբողջը', (e) => markPaid(o, e.currentTarget)) : null,
      action('✉ Նամակ', () => openMessages(o)),
      action('Փոխել', () => openForm(o)),
      action('Ջնջել', () => removeOrder(o), 'del')),
    o.instagram
      ? el('a', {
        className: 'ig', target: '_blank', rel: 'noopener noreferrer',
        href: `https://www.instagram.com/${encodeURIComponent(o.instagram)}/`, textContent: `Instagram՝ @${o.instagram}`,
      })
      : null);
}

function requestCard(r) {
  const lang = { hy: 'հայերեն', ru: 'ռուսերեն', en: 'անգլերեն' }[r.lang];
  const line = (label, value) =>
    el('p', { className: 'line' }, el('span', { textContent: label }), el('b', { textContent: value }));
  return el('article', { className: 'request' },
    el('strong', { textContent: r.name }),
    el('p', { className: 'type', textContent: `${r.order_type} · ${lang}` }),
    line('Կապ', r.contact),
    r.due_date ? line('Ուզում է մինչև', formatDate(r.due_date)) : null,
    r.details ? el('p', { className: 'details', textContent: r.details }) : null,
    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'danger', textContent: 'Ջնջել', onclick: () => removeRequest(r) }),
      el('button', { type: 'button', className: 'primary', textContent: 'Ընդունել', onclick: () => openForm(null, r) })));
}

async function removeRequest(r) {
  if (!(await confirmAsk(`Ջնջե՞լ «${r.name}» հայտը։ Այն հնարավոր չի լինի վերականգնել։`, 'Այո, ջնջել'))) return;
  try {
    await deleteRequest(r.id);
    state.requests = state.requests.filter((x) => x.id !== r.id);
    render();
    toast('Ջնջված է');
  } catch (err) {
    console.error(err);
    toast('Չջնջվեց։ Ստուգեք ինտերնետը և նորից փորձեք։');
  }
}

function renderRequests() {
  // Ընդունված հայտը պատվերի հետ նույն id-ն ունի, ուստի երկու անգամ չի երևա
  const pending = state.requests.filter((r) => !state.orders.some((o) => o.id === r.id));
  $('requests').hidden = !pending.length;
  $('requests-title').textContent = `Նոր հայտեր՝ ${pending.length}`;
  $('requests-list').replaceChildren(...pending.map(requestCard));
}

function renderList(monthOrders) {
  const today = todayISO();
  const found = monthOrders.filter((o) => matches(o, state.query));
  $('filters').replaceChildren(
    ...Object.entries(FILTERS).map(([key, f]) =>
      el('button', {
        type: 'button', 'aria-pressed': state.filter === key,
        textContent: `${f.label} ${found.filter((o) => f.test(o, today)).length}`,
        onclick: () => { state.filter = key; render(); },
      })),
  );
  const visible = sortOrders(found.filter((o) => FILTERS[state.filter].test(o, today)));
  $('list-title').textContent = state.month ? `Պատվերներ · ${monthName(state.month)}` : 'Պատվերներ';
  $('list').replaceChildren(
    ...(visible.length
      ? visible.map((o) => card(o, today))
      : [el('p', {
        className: 'empty',
        textContent: state.orders.length ? 'Այստեղ պատվեր չկա։' : 'Դեռ պատվեր չկա։ Սեղմեք «+ Նոր պատվեր»։',
      })]),
  );
}

function render() {
  if (!state.orders) return;
  const clientOrders = state.orders.filter((o) => !state.client || clientKey(o) === state.client);
  if (!clientOrders.length && state.client) { // վերջին պատվերը ջնջվեց
    state.client = null;
    return render();
  }
  const monthOrders = clientOrders.filter((o) => inMonth(o, state.month));
  renderRequests();
  renderCorner();
  renderNext();
  renderSummary(monthOrders);
  renderChart(clientOrders);
  renderList(monthOrders);
  $('csv').disabled = !state.orders.length;
}

async function load() {
  const current = state;
  try {
    const [orders, requests] = await Promise.all([
      fetchOrders(),
      // Հայտերի սխալը պատվերներին չպետք է խանգարի
      fetchRequests().catch((err) => { console.error(err); return current.requests; }),
    ]);
    if (state !== current) return; // այդ ընթացքում դուրս են եկել
    state.orders = orders;
    state.requests = requests;
    $('load-error').hidden = true;
    render();
  } catch (err) {
    console.error(err);
    if (state === current) $('load-error').hidden = false;
  }
}

// ---------- Արագ գործողություններ պատվերի վրա ----------

const reason = (err) => err.code || err.message || '';

async function changeOrder(o, changes, button) {
  button.disabled = true;
  try {
    const saved = await saveOrder({ ...o, ...changes });
    state.orders = state.orders.map((x) => (x.id === saved.id ? saved : x));
    render();
    toast(changes.status ? `Վիճակը՝ ${STATUSES[saved.status]}` : 'Պահպանված է');
  } catch (err) {
    console.error(err);
    button.disabled = false;
    toast(`Չպահպանվեց։ Ստուգեք ինտերնետը։ ${reason(err)}`);
  }
}

async function markPaid(o, button) {
  const text = `«${o.client}»-ը վճարե՞լ է մնացած ${formatMoney(debt(o), o.currency)}-ը։`;
  if (await confirmAsk(text, 'Այո, վճարել է')) changeOrder(o, { paid: o.price }, button);
}

/** Հարցնում և ջնջում է։ true՝ ջնջվեց */
async function removeOrder(o) {
  if (!(await confirmAsk(`Ջնջե՞լ «${o.client}» պատվերը։ Այն հնարավոր չի լինի վերականգնել։`, 'Այո, ջնջել'))) return false;
  try {
    // Եթե պատվերը հայտից է և հայտը մնացել է, այն էլ ջնջել, որ նորից չհայտնվի
    if (state.requests.some((r) => r.id === o.id)) await deleteRequest(o.id);
    await deleteOrder(o.id);
    state.requests = state.requests.filter((r) => r.id !== o.id);
    state.orders = state.orders.filter((x) => x.id !== o.id);
    render();
    toast('Ջնջված է');
    return true;
  } catch (err) {
    console.error(err);
    toast(`Չջնջվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
    return false;
  }
}

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    return toast(done);
  } catch {
    return toast(text);
  }
}

let messageLang = 'hy';
function openMessages(o) {
  const draw = () => {
    $('messages-langs').replaceChildren(...Object.entries(LANGS).map(([k, name]) =>
      el('button', {
        type: 'button', textContent: name, 'aria-pressed': messageLang === k,
        onclick: () => { messageLang = k; draw(); },
      })));
    $('messages-list').replaceChildren(...messagesFor(o, messageLang).map(({ label, text }) => {
      const button = el('button', {
        type: 'button', className: 'secondary', textContent: 'Պատճենել',
        onclick: async () => { await copy(text, 'Պատճենված է'); button.textContent = '✓ Պատճենված է'; },
      });
      return el('div', { className: 'message' }, el('strong', { textContent: label }), el('p', { textContent: text }), button);
    }));
    if (o.instagram) {
      $('messages-list').append(el('a', {
        className: 'ig', target: '_blank', rel: 'noopener noreferrer',
        href: `https://ig.me/m/${encodeURIComponent(o.instagram)}`, textContent: `Բացել նամակագրությունը @${o.instagram}-ի հետ`,
      }));
    }
  };
  draw();
  $('messages-dialog').showModal();
}

$('clients-open').addEventListener('click', () => {
  const clients = clientList(state.orders ?? []);
  $('clients-list').replaceChildren(...(clients.length ? clients.map((c) => {
    const sums = (fieldName) => Object.keys(CURRENCIES).filter((k) => c.totals[k][fieldName])
      .map((k) => formatMoney(c.totals[k][fieldName], k)).join(', ');
    const due = sums('due');
    return el('button', {
      type: 'button', className: 'client',
      onclick: () => {
        Object.assign(state, { client: c.key, month: null, filter: 'all', query: '' });
        $('search').value = '';
        $('clients-dialog').close();
        render();
        location.hash = 'orders';
        scrollTo(0, 0);
      },
    },
    el('strong', { textContent: c.name }),
    el('span', { className: 'line' }, el('span', { textContent: 'Պատվերներ' }), el('b', { textContent: c.count })),
    el('span', { className: 'line' }, el('span', { textContent: 'Վճարել է' }), el('b', { textContent: sums('received') || '—' })),
    due ? el('span', { className: 'line' }, el('span', { textContent: 'Մնացել է' }), el('b', { textContent: due })) : null);
  }) : [el('p', { className: 'empty', textContent: 'Դեռ հաճախորդ չկա։' })]));
  $('clients-dialog').showModal();
});
$('clear-client').addEventListener('click', () => { state.client = null; render(); });
for (const b of document.querySelectorAll('.sheet .close')) b.addEventListener('click', () => b.closest('dialog').close());

// ---------- Պատվերի ձև ----------

const form = $('order-form');
const field = (name) => form.elements.namedItem(name);
const FIELDS = [
  'client', 'instagram', 'order_type', 'price', 'currency', 'paid', 'status', 'order_date', 'due_date', 'notes',
];
let editingId;
let isNew;
let snapshot;
const formText = () => JSON.stringify(FIELDS.map((f) => field(f).value));

field('currency').append(...Object.entries(CURRENCIES).map(([v, t]) => new Option(t, v)));
field('status').append(...Object.entries(STATUSES).map(([v, t]) => new Option(t, v)));
field('order_type').append(...TYPES.map((t) => new Option(t, t)));

/** order՝ փոխել եղածը, request՝ հայտը դարձնել պատվեր, ոչ մեկը՝ նոր պատվեր */
function openForm(order, request) {
  isNew = !order;
  editingId = order?.id ?? request?.id ?? crypto.randomUUID();
  const values = order ?? (request ? orderFromRequest(request, todayISO()) : {
    client: '', instagram: '', order_type: TYPES[0], price: '', currency: 'AMD', paid: '',
    status: 'new', order_date: todayISO(), due_date: '', notes: '',
  });
  for (const f of FIELDS) field(f).value = values[f] ?? '';
  $('form-title').textContent = request ? 'Ընդունել հայտը' : isNew ? 'Նոր պատվեր' : 'Փոխել պատվերը';
  $('delete').hidden = isNew;
  setError(form, '');
  snapshot = formText();
  $('order-dialog').showModal();
  form.scrollTop = 0;
}

async function closeForm() {
  if (form.querySelector('button[type=submit]').disabled) return; // պահպանվում է
  if (formText() !== snapshot && !(await confirmAsk('Փակե՞լ առանց պահպանելու։', 'Այո, փակել'))) return;
  $('order-dialog').close();
}

function readForm() {
  const v = Object.fromEntries(FIELDS.map((f) => [f, field(f).value.trim()]));
  const price = parseMoney(v.price);
  const paid = parseMoney(v.paid);
  const fail = (name, text) => {
    field(name).focus();
    setError(form, text);
    return null;
  };
  if (!v.client) return fail('client', 'Գրեք հաճախորդի անունը։');
  if (v.price === '' || Number.isNaN(price)) return fail('price', 'Գինը գրեք թվով, օրինակ՝ 25000։');
  if (Number.isNaN(paid)) return fail('paid', 'Վճարած գումարը գրեք թվով, օրինակ՝ 10000։');
  if (paid > price) return fail('paid', 'Վճարածը գնից շատ է։ Ստուգեք գումարները։');
  if (!v.order_date) return fail('order_date', 'Ընտրեք պատվերի օրը։');
  if (v.due_date && v.due_date < v.order_date) {
    return fail('due_date', 'Հանձնելու օրը չի կարող պատվերի օրից շուտ լինել։');
  }
  return { ...v, id: editingId, price, paid, instagram: cleanInstagram(v.instagram), due_date: v.due_date || null };
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  setError(form, '');
  const order = readForm();
  if (!order) return;
  busy(form, async () => {
    try {
      const saved = await saveOrder(order);
      if (state.requests.some((r) => r.id === saved.id)) {
        try {
          await deleteRequest(saved.id);
          state.requests = state.requests.filter((r) => r.id !== saved.id);
        } catch (err) {
          console.error(err); // պատվերն արդեն պահված է, հայտը պարզապես թաքնված կմնա
        }
      }
      state.orders = [...(state.orders ?? []).filter((o) => o.id !== saved.id), saved];
      $('order-dialog').close();
      render();
      toast('Պահպանված է');
    } catch (err) {
      console.error(err);
      setError(form, 'Չպահպանվեց։ Ստուգեք ինտերնետը և նորից սեղմեք «Պահպանել»։');
    }
  });
});

$('delete').addEventListener('click', () => busy(form, async () => {
  const order = state.orders.find((o) => o.id === editingId);
  if (order && (await removeOrder(order))) $('order-dialog').close();
}));

$('close-form').addEventListener('click', closeForm);
// Հեռախոսի «հետ» կոճակը
$('order-dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  closeForm();
});

// ---------- Կոճակներ ----------

$('add').addEventListener('click', () => openForm(null));
$('retry').addEventListener('click', load);
$('clear-month').addEventListener('click', () => { state.month = null; render(); });
$('search').addEventListener('input', (e) => { state.query = e.target.value; render(); });
for (const [id, step] of [['year-prev', -1], ['year-next', 1]]) {
  $(id).addEventListener('click', () => { state.year += step; state.month = null; render(); });
}

$('csv').addEventListener('click', () => {
  const decimalComma = (1.5).toLocaleString(navigator.language).includes(',');
  const orders = [...state.orders].sort((a, b) => a.order_date.localeCompare(b.order_date));
  const url = URL.createObjectURL(new Blob([toCSV(orders, decimalComma)], { type: 'text/csv;charset=utf-8' }));
  el('a', { href: url, download: `AIQEZ-patverner-${todayISO()}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
});

// ---------- Բաժիններ ----------

/** Բաժինը հասցեի #-ում է, որ հեռախոսի «հետ» կոճակը նախորդ բաժինը բացի */
function showTab() {
  const links = [...document.querySelectorAll('.tabs a')];
  const link = links.find((a) => a.hash === location.hash) ?? links[0];
  const tab = link.hash.slice(1);
  for (const node of document.querySelectorAll('[data-tabs]')) {
    node.classList.toggle('off-tab', !node.dataset.tabs.split(' ').includes(tab));
  }
  for (const a of links) {
    if (a === link) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (tab !== 'play') game.stop();
  scrollTo(0, 0);
}
addEventListener('hashchange', showTab);

const menu = $('menu');
$('menu-open').addEventListener('click', () => menu.showModal());
// Փակում ենք ցանկացած սեղմումից՝ ✕, բաժին, ելք կամ կողքի մութ մասը
menu.addEventListener('click', () => menu.close());

/** Գլխավոր էջի կարճ ցուցակը՝ 5 ամենամոտ բաց պատվերը */
function renderNext() {
  const today = todayISO();
  const open = sortOrders(state.orders.filter((o) => nextStatus(o))).slice(0, 5);
  $('next').replaceChildren(...(open.length
    ? open.map((o) => {
      const days = o.due_date ? daysBetween(today, o.due_date) : null;
      const when = days === null ? 'Օր չկա' : days < 0 ? `Ուշացել է ${-days} օր` : days === 0 ? 'Այսօր' : days === 1 ? 'Վաղը' : `${days} օր`;
      return el('button', { type: 'button', className: 'next-row', onclick: () => openForm(o) },
        el('img', { src: ART[o.order_type] ?? otherArt, alt: '', width: 60, height: 45 }),
        el('span', { className: 'next-name' }, el('strong', { textContent: o.client }), el('span', { textContent: o.order_type })),
        el('b', { className: days !== null && days < 0 ? 'red' : '', textContent: when }));
    })
    : [el('p', { className: 'empty', textContent: 'Բաց պատվեր չկա։ Սեղմեք «+ Նոր պատվեր»։' })]));
}

// ---------- Իմ անկյունը ----------

const game = initGame();
const vault = initVault({ toast, copy, confirmAsk, busy, setError });

const goalForm = $('goal-form');
// Նպատակը պահվում է միայն այս հեռախոսում
const GOAL = 'aiqez-goal';
const readGoal = () => { try { return Number(localStorage.getItem(GOAL)) || 0; } catch { return 0; } };

goalForm.addEventListener('submit', (e) => {
  e.preventDefault();
  setError(goalForm, '');
  const goal = parseMoney(goalForm.elements.goal.value);
  if (Number.isNaN(goal)) return setError(goalForm, 'Գրեք միայն թիվ, օրինակ՝ 200 000։');
  try {
    localStorage.setItem(GOAL, goal);
  } catch {
    return setError(goalForm, 'Հեռախոսը թույլ չտվեց պահպանել։');
  }
  goalForm.hidden = true;
  return renderCorner();
});
$('goal-edit').addEventListener('click', () => {
  goalForm.hidden = !goalForm.hidden;
  goalForm.elements.goal.value = readGoal() || '';
  if (!goalForm.hidden) goalForm.elements.goal.focus();
});

let idea = randomIdea();
const showIdea = () => {
  $('idea').textContent = idea.text;
  $('idea-type').textContent = idea.type;
  $('idea-art').src = ART[idea.type];
};
showIdea();
$('idea-next').addEventListener('click', () => { idea = randomIdea(idea); showIdea(); });
$('idea-copy').addEventListener('click', () => copy(idea.text, 'Գաղափարը պատճենված է'));

$('idea-save').addEventListener('click', () => vault.open(null, { title: idea.text, kind: 'Գաղափար', body: idea.text }));

function renderCorner() {
  const today = todayISO();
  const hour = new Date().getHours();
  const hello = hour < 5 || hour > 21 ? 'Բարի գիշեր 🌙' : hour < 12 ? 'Բարի լույս ☀️' : hour < 18 ? 'Բարի օր 👋' : 'Բարի երեկո ✨';
  const todo = state.orders.filter((o) => FILTERS.todo.test(o)).length;
  const late = state.orders.filter((o) => isOverdue(o, today)).length;
  $('hello').textContent = hello;
  $('hello-text').textContent = [
    todo ? `Անելու պատվերներ՝ ${todo}` : 'Բոլոր պատվերներն արված են 🎉',
    late ? `Ուշացած՝ ${late}` : '',
  ].filter(Boolean).join(' · ');

  const goal = readGoal();
  const got = totals(state.orders.filter((o) => inMonth(o, today.slice(0, 7)))).AMD.received;
  const percent = goal ? Math.min(100, Math.floor((got / goal) * 100)) : 0;
  $('goal-text').textContent = goal
    ? `${formatMoney(got, 'AMD')} / ${formatMoney(goal, 'AMD')}${percent === 100 ? ' 🏆' : ` · ${percent}%`}`
    : 'Գրեք, թե այս ամիս ինչքան եք ուզում վաստակել։';
  $('goal-fill').style.width = `${percent}%`;
  $('goal-edit').textContent = goal ? 'Փոխել նպատակը' : 'Դնել նպատակ';

  $('holidays').replaceChildren(...nextHolidays(today, 3).map((h, i) =>
    el('div', { className: `holiday h${i}` },
      el('span', { className: 'holiday-icon', textContent: h.icon, 'aria-hidden': 'true' }),
      el('strong', { textContent: h.name }),
      el('span', { textContent: h.days ? `${h.days} օր մնաց` : 'Այսօր է 🎉' }))));
}

async function renderPush() {
  $('push').hidden = !pushSupported;
  if (pushSupported) $('push').textContent = (await pushEnabled()) ? 'Անջատել ծանուցումները' : '🔔 Միացնել ծանուցումները';
}

$('push').addEventListener('click', async () => {
  $('push').disabled = true;
  try {
    if (await pushEnabled()) {
      await disablePush();
      toast('Ծանուցումներն անջատված են');
    } else if (await enablePush()) {
      toast('Ծանուցումները միացված են');
    } else {
      toast('Հեռախոսը չթույլատրեց։ Թույլատրեք ծանուցումները հեռախոսի կարգավորումներում։');
    }
  } catch (err) {
    console.error(err);
    toast('Չստացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։');
  }
  $('push').disabled = false;
  renderPush();
});

// ---------- Մուտք ----------

const loginForm = $('login-form');

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  setError(loginForm, '');
  const { email, password } = loginForm.elements;
  busy(loginForm, async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.value.trim(), password: password.value });
    if (!error) return loginForm.reset();
    setError(loginForm, error.code === 'invalid_credentials'
      ? 'Էլ. փոստը կամ գաղտնաբառը սխալ է։'
      : 'Չհաջողվեց մտնել։ Ստուգեք ինտերնետը և նորից փորձեք։');
  });
});

$('forgot').addEventListener('click', () => {
  setError(loginForm, '');
  const email = loginForm.elements.email.value.trim();
  if (!email) return setError(loginForm, 'Նախ գրեք ձեր էլ. փոստը։');
  busy(loginForm, async () => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    if (error) setError(loginForm, 'Նամակը չուղարկվեց։ Մի փոքր ուշ նորից փորձեք։');
    else toast('Բացեք ձեր էլ. փոստը և սեղմեք նամակի հղումը');
  });
});

$('password-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  setError(f, '');
  busy(f, async () => {
    const { error } = await supabase.auth.updateUser({ password: f.elements.password.value });
    if (error) return setError(f, 'Չպահպանվեց։ Փորձեք ուրիշ, ավելի երկար գաղտնաբառ։');
    f.reset();
    toast('Գաղտնաբառը փոխված է');
    enterApp();
  });
});

$('logout').addEventListener('click', async () => {
  if (!(await confirmAsk('Դուրս գա՞լ հավելվածից։', 'Այո, դուրս գալ'))) return;
  await disablePush().catch(console.error); // դուրս գալուց հետո այս հեռախոսին անուններ չգան
  supabase.auth.signOut({ scope: 'local' });
});

function enterApp() {
  show('app');
  showTab();
  renderPush();
  load();
  vault.load();
}

function leaveApp() {
  state = initialState();
  game.stop();
  vault.clear();
  $('search').value = '';
  for (const id of ['summary', 'chart', 'list', 'filters', 'requests-list', 'next']) $(id).replaceChildren();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  show('login');
}

if (!supabase) {
  show('setup');
} else {
  let signedIn = false;
  let recovering = isRecovery;
  supabase.auth.onAuthStateChange((_event, session) => {
    if (!session) {
      signedIn = false;
      leaveApp();
    } else if (!signedIn) {
      signedIn = true;
      if (recovering) {
        recovering = false;
        show('password');
        return;
      }
      // Supabase-ին այս ֆունկցիայի ներսից դիմել չի կարելի, ուստի հետաձգում ենք
      setTimeout(enterApp);
    }
  });
  // Հավելվածին վերադառնալիս թարմացնել (ուրիշ սարքով փոխված պատվերներ, նոր օր)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !$('view-app').hidden) { load(); vault.load(); }
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
