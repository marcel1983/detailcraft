/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis.js — structural frame analysis of a DetailCraft model (0.6 LC.4). No DOM. An analysis aid, not a code check:
 * it finds forces, reactions and deflections of the members as drawn; it checks no design code.
 *
 * The solver is lib/frame (copied into ./frame/ by `node tools/frame/sync.mjs`; never edit the copy): frame-model.js (the
 * analytical model, section properties), frame-solve.js (the direct stiffness method), frame-report.js + frame-pdf.js
 * (the report), frame-craft.js (the same model as a CraftScript file for PartCraft's frame3d). This module turns the
 * drawn model into that analytical model and maps results back onto the drawn members.
 *
 * state.analysis (kept in the model file; undoable through model.change like any edit; an older file has none):
 *   { bases: 'fixed' | 'pinned', beamEnds: 'rigid' | 'pinned', braces: 'pinned' | 'rigid',
 *     cases: [{ id, name, kind, selfWeight, loads: [load] }], combos: [{ id, name, factors: [{ case, f }] }],
 *     supports: [{ at: [x, y, z], fix: [6], on? }],         a node's own support, over the bases rule (none = all false)
 *     ends: [{ member, end: 'start' | 'end', kind: 'rigid' | 'pinned' }] }   a member end's own release, over the rules
 *   load = { type: 'udl', member, dir, w, w2?, a?, b? }      along a drawn member (a, b from its start, mm; N/mm)
 *        | { type: 'point', member, dir, P, a }               (N)
 *        | { type: 'node', at: [x, y, z], F: [6], on? }      at a point of the frame (N, N·mm)
 *          on = { member, end: 'start' | 'end' }: the member end it was put on. It goes where that end goes; `at` is read only when
 *          there is no `on`, or its member is gone (bindPoints writes it, placePoints reads it)
 *        | { type: 'total', members: [id…], dir, F, share }  one total force (N) shared over drawn members (frame-model.js totalRows)
 *
 * Building the analytical model (`frameOf`):
 *   - beams, columns and braces, on their work lines (start → end); plates, stairs, footings, bolts are not in it;
 *   - a rolled member (curve.js, curve-shape.js) is a row of short straight elements on its true line, and its results are read on that line (frame-curve.js);
 *   - a member is split wherever another member's end, or a node load, lies on it (within 2 mm); points within 1 mm are
 *     one node;
 *   - sections from the profile's own outline (frame-model.js polySection, exact for the drawn shape) and torsionJ;
 *     an angle is analysed on its principal axes; the member's rotation turns the axes as it turns the drawn part;
 *   - steel E 200 GPa, G 77 GPa, 7850 kg/m³ for every grade (frame-model.js STEEL);
 *   - supports at the foot of every column that nothing continues below and that does not stand on a beam (one that is carried further
 *     on by something lower, or has a support of its own): `bases` fixed = all six held, pinned = the
 *     three translations and the twist about the column (a base plate's rods resist that) held;
 *   - a beam end on a plate cast into concrete (conn-embed.js) is a support too, all six held; pinned with its shear tab, rigid when the member is welded on;
 *   - end releases: a beam end with a shear tab is pinned (both bending moments free), with an end plate rigid; a beam
 *     end with no connection follows `beamEnds`; braces follow `braces` at both ends; `ends` overrides any of them.
 *
 *   ANALYSIS_DEFAULTS(t) → a starting analysis (Dead with self weight, Live, Dead + Live)
 *   cleanAnalysis(a)    → untrusted → clean (model.js readModel calls it)
 *   frameOf(state, analysis) → { model, parts: Map(memberId → [{ k, s0, s1 }]), skipped: [{ id, why }], notes: [{ key, n }], lost, warnings }
 *     bent = Map(rolled member → { W (curve-shape.js lineOfMember), place, reach (frame-curve.js) }); parts of one have s0, s1 along its true line
 *     lost = the loads and supports with no place in the frame, and the bases to look at: [{ kind, level, case?, i?, support?, member?, a?, L?, at? }];
 *     frame-panel.js words them (frame.lost.<kind>) in the results, the report and the problem list; warnings also has the beam and brace ends that touch nothing
 *   analyse(state, analysis) → { frame, sol } (sol from solveFrame; sol.ok false = sol.error)
 *   sectionsOf(state) → [{ name, A, Iy, Iz }]  the sections the drawn members use
 * state.analysis.concrete (0.8 SU.1056, frame/frame-concrete.js): concrete sections, floors (rigid diaphragms by height) and seismic
 * settings. A floor listed there becomes `diaphragms` of the analytical model; a model with none is analysed exactly as before.
 * Results per drawn member: frame-panel.js partResults(frame.parts, sol, key); the panel itself: analysis-ui.js.
 */
import { getProfile, outline } from './profiles.js';
import { isBeamEnd, holdsEnd, footed, kindHas, kindAsk, endsOf, membersOf } from './conn-kinds.js';
import { cleanFrame, sectionOf, STEEL, RELEASES, FORMAT, VERSION, totalLines, totalsOf, totalNotes } from './frame/frame-model.js';
import { solveFrame } from './frame/frame-solve.js';
import { stopOf } from './frame/frame-stop.js';
import { forModel } from './frame/frame-made.js';
import { useSteels } from './frame/frame-design.js';
import { materialOf } from './aisc/materials.js';
import { hollowRecord } from './frame/frame-members.js';
import { defaultAnalysis, cleanAnalysis as cleanShared, footOf } from './frame/frame-panel.js';
import { cleanCurved } from './curve-check/settings.js';
import { diaphragmsOf, cleanConcrete, concreteMaterial, stiffnessFactor } from './frame/frame-concrete.js';
import { lineOfMember } from './curve-shape.js';
import { pointCells } from './cells.js';
import { curvedPieces, jointsOn, loadPlace, loadReach } from './frame-curve.js';
import { leftOf, whole, reached, cut, forceOf, weightOf } from './analysis-left.js';
import { leftName } from './frame/frame-leave.js';
import { isMid, pointOn, midsOf, cutHeld } from './analysis-held.js';
import { t } from './i18n.js';

// the steels of the connection checks, for the names the member check has no values of its own for (A53 Gr B, A588, A1085 …)
useSteels((name, shape, section) => {
  if (/^\s*(ASTM\s*)?A(653|1003|1008|1011)\b/i.test(name)) return { error: 'cold-formed' };
  if (!shape) return null;
  const q = materialOf(name, { product: shape.kind === 'RHS' ? 'hss-rect' : shape.kind === 'CHS' ? (/^PIPE/i.test(section) ? 'pipe' : 'hss-round') : 'shape', thickness: shape.tf || shape.t });
  return q.ok ? { grade: q.name, fy: q.fy, fu: q.fu } : null;
});

export const SPLIT_TOL = 2;        // mm: a point this close to a member's line splits it
export const MERGE_TOL = 1;        // mm: points this close are one node
const END_TOL = 0.5;               // mm: a load position this little past a member's end is on it
export const MEMBER_KINDS = ['beam', 'column', 'brace'];

/** The shape a design check reads (0.7 SU.878): catalogue I-shapes and tubes as rolled (a tube's t is its design wall); a custom I is marked welded (checked to AISC only). */
const shapeOf = (p) => {
  const own = p.source === 'custom' || p.family === 'custom';
  if (p.kind === 'I' && p.d > 0 && p.bf > 0 && p.tw > 0 && p.tf > 0) return { kind: 'I', d: p.d, bf: p.bf, tw: p.tw, tf: p.tf, r: p.r || 0, ...(own ? { welded: true } : {}) };
  return own ? null : hollowRecord(p);
};
/** A section's properties; two angles back to back are told as one outline, and twist as two. */
const propsOf = (p) => { const s = sectionOf({ ...p, loops: outline(p, 16) }); return p.kind === '2L' ? { ...s, J: 2 * sectionOf({ ...p.leg, loops: outline(p.leg, 16) }).J } : s; };
/** The same record of a profile as the frame has, for a frame that is not drawn yet (portal-check.js). */
export const frameSection = (p) => ({ ...propsOf(p), shape: shapeOf(p) });
export const ANALYSIS_DEFAULTS = (tr = t) => defaultAnalysis(tr);
/** Shared with BimCraft (frame/frame-panel.js), and what is said for the check of rolled members, which is DetailCraft's own. */
export function cleanAnalysis(a) { const out = cleanShared(a), curved = out && cleanCurved(a.curved); return curved ? { ...out, curved } : out; }

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const endPoint = (m, end) => (end === 'start' ? m.start : m.end);
/** The settings with every bound support and point load at the place its member end has now. */
export function placePoints(state, A) {
  const by = new Map(state.members.map((m) => [m.id, m]));
  const place = (x) => { const m = x.on && by.get(x.on.member); if (m && isMid(x)) { const at = pointOn(m, x.on.a); return at && dist(at, x.at) > 0 ? { ...x, at } : x; } return m && dist(endPoint(m, x.on.end), x.at) > 0 ? { ...x, at: [...endPoint(m, x.on.end)] } : x; };
  return { ...A, supports: A.supports.map(place), cases: A.cases.map((c) => ({ ...c, loads: c.loads.map((l) => (l.type === 'node' ? place(l) : l)) })) };
}
/** Bind the supports and point loads that name no member yet to a member end at their place: a column first (a support: its foot), then a beam. */
export function bindPoints(state, A) {
  const rank = { column: 0, beam: 1, brace: 2 };
  const find = (at, support) => {
    let best = null;
    for (const m of state.members) if (m.type in rank && !m.panel) for (const end of ['start', 'end']) {
      if (dist(endPoint(m, end), at) > MERGE_TOL) continue;
      const r = 2 * rank[m.type] + (support && m.type === 'column' && endPoint(m, end) !== footOf(m) ? 1 : 0);
      if (!best || r < best.r) best = { r, on: { member: m.id, end } };
    }
    return best?.on;
  };
  const bind = (x, support) => { const on = x.on ? null : find(x.at, support); return on ? { ...x, on } : x; };
  return { ...A, supports: A.supports.map((s) => bind(s, true)), cases: A.cases.map((c) => ({ ...c, loads: c.loads.map((l) => (l.type === 'node' ? bind(l, false) : l)) })) };
}

/** The analytical model of a DetailCraft model. */
export function frameOf(state, analysis) {
  const A = placePoints(state, analysis || ANALYSIS_DEFAULTS());
  const conc = cleanConcrete(A.concrete);                // 0.8 SU.1056: a profile with a concrete form is analysed as concrete (E, weight, cracked stiffness)
  const isConc = (p) => !!conc?.forms[p.name.toUpperCase()];
  const skipped = [], notes = [];
  const drawn = [];
  for (const m of state.members) {
    if (!MEMBER_KINDS.includes(m.type)) continue;
    if (m.panel) continue;   // 0.8 round 3 (EG.6): a framing panel's pieces are not steel frame members
    const p = getProfile(m.profile, state.profiles || []);
    if (!p || !p.loops) { skipped.push({ id: m.id, why: 'profile' }); continue; }
    if (dist(m.start, m.end) < 1) { skipped.push({ id: m.id, why: 'short' }); continue; }
    drawn.push({ m, p });
  }
  const left = leftOf(A.leave, state, drawn), out = left?.out || new Set();      // out: the members a person left out (analysis-left.js)
  // nodes: one per point (merged within MERGE_TOL)
  const nodes = [];
  const spots = pointCells(100), box = (a, b, tol) => [a.map((v, i) => Math.min(v, b[i]) - tol), a.map((v, i) => Math.max(v, b[i]) + tol)];
  /** The first node at p. */
  const nodeNear = (p) => { let had = null; for (const q of spots.at(...box(p, p, 2 * MERGE_TOL))) if ((!had || q.no < had.no) && dist(q.n.p, p) <= MERGE_TOL) had = q; return had?.n; };
  const nodeAt = (p) => {
    const had = nodeNear(p); if (had) return had;
    const n = { id: 'n' + (nodes.length + 1), p: [...p] };
    spots.add(n.p, { no: nodes.length, n }); nodes.push(n);
    return n;
  };
  const points = [];
  for (const { m } of drawn) points.push(m.start, m.end);
  for (const c of A.cases) for (const l of c.loads) if (l.type === 'node') points.push(l.at);
  const pointsBy = pointCells(3000); for (const q of points) pointsBy.add(q, q);   // about a storey: a member goes through a few
  // sections: one per profile name
  const sections = new Map();
  const secOf = (p, f = 1) => {
    const key = p.name.toUpperCase() + (f === 1 ? '' : '|' + f);
    if (!sections.has(key)) {
      const s = propsOf(p);   // fillets in 16 steps: I to 0.01 %
      if (f !== 1) { s.Iy *= f; s.Iz *= f; }                   // cracked concrete (ACI 318-19 6.6.3.1.1): bending stiffness only
      sections.set(key, { id: 's' + (sections.size + 1), ...s, shape: shapeOf(p) });
    }
    return sections.get(key);
  };
  const materials = new Map();
  const matOf = (name) => { const key = name || 'steel'; if (!materials.has(key)) materials.set(key, { id: 'g' + (materials.size + 1), name: key, ...STEEL }); return materials.get(key); };
  const concOf = () => { if (!materials.has('concrete')) materials.set('concrete', { id: 'g' + (materials.size + 1), name: "f'c " + conc.mat.fc + ' MPa', ...concreteMaterial(conc.mat) }); return materials.get('concrete'); };
  let nConc = 0, nCracked = 0;
  // end rules
  const endKind = new Map();         // 'memberId:start|end' → 'rigid' | 'pinned'
  const counts = { joints: new Map(), free: 0, brace: 0, own: 0 };
  for (const c of state.connections || []) {
    if (!holdsEnd(c)) continue;
    const k = c.beam + ':' + c.end;
    endKind.set(k, c.type === 'embed' && c.params?.emJoin === 1 ? 'rigid' : kindHas(c, 'analysis')); if (!out.has(c.beam)) counts.joints.set(c.type, (counts.joints.get(c.type) || 0) + 1);
  }
  for (const c of state.connections || []) if (!isBeamEnd(c) && kindHas(c, 'analysis') === 'rigid') for (const [id, end] of endsOf(c)) endKind.set(id + ':' + end, 'rigid');   // plates on the flanges, beside the web's own connection
  for (const { m } of drawn) for (const end of ['start', 'end']) {
    const k = m.id + ':' + end;
    if (m.type === 'brace') { endKind.set(k, A.braces); if (!out.has(m.id)) counts.brace++; }
    else if (m.type === 'beam' && !endKind.has(k)) { endKind.set(k, A.beamEnds); if (!out.has(m.id)) counts.free++; }
  }
  // A cap plate: the beam goes on whole over the column, and the column's end is free to turn under it, for nothing here says how stiff that joint is.
  // A turnbuckle: its two bars are one piece in line, or the place where they meet would be a hinge that nothing holds.
  for (const c of state.connections || []) if (c.type === 'capplate' || c.type === 'turnbuckle') {
    for (const [id, end] of c.type === 'capplate' ? [[c.column, kindAsk(c, 'endAt', state, c, c.column)]] : [[c.a, c.aEnd], [c.b, c.bEnd]]) endKind.set(id + ':' + end, c.type === 'capplate' ? 'pinned' : 'rigid');
    if (membersOf(c).every((id) => !out.has(id))) counts.joints.set(c.type, (counts.joints.get(c.type) || 0) + 1);
  }
  const drawnIds = new Set(drawn.map((d) => d.m.id));
  for (const e of A.ends) if (drawnIds.has(e.member)) { endKind.set(e.member + ':' + e.end, e.kind); if (!out.has(e.member)) counts.own++; }
  // split every drawn member at the points on it
  const members = [], parts = new Map(), bent = new Map(), inner = [];      // inner: the nodes inside curved members and under a support in the middle of one, no one else's
  const mids = midsOf(A.supports), midAt = new Map();      // midAt: number of a support in the middle of a member → its node
  /** The node at the place s of member m, where only a support is. */
  const held = new Map(), heldNode = (m, s, p) => { const key = m.id + ':' + s; if (!held.has(key)) { const q = { id: 'S' + (held.size + 1), p, inner: true }; held.set(key, q); inner.push(q); } return held.get(key); };
  const nodesHeld = (m, list, spots) => { for (const [i, s] of spots) { const q = list.find((x) => Math.abs(x.s0 - s) <= SPLIT_TOL), z = q || list.at(-1); if (z) midAt.set(i, q ? members[z.k].i : members[z.k].j); } };
  for (const { m, p } of drawn) {
    if (m.curve) { curved(m, p); continue; }
    const d = sub(m.end, m.start), L = Math.hypot(...d), ux = d.map((v) => v / L);
    const cuts = [0, L];
    for (const q of pointsBy.at(...box(m.start, m.end, 2 * SPLIT_TOL))) {
      const s = dot(sub(q, m.start), ux);
      if (s <= SPLIT_TOL || s >= L - SPLIT_TOL) continue;
      const foot = [m.start[0] + ux[0] * s, m.start[1] + ux[1] * s, m.start[2] + ux[2] * s];
      if (dist(foot, q) <= SPLIT_TOL) cuts.push(s);
    }
    cuts.sort((a, b) => a - b);
    const joints = cuts.filter((s, i) => i === 0 || s - cuts[i - 1] > MERGE_TOL);
    if (L - joints[joints.length - 1] > MERGE_TOL) joints.push(L); else joints[joints.length - 1] = L;
    const { at, own, spots } = cutHeld(joints, mids.get(m.id), (a) => a, L, L);
    const cc = isConc(p);
    const vertical = Math.abs(m.end[2] - m.start[2]) > 0.999999 * L;
    const f = cc ? stiffnessFactor(conc.mat, vertical) : 1;
    if (cc && !out.has(m.id)) { nConc++; if (f !== 1) nCracked++; }
    const sec = secOf(p, f), mat = cc ? concOf() : matOf(m.material);
    const list = [];
    for (let k = 0; k + 1 < at.length; k++) {
      const s0 = at[k], s1 = at[k + 1];
      const pa = k === 0 ? m.start : m.start.map((v, i) => v + ux[i] * s0), pb = k + 2 === at.length ? m.end : m.start.map((v, i) => v + ux[i] * s1);
      const ni = own.has(s0) ? heldNode(m, s0, pa) : nodeAt(pa), nj = own.has(s1) ? heldNode(m, s1, pb) : nodeAt(pb);
      if (ni === nj) continue;
      const rel = { i: [...RELEASES.rigid], j: [...RELEASES.rigid] };
      // a brace pinned at both ends is also free to twist at its start (else it could spin about its own axis); a beam
      // keeps its torsion: the columns it frames into hold that
      const pinS = endKind.get(m.id + ':start') === 'pinned', pinE = endKind.get(m.id + ':end') === 'pinned';
      if (k === 0 && pinS) rel.i = [...(m.type === 'brace' && pinE ? RELEASES.truss : RELEASES.pinned)];
      if (k + 2 === at.length && pinE) rel.j = [...RELEASES.pinned];
      const id = m.id + (at.length > 2 ? '.' + (k + 1) : '');
      members.push({ id, i: ni.id, j: nj.id, section: sec.id, material: mat.id, roll: (m.rotation || 0) + (sec.roll || 0), rel, from: { app: 'detailcraft', ref: m.name || m.id, part: m.id } });
      list.push({ k: members.length - 1, s0, s1 });
    }
    parts.set(m.id, list); nodesHeld(m, list, spots);
  }
  /** A rolled member: short straight elements with their nodes on its true line (frame-curve.js), a joint wherever another member, a load or a support is on it. */
  function curved(m, p) {
    const W = lineOfMember(m), cuts = [0], B = W.bounds();
    for (const s of jointsOn(W, [...pointsBy.at(...box(B.min, B.max, 2 * SPLIT_TOL)), ...A.supports.filter((q) => !isMid(q)).map((q) => q.at)], SPLIT_TOL).sort((a, b) => a - b)) if (s - cuts[cuts.length - 1] > MERGE_TOL) cuts.push(s);
    if (W.dev - cuts[cuts.length - 1] <= MERGE_TOL) cuts.pop();
    cuts.push(W.dev);
    const { at: stops, own, spots } = cutHeld(cuts, mids.get(m.id), loadPlace(m, W), loadReach(m, W), W.dev);
    const cc = isConc(p), f = cc ? stiffnessFactor(conc.mat, m.type === 'column') : 1;
    if (cc && !out.has(m.id)) { nConc++; if (f !== 1) nCracked++; }
    const sec = secOf(p, f), mat = cc ? concOf() : matOf(m.material), C = curvedPieces(W, stops, { roll: sec.roll || 0 }), joint = new Set(cuts), list = [];
    const ids = C.nodes.map((n, i) => {
      if (joint.has(n.s)) return nodeAt(i === 0 ? m.start : i === C.nodes.length - 1 ? m.end : n.p);
      if (own.has(n.s)) return heldNode(m, n.s, n.p);
      const mine = { id: 'm' + m.id + '-' + i, p: n.p, inner: true }; inner.push(mine); return mine;       // its own, whatever else passes there
    });
    const pinS = endKind.get(m.id + ':start') === 'pinned', pinE = endKind.get(m.id + ':end') === 'pinned';
    C.pieces.forEach((q, k) => {
      const rel = { i: [...RELEASES.rigid], j: [...RELEASES.rigid] };
      if (k === 0 && pinS) rel.i = [...(m.type === 'brace' && pinE ? RELEASES.truss : RELEASES.pinned)];
      if (k === C.pieces.length - 1 && pinE) rel.j = [...RELEASES.pinned];
      members.push({ id: m.id + '.' + (k + 1), i: ids[q.i].id, j: ids[q.j].id, section: sec.id, material: mat.id, roll: q.roll, rel, bent: q.bent, ...(q.arc ? { arc: q.arc } : {}), from: { app: 'detailcraft', ref: m.name || m.id, part: m.id } });
      list.push({ k: members.length - 1, s0: q.s0, s1: q.s1 });
    });
    parts.set(m.id, list); nodesHeld(m, list, spots); bent.set(m.id, { W, place: loadPlace(m, W), reach: loadReach(m, W) });
  }
  // supports: the foot of each column that has a base plate, or that no member at that node goes below
  const byId = new Map([...nodes, ...inner].map((n) => [n.id, n]));
  const lowest = new Map();         // node id → the lowest z of any member end meeting there
  for (const mb of members) {
    const a = byId.get(mb.i).p[2], b = byId.get(mb.j).p[2];
    lowest.set(mb.i, Math.min(lowest.get(mb.i) ?? Infinity, b)); lowest.set(mb.j, Math.min(lowest.get(mb.j) ?? Infinity, a));
  }
  // a column that stands on a beam: along the near-level beams from its foot (one in ten at most) something carries on down, or holds one of them
  const heldAt = (s, i) => (isMid(s) ? midAt.get(i) : nodeNear(s.at)?.id);      // the node of a support of the project
  const ownAt = new Set(A.supports.map((s, i) => (s.fix.some(Boolean) || s.k ? heldAt(s, i) : undefined)));
  const level = new Map();          // node id → the nodes a near-level beam joins it to
  for (const { m } of drawn) {
    if (m.type !== 'beam' || Math.abs(m.end[2] - m.start[2]) > 0.1 * dist(m.start, m.end)) continue;
    for (const q of parts.get(m.id)) { const { i, j } = members[q.k]; for (const [a, b] of [[i, j], [j, i]]) { if (!level.has(a)) level.set(a, []); level.get(a).push(b); } }
  }
  const feet = new Set(drawn.filter((d) => d.m.type === 'column').map((d) => nodeNear(footOf(d.m))?.id));
  const goesDown = new Set();
  for (const mb of members) { const a = byId.get(mb.i).p, b = byId.get(mb.j).p; if (Math.abs(a[2] - b[2]) > 0.1 * dist(a, b)) goesDown.add(a[2] > b[2] ? mb.i : mb.j); }
  const onBeam = (id) => {
    const seen = new Set([id]), todo = [id];
    while (todo.length) for (const nx of level.get(todo.pop()) || []) {
      if (seen.has(nx)) continue;
      if (goesDown.has(nx) || (ownAt.has(nx) && !feet.has(nx))) return true;
      seen.add(nx); todo.push(nx);
    }
    return false;
  };
  const lost = [];
  const basePlated = footed({ members: state.members || [], connections: state.connections || [] });
  const supports = new Map(), springs = new Map();
  const baseFix = A.bases === 'pinned' ? [true, true, true, false, false, true] : [true, true, true, true, true, true];
  let nBases = 0, nShared = 0;
  const used = out.size ? reached(members, out) : null;      // the nodes that stay when some members are left out
  for (const { m } of drawn) {
    if (m.type !== 'column' || out.has(m.id)) continue;
    const foot = m.start[2] <= m.end[2] ? m.start : m.end;
    const n = nodeNear(foot);
    if (!n || supports.has(n.id)) continue;
    const plated = basePlated.has(m.id);
    if (!plated && !(lowest.get(n.id) >= n.p[2] - MERGE_TOL)) continue;
    const stands = level.has(n.id) && onBeam(n.id);
    if (stands && !A.supports.some((s) => dist(s.at, n.p) <= MERGE_TOL)) lost.push({ kind: plated ? 'plate-on-beam' : 'on-beam', level: plated ? 'warning' : 'note', member: m.id });
    if (stands && !plated) continue;
    supports.set(n.id, baseFix); nBases++;
    if (level.has(n.id) && !stands) nShared++;
  }
  // a beam held by a plate cast into concrete: the concrete holds that end in place, and only a weld to it holds it from turning (endKind)
  let nCast = 0;
  for (const c of state.connections || []) if (c.type === 'embed') { const q = drawn.find((d) => d.m.id === c.beam), n = q && !out.has(c.beam) && nodeNear(q.m[c.end]); if (n && !supports.has(n.id)) { supports.set(n.id, [true, true, true, true, true, true]); nCast++; } }
  let nOwn = 0;
  const goneSup = [];
  for (const [i, s] of A.supports.entries()) {
    const n = heldAt(s, i);
    if (used && (out.has(s.on?.member) || (n && !used.has(n)))) { goneSup.push(i); continue; }      // it goes with the member that is left out
    if (!n) { lost.push(isMid(s) ? { kind: parts.get(s.on.member)?.length ? 'support-beyond' : 'support-gone', level: 'error', support: i, member: s.on.member, a: s.on.a, L: analysedLength(state, s.on.member, true) } : { kind: 'support', level: 'error', support: i, at: s.at }); continue; }
    nOwn++;
    if (s.fix.some(Boolean) || s.k) supports.set(n, s.fix); else supports.delete(n);
    if (s.k) springs.set(n, s.k); else springs.delete(n);   // 0.15 MW.634: springs on the dofs not held
  }
  const all = used ? whole(members, parts) : null, bentAll = used ? new Map(bent) : bent; if (used) cut(out, used, { members, parts, bent, nodes, inner });
  // beam and brace ends that touch no other member and no support
  const meet = new Map(), freeEnds = [], loose = [], open = [];        // open: every end that touches nothing, for frame-ends.js
  for (const q of members) for (const n of [q.i, q.j]) meet.set(n, (meet.get(n) || 0) + 1);
  for (const { m } of drawn) if (m.type === 'column') for (const [end, q, k] of [['start', parts.get(m.id)?.[0], 'i'], ['end', parts.get(m.id)?.at(-1), 'j']]) if (q && meet.get(members[q.k][k]) === 1 && !supports.has(members[q.k][k])) open.push({ part: m.id, end, node: members[q.k][k], column: true });
  const joinedEnds = new Set((state.connections || []).flatMap(endsOf).map(([id, end]) => id + ':' + end));
  for (const { m } of drawn) if (m.type !== 'column') for (const [end, q] of [['start', parts.get(m.id)?.[0]], ['end', parts.get(m.id)?.at(-1)]]) {
    if (!q) continue;
    const n = end === 'start' ? members[q.k].i : members[q.k].j;
    if (meet.get(n) === 1 && !supports.has(n)) { (joinedEnds.has(m.id + ':' + end) ? loose : freeEnds).push(m.name || m.id); open.push({ part: m.id, end, node: n }); }
  }
  const names = (list) => [...new Set(list)].slice(0, 8).join(', ') + (new Set(list).size > 8 ? ' …' : '');
  const ends = [['loose-end', loose], ['free-end', freeEnds]].filter(([, list]) => list.length).map(([code, list]) => ({ code, id: names(list) }));
  // loads (a total force over several members becomes a line load on each, then goes the way of any line load)
  const lengthOf = (id) => (all?.parts || parts).get(id)?.at(-1)?.s1 ?? 0;      // a member that is left out too: its share of a total load goes with it, the others keep theirs
  const reachOf = (id) => bentAll.get(id)?.reach ?? lengthOf(id), placeOf = (id) => bentAll.get(id)?.place || ((x) => x);     // where along it a load is put (frame-curve.js)
  const totals = totalsOf(A.cases, lengthOf, (id) => { const name = state.members.find((m) => m.id === id)?.name || id; return out.has(id) ? leftName(name, t) : name; });
  for (const c of A.cases) for (const [i, l] of c.loads.entries()) {
    const at = { level: 'error', case: c.id, name: c.name, i };
    if (l.type === 'node') { if (!nodeNear(l.at)) lost.push({ kind: 'node', ...at, at: l.at }); continue; }
    if (l.type === 'total') { if (!l.members.some((id) => lengthOf(id) > 0)) lost.push({ kind: 'total', ...at }); continue; }
    if ((l.type !== 'udl' && l.type !== 'point') || out.has(l.member)) continue;
    const L = reachOf(l.member);
    if (!L) lost.push({ kind: 'member', ...at, member: l.member });
    else if (l.type === 'point' ? l.a > L + END_TOL : (l.a ?? 0) > L - END_TOL) lost.push({ kind: 'beyond', ...at, member: l.member, a: l.a, L });
    else if (l.type === 'udl' && l.b > L + END_TOL) lost.push({ kind: 'part', ...at, member: l.member, a: l.b, L });
  }
  const frameMembers = members, goneLoads = [];
  const cases = A.cases.map((c) => {
    const kept = [], gone = [];
    for (const [i, own] of c.loads.entries()) for (const l of totalLines([own], lengthOf)) {
      if (l.type === 'node') {
        const n = nodeNear(l.at);
        if (n) (used && !used.has(n.id) ? gone : kept).push({ type: 'node', node: n.id, F: l.F, i });
        continue;
      }
      // the loads of a member that is left out are worked out in the same way, to say how much went with it
      const away = out.has(l.member), list = (away ? all.parts : parts).get(l.member), members = away ? all.members : frameMembers, loads = away ? { push: (q) => gone.push({ ...q, i, piece: q.member }) } : kept;
      if (!list || !list.length) continue;
      if (l.type === 'point') {
        if (l.a > reachOf(l.member) + END_TOL) continue;
        const at = placeOf(l.member)(l.a), pc = list.find((q) => at >= q.s0 - 1e-9 && at <= q.s1 + 1e-9) || list[list.length - 1];
        loads.push({ type: 'point', member: members[pc.k].id, dir: l.dir, P: l.P, a: Math.min(pc.s1 - pc.s0, Math.max(0, at - pc.s0)) });
        continue;
      }
      const L = list[list.length - 1].s1;
      const place = placeOf(l.member), a = l.a === undefined ? 0 : place(l.a), b = l.b === undefined ? L : bent.has(l.member) && l.b >= reachOf(l.member) ? Math.max(L, l.b) : place(l.b), w2 = l.w2 ?? l.w;
      const wAt = (s) => (b > a ? l.w + (w2 - l.w) * (s - a) / (b - a) : l.w);
      for (const q of list) {
        const s0 = Math.max(a, q.s0), s1 = Math.min(b, q.s1);
        if (s1 - s0 <= 1e-6) continue;
        loads.push({ type: 'udl', member: members[q.k].id, dir: l.dir, w: wAt(s0), w2: wAt(s1), a: s0 - q.s0, b: s1 - q.s0 });
      }
    }
    if (left?.out.size) goneLoads.push([c, gone]);
    return { id: c.id, name: c.name, kind: c.kind, selfWeight: c.selfWeight, loads: kept.map(({ i: _i, ...l }) => l) };
  });
  if (left) {
    const W = used ? weightOf(all, out, new Map([...sections.values()].map((s) => [s.id, s])), new Map([...materials.values()].map((q) => [q.id, q]))) : 0, piece = new Map((all?.members || []).map((m) => [m.id, m]));
    left.sums = goneLoads.map(([c, list]) => { const F = [0, 0, -c.selfWeight * W]; for (const l of list) forceOf(l, piece.get(l.piece), byId).forEach((v, k) => { F[k] += v; }); return { case: c.id, name: c.name, n: new Set(list.map((l) => l.i)).size, own: c.selfWeight * W, F }; }).filter((q) => q.n || q.own);
    left.loads = goneLoads.flatMap(([c, list]) => [...new Set(list.map((l) => l.i))].map((i) => ({ case: c.id, i })));
    left.lines = [...out].flatMap((id) => { const l = all.parts.get(id) || []; return l.length ? [{ id, pts: [byId.get(all.members[l[0].k].i), ...l.map((q) => byId.get(all.members[q.k].j))].map((n) => n.p) }] : []; });
    if (used) { const on = new Set(members.flatMap((m) => [m.section, m.material])); for (const map of [sections, materials]) for (const [key, q] of map) if (!on.has(q.id)) map.delete(key); }
    for (const id of left.gone) lost.push({ kind: 'leave-gone', level: 'note', leave: id, member: id });
  }
  const raw = {
    format: FORMAT, version: VERSION, name: state.name || '',
    nodes: [...nodes, ...inner].map((n) => ({ id: n.id, x: n.p[0], y: n.p[1], z: n.p[2] })),
    materials: [...materials.values()].map(({ id, name, E, G, rho }) => ({ id, name, E, G, rho })),
    sections: [...sections.values()].map(({ id, name, A: Ar, Iy, Iz, J, shape }) => ({ id, name, A: Ar, Iy, Iz, J, ...(shape ? { shape } : {}) })),
    members, supports: [...supports].map(([node, fix]) => ({ node, fix, ...(springs.has(node) ? { k: springs.get(node) } : {}) })), cases, combos: forModel(A.combos, A.design?.code),
    diaphragms: diaphragmsOf(A.concrete?.floors),         // 0.8 SU.1056: the floors people set up are rigid diaphragms (none → frame-only, unchanged)
  };
  const { model, warnings } = cleanFrame(raw), stop = stopOf(A), stopAsd = stopOf(A, 'ASD'); if (stop) model.stop = stop; if (stopAsd) model.stopAsd = stopAsd;
  notes.push({ key: A.bases === 'pinned' ? 'frame.note.bases-pinned' : 'frame.note.bases-fixed', n: nBases });
  for (const type of new Set(['endplate', 'sheartab', 'moment', 'clipangle', ...counts.joints.keys()])) if (counts.joints.has(type)) notes.push({ key: 'frame.note.' + type, n: counts.joints.get(type) });
  if (counts.free) notes.push({ key: A.beamEnds === 'pinned' ? 'frame.note.free-pinned' : 'frame.note.free-rigid', n: counts.free });
  if (counts.brace) notes.push({ key: A.braces === 'pinned' ? 'frame.note.braces-pinned' : 'frame.note.braces-rigid', n: counts.brace / 2 });
  if (counts.own) notes.push({ key: 'frame.note.own-ends', n: counts.own });
  if (nCast) notes.push({ key: 'frame.note.cast', n: nCast });
  if (nOwn) notes.push({ key: 'frame.note.own-supports', n: nOwn });
  if (nShared) notes.push({ key: 'frame.note.bases-shared', n: nShared });
  if (bent.size) notes.push({ key: 'frame.note.curved', n: bent.size });
  notes.push({ key: 'frame.note.worklines', n: drawn.length - out.size }, { key: nConc < drawn.length - out.size || !nConc ? 'frame.note.steel' : 'frame.note.concrete', n: 0 });
  if (nConc) notes.push({ key: nCracked ? 'frame.note.concrete-cracked' : 'frame.note.concrete-gross', n: nConc });
  if (skipped.length) notes.push({ key: 'frame.note.skipped', n: skipped.length });
  notes.push(...totalNotes(totals));
  return { ...(left ? { left: { members: [...out], gone: left.gone, supports: goneSup, loads: left.loads, sums: left.sums, lines: left.lines, long: Object.fromEntries([...out].map((id) => [id, lengthOf(id)])) } } : {}), model, parts, bent, nodes: [...nodes, ...inner], skipped, notes, warnings: [...ends, ...warnings], totals, lost, loose: open };
}

/** The length (mm) a drawn member has in the analysis (a rolled one: along its line), or null when it is not part of it (frameOf's own rules). With `reach`: how far
 *  along it a load is placed; only a member rolled to one arc has another one, its chord. */
export function analysedLength(state, id, reach = false) {
  const m = state.members.find((x) => x.id === id);
  if (!m || !MEMBER_KINDS.includes(m.type) || m.panel || dist(m.start, m.end) < 1) return null;
  if (!getProfile(m.profile, state.profiles || [])?.loops) return null;
  if (!m.curve) return dist(m.start, m.end);
  const W = lineOfMember(m); return reach ? loadReach(m, W) : W.dev;
}

/** The sections the drawn members use, with their properties (the Concrete block sets up a rectangle from A and Iy). */
export function sectionsOf(state) {
  const seen = new Map();
  for (const m of state.members) {
    if (!MEMBER_KINDS.includes(m.type) || m.panel) continue;
    const key = String(m.profile).toUpperCase();
    if (seen.has(key)) continue;
    const p = getProfile(m.profile, state.profiles || []);
    if (!p || !p.loops) continue;
    const s = propsOf(p);
    seen.set(key, { name: p.name, A: s.A, Iy: s.Iy, Iz: s.Iz });
  }
  return [...seen.values()];
}

export function analyse(state, analysis) {
  const frame = frameOf(state, analysis);
  const sol = solveFrame(frame.model);
  return { frame, sol };
}
