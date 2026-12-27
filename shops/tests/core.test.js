import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_QUESTIONS, groupMessage, missingToPublish, parseVimeo, rankStores, scoreColor, scoreOf, weekLabel, weekOf } from '../lib/core.js';

const card = (answers) => DEFAULT_QUESTIONS.map((q) => ({ ...q, answer: answers[q.id] ?? 'yes', comment: '' }));
const stores = ['1516', '1519', '1520', '1521'].map((name, i) => ({ id: i + 1, name, active: true }));
const shop = (store_id, score) => ({ store_id, score });

test('the scorecard has 12 questions worth 15 points', () => {
  assert.equal(DEFAULT_QUESTIONS.length, 12);
  assert.deepEqual(DEFAULT_QUESTIONS.filter((q) => q.double).map((q) => q.id), ['q2', 'q6', 'q7']);
});

test('score math', () => {
  assert.equal(scoreOf(card({})), 100);
  assert.equal(scoreOf(card({ q1: 'no' })), 93); // 14 of 15
  assert.equal(scoreOf(card({ q2: 'no' })), 87); // 13 of 15, double question
  assert.equal(scoreOf(card(Object.fromEntries(DEFAULT_QUESTIONS.map((q) => [q.id, 'no'])))), 0);
});

test('N/A counts neither for nor against', () => {
  assert.equal(scoreOf(card({ q2: 'na' })), 100);
  assert.equal(scoreOf(card({ q2: 'na', q1: 'no' })), 92); // 12 of 13
  assert.equal(scoreOf(card(Object.fromEntries(DEFAULT_QUESTIONS.map((q) => [q.id, 'na'])))), null);
});

test('scores round to a whole number', () => {
  const q = (answer) => ({ answer, double: false });
  assert.equal(scoreOf([q('yes'), q('no'), q('no')]), 33);
  assert.equal(scoreOf([q('yes'), q('yes'), q('no')]), 67);
  assert.equal(scoreOf([q('yes'), ...Array(7).fill(q('no'))]), 13); // 12.5 rounds up
});

test('rankings use the average, and show the number of shops', () => {
  const rows = rankStores(stores, [shop(1, 70), shop(1, 86), shop(2, 86)]);
  assert.deepEqual(rows.map((r) => [r.rank, r.name, r.average, r.shops]), [[1, '1519', 86, 1], [2, '1516', 78, 2], [null, '1520', null, 0], [null, '1521', null, 0]]);
});

test('ties share a rank and the next rank is skipped', () => {
  const rows = rankStores(stores, [shop(1, 80), shop(2, 90), shop(3, 90), shop(4, 60)]);
  assert.deepEqual(rows.map((r) => [r.rank, r.name]), [[1, '1519'], [1, '1520'], [3, '1516'], [4, '1521']]);
});

test('averages that look the same tie', () => {
  const rows = rankStores(stores.slice(0, 2), [shop(1, 86), shop(2, 86), shop(2, 86), shop(2, 85)]); // 86 and 85.67
  assert.deepEqual(rows.map((r) => [r.rank, r.average]), [[1, 86], [1, 86]]);
});

test('a hidden store shows only when it has shops', () => {
  const hidden = [{ id: 1, name: '1516', active: false }];
  assert.equal(rankStores(hidden, []).length, 0);
  assert.equal(rankStores(hidden, [shop(1, 80)]).length, 1);
});

test('week numbers', () => {
  const expected = { 1: 1, 7: 1, 8: 2, 14: 2, 15: 3, 21: 3, 22: 4, 28: 4, 29: 5, 31: 5 };
  for (const [day, week] of Object.entries(expected)) assert.equal(weekOf(`2026-12-${day.padStart(2, '0')}`), week, `day ${day}`);
});

test('week labels, including a second shop in a week', () => {
  assert.equal(weekLabel('2026-12-03'), 'December Week 1');
  assert.equal(weekLabel('2026-12-05', ['December Week 1']), 'December Week 1, Shop 2');
  assert.equal(weekLabel('2026-12-05', ['December Week 1', 'December Week 1, Shop 2']), 'December Week 1, Shop 3');
  assert.equal(weekLabel('2026-12-05', ['December Week 1, Shop 2']), 'December Week 1');
});

test('score colors at the edges', () => {
  assert.deepEqual([90, 89, 75, 74].map((s) => scoreColor(s)), ['green', 'yellow', 'yellow', 'red']);
  assert.equal(scoreColor(85, { green: 85, yellow: 60 }), 'green');
});

test('Vimeo links, including private ones', () => {
  const good = {
    'https://vimeo.com/123456789': ['123456789', ''],
    'vimeo.com/123456789/ab12cd34ef': ['123456789', 'ab12cd34ef'],
    'https://vimeo.com/123456789/ab12cd34ef?share=copy&fl=sv': ['123456789', 'ab12cd34ef'],
    'https://player.vimeo.com/video/123456789?h=ab12cd34ef&badge=0': ['123456789', 'ab12cd34ef'],
    'https://vimeo.com/manage/videos/123456789/ab12cd34ef': ['123456789', 'ab12cd34ef'],
    '<iframe src="https://player.vimeo.com/video/123456789?badge=0&amp;h=ab12cd34ef" width="640"></iframe>': ['123456789', 'ab12cd34ef'],
  };
  for (const [link, [id, hash]] of Object.entries(good)) assert.deepEqual(parseVimeo(link), { id, hash }, link);
  for (const bad of ['', 'hello', 'https://youtube.com/watch?v=123456789', 'https://vimeo.com/about', 'https://evil.com/vimeo.com/123456789', 'https://notvimeo.com/123456789']) assert.equal(parseVimeo(bad), null, bad);
});

test('what is missing before publishing', () => {
  assert.deepEqual(missingToPublish({ scorecard: card({}), win: 'a', fix: 'b' }), []);
  assert.deepEqual(missingToPublish({ scorecard: [{ answer: null }], win: ' ', fix: '' }), ['1 unanswered question', 'one win', 'one fix']);
});

test('group text message', () => {
  assert.equal(groupMessage({ store: '1516', week_label: 'December Week 1', score: 78, win: 'Great greeting', fix: 'Repeat the order.' }, 'https://x/y'),
    '1516 · December Week 1 · 78. Win: Great greeting. Fix: Repeat the order. https://x/y');
});
