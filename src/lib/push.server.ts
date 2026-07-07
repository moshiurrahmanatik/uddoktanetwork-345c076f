import { supabaseAdmin } from "@/integrations/supabase/client.server";

// ---------- base64url helpers ----------
function b64uToBytes(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64u(bytes: ArrayBuffer | Uint8Array): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function strToBytes(s: string): Uint8Array { return new TextEncoder().encode(s); }
function concat(...arrs: Uint8Array[]): Uint8Array {
  const total = arrs.reduce((n, a) => n + a.length, 0);
  const out = new Uint8Array(total); let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}

// ---------- VAPID JWT (ES256) ----------
async function importVapidPrivate(): Promise<CryptoKey> {
  const priv = process.env.VAPID_PRIVATE_KEY!;
  const pub = process.env.VAPID_PUBLIC_KEY!;
  const pubBytes = b64uToBytes(pub); // 65 bytes: 0x04 || X(32) || Y(32)
  const jwk: JsonWebKey = {
    kty: "EC", crv: "P-256",
    x: bytesToB64u(pubBytes.slice(1, 33)),
    y: bytesToB64u(pubBytes.slice(33, 65)),
    d: priv,
    ext: true,
  };
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

async function vapidJwt(audience: string): Promise<string> {
  const key = await importVapidPrivate();
  const header = { typ: "JWT", alg: "ES256" };
  const payload = {
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: process.env.VAPID_SUBJECT || "mailto:admin@example.com",
  };
  const signingInput = `${bytesToB64u(strToBytes(JSON.stringify(header)))}.${bytesToB64u(strToBytes(JSON.stringify(payload)))}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, strToBytes(signingInput) as BufferSource);
  return `${signingInput}.${bytesToB64u(sig)}`;
}

// ---------- ECDH + HKDF encryption (aes128gcm per RFC 8291) ----------
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", ikm as BufferSource, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, length * 8);
  return new Uint8Array(bits);
}

async function encryptPayload(payload: string, p256dhB64u: string, authB64u: string) {
  const clientPub = b64uToBytes(p256dhB64u); // 65 bytes raw
  const authSecret = b64uToBytes(authB64u);

  // Generate ephemeral ECDH keypair
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const ephPubJwk = await crypto.subtle.exportKey("jwk", eph.publicKey);
  const ephPubRaw = concat(new Uint8Array([0x04]), b64uToBytes(ephPubJwk.x!), b64uToBytes(ephPubJwk.y!));

  // Import client's raw public
  const clientKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: bytesToB64u(clientPub.slice(1, 33)), y: bytesToB64u(clientPub.slice(33, 65)), ext: true },
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );

  const sharedBits = await crypto.subtle.deriveBits({ name: "ECDH", public: clientKey }, eph.privateKey, 256);
  const ecdhSecret = new Uint8Array(sharedBits);

  const salt = crypto.getRandomValues(new Uint8Array(16));

  // PRK_key = HKDF(auth_secret, ecdhSecret, "WebPush: info\0" || ua_public || as_public, 32)
  const keyInfo = concat(strToBytes("WebPush: info\0"), clientPub, ephPubRaw);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);

  // CEK = HKDF(salt, ikm, "Content-Encoding: aes128gcm\0", 16)
  const cek = await hkdf(salt, ikm, concat(strToBytes("Content-Encoding: aes128gcm\0")), 16);
  // NONCE = HKDF(salt, ikm, "Content-Encoding: nonce\0", 12)
  const nonce = await hkdf(salt, ikm, concat(strToBytes("Content-Encoding: nonce\0")), 12);

  const aesKey = await crypto.subtle.importKey("raw", cek as BufferSource, { name: "AES-GCM" }, false, ["encrypt"]);
  const plaintext = concat(strToBytes(payload), new Uint8Array([0x02])); // padding delimiter + no padding
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, aesKey, plaintext as BufferSource));

  // aes128gcm header: salt(16) || rs(4, big-endian 4096) || idlen(1)=65 || keyid(65 = ephPubRaw)
  const rs = new Uint8Array([0x00, 0x00, 0x10, 0x00]);
  const header = concat(salt, rs, new Uint8Array([65]), ephPubRaw);
  return concat(header, ciphertext);
}

// ---------- Public API ----------
export type PushPayload = { title: string; body: string; url?: string; tag?: string; icon?: string };

export async function sendPushToSubscription(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<{ ok: boolean; status: number; body?: string }> {
  const url = new URL(sub.endpoint);
  const aud = `${url.protocol}//${url.host}`;
  const jwt = await vapidJwt(aud);
  const body = await encryptPayload(JSON.stringify(payload), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      "TTL": "86400",
      "Urgency": "high",
      "Authorization": `vapid t=${jwt}, k=${process.env.VAPID_PUBLIC_KEY}`,
    },
    body: body as BodyInit,
  });
  const text = res.ok ? "" : await res.text().catch(() => "");
  return { ok: res.ok, status: res.status, body: text };
}

export async function loadAdminSubs() {
  const { data } = await supabaseAdmin.rpc("get_admin_push_subs" as any);
  return (data as any[] | null) ?? [];
}

export async function loadUserSubs(userId: string) {
  const { data } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  return data ?? [];
}

export async function loadTargetSubs(target: string, userId?: string) {
  const { data } = await supabaseAdmin.rpc("get_push_subs_for_target" as any, {
    _target: target,
    _user_id: userId ?? null,
  });
  return (data as any[] | null) ?? [];
}

export async function pruneSubscription(id: string) {
  await supabaseAdmin.from("push_subscriptions").delete().eq("id", id);
}

export async function dispatchPush(
  subs: Array<{ id: string; endpoint: string; p256dh: string; auth: string }>,
  payload: PushPayload,
) {
  const results = await Promise.allSettled(
    subs.map(async (s) => {
      const r = await sendPushToSubscription(s, payload);
      if (r.status === 404 || r.status === 410) await pruneSubscription(s.id);
      return r;
    }),
  );
  const ok = results.filter((r) => r.status === "fulfilled" && (r.value as any).ok).length;
  const fail = results.length - ok;
  return { ok, fail, total: results.length };
}
