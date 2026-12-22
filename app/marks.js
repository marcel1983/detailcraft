/* SPDX-License-Identifier: Apache-2.0 */
/**
 * marks.js — part marks, assembly marks and the bill of materials. No DOM.
 *
 * Two parts share a part mark when they are the same piece of steel: same profile, material and
 * cut length, and the same holes and copes, all compared within a tolerance (default 1 mm), in any
 * way the part could be turned over that maps its section onto itself:
 *   end for end about v (x → L − x, u → −u), end for end about u (x → L − x, v → −v), and about its
 *   own axis (u → −u, v → −v). I-shapes, HSS and plates allow all three; channels only the turn about u
 *   (their web stays on the same side); angles and round HSS compare as placed.
 * An assembly is a main part (a member) plus the plates welded to it; assemblies share a mark when the
 * main parts share a mark and the attached parts (by mark) sit in the same places.
 * Plates with an outline (FX.852) are compared by their shape (plate.js canonicalPlate): the same piece gets the same mark
 * however it was drawn, turned or flipped, and different outlines of the same box get different marks. A built-up main part
 * says its assembly's family (asmAs: a tapered welded beam is B, not P).
 * Part marks: b beam, c column, br brace, st stair stringer, p plate, a a connection's angle. Assembly marks: B, C, BR, ST (a stair), P.
 * A numbering scheme (`scheme`, state.numbering.scheme, cleanScheme) can change the prefix of each family and pad the
 * number with zeros: { part: { plate: 'PL-' }, asm: { column: 'C-' }, pad: 2 } gives PL-01, C-01. Identical pieces still share
 * one mark and different pieces never do; only the text of the mark changes. Without a scheme the marks are as before.
 * Marks kept since a drawing with them was issued (`kept`, kept-marks.js) stay as they were; every other mark is numbered round them.
 * Phases (0.4 D13): with perPhase and parts in more than one phase, each phase is numbered on its own and its marks
 * carry the phase: "2-b1", "2-B1", footings "2-F1". Identical pieces in different phases then have different marks
 * (they are made and shipped at different times). One phase in use, or perPhase off: marks as before, no prefix.
 */
import { toLocal, endX, toWorld } from './geom.js';
import { canonicalPlate, centroid } from './plate.js';
import { claimKept, printOf, footingForm } from './kept-marks.js';
import { t } from './i18n.js';
import { withUnits, lenText, sizeText, plateText, weightText, headText } from './dim-style.js';
import { slotForm } from './slot.js';
import { edgesOf, isDouble } from './prep.js';
import { cleanScheme, PART_PREFIX, ASM_PREFIX } from './numbering.js';

const TYPE_ORDER = { column: 0, beam: 1, brace: 2, stringer: 3, plate: 4, hr: 5, ld: 6, angle: 7 };
/** The mark family of a part: its `markAs` when that is one of the families above (guard rails, ladders), else its type. */
const mt = (p) => (p.markAs && Object.hasOwn(PART_PREFIX, p.markAs) ? p.markAs : p.type);

const VARIANTS = {
  all: ['id', 'rv', 'ru', 'rx'],
  C: ['id', 'ru'],
  none: ['id'],
};
function variantsFor(profile) {
  if (profile.kind === 'C') return VARIANTS.C;
  if (profile.kind === 'L' || profile.kind === 'CHS') return VARIANTS.none;
  return VARIANTS.all;
}

/** A hole or cope seen after turning the part over by variant v. */
function turnHole(h, v, L) {
  let { face, x, y } = h;
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v];
  if (!flips) return { face, x, y, d: h.d, slot: h.slot, wall: h.wall, cone: h.cone };
  const [rev, fu, fv] = flips;
  // a countersink opens to the near or the far face: turned over, the other one (a web's faces trade with u, a plate's and a flange's with v)
  const over = face === 'web' ? fu : fv, cone = h.cone && over ? { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' } : h.cone;
  if (rev) x = L - x;
  if (face === 'web') { if (fv) y = -y; }
  else if (face === 'plate') { if (fu) y = -y; }
  else { if (fu) y = -y; if (fv) face = face === 'top' ? 'bottom' : 'top'; }
  const mirrored = rev !== (face === 'web' ? fv : fu);   // turned in its own face a slot keeps its slope; seen from behind the slope is the other way
  return { face, x, y, d: h.d, slot: h.slot && mirrored ? { run: h.slot.run, a: (180 - h.slot.a) % 180 } : h.slot, wall: h.wall && fu ? -h.wall : h.wall, cone };
}
function turnCut(c, v) {
  const flips = { rv: [true, false], ru: [true, true], rx: [false, true] }[v];
  if (!flips) return c;
  return { ...c, end: flips[0] ? (c.end === 'start' ? 'end' : 'start') : c.end, side: flips[1] ? (c.side === 'top' ? 'bottom' : 'top') : c.side };
}
/** A bent plate's bends (bend.js) seen after turning it over by variant v: end for end moves them, face for face turns them the other way. */
function turnBends(p, v, tol) {
  const [rev, , fv] = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [false, false, false];
  return p.bends.bends.map((q) => [r(rev ? p.length - q.at : q.at, tol), r(fv ? -q.angle : q.angle, 0.1), r(q.r, tol)]).sort(cmpArr);
}
function turnPoint(p, v, L) {
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v];
  if (!flips) return p;
  return { x: flips[0] ? L - p.x : p.x, u: flips[1] ? -p.u : p.u, v: flips[2] ? -p.v : p.v };
}

