import { rpc, notify } from '../lib/server.mjs';
import { TYPES } from '../../src/calc.js';

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async (req) => {
  let body;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== 'object') return Response.json({ error: 'invalid' }, { status: 400 });
  // Թաքնված դաշտը մարդը չի տեսնում, լրացնում են միայն սպամ ռոբոտները
  if (body.website) return Response.json({ ok: true });

  const name = text(body.name, 200);
  const contact = text(body.contact, 200);
  const due = text(body.due_date, 10);
  const validDue = due === '' || (/^\d{4}-\d{2}-\d{2}$/.test(due) && !Number.isNaN(Date.parse(due)));
  if (!name || !contact || !TYPES.includes(body.order_type) || !validDue) {
    return Response.json({ error: 'invalid' }, { status: 400 });
  }

  let subscriptions;
  try {
    subscriptions = await rpc('submit_request', {
      p_name: name,
      p_contact: contact,
      p_type: body.order_type,
      p_due: due || null,
      p_details: text(body.details, 3000),
      p_lang: ['hy', 'ru', 'en'].includes(body.lang) ? body.lang : 'hy',
    });
  } catch (err) {
    console.error(err);
    return Response.json({ error: 'failed' }, { status: 502 });
  }
  // Հայտն արդեն գրանցված է, notify-ը սխալ չի նետում
  await notify(subscriptions, { title: 'Նոր հայտ 🎉', body: `${name} · ${body.order_type}`, tag: crypto.randomUUID() });
  return Response.json({ ok: true });
};

export const config = {
  path: '/api/request',
  method: 'POST',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
