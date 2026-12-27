// Two shared passwords, no accounts.
//
// The browser stretches the password (PBKDF2) and sends only the result. We store
// a SHA-256 of that result, so neither the password nor anything that can be
// replayed as a login is kept. Stretching in the browser also keeps us inside
// Cloudflare's free limit of 10 ms of server time per request.
//
// Stored format: v1.<iterations>.<salt hex>.<sha256 hex>

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const COOKIE = 'shops_session';
export const SESSION_DAYS = 30;
const ROLES = { admin: 'SHOPS_ADMIN_HASH', team: 'SHOPS_TEAM_HASH' };

export const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));

function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function stored(env, role) {
  const m = /^v1\.(\d+)\.([0-9a-f]{32})\.([0-9a-f]{64})$/.exec((env[ROLES[role]] || '').trim());
  return m && { iterations: Number(m[1]), salt: m[2], hash: m[3] };
}

/** What the login page needs to stretch a password. Null until both passwords are set. */
export function loginParams(env) {
  const all = Object.keys(ROLES).map((role) => stored(env, role));
  return all.every(Boolean) ? all.map(({ iterations, salt }) => ({ iterations, salt })) : null;
}

/** Returns 'admin', 'team', 'clash' (both passwords are the same) or null. */
export async function checkPassword(env, proofs) {
  const matches = [];
  for (const [i, role] of Object.keys(ROLES).entries()) {
    const s = stored(env, role);
    const proof = Array.isArray(proofs) ? proofs[i] : '';
    if (s && typeof proof === 'string' && /^[0-9a-f]{64}$/.test(proof) && same(await sha256(proof), s.hash)) matches.push(role);
  }
  return matches.length > 1 ? 'clash' : matches[0] || null;
}

// The signing key is the stored password hash, so changing a password
// immediately ends every session that used the old one.
async function sign(env, role, expires) {
  const s = stored(env, role);
  if (!s) return null;
  const key = await crypto.subtle.importKey('raw', enc.encode(`shops-session:${s.salt}:${s.hash}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${role}.${expires}`)));
}

export async function sessionCookie(env, role, now = Date.now()) {
  const expires = now + SESSION_DAYS * 86400000;
  return `${COOKIE}=${role}.${expires}.${await sign(env, role, expires)}; Path=/shops; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

export const clearCookie = `${COOKIE}=; Path=/shops; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export async function roleOf(request, env, now = Date.now()) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(admin|team)\\.(\\d+)\\.([0-9a-f]{64})(?:;|$)`).exec(request.headers.get('Cookie') || '');
  if (!m || Number(m[2]) < now) return null;
  const expected = await sign(env, m[1], m[2]);
  return expected && same(expected, m[3]) ? m[1] : null;
}

// ---- Wrong-guess limit: 10 tries per 15 minutes from one internet connection ----
export const MAX_TRIES = 10;
const WINDOW = 15 * 60 * 1000;

async function who(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  // One home or store usually has a whole /64 block of IPv6 addresses.
  return sha256(`shops-login:${ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip}`);
}

/** Counts this try first, so many guesses at once can't slip past. False when over the limit. */
export async function allowTry(request, env, now = Date.now()) {
  const row = await env.SHOPS_DB.prepare(
    `INSERT INTO login_attempts (who, count, started_at) VALUES (?1, 1, ?2)
     ON CONFLICT (who) DO UPDATE SET
       count = CASE WHEN started_at < ?3 THEN 1 ELSE count + 1 END,
       started_at = CASE WHEN started_at < ?3 THEN ?2 ELSE started_at END
     RETURNING count`,
  ).bind(await who(request), now, now - WINDOW).first();
  return row.count <= MAX_TRIES;
}

export async function clearTries(request, env, now = Date.now()) {
  await env.SHOPS_DB.prepare('DELETE FROM login_attempts WHERE who = ? OR started_at < ?').bind(await who(request), now - WINDOW).run();
}
