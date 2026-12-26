/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-moves.js — marks, weld symbols and views moved or hidden on a sheet (state.sheetEdits, sheet-state.js). No DOM.
 *
 *   moveMarks(sheet, ctx)   step 3 of the finish (sheet-context.js). sheet.S.marks lists what can move: { key, kind, id, view, tip }, key being the `mk` of
 *       its items (a label, its leader and arrow, or a whole weld symbol) and tip the paper point it names
 *   moveViews(sheet, ctx)   step 4: records of kind 'view', key = the view's id (S.views, or the `vw` of items without a frame); shiftView of sheet-finish.js
 *       takes along all that belongs to it
 *   Both read ctx.recs.sheetEdits.get(sheet.id) and write sheet.adjust.moves, only when there are such records:
 *       { marks: { key: record id }, views: { id: { d: how far it really is, rec } }, hidden: [{ rec, kind, key, label }] }
 *   A record whose mark or view is not on the sheet, or must not be hidden there, goes to sheet.orphans: nothing is moved in its place.
 *
 * What d means (paper mm). A view: how far from where the sheet puts it. A label: from the point it names to its middle; a weld symbol: from its arrow's
 * tip to the knee of the leader, the reference line running on to the side the knee is on. So a moved label keeps its place beside the steel also when its
 * neighbours, and with them the place the sheet would have given it, change. Nothing goes out of the sheet's frame, here too: the paper can have changed.
 *
 *   placeMark(items, tip, kind, d, frame) → the items of a label or symbol at d; its leader is drawn anew, and only past LEADER mm for a label
 *       land: landing(sheet, mark), where the dot of a label without one goes: a main part's label names the middle of its view's top, not a point of the steel
 *   markOffset(items, tip, kind) → the d it has now · markBox(items) its box, the leader left out · itemsOf(sheet, key)
 *   viewBoxes(sheet) → Map view id → its box · viewLabel(id, sheet, state) its name · canHide(id) · alignedIn(ids) the views that share their lengths
 *   keyNow(record, sheet, ctx) → the key its mark or weld symbol has on the sheet now, or null · roomOf(sheet, view) → where a view may go
 *   frameOf(sheet) → the inside of the sheet's frame · clampTo(box, d, frame) → d, no farther out than the box already is
 *   itemBox(it), strokes(it) an item's box, its lines · meet(box, box) · through(p, q, box), cross(a, b, c, d) → where a stroke meets a box, another stroke, or null
 *   overlaps(sheet, { mark | view }) → [[x, y]] where it runs over something else drawn there
 */
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { orphan, shiftView } from './sheet-finish.js';
import { resolveAnchor, handTwin } from './sheet-anchor.js';

export const LEADER = 6;   // mm: a label nearer than this to what it names needs no line
const ALIGNED = [['front', 'top', 'bottom'], ['stack:T', 'stack:F', 'stack:B'], ['part', 'flange']];
const MAIN = new Set(['plan', 'elevation', 'anchor', 'front', 'stack:F', 'part']);
/** A sheet keeps its main view (each part's on a sheet with several), and a lettered section its cut marks would point at for nothing. A view asked for is deleted, not hidden. */
export const canHide = (id) => !MAIN.has(id) && !/^(sec|part|uv):/.test(id);
/** The groups of views, of those a sheet has, that share their lengths: on a sheet with several parts each cell's own. */
export const alignedIn = (ids) => [...ALIGNED, ...ids.filter((v) => v.startsWith('part:')).map((v) => [v, 'leg:' + v.slice(5)])].map((g) => g.filter((v) => ids.includes(v))).filter((g) => g.length > 1);
/** Where a view and what is written in it may go: the inside of the frame, or the part's own cell. */
export function roomOf(sheet, view) { const q = /^(part|leg|sect):(.+)$/.exec(view || ''), c = q && sheet.cells?.find((x) => x && (x.name || x.id) === q[2]); return c ? c.box : frameOf(sheet); }

