// The private mystery shop pages. Bindings: SHOPS_DB (D1), SHOPS_PHOTOS (R2), ASSETS (site files).
import { allowTry, checkPassword, clearCookie, clearTries, loginParams, roleOf, sessionCookie } from './auth.js';
import { cleanJpeg } from './jpeg.js';
import { appPage, loginPage, messagePage } from './pages.js';
import {
  ANSWERS, DEFAULT_CUTOFFS, DEFAULT_QUESTIONS, SECTIONS, isDate, missingToPublish, scoreOf, weekLabel,
} from '../lib/core.js';

const MAX_JSON = 200_000;
const MAX_PHOTO = 4_000_000;
const MAX_PHOTOS = 20;

// Files under /shops, and who may load them. Anything not listed is "not found".
const FILES = {
  'app.css': 'anyone', 'login.js': 'anyone',
  'app.js': 'team', 'lib/core.js': 'team', 'admin.js': 'admin',
};

const HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  // Vimeo checks which site is asking, so the site name (never the page) must be sent.
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob:; connect-src 'self'; frame-src https://player.vimeo.com; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const need = (ok, message, status = 400) => { if (!ok) throw new Problem(status, message); };
const notFound = () => new Problem(404, 'Not found.');

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const page = (html, status = 200) =>
  new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function handle(request, env) {
  let response;
  try {
    response = await route(request, env);
  } catch (error) {
    if (!(error instanceof Problem)) console.error(error);
    const problem = error instanceof Problem ? error : new Problem(500, 'Something went wrong. Please try again.');
    response = new URL(request.url).pathname.startsWith('/shops/api/')
      ? json({ error: problem.message }, problem.status)
      : page(messagePage(problem.message), problem.status);
  }
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(HEADERS)) out.headers.set(name, value);
  return out;
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/shops\/?/, '').replace(/\/$/, '');
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  need(method === 'GET' || request.headers.get('Origin') === url.origin, 'That request did not come from this site.', 403);

  if (path === 'api/login' && method === 'POST') return login(request, env);
  if (path === 'api/logout' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie });

  const role = await roleOf(request, env);

  if (Object.hasOwn(FILES, path)) {
    const allowed = FILES[path];
    need(allowed === 'anyone' || role === 'admin' || role === allowed, 'Not found.', 404);
    const file = await env.ASSETS.fetch(new Request(`${url.origin}/shops/${path}`, { headers: conditional(request) }));
    const out = new Response(file.body, file);
    out.headers.set('Cache-Control', 'private, no-cache');
    return out;
  }

  if (path.startsWith('api/')) {
    need(role, 'Please log in again.', 401);
    return api(request, env, role, method, path.slice(4));
  }

  need(method === 'GET', 'Not found.', 404);
  if (!role) return page(loginPage(loginParams(env)), 401);

  if (/^photo\/[0-9a-f]{32}$/.test(path)) return photo(request, env, role, path.slice(6));
  const adminPage = path === 'new' || path === 'settings' || /^edit\/[0-9a-f]{32}$/.test(path);
  if (path === '' || /^s\/[0-9a-f]{32}$/.test(path) || (adminPage && role === 'admin')) return page(appPage(role));
  throw notFound();
}

function conditional(request) {
  const tag = request.headers.get('If-None-Match');
  return tag ? { 'If-None-Match': tag } : {};
}

async function login(request, env) {
  need(loginParams(env), 'The passwords have not been set up yet.', 503);
  need(await allowTry(request, env), 'Too many wrong tries. Wait 15 minutes, then try again.', 429);
  const role = await checkPassword(env, (await body(request)).proofs);
  need(role !== 'clash', 'The admin and team passwords are the same. Change one of them.', 503);
  need(role, 'That password is not right.', 401);
  await clearTries(request, env);
  return json({ ok: true }, 200, { 'Set-Cookie': await sessionCookie(env, role) });
}

async function body(request) {
  const text = await request.text();
  need(text.length <= MAX_JSON, 'That is too much to save at once.', 413);
  try {
    const data = JSON.parse(text);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* handled below */ }
  throw new Problem(400, 'That request could not be read.');
}

