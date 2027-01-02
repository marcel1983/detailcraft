/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-run.js — the clash check by rules (clash-rules.js): ours against ours and against the reference models, with true distances. No DOM. Millimeters.
 *
 *   clashRun({ state, built, marks, phases, rules, models }) → a generator: yields { done, all, rule } now and then (the page shows it and may stop), returns
 *     { items, checked: [{ rule, a, b, near, found, why? }], notes: [{ key, fills }], ran: { rules: Set, seen(key) }, ms, cut }
 *     clouds: [{ r, flat }] the point clouds that are read and shown (pc-check.js)
 *     models: [{ r, flat }] the reference models that are read and shown; phases: Set of phase numbers, or null for all
 *   item = { id, rule, kind, a, b (pieces of clash-mesh.js), d (mm: + the distance, − how deep), at, pa, pb, sig, n? (bolts), free? (mm of room), open?, own?, through? (it goes through a sheet: d says nothing) }
 *   runNow(o) → the same, at one go
 *
 * Steel on steel, steel on footings and bolts on steel are told by the check that was there (clash.js, clash-fix.js), which knows what a connection means to meet. What is meant to be so
 * is not reported, and said in `notes`: anchor rods and bars in their concrete, a shear lug in its footing; and not said, for nobody would look for it: sheets and trims on what holds them, and on each other (cover/cover-clash.js).
 */
import { clashCheck, intended } from './clash.js';
import { boltClashes } from './clash-fix.js';
import { CONS_DEFAULTS } from './constructability.js';
import { ourPieces, refPieces, trianglesOf, rod } from './clash-mesh.js';
import { between, solid } from './clash-dist.js';
import { holeSpot } from './profiles.js';
import { hardware } from './bolt-size.js';
import { boxTree, inBox } from './rmod-tree.js';
import { clashId, signOf } from './clash-book.js';
import { isCloud, besideBars } from './clash-rules.js';
import { membersOf } from './conn-kinds.js';
import { meantToMeet, sheetMeets, edgePlates, ownEdge } from './cover/cover-clash.js';
import { sameWork } from './mas/confined-clash.js';   // confined walls
import { laidCloud } from './pc-geo.js';
import { runCloud, boxLimit } from './pc-check.js';

export const MAX_ITEMS = 20000;
const STEEL = new Set(['members', 'plates', 'stairs']), CAST = new Set(['footings', 'concrete']);
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => a.map((v) => v * k), unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));

