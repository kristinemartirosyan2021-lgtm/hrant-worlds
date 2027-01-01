import { sendNotification } from 'web-push';

/** Supabase-ի ֆունկցիայի կանչ՝ REQUEST_SECRET-ով։ Գաղտնի (service_role) բանալի պետք չէ։ */
export async function rpc(name, args) {
  const res = await fetch(`${process.env.VITE_SUPABASE_URL.trim()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim(), 'content-type': 'application/json' },
    body: JSON.stringify({ p_secret: process.env.REQUEST_SECRET, ...args }),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

/** Ուղարկում է բոլոր հեռախոսներին։ Մեկի սխալը մյուսներին չի խանգարում։ */
export async function notify(subscriptions, message) {
  const options = {
    TTL: 24 * 3600,
    urgency: 'high',
    timeout: 8000,
    vapidDetails: {
      subject: 'https://aiqez-patverner.netlify.app',
      publicKey: process.env.VITE_VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    },
  };
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(sub, JSON.stringify(message), options);
      } catch (err) {
        console.error('push', err.statusCode ?? err.message);
        if (err.statusCode === 404 || err.statusCode === 410) {
          await rpc('drop_subscription', { p_endpoint: sub.endpoint }).catch(console.error);
        }
      }
    }),
  );
}