// ---------------------------------------------------------------- API

async function api(request, env, role, method, path) {
  const db = env.SHOPS_DB;
  const [area, id, action] = path.split('/');

  // View only: everything the team login can reach.
  if (method === 'GET' && path === 'board') return json(await board(db, role));
  if (method === 'GET' && area === 'shops' && id && !action) return json(await fullShop(db, id, role));

  need(role === 'admin', 'Only the admin can do that.', 403);

  if (area === 'shops') {
    if (method === 'POST' && !id) return json(await createShop(db, await body(request)), 201);
    if (method === 'PUT' && id && !action) return json(await updateShop(db, id, await body(request)));
    if (method === 'DELETE' && id && !action) return json(await deleteShop(env, id));
    if (method === 'POST' && action === 'publish') return json(await publish(db, id));
    if (method === 'POST' && action === 'unpublish') return json(await unpublish(db, id));
    if (method === 'POST' && action === 'photos') return json(await addPhoto(request, env, id), 201);
  }
  if (area === 'photos' && method === 'DELETE' && id) return json(await deletePhoto(env, id));
  if (area === 'stores') {
    if (method === 'POST' && !id) return json(await saveStore(db, null, await body(request)), 201);
    if (method === 'PUT' && id) return json(await saveStore(db, Number(id), await body(request)));
    if (method === 'DELETE' && id) return json(await deleteStore(db, Number(id)));
  }
  if (path === 'settings') {
    if (method === 'GET') return json({ cutoffs: await setting(db, 'cutoffs', DEFAULT_CUTOFFS), questions: await setting(db, 'questions', DEFAULT_QUESTIONS) });
    if (method === 'PUT') return json(await saveSettings(db, await body(request)));
  }
  if (method === 'GET' && path === 'backup.json') return backupJson(db);
  if (method === 'GET' && path === 'backup.csv') return backupCsv(db);
  throw notFound();
}

export function chicagoToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

async function setting(db, key, fallback) {
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row ? JSON.parse(row.value) : fallback;
}

