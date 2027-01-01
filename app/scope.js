/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scope.js: the model with only what is asked for in it, to take lists, drawings and files out of (scope-ui.js). No DOM.
 *
 *   scope = { k: 'all' } | { k: 'picked', refs } | { k: 'phase', n } | { k: 'level', name }
 *   w = { state, built, marks, pieces, homes, schedule, rcb, index }     pieces: prod-state.js · homes: prod-part.js · schedule: rc-detail.js mergeSchedule · index: find-box.js indexOf, asked for a level only
 *   picksOf(w, scope) → { ids: [piece id], feet, rc, hand, loose: Set of ids }
 *   scopeOf(w, scope) → null for everything, else { state, built, marks, schedule, rcb, scope, picks, name }: what prod-part.js partOf gives, with its footings, concrete and bars.
 *       Marks and names are those of the whole job; the counts are only of what is in. built.whole = { state, built, marks } of the job, for what is worked out over all of it
 *   notesOf(w, part) → { joints: [{ id, in: [mark], out: [mark] }], welds: how many are shared with a piece that is out }
 *   sheetsOfScope(part, drawings, shopDrawings) → those of the job's sheets that show it
 *
 * Steel is taken by whole assemblies: a plate goes with the piece it is welded to. A bolt has one piece it goes with, so two scopes never count it twice; a weld between two pieces is in both.
 * Level: that of the selection box. A column, or a brace that climbs, is on the level where it starts; a beam, a slab or a footing on the level of its top.
 */
import { t } from './i18n.js';
import { kindAsk, membersOf } from './conn-kinds.js';
import { partOf, sheetsOfPart, jointsAcross } from './prod-part.js';
import { pickedPieces } from './prod-state.js';
import { barPlaces, placeRows } from './bar-rows.js';
import { meshList } from './rc/mesh.js';
import { NO_BARS } from './rc-phases.js';

export function picksOf(w, scope) {
  const S = w.state, rc = S.rc || {}, ids = (list, fits) => new Set((list || []).filter(fits).map((x) => x.id));
  const by = (piece, foot, el, hand, loose) => ({ ids: w.pieces.filter(piece).map((p) => p.id), feet: ids(S.footings, foot), rc: ids(rc.elements, el), hand: ids(rc.placed, hand), loose: ids(rc.loose, loose) });
  if (scope.k === 'phase') { const on = (x) => (x.phase || 1) === scope.n; return by(on, on, on, on, (b) => b.phase === scope.n); }
  if (scope.k === 'level') {
    const level = new Map(w.index.pieces.map((p) => [p.ref.kind + ':' + p.ref.id, p.level])), at = (kind) => (x) => level.get(kind + ':' + x.id) === scope.name, bar = (p) => !!p && w.index.levelAt(p[2]) === scope.name;   // the place rc-detail.js rcAnchor gives, without looking each one up
    const piece = (p) => { const q = w.built.byId.get(p.id), k = q?.member ? 'member:' + q.member : q?.conn ? 'conn:' + q.conn : q?.stair ? 'stair:' + q.stair : 'member:' + p.id; return (level.get(k) ?? w.index.levelAt(p.at[2])) === scope.name; };
    return by(piece, at('footing'), at('rc'), (b) => bar(b.set ? b.set.path[0] : b.frame.o), (b) => bar(b.pts[Math.floor(b.pts.length / 2)]));
  }
  if (scope.k === 'picked') {
    const has = (kind) => { const s = new Set(scope.refs.filter((r) => r.kind === kind).map((r) => r.id)); return (x) => s.has(x.id); }, some = new Set(pickedPieces(w.built, w.marks, w.pieces, scope.refs).map((p) => p.id));
    const loosePlates = w.pieces.filter((p) => p.conn && !some.has(p.id));   // a plate under a column that is welded to nothing goes with the piece its connection carries
    if (loosePlates.length) { const home = homeOf(w.pieces), conns = new Map(S.connections.map((c) => [c.id, c])); for (const p of loosePlates) { const c = conns.get(p.conn), first = c && [...(kindAsk(c, 'carried', S, c) || []).map((q) => q[0]), ...membersOf(c)].map((m) => home.get(m)).find(Boolean); if (some.has(first)) some.add(p.id); } }
    const decks = decksOf(w, scope.refs); for (const p of decks.in) some.add(p.id);
    return { decks: decks.out, ...by((p) => some.has(p.id), has('footing'), has('rc'), has('rchand'), has('rcbar')) };
  }
  const all = () => true; return by(all, all, all, all, all);
}
/** The deck, guard rails and ladders of a platform cannot be picked by themselves: they are in when all of its steel is, and are counted as left out (out) when only some of it is. */
function decksOf(w, refs) {
  const got = { in: [], out: 0 }, mine = w.pieces.filter((p) => w.built.byId.get(p.id)?.plant); if (!mine.length) return got;
  const picked = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id)), host = new Map((w.state.plant || []).map((p) => [p.id, p.rec?.host?.plant || p.id])), of = new Map();
  for (const m of w.state.members) if (m.gen) { const id = m.gen.split(':')[0], q = of.get(id) || of.set(id, { n: 0, has: 0 }).get(id); q.n++; if (picked.has(m.id)) q.has++; }
  for (const p of mine) { const id = w.built.byId.get(p.id).plant, q = of.get(host.get(id) || id); if (q?.has && q.has === q.n) got.in.push(p); else if (q?.has) got.out++; }
  return got;
}
const homeOf = (pieces) => new Map(pieces.flatMap((p) => p.parts.map((id) => [id, p.id])));