/** Where a welded-on part sits: the middle of its line, or a shaped plate's centroid. */
function centerOf(p) {
  if (p.outline) { const c = centroid(p.outline); return toWorld(p.frame, c[0], c[1], 0, p.voff); }
  return [(p.start[0] + p.end[0]) / 2, (p.start[1] + p.end[1]) / 2, (p.start[2] + p.end[2]) / 2];
}
const r = (v, tol) => { const n = Math.round(v / tol) * tol; return Number((n === 0 ? 0 : n).toFixed(3)); };

/**
 * Plane-cut ends (mitres, 0.7.1 71.20) seen after turning by variant v: for each end, how far its face sits in from that end
 * at the four corners of the section box, in a fixed corner order. Square ends add nothing (older marks unchanged).
 */
function endTrims(p, v, tol) {
  if (!p.endCuts) return null;
  const flips = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [false, false, false];
  const [rev, fu, fv] = flips, L = p.length, w = p.profile.width / 2, h = p.profile.depth / 2;
  return ['start', 'end'].map((end) => {
    const src = rev ? (end === 'start' ? 'end' : 'start') : end;
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, vv]) => {
      const x = endX(p, src, fu ? -u : u, fv ? -vv : vv);
      return r(src === 'start' ? x : L - x, tol);
    });
  });
}
/** A plate's prepared edges (a beveled plate is not the piece a square one is): each with its numbers and the face cut away. */
function prepsOf(p) {
  if (!p.preps?.length || p.profile.kind !== 'PL') return [];
  const edges = edgesOf(p);
  return p.preps.filter((g) => g.edge < edges.length).map((g) => { const { a, b } = edges[g.edge]; return { edge: g.edge, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], text: [g.type, g.angle, g.land, g.gap].join('/'), side: isDouble(g.type) ? 0 : g.side === 'far' ? -1 : 1 }; });
}
/** The prepared edges of a rectangular plate seen after turning by variant v: its ends trade, its long edges trade, its faces trade. */
function turnPreps(p, v) {
  const [rev, fu, fv] = { rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] }[v] || [];
  return prepsOf(p).map((g) => [(g.edge % 2 ? rev : fu) ? (g.edge + 2) % 4 : g.edge, g.text, (fv ? -g.side : g.side) + 0]).sort(cmpArr);
}
/** A shaped plate's form: the same whichever way it was drawn. Kept per part object. */
const SHAPE = new WeakMap();
function shapeOf(p, tol) {
  let c = SHAPE.get(p);
  if (!c || c.tol !== tol) { c = { tol, ...canonicalPlate(p.outline, p.holes, tol, prepsOf(p)) }; SHAPE.set(p, c); }
  return c;
}
/** The part's own signature in variant v. */
function partSig(p, v, tol) {
  if (p.outline) return JSON.stringify(['plate', 'outline', r(p.profile.t, 0.1), p.material.toUpperCase(), shapeOf(p, tol).sig]);
  const L = p.length;
  const holes = p.holes.map((h) => turnHole(h, v, L)).map((h) => [h.face, r(h.x, tol), r(h.y, tol), r(h.d, 0.1), ...slotForm(h, (v) => r(v, tol)), ...coneForm(h)]).sort(cmpArr);
  const cuts = p.cuts.map((c) => turnCut(c, v)).map((c) => [c.kind, c.end, c.side, r(c.length, tol), r(c.depth, tol), ...(c.r > 0 ? [r(c.r, tol)] : []), ...(c.depthIn > 0 ? ['i', r(c.depthIn, tol)] : [])]).sort(cmpArr);
  const ends = endTrims(p, v, tol), preps = turnPreps(p, v), bev = endBevelForm(p, v);
  return JSON.stringify([p.type === 'plate' ? 'plate' : p.type, p.profileName.toUpperCase(), p.material.toUpperCase(), r(L, tol), holes, cuts, ...(ends ? [ends] : []), ...(preps.length ? [{ preps }] : []), ...(bev ? [{ bev }] : []), ...(mt(p) !== p.type ? [mt(p)] : []), ...(p.curve ? [{ roll: [p.curve.axis, r(p.curve.R, tol), r(p.curve.dev, tol)] }] : []), ...(p.bends ? [{ bends: turnBends(p, v, tol) }] : [])]);
}
/** An end whose flanges are beveled for a groove weld (an end plate's, a base plate's): turned end for end the two ends swap; nothing when square. */
function endBevelForm(p, v) {
  if (!p.endBevels) return null;
  const rev = v === 'rv' || v === 'ru', f = (g) => (g ? [g.kind, r(g.angle || 0, 0.1), r(g.depth || 0, 0.1), g.double ? 2 : 1] : 0);
  const e = [f(p.endBevels.start), f(p.endBevels.end)];
  return rev ? e.reverse() : e;
}
/** A countersunk hole is not a plain one (FX.1154): its cone's large diameter, angle and the face it opens to; nothing for a plain hole (older marks unchanged). */
const coneForm = (h) => (h.cone ? ['cone', r(h.cone.D, 0.1), r(h.cone.angle, 0.1), h.cone.side === 'far' ? 'far' : 'near'] : []);
function cmpArr(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }

