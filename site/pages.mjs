// Every page on the site. Words live here; stores, team, winners and form options live in data/.
import { journeyMap } from './usa-map.mjs';
import {
  badge, careersLink, directionsUrl, eom, esc, eventAttrs, fill, fullAddress, locationCard, locationUrl, locations, mapsUrl,
  orFill, organization, partner, partnerLink, partnerUrl, photo, restaurant, site, team, wrap,
} from './layout.mjs';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (ym) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;
const byId = (id) => locations.find((l) => l.id === id);
const MISSION = 'To glorify God by creating innumerable opportunities for our team and partners.';
const VISION = 'To become the best quick service restaurant in all of Kansas.';

const head = (title, lede = '', extra = '') => `<section class="page-head"><div class="wrap">${extra}<h1>${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</div></section>`;
const closing = (title, text, button) => `<section class="band dark closing"><div class="wrap"><h2>${title}</h2><p>${text}</p>${button}</div></section>`;

// ---------------------------------------------------------------- Home
function home() {
  const latest = eom[0];
  const strip = [
    ...['fundraiser', 'catering', 'sponsorship', 'real_estate'].map((id) => {
      const t = partner.types.find((x) => x.id === id);
      const event = id === 'catering' ? 'catering_click' : 'partner_cta_click';
      return `<li><a href="${partnerUrl('', id)}" ${eventAttrs(event, { at: 'partner_strip', type: id })}><strong>${esc(t.short)}</strong><span>${esc(t.blurb)}</span></a></li>`;
    }),
    `<li><a href="/careers" ${eventAttrs('careers_click', { at: 'partner_strip' })}><strong>Careers</strong><span>Grow with a restaurant near you.</span></a></li>`,
  ].join('\n');
  return `<section class="hero">
  ${photo('east-wichita-night', "Our East Wichita Dave's Hot Chicken at night, with the red sign lit", { eager: true, cls: 'hero-photo' })}
  <div class="wrap hero-text">
    <h1>Kansas-based hospitality</h1>
    <p>Our mission: ${MISSION.replace('To glorify', 'to glorify')}</p>
    <div class="buttons">${partnerLink('Partner With Us', { at: 'hero' })}<a class="btn light" href="/locations">Find a Location</a></div>
  </div>
</section>

<section class="band">
  <div class="wrap statement">
    <h2>Who we are</h2>
    <p>We are a Kansas-based Dave's Hot Chicken franchise company, with a mission to glorify God by creating innumerable opportunities for our team and partners, and we plan to do that by becoming the best quick service restaurant in all of Kansas.</p>
  </div>
</section>

<section class="band soft">
  <div class="wrap split journey-split">
    ${journeyMap()}
    <div>
      <h2>Three generations in the family business</h2>
      <p class="lede">It started when Lee and Kathy Hotchkiss moved from Michigan to San Antonio with four kids and opened 43 Little Caesars. Our family has been in franchising for more than 40 years, and faith still leads the way.</p>
      <dl class="stats"><div><dt>Years in franchising</dt><dd>40+</dd></div><div><dt>Generations</dt><dd>3</dd></div></dl>
      <a class="btn quiet" href="/our-story">Read our story</a>
    </div>
  </div>
</section>

<section class="band">
  <div class="wrap">
    <div class="band-head"><h2>Across Kansas</h2><a class="text-link" href="/locations">See all locations</a></div>
    <div class="store-grid">${locations.map((l) => locationCard(l)).join('\n')}</div>
  </div>
</section>

<section class="band dark">
  <div class="wrap split top">
    <div><h2>Partner with us</h2><p class="lede">Pick what you have in mind, choose a store, and your note goes straight to our team.</p>${partnerLink('Start here', { at: 'partner_strip' })}</div>
    <ul class="strip">${strip}</ul>
  </div>
</section>

<section class="band">
  <div class="wrap split">
    <div class="portrait">${photo(latest.photo, latest.alt, { sizes: '(min-width: 900px) 420px, 92vw' })}</div>
    <div>
      <h2>${esc(latest.name)}</h2>
      <p class="lede">${monthName(latest.month)} Employee of the Month, ${esc(byId(latest.location).name)}.</p>
      <div class="buttons"><a class="btn quiet" href="/eom">See all winners</a><a class="text-link" href="/team">Meet our team</a></div>
    </div>
  </div>
</section>

<section class="road">
  <div class="wrap"><h2>Road to #1</h2><p>Every DHC of Kansas store aims to be the highest-rated QSR on Google in its city by Dec 31, 2027.</p><a class="btn light" href="/roadto1/">Follow along</a></div>
</section>`;
}

