/* SPDX-License-Identifier: Apache-2.0 */
/**
 * beam-ends.js — how far a beam's supports are apart, center to center, and how far short of each the beam ends (the word 'cc' of sheet-says.js). No DOM. mm.
 * The set-back goes from the center of the support to the farthest steel the shop puts on the beam at that end, the plate or the angles counted in; a minus sign goes before it. So
 * left set-back + length over all + right set-back = center to center. They are for reference: nothing is cut by them.
 *
 *   supportAt(X, id, end) → { of, x } | null       the member that holds that end, by a joint of the program made for the end of a beam, and where its axis crosses the beam's, along the beam from its
 *                                                 own start. A column taken by its flange: its axis too. Null: no such joint, one that could not be made, a wall, two supports at one end, or a place that is not one
 *   beamSpans(X, row, ext) → null | Map(id → SPAN)  null: not a straight beam seen from its side, or no joint of the program is at an end of any of the pieces. ext: from where to where the assembly reaches along its main part, on the sheet
 *                                                 SPAN: { left, right, cc } on the sheet, from its left end: left, right the set-backs · null where that end's support is not known; { odd: [ends] } a set-back
 *                                                 under 0 or over ODD: no figures; { turn, cc } it goes in either way round and its two ends are not alike; { unknown: true } it is not the piece the sheet shows
 *   spanNotes(X, row, ext) → { line: SPAN | null, notes: [text] }    line: they are all alike and it can stand under the length of the view; else notes say it, every place by what differs (place-words.js)
 *   putSpan(S, kit, SPAN, { x0, x1, y }) → is it on the sheet: the three figures, in brackets, under the line y of the length over all from x0 to x1, or over it, where nothing is drawn; false when there is no room for them
 *   spanWords(SPAN)         the three figures in words
 *   signOf(v)               a set-back as it is written, with its minus sign, to a tenth of a millimeter where it is not whole
 */
