// ՆԱՄԱԿ ԱՊԱԳԱՅԻ ԻՆՁ — server API (Netlify Functions v2 + Netlify Blobs).
//
// The browser encrypts every letter with the participant's own secret key before
// sending it, so this server only ever sees ciphertext. On top of that it:
//   * refuses to return any letter before 28.11.2027 00:00 Yerevan time (server clock),
//   * accepts at most 11 letters, one per secret key, and never lets one be overwritten,
//   * optionally wraps every stored blob again with SERVER_KEY (AES-256-GCM),
//   * gives the administrator (ADMIN_TOKEN) only the count and an encrypted backup.
import { getStore } from "@netlify/blobs";
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual, createHash } from "node:crypto";

const OPEN_AT = Date.UTC(2027, 10, 27, 20, 0, 0); // 28.11.2027 00:00 UTC+4
const MAX = 11;
const MAX_FIELD = 12000;

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

const serverKey = () => {
  const k = process.env.SERVER_KEY;
  if (!k) return null;
  const buf = Buffer.from(k, "base64");
  if (buf.length !== 32) throw new Error("SERVER_KEY must be 32 bytes, base64-encoded");
  return buf;
};
function wrap(obj) {
  const key = serverKey();
  const raw = Buffer.from(JSON.stringify(obj));
  if (!key) return JSON.stringify({ w: 0, d: raw.toString("base64") });
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(raw), c.final()]);
  return JSON.stringify({ w: 1, iv: iv.toString("base64"), t: c.getAuthTag().toString("base64"), d: ct.toString("base64") });
}
function unwrap(text) {
  const o = JSON.parse(text);
  if (!o.w) return JSON.parse(Buffer.from(o.d, "base64").toString());
  const d = createDecipheriv("aes-256-gcm", serverKey(), Buffer.from(o.iv, "base64"));
  d.setAuthTag(Buffer.from(o.t, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(o.d, "base64")), d.final()]).toString());
}

function isAdmin(req) {
  const want = process.env.ADMIN_TOKEN;
  if (!want || want.length < 12) return false;
  const got = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = createHash("sha256").update(got).digest();
  const b = createHash("sha256").update(want).digest();
  return timingSafeEqual(a, b);
}

const validId = (id) => typeof id === "string" && /^[0-9a-f]{64}$/.test(id);
const validPayload = (p) => p && typeof p === "object" &&
  ["salt", "iv", "ct"].every((k) => typeof p[k] === "string" && p[k].length > 0 && p[k].length <= MAX_FIELD && /^[A-Za-z0-9+/=]+$/.test(p[k]));

async function listIds(store) {
  const { blobs } = await store.list({ prefix: "letter/" });
  return blobs.map((b) => b.key);
}

export default async (req) => {
  const store = getStore({ name: "namak-letters", consistency: "strong" });
  const path = new URL(req.url).pathname.replace(/^\/api/, "") || "/";
  const now = Date.now();

  try {
    if (req.method === "GET" && path === "/status") {
      const keys = await listIds(store);
      return json(200, { count: keys.length, max: MAX, serverNow: now, openAt: OPEN_AT, open: now >= OPEN_AT });
    }

    if (req.method === "POST" && path === "/seal") {
      if (now >= OPEN_AT) return json(423, { code: "locked" });
      const body = await req.json().catch(() => null);
      if (!body || !validId(body.id) || !validPayload(body.payload)) return json(400, { code: "bad_request" });
      const key = "letter/" + body.id;
      if (await store.get(key)) return json(409, { code: "exists" });
      const keys = await listIds(store);
      if (keys.length >= MAX) return json(403, { code: "full" });
      const { salt, iv, ct, v = 1, alg = "" } = body.payload;
      await store.set(key, wrap({ salt, iv, ct, v, alg: String(alg).slice(0, 60), sealedAt: new Date(now).toISOString() }));
      const check = await store.get(key);
      if (!check) return json(500, { code: "verify" });
      return json(201, { ok: true, count: keys.length + 1 });
    }

    if (req.method === "POST" && path === "/open") {
      if (now < OPEN_AT) return json(423, { code: "locked", openAt: OPEN_AT, serverNow: now });
      const body = await req.json().catch(() => null);
      if (!body || !validId(body.id)) return json(400, { code: "bad_request" });
      const text = await store.get("letter/" + body.id);
      if (!text) return json(404, { code: "not_found" });
      return json(200, { payload: unwrap(text) });
    }

    if (req.method === "GET" && path === "/admin") {
      if (!isAdmin(req)) return json(401, { code: "unauthorized" });
      const keys = await listIds(store);
      return json(200, { count: keys.length, max: MAX, open: now >= OPEN_AT });
    }

    if (req.method === "GET" && path === "/admin/backup") {
      if (!isAdmin(req)) return json(401, { code: "unauthorized" });
      // Each letter stays encrypted with its participant's own key; the admin cannot read them.
      const keys = await listIds(store);
      const letters = [];
      for (const k of keys) {
        const p = unwrap(await store.get(k));
        letters.push({ salt: p.salt, iv: p.iv, ct: p.ct, v: p.v, alg: p.alg, sealedAt: p.sealedAt });
      }
      return json(200, { letters });
    }

    return json(404, { code: "not_found" });
  } catch (e) {
    console.error(e);
    return json(500, { code: "server_error" });
  }
};

export const config = { path: "/api/*" };
