// Builds the website into dist/. Run: node build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { onPage, page, placeholders, site, trackingHead } from './site/layout.mjs';
import { pages } from './site/pages.mjs';

const root = new URL('./', import.meta.url);
const at = (p) => new URL(p, root); // OUT may be a full file:// address
const dist = process.env.OUT || 'dist/';
rmSync(at(dist), { recursive: true, force: true });
cpSync(at('site/static/'), at(dist), { recursive: true });
cpSync(at('site/assets/'), at(`${dist}assets/`), { recursive: true });
cpSync(at('site/images/'), at(`${dist}images/`), { recursive: true });
// The private scoreboard: only the files its pages load. Its server code is never published.
mkdirSync(at(`${dist}shops/lib/`), { recursive: true });
for (const f of ['app.css', 'app.js', 'admin.js', 'login.js', 'lib/core.js']) cpSync(at(`shops/${f}`), at(`${dist}shops/${f}`));

for (const p of pages) {
  onPage(p.path);
  const html = page({ ...p, body: p.body(), schema: p.schema?.() });
  const file = at(`${dist}${p.path === '/' ? 'index' : p.path.slice(1)}.html`);
  mkdirSync(new URL('./', file), { recursive: true });
  writeFileSync(file, html);
}

// Road to #1 is its own app. It only gets the tracking added.
const road = at(`${dist}roadto1/index.html`);
writeFileSync(road, readFileSync(road, 'utf8').replace('</head>', `${trackingHead}\n  </head>`));

const listed = [...pages.filter((p) => p.index !== false).map((p) => p.path), '/roadto1/'];
writeFileSync(at(`${dist}sitemap.xml`), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((p) => `  <url><loc>${site.url}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(at(`${dist}robots.txt`), `User-agent: *\nDisallow: /shops\nDisallow: /api/\n\nSitemap: ${site.url}/sitemap.xml\n`);

const extra = [
  ['Google Tag Manager container ID (`gtm_id`) and GA4 measurement ID', 'Tracking, see README'],
  ['Google Search Console verification', 'README'],
  ['Google Sheet and script address (`LEADS_WEBHOOK_URL`, `LEADS_WEBHOOK_SECRET`)', 'Forms, see README'],
  ['Cloudflare Turnstile site key and secret', 'Forms, see README'],
  ['Email addresses per store and per request type (all go to the default address for now)', 'Forms, see README'],
  ['Map coordinates (`lat`, `lng`) for open stores', 'Search results data'],
  ['Allow file uploads for real estate listings? (left out for now)', '/partner'],
];
if (site.show_placeholders && !process.env.OUT) {
  writeFileSync(at('PLACEHOLDERS.md'), `# Still needed\n\nMade by \`node build.mjs\`. Items disappear as you fill them in.\n\n## Shown on the site\n\n${[...placeholders].map(([what, where]) => `- [ ] ${what} (${[...where].length > 5 ? 'every page' : [...where].join(', ')})`).join('\n')}\n\n## Behind the scenes\n\n${extra.map(([what, where]) => `- [ ] ${what} (${where})`).join('\n')}\n`);
}
console.log(`Built ${pages.length} pages. ${site.show_placeholders ? `${placeholders.size} placeholders showing (see PLACEHOLDERS.md).` : 'Placeholders are hidden.'}`);

// The form endpoints read the same data files. Cloudflare's build tool cannot import JSON the way Node does, so it gets a copy.
if (!process.env.OUT) {
  const copy = { locations: 'locations', partner: 'partner-types', site: 'site' };
  writeFileSync(at('server/data.mjs'), `// Written by build.mjs from site/data/. Do not edit.\n${Object.entries(copy).map(([name, file]) => `export const ${name} = ${JSON.stringify(JSON.parse(readFileSync(at(`site/data/${file}.json`), 'utf8')), null, 1)};\n`).join('')}`);
}
