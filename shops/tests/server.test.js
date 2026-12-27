import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync } from 'node:crypto';
import { handle } from '../server/app.js';
import { hashPassword } from '../set-password.js';
import { cleanJpeg } from '../server/jpeg.js';
import { makeEnv } from './fake-cloudflare.js';

const SITE = 'https://dhcofkansas.com';
const seg = (marker, text) => [0xff, marker, (text.length + 2) >> 8, (text.length + 2) & 255, ...Buffer.from(text)];
const JPEG = Uint8Array.from([0xff, 0xd8, ...seg(0xe0, 'JFIF\0'), ...seg(0xe1, 'Exif\0\0GPS-SECRET'), ...seg(0xe2, 'ICC_PROFILE\0x'), ...seg(0xe2, 'MPF\0HIDDEN'), ...seg(0xfe, 'COMMENT'), ...seg(0xda, 'x'), 1, 2, 0xff, 0, 3, 0xff, 0xd9, ...Buffer.from('TRAILER')]);

function browser(env, ip = '1.1.1.1') {
  let cookie = '';
  const call = async (method, path, data, headers = {}) => {
    const raw = data instanceof Uint8Array;
    const res = await handle(new Request(`${SITE}${path}`, {
      method, body: raw ? data : data && JSON.stringify(data),
      headers: { 'CF-Connecting-IP': ip, ...(method === 'GET' ? {} : { Origin: SITE }), ...(cookie && { Cookie: cookie }), ...headers },
    }), env);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0];
    return res;
  };
  return {
    call, get cookie() { return cookie; }, set cookie(v) { cookie = v; },
    get: (path, headers) => call('GET', path, undefined, headers),
    json: async (method, path, data) => { const r = await call(method, path, data); return { status: r.status, ...(await r.json()) }; },
    login: (password) => {
      const proofs = [env.SHOPS_ADMIN_HASH, env.SHOPS_TEAM_HASH].map((h) => { const [, n, salt] = h.split('.'); return pbkdf2Sync(password, Buffer.from(salt, 'hex'), Number(n), 32, 'sha256').toString('hex'); });
      return call('POST', '/shops/api/login', { proofs });
    },
  };
}

async function setup() {
  const env = makeEnv();
  const admin = browser(env);
  const team = browser(env, '2.2.2.2');
  const out = browser(env, '3.3.3.3');
  assert.equal((await admin.login('admin test password')).status, 200);
  assert.equal((await team.login('team test password')).status, 200);
  const { stores } = await admin.json('POST', '/shops/api/stores', { name: '1516' });
  return { env, admin, team, out, store: stores[0].id };
}

async function draft(admin, store, date = '2026-12-03') {
  const { id } = await admin.json('POST', '/shops/api/shops', { store_id: store, visit_date: date });
  const { scorecard } = await admin.json('GET', `/shops/api/shops/${id}`);
  const answers = Object.fromEntries(scorecard.map((q) => [q.id, { answer: 'yes' }]));
  await admin.json('PUT', `/shops/api/shops/${id}`, { answers, win: 'Warm hello', fix: 'Repeat orders', vimeo_id: '123456789', vimeo_hash: 'ab12cd34ef' });
  const photo = await admin.json('POST', `/shops/api/shops/${id}/photos?kind=food`, JPEG);
  return { id, photo: photo.id };
}

