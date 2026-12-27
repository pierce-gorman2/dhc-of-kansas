// Scoreboard and shop pages. Admin screens load from admin.js, which only the admin can open.
import { ANSWERS, groupMessage, monthName, rankStores, scoreColor, vimeoEmbedUrl } from './lib/core.js';

export const isAdmin = document.body.dataset.role === 'admin';
export const app = document.getElementById('app');

/** Builds an element. Text is always added as text, never as HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (['value', 'checked', 'disabled', 'selected', 'hidden'].includes(key)) el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}

export async function api(path, { method = 'GET', data, raw, keepalive } = {}) {
  let res;
  try {
    res = await fetch(`/shops/api/${path}`, {
      method, keepalive, body: raw ?? (data && JSON.stringify(data)),
      headers: raw ? { 'Content-Type': 'image/jpeg' } : data ? { 'Content-Type': 'application/json' } : {},
    });
  } catch {
    throw Object.assign(new Error('Could not reach the site. Check your connection.'), { offline: true });
  }
  const out = await res.json().catch(() => ({ error: 'Something went wrong. Please try again.' }));
  if (!res.ok) throw Object.assign(new Error(out.error), { status: res.status });
  return out;
}

export const show = (...nodes) => app.replaceChildren(...nodes.flat().filter(Boolean));
export const dateText = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

export function scoreBadge(score, cutoffs, size = '') {
  return h('span', { class: `score ${scoreColor(score, cutoffs)} ${size}` }, score == null ? '–' : String(score));
}

const option = (value, label, chosen) => h('option', { value, selected: value === chosen }, label);

// ---------------------------------------------------------------- Scoreboard

async function scoreboard() {
  const data = await api('board');
  const thisMonth = data.today.slice(0, 7);
  const thisYear = data.today.slice(0, 4);
  const months = [...new Set([thisMonth, ...data.shops.map((s) => s.visit_date.slice(0, 7))])].sort().reverse();
  const past = months.filter((m) => m !== thisMonth);
  // Early in a month nobody has a score yet, so open on the newest month that does.
  let period = data.shops.length ? data.shops[0].visit_date.slice(0, 7) : thisMonth;
  let store = '';
  let month = '';

  const ranking = h('section', { class: 'block', 'aria-label': 'Rankings' });
  const list = h('section', { class: 'block', 'aria-label': 'Shops' });

  const drawRanking = () => {
    const rows = rankStores(data.stores, period === 'all' ? data.shops : data.shops.filter((s) => s.visit_date.startsWith(period)));
    const tab = (value, label) => h('button', { type: 'button', 'aria-pressed': String(period === value), onclick: () => { period = value; drawRanking(); } }, label);
    ranking.replaceChildren(
      h('div', { class: 'block-head' },
        h('h1', {}, period === 'all' ? 'Overall' : monthName(period)),
        h('div', { class: 'controls' },
          h('div', { class: 'switch', role: 'group', 'aria-label': 'Rankings period' }, tab(thisMonth, 'This month'), tab('all', 'Overall')),
          past.length ? h('select', { 'aria-label': 'Past months', class: past.includes(period) ? 'chosen' : '', onchange: (e) => { if (e.target.value) { period = e.target.value; drawRanking(); } } },
            option('', 'Past months', period), past.map((m) => option(m, monthName(m), period))) : null)),
      rows.length ? h('table', { class: 'ranks' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Rank'), h('th', { scope: 'col' }, 'Store'), h('th', { scope: 'col', class: 'num' }, 'Avg score'), h('th', { scope: 'col', class: 'num' }, 'Shops'))),
        h('tbody', {}, rows.map((r) => (r.rank
          ? h('tr', {}, h('td', { class: 'rank' }, String(r.rank)), h('th', { scope: 'row' }, r.name), h('td', { class: 'num' }, scoreBadge(r.average, data.cutoffs, 'big')), h('td', { class: 'num' }, String(r.shops)))
          : h('tr', { class: 'empty' }, h('td', { class: 'rank' }, '–'), h('th', { scope: 'row' }, r.name), h('td', { class: 'num', colspan: '2' }, 'No shops yet'))))))
        : h('p', { class: 'quiet' }, isAdmin ? ['No stores yet. ', h('a', { href: '/shops/new' }, 'Add your first store')] : 'No stores yet.'));
  };

  const row = (s, draft) => h('a', { class: 'shop-row', href: draft ? `/shops/edit/${s.id}` : `/shops/s/${s.id}` },
    h('span', { class: 'shop-store' }, s.store),
    h('span', { class: 'shop-week' }, s.week_label, s.visit_date.startsWith(thisYear) ? '' : `, ${s.visit_date.slice(0, 4)}`),
    draft ? h('span', { class: 'tag' }, 'Draft') : scoreBadge(s.score, data.cutoffs));

  const drawList = () => {
    const found = data.shops.filter((s) => (!store || String(s.store_id) === store) && (!month || s.visit_date.startsWith(month)));
    const stores = data.stores.filter((s) => s.active || data.shops.some((x) => x.store_id === s.id));
    list.replaceChildren(
      h('div', { class: 'block-head' }, h('h2', {}, 'Shops'),
        h('div', { class: 'controls' },
          h('select', { 'aria-label': 'Filter by store', onchange: (e) => { store = e.target.value; drawList(); } }, option('', 'All stores', store), stores.map((s) => option(String(s.id), s.name, store))),
          h('select', { 'aria-label': 'Filter by month', onchange: (e) => { month = e.target.value; drawList(); } }, option('', 'All months', month), months.map((m) => option(m, monthName(m), month))))),
      found.length ? h('div', { class: 'rows' }, found.map((s) => row(s))) : h('p', { class: 'quiet' }, data.shops.length ? 'No shops match those filters.' : 'No shops published yet.'));
  };

  drawRanking();
  drawList();
  show(ranking,
    data.drafts?.length ? h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', {}, 'Your drafts'), h('p', { class: 'quiet' }, 'Only you can see these.')), h('div', { class: 'rows' }, data.drafts.map((s) => row(s, true)))) : null,
    list);
}

// ---------------------------------------------------------------- Video

/** Vimeo player that reshapes itself for upright phone videos. */
export function videoPlayer(id, hash) {
  const frame = h('iframe', {
    src: vimeoEmbedUrl(id, hash), title: 'Mystery shop video', allow: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
    allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
  });
  const box = h('div', { class: 'video' }, frame);
  const size = {};
  const listen = (event) => {
    if (event.source !== frame.contentWindow || event.origin !== 'https://player.vimeo.com') return;
    let msg = event.data;
    try { if (typeof msg === 'string') msg = JSON.parse(msg); } catch { return; }
    if (msg?.event === 'ready') for (const method of ['getVideoWidth', 'getVideoHeight']) frame.contentWindow.postMessage(JSON.stringify({ method }), 'https://player.vimeo.com');
    if (msg?.method === 'getVideoWidth') size.w = Number(msg.value);
    if (msg?.method === 'getVideoHeight') size.h = Number(msg.value);
    if (size.w > 0 && size.h > size.w) box.classList.add('upright');
  };
  addEventListener('message', listen);
  return box;
}

