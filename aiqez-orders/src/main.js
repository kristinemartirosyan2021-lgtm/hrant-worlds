import {
  supabase, isRecovery, fetchOrders, saveOrder, deleteOrder, fetchRequests, deleteRequest,
  fetchWorks, addWork, deleteWork,
  fetchPayMethods, addPayMethod, deletePayMethod, payToken, fetchClaims, clearClaim,
} from './db.js';
import { el } from './dom.js';
import { readQR, shrinkImage } from './image.js';
import { LANGS, messagesFor, payMessage } from './messages.js';
import { pushSupported, pushEnabled, enablePush, disablePush } from './push.js';
import {
  CURRENCIES, STATUSES, TYPES, FILTERS, totals, debt, isOverdue, inMonth, matches, sortOrders,
  todayISO, daysBetween, formatDate, formatMoney, parseMoney, cleanInstagram, toCSV, orderFromRequest,
  nextStatus, clientKey, clientList,
} from './calc.js';

const $ = (id) => document.getElementById(id);
const MONTHS = [
  'Հունվար', 'Փետրվար', 'Մարտ', 'Ապրիլ', 'Մայիս', 'Հունիս',
  'Հուլիս', 'Օգոստոս', 'Սեպտեմբեր', 'Հոկտեմբեր', 'Նոյեմբեր', 'Դեկտեմբեր',
];
const MONTHS_SHORT = ['Հնվ', 'Փտվ', 'Մրտ', 'Ապր', 'Մյս', 'Հնս', 'Հլս', 'Օգս', 'Սեպ', 'Հոկ', 'Նոյ', 'Դեկ'];

