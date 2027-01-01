import { rpc, notify } from '../lib/server.mjs';
import { formatMoney } from '../../src/calc.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async (req) => {
  const body = await req.json().catch(() => null);
  if (typeof body?.token !== 'string' || !UUID.test(body.token)) {
    return Response.json({ error: 'invalid' }, { status: 400 });
  }
  let claim;
  try {
    claim = await rpc('claim_payment', { p_token: body.token });
  } catch (err) {
    console.error(err);
    return Response.json({ error: 'failed' }, { status: 502 });
  }
  // null՝ արդեն նշված է, երկրորդ ծանուցում պետք չէ
  if (claim) {
    await notify(claim.subscriptions, {
      title: 'Ստուգեք վճարումը 💰',
      body: `${claim.client} · ${formatMoney(claim.left, claim.currency)}`,
      tag: body.token,
    });
  }
  return Response.json({ ok: true });
};

export const config = {
  path: '/api/paid',
  method: 'POST',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
