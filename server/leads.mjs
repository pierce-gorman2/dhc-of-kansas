// Receives the partner and contact forms: check, save to the database, then email it.
import { locations, partner, site } from './data.mjs'; // written by build.mjs

export const CONTACT_TOPICS = ['General question', 'Guest feedback', 'Media inquiry', 'Vendor', 'Other'];
const SOURCE = ['page_url', 'landing_page', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid'];
const MAX_PER_HOUR = 10;
const MAX_TRIES = 25;
const FALLBACK = `Please email ${site.routing.default[0]} instead.`;

const COMMON = [
  { name: 'name', type: 'text', required: true }, { name: 'organization', type: 'text', required: true },
  { name: 'email', type: 'email', required: true }, { name: 'phone', type: 'tel' },
  { name: 'contact_method', type: 'select', options: partner.contact_methods },
];
const CONTACT = [
  { name: 'topic', type: 'select', required: true, options: CONTACT_TOPICS }, { name: 'name', type: 'text', required: true },
  { name: 'email', type: 'email', required: true }, { name: 'phone', type: 'tel' }, { name: 'message', type: 'textarea', required: true },
];

/** Names shown in the email, in order. Form questions use the label people saw. */
const LABELS = Object.fromEntries([
  ['inquiry_id', 'Inquiry ID'], ['submitted_at', 'Sent (Central time)'], ['location_name', 'Location'], ['type_label', 'Request'],
  ['name', 'Name'], ['organization', 'Organization'], ['email', 'Email'], ['phone', 'Phone'], ['contact_method', 'Best way to reach them'],
  ...partner.types.flatMap((t) => t.fields.map((f) => [f.name, f.label])), ['message', 'Message'],
]);
const SOURCE_LABELS = { landing_page: 'First page they saw', referrer: 'Came from', utm_source: 'Source tag', utm_medium: 'Medium tag', utm_campaign: 'Campaign tag', utm_content: 'Content tag', utm_term: 'Term tag', device: 'Device' };
export function emailText(row) {
  const lines = (labels) => Object.entries(labels).filter(([k]) => row[k]).map(([k, label]) => `${label}: ${row[k]}`).join('\n');
  return `${lines(LABELS)}\n\nHow they found you\n${lines(SOURCE_LABELS)}\n\nReply to this email to answer ${row.name}.`;
}

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });

const central = (date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
};
export const inquiryId = (year, id) => `DHC-${year}-${String(id).padStart(6, '0')}`;

export function findLocation(id) {
  if (id === 'all') return { id: 'all', name: 'All Kansas locations', notify_emails: [] };
  return locations.find((l) => l.id === id && l.partner_enabled);
}

/** Who gets the email: the inbox for that type if one is set, else the store's, else the default. */
export function route(location, type, routing = site.routing) {
  const byType = routing.by_type[type] || [];
  if (byType.length) return byType;
  return location.notify_emails.length ? location.notify_emails : routing.default;
}

export function validate(fields, input) {
  const values = {};
  const errors = {};
  for (const f of fields) {
    if (f.type === 'select' && !f.options.length) continue;
    const value = typeof input[f.name] === 'string' ? input[f.name].trim() : '';
    if (!value) { if (f.required) errors[f.name] = 'Please fill this in.'; continue; }
    const max = f.type === 'textarea' ? 4000 : 300;
    if (value.length > max) errors[f.name] = 'This is too long.';
    else if (f.type === 'select' && !f.options.includes(value)) errors[f.name] = 'Please choose one from the list.';
    else if (f.type === 'email' && !/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:".]{2,}$/.test(value)) errors[f.name] = 'Please enter a full email, like name@example.com.';
    else if (f.type === 'number' && !/^\d{1,9}$/.test(value)) errors[f.name] = 'Please enter a whole number.';
    else if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) errors[f.name] = 'Please check this date.';
    else if (f.type === 'time' && !/^\d{2}:\d{2}$/.test(value)) errors[f.name] = 'Please check this time.';
    else if (f.type === 'url' && !/^https?:\/\/\S+$/i.test(value)) errors[f.name] = 'Please enter a full link, starting with https://.';
    values[f.name] = value;
  }
  return { values, errors };
}

async function tooMany(request, db) {
  const bytes = new TextEncoder().encode(`dhc-leads ${request.headers.get('CF-Connecting-IP') || 'local'}`);
  const who = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  const now = Date.now();
  await db.prepare('DELETE FROM lead_rate WHERE started_at < ?').bind(now - 3600_000).run();
  const row = await db.prepare('INSERT INTO lead_rate (who, count, started_at) VALUES (?1, 1, ?2) ON CONFLICT (who) DO UPDATE SET count = count + 1 RETURNING count').bind(who, now).first();
  return row.count > MAX_PER_HOUR;
}

async function humanCheck(request, env, token) {
  if (!env.TURNSTILE_SECRET) return true;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token || ''), remoteip: request.headers.get('CF-Connecting-IP') || '' });
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  return (await res.json()).success === true;
}