// ---------------------------------------------------------------- Photos

export function openPhoto(ids, at) {
  const img = h('img', { alt: '' });
  const count = h('span', { class: 'viewer-count' });
  const go = (step) => {
    at = (at + step + ids.length) % ids.length;
    img.src = `/shops/photo/${ids[at]}`;
    img.alt = `Photo ${at + 1} of ${ids.length}`;
    count.textContent = `${at + 1} / ${ids.length}`;
  };
  const many = ids.length > 1;
  let startX = null;
  const dialog = h('dialog', { class: 'viewer', 'aria-label': 'Photo', onclose: () => dialog.remove(),
    onclick: (e) => { if (e.target === dialog || e.target === img) dialog.close(); },
    onkeydown: (e) => { if (many && e.key === 'ArrowRight') go(1); if (many && e.key === 'ArrowLeft') go(-1); },
    ontouchstart: (e) => { startX = e.touches.length === 1 ? e.touches[0].clientX : null; },
    ontouchend: (e) => { const dx = startX == null ? 0 : e.changedTouches[0].clientX - startX; if (many && Math.abs(dx) > 50) { e.preventDefault(); go(dx < 0 ? 1 : -1); } },
  }, img,
  h('button', { type: 'button', class: 'viewer-close', 'aria-label': 'Close photo', onclick: () => dialog.close() }, '×'),
  many ? [h('button', { type: 'button', class: 'viewer-prev', 'aria-label': 'Previous photo', onclick: () => go(-1) }, '‹'), h('button', { type: 'button', class: 'viewer-next', 'aria-label': 'Next photo', onclick: () => go(1) }, '›'), count] : null);
  document.body.append(dialog);
  go(0);
  dialog.showModal();
}

// ---------------------------------------------------------------- Shop page