import { cross, dot, sub, toWorld } from './geom.js';
import { endAt, isBeamEnd, membersOf } from './conn-kinds.js';
import { laysOn } from './lies-on.js';
import { asDrawn } from './marked-end.js';
import { onFace } from './sheet-anchor.js';
import { isBeam } from './plan-says.js';
import { placeWords, wordLines } from './place-words.js';
import { dimStyle, lenText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { t } from './i18n.js';

const ODD = 600, SAME = 0.5, UPRIGHT = Math.SQRT1_2, HELD = new WeakMap(), MADE = new WeakMap(), Z = [0, 0, 1];
/** The joints that hold a beam's end: Map(beam id + end → [joint]). Kept with the steel made, which is new at each edit: the list of joints is not, the model adds to the same one. */
function held({ state, built }) {
  let m = HELD.get(built); if (m) return m; HELD.set(built, m = new Map());
  for (const c of state.connections) if (isBeamEnd(c) && !c.extra?.adds) { const b = c.beam, k = b + ':' + endAt(state, c, b), l = m.get(k); if (l) l.push(c); else m.set(k, [c]); }
  return m;
}
/** Has any steel, bolt or weld come of a joint? One that the program could not make holds nothing: the beam still runs to the center of its support. */
function isMade(built, c) {
  let s = MADE.get(built); if (!s) MADE.set(built, s = new Set([...built.parts, ...built.bolts, ...(built.welds || [])].flatMap((q) => [q.conn, q.also])));
  return s.has(c.id);
}
const notMade = (X, id, end) => (held(X).get(id + ':' + end) || []).some((c) => !isMade(X.built, c));
export function supportAt(X, id, end) {
  const { built } = X, b = built.byId.get(id), of = new Set((held(X).get(id + ':' + end) || []).filter((c) => isMade(built, c)).map((c) => membersOf(c).find((q) => q !== id) || '')); if (!b || of.size !== 1) return null;
  const [sup] = of, s = built.byId.get(sup); if (!s || s.curve || s.bends || s.shell) return null;
  const o = toWorld(b.frame, 0, 0, 0, b.voff || 0), x = b.frame.x, p = toWorld(s.frame, 0, 0, 0, s.voff || 0), d = s.frame.x, up = Math.abs(d[2]) > UPRIGHT, flat = [x[0], x[1], 0]; let at;
  if (up) {   // its axis at the height of the beam there, and the plane through it square to the beam's way in plan; a column that leans: the height is found with it
    const k = d[2] ? 1 / d[2] : 0, lean = [d[0] * k, d[1] * k, 0], q = [p[0] + lean[0] * (o[2] - p[2]), p[1] + lean[1] * (o[2] - p[2]), 0], den = dot(flat, flat) - x[2] * dot(lean, flat); if (Math.abs(den) < 1e-6) return null;
    at = dot([q[0] - o[0], q[1] - o[1], 0], flat) / den;
  } else { const n = cross(d, Z), den = dot(n, x); if (Math.abs(den) < 0.1) return null; at = dot(n, sub(p, o)) / den; }   // its own upright plane
  return Number.isFinite(at) ? { of: sup, x: at } : null;
}

const round = (v) => Math.round(v * 10) / 10 + 0;
export function beamSpans(X, row, ext) {
  const { built } = X, first = built.byId.get(row.ids[0]); if (!first || first.type !== 'beam' || !isBeam(X, first) || first.curve || first.bends || first.shell || onFace(first, row.members.length > 1)) return null;
  const lay = laysOn(X, first.id), out = new Map(); let any = false;
  for (const id of row.ids) {
    const p = built.byId.get(id), a = supportAt(X, id, 'start'), b = supportAt(X, id, 'end'), laid = lay(id), ways = laid && asDrawn(p, laid, 2); if (Math.abs(p.frame.x[2]) > 0.001 ? a && b : a || b || notMade(X, id, 'start') || notMade(X, id, 'end')) any = true;
    if (Math.abs(p.frame.x[2]) > 0.001 && !(a && b)) { out.set(id, { left: null, right: null, cc: null }); continue; }   // one that slopes: only from support to support
    if (!ways) { out.set(id, a || b ? { unknown: true } : { left: null, right: null, cc: null }); continue; }
    const one = (w) => { const turn = w.to([1, 0, 0])[0] < 0, [l, r] = turn ? [b && p.length - b.x, a && p.length - a.x] : [a && a.x, b && b.x], q = { left: l === null ? null : round(ext[0] - l), right: r === null ? null : round(r - ext[1]), cc: l === null || r === null ? null : round(r - l) }, odd = ['left', 'right'].filter((k) => q[k] !== null && (q[k] < -0.05 || q[k] > ODD)); return odd.length ? { odd } : q; };
    const all = ways.map(one), q = all[0], like = (r) => ['left', 'right', 'cc'].every((k) => (r[k] === null) === (q[k] === null) && Math.abs((r[k] ?? 0) - (q[k] ?? 0)) <= SAME) && String(r.odd) === String(q.odd);
    out.set(id, all.every(like) ? q : q.odd || all.some((r) => r.odd) ? { odd: ['left', 'right'] } : { turn: true, cc: q.cc });
  }
  return any ? out : null;
}
export const signOf = (v) => (v === 0 ? '0' : '-' + (dimStyle().units === 'ftin' || Math.abs(v - Math.round(v)) < 0.05 ? lenText(v) : String(v)));
export function spanWords(q) {
  if (q.unknown) return t('sheet.cc.unknown'); if (q.odd) return t('sheet.cc.odd', { ends: q.odd.map((k) => t('sheet.cc.' + k)).join(', ') });
  if (q.turn) return (q.cc === null ? '' : t('sheet.cc.span', { l: lenText(q.cc) }) + '; ') + t('sheet.cc.turn');
  if (q.left === null && q.right === null) return t('sheet.cc.none');
  return [q.left === null ? t('sheet.cc.no-left') : t('sheet.cc.at-left', { s: signOf(q.left) }), ...(q.cc === null ? [] : [t('sheet.cc.span', { l: lenText(q.cc) })]), q.right === null ? t('sheet.cc.no-right') : t('sheet.cc.at-right', { s: signOf(q.right) })].join('; ');
}
export function spanNotes(X, row, ext) {
  const of = beamSpans(X, row, ext); if (!of) return { line: null, notes: [] };
  const all = [...of.values()], q = all[0], plain = (r) => !r.odd && !r.turn && !r.unknown, near = (r) => plain(r) && ['left', 'right', 'cc'].every((k) => (r[k] === null) === (q[k] === null) && Math.abs((r[k] ?? 0) - (q[k] ?? 0)) <= SAME), sloped = row.ids.some((id) => Math.abs(X.built.byId.get(id).frame.x[2]) > 0.001) ? ' ' + t('sheet.cc.slope') : '';
  if (plain(q) && all.every(near)) return { line: q, notes: [t('sheet.cc.note', { what: spanWords(q) }) + sloped], sloped: sloped.trim() };
  const l = placeWords(X, row, (id) => spanWords(of.get(id)));
  return { line: null, notes: l.length < 2 ? [t('sheet.cc.note', { what: l[0].word }) + sloped] : [t('sheet.cc.by-place') + sloped, ...wordLines(l)] };
}
export function putSpan(S, kit, q, { x0, x1, y }) {
  if (q.left === null && q.right === null) return false;
  const h = 2.2, put = [['(' + (q.left === null ? t('sheet.cc.label-none') : signOf(q.left)) + ')', x0 + 1.4, 'left'], ...(q.cc === null ? [] : [['(' + t('sheet.cc.label', { l: lenText(q.cc) }) + ')', (x0 + x1) / 2, 'center']]), ['(' + (q.right === null ? t('sheet.cc.label-none') : signOf(q.right)) + ')', x1 - 1.4, 'right']];
  if (put.reduce((n, [s]) => n + textWidth(s, h) + 3, 0) > x1 - x0) return false;
  const inside = (b, [x, z]) => x > b.x0 && x < b.x1 && z > b.y0 && z < b.y1, meets = (b, p, r) => { for (let i = 0, n = Math.max(1, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 0.4)); i <= n; i++) if (inside(b, [p[0] + (r[0] - p[0]) * i / n, p[1] + (r[1] - p[1]) * i / n])) return true; return false; };
  const free = (b) => !S.taken.some((o) => o.x0 < b.x1 && b.x0 < o.x1 && o.y0 < b.y1 && b.y0 < o.y1) && !S.items.some((it) => (it.k === 'text' ? ((o) => o.x0 < b.x1 && b.x0 < o.x1 && o.y0 < b.y1 && b.y0 < o.y1)(kit.textBox(it.s, it.x, it.y, it.h, it)) : it.k === 'path' && it.pts.some((p, i) => (it.pts[i + 1] || it.closed) && meets(b, p, it.pts[i + 1] || it.pts[0]))));
  const beside = (l, d) => l.map(([s, x, align]) => (align === 'center' ? [s, x + 12, 'left'] : [s, x + (align === 'left' ? d : -d), align]));   // over the line: the length itself is in the middle, and the figures of the row above may come down near the ends
  const way = [[y - 3, put], ...[1, 4, 8, 12].map((d) => [y + 1.35, beside(put, d)])].find(([v, l]) => l.every(([s, x, align]) => { const b = kit.textBox(s, x, v, h, { align }); return free({ x0: b.x0 - 0.3, x1: b.x1 + 0.3, y0: b.y0 - 0.3, y1: b.y1 + 0.2 }); })); if (!way) return false; const [at, l] = way;
  const from = S.items.length; for (const [s, x, align] of l) { S.T(s, x, at, h, { align }); S.taken.push(kit.textBox(s, x, at, h, { align })); }
  S.says('span', [q.left, q.cc, q.right], from); return true;
}
