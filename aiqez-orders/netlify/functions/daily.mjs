import { rpc, notify } from '../lib/server.mjs';

const names = (list) => list.slice(0, 4).join(', ') + (list.length > 4 ? ` և ևս ${list.length - 4}` : '');

export function digestText({ today, tomorrow, overdue }) {
  return [
    today.length ? `Այսօր հանձնել՝ ${names(today)}` : '',
    tomorrow.length ? `Վաղը հանձնել՝ ${names(tomorrow)}` : '',
    overdue ? `Ուշացած պատվերներ՝ ${overdue}` : '',
  ].filter(Boolean).join('\n');
}

export default async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Yerevan' }).format(new Date());
  const digest = await rpc('daily_digest', { p_today: today });
  const body = digestText(digest);
  if (body) await notify(digest.subscriptions, { title: 'Այսօրվա պատվերները', body, tag: 'daily' });
};

// Ամեն օր 10:03 Երևանի ժամով։ Ամենօրյա հարցումը նաև թույլ չի տալիս, որ անվճար Supabase-ը քնի։
export const config = { schedule: '3 6 * * *' };