const PLAIN = { front: 'move.v.front', top: 'move.v.top', bottom: 'move.v.bottom', 'end:start': 'move.v.end-start', 'end:end': 'move.v.end-end', 'end:section': 'move.v.section', section: 'move.v.section', '3d': 'move.v.3d', camber: 'move.v.camber', rolled: 'roll.v.name', 'rolled:plan': 'roll.v.name2', 'rolled:tables': 'roll.v.tables', joint: 'move.v.joint',
  'stack:T': 'move.v.stack-t', 'stack:F': 'move.v.stack-f', 'stack:B': 'move.v.stack-b', plan: 'move.v.plan', elevation: 'move.v.elevation', anchor: 'move.v.anchor', tread: 'move.v.tread', part: 'move.v.part', flange: 'move.v.flange', bent: 'move.v.bent', 'saddle:start': 'move.v.saddle', 'saddle:end': 'move.v.saddle' };
export function viewLabel(id, sheet = null, state = null) {
  const q = /^(part|leg|sect):(.+)$/.exec(id), cell = q && sheet?.cells?.find((c) => c && (c.name || c.id) === q[2]), rec = id.startsWith('uv:') && (state?.userViews || []).find((v) => 'uv:' + v.id === id);
  if (cell) return t({ part: 'move.v.cell', leg: 'move.v.cell-leg', sect: 'move.v.cell-sect' }[q[1]], { x: cell.mark });
  if (rec) return rec.kind === 'saved' ? t('move.v.other', { x: rec.name }) : t(rec.kind === 'section' ? 'move.v.sec' : 'move.v.detail', { x: rec.name });
  if (Object.hasOwn(PLAIN, id)) return t(PLAIN[id]);
  const [kind, ...rest] = id.split(':'), name = rest.join(':');
  return kind === 'sec' ? t('move.v.sec', { x: name }) : kind === 'bp' || kind === 'field' ? t('move.v.detail', { x: name.replace(':', ', ') }) : t('move.v.other', { x: name || id });
}

// ---- boxes ----
const joined = (l) => l.reduce((a, b) => (a ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : { ...b }), null);
const round = (pts) => ({ x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) });
export function itemBox(it) {
  if (it.k === 'circle') return { x0: it.c[0] - it.r, y0: it.c[1] - it.r, x1: it.c[0] + it.r, y1: it.c[1] + it.r };
  if (it.k === 'path') return round(it.pts);
  if (it.k === 'image') return { x0: it.x, y0: it.y, x1: it.x + it.w, y1: it.y + it.h };
  const w = textWidth(it.s, it.h, it.bold), a = it.rot || 0, c = Math.cos(a), s = Math.sin(a), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0;   // the letters alone
  return round([[dx, 0], [dx + w, 0], [dx + w, 0.72 * it.h], [dx, 0.72 * it.h]].map(([u, v]) => [it.x + u * c - v * s, it.y + u * s + v * c]));
}
const itemsIn = (sheet) => sheet.items || sheet.S.items;
export const itemsOf = (sheet, key) => itemsIn(sheet).filter((it) => it.mk === key);
export function viewBoxes(sheet) {
  const by = new Map();
  for (const it of itemsIn(sheet)) if (it.vw) { const b = itemBox(it), was = by.get(it.vw); by.set(it.vw, was ? joined([was, b]) : b); }
  return by;
}
/** The sheet's border is the first thing drawn on it: 10 mm in, not counting the strip of a title block down the side. */
export function frameOf(sheet) {
  const f = itemsIn(sheet).find((it) => it.k === 'path' && it.closed && it.pts.length === 4 && Math.hypot(it.pts[0][0] - 10, it.pts[0][1] - 10) < 0.01);
  return f ? itemBox(f) : { x0: 10, y0: 10, x1: (sheet.w || 420) - 10, y1: (sheet.h || 297) - 10 };
}
export function clampTo(box, d, f) {
  const one = (v, a, b, lo, hi) => Math.max(Math.min(0, lo - a), Math.min(Math.max(0, hi - b), v)) + 0;
  return [one(d[0], box.x0, box.x1, f.x0 + 1, f.x1 - 1), one(d[1], box.y0, box.y1, f.y0 + 1, f.y1 - 1)];
}

