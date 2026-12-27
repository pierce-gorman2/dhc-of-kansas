// Admin only: add, score, publish and edit shops, and change settings.
import { ANSWERS, SECTIONS, missingToPublish, monthName, parseVimeo, scoreOf, vimeoLink, weekLabel } from './lib/core.js';
import { api, copyButton, h, openPhoto, scoreBadge, show, showError, videoPlayer } from './app.js';

const field = (label, control, hint) => h('label', { class: 'field' }, h('span', {}, label), control, hint ? h('small', {}, hint) : null);

// ---------------------------------------------------------------- Add a shop

export async function newShop() {
  let { stores, today } = await api('board');
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const fail = (e) => { error.textContent = e.message; error.hidden = false; };
  const date = h('input', { type: 'date', value: today, max: today, required: true });
  const week = h('p', { class: 'quiet' });
  const drawWeek = () => { week.textContent = date.value ? weekLabel(date.value) : ''; };
  date.addEventListener('input', drawWeek);
  drawWeek();
  const picks = h('div', { class: 'picks' });
  const name = h('input', { type: 'text', maxlength: '40', placeholder: 'Store number or name', 'aria-label': 'New store' });
  const heading = h('h2', {});
  const drawStores = () => { heading.textContent = stores.some((s) => s.active) ? 'Which store?' : 'Add your first store'; picks.replaceChildren(...stores.filter((s) => s.active).map((s) => h('button', { type: 'button', class: 'pick', onclick: async (e) => {
    if (!date.value) { fail(new Error('Pick the visit date first.')); return; }
    e.currentTarget.disabled = true;
    try {
      const made = await api('shops', { method: 'POST', data: { store_id: s.id, visit_date: date.value } });
      location.replace(`/shops/edit/${made.id}`);
    } catch (err) { fail(err); drawStores(); }
  } }, s.name))); };
  const addStore = async (e) => {
    e.preventDefault();
    error.hidden = true;
    try { ({ stores } = await api('stores', { method: 'POST', data: { name: name.value } })); name.value = ''; drawStores(); } catch (err) { fail(err); }
  };
  drawStores();
  show(h('h1', {}, 'Add a shop'),
    h('div', { class: 'panel stack' },
      field('Visit date', date), week,
      heading, picks, error,
      h('form', { class: 'inline', onsubmit: addStore }, name, h('button', { class: 'btn ghost', type: 'submit' }, 'Add store'))),
    h('p', { class: 'quiet' }, 'Tap a store to start. It saves as a draft that only you can see.'));
}

// ---------------------------------------------------------------- Photo shrinking

/** Redraws the photo smaller as a new JPEG, which also drops its location data. */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); } catch { throw new Error(`This browser can't read ${file.name}. On a computer, save iPhone photos as JPEG first.`); }
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = h('canvas', { width: String(Math.round(img.naturalWidth * scale)), height: String(Math.round(img.naturalHeight * scale)) });
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => { canvas.toBlob(done, 'image/jpeg', 0.82); });
    canvas.width = canvas.height = 0; // iPhones run short of memory otherwise
    if (!blob) throw new Error(`Could not shrink ${file.name}. Try again.`);
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

function photoPicker(shop, kind, title, reminder) {
  const grid = h('div', { class: 'thumbs' });
  const status = h('p', { class: 'quiet', role: 'status' });
  const mine = () => shop.photos.filter((p) => p.kind === kind);
  const draw = () => grid.replaceChildren(...mine().map((p, i) => h('div', { class: 'thumb' },
    h('button', { type: 'button', 'aria-label': `Open photo ${i + 1}`, onclick: () => openPhoto(mine().map((x) => x.id), i) }, h('img', { src: `/shops/photo/${p.id}`, alt: `${title} ${i + 1}` })),
    h('button', { type: 'button', class: 'remove', 'aria-label': `Delete photo ${i + 1}`, onclick: async () => {
      if (!confirm('Delete this photo?')) return;
      try { await api(`photos/${p.id}`, { method: 'DELETE' }); shop.photos = shop.photos.filter((x) => x.id !== p.id); draw(); } catch (e) { status.textContent = e.message; }
    } }, '×'))));
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'file', onchange: async () => {
    const files = [...input.files];
    const problems = [];
    input.disabled = true;
    for (const [i, file] of files.entries()) {
      status.textContent = `Adding photo ${i + 1} of ${files.length}…`;
      try { shop.photos.push(await api(`shops/${shop.id}/photos?kind=${kind}`, { method: 'POST', raw: await shrink(file) })); draw(); } catch (e) { problems.push(e.message); }
    }
    input.disabled = false;
    input.value = '';
    status.textContent = problems.length ? `${problems.length} not added. ${[...new Set(problems)].join(' ')}` : '';
  } });
  draw();
  return h('div', { class: 'photos' }, h('h2', {}, title), reminder ? h('p', { class: 'reminder' }, reminder) : null, grid,
    h('label', { class: 'btn ghost' }, `Add ${kind} photos`, input), status);
}

