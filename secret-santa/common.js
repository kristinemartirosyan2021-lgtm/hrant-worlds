// Ընդհանուր օգնականներ՝ գաղտնագրում, Supabase, ձյուն
(function () {
  'use strict';

  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  function normalizeCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  // Գտնում է այն գրառումը, որը բացվում է տրված կոդով
  async function unlock(code) {
    const data = window.SANTA_DATA;
    if (!data) throw new Error('nodata');
    const { kdf, entries } = data;
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: fromB64(kdf.salt), iterations: kdf.iterations, hash: kdf.hash },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    for (const e of entries) {
      try {
        const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(e.iv) }, key, fromB64(e.ct));
        return JSON.parse(new TextDecoder().decode(out));
      } catch (_) {
        /* սխալ բանալի այս գրառման համար */
      }
    }
    return null;
  }

  // ---- Ցանկությունների բազա ----
  // Լռելյայն՝ Netlify Function (/api/wishes)։ Եթե config.js-ում լրացված է
  // Supabase-ը, օգտագործվում է այն։
  const cfg = () => window.SANTA_CONFIG || {};
  const useSupabase = () => Boolean(cfg().supabaseUrl && cfg().supabaseKey);
  const dbReady = () => true;

  function sbHeaders() {
    const k = cfg().supabaseKey;
    const h = { apikey: k, 'Content-Type': 'application/json' };
    if (k.startsWith('eyJ')) h.Authorization = 'Bearer ' + k; // հին «anon» JWT բանալի
    return h;
  }
  const sbBase = () => cfg().supabaseUrl.replace(/\/+$/, '');

  async function fetchWishes() {
    const r = useSupabase()
      ? await fetch(sbBase() + '/rest/v1/wishes?select=name,wishes,updated_at', { headers: sbHeaders() })
      : await fetch('/api/wishes', { cache: 'no-store' });
    if (!r.ok) throw new Error('fetch ' + r.status);
    const rows = await r.json();
    const map = {};
    for (const row of rows) map[row.name] = row;
    return map;
  }

  async function saveWish(code, text) {
    const r = useSupabase()
      ? await fetch(sbBase() + '/rest/v1/rpc/save_wish', {
          method: 'POST',
          headers: sbHeaders(),
          body: JSON.stringify({ p_code: code, p_wishes: text }),
        })
      : await fetch('/api/wishes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, wishes: text }),
        });
    if (!r.ok) throw new Error('save ' + r.status);
    return r.json();
  }

  // Տեքստը վերածում է ցուցակի (առանց innerHTML-ի՝ անվտանգ)
  function renderWishList(container, text, emptyText) {
    container.replaceChildren();
    const items = String(text || '')
      .split('\n')
      .map((s) => s.replace(/^\s*[-•*]\s*/, '').trim())
      .filter(Boolean);
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = emptyText;
      container.appendChild(p);
      return;
    }
    const ul = document.createElement('ul');
    ul.className = 'wish-list';
    for (const it of items) {
      const li = document.createElement('li');
      li.textContent = it;
      ul.appendChild(li);
    }
    container.appendChild(ul);
  }

  function snow(count) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'snow';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const f = document.createElement('span');
      f.textContent = Math.random() < 0.5 ? '❄' : '•';
      f.style.left = Math.random() * 100 + 'vw';
      f.style.fontSize = 8 + Math.random() * 14 + 'px';
      f.style.animationDuration = 8 + Math.random() * 12 + 's';
      f.style.animationDelay = -Math.random() * 20 + 's';
      f.style.opacity = 0.3 + Math.random() * 0.6;
      box.appendChild(f);
    }
    document.body.appendChild(box);
  }

  window.Santa = { normalizeCode, unlock, dbReady, fetchWishes, saveWish, renderWishList, snow };
})();
