/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-book.js — what is remembered of the clashes from one check to the next: which were reviewed or accepted, by whom and why, and which are solved. No DOM.
 *
 * state.clashBook = [{ id, rule, a, b (keys of the two pieces, clash-mesh.js), an, bn (their names then), state: 'new' | 'reviewed' | 'accepted' | 'solved', sig (what the two were when it was said: signOf()),
 *   at, d, since (day first found), note, by, when (of the state), again? (it was accepted or solved and came back) }]
 *   Absent until a person says something of a clash. With one the file is version 11 (model.js).
 *
 *   clashId(rule, a, b)      signOf(a, b, x) → [numbers]      sameSign(p, q)
 *     where b lies from a (3); the box and the volume of each (8); where the clash is from a (3) and how deep (1); how each lies in its box: the middle of its faces and their products (12)
 *   judge(items, book, ran) → { items, book, count }        gives each item its state; book: brought up to date with this check. ran: { rules: Set, has(key) }, what was really checked
 *   setState(tx, items, state, { note, by, day })           items: of judge(); 'accepted' needs a note and a name
 *   cleanBook(list) → { list, dropped }                     untrusted
 */
import { t } from './i18n.js';
import { idsHash } from './ids/record.js';

export const STATES = Object.freeze(['new', 'reviewed', 'accepted', 'solved']), MAX_BOOK = 5000;
const word = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n), num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e15, DAY = /^\d{4}-\d{2}-\d{2}$/;
const r1 = (v) => Math.round(v * 10) / 10 + 0;
export const clashId = (rule, a, b) => 'cb-' + idsHash([rule, ...[a, b].sort()].join('\u0001')).slice(5);
/** Which piece comes first does not matter: the lower key does. */
export function signOf(a, b, x) {
  const [p, q] = a.key <= b.key ? [a, b] : [b, a], m = middle(p), n = middle(q);
  return [...n.map((v, k) => r1(v - m[k])), ...p.size.slice(0, 3).map(r1), Math.round(p.size[3]), ...q.size.slice(0, 3).map(r1), Math.round(q.size[3]), ...x.at.map((v, k) => r1(v - m[k])), r1(x.free ?? x.d), ...lieOf(p), ...lieOf(q)];
}
const middle = (x) => [0, 1, 2].map((k) => (x.box.lo[k] + x.box.hi[k]) / 2);
/** How a piece lies in its box, in mm: turned or mirrored in the same box, or with something of it elsewhere, these are others. */
function lieOf(piece) {
  if (!piece.mesh) return [0, 0, 0, 0, 0, 0]; const { pos: P, idx } = piece.mesh(), c = middle(piece), half = Math.hypot(...c.map((v, k) => piece.box.hi[k] - v)) || 1, S = [0, 0, 0, 0, 0, 0]; let area = 0;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const [u, v, w] = [0, 1, 2].map((j) => [0, 1, 2].map((k) => P[3 * idx[i + j] + k] - c[k])), e = v.map((t, k) => t - u[k]), f = w.map((t, k) => t - u[k]), s = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; area += s;
    for (let k = 0; k < 3; k++) { const l = (k + 1) % 3, a = u[k] + v[k] + w[k], b = u[l] + v[l] + w[l]; S[k] += s * a / 3; S[k + 3] += s * (a * b + u[k] * u[l] + v[k] * v[l] + w[k] * w[l]) / 12 / half; }
  }
  return S.map((v) => r1(area ? v / area : 0));
}
/** The same to 1 mm, to a thousandth of the volume, and the place of the clash to 5 mm. */
export const sameSign = (p, q) => Array.isArray(p) && Array.isArray(q) && p.length === q.length && p.every((v, i) => (i === 6 || i === 10 ? Math.abs(v - q[i]) <= 1e-3 * Math.max(Math.abs(v), Math.abs(q[i])) + 100 : Math.abs(v - q[i]) <= (i > 10 && i < 14 ? 5 : 1)));