// ---------------------------------------------------------------- Score and edit

export async function editShop(id) {
  const [shop, { stores, today }] = await Promise.all([api(`shops/${id}`), api('board')]);
  const live = shop.status === 'published';
  document.body.classList.add('editing');

  // ---- Saving. Drafts save themselves; published shops wait for "Save changes".
  let pending = {};
  let timer;
  let running = null;
  const status = h('span', { class: 'save-status', role: 'status' }, live ? 'Published' : 'Draft saved');
  const error = h('p', { class: 'error', role: 'alert', hidden: true });
  const isDirty = () => Object.keys(pending).length > 0;
  const say = (words) => { status.textContent = words; };

  const change = (patch) => {
    const { answers, ...rest } = patch;
    Object.assign(pending, rest);
    if (answers) {
      pending.answers ||= {};
      for (const [qid, value] of Object.entries(answers)) pending.answers[qid] = { ...pending.answers[qid], ...value };
    }
    error.hidden = true;
    if (live) { say('Not saved yet'); saveButton.disabled = false; return; }
    say('Saving…');
    clearTimeout(timer);
    timer = setTimeout(() => save().catch(() => {}), 700);
  };

  // One save at a time, so an older save can never land on top of a newer one.
  async function save({ keepalive = false } = {}) {
    clearTimeout(timer);
    if (running) await running.catch(() => {});
    if (!isDirty()) return;
    const sending = pending;
    pending = {};
    running = api(`shops/${id}`, { method: 'PUT', data: sending, keepalive });
    try {
      const saved = await running;
      Object.assign(shop, { week_label: saved.week_label, week_custom: saved.week_custom });
      if (document.activeElement !== week) week.value = saved.week_label;
      if (!isDirty()) { say(live ? 'Changes saved' : 'Draft saved'); if (live) saveButton.disabled = true; }
    } catch (e) {
      // Keep what was typed, with anything newer on top, and try again.
      const newer = pending;
      pending = { ...sending, ...newer };
      if (sending.answers || newer.answers) {
        pending.answers = { ...sending.answers };
        for (const [qid, value] of Object.entries(newer.answers || {})) pending.answers[qid] = { ...pending.answers[qid], ...value };
      }
      say('Not saved');
      if (e.status === 401) error.replaceChildren('You were logged out. ', h('a', { href: '/shops', target: '_blank' }, 'Log in in a new tab'), ', then come back here.');
      else error.textContent = e.message;
      error.hidden = false;
      if (!live && (e.offline || e.status === 401 || e.status >= 500)) timer = setTimeout(() => save().catch(() => {}), 5000);
      throw e;
    } finally { running = null; }
  }
  const saveButton = h('button', { type: 'button', class: 'btn', disabled: true, onclick: () => save().catch(() => {}) }, 'Save changes');
  document.addEventListener('visibilitychange', () => { if (document.hidden && !live && isDirty()) save({ keepalive: true }).catch(() => {}); });
  addEventListener('beforeunload', (e) => { if (isDirty() || running) e.preventDefault(); });

  // ---- Details
  const week = h('input', { type: 'text', maxlength: '60', value: shop.week_label, onchange: () => { change({ week_label: week.value }); if (!live) save().catch(() => {}); } });
  const visit = h('input', { type: 'date', value: shop.visit_date, max: today, onchange: () => { if (visit.value) { change({ visit_date: visit.value }); if (!live) save().catch(() => {}); } } });
  const storePick = h('select', { onchange: () => { change({ store_id: Number(storePick.value) }); if (!live) save().catch(() => {}); } },
    stores.filter((s) => s.active || s.id === shop.store_id).map((s) => h('option', { value: String(s.id), selected: s.id === shop.store_id }, s.name)));

  // ---- Video
  const media = h('div', { class: 'media' });
  const linkNote = h('small', {});
  let playing = '';
  const drawVideo = () => {
    const key = `${shop.vimeo_id}/${shop.vimeo_hash}`;
    if (key === playing) return;
    playing = key;
    media.replaceChildren(shop.vimeo_id ? videoPlayer(shop.vimeo_id, shop.vimeo_hash) : h('p', { class: 'video-empty' }, 'Paste the Vimeo link and the video shows here.'));
  };
  const link = h('input', { type: 'text', inputmode: 'url', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: 'https://vimeo.com/…', value: vimeoLink(shop.vimeo_id, shop.vimeo_hash), oninput: () => {
    const found = link.value.trim() ? parseVimeo(link.value) : { id: '', hash: '' };
    linkNote.textContent = found ? '' : 'That does not look like a Vimeo video link yet, so it is not saved.';
    if (!found) return;
    Object.assign(shop, { vimeo_id: found.id, vimeo_hash: found.hash });
    change({ vimeo_id: found.id, vimeo_hash: found.hash });
    drawVideo();
  } });

  // ---- Questions
  const total = h('div', { class: 'live-score', 'aria-live': 'polite' });
  const drawScore = () => {
    const left = shop.scorecard.filter((q) => !q.answer).length;
    total.replaceChildren(scoreBadge(scoreOf(shop.scorecard), shop.cutoffs, 'big'), h('span', {}, left ? `${left} left to answer` : 'All answered'));
  };
  const question = (q) => {
    const comment = h('textarea', { rows: '2', maxlength: '1000', placeholder: 'Comment (optional)', 'aria-label': `Comment: ${q.text}`, hidden: !q.comment, oninput: () => { q.comment = comment.value; change({ answers: { [q.id]: { comment: q.comment } } }); } });
    comment.value = q.comment;
    const more = h('button', { type: 'button', class: 'link', hidden: Boolean(q.comment), onclick: () => { comment.hidden = false; more.hidden = true; comment.focus(); } }, 'Add a comment');
    return h('fieldset', { class: 'question' }, h('legend', {}, q.text, q.double ? h('span', { class: 'double' }, 'Double') : null),
      h('div', { class: 'choices' }, Object.entries(ANSWERS).map(([value, label]) => h('label', { class: `choice ${value}` },
        h('input', { type: 'radio', name: `q-${q.id}`, value, checked: q.answer === value, onchange: () => { q.answer = value; drawScore(); change({ answers: { [q.id]: { answer: value } } }); } }), h('span', {}, label)))),
      more, comment);
  };
  const words = (key, label, hint) => {
    const box = h('textarea', { rows: '2', maxlength: '1000', oninput: () => { shop[key] = box.value; change({ [key]: box.value }); } });
    box.value = shop[key];
    return field(label, box, hint);
  };

  // ---- Publish, unpublish, delete
  const publish = h('button', { type: 'button', class: 'btn', onclick: async () => {
    const missing = missingToPublish(shop);
    if (missing.length) { error.textContent = `Still needed: ${missing.join(', ')}.`; error.hidden = false; return; }
    const skipped = [!shop.vimeo_id && 'a video', !shop.photos.length && 'photos'].filter(Boolean);
    if (skipped.length && !confirm(`This shop has no ${skipped.join(' or ').replace('a ', '')}. Publish anyway?`)) return;
    publish.disabled = true;
    try {
      await save();
      const done = await api(`shops/${id}/publish`, { method: 'POST' });
      document.body.classList.remove('editing');
      scrollTo(0, 0);
      show(h('div', { class: 'panel stack published' }, h('h1', {}, 'Published'), h('p', {}, `${done.store} · ${done.week_label}. Managers can see it now.`),
        copyButton({ id, ...done }), h('a', { class: 'btn ghost', href: `/shops/s/${id}` }, 'View the shop'), h('a', { class: 'btn ghost', href: '/shops' }, 'Go to the scoreboard')));
    } catch (e) { error.textContent = e.message; error.hidden = false; publish.disabled = false; }
  } }, 'Publish');
  const act = (question_, run) => async () => { if (!confirm(question_)) return; try { await run(); } catch (e) { error.textContent = e.message; error.hidden = false; } };
  const unpublish = h('button', { type: 'button', class: 'btn ghost', onclick: act('Hide this shop from managers and turn it back into a draft?', async () => {
    if (isDirty()) await save();
    await api(`shops/${id}/unpublish`, { method: 'POST' });
    location.reload();
  }) }, 'Unpublish');
  const remove = h('button', { type: 'button', class: 'btn danger', onclick: act(`Delete this ${live ? 'published shop' : 'draft'} and its photos? This cannot be undone.`, async () => {
    clearTimeout(timer);
    if (running) await running.catch(() => {});
    pending = {};
    await api(`shops/${id}`, { method: 'DELETE' });
    location.replace('/shops');
  }) }, live ? 'Delete shop' : 'Delete draft');

  drawVideo();
  drawScore();
  show(
    h('a', { class: 'back', href: '/shops' }, '← Scoreboard'),
    h('h1', {}, live ? 'Edit shop' : 'Score a shop'),
    h('div', { class: 'panel stack' },
      h('div', { class: 'pair' }, field('Store', storePick), field('Visit date', visit), field('Week', week, 'Fills in by itself. Clear it to go back to automatic.')),
      field('Vimeo link', link, linkNote),
      h('div', { class: 'pair' }, photoPicker(shop, 'food', 'Food photos'), photoPicker(shop, 'bathroom', 'Bathroom photos', 'Empty bathroom only. No people, no video.'))),
    h('div', { class: 'score-zone' },
      h('div', { class: 'pinned' }, media, h('div', { class: 'live' }, total, status)),
      h('div', { class: 'questions' },
        Object.entries(SECTIONS).map(([key, title]) => {
          const list = shop.scorecard.filter((q) => q.section === key);
          return list.length ? h('section', {}, h('h2', {}, title), list.map(question)) : null;
        }),
        h('section', { class: 'stack' }, h('h2', {}, 'Wrap up'), words('win', 'One win'), words('fix', 'One fix'), h('p', { class: 'quiet' }, "Managers see everything you type. Leave out the shopper's name.")),
        error,
        h('div', { class: 'actions' }, live ? [saveButton, unpublish] : publish, remove))));
}

