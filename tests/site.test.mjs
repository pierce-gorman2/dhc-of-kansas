import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { CONTACT_TOPICS } from '../server/leads.mjs';
import * as data from '../server/data.mjs';
import { CONTACT_TOPICS as SHOWN_TOPICS } from '../site/pages.mjs';

const root = new URL('../', import.meta.url).pathname.replaceAll('%20', ' ');
const make = (env) => { const out = `${mkdtempSync(join(tmpdir(), 'dhc-'))}/`; execFileSync('node', ['build.mjs'], { cwd: root, env: { ...process.env, OUT: `file://${out}`, ...env } }); return out; };
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const hidden = make({ HIDE_PLACEHOLDERS: '1' });
const shown = make({});
const html = (dir) => walk(dir).filter((f) => f.endsWith('.html') && !f.includes('roadto1'));
const resolves = (dir, path) => existsSync(join(dir, path)) && !statSync(join(dir, path)).isDirectory() ? true : existsSync(join(dir, `${path}.html`)) || existsSync(join(dir, path, 'index.html')) || path === '/shops';

test('dist/ is up to date (run node build.mjs if this fails)', () => {
  const list = (d) => walk(d).map((f) => relative(d, f)).filter((f) => !f.endsWith('.DS_Store')).sort();
  assert.deepEqual(list(join(root, 'dist')), list(shown));
  for (const f of list(shown)) assert.ok(readFileSync(join(root, 'dist', f)).equals(readFileSync(join(shown, f))), f);
});

test('every page has one main heading, a title, a description and photo descriptions', () => {
  const titles = new Set();
  for (const f of html(shown)) {
    const s = readFileSync(f, 'utf8');
    assert.equal(s.match(/<h1[ >]/g)?.length, 1, f);
    const title = s.match(/<title>(.+?)<\/title>/)[1];
    assert.ok(!titles.has(title), `repeated title: ${title}`);
    titles.add(title);
    assert.match(s, /<meta name="description" content="[^"]{20,}"/);
    for (const img of s.match(/<img [^>]+>/g) || []) { assert.match(img, /alt="[^"]+"/, f); assert.match(img, /width="\d+" height="\d+"/, f); }
    for (const block of s.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)) JSON.parse(block[1]);
    const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `repeated id in ${f}`);
  }
});

test('every internal link, photo and redirect goes somewhere real', () => {
  for (const f of html(shown)) for (const [, url] of readFileSync(f, 'utf8').matchAll(/(?:href|src)="(\/[^"]*)"/g)) assert.ok(resolves(shown, url.split(/[?#]/)[0] === '/' ? '/index' : url.split(/[?#]/)[0]), `${url} on ${relative(shown, f)}`);
  for (const line of readFileSync(join(shown, '_redirects'), 'utf8').trim().split('\n')) { const [from, to, code] = line.split(' '); assert.equal(code, '301'); assert.ok(resolves(shown, to.replace(':splat', '')), to); assert.ok(!existsSync(join(shown, from)), `${from} would hide the redirect`); }
});

test('addresses that must keep working still exist', () => {
  for (const p of ['team', 'eom', 'eom-east-wichita', 'eom-west-wichita', 'eom-manhattan', 'eom-lawrence', 'eom-topeka', 'locations', 'partner', 'roadto1/index', '404']) assert.ok(existsSync(join(shown, `${p}.html`)), p);
});

test('hiding placeholders leaves none behind', () => {
  for (const f of html(hidden)) { const s = readFileSync(f, 'utf8'); assert.ok(!s.includes('[FILL IN'), f); assert.ok(!/<(p|dd|li|div class="buttons")[^>]*>\s*<\/\1>/.test(s.replace(/<p[^>]*(hidden|id=)[^>]*><\/p>/g, '')), `empty block in ${f}`); }
});

test('photos stay under 300 KB and private code is not published', () => {
  for (const f of walk(shown)) { if (/\.(webp|jpg)$/.test(f)) assert.ok(statSync(f).size <= 300_000, f); assert.ok(!/server|tests|README|\.toml|schema/.test(relative(shown, f)), f); }
});

test('robots and sitemap', () => {
  assert.match(readFileSync(join(shown, 'robots.txt'), 'utf8'), /Disallow: \/shops/);
  const map = readFileSync(join(shown, 'sitemap.xml'), 'utf8');
  assert.ok(map.includes('/locations/wichita-greenwich') && !map.includes('/shops') && !map.includes('/404'));
});

test('contact topics match between the page and the server', () => assert.deepEqual(CONTACT_TOPICS, SHOWN_TOPICS));

test('the form endpoints use the current data files (run node build.mjs if this fails)', () => {
  for (const [name, file] of [['locations', 'locations'], ['partner', 'partner-types'], ['site', 'site']]) assert.deepEqual(data[name], JSON.parse(readFileSync(join(root, `site/data/${file}.json`), 'utf8')), file);
});