export function scopeName(state, scope) {
  if (scope.k === 'level') return scope.name;
  if (scope.k === 'phase') { const p = (state.phases || []).find((q) => q.n === scope.n); return p?.name ? t('rep.phase.named', { n: p.n, name: p.name }) : t('phase.default', { n: scope.n }); }
  return scope.k === 'picked' ? t('tout.file.picked') : '';
}

export function scopeOf(w, scope) {
  if (scope.k === 'all') return null;
  const S = w.state, B = w.built, picks = picksOf(w, scope), P = partOf(w, picks.ids, w.homes), rc = S.rc;
  P.state.footings = S.footings.filter((f) => picks.feet.has(f.id)); P.built.footings = (B.footings || []).filter((q) => picks.feet.has(q.f.id));
  const cut = new Map();   // the bars of one group of a file can be in and out: the ones that are in, as a group of their own
  for (const g of w.rcb?.loose || []) { const at = g.ids.map((id, i) => (picks.loose.has(id) ? i : -1)).filter((i) => i >= 0); if (at.length) cut.set(g, at.length === g.ids.length ? g : { ...g, ids: at.map((i) => g.ids[i]), polys: at.map((i) => g.polys[i]), count: at.length }); }
  if (rc) P.state.rc = { ...rc, elements: rc.elements.filter((e) => picks.rc.has(e.id)), ...(rc.placed ? { placed: rc.placed.filter((b) => picks.hand.has(b.id)) } : {}), loose: (rc.loose || []).filter((b) => picks.loose.has(b.id)) };
  const items = (w.rcb?.items || []).filter((i) => picks.rc.has(i.el.id)), laids = items.flatMap((i) => i.res.info?.mesh || []), rcb = w.rcb && { ...w.rcb, items, loose: [...cut.values()], hand: (w.rcb.hand || []).filter((g) => picks.hand.has(g.recId)), mesh: { ...meshList(laids), laids } };
  // a generic wall is counted nowhere: one goes along, for the views and the IFC file, only when it is picked or in the phase asked for
  if (S.genericWalls) { const picked = new Set((scope.refs || []).filter((r) => r.kind === 'gwall').map((r) => r.id)), l = S.genericWalls.filter((x) => (scope.k === 'picked' ? picked.has(x.id) : scope.k === 'phase' && (x.phase || 1) === scope.n)); if (l.length) P.state.genericWalls = l; else delete P.state.genericWalls; }
  if (S.covers) { const picked = new Set((scope.refs || []).filter((r) => r.kind === 'cover').map((r) => r.id)), l = S.covers.filter((x) => (scope.k === 'picked' ? picked.has(x.id) : scope.k === 'phase' && (x.phase || 1) === scope.n)); if (l.length) P.state.covers = l; else delete P.state.covers; }   // the same for a surface of sheets
  if (S.masonry) { const picked = new Set((scope.refs || []).filter((r) => r.kind === 'masonry').map((r) => r.id)), l = S.masonry.filter((x) => (scope.k === 'picked' ? picked.has(x.id) : scope.k === 'phase' && (x.phase || 1) === scope.n)); if (l.length) P.state.masonry = l; else delete P.state.masonry; if (rcb?.masonry) { const on = new Set(l.map((x) => x.id)), m = rcb.masonry.filter((i) => on.has(i.el.id)); if (m.length) rcb.masonry = m; else delete rcb.masonry; } }   // and for a wall of block or brick
  P.built.rc = rcb; P.built.whole = { state: S, built: B, marks: w.marks };
  const stairs = new Set(P.built.parts.map((p) => p.stair).filter(Boolean)); if (S.stairs) P.state.stairs = S.stairs.filter((s) => stairs.has(s.id));
  const used = new Set([...P.built.parts, ...P.state.footings, ...(P.state.rc ? [...P.state.rc.elements, ...(P.state.rc.placed || [])] : []), ...(P.state.genericWalls || []), ...(P.state.masonry || []), ...(P.state.covers || [])].map((x) => x.phase || 1).concat((P.state.rc?.loose || []).map((b) => b.phase).filter(Boolean)));
  if (S.phases) { const known = new Set(S.phases.map((p) => p.n)), lost = [...used].some((n) => !known.has(n)); P.state.phases = S.phases.filter((p, i) => used.has(p.n) || (i === 0 && (lost || !used.size))); }
  return { ...P, rcb, schedule: scheduleOf(w, P.state, picks, cut), scope, picks, name: scopeName(S, scope) };
}