test('logged-out visitors cannot open any page, photo, file or data', async () => {
  const { admin, out, store } = await setup();
  const { id, photo } = await draft(admin, store);
  await admin.json('POST', `/shops/api/shops/${id}/publish`);
  for (const path of ['/shops', '/shops/', `/shops/s/${id}`, `/shops/edit/${id}`, '/shops/new', '/shops/settings', `/shops/photo/${photo}`, '/shops/nothing']) {
    const res = await out.get(path);
    assert.equal(res.status, 401, path);
    const html = await res.text();
    assert.match(html, /Team login/);
    assert.doesNotMatch(html, /1516|Warm hello/);
  }
  for (const path of ['board', `shops/${id}`, 'settings', 'backup.json', 'backup.csv']) assert.equal((await out.get(`/shops/api/${path}`)).status, 401, path);
  for (const file of ['app.js', 'admin.js', 'lib/core.js']) assert.equal((await out.get(`/shops/${file}`)).status, 404, file);
  for (const [m, p] of [['POST', 'shops'], ['PUT', `shops/${id}`], ['DELETE', `shops/${id}`], ['POST', `shops/${id}/publish`], ['POST', 'stores'], ['PUT', 'settings'], ['DELETE', `photos/${photo}`]]) assert.equal((await out.json(m, `/shops/api/${p}`, {})).status, 401, `${m} ${p}`);
});

test('the team login never receives drafts', async () => {
  const { admin, team, store } = await setup();
  const { id, photo } = await draft(admin, store);
  const before = await team.json('GET', '/shops/api/board');
  assert.equal(before.shops.length, 0);
  assert.equal('drafts' in before, false);
  assert.ok(!JSON.stringify(before).includes(id));
  assert.equal((await team.json('GET', `/shops/api/shops/${id}`)).status, 404);
  assert.equal((await team.get(`/shops/photo/${photo}`)).status, 404);
  assert.equal((await admin.json('GET', '/shops/api/board')).drafts.length, 1);

  assert.equal((await admin.json('POST', `/shops/api/shops/${id}/publish`)).status, 200);
  assert.equal((await team.json('GET', '/shops/api/board')).shops[0].score, 100);
  assert.equal((await team.json('GET', `/shops/api/shops/${id}`)).win, 'Warm hello');
  assert.equal((await team.get(`/shops/photo/${photo}`)).status, 200);

  await admin.json('POST', `/shops/api/shops/${id}/unpublish`);
  assert.equal((await team.json('GET', '/shops/api/board')).shops.length, 0);
  assert.equal((await team.get(`/shops/photo/${photo}`, { 'If-None-Match': `"${photo}"` })).status, 404);
});

test('the team login cannot change anything or open admin screens', async () => {
  const { admin, team, store } = await setup();
  const { id, photo } = await draft(admin, store);
  await admin.json('POST', `/shops/api/shops/${id}/publish`);
  for (const [m, p] of [['POST', 'shops'], ['PUT', `shops/${id}`], ['DELETE', `shops/${id}`], ['POST', `shops/${id}/publish`], ['POST', `shops/${id}/unpublish`], ['POST', `shops/${id}/photos?kind=food`], ['DELETE', `photos/${photo}`], ['POST', 'stores'], ['PUT', 'stores/1'], ['DELETE', 'stores/1'], ['GET', 'settings'], ['PUT', 'settings'], ['GET', 'backup.json'], ['GET', 'backup.csv']]) {
    assert.equal((await team.call(m, `/shops/api/${p}`, m === 'GET' ? undefined : {})).status, 403, `${m} ${p}`);
  }
  for (const p of ['new', 'settings', `edit/${id}`, 'admin.js']) assert.equal((await team.get(`/shops/${p}`)).status, 404, p);
  for (const p of ['', '/app.js', '/lib/core.js', `/s/${id}`]) assert.equal((await team.get(`/shops${p}`)).status, 200, p);
});

test('server code, tests and README are never served, even to the admin', async () => {
  const { admin } = await setup();
  for (const p of ['schema.sql', 'README.md', 'server/app.js', 'tests/server.test.js', 'set-password.js', 'package.json']) assert.equal((await admin.get(`/shops/${p}`)).status, 404, p);
});