// ---------------------------------------------------------------- Settings

export async function settings() {
  const [board, saved] = await Promise.all([api('board'), api('settings')]);
  let { stores } = board;
  let questions = saved.questions;

  const note = () => h('p', { class: 'quiet', role: 'status' });
  const attempt = async (where, run, done = 'Saved') => {
    where.className = 'quiet';
    where.textContent = 'Saving…';
    try { await run(); where.textContent = done; return true; } catch (e) {
      if (e.status === 401) showError(e);
      where.className = 'error';
      where.textContent = e.message;
      return false;
    }
  };

  // Stores
  const storeNote = note();
  const storeList = h('div', { class: 'edit-list' });
  const drawStores = () => storeList.replaceChildren(...stores.map((s) => {
    const name = h('input', { type: 'text', value: s.name, maxlength: '40', 'aria-label': 'Store name', onchange: () => put({ name: name.value, active: s.active }) });
    const put = (data) => attempt(storeNote, async () => { ({ stores } = await api(`stores/${s.id}`, { method: 'PUT', data })); drawStores(); });
    return h('div', { class: s.active ? 'edit-row' : 'edit-row off' }, name,
      h('button', { type: 'button', class: 'link', onclick: () => put({ name: s.name, active: !s.active }) }, s.active ? 'Hide' : 'Show'),
      h('button', { type: 'button', class: 'link', onclick: () => { if (confirm(`Delete store ${s.name}?`)) attempt(storeNote, async () => { ({ stores } = await api(`stores/${s.id}`, { method: 'DELETE' })); drawStores(); }, 'Deleted'); } }, 'Delete'));
  }));
  const newName = h('input', { type: 'text', maxlength: '40', placeholder: 'Store number or name', 'aria-label': 'New store' });

  // Colors
  const colorNote = note();
  const green = h('input', { type: 'number', min: '1', max: '100', value: saved.cutoffs.green, inputmode: 'numeric' });
  const yellow = h('input', { type: 'number', min: '1', max: '100', value: saved.cutoffs.yellow, inputmode: 'numeric' });

  // Questions
  const questionNote = note();
  const questionList = h('div', { class: 'edit-list' });
  const drawQuestions = () => questionList.replaceChildren(...Object.entries(SECTIONS).flatMap(([section, title]) => {
    const inSection = questions.filter((q) => q.section === section);
    return [h('h3', {}, title), ...inSection.map((q, i) => {
      const swap = (other) => { const a = questions.indexOf(q); const b = questions.indexOf(other); [questions[a], questions[b]] = [questions[b], questions[a]]; drawQuestions(); questionNote.textContent = 'Not saved yet'; };
      return h('div', { class: 'edit-row' },
        h('textarea', { rows: '1', maxlength: '200', value: q.text, 'aria-label': 'Question', oninput: (e) => { q.text = e.target.value; questionNote.textContent = 'Not saved yet'; } }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: q.double, onchange: (e) => { q.double = e.target.checked; questionNote.textContent = 'Not saved yet'; } }), 'Double'),
        h('button', { type: 'button', class: 'link', 'aria-label': 'Move up', disabled: i === 0, onclick: () => swap(inSection[i - 1]) }, '↑'),
        h('button', { type: 'button', class: 'link', 'aria-label': 'Move down', disabled: i === inSection.length - 1, onclick: () => swap(inSection[i + 1]) }, '↓'),
        h('button', { type: 'button', class: 'link', onclick: () => { questions = questions.filter((x) => x !== q); drawQuestions(); questionNote.textContent = 'Not saved yet'; } }, 'Remove'));
    }), h('button', { type: 'button', class: 'link add', onclick: () => { questions.push({ section, double: false, text: '' }); drawQuestions(); [...questionList.querySelectorAll('textarea')].find((t) => !t.value)?.focus(); } }, '+ Add a question')];
  }));

  drawStores();
  drawQuestions();
  show(h('h1', {}, 'Settings'),
    h('section', { class: 'panel stack' }, h('h2', {}, 'Stores'), storeList,
      h('form', { class: 'inline', onsubmit: (e) => { e.preventDefault(); attempt(storeNote, async () => { ({ stores } = await api('stores', { method: 'POST', data: { name: newName.value } })); newName.value = ''; drawStores(); }, 'Added'); } }, newName, h('button', { class: 'btn ghost', type: 'submit' }, 'Add store')), storeNote),
    h('form', { class: 'panel stack', onsubmit: (e) => { e.preventDefault(); attempt(colorNote, () => api('settings', { method: 'PUT', data: { cutoffs: { green: Number(green.value), yellow: Number(yellow.value) } } })); } },
      h('h2', {}, 'Score colors'), h('div', { class: 'pair' }, field('Green starts at', green), field('Yellow starts at', yellow)), h('p', { class: 'quiet' }, 'Anything below yellow is red.'), h('button', { class: 'btn', type: 'submit' }, 'Save colors'), colorNote),
    h('section', { class: 'panel stack' }, h('h2', {}, 'Questions'), h('p', { class: 'quiet' }, 'Changes apply to shops you start after saving. Past scores and drafts keep their own questions.'), questionList,
      h('button', { type: 'button', class: 'btn', onclick: () => attempt(questionNote, async () => { await api('settings', { method: 'PUT', data: { questions } }); ({ questions } = await api('settings')); drawQuestions(); }) }, 'Save questions'), questionNote),
    h('section', { class: 'panel stack' }, h('h2', {}, 'Backup'), h('p', { class: 'quiet' }, `Every shop, score, answer and comment, through ${monthName(board.today)}. Photos and videos are not included.`),
      h('div', { class: 'actions' }, h('a', { class: 'btn', href: '/shops/api/backup.csv', download: '' }, 'Download spreadsheet'), h('a', { class: 'btn ghost', href: '/shops/api/backup.json', download: '' }, 'Download full backup'))));
}