const PART_SIG = new WeakMap();   // a part object kept by build()'s cache keeps its form
const SIG_CACHE = new Map(), SIG_CACHE_MAX = 200000;   // part fingerprint -> its own canonical form
/**
 * Marks for a built model. Returns {
 *   partMark: Map(part id → mark), asmMark: Map(main part id → mark), asmOf: Map(part id → main part id),
 *   parts: [{ mark, type, profile, material, length, count, unitWeight, ids }],
 *   assemblies: [{ mark, main, count, weight, ids, members: [part marks] }]
 *   forms: Map('part:<mark>' | 'asm:<mark>' → what the pieces with that mark have in common)
 * }
 */
export { cleanScheme };
export function markParts(built, { tol = 1, perPhase = false, kept = [], scheme = null } = {}) {
  const SCH = cleanScheme(scheme), PP = { ...PART_PREFIX, ...SCH?.part }, AP = { ...ASM_PREFIX, ...SCH?.asm }, pad = SCH?.pad || 0, num = (n) => String(n).padStart(pad, '0');
  const { parts } = built;
  const phased = perPhase && new Set(parts.map((p) => p.phase || 1)).size > 1;
  const ph = (p) => (phased ? p.phase || 1 : 0);
  const pre0 = (p) => (phased ? (p.phase || 1) + '-' : '');
  const sigOf = new Map(), ownSig = new Map();          // ownSig: the part's own canonical form, without the phase
  for (const p of parts) {
    // 0.11 PERF.36: a part's own form depends on these fields only; found again by their text after an edit elsewhere
    const had = PART_SIG.get(p);
    if (had && had.tol === tol) { ownSig.set(p.id, had.best); sigOf.set(p.id, phased ? (p.phase || 1) + '|' + had.best : had.best); continue; }
    const fp = JSON.stringify([p.type, p.profileName, p.profile.kind, p.profile.width, p.profile.depth, p.material, p.length, p.holes.map((h) => [h.face, h.x, h.y, h.d, ...slotForm(h), ...(h.cone ? [h.cone] : [])]), p.cuts, p.endCuts || 0, p.endBevels || 0, tol, mt(p), ...(p.outline ? [p.outline] : []), ...(p.preps?.length ? [{ preps: p.preps }] : []), ...(p.curve ? [{ roll: [p.curve.axis, Math.round(p.curve.R), Math.round(p.curve.dev)] }] : []), ...(p.bends ? [{ bends: p.bends.list }] : [])]);
    let best = SIG_CACHE.get(fp);
    if (best === undefined) {
      best = null;
      for (const v of variantsFor(p.profile)) { const s = partSig(p, v, tol); if (best === null || s < best) best = s; }
      if (SIG_CACHE.size > SIG_CACHE_MAX) SIG_CACHE.clear();
      SIG_CACHE.set(fp, best);
    }
    PART_SIG.set(p, { tol, best });
    ownSig.set(p.id, best);
    sigOf.set(p.id, phased ? (p.phase || 1) + '|' + best : best);
  }
  // number groups in a stable, readable order
  const groups = new Map();
  for (const p of parts) {
    const s = sigOf.get(p.id);
    if (!groups.has(s)) groups.set(s, { sig: s, type: p.type, mtype: mt(p), profile: p.profileName, material: p.material, length: p.curve ? p.curve.dev : p.length, ids: [], weight: p.weight, first: p, phase: p.phase || 1 });
    groups.get(s).ids.push(p.id);
  }
  const ordered = [...groups.values()].sort((a, b) => ph(a.first) - ph(b.first) || TYPE_ORDER[a.mtype] - TYPE_ORDER[b.mtype] || a.profile.localeCompare(b.profile, 'en', { numeric: true }) || b.length - a.length || (a.sig < b.sig ? -1 : 1));
  const counters = {}, forms = new Map();
  const next = (count, pre, taken) => { do count[pre] = (count[pre] || 0) + 1; while (taken.has(pre + num(count[pre]))); return pre + num(count[pre]); };
  const claim = (list, kind, form, letters) => {
    if (!kept.length) return { marks: new Map(), taken: new Set() };
    const as = new Map(list.map((g) => [{ print: printOf(form(g)), ids: g.ids, phase: (g.first || g.main).phase || 1, letters: letters(g) }, g])), c = claimKept([...as.keys()], kept, kind, { phased });
    return { marks: new Map([...c.marks].map(([q, m]) => [as.get(q), m])), taken: c.taken };
  };
  const partKept = claim(ordered, 'part', (g) => ownSig.get(g.ids[0]), (g) => PP[g.mtype]);
  const partMark = new Map();
  const partRows = [];
  for (const g of ordered) {
    const pre = pre0(g.first) + PP[g.mtype];
    g.mark = partKept.marks.get(g) || next(counters, pre, partKept.taken);
    forms.set('part:' + g.mark, ownSig.get(g.ids[0]));
    for (const id of g.ids) partMark.set(id, g.mark);
    partRows.push({ mark: g.mark, type: g.type, profile: g.profile, material: g.material, length: g.length, count: g.ids.length, unitWeight: g.weight, ids: g.ids, phase: g.phase });
  }

  // assemblies: every part that is not attached to another is a main part
  const asmOf = new Map();
  const attached = new Map();
  for (const p of parts) {
    const main = p.attachTo && built.byId.has(p.attachTo) ? p.attachTo : p.id;
    asmOf.set(p.id, main);
    if (main !== p.id) { if (!attached.has(main)) attached.set(main, []); attached.get(main).push(p); }
  }
  const asmSig = new Map();
  for (const p of parts) {
    if (asmOf.get(p.id) !== p.id) continue;
    const subs = attached.get(p.id) || [];
    let best = null;
    // a shaped main part: its own canonical ways of lying (turned over = the side coordinate changes sign), else the box's turns
    const turns = p.outline
      ? shapeOf(p, tol).maps.map((m) => (c) => { const [x, u] = m.at(c.x, c.u); return { x, u, v: m.flip ? -c.v : c.v }; })
      : variantsFor(p.profile).filter((v) => partSig(p, v, tol) === ownSig.get(p.id)).map((v) => (c) => turnPoint(c, v, p.length));   // only turns that give the part's own canonical form
    for (const turn of turns) {
      const at = subs.map((s) => {
        const tp = turn(toLocal(p.frame, centerOf(s), p.voff));
        return [partMark.get(s.id), r(tp.x, tol), r(tp.u, tol), r(tp.v, tol)];
      }).sort(cmpArr);
      const s = JSON.stringify([partMark.get(p.id), at]);
      if (best === null || s < best) best = s;
    }
    asmSig.set(p.id, best);
  }
  const agroups = new Map();
  for (const [id, s] of asmSig) {
    if (!agroups.has(s)) agroups.set(s, { sig: s, ids: [], main: built.byId.get(id) });
    agroups.get(s).ids.push(id);
  }
  const fam = (p) => (p.asmAs && attached.has(p.id) && Object.hasOwn(ASM_PREFIX, p.asmAs) ? p.asmAs : mt(p));
  const aordered = [...agroups.values()].sort((a, b) => ph(a.main) - ph(b.main) || TYPE_ORDER[fam(a.main)] - TYPE_ORDER[fam(b.main)] || partMark.get(a.main.id).localeCompare(partMark.get(b.main.id), 'en', { numeric: true }) || (a.sig < b.sig ? -1 : 1));
  const acount = {}, asmKept = claim(aordered, 'asm', (g) => g.sig, (g) => AP[fam(g.main)]);
  const asmMark = new Map();
  const asmRows = [];
  for (const g of aordered) {
    const pre = pre0(g.main) + AP[fam(g.main)];
    g.mark = asmKept.marks.get(g) || next(acount, pre, asmKept.taken);
    forms.set('asm:' + g.mark, g.sig);
    for (const id of g.ids) asmMark.set(id, g.mark);
    const subs = attached.get(g.main.id) || [];
    asmRows.push({ mark: g.mark, main: partMark.get(g.main.id), count: g.ids.length, weight: g.main.weight + subs.reduce((s, x) => s + x.weight, 0), ids: g.ids, members: [partMark.get(g.main.id), ...subs.map((s) => partMark.get(s.id))], phase: g.main.phase || 1 });
  }
  if (kept.length) {   // kept marks break the order of the numbers: list by mark within each phase and family
    const byMark = (kind) => (a, b) => (phased ? a.phase - b.phase : 0) || kind(a) - kind(b) || a.mark.localeCompare(b.mark, 'en', { numeric: true });
    partRows.sort(byMark((q) => TYPE_ORDER[mt(built.byId.get(q.ids[0]))])); asmRows.sort(byMark((q) => TYPE_ORDER[fam(built.byId.get(q.ids[0]))]));
  }
  return { partMark, asmMark, asmOf, parts: partRows, assemblies: asmRows, phased, forms };
}

