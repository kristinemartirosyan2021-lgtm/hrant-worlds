import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

// Գաղտնաբառի վերականգնման հղումով են եկել։ Կարդում ենք createClient-ից առաջ, քանի որ այն մաքրում է հասցեն։
export const isRecovery = new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery';

export const supabase = url && key ? createClient(url, key) : null;

const PAGE = 1000; // Supabase-ը մեկ հարցումով առավելագույնը այսքան տող է տալիս

export async function fetchOrders() {
  const all = [];
  for (;;) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('id')
      .range(all.length, all.length + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

/** id-ն տալիս է հավելվածը, ուստի վատ կապի դեպքում կրկնակի սեղմելը կրկնօրինակ չի ստեղծում։ */
export async function saveOrder(order) {
  const { data, error } = await supabase.from('orders').upsert(order).select().single();
  if (error) throw error;
  return data;
}

export async function deleteOrder(id) {
  const { error } = await supabase.from('orders').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Հաճախորդների հայտեր և ծանուցումներ ----------

export async function fetchRequests() {
  const { data, error } = await supabase.from('requests').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function deleteRequest(id) {
  const { error } = await supabase.from('requests').delete().eq('id', id);
  if (error) throw error;
}

export async function saveSubscription({ endpoint, keys }) {
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
  if (error) throw error;
}

export async function deleteSubscription(endpoint) {
  const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
  if (error) throw error;
}

// ---------- AI պահոց ----------

export async function fetchVault() {
  const all = [];
  for (;;) {
    const { data, error } = await supabase.from('vault').select('*').order('id').range(all.length, all.length + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

export async function saveVaultItem(item) {
  const { data, error } = await supabase.from('vault').upsert(item).select().single();
  if (error) throw error;
  return data;
}

export async function deleteVaultItem(id) {
  const { error } = await supabase.from('vault').delete().eq('id', id);
  if (error) throw error;
}