/** Emails one saved request through the private mailer. It stays marked unsent until the mailer confirms. */
async function deliver(env, lead) {
  const db = env.LEADS_DB;
  await db.prepare('UPDATE leads SET tries = tries + 1 WHERE id = ?').bind(lead.id).run();
  try {
    const row = { inquiry_id: inquiryId(lead.year, lead.id), ...JSON.parse(lead.data) };
    const res = await env.MAILER.fetch('https://mailer/', { method: 'POST', body: JSON.stringify({ to: JSON.parse(lead.notify), replyTo: row.email, subject: lead.subject, text: emailText(row) }) });
    const out = await res.json();
    if (!out.ok) throw new Error(out.error || 'The email was not confirmed');
    await db.prepare("UPDATE leads SET sent = 1, last_error = '' WHERE id = ?").bind(lead.id).run();
  } catch (e) {
    console.error('Lead not delivered yet', lead.id, e.message);
    await db.prepare('UPDATE leads SET last_error = ? WHERE id = ?').bind(String(e.message).slice(0, 300), lead.id).run();
  }
}
/** Sends the new request, then retries a few older ones that did not get through. */
async function deliverAll(env, lead) {
  await deliver(env, lead);
  const { results } = await env.LEADS_DB.prepare('SELECT * FROM leads WHERE sent = 0 AND id <> ? AND tries < ? ORDER BY tries, id LIMIT 3').bind(lead.id, MAX_TRIES).all();
  for (const old of results) await deliver(env, old);
}

export async function handleLead(form, { request, env, waitUntil }) {
  try {
    if (request.method !== 'POST') return json({ error: 'Not found.' }, 404);
    if (request.headers.get('Origin') !== new URL(request.url).origin) return json({ error: 'That request did not come from this site.' }, 403);
    const text = await request.text();
    let input;
    try { input = text.length < 40_000 ? JSON.parse(text) : null; } catch { input = null; }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'That request could not be read. Please try again.' }, 400);

    const test = env.LEADS_TEST_MODE === '1';
    const connected = Boolean(env.MAILER);
    // On the real site, never accept a request that nobody would be told about.
    if (!env.LEADS_DB || (!connected && !test)) return json({ error: `This form is not connected yet. ${FALLBACK}` }, 503);

    const location = findLocation(input.location_id);
    const type = form === 'partner' ? partner.types.find((t) => t.id === input.inquiry_type) : null;
    const { values, errors } = validate(form === 'partner' ? [...COMMON, ...(type?.fields || [])] : CONTACT, input);
    if (!location) errors.location_id = 'Please choose a location.';
    if (form === 'partner' && !type) errors.inquiry_type = 'Please choose what you have in mind.';
    if (!/^[0-9a-f-]{32,36}$/.test(input.submission_key || '')) errors.submission_key = 'Please reload the page.';
    if (Object.keys(errors).length) return json({ error: errors.submission_key || 'Please check the marked fields.', fields: errors }, 400);
    if (input.fax_extension) return json({ error: `We could not confirm this was sent by a person. ${FALLBACK}` }, 400);

    const typeLabel = type?.label || values.topic;
    const reply = (row) => json({ inquiry_id: inquiryId(row.year, row.id), type_label: typeLabel, location_name: location.name, test: test && !connected });
    const already = await env.LEADS_DB.prepare('SELECT * FROM leads WHERE submission_key = ?').bind(input.submission_key).first();
    if (already) return reply(already);

    if (await tooMany(request, env.LEADS_DB)) return json({ error: `That is a lot of requests in a short time. ${FALLBACK}` }, 429);
    if (!await humanCheck(request, env, input['cf-turnstile-response'])) return json({ error: 'The spam check did not go through. Please try again.' }, 400);

    const now = new Date();
    const submitted = central(now);
    const source = Object.fromEntries(SOURCE.map((k) => [k, typeof input[k] === 'string' ? input[k].slice(0, 500) : '']));
    const data = { submitted_at: submitted, status: 'New', location_id: location.id, location_name: location.name, inquiry_type: type ? type.id : 'contact', type_label: typeLabel, ...values, ...source, device: ['mobile', 'tablet', 'desktop'].includes(input.device_type) ? input.device_type : '' };
    const subject = (type ? `[Partner] ${type.label} – ${location.name} – ${values.organization}` : `[Contact] ${values.topic} – ${location.name} – ${values.name}`).replace(/\s+/g, ' ').slice(0, 200);
    const lead = await env.LEADS_DB.prepare(
      `INSERT INTO leads (submission_key, form, year, data, notify, subject, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (submission_key) DO UPDATE SET submission_key = excluded.submission_key RETURNING *`,
    ).bind(input.submission_key, form, submitted.slice(0, 4), JSON.stringify(data), JSON.stringify(route(location, type ? type.id : 'contact')), subject, now.toISOString()).first();
    if (connected) waitUntil(deliverAll(env, lead));
    return reply(lead);
  } catch (e) {
    console.error(e);
    return json({ error: `We could not save your request. Nothing you typed was lost. Please try again, or ${FALLBACK.replace('Please ', '').replace(' instead', '')}` }, 500);
  }
}