// ---- labels and weld symbols ----
const near = (p, q, tol = 0.02) => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol;
const line = (pts, like = {}) => ({ k: 'path', pts, w: like.w ?? 0.18, dash: like.dash || null, closed: false, fill: false });
const tagged = (list, from) => { const tags = { ...(from.vw ? { vw: from.vw } : {}), ...(from.mk ? { mk: from.mk } : {}), ...(from.rl ? { rl: from.rl } : {}) }; return list.map((it) => ({ ...it, ...tags })); };
const by = (it, dx, dy) => (it.k === 'circle' ? { ...it, c: [it.c[0] + dx, it.c[1] + dy] } : it.k === 'path' ? { ...it, pts: it.pts.map((p) => [p[0] + dx, p[1] + dy]) } : { ...it, x: it.x + dx, y: it.y + dy });
/** An arrowhead at `tip`, coming from `from`: l long, w half as wide. */
const head = (tip, from, l, w, like) => { const a = Math.atan2(from[1] - tip[1], from[0] - tip[0]), c = Math.cos(a), s = Math.sin(a); return { ...like, pts: [tip, [tip[0] + l * c - w * s, tip[1] + l * s + w * c], [tip[0] + l * c + w * s, tip[1] + l * s - w * c]] }; };

/** The pieces of a weld symbol (drawings.js drawWeldSymbol and fieldWeld): its leader, head, knee, which way its line runs and how far. Null when it is not one. */
function symbolOf(items, tip) {
  const lead = items.find((it) => it.k === 'path' && !it.closed && near(it.pts[0], tip) && it.pts.length > 1);
  const line = lead || items.find((it) => it.k === 'path' && !it.closed);   // one without an arrow (weld-typ.js typSheet) starts with its reference line, which goes with it
  if (line?.pts.length === 2 && Math.abs(line.pts[0][1] - line.pts[1][1]) < 0.01 && !items.some((it) => it !== line && it.k === 'path' && ((it.closed && it.fill && near(it.pts[0], line.pts[0])) || (!it.closed && it.pts.length === 2 && near(it.pts[0], line.pts[1]))))) return { bare: true, ref: line, knee: line.pts[0] };
  if (!lead) return null;
  const p = lead.pts, z = p[p.length - 1], ref = items.find((it) => it !== lead && it.k === 'path' && !it.closed && it.pts.length === 2 && near(it.pts[0], z) && Math.abs(it.pts[1][1] - z[1]) < 0.01);
  const knee = ref ? z : p.length === 3 ? p[1] : null, end = ref ? ref.pts[1] : z;   // a site weld's leader and line are one stroke
  if (!knee) return null;
  return { lead, ref, knee, broken: ref && p.length === 4, arrow: items.find((it) => it.k === 'path' && it.closed && it.fill && near(it.pts[0], tip)), dir: end[0] < knee[0] ? -1 : 1, run: Math.abs(end[0] - knee[0]) };
}
function placeSymbol(items, tip, q, d) {
  if (q.bare) return items.map((it) => by(it, tip[0] + d[0] - q.knee[0], tip[1] + d[1] - q.knee[1]));
  const l = Math.hypot(...d), k = l < 3 ? (l < 0.01 ? [q.dir * 2, 2.5] : d.map((v) => v * 3 / l)) : d;
  const knee = [tip[0] + k[0], tip[1] + k[1]], dir = Math.abs(k[0]) < 0.01 ? q.dir : k[0] < 0 ? -1 : 1, turn = dir !== q.dir, dy = knee[1] - q.knee[1], dx = knee[0] - q.knee[0];
  const left = (x, s) => (s > 0 ? x : x - q.run), body = left(knee[0], dir) - left(q.knee[0], q.dir), far = q.knee[0] + q.dir * q.run, mirror = (x) => knee[0] - (x - q.knee[0]);
  const jog = (f, o) => { const n = Math.hypot(...k); return [tip[0] + k[0] * f - k[1] / n * o, tip[1] + k[1] * f + k[0] / n * o]; };
  return items.map((it) => {
    if (it === q.lead) return { ...it, pts: q.ref ? (q.broken ? [tip, jog(0.84, 0.8), jog(0.7, -0.8), knee] : [tip, knee]) : [tip, knee, [knee[0] + dir * q.run, knee[1]]] };
    if (it === q.arrow) return head(tip, knee, 1.6, 0.55, it);
    if (!turn) return by(it, dx, dy);
    if (it === q.ref) return { ...it, pts: [knee, [knee[0] + dir * q.run, knee[1]]] };
    if (it.k === 'circle' && near(it.c, q.knee)) return by(it, dx, dy);
    // beside the line's end (the tail and its words) or over the knee (a site weld's flag): the other way round; the weld itself never is, its upright leg stays at the left
    const past = (x) => (x - far) * q.dir;
    if (it.k === 'path' && it.pts.length === 3 && !it.closed && near(it.pts[1], [far, q.knee[1]])) return { ...it, pts: it.pts.map((p) => [mirror(p[0]), p[1] + dy]) };
    if (it.k === 'text' && past(it.x) > 1) return { ...it, x: mirror(it.x), y: it.y + dy, align: dir < 0 ? 'right' : 'left' };
    if (it.k === 'path' && it.pts.every((p) => Math.abs(p[0] - q.knee[0]) < 3.1) && it.pts.some((p) => Math.abs(p[0] - q.knee[0]) < 0.01 && p[1] > q.knee[1] + 3)) return { ...it, pts: it.pts.map((p) => [mirror(p[0]), p[1] + dy]) };
    return by(it, body, dy);
  });
}

