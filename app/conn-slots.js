/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-slots.js — oversize and slotted holes in the plates of any connection, how its bolts are tightened, and the washers that go over such holes. No DOM. mm.
 *
 * One layer over what every generator gives (build.js generate): none of them knows of it. A connection has, for each group of its bolts (GROUPS):
 *   <g>Kind  0 standard, 1 oversize, 2 short slot, 3 long slot: AISC 360-22 Tables J3.3 and J3.3M (aisc/bolts.js holeSizes)
 *   <g>In    0 in the connection's plate, 1 in the piece it is bolted to; the other one keeps its standard hole
 *   <g>Dir   the slot runs 0 along, 1 across, 2 at <g>Ang degrees from along (slotAxes says what along is for each kind)
 * and shTight: 0 not said, 1 snug tight, 2 pretensioned, 3 slip critical (J3.2). A base plate has shbL instead: the overall length of its slots for the anchor rods (J9).
 *
 *   withSlots(c, made, ctx) → made with those holes; each has sh: 'over' | 'short' | 'long' and d0, the hole it had
 *   washersOver({ plates, bolts, worldHoles, holeConn, problems, conns, sectionOf })     on all the bolts of the model, once bolts shared by two joints are one:
 *       RCSC 2020, 6.1.2, 6.2.6 and Table 6.1: what covers such a hole in an outer ply. A plate washer is a part (<conn>.sw1 …); the bolt gets longer:
 *       bolt.pack { head, nut }: what lies under its head and its nut beside the usual washer; rounds, thick: how many more hardened washers it has, plain and 5/16 in.
 *   washersFit(state, { parts }) → [{ ref, text }]   plate washers that run into something
 *   slotAxes(c, member) → { <g>: { along, over } }    member(id) → { m, frame }: the directions its angles are measured from, which depend on where the steel is and
 *       not on which end of a member was drawn first
 *   turnedAngles(c, now, before, after, go)  → the angles to change after a mirror or a turn, or null
 *   tightOf(c) → 0 … 3; slipCritical(c)
 *   slotSettings(c) → text     what it has of them, to tell two joints apart
 *   usesSlots(c), cleanSlots(type, params); newerFile(c)     a model with any of these settings (and those of NEWER) is written as file version 16 (sixteen.js)
 */
import { add, sub, mul, dot, cross, norm, len } from './geom.js';
import { extendKind, allParams, mainOf, setting } from './conn-kinds.js';
import { defineParams, num, ceil5 } from './connections.js';
import { flatRow } from './conn-brace-ends.js';
import { holeSizes, holeKind, pretension } from './aisc/bolts.js';
import { boltStress } from './aisc/materials.js';
import { solids, obbOverlap, overlapOf } from './clash.js';
import { underEn } from './bolt-code.js';
import { relength } from './bolt-rule.js';
import { boltRow, hardware } from './bolt-size.js';
import { t } from './i18n.js';

const KINDS = [null, 'over', 'short', 'long'], Z = [0, 0, 1], IN = 25.4;
/** The groups of bolts of each kind. */
const GROUPS = { endplate: ['sh'], splice: ['shf', 'shw', 'sh'], moment: ['shf', 'shw'], beamplate: ['shf'], gusset: ['sh'], bracing: ['sh'], baseplate: ['shb'] };
const TIGHT = ['endplate', 'splice', 'moment', 'beamplate', 'gusset', 'bracing', 'sheartab', 'clipangle', 'tee'];
const settings = (g) => (g === 'shb' ? { shbL: 0, shbDir: 0, shbAng: 0 } : { [g + 'Kind']: 0, [g + 'In']: 0, [g + 'Dir']: 0, [g + 'Ang']: 0 });
const CHOICES = { shTight: [0, 1, 2, 3], shbDir: [0, 1, 2], ...Object.fromEntries(['sh', 'shf', 'shw'].flatMap((g) => [[g + 'Kind', [0, 1, 2, 3]], [g + 'In', [0, 1]], [g + 'Dir', [0, 1, 2]]])) };
const OWN = Object.fromEntries([...new Set([...Object.keys(GROUPS), ...TIGHT])].map((type) => [type, { ...Object.assign({}, ...(GROUPS[type] || []).map(settings)), ...(TIGHT.includes(type) ? { shTight: 0 } : {}) }]));