test('changing a password logs out only the people who used it', async () => {
  const { env, admin, team } = await setup();
  env.SHOPS_TEAM_HASH = hashPassword('a brand new team password', undefined, 1000);
  assert.equal((await team.get('/shops/api/board')).status, 401);
  assert.equal((await admin.get('/shops/api/board')).status, 200);
  assert.equal((await team.login('team test password')).status, 401);
  assert.equal((await team.login('a brand new team password')).status, 200);
});

test('logins last 30 days and cannot be forged', async (t) => {
  const { team } = await setup();
  const good = team.cookie;
  team.cookie = good.replace('team.', 'admin.');
  assert.equal((await team.get('/shops/api/board')).status, 401);
  team.cookie = good.replace(/\.(\d+)\./, (_, n) => `.${Number(n) + 1000}.`);
  assert.equal((await team.get('/shops/api/board')).status, 401);
  team.cookie = good;
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 29 * 86400000 });
  assert.equal((await team.get('/shops/api/board')).status, 200);
  t.mock.timers.tick(2 * 86400000);
  assert.equal((await team.get('/shops/api/board')).status, 401);
});

test('repeated wrong guesses are blocked, for that connection only', async (t) => {
  const { env } = await setup();
  const thief = browser(env, '9.9.9.9');
  for (let i = 0; i < 10; i++) assert.equal((await thief.login(`wrong ${i}`)).status, 401);
  assert.equal((await thief.login('admin test password')).status, 429);
  assert.equal((await browser(env, '8.8.8.8').login('team test password')).status, 200);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 16 * 60000 });
  assert.equal((await thief.login('team test password')).status, 200);
});

test('a stored hash cannot be used to log in, and matching passwords are refused', async () => {
  const env = makeEnv();
  const hash = env.SHOPS_ADMIN_HASH.split('.')[3];
  assert.equal((await browser(env).json('POST', '/shops/api/login', { proofs: [hash, hash] })).status, 401);
  const same = makeEnv({ admin: 'same password here', team: 'same password here' });
  assert.equal((await browser(same).login('same password here')).status, 503);
});

test('changes from other websites are refused', async () => {
  const { admin } = await setup();
  assert.equal((await admin.call('POST', '/shops/api/stores', { name: 'x' }, { Origin: 'https://evil.example' })).status, 403);
});

test('every response stays out of search engines', async () => {
  const { admin, out } = await setup();
  for (const res of [await out.get('/shops'), await admin.get('/shops'), await admin.get('/shops/api/board'), await admin.get('/shops/zzz')]) assert.match(res.headers.get('X-Robots-Tag'), /noindex/);
});

test('location and hidden data are removed from photos', async () => {
  const { env, admin, store } = await setup();
  const { id, photo } = await draft(admin, store);
  const saved = Buffer.from(env.SHOPS_PHOTOS.files.get(photo)).toString('latin1');
  for (const secret of ['GPS-SECRET', 'HIDDEN', 'COMMENT', 'TRAILER']) assert.ok(!saved.includes(secret), secret);
  assert.ok(saved.includes('ICC_PROFILE'));
  assert.equal(cleanJpeg(Buffer.from('<html>not a photo</html>')), null);
  assert.equal((await admin.json('POST', `/shops/api/shops/${id}/photos?kind=food`, new Uint8Array([1, 2, 3, 4]))).status, 400);
});

test('editing the questions does not change past scores', async () => {
  const { admin, store } = await setup();
  const { id } = await draft(admin, store);
  await admin.json('PUT', `/shops/api/shops/${id}`, { answers: { q2: { answer: 'no', comment: 'Seemed rushed' } } });
  await admin.json('POST', `/shops/api/shops/${id}/publish`);
  assert.equal((await admin.json('PUT', '/shops/api/settings', { questions: [{ section: 'video', double: false, text: 'Only one now?' }] })).status, 200);
  const old = await admin.json('GET', `/shops/api/shops/${id}`);
  assert.equal(old.score, 87);
  assert.equal(old.scorecard.length, 12);
  await admin.json('PUT', `/shops/api/shops/${id}`, { win: 'New win' });
  assert.equal((await admin.json('GET', `/shops/api/shops/${id}`)).score, 87);
  const next = await admin.json('POST', '/shops/api/shops', { store_id: store, visit_date: '2026-12-20' });
  assert.equal((await admin.json('GET', `/shops/api/shops/${next.id}`)).scorecard.length, 1);
});