/** Bolts grouped by kind, diameter, length and grade. */
export function boltList(bolts) {
  const m = new Map();
  for (const b of bolts) {
    const k = [b.kind, b.d, b.length, b.grade].join('|');
    if (!m.has(k)) m.set(k, { kind: b.kind, d: b.d, length: b.length, grade: b.grade, count: 0 });
    m.get(k).count++;
  }
  return [...m.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.d - b.d || a.length - b.length);
}

/** The bill of materials as table rows (header first), parts then assemblies then bolts. */
export function bomTables(marks, bolts, dims = null) {
  if (dims) return withUnits(dims, () => bomTables(marks, bolts));   // the lists in the drawings' units (dim-style.js)
  const kg = (v) => weightText(v);
  const col = (k) => headText(t('marks.col.' + k));
  const parts = [['part-mark', 'type', 'profile', 'material', 'length', 'count', 'unit-weight', 'total-weight'].map(col),
    ...marks.parts.map((p) => [p.mark, p.type, plateText(p.profile), p.material, lenText(p.length), String(p.count), kg(p.unitWeight), kg(p.unitWeight * p.count)])];
  const tw = marks.parts.reduce((s, p) => s + p.unitWeight * p.count, 0);
  parts.push([t('marks.total'), '', '', '', '', String(marks.parts.reduce((s, p) => s + p.count, 0)), '', kg(tw)]);
  const asm = [['assembly-mark', 'main-part', 'parts', 'count', 'unit-weight', 'total-weight'].map(col),
    ...marks.assemblies.map((a) => [a.mark, a.main, a.members.join(' + '), String(a.count), kg(a.weight), kg(a.weight * a.count)])];
  const bl = [['fastener', 'diameter', 'length', 'grade', 'count'].map(col),
    ...boltList(bolts).map((b) => [b.kind === 'ANCHORBOLT' ? t('marks.anchor-rod') : t('marks.bolt'), sizeText(b.d), sizeText(b.length), b.grade, String(b.count)])];
  return { parts, assemblies: asm, bolts: bl, totalWeight: tw };
}