/** What else asks for the same file version, in the files of its own kind: bolts through a tube (conn-webplate.js), a splice's welded web and its two sizes (conn-splice.js). 0 is what an older one has. */
const NEWER = { endplate: { epThru: [0, 1] }, splice: { spWeb: [0, 1], spStep: [0, 1] } };
export const newerFile = (c) => usesSlots(c) || Object.keys(NEWER[c?.type] || {}).some((k) => c.params?.[k]);
export const usesSlots = (c) => Object.keys(OWN[c?.type] || {}).some((k) => c.params?.[k] !== undefined);
/** The settings a connection has of these, as one text. */
export const slotSettings = (c) => JSON.stringify(Object.keys(OWN[c?.type] || {}).filter((k) => c.params?.[k] !== undefined).map((k) => [k, c.params[k]]));
/** The most a setting of these may be: an angle in degrees, or the length of a slot; null for the choices and for what is not one of them. */
export const slotMost = (type, k) => (OWN[type]?.[k] === undefined || CHOICES[k] ? null : /Ang$/.test(k) ? 180 : 500);
/** Settings that make no sense go (an untrusted file, or an edit): in place. */
export function cleanSlots(type, params) {
  if (params.boltStd !== undefined && params.boltStd !== 1) delete params.boltStd;   // bolt-rule.js
  for (const k of Object.keys(OWN[type] || {})) {
    if (params[k] === undefined) continue;
    if (CHOICES[k] ? !CHOICES[k].includes(params[k]) : /Ang$/.test(k) ? !(params[k] >= 0 && params[k] <= 180) : !(params[k] >= 0 && params[k] <= 500)) delete params[k];
    else if (params[k] === OWN[type][k] || (/Ang$/.test(k) && params[k] === 180)) delete params[k];
  }
  for (const [k, l] of Object.entries(NEWER[type] || {})) if (params[k] !== undefined && (!l.includes(params[k]) || params[k] === 0)) delete params[k];
  return params;
}
export const tightOf = (c) => setting(c, 'shTight') || 0;
/** Do its bolts hold by friction: said so, or left to the strength check, which has been told the class of the surfaces? */
export const slipCritical = (c) => tightOf(c) === 3 || (tightOf(c) === 0 && !!c.design?.slip);