// ---------------------------------------------------------------- Our Story
function story() {
  const steps = [
    ['1984', 'year the first Little Caesars opened', 'Lee and Kathy Hotchkiss move from Michigan to San Antonio with four kids to open a Little Caesars.'],
    ['1984', 'year Jason and John started', 'Jason and John Hotchkiss begin in the restaurant industry as teenagers.'],
    ['2021', '', "Paul Gorman joins the group to help drive growth with Dave's Hot Chicken."],
    ['2025', '', 'Pierce Gorman moves to Kansas to develop and operate the DHC of Kansas restaurants.'],
    ['2026', 'East Wichita opening date', 'East Wichita opens October 8 at 2692 N Greenwich Rd.'],
    ['2027', 'Manhattan opening timing', 'Manhattan opens at 214 Leavenworth St.'],
  ];
  const owner = (name, bio, img, title = '') => `<article class="owner">
  ${img || (site.show_placeholders ? `<div class="blank-photo">${fill(`photo of ${name.replace('&amp;', 'and')}`)}</div>` : '')}
  <h3>${name}</h3>${title ? `<p class="role">${title}</p>` : ''}<p>${bio}</p></article>`;
  return `${head('Our Story', "DHC of Kansas is a family-owned Dave's Hot Chicken franchise group bringing Dave's to communities across Kansas.")}
<section class="band">
  <div class="wrap split">
    <div class="prose">
      <h2>Family roots</h2>
      <p>Our family has been in franchising for more than 40 years. It started when Lee and Kathy Hotchkiss moved from Michigan to San Antonio with four kids and opened 43 Little Caesars.</p>
      <p>Three generations later, we're still doing what they started: building great restaurants and investing in the people who run them.</p>
    </div>
    <div class="landscape">${photo('dining-room', "Dining room of a Dave's Hot Chicken with bright murals on the walls", { sizes: '(min-width: 900px) 560px, 92vw' })}</div>
  </div>
</section>

<section class="band soft">
  <div class="wrap">
    <h2>How we got here</h2>
    <ol class="timeline" tabindex="0" aria-label="Company timeline">
      ${steps.map(([when, need, text]) => `<li>${wrap('p', orFill(when, need), 'class="when"')}<p>${text}</p></li>`).join('\n      ')}
    </ol>
    ${wrap('p', fill('any other milestones to include'), 'class="after"')}
  </div>
</section>

<section class="band">
  <div class="wrap">
    <h2>Ownership group</h2>
    <div class="owners">
      ${owner('Jason &amp; John Hotchkiss', "Jason and John were teenagers when they started in the restaurant industry alongside their parents, and they've been at it ever since. Together with their parents, they grew the business in San Antonio to 43 Little Caesars, four Dave's Hot Chicken restaurants and two Firehouse Subs.")}
      ${owner('Paul Gorman', "Paul joined the group in 2021 to help drive its growth with Dave's Hot Chicken. He has since grown the operation to four Dave's Hot Chicken restaurants in San Antonio and has been a tremendous help in the Little Caesars and Firehouse Subs operations.")}
      ${owner('Pierce Gorman', 'Pierce is the third generation stepping into the family business. He has worked in the restaurants since he was 15, and in 2025 he moved to Kansas to develop and operate the DHC of Kansas restaurants. His mission is to glorify God by creating innumerable opportunities for his team.', photo('pierce-gorman', 'Pierce Gorman with his family', { sizes: '(min-width: 900px) 360px, 92vw' }), 'Owner/Operator')}
    </div>
  </div>
</section>

<section class="band dark">
  <div class="wrap creed">
    <div><h2>Our mission</h2><blockquote>${MISSION}</blockquote></div>
    <div><h2>Our vision</h2><blockquote>${VISION}</blockquote></div>
  </div>
</section>

<section class="band">
  <div class="wrap split top">
    <div class="prose">
      <h2>Where we're headed</h2>
      <p class="big">For us, chicken is how we do the work, not why we do it.</p>
      <p>Every restaurant we open is a place where team members can grow, take on leadership and build toward their own goals. We care about serving our guests well, and we care just as much about who our people are becoming.</p>
      <a class="btn quiet" href="/roadto1/">See our Road to #1</a>
    </div>
    <ul class="roadmap">${locations.map((l) => `<li><a href="${locationUrl(l)}">${esc(l.name)}</a>${badge(l)}</li>`).join('')}</ul>
  </div>
</section>

<section class="band soft">
  <div class="wrap split">
    <div class="landscape">${photo('daves-history', "Four photos from the early days of Dave's Hot Chicken, including the original parking lot stand", { sizes: '(min-width: 900px) 560px, 92vw' })}</div>
    <div class="prose">
      <h2>About Dave's Hot Chicken</h2>
      <p>Dave's Hot Chicken started in 2017 when three childhood friends pooled $900 to open a pop-up in an East Hollywood parking lot. All they had was a portable fryer, folding tables, and a simple menu.</p>
      <p>The concept gained traction quickly through Instagram, word-of-mouth, and a strong review from <a href="https://la.eater.com/2017/5/11/15624928/daves-hot-chicken-stand-east-hollywood-feature" target="_blank" rel="noopener">Eater LA</a>. They opened their first brick-and-mortar location in 2018, and there are now 400+ locations.</p>
    </div>
  </div>
</section>
${closing('Build something with us', 'Schools, teams, local businesses and neighbors are all welcome.', partnerLink('Partner With Us', { at: 'story_page' }))}`;
}