/** Footing marks: footings with the same size, concrete, mat and starters share "F<n>" ("2-F1" per phase). Map(id → mark). */
export function markFootings(footings, { perPhase = false, kept = [] } = {}) {
  const phased = perPhase && new Set(footings.map((f) => f.phase || 1)).size > 1;
  const out = new Map(), seen = new Map(), count = new Map();
  const list = phased ? [...footings].sort((a, b) => (a.phase || 1) - (b.phase || 1)) : footings;
  for (const f of list) {
    const pre = phased ? (f.phase || 1) + '-' : '', k = pre + footingForm(f);
    if (!seen.has(k)) seen.set(k, { pre, print: kept.length ? printOf(footingForm(f)) : '', ids: [], phase: f.phase || 1, letters: 'F' });
    seen.get(k).ids.push(f.id);
  }
  const { marks, taken } = claimKept([...seen.values()], kept, 'foot', { phased });
  for (const g of seen.values()) {
    let m = marks.get(g);
    while (!m || (!marks.has(g) && taken.has(m))) { count.set(g.pre, (count.get(g.pre) || 0) + 1); m = g.pre + 'F' + count.get(g.pre); }
    for (const id of g.ids) out.set(id, m);
  }
  return new Map(list.map((f) => [f.id, out.get(f.id)]));
}
