// Netlify Function. ցանկությունների պահում Netlify Blobs-ում
// GET  /api/wishes            → բոլորի ցանկությունները
// POST /api/wishes {code, wishes} → պահպանում է ՄԻԱՅՆ կոդի տիրոջ անունով
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import CODES from '../lib/codes.mjs';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

export default async (req) => {
  const store = getStore({ name: 'santa-wishes', consistency: 'strong' });

  if (req.method === 'GET') {
    const rows = await Promise.all(
      CODES.map(async ({ name }) => (await store.get(name, { type: 'json' })) || { name, wishes: '', updated_at: null })
    );
    return json(rows);
  }

  if (req.method === 'POST') {
    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const wishes = String(body.wishes ?? '');
    if (wishes.length > 2000) return json({ error: 'too long' }, 400);
    const owner = CODES.find((c) => c.code_hash === sha256(c.salt + code));
    if (!owner) return json({ error: 'invalid code' }, 403);
    const row = { name: owner.name, wishes, updated_at: new Date().toISOString() };
    await store.setJSON(owner.name, row);
    return json(row);
  }

  return json({ error: 'method not allowed' }, 405);
};

export const config = { path: '/api/wishes' };