export function cleanEntry(x) {
  if (!x || typeof x !== 'object' || !/^cb-[0-9a-f]{14}$/.test(x.id) || !/^[a-z][a-z0-9-]{0,40}$/.test(x.rule) || !STATES.includes(x.state) || typeof x.a !== 'string' || typeof x.b !== 'string' || !x.a || !x.b || x.a.length > 200 || x.b.length > 200) return null;
  if (!Array.isArray(x.sig) || ![11, 27].includes(x.sig.length) || !x.sig.every(num) || !Array.isArray(x.at) || x.at.length !== 3 || !x.at.every(num) || !num(x.d) || x.id !== clashId(x.rule, x.a, x.b)) return null;
  const note = word(x.note, 500), by = word(x.by, 100); if (x.state === 'accepted' && (!note || !by)) return null;
  return { id: x.id, rule: x.rule, a: x.a, b: x.b, an: word(x.an, 160), bn: word(x.bn, 160), state: x.state, sig: x.sig.map((v) => v + 0), at: x.at.map((v) => v + 0), d: x.d + 0, since: DAY.test(x.since) ? x.since : '', ...(note ? { note } : {}), ...(by ? { by } : {}), ...(DAY.test(x.when) ? { when: x.when } : {}), ...(x.again === true ? { again: true } : {}) };
}
export function cleanBook(list) { const out = [], seen = new Set(); let dropped = 0; for (const x of Array.isArray(list) ? list : []) { const c = out.length < MAX_BOOK ? cleanEntry(x) : null; if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } else dropped++; } return { list: out, dropped }; }

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const entryOf = (x, more) => ({ id: x.id, rule: x.rule, a: x.a.key, b: x.b.key, an: nameOf(x.a), bn: nameOf(x.b), state: 'new', sig: x.sig, at: x.at.map(r1), d: r1(x.d), since: today(), ...more });
export const nameOf = (p) => word([p.mark, p.name].filter(Boolean).join(' · ') || p.sort || p.key, 160);

export function judge(items, book, ran, day = today()) {
  const had = new Map((book || []).map((e) => [e.id, e])), next = new Map(), count = { new: 0, reviewed: 0, accepted: 0, solved: 0, unchecked: 0 };
  for (const x of items) {
    const e = had.get(x.id); let s = e ? e.state : 'new', again = !!e?.again;
    if (e && (s === 'solved' || !sameSign(e.sig, x.sig))) { if (s !== 'new') again = true; s = 'new'; }
    const n = entryOf(x, { since: e?.since || day }); if (e && (s !== 'new' || again)) { for (const k of ['note', 'by', 'when']) if (e[k]) n[k] = e[k]; } n.state = s; if (e && s !== 'new') n.sig = e.sig;   // as it was when it was said: many small moves add up
    if (again) n.again = true;
    x.state = s; x.again = again; x.note = n.note || ''; x.by = n.by || ''; x.when = n.when || ''; x.since = n.since; count[s]++; next.set(x.id, e && same(e, n) ? e : n);
  }
  const solved = [];
  for (const e of had.values()) {   // what is not found now: solved when both pieces and the rule were looked at, or when a piece is gone; else it is left as it was
    if (next.has(e.id)) continue; const looked = ran.rules.has(e.rule) && ran.seen(e.a) && ran.seen(e.b);
    if (e.state === 'solved') { next.set(e.id, e); count.solved++; solved.push(e); } else if (looked) { const n = { ...e, state: 'solved', when: day }; delete n.again; next.set(e.id, n); count.solved++; solved.push(n); } else { next.set(e.id, e); count.unchecked++; }
  }
  const rank = { accepted: 0, reviewed: 1, new: 2, solved: 3 }, list = [...next.values()], cut = Math.max(0, list.length - MAX_BOOK); if (cut) list.sort((p, q) => rank[p.state] - rank[q.state]);
  return { items, book: list.slice(0, MAX_BOOK).sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0)), count, solved, cut };
}
const same = (e, n) => ['rule', 'a', 'b', 'state', 'since', 'note', 'by', 'when'].every((k) => (e[k] || '') === (n[k] || '')) && !!e.again === !!n.again && sameSign(e.sig, n.sig) && Math.abs(e.d - n.d) < 0.5;
export function setBook(tx, book) { if (book.length) tx.s.clashBook = book; else delete tx.s.clashBook; }
/** items: of the last check; book: what judge() gave with them. */
export function setState(tx, items, state, { note = '', by = '', day = today(), book = tx.s.clashBook || [] } = {}) {
  const n = word(note, 500), who = word(by, 100); if (state === 'accepted' && (!n || !who)) throw new Error(t('clash.book.need')); if (!['new', 'reviewed', 'accepted'].includes(state)) throw new Error(t('clash.book.need'));
  const m = new Map(book.map((e) => [e.id, e])); if (new Set([...m.keys(), ...items.map((x) => x.id)]).size > MAX_BOOK) throw new Error(t('clash.book.full', { max: MAX_BOOK }));
  for (const x of items) m.set(x.id, entryOf(x, { since: x.since || m.get(x.id)?.since || day, state, ...(state !== 'new' ? { ...(n ? { note: n } : {}), ...(who ? { by: who } : {}), when: day } : {}) }));
  setBook(tx, [...m.values()].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0)));
}
