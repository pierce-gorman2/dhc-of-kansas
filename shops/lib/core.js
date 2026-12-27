// The rules: scoring, rankings, week labels, video links. Used by both the
// server and the browser, so there is only one version of each rule.

export const DEFAULT_CUTOFFS = { green: 90, yellow: 75 };

export const DEFAULT_QUESTIONS = [
  { id: 'q1', section: 'video', double: false, text: 'Greeted promptly and warmly?' },
  { id: 'q2', section: 'video', double: true, text: 'Team member friendly and patient?' },
  { id: 'q3', section: 'video', double: false, text: 'Spice level confirmed?' },
  { id: 'q4', section: 'video', double: false, text: 'Order repeated back?' },
  { id: 'q5', section: 'video', double: false, text: 'Dining room and counter clean?' },
  { id: 'q6', section: 'shopper', double: true, text: 'Every item correct?' },
  { id: 'q7', section: 'shopper', double: true, text: 'Spice level correct?' },
  { id: 'q8', section: 'shopper', double: false, text: 'Food hot and fresh?' },
  { id: 'q9', section: 'shopper', double: false, text: 'Food looked right?' },
  { id: 'q10', section: 'shopper', double: false, text: 'Bathroom clean and stocked?' },
  { id: 'q11', section: 'shopper', double: false, text: 'Food came out in a reasonable time?' },
  { id: 'q12', section: 'shopper', double: false, text: 'Would you come back on your own money?' },
];

export const SECTIONS = { video: 'From the video', shopper: 'From the shopper or the photos' };
export const ANSWERS = { yes: 'Yes', no: 'No', na: 'N/A' };

/** Points earned / points possible, out of 100. N/A and blanks don't count. Null if nothing counts. */
export function scoreOf(scorecard) {
  let earned = 0;
  let possible = 0;
  for (const q of scorecard) {
    if (q.answer !== 'yes' && q.answer !== 'no') continue;
    const points = q.double ? 2 : 1;
    possible += points;
    if (q.answer === 'yes') earned += points;
  }
  return possible ? Math.round((earned * 100) / possible) : null;
}

export function scoreColor(score, cutoffs = DEFAULT_CUTOFFS) {
  if (score == null) return 'none';
  if (score >= cutoffs.green) return 'green';
  return score >= cutoffs.yellow ? 'yellow' : 'red';
}

/**
 * Rank stores by average score. Averages are compared as shown (whole numbers),
 * so two stores that both read 86 tie. After a tie the next rank is skipped: 1, 1, 3.
 * Stores without shops come last with a null rank; hidden stores without shops are left out.
 */
export function rankStores(stores, shops) {
  const rows = stores.map((store) => {
    const scores = shops.filter((s) => s.store_id === store.id && s.score != null).map((s) => s.score);
    const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    return { store_id: store.id, name: store.name, active: store.active, average, shops: scores.length, rank: null };
  });
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', { numeric: true });
  const ranked = rows.filter((r) => r.shops).sort((a, b) => b.average - a.average || byName(a, b));
  ranked.forEach((row, i) => {
    row.rank = i && ranked[i - 1].average === row.average ? ranked[i - 1].rank : i + 1;
  });
  return [...ranked, ...rows.filter((r) => !r.shops && r.active).sort(byName)];
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function isDate(value) {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** '2026-12' -> 'December 2026' */
export function monthName(month) {
  return `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

/** Days 1-7 are Week 1, 8-14 Week 2, 15-21 Week 3, 22-28 Week 4, 29 on Week 5. */
export function weekOf(date) {
  return Math.ceil(Number(date.slice(8, 10)) / 7);
}

/** 'December Week 1', or 'December Week 1, Shop 2' when that label is taken. */
export function weekLabel(date, taken = []) {
  const base = `${MONTHS[Number(date.slice(5, 7)) - 1]} Week ${weekOf(date)}`;
  let label = base;
  for (let n = 2; taken.includes(label); n++) label = `${base}, Shop ${n}`;
  return label;
}

/** Reads a Vimeo link, private link, or pasted embed code. Null if it isn't one. */
export function parseVimeo(input) {
  const text = String(input || '').trim().replace(/&amp;/g, '&');
  const link = text.match(/(?:https?:\/\/)?(?:www\.|player\.)?vimeo\.com\/[^\s"'<>]+/i);
  if (!link) return null;
  // The link must be the whole text, unless it is inside pasted embed code.
  if (link[0] !== text && !text.startsWith('<')) return null;
  let url;
  try {
    url = new URL(/^https?:/i.test(link[0]) ? link[0] : `https://${link[0]}`);
  } catch {
    return null;
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const at = parts.findIndex((p) => /^\d{5,}$/.test(p));
  if (at < 0) return null;
  const hash = url.searchParams.get('h') || parts[at + 1] || '';
  return { id: parts[at], hash: /^[0-9a-z]{6,40}$/i.test(hash) ? hash : '' };
}

export function vimeoEmbedUrl(id, hash) {
  return `https://player.vimeo.com/video/${id}?${hash ? `h=${hash}&` : ''}dnt=1&title=0&byline=0&portrait=0`;
}

export function vimeoLink(id, hash) {
  return id ? `https://vimeo.com/${id}${hash ? `/${hash}` : ''}` : '';
}

/** What still has to be filled in before a shop can be published. */
export function missingToPublish(shop) {
  const missing = [];
  const blank = shop.scorecard.filter((q) => !q.answer).length;
  if (blank) missing.push(`${blank} unanswered question${blank === 1 ? '' : 's'}`);
  else if (scoreOf(shop.scorecard) == null) missing.push('at least one Yes or No answer');
  if (!shop.win.trim()) missing.push('one win');
  if (!shop.fix.trim()) missing.push('one fix');
  return missing;
}

/** The message for the group text. */
export function groupMessage(shop, link) {
  const sentence = (s) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
  return `${shop.store} · ${shop.week_label} · ${shop.score}. Win: ${sentence(shop.win)} Fix: ${sentence(shop.fix)} ${link}`;
}