/** A label: its words, the points its arrows or dots are at, and how its line looks. */
function labelOf(items, tip, land = null) {
  const texts = items.filter((it) => it.k === 'text'), box = texts.length ? joined(texts.map(itemBox)) : null;
  if (!box) return null;
  const heads = items.filter((it) => it.k === 'path' && it.closed && it.fill && it.pts.length === 3), dots = items.filter((it) => it.k === 'circle' && it.r <= 0.6);
  return { texts, box, mid: [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2], heads, tips: heads.length ? heads.map((it) => it.pts[0]) : dots.length ? dots.map((it) => it.c) : [land || tip], look: items.find((it) => it.k === 'path' && !it.closed) };
}
function placeLabel(q, tip, d) {
  const dx = tip[0] + d[0] - q.mid[0], dy = tip[1] + d[1] - q.mid[1], b = { x0: q.box.x0 + dx, x1: q.box.x1 + dx, y0: q.box.y0 + dy, y1: q.box.y1 + dy }, out = q.texts.map((it) => by(it, dx, dy));
  const c = q.tips.reduce((a, p) => [a[0] + p[0] / q.tips.length, a[1] + p[1] / q.tips.length], [0, 0]), off = Math.hypot(Math.max(b.x0 - c[0], 0, c[0] - b.x1), Math.max(b.y0 - c[1], 0, c[1] - b.y1));
  if (!q.heads.length && off <= LEADER) return out;
  // the line leaves from the side of the words nearest to what they name, with a short level piece where it leaves sideways
  const side = c[0] < b.x0 - 1 ? -1 : c[0] > b.x1 + 1 ? 1 : 0, my = (b.y0 + b.y1) / 2, from = side ? [(side < 0 ? b.x0 : b.x1) + side * 0.6, my] : [Math.min(Math.max(c[0], b.x0), b.x1), c[1] < my ? b.y0 - 0.7 : b.y1 + 0.7], reach = Math.abs(c[0] - from[0]), knee = side && reach > 3 ? [from[0] + side * 1.8, my] : from;
  if (knee !== from) out.push(line([from, knee], q.look));
  else if (!side) out.push(line([[b.x0, from[1]], [b.x1, from[1]]], q.look));
  q.tips.forEach((p, i) => { out.push(line([knee, p], q.look)); out.push(q.heads.length ? head(p, knee, 2, 0.4, q.heads[i]) : { k: 'circle', c: p, r: 0.4, w: 0.18, dash: null, fill: true }); });
  return out;
}
/** Everything but the leader: what a click picks, and what stays in the frame. */
export function markBox(items) {
  const texts = items.filter((it) => it.k === 'text'), sym = items[0]?.mk?.startsWith('weld|') ? items.find((it) => it.k === 'path' && !it.closed) : null, q = sym && symbolOf(items, sym.pts[0]);
  const own = q ? items.filter((it) => it !== q.lead && it !== q.arrow) : texts.length ? texts : items;
  return own.length ? joined([...own.map(itemBox), ...(q && !q.ref ? [round(q.lead.pts.slice(1))] : [])]) : null;
}
export function markOffset(items, tip, kind) {
  const q = kind === 'weld' ? symbolOf(items, tip) : labelOf(items, tip), p = q && (q.knee || q.mid);
  return p ? [p[0] - tip[0], p[1] - tip[1]] : null;
}
export function placeMark(items, tip, kind, d, frame = null, land = null) {
  const q = kind === 'weld' ? symbolOf(items, tip) : labelOf(items, tip, land);
  if (!q) return items;
  const put = (k) => tagged(kind === 'weld' ? placeSymbol(items, tip, q, k) : placeLabel(q, tip, k), items[0]);
  const out = put(d);
  if (!frame) return out;
  const b = markBox(out), inn = [Math.max(frame.x0 + 1 - b.x0, 0) + Math.min(frame.x1 - 1 - b.x1, 0), Math.max(frame.y0 + 1 - b.y0, 0) + Math.min(frame.y1 - 1 - b.y1, 0)];
  return Math.abs(inn[0]) + Math.abs(inn[1]) < 0.01 ? out : put([d[0] + inn[0], d[1] + inn[1]]);
}

