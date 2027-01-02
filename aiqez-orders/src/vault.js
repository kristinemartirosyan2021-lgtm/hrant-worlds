// «AI պահոց» բաժինը՝ պրոմպտներ, երգերի տեքստեր, գաղափարներ
import { fetchVault, saveVaultItem, deleteVaultItem } from './db.js';
import { el } from './dom.js';

const KINDS = { Պրոմպտ: '🤖', 'Երգի տեքստ': '🎵', Գաղափար: '💡', Այլ: '📌' };
const ALL = 'Բոլորը';
const STARRED = '⭐ Սիրված';
const $ = (id) => document.getElementById(id);

export function initVault({ toast, copy, confirmAsk, busy, setError }) {
  const form = $('vault-form');
  const dialog = $('vault-dialog');
  const field = (name) => form.elements.namedItem(name);
  let items = null; // null՝ դեռ չի բեռնվել
  let filter = ALL;
  let editing = null; // բացված գրառումը
  let snapshot = '';
  let session = 0; // դուրս գալուց հետո ուշացած պատասխանը չցուցադրել

  field('kind').replaceChildren(...Object.keys(KINDS).map((k) => el('option', { value: k, textContent: `${KINDS[k]} ${k}` })));

  const text = () => JSON.stringify(['title', 'kind', 'body'].map((f) => field(f).value));
  const replace = (saved) => { items = [...(items ?? []).filter((x) => x.id !== saved.id), saved]; render(); };

  function open(item, preset = {}) {
    editing = item ?? { id: crypto.randomUUID(), starred: false };
    const values = item ?? { title: '', kind: 'Պրոմպտ', body: '', ...preset };
    for (const f of ['title', 'kind', 'body']) field(f).value = values[f];
    $('vault-form-title').textContent = item ? 'Փոխել' : 'Նոր գրառում';
    $('vault-delete').hidden = !item;
    setError(form, '');
    snapshot = item ? text() : JSON.stringify(['', 'Պրոմպտ', '']);
    dialog.showModal();
    form.scrollTop = 0;
  }

  async function close() {
    if (form.querySelector('button[type=submit]').disabled) return; // պահպանվում է
    if (text() !== snapshot && !(await confirmAsk('Փակե՞լ առանց պահպանելու։', 'Այո, փակել'))) return;
    dialog.close();
  }

  async function star(item, button) {
    button.disabled = true;
    const mine = session;
    try {
      const saved = await saveVaultItem({ ...item, starred: !item.starred });
      if (mine === session) replace(saved);
    } catch (err) {
      console.error(err);
      toast('Չստացվեց։ Ստուգեք ինտերնետը։');
      button.disabled = false;
    }
  }

  function card(item) {
    const long = item.body.length > 220 || item.body.split('\n').length > 5;
    const body = el('p', { className: `vault-text${long ? ' short' : ''}`, textContent: item.body });
    return el('article', { className: 'card vault-card' },
      el('div', { className: 'vault-head' },
        el('span', { className: 'vault-icon', textContent: KINDS[item.kind] ?? '📌', 'aria-hidden': 'true' }),
        el('span', { className: 'vault-name' }, el('strong', { textContent: item.title }), el('span', { textContent: item.kind })),
        el('button', {
          type: 'button', className: 'star', textContent: item.starred ? '⭐' : '☆',
          'aria-label': `Սիրված՝ ${item.title}`, 'aria-pressed': String(item.starred), onclick: (e) => star(item, e.currentTarget),
        })),
      body,
      long ? el('button', {
        type: 'button', className: 'more', textContent: 'Տեսնել ամբողջը',
        onclick: (e) => { e.currentTarget.textContent = body.classList.toggle('short') ? 'Տեսնել ամբողջը' : 'Փակել'; },
      }) : null,
      el('div', { className: 'vault-actions' },
        el('button', { type: 'button', className: 'violet', textContent: '📋 Պատճենել', onclick: () => copy(item.body, 'Պատճենված է') }),
        el('button', { type: 'button', className: 'outline', textContent: 'Փոխել', onclick: () => open(item) })));
  }

  function render() {
    if (!items) return;
    const match = (x, f) => f === ALL || (f === STARRED ? x.starred : x.kind === f);
    $('vault-filters').replaceChildren(...[ALL, STARRED, ...Object.keys(KINDS)].map((f) =>
      el('button', {
        type: 'button', textContent: `${f} ${items.filter((x) => match(x, f)).length}`, 'aria-pressed': String(f === filter),
        onclick: () => { filter = f; render(); },
      })));
    const words = $('vault-search').value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = items
      .filter((x) => match(x, filter) && words.every((w) => `${x.title}\n${x.body}`.toLowerCase().includes(w)))
      .sort((a, b) => b.starred - a.starred || b.created_at.localeCompare(a.created_at));
    $('vault-list').replaceChildren(...(found.length ? found.map(card) : [el('p', {
      className: 'empty',
      textContent: items.length ? 'Ոչինչ չգտնվեց։' : 'Դեռ դատարկ է։ Սեղմեք «+ Ավելացնել» և պահեք ձեր առաջին պրոմպտը։',
    })]));
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    setError(form, '');
    const item = { ...editing, title: field('title').value.trim(), kind: field('kind').value, body: field('body').value.trim() };
    for (const [name, message] of [['title', 'Գրեք անունը, որ հետո հեշտ գտնեք։'], ['body', 'Գրեք կամ տեղադրեք տեքստը։']]) {
      if (!item[name]) {
        field(name).focus();
        setError(form, message);
        return;
      }
    }
    busy(form, async () => {
      const mine = session;
      try {
        const saved = await saveVaultItem(item);
        if (mine !== session) return;
        replace(saved);
        dialog.close();
        toast('Պահպանված է');
      } catch (err) {
        console.error(err);
        setError(form, 'Չպահպանվեց։ Ստուգեք ինտերնետը և նորից սեղմեք «Պահպանել»։');
      }
    });
  });

  $('vault-delete').addEventListener('click', () => busy(form, async () => {
    const item = editing;
    if (!(await confirmAsk(`Ջնջե՞լ «${item.title}»-ը։ Այն հնարավոր չի լինի վերականգնել։`, 'Այո, ջնջել'))) return;
    const mine = session;
    try {
      await deleteVaultItem(item.id);
      if (mine !== session) return;
      items = items.filter((x) => x.id !== item.id);
      render();
      dialog.close();
      toast('Ջնջված է');
    } catch (err) {
      console.error(err);
      setError(form, 'Չջնջվեց։ Ստուգեք ինտերնետը և նորից փորձեք։');
    }
  }));

  $('vault-add').addEventListener('click', () => open());
  $('vault-close').addEventListener('click', close);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  $('vault-search').addEventListener('input', render);
  $('vault-retry').addEventListener('click', load);

  async function load() {
    const mine = session;
    try {
      const fresh = await fetchVault();
      if (mine !== session) return;
      items = fresh;
      $('vault-error').hidden = true;
      render();
    } catch (err) {
      console.error(err);
      if (mine === session) $('vault-error').hidden = false;
    }
  }

  return {
    load,
    open,
    clear() {
      session += 1;
      items = null;
      filter = ALL;
      $('vault-search').value = '';
      $('vault-error').hidden = true;
      form.reset();
      for (const id of ['vault-list', 'vault-filters']) $(id).replaceChildren();
    },
  };
}
