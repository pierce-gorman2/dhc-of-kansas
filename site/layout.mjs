// Shared pieces: page frame, header, footer, photos, placeholders and search-engine data.
import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), 'utf8'));
export const site = load('site');
if (process.env.HIDE_PLACEHOLDERS) site.show_placeholders = false; // used by the tests
export const locations = load('locations');
export const team = load('team');
export const eom = load('eom').sort((a, b) => b.month.localeCompare(a.month));
export const partner = load('partner-types');
const images = load('images');

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- Placeholders
export const placeholders = new Map(); // text -> pages it appears on
let currentPage = '';
export const onPage = (path) => { currentPage = path; };

/** A visible note for missing facts. Shows nothing when show_placeholders is false. */
export function fill(what) {
  if (!site.show_placeholders) return '';
  if (!placeholders.has(what)) placeholders.set(what, new Set());
  placeholders.get(what).add(currentPage);
  return `<mark class="fill">[FILL IN: ${esc(what)}]</mark>`;
}
/** The value if we have it, otherwise a placeholder. */
export const orFill = (value, what) => (value ? esc(value) : fill(what));
/** Wraps content, or returns nothing if the content is empty. */
export const wrap = (tag, content, attrs = '') => (content ? `<${tag}${attrs ? ` ${attrs}` : ''}>${content}</${tag}>` : '');

// ---------------------------------------------------------------- Small parts
export function photo(name, alt, { sizes = '100vw', eager = false, cls = '' } = {}) {
  const img = images[name];
  if (!img) throw new Error(`Photo "${name}" is not in images.json. Run: node tools/photo.mjs "originals/file.jpg" ${name}`);
  const big = img.widths.at(-1);
  const src = (w) => `/images/${name}-${w}.webp`;
  return `<img src="${src(img.widths[Math.min(1, img.widths.length - 1)])}" srcset="${img.widths.map((w) => `${src(w)} ${w}w`).join(', ')}" sizes="${sizes}" width="${big}" height="${Math.round(big / img.ratio)}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''}${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
}

const track = (event, { loc = '', at = '', type = '' } = {}) =>
  `data-track="${event}"${loc ? ` data-location-id="${loc}"` : ''}${at ? ` data-cta-location="${at}"` : ''}${type ? ` data-inquiry-type="${type}"` : ''}`;

export const partnerUrl = (loc, type) => {
  const q = [loc && `location=${loc}`, type && `type=${type}`].filter(Boolean).join('&amp;');
  return `/partner${q ? `?${q}` : ''}`;
};
export const partnerLink = (text, { loc, type, at, cls = 'btn' }) => `<a class="${cls}" href="${partnerUrl(loc, type)}" ${track('partner_cta_click', { loc, at, type })}>${text}</a>`;
export const careersLink = (text, { loc, at, cls = 'btn quiet', href = '/careers' }) => `<a class="${cls}" href="${href}" ${track('careers_click', { loc, at })}>${text}</a>`;
export const locationUrl = (l) => `/locations/${l.slug}`;
export const badge = (l) => `<span class="badge ${l.status === 'open' ? 'open' : ''}">${esc(l.opening_label)}</span>`;
export const fullAddress = (l) => (l.address ? `${l.address}, ${l.city}, ${l.state} ${l.zip}` : '');
const destination = (l) => encodeURIComponent(`Dave's Hot Chicken, ${fullAddress(l)}`);
export const mapsUrl = (l) => l.maps_url || `https://www.google.com/maps/search/?api=1&amp;query=${destination(l)}`;
export const directionsUrl = (l) => `https://www.google.com/maps/dir/?api=1&amp;destination=${destination(l)}`;
export const eventAttrs = track;

export function locationCard(l, { at = 'store_card', heading = 'h3' } = {}) {
  return `<article class="store-card">
  <a class="store-card-main" href="${locationUrl(l)}" ${track('location_select', { loc: l.id, at })} data-location-name="${esc(l.name)}">
    ${l.image ? photo(l.image, l.image_alt, { sizes: '(min-width: 900px) 380px, 92vw' }) : ''}
    <div class="store-card-text">
      ${badge(l)}
      <${heading}>${esc(l.name)}</${heading}>
      <p>${l.address ? `${esc(l.address)}<br>${esc(l.city)}, ${esc(l.state)} ${esc(l.zip)}` : `${esc(l.city)}, Kansas`}</p>
      ${l.store_number ? `<p class="small">DHC ${esc(l.store_number)}</p>` : ''}
    </div>
  </a>
  ${partnerLink(l.status === 'open' ? 'Partner with this store' : 'Partner here early', { loc: l.id, at: 'store_card', cls: 'text-link' })}
</article>`;
}

// ---------------------------------------------------------------- Search-engine data
const DAYS = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

export const organization = () => ({
  '@context': 'https://schema.org', '@type': 'Organization', '@id': `${site.url}/#organization`,
  name: site.name, url: `${site.url}/`, logo: `${site.url}/favicon.svg`, sameAs: [site.linkedin],
});
export function restaurant(l) {
  const out = {
    '@context': 'https://schema.org', '@type': 'Restaurant', '@id': `${site.url}${locationUrl(l)}#restaurant`,
    name: `Dave's Hot Chicken – ${l.name}`, url: `${site.url}${locationUrl(l)}`,
    address: { '@type': 'PostalAddress', streetAddress: l.address, addressLocality: l.city, addressRegion: l.state, postalCode: l.zip, addressCountry: 'US' },
    servesCuisine: ['Hot chicken', 'American'], parentOrganization: { '@id': `${site.url}/#organization` },
  };
  if (l.image) out.image = `${site.url}/images/${l.image}-${images[l.image].widths.at(-1)}.webp`;
  if (l.phone) out.telephone = l.phone;
  if (l.lat && l.lng) out.geo = { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng };
  if (l.hours.length) out.openingHoursSpecification = l.hours.map((x) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: x.days.map((d) => DAYS[d]), opens: x.opens, closes: x.closes }));
  if (l.order_url) out.potentialAction = { '@type': 'OrderAction', target: l.order_url };
  return out;
}
const breadcrumbs = (trail) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [['Home', '/'], ...trail].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site.url + path })),
});