// ---- directions ----
/** Square to along on the face whose normal is n: up where it can be, else to the left of along seen from above; beside a plumb line toward +x (or +y). */
function overOf(along, n) {
  let p = cross(n, along); const l = len(p); if (l < 1e-6) return null; p = mul(p, 1 / l);
  if (Math.abs(p[2]) > 1e-3) return p[2] < 0 ? mul(p, -1) : p;
  if (Math.abs(along[2]) > 0.7) return (Math.abs(p[0]) > 1e-3 ? p[0] : p[1]) < 0 ? mul(p, -1) : p;
  return dot(p, cross(Z, along)) < 0 ? mul(p, -1) : p;
}
const upward = (v) => (Math.abs(v[2]) > 1e-3 ? v[2] : Math.abs(v[0]) > 1e-3 ? v[0] : v[1]) < 0 ? mul(v, -1) : v;
const away = (D, end) => norm(sub(D.m[end === 'start' ? 'end' : 'start'], D.m[end]));
export function slotAxes(c, member) {
  const D = (id) => member(id), out = {}, put = (g, along, n) => { const over = along && n && overOf(along, n); if (over) out[g] = { along, over }; };
  if (c.type === 'endplate') { const B = D(c.beam); if (B) { const a = away(B, c.end); put('sh', Z, norm([a[0], a[1], 0])); } }
  else if (c.type === 'splice') { const A = D(c.a); if (A) { const a = mul(away(A, c.aEnd), -1); put('shf', a, A.frame.v); put('shw', a, A.frame.u); put('sh', upward(A.frame.v), a); } }
  else if (c.type === 'moment') { const B = D(c.beam); if (B) { const a = away(B, c.end); put('shf', a, B.frame.v); put('shw', a, B.frame.u); } }
  else if (c.type === 'beamplate') { const A = D(c.a); if (A) put('shf', mul(away(A, c.aEnd), -1), A.frame.v); }
  else if (c.type === 'gusset') { const B = D(c.brace); if (B) put('sh', away(B, c.end), null); }
  else if (c.type === 'baseplate') { const C = D(c.column); if (C) { const v = C.frame.v; put('shb', norm([v[0], v[1], 0]), Z); } }
  return out;
}
const flat = (n, v) => norm(sub(v, mul(n, dot(v, n))));
/** The way a slot of the group runs, in the model: `along` and the face's normal n are the bolt's own where the kind has no one plane (a brace's gusset). */
function runs(p, g, ax, n) {
  const over = ax.over || overOf(ax.along, n), along = flat(n, ax.along), how = p[g + 'Dir'] || 0, a = (p[g + 'Ang'] || 0) * Math.PI / 180;
  return how === 1 ? flat(n, over) : how === 2 ? norm(add(mul(along, Math.cos(a)), mul(flat(n, over), Math.sin(a)))) : along;
}

// ---- the holes ----
const TWIN = '.2';
/** Which group a bolt through these parts is of, which of them is `plate` and which the piece it holds, and along what its slots run; force: that is also the way the force goes. */
function groupOf(c, p, ids, bolt, ctx, axes) {
  const own = (id) => id.startsWith(c.id + '.'), has = (re) => ids.some((id) => own(id) && re.test(id.slice(c.id.length + 1)));
  switch (c.type) {
    case 'endplate': return { g: 'sh', plate: own, piece: (id) => id === c.column, ax: axes.sh, force: true };   // the shear goes down the plate
    case 'moment': return has(/^(top|bottom)$/) ? { g: 'shf', plate: own, piece: (id) => id === c.beam, ax: axes.shf, force: true } : { g: 'shw', plate: own, piece: (id) => id === c.beam, ax: axes.shw };
    case 'beamplate': return { g: 'shf', plate: own, piece: (id) => id === c.a || id === c.b, ax: axes.shf, force: true };
    case 'splice': {
      if (has(/^ea$/)) return { g: 'sh', plate: (id) => id === c.id + '.ea', piece: (id) => id === c.id + '.eb', ax: axes.sh };
      const fill = (id) => own(id) && /^(?:f[tb]|w[12])[ab]$/.test(id.slice(c.id.length + 1)), web = has(/^w[12]$/);
      return { g: web ? 'shw' : 'shf', plate: (id) => own(id) && !fill(id), piece: (id) => id === c.a || id === c.b, ax: web ? axes.shw : axes.shf, force: !web };
    }
    case 'gusset': { const G = ids.includes(c.id + '.gusset') ? c.id + '.gusset' : c.support; return { g: 'sh', plate: (id) => id === G, piece: (id) => id !== G, ax: axes.sh || braceAxis(ctx.parts.get(c.brace), c.end), force: true }; }
    case 'bracing': {
      const G = c.id + '.gusset', i = bolt.shop || !ids.includes(G) ? -1 : c.braces.findIndex((b, k) => ids.some((id) => id === b.id || id === b.id + TWIN || id.startsWith(c.id + '.b' + (k + 1) + '.')));
      return i < 0 ? null : { g: 'sh', plate: (id) => id === G, piece: (id) => id !== G && !/\.fill\d+$/.test(id), ax: braceAxis(ctx.parts.get(c.braces[i].id), c.braces[i].end), force: true };
    }
    default: return null;
  }
}
const braceAxis = (B, end) => (B ? { along: away(B, end) } : null);
/** The holes a bolt goes through: [{ h, i, s }], in order from its head. */
const through = (b, holes) => holes.map((h, i) => { const d = sub(h.world, b.head), s = dot(d, b.axis); return { h, i, s, off: len(sub(d, mul(b.axis, s))) }; }).filter((q) => q.off < 0.6 && q.s > -1.5 && q.s < (b.kind === 'ANCHORBOLT' ? b.length : b.grip) + 1.5).sort((a, b) => a.s - b.s);

