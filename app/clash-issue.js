/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-issue.js — the clashes of the check by rules (clash-items.js) as issues for the other trades (bcf-rec.js), and what those issues say of a clash when they come back. No DOM.
 *
 *   clashTopic(item, seed, { by }) → topic          item: of clashItems(); its GUID comes from the model and the two pieces, so the same clash is the same issue
 *   newsFor(topic, item, seed) → comment | null         what was decided of the clash (reviewed, accepted, found again) and is not in its issue
 *   solvedNews(topic, entry, seed) → the same, for one that is no longer found (entry: of clash-book.js)
 *   statusOf(states) → the status of an issue whose pair of pieces has clashes in these states: that of the one least settled
 *   saidOf(topic, item, seed) → { state, note, by, when } | null      what an issue made by this program says was decided of the clash, when both pieces are still as they were then
 *   clashTopicId(item, seed)       ISSUE_STATUS: state → status
 * An answer that carries a decision has a GUID worked out from what it says and from the sizes and places of both pieces: one that was altered, or of a clash that changed, is only a text.
 */
import { guidOf } from './bcf-from.js';
import { isIfcId } from './bcf-rec.js';
import { t } from './i18n.js';

export const ISSUE_STATUS = Object.freeze({ new: 'Open', reviewed: 'In Progress', accepted: 'Closed', solved: 'Resolved' });
const RANK = ['new', 'reviewed', 'accepted', 'solved'];
export const statusOf = (states) => ISSUE_STATUS[RANK.find((s) => states.includes(s)) || 'new'];
export const clashTopicId = (item, seed) => guidOf(seed + 'clash' + item.pair);
const clashOf = (x) => x.rule + '|' + x.pair;   // the clash in any copy of the model
const stamp = (seed, id, sig, state, note, by, when) => guidOf(seed + ['said', id, (sig || []).map((v) => Math.round(v)).join(','), state, note, by, when].join('\u0001'));
const textOf = (state, note) => t('clash.state.' + state) + (note ? ': ' + note : '');
const answer = (seed, x, state, note, by, when) => ({ id: stamp(seed, clashOf(x), x.sig, state, note, by, when), date: when ? when + 'T12:00:00Z' : '', by, text: textOf(state, note) });

const called = (p) => [[p.mark, p.name].filter(Boolean).join(' · ') || p.group, p.model].filter(Boolean).join(', ');
export function clashTopic(x, seed, { by = '' } = {}) {
  const c = x.camera, said = newsFor(null, x, seed);
  return { id: clashTopicId(x, seed), title: t('bcf.clash.title', { a: called(x.pieces[0]), b: called(x.pieces[1]), where: x.near || '' }).replace(/[\s,]+$/, ''), type: 'Clash', status: statusOf([x.state]), by, text: [x.ruleName, x.title].join('\n'), comments: said ? [said] : [],
    views: [{ id: guidOf(seed + 'view' + x.pair), cam: { k: 'p', at: c.eye, dir: c.dir, up: c.up, fov: c.fov }, pick: [...new Set(x.pieces.map((p) => p.guid).filter(isIfcId))] }] };
}
/** The answer that is missing in an issue for the state the clash has now. What was put in once is not put in again, so a status somebody changed since stays. */
export function newsFor(topic, x, seed) {
  const has = (c) => topic?.comments.some((q) => q.id === c.id), closed = topic && /closed|resolved/i.test(topic.status);
  if (x.state === 'reviewed' || x.state === 'accepted') { const c = answer(seed, x, x.state, x.note || '', x.by || '', x.when || ''); return has(c) ? null : c; }
  if (!closed || !x.again) return null;
  const c = { id: stamp(seed, clashOf(x), x.sig, 'again', '', '', ''), date: new Date().toISOString().slice(0, 19) + 'Z', by: '', text: t('bcf.clash.again', { what: x.title }) }; return has(c) ? null : c;
}
export function solvedNews(topic, e, seed) {
  if (!topic || /closed|resolved/i.test(topic.status)) return null; const c = { ...answer(seed, e, 'solved', '', '', e.when || ''), text: t('bcf.clash.solved') };
  return topic.comments.some((q) => q.id === c.id) ? null : c;
}
/** '-' is how a file says that nobody signed (bcf-file.js). */
export function saidOf(topic, x, seed) {
  for (const c of [...(topic?.comments || [])].reverse()) {
    const by = c.by === '-' ? '' : c.by, when = /^\d{4}-\d\d-\d\dT12:00:00Z$/.test(c.date) ? c.date.slice(0, 10) : '', i = c.text.indexOf(': '), note = i < 0 ? '' : c.text.slice(i + 2);
    for (const [state, n] of [['accepted', note], ['reviewed', note], ['reviewed', '']]) if (c.id === stamp(seed, clashOf(x), x.sig, state, n, by, when)) return { state, note: n, by, when };
  }
  return null;
}
