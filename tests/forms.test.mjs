import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { COLUMNS, handleLead, route } from '../server/leads.mjs';

const SITE = 'https://dhcofkansas.com';
function setup({ google = async () => Response.json({ ok: true }), env: extra } = {}) {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  const prepare = (q) => { let a = []; const s = { bind(...v) { a = v; return s; }, run: async () => sql.prepare(q).run(...a), all: async () => ({ results: sql.prepare(q).all(...a) }), first: async () => sql.prepare(q).get(...a) ?? null }; return s; };
  const env = { LEADS_DB: { prepare }, LEADS_WEBHOOK_URL: 'https://google.test/hook', LEADS_WEBHOOK_SECRET: 's', ...extra };
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: init.body instanceof URLSearchParams ? init.body : JSON.parse(init.body) }); return google(calls.length); };
  const send = async (form, data, { origin = SITE, ip = '1.1.1.1' } = {}) => {
    const later = [];
    const res = await handleLead(form, { env, waitUntil: (p) => later.push(p), request: new Request(`${SITE}/api/${form}`, { method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': ip }, body: JSON.stringify(data) }) });
    await Promise.all(later);
    return { status: res.status, ...(await res.json()) };
  };
  return { sql, env, calls, send, rows: () => sql.prepare('SELECT * FROM leads').all() };
}
const lead = (more = {}) => ({ submission_key: randomUUID(), location_id: '1516', inquiry_type: 'fundraiser', name: 'Test Person', organization: 'Test School', email: 'test@example.com', organization_type: 'College', utm_source: 'flyer', utm_medium: 'qr', page_url: `${SITE}/partner?location=1516`, device_type: 'mobile', ...more });

test('a partner request is saved, sent to Google and given an ID', async () => {
  const t = setup();
  const out = await t.send('partner', lead());
  assert.equal(out.status, 200);
  assert.match(out.inquiry_id, /^DHC-\d{4}-000001$/);
  const { body } = t.calls[0];
  assert.equal(body.subject, '[Partner] Fundraiser / Spirit Night – East Wichita – Test School');
  assert.deepEqual(body.to, ['pierce@lcpsa.net']);
  assert.equal(body.row.utm_source, 'flyer');
  assert.equal(body.row.device, 'mobile');
  assert.equal(body.row.status, 'New');
  assert.match(body.row.submitted_at, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
  for (const k of Object.keys(body.row)) assert.ok(COLUMNS.includes(k), `${k} has a column`);
  assert.equal(t.rows()[0].sent, 1);
});

test('if Google is down, the request is kept and sent with the next one', async () => {
  const t = setup({ google: async (n) => (n === 1 ? new Response('oops', { status: 500 }) : Response.json({ ok: true })) });
  assert.equal((await t.send('partner', lead())).status, 200);
  assert.equal(t.rows()[0].sent, 0);
  await t.send('partner', lead());
  assert.deepEqual(t.rows().map((r) => r.sent), [1, 1]);
});

test('sending the same request twice saves it once', async () => {
  const t = setup();
  const data = lead();
  const a = await t.send('partner', data);
  const b = await t.send('partner', data);
  assert.equal(a.inquiry_id, b.inquiry_id);
  assert.equal(t.rows().length, 1);
});

test('the real site refuses requests until Google is connected; the preview marks them as tests', async () => {
  const live = setup({ env: { LEADS_WEBHOOK_URL: '' } });
  const out = await live.send('partner', lead());
  assert.equal(out.status, 503);
  assert.match(out.error, /email/);
  const preview = setup({ env: { LEADS_WEBHOOK_URL: '', LEADS_TEST_MODE: '1' } });
  assert.equal((await preview.send('partner', lead())).test, true);
  assert.equal(preview.rows().length, 1);
});

test('bad input is explained field by field and nothing is saved', async () => {
  const t = setup();
  const out = await t.send('partner', lead({ name: ' ', email: 'nope', organization_type: 'Made up', location_id: 'mars', preferred_date: 'soon' }));
  assert.equal(out.status, 400);
  assert.deepEqual(Object.keys(out.fields).sort(), ['email', 'location_id', 'name', 'organization_type', 'preferred_date']);
  assert.equal((await t.send('partner', lead({ inquiry_type: 'nope' }))).status, 400);
  assert.equal(t.rows().length, 0);
});

test('spam trap, other websites and floods are refused', async () => {
  const t = setup();
  assert.equal((await t.send('partner', lead({ fax_extension: 'x' }))).status, 400);
  assert.equal((await t.send('partner', lead(), { origin: 'https://evil.example' })).status, 403);
  for (let i = 0; i < 10; i++) assert.equal((await t.send('partner', lead())).status, 200);
  assert.equal((await t.send('partner', lead())).status, 429);
  assert.equal((await t.send('partner', lead(), { ip: '2.2.2.2' })).status, 200);
});

test('a database problem gives a clear error, never a false thank-you', async () => {
  const t = setup();
  t.env.LEADS_DB = { prepare() { throw new Error('down'); } };
  const log = console.error; console.error = () => {};
  const out = await t.send('partner', lead());
  console.error = log;
  assert.equal(out.status, 500);
  assert.equal(out.inquiry_id, undefined);
});

test('the contact form works', async () => {
  const t = setup();
  const out = await t.send('contact', { submission_key: randomUUID(), location_id: 'all', topic: 'Guest feedback', name: 'A', email: 'a@b.co', message: 'Hello' });
  assert.equal(out.status, 200);
  assert.equal(t.calls[0].body.subject, '[Contact] Guest feedback – All Kansas locations – A');
});

test('email routing: type first, then store, then default', () => {
  const routing = { default: ['d'], by_type: { real_estate: ['r'], fundraiser: [] } };
  assert.deepEqual(route({ notify_emails: ['s'] }, 'real_estate', routing), ['r']);
  assert.deepEqual(route({ notify_emails: ['s'] }, 'fundraiser', routing), ['s']);
  assert.deepEqual(route({ notify_emails: [] }, 'fundraiser', routing), ['d']);
});