export function withSlots(c, made, ctx) {
  const own = OWN[c.type]; if (!own || !made.plates || !usesSlots(c)) return made;
  const p = allParams(c), problems = [...made.problems], told = new Set(), say = (key, v) => { const s = t(key, v); if (!told.has(s)) { told.add(s); problems.push(s); } };
  if (c.type === 'baseplate') return baseSlots(c, p, made, ctx, problems, say);
  const holes = [...made.holes], axes = slotAxes(c, (id) => ctx.parts.get(id)), tight = tightOf(c), critical = slipCritical(c), group = (b) => { const s = boltStress(b.grade, { d: b.d }); return s.ok ? s.group : null; };
  const bolts = [];
  if (tight && tight < 3 && c.design?.slip) say('slot.warn.slip-snug');
  for (const b0 of made.bolts) {
    const b = tight && b0.kind === 'BOLT' ? { ...b0, tight } : b0;
    if (tight >= 2 && b.kind === 'BOLT' && !pretension(group(b), b.d)) say('slot.warn.no-pretension', { grade: b.grade, d: num(b.d) });
    const at = b.kind === 'BOLT' ? through(b, made.holes) : [], G = at.length ? groupOf(c, p, at.map((q) => q.h.target), b, ctx, axes) : null, kind = G ? KINDS[p[G.g + 'Kind'] || 0] : null;
    bolts.push(b.kind === 'BOLT' && (b.length === p.boltL || b.length === p.fpL) ? { ...b, typed: true } : b);   // a length somebody gave is not changed
    if (!kind) continue;
    if (b.thru && p[G.g + 'In'] === 1) { say('slot.warn.tube-wall'); continue; }
    const S = holeSizes(b.d), inPiece = p[G.g + 'In'] === 1;
    if (!S) { say('slot.warn.no-size', { d: num(b.d) }); continue; }
    if (kind === 'over' && !critical) say('slot.warn.over');
    const dir = kind === 'over' ? null : runs(p, G.g, G.ax, b.axis), turn = dir && G.force ? Math.acos(Math.min(1, Math.abs(dot(dir, flat(b.axis, G.ax.along))))) * 180 / Math.PI : 90;
    if (turn < 80 && !critical) say('slot.warn.along');
    for (const { h, i } of at) {
      if (h.slot || !(inPiece ? G.piece : G.plate)(h.target)) continue;
      const row = { ...holes[i], d0: h.d, sh: kind, d: kind === 'over' ? Math.max(S[1], h.d) : S[0] }; if (dir) row.slot = { run: Math.round(((kind === 'short' ? S[2] : S[3]) - S[0]) * 1000) / 1000, dir };
      holes[i] = row;
    }
  }
  // the kinds that have slots of their own (shear tabs, clip angles): once it is said how the bolts are tightened, their slots get washers too
  if (tight) holes.forEach((h, i) => { if (h.slot && !h.sh) { const b = made.bolts.find((q) => through(q, [h]).length), k = b && holeKind(b.d, h); if (k === 'short' || k === 'long') holes[i] = { ...h, sh: k, d0: h.d }; else if (b) say('slot.warn.other-size', { l: num(h.d + h.slot.run) }); } });
  if (underEn() && holes.some((h, i) => h !== made.holes[i])) say('slot.warn.en');
  return { ...made, holes, bolts, problems };
}

