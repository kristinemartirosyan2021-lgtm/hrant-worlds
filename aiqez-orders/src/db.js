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

// ---------- Աշխատանքների հանրային էջ ----------

export async function fetchWorks() {
  const { data, error } = await supabase.from('works').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

/** Վերբեռնում է ֆայլերը, հետո գրանցում աշխատանքը։ Ձախողման դեպքում ավելորդ ֆայլ չի թողնում։ */
export async function addWork({ title, order_type, link, cover, media }) {
  const files = supabase.storage.from('works');
  const { data: auth } = await supabase.auth.getSession();
  const uploaded = [];
  const upload = async (blob) => {
    const path = `${auth.session.user.id}/${crypto.randomUUID()}`;
    const { error } = await files.upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
    if (error) throw error;
    uploaded.push(path);
    return path;
  };
  try {
    const row = {
      title,
      order_type,
      link: link || null,
      cover: cover ? await upload(cover) : null,
      media: media ? await upload(media) : null,
      media_kind: media ? media.type.split('/')[0] : null,
    };
    const { data, error } = await supabase.from('works').insert(row).select().single();
    if (error) throw error;
    return data;
  } catch (err) {
    if (uploaded.length) await files.remove(uploaded).catch(console.error);
    throw err;
  }
}

export async function deleteWork(w) {
  const { error } = await supabase.from('works').delete().eq('id', w.id);
  if (error) throw error;
  const paths = [w.cover, w.media].filter(Boolean);
  if (paths.length) {
    const { error: fileError } = await supabase.storage.from('works').remove(paths);
    if (fileError) console.error(fileError); // էջից արդեն հանված է
  }
}

// ---------- Վճարման էջ ----------

export async function fetchPayMethods() {
  const { data, error } = await supabase.from('pay_methods').select('*').order('created_at');
  if (error) throw error;
  return data;
}

export async function addPayMethod(method) {
  const { data, error } = await supabase.from('pay_methods').insert(method).select().single();
  if (error) throw error;
  return data;
}

export async function deletePayMethod(id) {
  const { error } = await supabase.from('pay_methods').delete().eq('id', id);
  if (error) throw error;
}

/** Պատվերի վճարման հղման token-ը։ Ամեն պատվեր ունի մեկ հղում. առաջին անգամ ստեղծվում է։ */
export async function payToken(orderId) {
  const { data, error } = await supabase.from('pay_links').select('token').eq('order_id', orderId).maybeSingle();
  if (error) throw error;
  if (data) return data.token;
  const { data: created, error: insertError } = await supabase
    .from('pay_links')
    .insert({ order_id: orderId })
    .select('token')
    .single();
  if (insertError) throw insertError;
  return created.token;
}

/** Հղումները, որտեղ հաճախորդը սեղմել է «Վճարեցի» */
export async function fetchClaims() {
  const { data, error } = await supabase.from('pay_links').select('*').not('claimed_at', 'is', null);
  if (error) throw error;
  return data;
}

export async function clearClaim(token) {
  const { error } = await supabase.from('pay_links').update({ claimed_at: null, claimed_amount: null }).eq('token', token);
  if (error) throw error;
}