/** An anchor or a bolt of a stair in a hole of this part: it is meant to be there. */
function inHole(b, p) {
  if (!p) return false; const x = unit(b.axis), f = p.frame, r = b.d / 2;
  return p.holes.some((h) => { const s = holeSpot(p.profile, h), c = add(add(add(f.o, mul(f.x, h.x)), mul(f.u, s.u)), mul(f.v, s.v + (p.voff || 0))), v = sub(c, b.head), a = dot(v, x), off = Math.hypot(...sub(v, mul(x, a))); return a > -5 && a < b.length + 5 && off <= h.d / 2 - r + (h.slot ? h.slot.run / 2 : 0) + 0.5; });
}
export function runNow(o) { const g = clashRun(o); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export function* clashRun({ state, built, marks = null, phases = null, rules, models = [], clouds = [] }) {
  const t0 = Date.now(), ours = ourPieces(state, built, { phases, marks }), sets = [ours, ...models.map(({ r, flat }) => refPieces(r, flat))], items = [], checked = [], notes = [], had = new Map(), opened = new Set(), torn = new Set(), byKey = new Map(ours.list.map((p) => [p.key, p])), byPart = new Map(ours.list.filter((p) => p.part).map((p) => [p.part, p]));
  const note = (key, fills = {}) => { if (!notes.some((n) => n.key === key && JSON.stringify(n.fills) === JSON.stringify(fills))) notes.push({ key, fills }); };
  const on = rules.filter((r) => !r.off), order = ['twice', 'touch', 'clear', 'wrench'], list = [...on].sort((p, q) => order.indexOf(p.kind) - order.indexOf(q.kind)), pick = new Map(), old = new Map(), beside = besideBars(state); let cut = false, meant = null, edges = null;
  /** The pieces of a group: { at: [[set, i]], tree }. */
  const group = (g) => { let q = pick.get(g); if (!q) { const at = []; for (const s of sets) for (let i = 0; i < s.n; i++) if (s.is(i, g)) at.push([s, i]); const B = new Float64Array(6 * at.length); at.forEach(([s, i], j) => B.set(s.boxes.subarray(6 * i, 6 * i + 6), 6 * j)); pick.set(g, q = { at, B, tree: boxTree(B, at.length) }); } return q; };
  const pairKey = (a, b) => (a.key < b.key ? a.key + '\u0001' + b.key : b.key + '\u0001' + a.key);
  function put(rule, a, b, x) { if (items.length >= MAX_ITEMS) { cut = true; return; } const id = clashId(rule.id, a.key, b.key); if (had.has(rule.id + '|' + id)) return; had.set(rule.id + '|' + id, 1); had.set(pairKey(a, b), rule.kind); items.push({ id, rule: rule.id, kind: rule.kind, a, b, d: x.d, at: x.at, pa: x.pa || x.at, pb: x.pb || x.at, sig: signOf(a, b, x), ...(x.open ? { open: true } : {}), ...(x.own ? { own: x.own } : {}), ...(x.through ? { through: true } : {}), ...(x.n ? { n: x.n } : {}), ...(x.free !== undefined ? { free: x.free } : {}) }); }
  /** Two of ours that are meant to be together. */
  function together(a, b, kind) {
    if (a.group === 'ref' || b.group === 'ref') return false; const G = [a.group, b.group]; if (sameWork(a, b, built.whole?.state.masonry || state.masonry) || meantToMeet(a, b, built) || ownEdge(edges ||= edgePlates(built), a, b)) return true;
    if (G.includes('anchors') && G.some((g) => CAST.has(g))) { note('anchors'); return true; } if (G.includes('rebar') && G.some((g) => CAST.has(g))) { note('bars'); return true; } if (a.group === 'rebar' && b.group === 'rebar' && a.host === b.host) { note('bars'); return true; }
    if (a.group === 'concrete' && b.group === 'concrete' && a.host === b.host) return true;   // a corbel on its column
    if (beside && a.role && b.role) { if ([a, b].some((p) => p.role === 'tie')) { note('bar-ties'); return true; } if ([a, b].every((p) => p.role === 'post' || p.role === 'foot')) { note('bar-laps'); return true; } }
    if ((a.lug && CAST.has(b.group)) || (b.lug && CAST.has(a.group))) { note('lug'); return true; } if (a.conn && a.conn === b.conn) return true;
    if (STEEL.has(a.group) && STEEL.has(b.group)) { meant ||= intended(state, built); return meant.has(a.part + '|' + b.part) || (a.stair && a.stair === b.stair); }
    if (G.some((g) => g === 'bolts' || g === 'anchors') && G.some((g) => STEEL.has(g))) { const [f, s] = STEEL.has(a.group) ? [b, a] : [a, b]; if (f.conn && s.part) { meant ||= intended(state, built); const c = state.connections.find((q) => q.id === f.conn); if (c && s.member && JSON.stringify(c).includes('"' + s.member + '"')) return true; } if (f.bolt?.stair && f.bolt.stair === s.stair && inHole(f.bolt, built.byId.get(s.part))) return true; return kind === 'clear' && !!f.bolt?.stair; }
    return false;
  }
  const inGroups = (rule, a, b) => { const is = (p, g) => (p.group === 'ref' ? false : g === p.group || (g === 'steel' && STEEL.has(p.group))); return (is(a, rule.a) && is(b, rule.b)) || (is(a, rule.b) && is(b, rule.a)); };
  const oursOnly = (g) => !g.startsWith('ref');
  /** What the check that was there says, for one tolerance. */
  const before = (tol) => { let q = old.get(tol); if (!q) old.set(tol, q = { steel: clashCheck(state, built, { tol, phases }).clashes, bolts: boltClashes(state, built, { tol, phases }) }); return q; };
  const boltPieces = new Map(ours.list.filter((p) => p.bolt).map((p) => [p.bolt, p]));

  const scans = clouds.map(({ r, flat }) => ({ r, C: laidCloud(r, flat), limit: boxLimit(r) }));
  for (let k = 0; k < list.length; k++) {
    if (isCloud(list[k].a) || isCloud(list[k].b)) {
      const rule = list[k], g = isCloud(rule.a) ? rule.a : rule.b, A = group(g === rule.a ? rule.b : rule.a), C = scans.filter((c) => g === 'cloud' || g === 'cloud:' + c.r.id), row = { rule: rule.id, a: A.at.length, b: C.length, near: 0, found: 0 }, start = items.length; checked.push(row); yield { done: k, all: list.length, rule: rule.id }; if (!A.at.length || !C.length) { row.why = 'empty'; continue; }
      yield* runCloud(rule, A, C, { put, note, row, skip: (a, b) => cut || (rule.kind === 'clear' && had.get(pairKey(a, b)) === 'touch'), tell: (f) => ({ done: k + f, all: list.length, rule: rule.id }) }); row.found = items.length - start; continue;
    }
    const rule = list[k], A = group(rule.a), B = group(rule.b), row = { rule: rule.id, a: A.at.length, b: B.at.length, near: 0, found: 0 }; checked.push(row); yield { done: k, all: list.length, rule: rule.id }; if (!A.at.length || !B.at.length) { row.why = 'empty'; continue; }
    const start = items.length, sides = [rule.a, rule.b], steely = (g) => g === 'steel' || STEEL.has(g), legacy = rule.kind === 'touch' && oursOnly(rule.a) && oursOnly(rule.b) && ((sides.every(steely)) || (sides.some(steely) && sides.includes('footings')) ? 'steel' : sides.some(steely) && sides.includes('bolts') ? 'bolts' : '');
    if (legacy) {
      { const inP = (p) => !phases || phases.has(p.phase || 1), arcs = new Set(built.parts.filter((p) => p.curve && !p.curve.kind && inP(p)).map((p) => p.id)), n = arcs.size && state.connections.filter((c) => membersOf(c).some((id) => arcs.has(id))).length; if (n) note('chord', { n }); }
      const L = before(rule.gap)[legacy]; row.near = L.length;
      for (const c of L) { const a = legacy === 'bolts' ? boltPieces.get(built.bolts[c.bolt]) : byPart.get(c.aPart), b = byPart.get(c.bPart); if (!a || !b || !inGroups(rule, a, b) || had.get(pairKey(a, b)) === 'twice' || ownEdge(edges ||= edgePlates(built), a, b)) continue; put(rule, a, b, { d: -c.depth, at: c.at, own: c.own }); }
      row.found = items.length - start; continue;
    }
    if (rule.kind === 'wrench') { yield* wrench(rule, A, B, row); row.found = items.length - start; continue; }
    const same = rule.a === rule.b, reach = rule.kind === 'clear' ? rule.gap : rule.kind === 'twice' ? 0 : 0.01, seen = new Set(); let slice = Date.now();
    for (let i = 0; i < A.at.length && !cut; i++) {
      const [s, si] = A.at[i], o = 6 * i, lo = [A.B[o] - reach, A.B[o + 1] - reach, A.B[o + 2] - reach], hi = [A.B[o + 3] + reach, A.B[o + 4] + reach, A.B[o + 5] + reach], near = []; inBox(B.tree, lo, hi, (j) => { near.push(j); });
      for (const j of near) {
        const [u, ui] = B.at[j]; if (s === u && (si === ui || (same && ui < si))) continue; if (same && s !== u && sets.indexOf(u) < sets.indexOf(s)) continue;
        if (rule.kind === 'twice') { const q = 6 * j; let off = 0; for (let m = 0; m < 6; m++) off = Math.max(off, Math.abs(A.B[o + m] - B.B[q + m])); if (off > rule.gap) continue; }
        const a = s.get(si), b = u.get(ui); if (!same) { const w = pairKey(a, b); if (seen.has(w)) continue; seen.add(w); } if (a.key === b.key) continue; row.near++;
        if (rule.kind === 'twice') { const p = a.size[3], q = b.size[3]; if (Math.abs(p - q) <= ((a.group === 'ref') !== (b.group === 'ref') ? 0.05 : 5e-3) * Math.max(p, q)   /* ours has no holes in it, a file may */ && (a.group === b.group || a.group === 'ref' || b.group === 'ref')) { const at = a.box.lo.map((v, m) => (v + a.box.hi[m]) / 2); put(rule, a, b, { d: 0, at }); } continue; }
        const been = had.get(pairKey(a, b)); if (been === 'twice' || (been === 'touch' && rule.kind === 'clear')) continue; if (together(a, b, rule.kind)) continue;
        for (const p of [a, b]) { if (p.open) opened.add(p.key); if (p.bad) torn.add(p.key); }
        const x = a.sheet || b.sheet ? sheetMeets(a, b, rule, row) : between(a.solid(), b.solid(), { near: rule.kind === 'clear' ? rule.gap : 0, tol: rule.kind === 'touch' ? rule.gap : 0.01 });
        if (x && (rule.kind === 'clear' ? x.d < rule.gap : x.d < -rule.gap || x.cross || x.through)) put(rule, a, b, x);
        if (Date.now() - slice > 40) { yield { done: k + i / A.at.length, all: list.length, rule: rule.id }; slice = Date.now(); }
      }
      if (Date.now() - slice > 40) { yield { done: k + i / A.at.length, all: list.length, rule: rule.id }; slice = Date.now(); }
    }
    row.found = items.length - start;
  }

  /** Room for the socket on the head and on the nut: what stands in it. The bolts of one connection against one piece are one result. */
  function* wrench(rule, A, B, row) {
    const O = CONS_DEFAULTS, merged = new Map(); let slice = Date.now();
    for (let i = 0; i < A.at.length; i++) {
      const p = A.at[i][0].get(A.at[i][1]), b = p.bolt, ax = unit(b.axis), H = hardware(b), nut = H ? H.nut + H.washer : O.nutRatio * b.d, R = (H ? H.corners : O.cornersRatio * b.d) / 2 + O.socketWall, under = b.pack?.head || 0, grip = (b.grip || 0) + (b.pack?.nut || 0), sides = [];
      if (b.loose) { note('wrench-loose'); continue; }   // a bolt put in by hand does not say what it holds: where its nut is, is not known
      if (p.group !== 'anchors') sides.push(['head', add(b.head, mul(ax, -2 - under)), mul(ax, -1)]); if (p.group === 'anchors') sides.push(['nut', add(b.head, mul(ax, -2 - nut)), mul(ax, -1)]); else sides.push(['nut', add(b.head, mul(ax, grip + nut + 2)), ax]);
      for (const [side, from, dir] of sides) {
        const make = (L) => { const t = trianglesOf(rod(from, dir, L, R, 16).faces); return solid(t.pos, t.idx); }, S = make(rule.gap), near = []; inBox(B.tree, S.lo, S.hi, (j) => { near.push(j); });
        for (const j of near) {
          const q = B.at[j][0].get(B.at[j][1]); if (q.key === p.key) continue; row.near++; const x = between(S, q.solid(), { tol: 0.5 }); if (!x || (x.d >= -0.5 && !x.cross)) continue;
          let a = 0, z = rule.gap; for (let n = 0; n < 6; n++) { const m = (a + z) / 2, y = between(make(m), q.solid(), { tol: 0.5 }); if (y && (y.d < -0.5 || y.cross)) z = m; else a = m; }
          const by = b.conn || b.stair, key = by + '|' + side + '|' + q.key, h = merged.get(key); if (h) { h.n++; if (a < h.free) { h.free = a; h.x = x; } } else merged.set(key, { p, q, by, side, n: 1, free: a, x, group: p });
        }
        if (Date.now() - slice > 40) { yield { done: list.indexOf(rule) + i / A.at.length, all: list.length, rule: rule.id }; slice = Date.now(); }
      }
    }
    for (const h of merged.values()) { const a = { ...h.p, key: 'wrench' + h.by + ':' + h.side, name: h.p.name, sort: h.side, side: h.side, guid: h.p.guid, box: h.p.box, size: h.p.size, solid: h.p.solid, mesh: h.p.mesh }; put(rule, a, h.q, { d: Math.round(h.free * 10) / 10 - rule.gap, at: h.x.at, pa: h.x.pa, pb: h.x.pb, n: h.n, free: Math.round(h.free) }); }
  }

  for (const r of rules) if (r.off) checked.push({ rule: r.id, a: 0, b: 0, near: 0, found: 0, why: 'off' });
  sets.slice(1).forEach((s, i) => { if (s.off) note('ref-off', { n: s.off, name: models[i].r.name }); });
  { const has = ['steel', 'bolts', 'anchors', 'footings', 'concrete', 'rebar', 'ref', 'generic', 'masonry', 'sheets', 'trims', 'gutters', 'stops'].filter((g) => group(g).at.length), cast = has.some((g) => CAST.has(g)), ours = ['sheets', 'trims', 'gutters', 'stops'], covers = (g, x) => g === x || (g === 'sheeting' && ours.includes(x)), left = [];   // what is there and no rule in use compares
    if (cast && has.includes('anchors')) note('anchors'); if (cast && has.includes('rebar')) note('bars');
    has.forEach((x, i) => { for (const y of has.slice(i)) { if (y === 'generic' && x !== 'steel' && x !== 'bolts') continue; if (y === 'masonry' && x !== 'steel' && x !== 'ref') continue; if (ours.includes(y) && !['steel', 'bolts', 'footings', 'concrete', 'ref'].includes(x)) continue; if ([x, y].some((g) => CAST.has(g)) && [x, y].some((g) => g === 'anchors' || g === 'rebar')) continue; if (!on.some((r) => (r.kind === 'touch' || r.kind === 'clear') && ((covers(r.a, x) && covers(r.b, y)) || (covers(r.a, y) && covers(r.b, x))))) left.push([x, y]); } });
    if (scans.length && has.includes('steel') && !on.some((r) => isCloud(r.a) || isCloud(r.b))) left.push(['steel', 'cloud']);
    if (left.length) note('pairs', { pairs: left }); }
  if (phases) note('phases'); if (opened.size) note('open', { n: opened.size }); if (torn.size) note('torn', { n: torn.size }); if (cut) note('cut', { max: MAX_ITEMS }); if (built.studs?.size) note('studs'); if (built.welds?.length) note('welds');
  const all = new Set(ours.list.map((p) => p.key)), refs = new Map(models.map(({ r, flat }) => [r.id, { keys: null, flat, r }]));
  /** Whether a piece was looked at, or is no longer in the model. */
  const seen = (key) => { if (cut) return false; if (key.startsWith('cloud:')) return clouds.some((c) => 'cloud:' + c.r.id === key) || !(state.pointClouds || []).some((c) => 'cloud:' + c.id === key); const m = /^ref:([^:]+):([\s\S]*)$/.exec(key); if (!m) return all.has(key) || !phases; const q = refs.get(m[1]); if (!q) return !(state.refModels || []).some((x) => x.id === m[1]); if (!q.keys) q.keys = new Map(q.flat.keys.map((x, i) => [x, i])); if (!q.keys.has(m[2])) return true; const s = sets[1 + models.findIndex((x) => x.r.id === m[1])]; if (!s.off) return true; q.live ||= new Set(Array.from({ length: s.n }, (_, i) => s.get(i).key)); return q.live.has(key); };
  items.sort((p, q) => list.findIndex((r) => r.id === p.rule) - list.findIndex((r) => r.id === q.rule) || p.d - q.d);
  return { items, checked, notes, ran: { rules: new Set(on.map((r) => r.id)), seen }, ms: Date.now() - t0, cut };
}