// ---------------------------------------------------------------- Locations
const locationsPage = () => `${head('Our Kansas locations', 'One restaurant open now, with more on the way.'.replace('One restaurant', locations.filter((l) => l.status === 'open').length === 1 ? 'One restaurant' : `${locations.filter((l) => l.status === 'open').length} restaurants`))}
<section class="band"><div class="wrap store-grid wide">${locations.map((l) => locationCard(l, { heading: 'h2' })).join('\n')}</div></section>
${closing('Know a great spot?', 'If you have a site that could be a future Kansas restaurant, we would like to see it.', partnerLink('Share a site', { type: 'real_estate', at: 'locations_page' }))}`;

const clock = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h % 24 < 12 ? 'AM' : 'PM'}`; };

function storePage(l) {
  const open = l.status === 'open';
  const people = team.filter((t) => t.location === l.id);
  const hours = l.hours.length ? `<ul class="hours">${l.hours.map((h) => `<li><span>${h.days.length > 1 ? `${h.days[0]} ${h.days.length === 2 ? 'and' : 'to'} ${h.days.at(-1)}` : h.days[0]}</span><span>${clock(h.opens)} to ${clock(h.closes)}</span></li>`).join('')}</ul>` : fill(`${l.name} hours`);
  const phone = l.phone ? `<a href="tel:${l.phone.replace(/[^\d+]/g, '')}" ${eventAttrs('call_click', { loc: l.id })}>${esc(l.phone)}</a>` : fill(`${l.name} phone number`);
  const order = l.order_url ? `<a class="btn" href="${esc(l.order_url)}" target="_blank" rel="noopener" ${eventAttrs('order_online_click', { loc: l.id })}>Order Online</a>` : fill(`${l.name} online ordering link`);
  const row = (label, content) => (content ? `<div><dt>${label}</dt><dd>${content}</dd></div>` : '');
  const facts = [
    row('Address', l.address ? `${esc(l.address)}<br>${esc(l.city)}, ${esc(l.state)} ${esc(l.zip)}<br><a href="${mapsUrl(l)}" target="_blank" rel="noopener" ${eventAttrs('directions_click', { loc: l.id })}>View on Google Maps</a>` : ''),
    row('Status', open ? '' : `${esc(l.opening_label)} ${fill(`confirm ${l.name} status and opening timing`)}`),
    open ? row('Hours', hours) : '',
    open ? row('Phone', phone) : '',
  ].join('');
  const buttons = open
    ? [order, `<a class="btn quiet" href="${directionsUrl(l)}" target="_blank" rel="noopener" ${eventAttrs('directions_click', { loc: l.id })}>Get directions</a>`, l.phone ? `<a class="btn quiet" href="tel:${l.phone.replace(/[^\d+]/g, '')}" ${eventAttrs('call_click', { loc: l.id })}>Call</a>` : ''].join('')
    : (l.address ? `<a class="btn quiet" href="${directionsUrl(l)}" target="_blank" rel="noopener" ${eventAttrs('directions_click', { loc: l.id })}>Get directions</a>` : '');
  return `${head(esc(l.title), open ? `Dave's Hot Chicken in ${esc(l.city)}, Kansas${l.store_number ? `. DHC ${l.store_number}` : ''}.` : `Dave's Hot Chicken is coming to ${esc(l.name)}${l.store_number ? `. DHC ${l.store_number}` : ''}.`, `<a class="crumb" href="/locations">All locations</a>${badge(l)}`)}
