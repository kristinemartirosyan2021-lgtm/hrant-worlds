// Netlify Function. «Փոխանցիր հեռախոսը» ռեժիմ
// GET  /api/reveal         → ով արդեն բացել է իր զույգը
// POST /api/reveal {name}  → ՄԵԿ անգամ տալիս է այդ մարդու կոդը և նշում «բացված»
import { getStore } from '@netlify/blobs';
import CODES from '../lib/codes.mjs';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export default async (req) => {
  const store = getStore({ name: 'santa-viewed', consistency: 'strong' });

  if (req.method === 'GET') {
    const rows = await Promise.all(
      CODES.map(async ({ name }) => {
        const v = await store.get(name, { type: 'json' });
        return { name, viewed: Boolean(v), at: v ? v.at : null };
      })
    );
    return json(rows);
  }

  if (req.method === 'POST') {
    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    const person = CODES.find((c) => c.name === body.name);
    if (!person) return json({ error: 'unknown name' }, 404);
    // Ատոմար. միայն առաջին անգամ
    const { modified } = await store.setJSON(person.name, { at: new Date().toISOString() }, { onlyIfNew: true });
    if (!modified) return json({ error: 'already viewed' }, 409);
    return json({ name: person.name, code: person.code });
  }

  return json({ error: 'method not allowed' }, 405);
};

export const config = { path: '/api/reveal' };