/** A base plate's holes drawn out into slots: a plate washer has to cover each (AISC 360-22 J9). */
function baseSlots(c, p, made, ctx, problems, say) {
  if (!(p.shbL > 0)) return made;
  const ax = slotAxes(c, (id) => ctx.parts.get(id)).shb, rods = made.bolts.filter((b) => b.kind === 'ANCHORBOLT'); if (!ax || !rods.length) return made;
  if (p.shbL <= p.hole) { say('conn.warn.slot-short', { l: num(p.shbL), d: num(p.hole) }); return { ...made, problems }; }
  const dir = runs(p, 'shb', ax, Z), run = p.shbL - p.hole, key = c.id + '.plate', holes = made.holes.map((h) => (h.target === key && rods.some((b) => through(b, [h]).length) ? { ...h, d0: h.d, slot: { run, dir } } : h));
  const w = made.plates.find((q) => /\.w1$/.test(q.key)), side = w ? len(sub(w.end, w.start)) : 0, turn = Math.abs(dot(dir, ax.along)), reach = p.shbL * Math.max(turn, Math.sqrt(1 - Math.min(1, turn * turn)));   // the washers lie square with the plate
  if (!w) say('slot.warn.base-washer'); else if (side < reach + p.rodD / 2 - 0.05) say('slot.warn.base-small', { w: num(side), need: num(Math.ceil(reach + p.rodD / 2)) });
  return { ...made, holes, problems };
}