// ---------------------------------------------------------------- Page frame
const NAV = [['Our Story', '/our-story'], ['Locations', '/locations'], ['Partner With Us', '/partner'], ['Careers', '/careers'], ['Contact', '/contact']];

const gtmHead = site.gtm_id ? `
  <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${esc(site.gtm_id)}');</script>` : '';
const gtmBody = site.gtm_id ? `
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${esc(site.gtm_id)}" height="0" width="0" style="display:none;visibility:hidden" title="Google Tag Manager"></iframe></noscript>` : '';
/** Added to Road to #1, which is a separate app. */
export const trackingHead = `${gtmHead}\n  <script src="/assets/site.js" defer></script>`;

const linkedinIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>';

function header(path) {
  return `<header class="site-top">
  <div class="wrap top-row">
    <a class="wordmark" href="/">DHC of Kansas</a>
    <button class="menu-button" type="button" aria-expanded="false" aria-controls="menu"><span class="menu-icon" aria-hidden="true"></span><span class="menu-word">Menu</span></button>
    <nav id="menu" class="menu" aria-label="Main">
      ${NAV.map(([text, href]) => {
        const here = path === href || path.startsWith(`${href}/`) ? ' aria-current="page"' : '';
        const extra = href === '/careers' ? ` ${track('careers_click', { at: 'header' })}` : href === '/partner' ? ` ${track('partner_cta_click', { at: 'header' })}` : '';
        return `<a href="${href}"${href === '/partner' ? ' class="nav-partner"' : ''}${here}${extra}>${text}</a>`;
      }).join('\n      ')}
    </nav>
  </div>
</header>`;
}

function footer() {
  return `<footer class="bottom">
  <div class="wrap bottom-grid">
    <div>
      <a class="wordmark" href="/">DHC of Kansas</a>
      <p class="tagline">Kansas-based hospitality</p>
      <a class="social" href="${site.linkedin}" target="_blank" rel="noopener">${linkedinIcon}<span>LinkedIn</span></a>
    </div>
    <nav aria-label="Footer">
      <a href="/our-story">Our Story</a>
      <a href="/locations">Locations</a>
      <a href="/partner" ${track('partner_cta_click', { at: 'footer' })}>Partner With Us</a>
      <a href="/careers" ${track('careers_click', { at: 'footer' })}>Careers</a>
      <a href="/contact">Contact</a>
    </nav>
    <nav aria-label="More">
      <a href="/team">Our Team</a>
      <a href="/eom">Employee of the Month</a>
      <a href="/roadto1/">Road to #1</a>
      <a href="/shops" rel="nofollow">Team Login</a>
      <a href="/privacy">Privacy Policy</a>
    </nav>
  </div>
  <div class="wrap legal">
    <p>DHC of Kansas is an independently owned and operated Dave's Hot Chicken franchisee.</p>
    ${wrap('p', orFill(site.franchisor_disclaimer, 'any required franchisor disclaimer or approval'))}
  </div>
</footer>`;
}

export function page({ path, title, description, body, trail, schema = [], bar = true, form = false, index = true }) {
  const url = site.url + path;
  const fullTitle = title.includes(site.name) ? title : `${title} | ${site.name}`;
  const data = [...schema, ...(trail ? [breadcrumbs(trail)] : [])];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  ${index ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${site.name}">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${site.url}/images/share.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Dave's Hot Chicken in East Wichita at night">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#181716">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preload" href="/assets/fonts/cormorant-garamond-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/site.css">
  <script src="/assets/site.js" defer></script>${form && site.turnstile_site_key ? '\n  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}${gtmHead}
${data.map((d) => `  <script type="application/ld+json">${JSON.stringify(d).replaceAll('<', '\\u003c')}</script>`).join('\n')}
</head>
<body${bar ? ' class="has-bar"' : ''}>${gtmBody}
<a class="skip" href="#main">Skip to content</a>
${header(path)}
<main id="main">
${body}
</main>
${footer()}
${bar ? `<div class="partner-bar">${partnerLink('Partner With Us', { at: 'mobile_bar' })}</div>` : ''}
</body>
</html>
`;
}