test('week labels: automatic, second shop, custom, and no hint of drafts', async () => {
  const { admin, store } = await setup();
  const label = async (id) => (await admin.json('GET', `/shops/api/shops/${id}`)).week_label;
  const a = await draft(admin, store, '2026-12-03');
  const b = await draft(admin, store, '2026-12-05');
  assert.equal(await label(b.id), 'December Week 1, Shop 2');
  await admin.json('POST', `/shops/api/shops/${b.id}/publish`);
  assert.equal(await label(b.id), 'December Week 1');
  await admin.json('POST', `/shops/api/shops/${a.id}/publish`);
  assert.equal(await label(a.id), 'December Week 1, Shop 2');
  await admin.json('PUT', `/shops/api/shops/${a.id}`, { visit_date: '2026-12-29' });
  assert.equal(await label(a.id), 'December Week 5');
  await admin.json('PUT', `/shops/api/shops/${a.id}`, { week_label: 'Holiday shop' });
  await admin.json('PUT', `/shops/api/shops/${a.id}`, { visit_date: '2026-12-10' });
  assert.equal(await label(a.id), 'Holiday shop');
  await admin.json('PUT', `/shops/api/shops/${a.id}`, { week_label: '' });
  assert.equal(await label(a.id), 'December Week 2');
});

test('an unfinished shop cannot be published', async () => {
  const { admin, store } = await setup();
  const { id } = await admin.json('POST', '/shops/api/shops', { store_id: store, visit_date: '2026-12-03' });
  const res = await admin.json('POST', `/shops/api/shops/${id}/publish`);
  assert.equal(res.status, 400);
  assert.match(res.error, /12 unanswered questions, one win, one fix/);
});

test('deleting a shop removes its photos', async () => {
  const { env, admin, store } = await setup();
  const { id } = await draft(admin, store);
  assert.equal(env.SHOPS_PHOTOS.files.size, 1);
  await admin.json('DELETE', `/shops/api/shops/${id}`);
  assert.equal(env.SHOPS_PHOTOS.files.size, 0);
  assert.equal((await admin.json('GET', `/shops/api/shops/${id}`)).status, 404);
});

test('backups hold every shop, and typed text cannot run as a formula', async () => {
  const { admin, store } = await setup();
  const { id } = await draft(admin, store);
  await admin.json('PUT', `/shops/api/shops/${id}`, { win: '=HYPERLINK("x")' });
  const full = await admin.json('GET', '/shops/api/backup.json');
  assert.equal(full.shops[0].scorecard.length, 12);
  assert.equal(full.photos.length, 1);
  const csv = await (await admin.get('/shops/api/backup.csv')).text();
  assert.equal(csv.trim().split('\r\n').length, 13);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
});

test('stores with shops can be hidden but not deleted; cutoffs are checked', async () => {
  const { admin, store } = await setup();
  await draft(admin, store);
  assert.equal((await admin.json('DELETE', `/shops/api/stores/${store}`)).status, 400);
  assert.equal((await admin.json('PUT', `/shops/api/stores/${store}`, { name: '1516', active: false })).stores[0].active, false);
  assert.equal((await admin.json('PUT', '/shops/api/settings', { cutoffs: { green: 70, yellow: 80 } })).status, 400);
  assert.equal((await admin.json('PUT', '/shops/api/settings', { cutoffs: { green: 95, yellow: 80 } })).status, 200);
  assert.deepEqual((await admin.json('GET', '/shops/api/board')).cutoffs, { green: 95, yellow: 80 });
});