export function copyButton(shop) {
  const message = groupMessage(shop, `${location.origin}/shops/s/${shop.id}`);
  const box = h('textarea', { class: 'copy-text', rows: '6', readonly: true, 'aria-label': 'Message for the group text' });
  box.value = message;
  const button = h('button', { type: 'button', class: 'btn', onclick: async () => {
    try { await navigator.clipboard.writeText(message); button.textContent = 'Copied'; } catch { box.focus(); box.select(); button.textContent = 'Press and hold the text to copy'; }
    setTimeout(() => { button.textContent = 'Copy message'; }, 2500);
  } }, 'Copy message');
  return h('div', { class: 'copy' }, box, button);
}

async function shopPage(id) {
  const shop = await api(`shops/${id}`);
  document.title = `${shop.store} · ${shop.week_label} | DHC Kansas`;
  const photos = (kind, title) => {
    const ids = shop.photos.filter((p) => p.kind === kind).map((p) => p.id);
    return h('section', { class: 'block' }, h('h2', {}, title), ids.length
      ? h('div', { class: 'thumbs' }, ids.map((pid, i) => h('button', { type: 'button', 'aria-label': `Open photo ${i + 1} full screen`, onclick: () => openPhoto(ids, i) }, h('img', { src: `/shops/photo/${pid}`, alt: `${title.slice(0, -1)} ${i + 1}`, loading: 'lazy' }))))
      : h('p', { class: 'quiet' }, 'No photos for this shop.'));
  };
  const order = { no: 0, yes: 1, na: 2 };
  const answers = [...shop.scorecard].sort((a, b) => (order[a.answer] ?? 3) - (order[b.answer] ?? 3));
  show(
    h('a', { class: 'back', href: '/shops' }, '← Scoreboard'),
    h('header', { class: 'shop-head' },
      h('div', {}, h('h1', {}, shop.store), h('p', { class: 'shop-when' }, shop.week_label), h('p', { class: 'quiet' }, dateText(shop.visit_date))),
      scoreBadge(shop.score, shop.cutoffs, 'huge')),
    shop.status === 'draft' ? h('p', { class: 'notice' }, 'This is a draft. Only you can see it.') : null,
    h('div', { class: 'winfix' },
      h('div', { class: 'panel win' }, h('h2', {}, 'Win'), h('p', {}, shop.win)),
      h('div', { class: 'panel fix' }, h('h2', {}, 'Fix'), h('p', {}, shop.fix))),
    h('section', { class: 'block' }, h('h2', {}, 'Video'), shop.vimeo_id ? videoPlayer(shop.vimeo_id, shop.vimeo_hash) : h('p', { class: 'quiet' }, 'No video for this shop.')),
    photos('food', 'Food photos'),
    photos('bathroom', 'Bathroom photos'),
    h('section', { class: 'block' }, h('h2', {}, 'Scorecard'),
      h('ul', { class: 'answers' }, answers.map((q) => h('li', {},
        h('div', {}, h('p', {}, q.text, q.double ? h('span', { class: 'double' }, 'Double') : null), q.comment ? h('p', { class: 'comment' }, q.comment) : null),
        h('span', { class: `answer ${q.answer}` }, ANSWERS[q.answer] || '–'))))),
    isAdmin ? h('section', { class: 'block admin-tools' }, h('h2', {}, 'Admin'), shop.status === 'published' ? copyButton(shop) : null, h('a', { class: 'btn ghost', href: `/shops/edit/${id}` }, 'Edit this shop')) : null);
}

// ---------------------------------------------------------------- Start

document.getElementById('logout').addEventListener('click', async () => {
  try { await api('logout', { method: 'POST' }); location.href = '/shops'; } catch (e) { alert(e.message); }
});

export function showError(error) {
  if (error.status === 401) { location.reload(); return; }
  if (!error.status && !error.offline) console.error(error);
  show(h('div', { class: 'panel login' }, h('h1', {}, error.status === 404 ? 'Page not found' : 'Sorry'),
    h('p', {}, error.status === 404 ? 'That shop does not exist, or it has not been published.' : error.message),
    h('a', { class: 'btn', href: '/shops' }, 'Go to the scoreboard')));
}

async function start() {
  const [area, id] = location.pathname.replace(/^\/shops\/?/, '').split('/');
  for (const link of document.querySelectorAll('.nav-links a')) if (link.pathname === location.pathname.replace(/\/$/, '')) link.setAttribute('aria-current', 'page');
  if (!area) return scoreboard();
  if (area === 's') return shopPage(id);
  const admin = await import('./admin.js');
  if (area === 'new') return admin.newShop();
  if (area === 'edit') return admin.editShop(id);
  return admin.settings();
}
// Wait a tick so admin.js can safely import from this file.
queueMicrotask(() => start().catch(showError));