async function listStores(db) {
  const { results } = await db.prepare('SELECT id, name, active FROM stores').all();
  return results
    .map((s) => ({ ...s, active: Boolean(s.active) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

async function board(db, role) {
  const rows = async (status) => (await db.prepare(
    `SELECT s.id, s.store_id, st.name AS store, s.visit_date, s.week_label, s.score
     FROM shops s JOIN stores st ON st.id = s.store_id
     WHERE s.status = ? ORDER BY s.visit_date DESC, s.created_at DESC`,
  ).bind(status).all()).results;
  const [stores, cutoffs, shops, drafts] = await Promise.all([
    listStores(db), setting(db, 'cutoffs', DEFAULT_CUTOFFS), rows('published'), role === 'admin' ? rows('draft') : [],
  ]);
  const out = { today: chicagoToday(), cutoffs, stores, shops };
  if (role === 'admin') out.drafts = drafts;
  return out;
}

const readShop = async (db, id) => {
  const row = await db.prepare('SELECT s.*, st.name AS store FROM shops s JOIN stores st ON st.id = s.store_id WHERE s.id = ?').bind(id).first();
  if (!row) throw notFound();
  return { ...row, scorecard: JSON.parse(row.scorecard) };
};

async function fullShop(db, id, role) {
  const shop = await readShop(db, id);
  // The team gets the same answer for a draft as for a shop that doesn't exist.
  if (role !== 'admin' && shop.status !== 'published') throw notFound();
  const { results } = await db.prepare('SELECT id, kind FROM photos WHERE shop_id = ? ORDER BY created_at, rowid').bind(id).all();
  const out = {
    id: shop.id, store: shop.store, visit_date: shop.visit_date, week_label: shop.week_label, score: shop.score,
    vimeo_id: shop.vimeo_id, vimeo_hash: shop.vimeo_hash, win: shop.win, fix: shop.fix, scorecard: shop.scorecard,
    photos: results, cutoffs: await setting(db, 'cutoffs', DEFAULT_CUTOFFS),
  };
  if (role === 'admin') Object.assign(out, { status: shop.status, store_id: shop.store_id, week_custom: Boolean(shop.week_custom) });
  return out;
}

// ---------------------------------------------------------------- Shops

const newId = () => crypto.randomUUID().replaceAll('-', '');
const now = () => new Date().toISOString();
const text = (value, max, name) => {
  need(typeof value === 'string' && value.length <= max, `${name} is too long.`);
  return value;
};

async function autoLabel(db, shop, publishedOnly) {
  const { results } = await db.prepare(
    `SELECT week_label FROM shops WHERE store_id = ? AND substr(visit_date, 1, 7) = ? AND id <> ? ${publishedOnly ? "AND status = 'published'" : ''}`,
  ).bind(shop.store_id, shop.visit_date.slice(0, 7), shop.id).all();
  return weekLabel(shop.visit_date, results.map((r) => r.week_label));
}

async function needStore(db, storeId) {
  need(Number.isInteger(storeId) && await db.prepare('SELECT 1 AS ok FROM stores WHERE id = ?').bind(storeId).first(), 'Pick a store.');
}

async function createShop(db, data) {
  await needStore(db, data.store_id);
  need(isDate(data.visit_date), 'Pick the visit date.');
  const shop = { id: newId(), store_id: data.store_id, visit_date: data.visit_date };
  const scorecard = (await setting(db, 'questions', DEFAULT_QUESTIONS)).map((q) => ({ ...q, answer: null, comment: '' }));
  await db.prepare('INSERT INTO shops (id, store_id, visit_date, week_label, scorecard, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(shop.id, shop.store_id, shop.visit_date, await autoLabel(db, shop, false), JSON.stringify(scorecard), now(), now()).run();
  return { id: shop.id };
}

async function updateShop(db, id, data) {
  const shop = await readShop(db, id);
  const before = `${shop.store_id} ${shop.visit_date}`;
  if ('store_id' in data) { await needStore(db, data.store_id); shop.store_id = data.store_id; }
  if ('visit_date' in data) { need(isDate(data.visit_date), 'Pick the visit date.'); shop.visit_date = data.visit_date; }
  if ('win' in data) shop.win = text(data.win, 1000, 'The win');
  if ('fix' in data) shop.fix = text(data.fix, 1000, 'The fix');
  if ('vimeo_id' in data || 'vimeo_hash' in data) {
    const { vimeo_id = '', vimeo_hash = '' } = data;
    need(/^(\d{5,20})?$/.test(vimeo_id) && /^([0-9a-z]{6,40})?$/i.test(vimeo_hash), 'That Vimeo link does not look right.');
    Object.assign(shop, { vimeo_id, vimeo_hash });
  }
  if ('answers' in data) {
    need(data.answers && typeof data.answers === 'object', 'Those answers could not be read.');
    for (const [qid, change] of Object.entries(data.answers)) {
      const q = shop.scorecard.find((item) => item.id === qid);
      need(q && change && typeof change === 'object', 'That question is not on this scorecard.');
      if ('answer' in change) { need(change.answer === null || Object.hasOwn(ANSWERS, change.answer), 'Pick Yes, No, or N/A.'); q.answer = change.answer; }
      if ('comment' in change) q.comment = text(change.comment, 1000, 'A comment');
    }
  }
  if ('week_label' in data) {
    // An empty label means "go back to the automatic one".
    const label = text(data.week_label, 60, 'The week label').trim();
    shop.week_custom = label ? 1 : 0;
    shop.week_label = label;
  }
  const moved = before !== `${shop.store_id} ${shop.visit_date}`;
  if (!shop.week_custom && (moved || !shop.week_label)) shop.week_label = await autoLabel(db, shop, shop.status === 'published');
  if (shop.status === 'published') {
    const missing = missingToPublish(shop);
    need(!missing.length, `Still needed: ${missing.join(', ')}.`);
  }
  shop.score = scoreOf(shop.scorecard);
  await db.prepare(
    `UPDATE shops SET store_id = ?, visit_date = ?, week_label = ?, week_custom = ?, vimeo_id = ?, vimeo_hash = ?,
     scorecard = ?, score = ?, win = ?, fix = ?, updated_at = ? WHERE id = ?`,
  ).bind(shop.store_id, shop.visit_date, shop.week_label, shop.week_custom, shop.vimeo_id, shop.vimeo_hash,
    JSON.stringify(shop.scorecard), shop.score, shop.win, shop.fix, now(), id).run();
  return { ok: true, week_label: shop.week_label, week_custom: Boolean(shop.week_custom), score: shop.score };
}

async function publish(db, id) {
  const shop = await readShop(db, id);
  if (shop.status !== 'published') {
    const missing = missingToPublish(shop);
    need(!missing.length, `Still needed: ${missing.join(', ')}.`);
    // Number against published shops only, so "Shop 2" never hints at an unpublished draft.
    if (!shop.week_custom) shop.week_label = await autoLabel(db, shop, true);
    await db.prepare("UPDATE shops SET status = 'published', week_label = ?, updated_at = ? WHERE id = ?").bind(shop.week_label, now(), id).run();
  }
  return { ok: true, store: shop.store, week_label: shop.week_label, score: shop.score, win: shop.win, fix: shop.fix };
}

async function unpublish(db, id) {
  await readShop(db, id);
  await db.prepare("UPDATE shops SET status = 'draft', updated_at = ? WHERE id = ?").bind(now(), id).run();
  return { ok: true };
}

async function deleteShop(env, id) {
  const db = env.SHOPS_DB;
  await readShop(db, id);
  const { results } = await db.prepare('SELECT id FROM photos WHERE shop_id = ?').bind(id).all();
  if (results.length) await env.SHOPS_PHOTOS.delete(results.map((p) => p.id));
  await db.batch([
    db.prepare('DELETE FROM photos WHERE shop_id = ?').bind(id),
    db.prepare('DELETE FROM shops WHERE id = ?').bind(id),
  ]);
  return { ok: true };
}

// ---------------------------------------------------------------- Photos

async function addPhoto(request, env, shopId) {
  const db = env.SHOPS_DB;
  await readShop(db, shopId);
  const kind = new URL(request.url).searchParams.get('kind');
  need(kind === 'food' || kind === 'bathroom', 'Pick food or bathroom.');
  need(Number(request.headers.get('Content-Length') || 0) <= MAX_PHOTO, 'That photo is too large.', 413);
  const raw = new Uint8Array(await request.arrayBuffer());
  need(raw.length <= MAX_PHOTO, 'That photo is too large.', 413);
  const clean = cleanJpeg(raw);
  need(clean, 'That file is not a photo we can use.');
  const { n } = await db.prepare('SELECT COUNT(*) AS n FROM photos WHERE shop_id = ? AND kind = ?').bind(shopId, kind).first();
  need(n < MAX_PHOTOS, `That is the most ${kind} photos one shop can have (${MAX_PHOTOS}).`);
  const id = newId();
  await env.SHOPS_PHOTOS.put(id, clean, { httpMetadata: { contentType: 'image/jpeg' } });
  await db.prepare('INSERT INTO photos (id, shop_id, kind, created_at) VALUES (?, ?, ?, ?)').bind(id, shopId, kind, now()).run();
  return { id, kind };
}

async function deletePhoto(env, id) {
  await env.SHOPS_DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
  await env.SHOPS_PHOTOS.delete(id);
  return { ok: true };
}

async function photo(request, env, role, id) {
  const row = await env.SHOPS_DB.prepare('SELECT s.status FROM photos p JOIN shops s ON s.id = p.shop_id WHERE p.id = ?').bind(id).first();
  if (!row || (role !== 'admin' && row.status !== 'published')) throw notFound();
  // "no-cache" makes the browser ask every time, so the login is always checked.
  const headers = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache', ETag: `"${id}"` };
  if (request.headers.get('If-None-Match') === headers.ETag) return new Response(null, { status: 304, headers });
  const object = await env.SHOPS_PHOTOS.get(id);
  if (!object) throw notFound();
  return new Response(object.body, { headers });
}

// ---------------------------------------------------------------- Stores and settings

async function saveStore(db, id, data) {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  need(name && name.length <= 40, 'Type a store name or number.');
  const twin = await db.prepare('SELECT id FROM stores WHERE name = ? COLLATE NOCASE').bind(name).first();
  need(!twin || twin.id === id, 'That store is already on the list.');
  if (id === null) await db.prepare('INSERT INTO stores (name) VALUES (?)').bind(name).run();
  else await db.prepare('UPDATE stores SET name = ?, active = ? WHERE id = ?').bind(name, data.active === false ? 0 : 1, id).run();
  return { stores: await listStores(db) };
}

async function deleteStore(db, id) {
  need(!await db.prepare('SELECT 1 AS ok FROM shops WHERE store_id = ? LIMIT 1').bind(id).first(), 'This store has shops, so it can be hidden but not deleted.');
  await db.prepare('DELETE FROM stores WHERE id = ?').bind(id).run();
  return { stores: await listStores(db) };
}

async function saveSettings(db, data) {
  const save = (key, value) => db.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = ?2').bind(key, JSON.stringify(value)).run();
  if ('cutoffs' in data) {
    const { green, yellow } = data.cutoffs || {};
    need(Number.isInteger(green) && Number.isInteger(yellow) && yellow > 0 && green > yellow && green <= 100, 'Green must be higher than yellow, and both between 1 and 100.');
    await save('cutoffs', { green, yellow });
  }
  if ('questions' in data) {
    need(Array.isArray(data.questions) && data.questions.length > 0 && data.questions.length <= 50, 'Keep between 1 and 50 questions.');
    const used = new Set();
    const questions = data.questions.map((q) => {
      const words = typeof q?.text === 'string' ? q.text.trim() : '';
      need(words && words.length <= 200, 'Every question needs some text.');
      need(Object.hasOwn(SECTIONS, q.section), 'Pick a section for every question.');
      const id = typeof q.id === 'string' && /^[a-z0-9]{1,40}$/.test(q.id) && !used.has(q.id) ? q.id : newId();
      used.add(id);
      return { id, section: q.section, double: q.double === true, text: words };
    });
    await save('questions', questions);
  }
  return { ok: true };
}

// ---------------------------------------------------------------- Backup

async function everything(db) {
  const { results } = await db.prepare('SELECT s.*, st.name AS store FROM shops s JOIN stores st ON st.id = s.store_id ORDER BY s.visit_date, s.created_at').all();
  return results.map((s) => ({ ...s, scorecard: JSON.parse(s.scorecard) }));
}

const download = (content, type, ext) => new Response(content, {
  headers: { 'Content-Type': `${type}; charset=utf-8`, 'Content-Disposition': `attachment; filename="mystery-shops-${chicagoToday()}.${ext}"`, 'Cache-Control': 'no-store' },
});

async function backupJson(db) {
  const photos = (await db.prepare('SELECT * FROM photos ORDER BY created_at').all()).results;
  const data = {
    made_at: now(), stores: await listStores(db), shops: await everything(db), photos,
    cutoffs: await setting(db, 'cutoffs', DEFAULT_CUTOFFS), questions: await setting(db, 'questions', DEFAULT_QUESTIONS),
  };
  return download(JSON.stringify(data, null, 2), 'application/json', 'json');
}

async function backupCsv(db) {
  // A leading apostrophe stops spreadsheets from running typed text as a formula.
  const cell = (v) => `"${String(v ?? '').replace(/^(?=[=+\-@\t\r])/, "'").replaceAll('"', '""')}"`;
  const rows = [['Store', 'Visit date', 'Week', 'Status', 'Score', 'Win', 'Fix', 'Video', 'Question', 'Points', 'Answer', 'Comment']];
  for (const s of await everything(db)) {
    const video = s.vimeo_id ? `https://vimeo.com/${s.vimeo_id}${s.vimeo_hash ? `/${s.vimeo_hash}` : ''}` : '';
    for (const q of s.scorecard) {
      rows.push([s.store, s.visit_date, s.week_label, s.status, s.score, s.win, s.fix, video, q.text, q.double ? 2 : 1, ANSWERS[q.answer] || '', q.comment]);
    }
  }
  return download(`\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`, 'text/csv', 'csv');
}