<section class="band">
  <div class="wrap split${l.image || site.show_placeholders ? ' top' : ' single'}">
    ${l.image ? `<div class="landscape">${photo(l.image, l.image_alt, { sizes: '(min-width: 900px) 640px, 92vw' })}</div>` : site.show_placeholders ? `<div class="blank-photo">${fill(`${l.name} photo or rendering`)}</div>` : ''}
    <div>${facts ? `<dl class="facts">${facts}</dl>` : ''}${buttons ? `<div class="buttons">${buttons}</div>` : ''}</div>
  </div>
</section>

<section class="band dark">
  <div class="wrap two-up">
    <div><h2>${open ? 'Partner with this store' : 'Interested in partnering here early?'}</h2><p>${open ? 'Fundraisers, catering, sponsorships and more, sent straight to this store.' : `Tell us what you have in mind for ${esc(l.name)}.`}</p>${partnerLink(open ? 'Partner with this store' : `Partner in ${esc(l.name)}`, { loc: l.id, at: 'store_page' })}</div>
    <div><h2>Careers at this store</h2><p>${open ? 'Grow, take on leadership and build toward your own goals.' : 'See how to join the team here.'}</p>${careersLink('See careers', { loc: l.id, at: 'store_page', cls: 'btn light', href: `/careers#${l.id}` })}</div>
  </div>
</section>
${people.length ? `<section class="band"><div class="wrap"><div class="band-head"><h2>Store leadership</h2><a class="text-link" href="/${l.eom_page}">Employee of the Month</a></div>${peopleGrid(people)}</div></section>` : ''}`;
}

// ---------------------------------------------------------------- Team and Employee of the Month
const initials = (name) => name.split(' ').map((w) => w[0]).join('');
const peopleGrid = (people, tag = 'h3') => `<ul class="people">${people.map((p) => `<li>${p.photo ? photo(p.photo, p.name, { sizes: '240px' }) : `<span class="initials" aria-hidden="true">${initials(p.name)}</span>`}<div><${tag}>${esc(p.name)}</${tag}><p>${esc(p.role)}</p></div></li>`).join('')}</ul>`;

const teamPage = () => `${head('Meet the Team', 'The general managers and assistant general managers leading our restaurants across Kansas.')}
<section class="band"><div class="wrap stack">
${locations.map((l) => { const people = team.filter((t) => t.location === l.id); return `<section class="team-store"><div class="band-head"><h2>${esc(l.name)}</h2>${badge(l)}<a class="text-link" href="${locationUrl(l)}">View location</a></div>${people.length ? peopleGrid(people) : '<p class="empty">Team coming soon</p>'}</section>`; }).join('\n')}
</div></section>`;

const eomPage = () => `${head('Celebrating Our Team', 'Recognizing the team members who go above and beyond at each of our restaurants. Choose a location to see its winners.')}
<section class="band"><div class="wrap"><ul class="eom-list">
${locations.map((l) => { const last = eom.find((e) => e.location === l.id); return `<li><a href="/${l.eom_page}"><strong>${esc(l.name)}</strong><span>${last ? `Latest: ${monthName(last.month)}` : esc(l.opening_label)}</span></a></li>`; }).join('\n')}
</ul></div></section>`;

const eomStore = (l) => {
  const wins = eom.filter((e) => e.location === l.id);
  return `${head(esc(l.name), 'Employee of the Month', '<a class="crumb" href="/eom">All locations</a>')}
