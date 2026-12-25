/* SPDX-License-Identifier: Apache-2.0 */
/**
 * marked-end.js — which end of each piece the shop marks, and where that end goes in the building (the word 'end' of sheet-says.js). No DOM.
 * The marked end is the left end on the piece's own sheet: the start of the first piece of its mark. In the other pieces of the mark it is the start or the end, by the turn that lays each on
 * the first one, with what is welded to it, its holes and its shop bolts (marks.js lies). Of a column it is the end that is the foot of the first one, whichever end that was drawn from.
 *
 *   markedEnds({ built, marks }, row) → null for pieces that have no such sheet (loose plates, bent and rolled plates, spirals, bars of several bends, handrails, what a form makes in one piece), or
 *                                 { sheet: 'start' | 'end' of the first piece, the end marked on the sheet; any: some piece has a sign; of: Map(id → END) }
 *                                 END: { at: 'start' | 'end' } · { both: true } it is the same piece turned end for end · { unknown: true } it is not the piece the sheet shows (a mark kept as issued)
 *   endOf(X, id) → END | null     the same of one main part, whatever its mark
 *   endWay({ built, marks }, id, END) → where the marked end goes: 'foot' | 'head' for a piece steeper than 45°, else the direction 0 to 7 (sheet-dir.js wayOf) from the other end to it, by project north
 *   endNotes(X, row) → [text]     what the piece's own sheet says of it: every place, by what differs (place-words.js)
 *   signOnSheet(S, kit, { x, y, top, right }) the sign beside the end of the view: a triangle that points at it, and its name. right: the end is at the right, its heights beside it: the name goes over them, above top
 *   signsOnView(S, X, prims, view, M) → how many pieces of a plan or an elevation could have a sign; draws a triangle inside each, by its marked end and pointing to it
 */
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { dot, toWorld } from './geom.js';
import { rolledPoint } from './curve.js';
import { sameBolts } from './bolt-alike.js';
import { onFace } from './sheet-anchor.js';
import { isBeam } from './plan-says.js';
import { placeWords, wordLines } from './place-words.js';
import { wayOf, wayWord } from './sheet-dir.js';

const vec = (turn, d) => { const o = turn({ x: 0, u: 0, v: 0 }), q = turn({ x: d[0], u: d[1], v: d[2] }); return [q.x - o.x, q.u - o.u, q.v - o.v]; };
const at = (turn, bolts) => bolts.map((b) => { const q = turn(b.c); return { k: b.k, at: [q.x, q.u, q.v] }; });

/** A place on the middle line of a part, x mm from its start; of a plate with a shape of its own, half way up it there. */
function lineAt(p, x) {
  if (p.curve) return rolledPoint(p, x, 0, 0);
  let u = 0;
  if (p.outline) {
    const pts = p.outline.pts, s = Math.min(Math.max(x, 0.01), p.length - 0.01), cut = pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return (a[0] - s) * (b[0] - s) < 0 ? [a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0])] : []; });
    if (cut.length) u = (Math.min(...cut) + Math.max(...cut)) / 2;
  }
  return toWorld(p.frame, x, u, 0, p.voff || 0);
}
/** Has a piece with this main part a sheet with a left and a right end? */
const hasEnds = (built, p) => !!p && !p.shell && !p.bends && !p.curve?.kind && p.markAs !== 'hr' && !(built.forms && (built.forms.one.has(p.id) || built.forms.rods.has(p.id) || built.forms.of.get(p.id)?.kind === 'shell')) && (p.type !== 'plate' || p.asmAs === 'column' || isBeam({ built }, p));
const isColumn = (p) => p.type === 'column' || p.asmAs === 'column';

const ROWS = new WeakMap(), HOME = new WeakMap();
export function markedEnds(X, row) { let q = ROWS.get(row); if (q === undefined) ROWS.set(row, q = work(X, row)); return q; }
export function endOf(X, id) {
  let m = HOME.get(X.marks); if (!m) HOME.set(X.marks, m = new Map(X.marks.assemblies.flatMap((r) => r.ids.map((q) => [q, r]))));
  const row = m.get(id); return (row && markedEnds(X, row)?.of.get(id)) || null;
}
function work({ built, marks }, row) {
  const first = built.byId.get(row.ids[0]); if (!hasEnds(built, first)) return null;
  const F = marks.lies(first.id), W = F.ways[0], along = vec(W, [1, 0, 0]), top = vec(W, onFace(first, row.members.length > 1) ? [0, 1, 0] : [0, 0, 1]), its = at(W, F.bolts);
  const z = [lineAt(first, 0)[2], lineAt(first, first.length)[2]], sheet = isColumn(first) && z[0] > z[1] + 1 ? 'end' : 'start', other = { start: 'end', end: 'start' };
  // a round bar or an equal angle with nothing on it goes in either way round
  const k = first.profile, bare = row.members.length < 2 && !F.bolts.length && !first.holes.length && !first.cuts.length && !first.endCuts && !first.endBevels && !first.curve && !first.camber && (k.kind === 'CHS' || (k.kind === 'L' && Math.abs((k.h ?? k.b) - k.b) < 1));
  const one = (id) => {
    const p = built.byId.get(id), q = id === first.id ? F : marks.lies(id); if (!q || q.form !== F.form) return { unknown: true };
    if (bare) return { both: true };
    // each way it can be laid on the first one: is it end for end, and is its upper side then the upper side of the sheet
    const up = [p.frame.x[2], p.frame.u[2], p.frame.v[2]], all = q.ways.map((w) => ({ s: dot(vec(w, [1, 0, 0]), along), up: dot(vec(w, up), top), bolts: sameBolts(at(w, q.bolts), its) })), fit = all.filter((w) => w.bolts), use = fit.length ? fit : all;
    if (use.some((w) => Math.abs(w.s) < 0.99)) return { unknown: true };
    const high = Math.max(...use.map((w) => w.up)), ways = new Set(use.filter((w) => w.up >= high - 0.05).map((w) => Math.sign(w.s)));   // lying as the sheet has it, where it can
    if (ways.size > 1) return fit.length ? { both: true } : { unknown: true };
    return { at: ways.has(1) ? sheet : other[sheet] };
  };
  const of = new Map(row.ids.map((id) => [id, one(id)]));
  return { sheet, any: [...of.values()].some((e) => e.at), of };
}