/** The nearest line of the view straight above or below the point a mark names, within 15 mm; else the point. */
export function landing(sheet, m) {
  let y = m.tip[1], far = 15;
  for (const it of itemsIn(sheet)) {
    if (it.vw !== m.view || it.mk || it.dim || it.k !== 'path' || it.dash) continue;
    for (const [a, b] of strokes(it)) if (Math.min(a[0], b[0]) <= m.tip[0] && Math.max(a[0], b[0]) >= m.tip[0] && a[0] !== b[0]) { const at = a[1] + (b[1] - a[1]) * (m.tip[0] - a[0]) / (b[0] - a[0]), off = Math.abs(at - m.tip[1]); if (off < far) { far = off; y = at; } }
  }
  return [m.tip[0], y];
}

// ---- the mark a record is about ----
/**
 * The key a record's mark has on the sheet now, or null. As it was written; else, when the sheet is drawn from another piece of the same mark, the same
 * mark of the equal part in its place; else, when that piece is gone from the model, the only mark there made the same way (its connection part's name,
 * its kind of weld). The last is good enough to put a label somewhere, not to leave one out.
 */
const HAND = /^y\d+/, handOf = (key) => HAND.exec(key.split('|')[5] || '')?.[0];
export function keyNow(rec, sheet, ctx) {
  const all = sheet.marks || sheet.S?.marks || [], views = sheet.views || sheet.S?.views || [];
  if (all.some((m) => m.key === rec.key)) return rec.key;
  const [kind, view, ids, ...rest] = rec.key.split('|'), built = ctx.built?.byId;
  if (!built || !ids || !['mark', 'weld'].includes(kind)) return null;
  const [, list, n = ''] = /^(.*?)(#\d+)?$/.exec(ids), parts = list.split('+');
  if (parts.every((id) => built.has(id))) {
    const to = parts.map((id) => { const r = resolveAnchor({ t: 'part', part: id, mark: '', p: [built.get(id).length / 2, 0, 0], from: 'start', asm: [0, 0, 0] }, view, views, ctx); return r.ok ? r.part : null; });
    const as = to.every(Boolean) && [kind, view, [...to].sort().join('+') + n, ...rest].join('|');
    if (!as || all.some((m) => m.key === as)) return as || null;
    const hand = handOf(rec.key), top = (id) => ctx.marks?.asmOf.get(id) || id, twin = hand && handTwin(hand, top(parts[0]), top(to[0]), ctx), like = twin && as.split('|').map((s, i) => (i === 5 ? s.replace(HAND, twin) : s)).join('|');   // a weld put in by hand has its own id in the key
    return like && all.some((m) => m.key === like) ? like : null;
  }
  // the piece the key speaks of: the sheet's main one, or on a sheet with several parts the one of its cell; and the one drawn in its place
  const cell = sheet.id?.startsWith('parts:') && /^(part|leg|sect):(.+)$/.exec(view)?.[2], gone = cell || rec.old || rec.own, now = cell ? [...(views.find((v) => v.id === view)?.ids || [])][0] : sheet.own;
  if (!gone || !now || built.has(gone) || (rec.hide && !cell && !rec.old)) return null;
  const shape = (key, own) => key.split('|').map((s, i) => (i === 2 ? s.replace(/#\d+$/, '').split('+').map((id) => (id === own ? '*' : id.replace(/^([a-z])\d+/, '$1'))).sort().join('+') : i === 5 ? s.replace(HAND, 'y') : s)).join('|');
  const want = shape(rec.key, gone), like = all.filter((m) => shape(m.key, now) === want);
  return like.length === 1 ? like[0].key : null;
}

const refill = (a, b) => { a.length = 0; for (const x of b) a.push(x); };
const recordsFor = (sheet, ctx, view) => (ctx.recs?.sheetEdits?.get(sheet.id) || []).filter((r) => (r.kind === 'view') === view && (r.d || r.hide));
const movesOf = (sheet) => { const a = (sheet.adjust ||= { groups: [], lost: [], snaps: [] }); return (a.moves ||= { marks: {}, views: {}, hidden: [] }); };

export function moveMarks(sheet, ctx) {
  const recs = recordsFor(sheet, ctx, false);
  if (!recs.length) return;
  const S = sheet.S, moves = movesOf(sheet), frame = frameOf(sheet), taken = new Set(), gone = new Set();
  for (const r of recs) {
    const key = keyNow(r, sheet, ctx), m = key && !taken.has(key) && S.marks.find((q) => q.key === key), all = r.hide && !m && S.marks.find((q) => q.stands?.length > 1 && q.stands.includes(key || r.key)), items = m ? itemsOf(sheet, key) : [];
    if (all) { moves.hidden.push({ rec: r.id, kind: r.kind, key: r.key, label: wordsOf(itemsOf(sheet, all.key)) }); continue; }   // it stands for no others now: the symbol of those alike says it, or is hidden by its own record
    if (!items.length) { orphan(sheet, 'sheetEdits', r.id, 'mark'); continue; }
    taken.add(key);
    if (r.hide) { gone.add(key); moves.hidden.push({ rec: r.id, kind: r.kind, key, label: wordsOf(items) }); continue; }
    const put = placeMark(items, m.tip, m.kind, r.d, m.view ? roomOf(sheet, m.view) : frame, landing(sheet, m)), at = S.items.indexOf(items[0]);
    refill(S.items, S.items.flatMap((it, i) => (i === at ? put : it.mk === key ? [] : [it])));
    moves.marks[key] = r.id;
  }
  if (!gone.size) return;
  refill(S.items, S.items.filter((it) => !gone.has(it.mk)));
  refill(S.marks, S.marks.filter((m) => !gone.has(m.key)));
  refill(S.welds, S.welds.filter((w) => !gone.has(w.mk)));
}
/** What a label or a symbol says. */
export const wordsOf = (items) => items.filter((it) => it.k === 'text').map((it) => it.s).join(' ');

export function moveViews(sheet, ctx) {
  const recs = recordsFor(sheet, ctx, true);
  if (!recs.length) return;
  const S = sheet.S, moves = movesOf(sheet), boxes = viewBoxes(sheet), groups = alignedIn([...boxes.keys()]), put = [];
  for (const r of recs) {
    // hidden on a piece that is gone: the sheet may be another assembly's that has its mark now, so the view is shown
    if (!boxes.has(r.key) || (r.hide && (!canHide(r.key) || (r.own && ctx.built && !ctx.built.byId.has(r.own))))) { orphan(sheet, 'sheetEdits', r.id, 'view'); continue; }
    if (r.hide) { dropView(sheet, r.key); moves.hidden.push({ rec: r.id, kind: 'view', key: r.key, label: viewLabel(r.key, sheet, ctx.state) }); } else put.push(r);
  }
  const held = new Map(put.map((r) => [r.key, clampTo(boxes.get(r.key), r.d, roomOf(sheet, r.key))]));
  for (const r of put) {
    // views moved along together stay in line where the frame stops one of them
    const line = put.filter((q) => q === r || (q.d[0] === r.d[0] && groups.some((g) => g.includes(q.key) && g.includes(r.key)))), dx = line.map((q) => held.get(q.key)[0]).reduce((a, x) => (Math.abs(x) < Math.abs(a) ? x : a)), d = [dx, held.get(r.key)[1]];
    if (d[0] || d[1]) shiftView(sheet, r.key, d);
    moves.views[r.key] = { d, rec: r.id };
  }
}
/** Takes a view off the sheet with all that is in it: what holds on to it (a note, an added dimension) finds nothing there. */
function dropView(sheet, id) {
  const S = sheet.S, a = sheet.adjust, not = (k) => (x) => x[k] !== id;
  refill(S.items, S.items.filter(not('vw'))); refill(S.regions, S.regions.filter(not('vw'))); refill(S.welds, S.welds.filter(not('vw')));
  refill(S.marks, S.marks.filter(not('view'))); refill(S.views, S.views.filter(not('id'))); refill(S.track.frames, S.track.frames.filter(not('view')));
  a.groups = a.groups.filter(not('vw')); a.snaps = a.snaps.filter(not('view'));
}

// ---- what runs over what ----
export const meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
export function through(p, q, b) {   // a stroke through a box
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return null; continue; }
    const m = (lo - v) / d, n = (hi - v) / d; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
  }
  const k = (t0 + t1) / 2;
  return t1 > t0 ? [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] : null;
}
export function cross(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0];
  if (Math.abs(den) < 1e-9) return null;
  const u = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return u > 0.001 && u < 0.999 && v > 0.001 && v < 0.999 ? [a[0] + r[0] * u, a[1] + r[1] * u] : null;
}
export const strokes = (it) => { const p = it.k === 'circle' ? Array.from({ length: 12 }, (_, i) => [it.c[0] + it.r * Math.cos(i * Math.PI / 6), it.c[1] + it.r * Math.sin(i * Math.PI / 6)]) : it.k === 'path' ? it.pts : null; return p ? p.flatMap((a, i) => (i + 1 < p.length ? [[a, p[i + 1]]] : it.closed || it.k === 'circle' ? [[a, p[0]]] : [])) : []; };
const MOST = 12;
export function overlaps(sheet, { mark = null, view = null }) {
  const items = itemsIn(sheet), frame = frameOf(sheet), out = [], add = (p) => { if (p && out.length < MOST && !out.some((q) => near(p, q, 4))) out.push(p); };
  const own = items.filter((it) => (mark ? it.mk === mark : it.vw === view)); if (!own.length) return out;
  // of a mark: its words over anything, and its lines through words (a leader may cross lines)
  const mine = own.filter((it) => !mark || it.k === 'text' || !it.fill).map((it) => [it, itemBox(it)]), all = joined(mine.map((q) => q[1])), cloud = (b) => (sheet.clouds || []).some((c) => (Math.abs(b.x0 - c.x0) < 2 && Math.abs(b.x1 - c.x1) < 2 && Math.abs(b.y0 - c.y0) < 2 && Math.abs(b.y1 - c.y1) < 2) || (b.x0 > c.x1 - 4 && b.x1 < c.x1 + 4 && b.y0 > c.y1 && b.y1 < c.y1 + 6));
  for (const it of items) {
    if (out.length >= MOST) break;
    if (mark ? it.mk === mark : it.vw === view) continue;
    const b = itemBox(it);
    if (!meet({ x0: b.x0 - 0.01, y0: b.y0 - 0.01, x1: b.x1 + 0.01, y1: b.y1 + 0.01 }, all) || (b.x1 - b.x0 > frame.x1 - frame.x0 - 1 && b.y1 - b.y0 > frame.y1 - frame.y0 - 1) || (!it.vw && cloud(b))) continue;
    const text = it.k === 'text' || it.k === 'image', st = text ? [] : strokes(it);
    for (const [q, qb] of mine) {
      if (q.k === 'text') { if (text) { if (meet(qb, b)) add([(Math.max(qb.x0, b.x0) + Math.min(qb.x1, b.x1)) / 2, (Math.max(qb.y0, b.y0) + Math.min(qb.y1, b.y1)) / 2]); } else for (const s of st) add(through(s[0], s[1], qb)); } else if (text) for (const s of strokes(q)) add(through(s[0], s[1], b));
      else if (view && meet({ x0: b.x0 - 0.01, y0: b.y0 - 0.01, x1: b.x1 + 0.01, y1: b.y1 + 0.01 }, { x0: qb.x0 - 0.01, y0: qb.y0 - 0.01, x1: qb.x1 + 0.01, y1: qb.y1 + 0.01 })) for (const s of st) for (const r of strokes(q)) add(cross(s[0], s[1], r[0], r[1]));
    }
  }
  return out;
}