<section class="band"><div class="wrap stack">
${wins.length ? wins.map((w) => `<article class="winner"><div class="portrait">${photo(w.photo, w.alt, { sizes: '(min-width: 900px) 420px, 92vw' })}</div><div><h2>${esc(w.name)}</h2><p class="lede">${monthName(w.month)}</p><p>${esc(l.name)}</p></div></article>`).join('\n') : `<p class="empty">Employee of the Month starts once ${esc(l.name)} opens</p>`}
</div></section>`;
};

// ---------------------------------------------------------------- Forms
const req = (f) => (f.required ? '<span class="req"> (required)</span>' : '');
let uid = 0;
function input(f) {
  if (f.type === 'select' && !f.options.length) return fill(f.options_needed) && `<div class="field"><span class="label">${esc(f.label)}</span>${fill(f.options_needed)}</div>`;
  const id = `f${uid++}-${f.name}`;
  const at = `id="${id}" name="${f.name}"${f.required ? ' required' : ''} aria-describedby="${id}-error"`;
  const control = f.type === 'select' ? `<select ${at}><option value="">Choose one</option>${f.options.map((o) => (typeof o === 'string' ? `<option>${esc(o)}</option>` : `<option value="${esc(o[0])}" data-name="${esc(o[2])}">${esc(o[1])}</option>`)).join('')}</select>`
    : f.type === 'textarea' ? `<textarea ${at} rows="4" maxlength="4000"></textarea>`
      : `<input ${at} type="${f.type}"${f.type === 'number' ? ' min="0" inputmode="numeric"' : ' maxlength="300"'}${f.autocomplete ? ` autocomplete="${f.autocomplete}"` : ''}>`;
  return `<div class="field${f.type === 'textarea' ? ' full' : ''}" data-field="${f.name}"><label for="${id}"><span class="label-text">${esc(f.label)}</span>${req(f)}</label>${control}<p class="field-error" id="${id}-error" hidden></p></div>`;
}
const turnstile = site.turnstile_site_key ? `<div class="cf-turnstile" data-sitekey="${esc(site.turnstile_site_key)}"></div>` : '';
const trap = '<div class="extra" aria-hidden="true"><label>Leave this empty <input type="text" name="fax_extension" tabindex="-1" autocomplete="off"></label></div>';
const HIDDEN = ['inquiry_type', 'page_url', 'landing_page', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'device_type'];
const hidden = HIDDEN.map((n) => `<input type="hidden" name="${n}">`).join('');
const finish = (button) => `${turnstile}${trap}${hidden}<div class="form-error" role="alert" tabindex="-1" hidden></div><button class="btn" type="submit">${button}</button>
<p class="small">We use what you send only to answer you. See our <a href="/privacy">privacy policy</a>.</p>`;
const noscript = `<noscript><p class="empty">This form needs JavaScript. Please email <a href="mailto:${site.routing.default[0]}">${site.routing.default[0]}</a> instead.</p></noscript>`;
const locationOptions = [
  ...locations.filter((l) => l.partner_enabled).map((l) => [l.id, l.address ? `${l.store_number} ${l.city} – ${l.city === l.name ? '' : `${l.name}, `}${l.address}` : `${l.name} (${l.status === 'future' ? 'future' : 'coming soon'})`, l.name]),
  ['all', 'All Kansas locations / Future markets', 'All Kansas locations'],
];

function partnerPage() {
  const card = (t) => `<label class="type-card"><input type="radio" name="type_choice" value="${t.id}"><span><strong>${esc(t.label)}</strong><small>${esc(t.blurb)}</small></span></label>`;
  return `${head('Partner with DHC of Kansas', 'Schools, teams, community groups and local businesses: tell us your idea and we will send it to the right store.')}