// ---- washers ----
const ROUND = 5 / 32 * IN, roundOf = (b) => (b.std && hardware(b)?.washer) || ROUND;
/** What covers the hole h (sh) under one end of bolt b: { plate: its thickness or 0, thick, round: hardened washers beside it }. */
function cover(h, b, firm) {
  const s = boltStress(b.grade, { d: b.d }), strong = s.ok && (s.group === '144' || s.group === '150'), big = strong && b.d > IN + 0.05;
  if (h.sh === 'long') return { plate: firm && big ? 10 : 8, round: firm && strong, thick: false };
  return { plate: 0, round: !(firm && big), thick: firm && big };
}
export function washersOver({ plates, bolts, worldHoles, holeConn, problems, conns, sectionOf }) {
  const by = new Map(); worldHoles.forEach((h, i) => { if (h.sh) by.set(holeConn[i], []); });
  if (!by.size) return;
  const list = new Map(); worldHoles.forEach((h, i) => { const l = list.get(holeConn[i]); if (l) l.push(h); else list.set(holeConn[i], [h]); });
  const n = new Map(), R = { sections: [], nokeep: true }, told = new Set(), say = (ref, key, v) => { const text = t(key, v), k = ref + text; if (!told.has(k)) { told.add(k); problems.push({ ref, text }); } };
  bolts.forEach((b, i) => {
    if (b.kind !== 'BOLT' || !b.conn || !(by.has(b.conn) || by.has(b.also))) return;
    const at = through(b, [...(list.get(b.conn) || []), ...(b.also ? list.get(b.also) || [] : [])]); if (!at.length) return;
    const first = at[0], last = at[at.length - 1], pack = { head: 0, nut: 0 }; let rounds = 0, thick = 0, more = 0;
    for (const [side, q] of [['head', first], ['nut', last]]) {
      if (!q.h.sh) continue;
      const owner = b.also && (list.get(b.also) || []).includes(q.h) ? b.also : b.conn, c = conns.get(owner), K = cover(q.h, b, tightOf(c) >= 2 || slipCritical(c)), out = side === 'head' ? mul(b.axis, -1) : b.axis;
      if (K.plate) {
        const no = (n.get(owner) || 0) + 1; n.set(owner, no);
        const key = owner + '.sw' + no, W = ceil5(Math.max(2.25 * b.d, q.h.d + 10)), L = ceil5(q.h.d + q.h.slot.run + b.d), p = add(add(b.head, side === 'head' ? [0, 0, 0] : mul(b.axis, b.grip)), mul(out, K.plate / 2));
        const row = flatRow(key, t('conn.role.washer'), p, q.h.slot.dir, b.axis, L, W, K.plate, { material: c.params.plateGrade || 'A36', attachTo: mainOf(c), loose: true, washer: true });
        R.sections.push(sectionOf(row.profileName)); plates.push({ ...row, conn: owner, r: R, i: R.sections.length - 1 });
        worldHoles.push({ target: key, world: p, face: 'plate', d: Math.round((b.d + IN / 16) * 10) / 10 }); holeConn.push(owner);
        pack[side] += K.plate; more += K.plate;
      }
      if (side === 'head' && K.round) { rounds++; pack.head += roundOf(b); more += roundOf(b); }
      if (K.thick) { thick++; if (side === 'head') { pack.head += 8; more += 8; } else { rounds--; pack.nut += 8 - roundOf(b); more += 8 - roundOf(b); } }   // at the nut it takes the usual one's place
    }
    if (!more) return;
    const length = b.std ? relength({ ...b, pack }) : b.typed ? b.length : ceil5(b.length + more);
    if (b.typed && !boltRow(b.d, b.grade) && b.length < b.grip + more + 0.8 * b.d - 0.05) say(b.conn, 'slot.warn.bolt-length', { l: num(b.length), more: num(more) });
    bolts[i] = { ...b, length, pack, ...(rounds ? { rounds } : {}), ...(thick ? { thick } : {}) };
  });
}
/** A plate washer lies flat: not on another one, on a fillet weld's plate or against a web. */
export function washersFit(state, { parts }) {
  const ws = parts.filter((p) => p.washer); if (!ws.length) return [];
  const of = (p) => (p.curve ? [] : solids({ footings: [] }, { parts: [p] })), by = new Map(), out = [], conns = new Map(state.connections.map((c) => [c.id, c])), byId = new Map(parts.map((p) => [p.id, p]));
  for (const w of ws) (by.get(w.conn) || by.set(w.conn, []).get(w.conn)).push(w);
  for (const [id, mine] of by) {
    const c = conns.get(id); if (!c) continue;
    const near = [...parts.filter((p) => p.conn === id), ...[c.beam, c.column, c.a, c.b, c.brace, c.support, c.girder, ...(c.braces || []).map((b) => b.id)].filter(Boolean).map((k) => byId.get(k)).filter(Boolean)], solid = new Map(near.map((p) => [p, of(p)])), said = new Set();
    for (const w of mine) for (const o of near) {
      if (o === w || (o.washer && o.id < w.id)) continue;
      const key = o.washer ? 'washer' : o.id; if (said.has(key)) continue;
      if (solid.get(w).some((A) => solid.get(o).some((B) => obbOverlap(A.box, B.box, 0.5) && overlapOf(A, B, 0.5)))) { said.add(key); out.push({ ref: id, text: o.washer ? t('slot.warn.washers-meet') : t('slot.warn.washer-hits', { part: o.role || o.name || o.id }) }); }
    }
  }
  return out;
}