/** The bars that are in, with the marks of the whole job and counts of their own. */
function scheduleOf(w, state, picks, cut) {
  const S = w.schedule; if (!S?.rows?.length) return NO_BARS; const masonry = new Set((state.masonry || []).map((x) => x.id));   // the confined walls that are in
  const byFooting = new Map([...(S.byFooting || [])].filter(([id]) => picks.feet.has(id))), byElement = new Map();
  for (const [id, list] of S.byElement || []) {
    const l = id === 'placed' ? list.filter((q) => picks.hand.has(q.group.recId)) : id === 'loose' ? list.filter((q) => cut.has(q.group)).map((q) => ({ ...q, group: cut.get(q.group) })) : picks.rc.has(id) || masonry.has(id) ? list : [];
    if (l.length) byElement.set(id, l);
  }
  const key = (r) => r.mark + '|' + (r.kind === 'footing'), order = new Map(S.rows.map((r, i) => [key(r), i])), here = { byFooting, byElement, footRows: S.footRows || S.rows, rcRows: S.rcRows || [] };
  const rows = placeRows(barPlaces(state, here, { footingMark: w.marks.footingMark, labels: w.rcb?.labels })).map((r) => ({ ...r, roles: S.rows[order.get(key(r))]?.roles || r.roles, elements: r.elements?.filter?.((id) => picks.feet.has(id) || picks.rc.has(id) || masonry.has(id) || id === 'placed' || id === 'loose') || r.elements })).sort((a, b) => order.get(key(a)) - order.get(key(b)));
  const fits = new Map();
  for (const [id, list] of byElement) for (const { group: g, mark } of list) for (const f of g.fits || []) {
    const k = [f.kind, g.bar, f.length, f.dia, f.side, f.thick].join('|'), q = fits.get(k) || fits.set(k, { kind: f.kind, bar: g.bar, length: f.length, dia: f.dia, side: f.side, thick: f.thick, count: 0, marks: [], elements: [] }).get(k);
    q.count += g.count; if (!q.marks.includes(mark)) q.marks.push(mark); if (!q.elements.includes(id)) q.elements.push(id);
  }
  return { rows, byFooting, byElement, fittings: [...fits.values()], footRows: rows.filter((r) => r.kind === 'footing'), rcRows: rows.filter((r) => r.kind !== 'footing') };
}

export function notesOf(w, part) {
  const want = new Set(part.picks.ids), marks = (l) => l.map((id) => w.marks.asmMark.get(id)), inIt = (id) => want.has(w.marks.asmOf.get(id));
  return { joints: jointsAcross(w.state, homeOf(w.pieces), want).map((q) => ({ id: q.id, in: marks(q.in), out: marks(q.out) })), welds: part.built.welds.filter((x) => !x.between.every(inIt)).length, decks: part.picks.decks || 0 };
}

export function sheetsOfScope(part, drawings, shopDrawings) {
  const own = sheetsOfPart(part, drawings, shopDrawings); if (!part.scope) return own;   // a lot
  const of = (s, id) => s.id === id || s.id.startsWith(id + ':'), plan = part.scope.k === 'level' ? drawings.filter((s) => of(s, 'plan:' + part.scope.name)) : [];
  return [...plan, ...own, ...drawings.filter((s) => s.kind === 'stair' && part.state.stairs?.some((st) => of(s, 'stair:' + st.id))), ...drawings.filter((s) => s.kind === 'cover' && part.state.covers?.some((w) => of(s, 'cover:' + w.id) || s.decks?.includes(w.id))), ...drawings.filter((s) => s.kind === 'masonry' && part.state.masonry?.some((w) => of(s, 'mas:' + w.id)))];
}
