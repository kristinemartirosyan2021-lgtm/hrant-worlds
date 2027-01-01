// Հեռախոսի ծանուցումներ (Web Push)
import { saveSubscription, deleteSubscription } from './db.js';

const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();

export const pushSupported =
  Boolean(publicKey) && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();

export const pushEnabled = async () =>
  pushSupported && Notification.permission === 'granted' && Boolean(await current());

/** true՝ միացավ, false՝ մարդը չթույլատրեց */
export async function enablePush() {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey }));
  try {
    await saveSubscription(sub.toJSON());
  } catch (err) {
    await sub.unsubscribe(); // որ կոճակը չցույց տա «միացված», երբ բազան չգիտի
    throw err;
  }
  return true;
}

export async function disablePush() {
  if (!pushSupported) return;
  const sub = await current();
  if (!sub) return;
  await deleteSubscription(sub.endpoint);
  await sub.unsubscribe();
}