/** After a mirror or a turn: the slots typed by angle run where the image of the old ones does. c, now: the connection as it was and as it is; before, after: member(id) → { m, frame }; go(v): what the move does to a direction. */
export function turnedAngles(c, now, before, after, go) {
  const p = allParams(c), out = {};
  for (const g of GROUPS[c.type] || []) {
    if (p[g + 'Dir'] !== 2 || !(p[g + 'Ang'] > 0)) continue;
    if (c.type === 'gusset' || c.type === 'bracing') { const a = braceSide(c, now, before, after, go); if (a) out[g + 'Ang'] = 180 - p[g + 'Ang']; continue; }
    const A = slotAxes(c, before)[g], B = slotAxes(now, after)[g]; if (!A || !B) continue;
    const a = p[g + 'Ang'] * Math.PI / 180, v = go(add(mul(A.along, Math.cos(a)), mul(A.over, Math.sin(a)))), x = dot(v, B.along), y = dot(v, B.over), q = Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) * 100) / 100 % 180;
    if (Math.abs(q - p[g + 'Ang']) > 0.005 && Math.abs(Math.abs(q - p[g + 'Ang']) - 180) > 0.005) out[g + 'Ang'] = q;
  }
  return Object.keys(out).length ? out : null;
}
/** Does a gusset's slot angle turn the other way? Only where the way square to the brace is not up: on a level gusset, or beside a plumb brace. */
function braceSide(c, now, before, after, go) {
  const first = (q) => (q.type === 'gusset' ? { id: q.brace, end: q.end } : q.braces[0]), { id, end } = first(c), end2 = first(now).end, S = c.type === 'gusset' ? c.support : c.column || c.beam, A = before(id), B = after(id), P = before(S), Q = after(S); if (!A || !B || !P || !Q) return false;
  const a = away(A, end), b = away(B, end2), n = cross(a, P.frame.x), m = cross(b, Q.frame.x), o = overOf(a, norm(n)), q = overOf(b, norm(m)); return !!o && !!q && dot(go(o), q) < 0;
}

// ---- the settings ----
defineParams({
  shTight: { label: 'slot.param.tight', help: 'slot.help.tight', choices: CHOICES.shTight },
  ...Object.fromEntries(['sh', 'shf', 'shw'].flatMap((g) => [[g + 'Kind', { label: 'slot.param.kind-' + g, help: 'slot.help.kind', choices: CHOICES[g + 'Kind'] }], [g + 'In', { label: 'slot.param.in-' + g, help: 'slot.help.in', choices: CHOICES[g + 'In'] }],
    [g + 'Dir', { label: 'slot.param.dir-' + g, help: 'slot.help.dir', choices: CHOICES[g + 'Dir'] }], [g + 'Ang', { label: 'slot.param.ang-' + g, help: 'slot.help.dir' }]])),
  shbL: { label: 'slot.param.base', help: 'slot.help.base' }, shbDir: { label: 'slot.param.dir-shb', help: 'slot.help.dir-base', choices: CHOICES.shbDir }, shbAng: { label: 'slot.param.ang-shb', help: 'slot.help.dir-base' },
});
/** The groups a connection has bolts of, as it is made. */
function alive(type, p, x) {
  const kind = (id) => x.profile?.(id)?.kind;
  if (type === 'splice') { const way = p.spWay || 0, I = kind(x.c.a) === undefined || kind(x.c.a) === 'I'; return way === 2 ? ['sh'] : way === 0 ? ['shf', 'shw'] : I && !(p.spWeb > 0) ? ['shw'] : []; }
  if (type === 'moment') return [...(p.flangeJoin === 1 ? [] : ['shf']), ...(p.wWeb === 1 ? [] : ['shw'])];
  if (type === 'beamplate') return p.plJoin === 1 ? [] : ['shf'];
  if (type === 'gusset') return ['RHS', 'CHS'].includes(kind(x.c.brace)) && p.tube !== 1 ? [] : ['sh'];
  return GROUPS[type] || [];
}
for (const [type, params] of Object.entries(OWN)) extendKind(type, {
  params: Object.fromEntries(Object.entries(params).sort(([a], [b]) => (a === 'shTight' ? -1 : b === 'shTight' ? 1 : 0))),
  hides(p, k, x) {
    if (!Object.hasOwn(params, k)) return false;
    if (k === 'shTight') return !!GROUPS[type] && !alive(type, p, x).length;
    const g = k.replace(/(Kind|In|Dir|Ang|L)$/, '');
    if (!alive(type, p, x).includes(g)) return true;
    if (k === g + 'Kind' || k === 'shbL') return false;
    if (!(g === 'shb' ? p.shbL > 0 : p[g + 'Kind'] > 0)) return true;
    if (k === g + 'In') return false;
    if (p[g + 'Kind'] === 1) return true;
    return k === g + 'Ang' && p[g + 'Dir'] !== 2;
  },
});