const initialState = () => ({
  orders: null, // null՝ դեռ չի բեռնվել
  requests: [],
  claims: [], // pay_links տողեր՝ «Վճարեցի» սեղմածները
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
  $('logout').hidden = view !== 'app';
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
    el('div', { className: 'tile' }, el('h3', { textContent: label }),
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
          if (state.month) $('list-title').scrollIntoView({ behavior: 'smooth' });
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
      el('span', { className: 'card-head' },
        el('strong', { textContent: o.client }),
        el('span', { className: `badge ${o.status}`, textContent: STATUSES[o.status] })),
      el('span', { className: 'type', textContent: o.order_type }),
      line('Գին', money(o.price)),
      line('Վճարել է', money(o.paid)),
      left ? line('Մնացել է', money(left)) : null,
      o.due_date ? line('Հանձնելու օր', formatDate(o.due_date), late ? 'red' : '') : null,
      late ? el('span', { className: 'late-note', textContent: `⚠ Ուշացել է ${daysBetween(o.due_date, today)} օր` }) : null),
    el('div', { className: 'card-actions' },
      next ? action(`→ ${STATUSES[next]}`, (e) => changeOrder(o, { status: next }, e.currentTarget)) : null,
      left ? action('Վճարեց ամբողջը', (e) => markPaid(o, e.currentTarget)) : null,
      left ? action('Վճարման հղում', (e) => sendPayLink(o, e.currentTarget)) : null,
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
  renderClaims();
  renderRequests();
  renderSummary(monthOrders);
  renderChart(clientOrders);
  renderList(monthOrders);
  $('csv').disabled = !state.orders.length;
}

async function load() {
  const current = state;
  try {
    const [orders, requests, claims] = await Promise.all([
      fetchOrders(),
      // Հայտերի սխալը պատվերներին չպետք է խանգարի
      fetchRequests().catch((err) => { console.error(err); return current.requests; }),
      fetchClaims().catch((err) => { console.error(err); return current.claims; }),
    ]);
    if (state !== current) return; // այդ ընթացքում դուրս են եկել
    state.orders = orders;
    state.requests = requests;
    state.claims = claims;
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
function openMessages(o, token) {
  const draw = () => {
    $('messages-langs').replaceChildren(...Object.entries(LANGS).map(([k, name]) =>
      el('button', {
        type: 'button', textContent: name, 'aria-pressed': messageLang === k,
        onclick: () => { messageLang = k; draw(); },
      })));
    $('messages-list').replaceChildren(...(token
      ? [payMessage(o, messageLang, location.origin, token)]
      : messagesFor(o, messageLang)).map(({ label, text }) => {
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

// ---------- Վճարումներ ----------

const PAY_KINDS = { idram: 'Idram', phone: 'Հեռախոսահամար', card: 'Քարտի համար', telcell: 'Telcell', qr: 'QR կոդ' };
const payForm = $('pay-form');
payForm.elements.kind.append(...Object.entries(PAY_KINDS).map(([k, name]) => new Option(name, k)));

function syncPayForm() {
  const qr = payForm.elements.kind.value === 'qr';
  $('pay-number-field').hidden = qr;
  $('pay-qr-field').hidden = !qr;
}
payForm.elements.kind.addEventListener('change', syncPayForm);

/** Բացում է պատրաստի նամակը՝ վճարման հղումով։ Առանց համարի հղումն անիմաստ է, ուստի նախ այն ենք խնդրում։ */
async function sendPayLink(o, button) {
  button.disabled = true;
  try {
    const methods = await fetchPayMethods();
    if (!methods.length) {
      openPayMethods(methods);
      toast('Նախ գրեք համարը, որին պիտի փոխանցեն');
      return;
    }
    openMessages(o, await payToken(o.id));
  } catch (err) {
    console.error(err);
    toast(`Չստացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
  } finally {
    button.disabled = false;
  }
}

function openPayMethods(methods) {
  const draw = () => $('pay-list').replaceChildren(...(methods.length
    ? methods.map((m) => el('div', { className: 'message' },
      el('strong', { textContent: PAY_KINDS[m.kind] }),
      el('p', { textContent: [m.number || (/^https:/.test(m.url) ? '«Վճարել» կոճակ և QR' : 'QR նկար'), m.note].filter(Boolean).join(' · ') }),
      el('button', { type: 'button', className: 'danger', textContent: 'Ջնջել', onclick: () => remove(m) })))
    : [el('p', { className: 'empty', textContent: 'Դեռ համար չկա։' })]));
  const remove = async (m) => {
    if (!(await confirmAsk(`Ջնջե՞լ՝ ${m.number || 'QR կոդը'}։ Վճարման էջում այն այլևս չի երևա։`, 'Այո, ջնջել'))) return;
    try {
      await deletePayMethod(m.id);
      methods = methods.filter((x) => x.id !== m.id);
      draw();
      toast('Ջնջված է');
    } catch (err) {
      console.error(err);
      toast(`Չջնջվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
    }
  };
  payForm.onsubmit = (e) => {
    e.preventDefault();
    setError(payForm, '');
    const { kind, number, note, qr } = payForm.elements;
    const add = (method) => busy(payForm, async () => {
      try {
        methods = [...methods, await addPayMethod({ ...method, note: note.value.trim() })];
        payForm.reset();
        syncPayForm();
        draw();
        toast('Պահպանված է');
      } catch (err) {
        console.error(err);
        setError(payForm, `Չպահպանվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
      }
    });
    if (kind.value === 'qr') {
      if (!qr.files[0]) return setError(payForm, 'Ընտրեք QR-ի էկրանի նկարը։');
      return readQR(qr.files[0]).catch((err) => { console.error(err); return ''; }).then((url) => (
        url && url.length <= 500
          ? add({ kind: 'qr', url })
          : setError(payForm, 'QR-ը չկարդացվեց։ Կտրեք նկարը, որ միայն QR-ը երևա, և նորից փորձեք։')));
    }
    const clean = number.value.replace(/[\s()-]/g, '');
    const valid = kind.value === 'card' ? /^\d{16}$/ : /^\+?\d{6,15}$/;
    if (!valid.test(clean)) {
      return setError(payForm, kind.value === 'card' ? 'Քարտի համարը 16 թվանշան է։' : 'Ստուգեք համարը։ Գրեք միայն թվանշաններ։');
    }
    return add({ kind: kind.value, number: clean });
  };
  setError(payForm, '');
  syncPayForm();
  draw();
  $('pay-dialog').showModal();
}

$('pay-open').addEventListener('click', async () => {
  try {
    openPayMethods(await fetchPayMethods());
  } catch (err) {
    console.error(err);
    toast(`Չհաջողվեց բեռնել։ ${reason(err)}`);
  }
});

function renderClaims() {
  const rows = state.claims
    .map((claim) => ({ claim, order: state.orders.find((o) => o.id === claim.order_id) }))
    .filter(({ claim, order }) => claim.claimed_at && order && debt(order));
  $('claims').hidden = !rows.length;
  $('claims-title').textContent = `Ստուգեք վճարումները՝ ${rows.length}`;
  $('claims-list').replaceChildren(...rows.map(({ claim, order }) => el('article', { className: 'request' },
    el('strong', { textContent: order.client }),
    el('p', { className: 'type', textContent: order.order_type }),
    el('p', { textContent: `Գրել է, որ փոխանցել է ${formatMoney(claim.claimed_amount, order.currency)}։ Ստուգեք ձեր հաշիվը։` }),
    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'danger', textContent: 'Չեմ ստացել', onclick: (e) => settle(claim, null, e.currentTarget) }),
      el('button', { type: 'button', className: 'primary', textContent: 'Ստացել եմ', onclick: (e) => settle(claim, order, e.currentTarget) })))));
}

/** order՝ գումարը ստացվել է, null՝ չի ստացվել և հաճախորդը կարող է նորից սեղմել «Վճարեցի» */
async function settle(claim, order, button) {
  button.disabled = true;
  try {
    if (order) {
      const paid = Math.min(Number(order.price), Number(order.paid) + Number(claim.claimed_amount));
      const saved = await saveOrder({ ...order, paid });
      state.orders = state.orders.map((x) => (x.id === saved.id ? saved : x));
    }
    await clearClaim(claim.token);
    state.claims = state.claims.filter((x) => x.token !== claim.token);
    toast(order ? 'Վճարումը գրանցված է' : 'Հանված է։ Գրեք հաճախորդին։');
  } catch (err) {
    console.error(err);
    toast(`Չստացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
  } finally {
    button.disabled = false;
    render();
  }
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

$('copy-link').addEventListener('click', () => copy(`${location.origin}/patver`, 'Հղումը պատճենված է'));

// ---------- Իմ աշխատանքները (հանրային էջ) ----------

const MAX_FILE = 20 * 1024 * 1024; // նույնը՝ supabase/works.sql-ում
const workForm = $('work-form');
workForm.elements.order_type.append(...TYPES.map((t) => new Option(t, t)));
let works = [];

function renderWorks() {
  $('works-list').replaceChildren(...(works.length
    ? works.map((w) => el('div', { className: 'message' },
      el('strong', { textContent: w.title }),
      el('p', { className: 'type', textContent: w.order_type }),
      el('button', { type: 'button', className: 'danger', textContent: 'Հանել էջից', onclick: () => removeWork(w) })))
    : [el('p', { className: 'empty', textContent: 'Դեռ աշխատանք չկա։ Ավելացրեք առաջինը։' })]));
}

async function removeWork(w) {
  if (!(await confirmAsk(`Հանե՞լ «${w.title}» աշխատանքը էջից։ Ֆայլն էլ կջնջվի։`, 'Այո, հանել'))) return;
  try {
    await deleteWork(w);
    works = works.filter((x) => x.id !== w.id);
    renderWorks();
    toast('Հանված է');
  } catch (err) {
    console.error(err);
    toast(`Չստացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
  }
}

$('works-open').addEventListener('click', async () => {
  setError(workForm, '');
  $('works-dialog').showModal();
  try {
    works = await fetchWorks();
    renderWorks();
  } catch (err) {
    console.error(err);
    $('works-list').replaceChildren(el('p', { className: 'empty', textContent: `Չհաջողվեց բեռնել։ ${reason(err)}` }));
  }
});

workForm.addEventListener('submit', (e) => {
  e.preventDefault();
  setError(workForm, '');
  const f = workForm.elements;
  const title = f.title.value.trim();
  const link = f.link.value.trim();
  const cover = f.cover.files[0];
  const media = f.media.files[0];
  if (!title) return setError(workForm, 'Գրեք աշխատանքի անունը։');
  if (!cover && !media && !link) return setError(workForm, 'Ավելացրեք նկար, երգ, վիդեո կամ հղում։');
  if (link && !/^https:\/\/\S+\.\S+$/.test(link)) return setError(workForm, 'Հղումը պիտի սկսվի https://-ով։');
  if (media && !/^(audio|video)\//.test(media.type)) return setError(workForm, 'Ընտրեք երգ կամ վիդեո ֆայլ։');
  if (media && media.size > MAX_FILE) {
    return setError(workForm, 'Ֆայլը 20 ՄԲ-ից մեծ է։ Դրեք Instagram-ի կամ YouTube-ի հղումը։');
  }
  const button = workForm.querySelector('[type=submit]');
  return busy(workForm, async () => {
    button.textContent = 'Վերբեռնվում է…';
    try {
      const small = cover && (await shrinkImage(cover));
      works = [await addWork({ title, order_type: f.order_type.value, link, cover: small, media }), ...works];
      workForm.reset();
      renderWorks();
      toast('Ավելացված է էջում');
    } catch (err) {
      console.error(err);
      setError(workForm, `Չավելացվեց։ Ստուգեք ինտերնետը և նորից փորձեք։ ${reason(err)}`);
    } finally {
      button.textContent = 'Ավելացնել էջում';
    }
  });
});

$('copy-works').addEventListener('click', () => copy(`${location.origin}/works`, 'Հղումը պատճենված է'));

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
  renderPush();
  load();
}

function leaveApp() {
  state = initialState();
  works = [];
  $('search').value = '';
  for (const id of ['summary', 'chart', 'list', 'filters', 'requests-list', 'works-list', 'claims-list', 'pay-list']) $(id).replaceChildren();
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
    if (!document.hidden && !$('view-app').hidden) load();
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