export function endWay({ built }, id, end) {
  const p = built.byId.get(id), a = lineAt(p, end.at === 'start' ? 0 : p.length), b = lineAt(p, end.at === 'start' ? p.length : 0), d = [0, 1, 2].map((i) => a[i] - b[i]);
  return Math.abs(d[2]) > Math.hypot(d[0], d[1]) + 1e-6 ? (d[2] < 0 ? 'foot' : 'head') : wayOf(d);
}
export function endNotes(X, row) {
  const q = markedEnds(X, row); if (!q) return [];
  const all = [...q.of.values()]; if (!q.any && all.every((e) => e.both)) return [];
  const word = (id) => { const e = q.of.get(id), w = e.at && endWay(X, id, e); return e.both ? t('sheet.end.both') : e.unknown ? t('sheet.end.unknown') : typeof w === 'number' ? t('sheet.end.way', { way: wayWord(w) }) : t('sheet.end.' + w); };
  const l = placeWords(X, row, word), end = q.any ? t(q.sheet === 'start' ? 'sheet.end.left' : 'sheet.end.right') : '';
  if (l.length < 2) return [(end ? end + ' ' : '') + t('sheet.end.goes', { where: l[0].word })];
  return [...(end ? [end + ' ' + t('sheet.end.by-place')] : []), ...wordLines(l)];
}

const flag = (S, [x, y], [dx, dy], long, half) => S.P([[x, y], [x - dx * long - dy * half, y - dy * long + dx * half], [x - dx * long + dy * half, y - dy * long - dx * half]], { w: 0.18, closed: true, fill: true });   // its point at (x, y), looking along (dx, dy)
export function signOnSheet(S, kit, { x, y, top = y, right = false }) {
  const sg = right ? -1 : 1, h = 2, words = kit.wrapped(t('sheet.end.sign'), 12, h), w = Math.max(...words.map((s) => textWidth(s, h, true)));
  flag(S, [x - sg * 0.8, y], [sg, 0], 2.6, 1.2); S.taken.push({ x0: Math.min(x, x - sg * 3.6), x1: Math.max(x, x - sg * 3.6), y0: y - 1.4, y1: y + 1.4 });
  const put = (q, x0, v, align) => { S.T(q, x0, v, h, { align, bold: true }); S.taken.push(kit.textBox(q, x0, v, h, { align, bold: true })); };
  if (!right) { words.forEach((q, i) => put(q, Math.max(x - 4.2, 11.5 + w), y - 0.7 + (words.length - 1) * 1.3 - i * 2.6, 'right')); return; }
  S.labelFree(t('sheet.end.sign'), [0, 3, 6, 9].map((up) => [x + 1, top + 1.5 + up, { bold: true }]), h, [[x + 2.4, y]]);   // over the heights of this end, which stand beside it
}
export function signsOnView(S, X, prims, view, M) {
  const seen = new Set(), P = (p) => M([dot(p, view.R), dot(p, view.U)]); let n = 0;
  for (const pr of prims) {
    const p = pr.part; if (!pr.tag || !p || pr.section || seen.has(p.id)) continue; seen.add(p.id);
    const e = endOf(X, p.id); if (!e) continue; n++;
    if (!e.at) continue;
    const x = (d) => (e.at === 'start' ? d : p.length - d), a = P(lineAt(p, x(0))), b = P(lineAt(p, x(p.length))), long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 7) continue;
    const k = p.length / long, tip = P(lineAt(p, x(2 * k))), back = P(lineAt(p, x(4.2 * k))), l = Math.hypot(tip[0] - back[0], tip[1] - back[1]) || 1, from = S.items.length;
    flag(S, tip, [(tip[0] - back[0]) / l, (tip[1] - back[1]) / l], 2.2, 0.9);
    const xs = [tip[0], back[0]], ys = [tip[1], back[1]]; S.taken.push({ x0: Math.min(...xs) - 0.9, x1: Math.max(...xs) + 0.9, y0: Math.min(...ys) - 0.9, y1: Math.max(...ys) + 0.9 });
    S.says('end_' + p.id.replace(/\W/g, '_'), endWay(X, p.id, e), from);   // a cloud when this piece goes the other way round than it was issued
  }
  return n;
}