<section class="band"><div class="wrap narrow">
${noscript}
<form class="form" id="partner-form" action="/api/partner" method="post" novalidate data-form="partner">
  <fieldset class="step"><legend><h2>1. Which location?</h2></legend>${input({ name: 'location_id', label: 'Location', type: 'select', required: true, options: locationOptions })}</fieldset>
  <fieldset class="step"><legend><h2>2. What do you have in mind?</h2></legend>
    <div class="type-grid">${partner.types.filter((t) => t.id !== 'other').map(card).join('\n')}
    <a class="type-card" href="/careers" ${eventAttrs('careers_click', { at: 'partner_hub' })}><span><strong>Careers</strong><small>Looking for a job? See our careers page.</small></span></a>
    ${card(partner.types.find((t) => t.id === 'other'))}</div>
    <p class="field-error" id="type-error" hidden></p>
  </fieldset>
  <div id="details" hidden>
    ${partner.types.map((t) => {
    const info = t.details_needed ? fill(`approved details for ${t.label}: ${t.details_needed}`) : '';
    const book = t.id === 'fundraiser' ? (site.fundraiser_platform_url ? `<a class="btn quiet" href="${esc(site.fundraiser_platform_url)}" target="_blank" rel="noopener" ${eventAttrs('fundraiser_platform_click')}>Book a fundraiser online</a>` : fill('confirm whether to link the Dave\'s fundraiser platform, daveshotchicken.force4good.com')) : '';
    return `<div class="explainer" data-type="${t.id}" hidden><h3>${esc(t.label)}</h3><p>${esc(t.blurb)}</p>${wrap('p', info)}${wrap('p', book)}</div>`;
  }).join('\n    ')}
    <fieldset class="step"><legend><h2>3. Your details</h2></legend>
      <div class="fields">
        ${input({ name: 'name', label: 'Name', type: 'text', required: true, autocomplete: 'name' })}
        ${input({ name: 'organization', label: 'Organization', type: 'text', required: true, autocomplete: 'organization' })}
        ${input({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email' })}
        ${input({ name: 'phone', label: 'Phone', type: 'tel', autocomplete: 'tel' })}
        ${input({ name: 'contact_method', label: 'Best way to reach you', type: 'select', options: partner.contact_methods })}
      </div>
    </fieldset>
    ${partner.types.map((t) => `<fieldset class="step type-fields" data-type="${t.id}" data-name-label="${esc(t.name_label || 'Name')}" data-org-label="${esc(t.org_label || 'Organization')}" hidden disabled><legend><h2>4. About your request</h2></legend><div class="fields">${t.fields.map(input).join('\n')}</div></fieldset>`).join('\n    ')}
    ${finish('Send my request')}
  </div>
</form>
${thanks()}
</div></section>`;
}
const thanks = () => `<div class="thanks" id="thanks" tabindex="-1" hidden><h2>Thanks!</h2><p id="thanks-text"></p><p>${site.response_time ? `We'll get back to you within ${esc(site.response_time)}.` : site.show_placeholders ? `We'll get back to you within ${fill('response time')}.` : "We'll get back to you soon."}</p><p>Your inquiry ID is <strong id="thanks-id"></strong>.</p><p id="thanks-test" class="notice" hidden>This is the test site, so the request was saved but no email was sent.</p><a class="btn quiet" href="/">Back to home</a></div>`;

export const CONTACT_TOPICS = ['General question', 'Guest feedback', 'Media inquiry', 'Vendor', 'Other'];
const contactPage = () => `${head('Contact us', 'Questions, feedback or a story idea? We read every note.')}
<section class="band"><div class="wrap split top">
<div>${noscript}
<form class="form" id="contact-form" action="/api/contact" method="post" novalidate data-form="contact"><div class="fields">
  ${input({ name: 'topic', label: 'Topic', type: 'select', required: true, options: CONTACT_TOPICS })}
  ${input({ name: 'location_id', label: 'Location', type: 'select', required: true, options: locationOptions })}
  ${input({ name: 'name', label: 'Name', type: 'text', required: true, autocomplete: 'name' })}
  ${input({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email' })}
  ${input({ name: 'phone', label: 'Phone', type: 'tel', autocomplete: 'tel' })}
  ${input({ name: 'message', label: 'Message', type: 'textarea', required: true })}
</div>${finish('Send message')}</form>${thanks()}</div>
<aside class="aside">
  <h2>Looking for something else?</h2>
  <p>${partnerLink('Partner with us', { at: 'contact_page', cls: 'text-link' })}<br>Fundraisers, catering, sponsorships and sites.</p>
  <p>${careersLink('Careers', { at: 'contact_page', cls: 'text-link' })}<br>Jobs at our restaurants.</p>
  <p><a class="text-link" href="${site.linkedin}" target="_blank" rel="noopener">LinkedIn</a><br>Follow our growth across Kansas.</p>
  ${wrap('p', site.public_email ? `<a class="text-link" href="mailto:${esc(site.public_email)}">${esc(site.public_email)}</a>` : fill('public email, if you want one shown'))}
  ${wrap('p', site.public_phone ? `<a class="text-link" href="tel:${site.public_phone.replace(/[^\d+]/g, '')}" ${eventAttrs('call_click')}>${esc(site.public_phone)}</a>` : fill('public phone, if you want one shown'))}
</aside></div></section>`;

// ---------------------------------------------------------------- Careers and privacy
function careers() {
  const path = site.show_placeholders ? `<section class="band dark"><div class="wrap"><h2>A path up</h2><ol class="path"><li>Team Member</li><li>Shift Lead</li><li>Assistant General Manager</li><li>General Manager</li><li>And beyond</li></ol><p>${fill('confirm the career path you want shown')}</p></div></section>` : '';
  const role = (l) => {
    const apply = l.apply_url ? `<a class="btn" href="${esc(l.apply_url)}" target="_blank" rel="noopener" ${eventAttrs('careers_click', { loc: l.id, at: 'apply' })} aria-label="Apply at ${esc(l.name)}">Apply</a>` : fill(`${l.name} Apply link (Indeed or Harri)`);
    return `<li id="${l.id}"><div><h3>${esc(l.name)}</h3><p>${esc(fullAddress(l) || `${l.city}, Kansas`)}</p></div>${badge(l)}<div>${apply || '<a class="text-link" href="/contact">Ask us about jobs</a>'}</div></li>`;
  };
  return `${head('Grow with us', 'Every restaurant we open is a place where team members can grow, take on leadership and build toward their own goals.')}
<section class="band"><div class="wrap split">
  <div class="prose"><h2>Why work here</h2><p class="big">For us, chicken is how we do the work, not why we do it.</p><p>We care about serving our guests well, and we care just as much about who our people are becoming.</p><p>Our mission is to glorify God by creating innumerable opportunities for our team and partners.</p><a class="btn quiet" href="/team">Meet our team</a></div>
  <div class="landscape">${photo('counter', "Front counter of a Dave's Hot Chicken with colorful murals", { sizes: '(min-width: 900px) 560px, 92vw' })}</div>
</div></section>
${path}
<section class="band"><div class="wrap"><h2>Careers by store</h2><ul class="roles">${locations.filter((l) => l.status !== 'future').map(role).join('\n')}</ul>
<p class="notice">When you arrive for your interview, please ask for a manager.</p></div></section>`;
}

const privacy = () => `${head('Privacy Policy')}
<section class="band"><div class="wrap narrow prose">
${wrap('p', fill('privacy policy text, reviewed and approved, with an effective date'))}
<p>This page explains, in plain English, what this website collects and why.</p>
<h2>What you send us</h2><p>When you use a form, we receive what you type, such as your name, email, phone number and the details of your request. We use it to answer you and to route your request to the right restaurant.</p>
<h2>How you found us</h2><p>We remember the page you first landed on, the site that sent you, and any campaign tags in the link. This is kept in your browser for up to 90 days, and it is included with a form if you send one.</p>
<h2>Website statistics</h2><p>We may use Google Analytics to see which pages are visited and which buttons are used. This can involve cookies. You can block them in your browser settings and the site will still work.</p>
<h2>Who can see it</h2><p>Our team and the services that run this website, including Cloudflare and Google. We do not sell what you send us.</p>
<h2>Questions</h2><p>To ask about your information or have it deleted, use our <a href="/contact">contact page</a>.</p>
</div></section>`;

const missing = () => `${head('Page not found', "We couldn't find that page. It may have moved.")}
<section class="band"><div class="wrap buttons"><a class="btn" href="/">Go home</a><a class="btn quiet" href="/locations">Find a location</a></div></section>`;

// ---------------------------------------------------------------- The list of pages
const storeTitle = (l) => `Dave's Hot Chicken ${l.title} | DHC of Kansas`;
export const pages = [
  { path: '/', title: 'DHC of Kansas | Kansas-based hospitality', description: "DHC of Kansas is a family-owned Dave's Hot Chicken franchise group. Find a Kansas location, partner with a store, or join the team.", body: home, schema: () => [organization()] },
  { path: '/our-story', title: 'Our Story & Vision', description: "Three generations and 40+ years in franchising. Meet the family behind Dave's Hot Chicken in Kansas, and see where we're headed.", body: story, trail: [['Our Story', '/our-story']] },
  { path: '/locations', title: "Dave's Hot Chicken Locations in Kansas", description: "Find Dave's Hot Chicken in Kansas: East Wichita is open now, with Manhattan, West Wichita, Lawrence and Topeka on the way.", body: locationsPage, trail: [['Locations', '/locations']] },
  ...locations.map((l) => ({
    path: locationUrl(l), title: storeTitle(l),
    description: l.status === 'open' ? `Visit Dave's Hot Chicken at ${fullAddress(l)}. Get directions, meet the team, and partner with the store.` : `Dave's Hot Chicken in ${l.name}, Kansas: ${l.opening_label.toLowerCase()}. See the latest and get in touch about partnering early.`,
    body: () => storePage(l), schema: () => (l.status === 'open' ? [restaurant(l)] : []), trail: [['Locations', '/locations'], [l.name, locationUrl(l)]],
  })),
  { path: '/partner', title: 'Partner With Us', description: "Fundraisers, catering, sponsorships, real estate and creator collabs with Dave's Hot Chicken in Kansas. Choose a store and tell us your idea.", body: partnerPage, trail: [['Partner With Us', '/partner']], bar: false, form: true },
  { path: '/careers', title: 'Careers', description: "Grow, take on leadership and build toward your own goals at Dave's Hot Chicken in Kansas.", body: careers, trail: [['Careers', '/careers']] },
  { path: '/contact', title: 'Contact', description: 'Send DHC of Kansas a question, guest feedback, a media inquiry or a vendor note.', body: contactPage, trail: [['Contact', '/contact']], bar: false, form: true },
  { path: '/team', title: 'Our Team', description: 'Meet the general managers and assistant general managers leading DHC of Kansas restaurants.', body: teamPage, trail: [['Our Team', '/team']] },
  { path: '/eom', title: 'Employee of the Month', description: 'Employee of the Month winners at each DHC of Kansas restaurant.', body: eomPage, trail: [['Employee of the Month', '/eom']] },
  ...locations.map((l) => ({ path: `/${l.eom_page}`, title: `${l.name} Employee of the Month`, description: `Employee of the Month winners at DHC of Kansas ${l.name}.`, body: () => eomStore(l), trail: [['Employee of the Month', '/eom'], [l.name, `/${l.eom_page}`]] })),
  { path: '/privacy', title: 'Privacy Policy', description: 'What the DHC of Kansas website collects, and why.', body: privacy, trail: [['Privacy Policy', '/privacy']], bar: false },
  { path: '/404', title: 'Page not found', description: 'That page could not be found.', body: missing, index: false, bar: false },
];
