/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-more.js — what is checked, to ANSI/AISC 360-22 and the 16th edition Manual, in the kinds and ways of making them that came after those of kinds.js: a tee, a welded
 * splice and one with end plates, beam flanges welded to the column, moment plates over a girder, and a gusset with one brace or several. No DOM. N, mm.
 * As there: a row for what is worked out, C.R.open for what is not, C.say for what is taken.
 */
import { toWorld } from '../geom.js';
import { S, IN, KSI, RUPTURE, available } from './strength.js';
import { TINY, steel, boltsInPlane, boltsPulled, slipRow, plateShear, plateTension, blockRow, weldRows, weldSizes, held, add, sub, mul, dot, cross, norm, len, loadAt, shapeOf, onFace, atFace, chord } from './joints.js';
import { defineCheck, endOfMember, uses, groupOf, weldsOf, holesOf, faceOf, webForces, pulledFlange, spacing, memberPull, holesOut, beamWeb, shearTab, lineMiddle, sideEdge, wallPull, tabSupport, endLines, beamFlange, spread, legCentre, tubeOnPlate, baseMetal, worstOf, legOn, toEnd, extentAlong, panel, backOf, thickAt, edgeOnSupport, edgePlate, whitmoreRows, turnedWelds, offEnd } from './kinds.js';
import { edgeForces } from '../conn-bracing.js';
import { TWIN } from '../double-angle.js';
import * as EL from './elements.js';
import * as W from './weldgroup.js';
import * as H from './hss.js';

const way = (key, v) => (c) => (c.params?.[key] || 0) === v;
/** The middle of a part's section, at its middle or at s along it. */
const middleOf = (part, s = part.length / 2) => toWorld(part.frame, s, 0, 0, part.voff || 0);
const lengthOf = (lines) => lines.reduce((s, [a, b]) => s + len(sub(b, a)), 0);

// ---------------------------------------------------------------------------------------------------------------- tee

/** The stem takes the shear with its lever from the support, the flange's bolts or welds the shear alone (Manual, Part 10, tee connections; Part 9 for how it lets the beam's end turn). */
defineCheck('tee', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column), tee = C.own('tee'); if (!m || !sup || !tee) return C.R.open('joint', 'joint', '', 'not-built'); if (m.prof.kind !== 'I') return C.R.open('joint', 'joint', '', 'shape');
  uses(C, ['V', 'N']); C.say('tee-stem');
  const k = tee.prof, L = tee.part.length, V = Math.abs(C.F.V), N = C.F.N, down = mul(m.up, -C.F.V), F = add(mul(m.away, N), down), face = backOf(tee.part, m), c0 = middleOf(tee.part), P = add(add(m.on(0), mul(m.away, face)), mul(m.up, dot(sub(c0, m.on(0)), m.up))), st = steel(C, tee.id, 'tee-stem'), g = groupOf(D, tee.id, c.beam)[0];
  let a = k.d;   // the lever: to the bolts, or to the weld's far end
  if (g) {
    const r = boltsInPlane(C, g, { F, P }, { from: new Set([c.beam]), place: 'bolts-beam', at: (id) => (id === tee.id ? 'tee-stem' : 'beam-web') }); slipRow(C, g, r, 0, 'bolts-beam');
    const hs = holesOf(g, tee.id); a = Math.abs(dot(sub(g.c, P), m.away));
    if (V > TINY) plateShear(C, { id: tee.id, place: 'tee-stem', face: 'web', holes: hs, u: down, force: V });
    if (Math.abs(N) > TINY) plateTension(C, { id: tee.id, place: 'tee-stem', face: 'web', holes: hs, u: mul(m.away, Math.sign(N)), force: N, Lc: 1.2 * a });
    if (st && V > TINY && N > TINY) blockRow(C, { place: 'tee-stem', sh: shapeOf(tee.part, 'web'), holes: hs, d2: onFace(tee.part, 'web', F), t: k.tw, mat: st, F: len(F), nonuniform: true });
    if (st && V > TINY) C.R.add('flexRupture', 'tee-stem', EL.netBending({ Znet: EL.netModulus(k.tw, 0, L, hs.map((h) => ({ y: h.x, w: EL.netHole(h) }))), fu: st.fu }), V * a, { unit: 'Nmm' });
    beamWeb(C, m, g, F, P, { lc: L }); memberPull(C, m, N, { out: holesOut(m.p.part, 'web', holesOf(g, c.beam), m.away), l: extentAlong(g, m.away) });
  } else {
    const w = weldsOf(D, tee.id, c.beam)[0]; if (!w) C.R.open('weld', 'weld-beam', 'J2-4', 'not-built');
    else {   // at the stem's toe and along its two ends, from the beam's end on
      const from = Math.max(p.gap || 0, k.tf + (k.r || 0)) , q = (h, z) => add(P, add(mul(m.away, h), mul(m.up, z))), h = L / 2, lines = [[q(from, h), q(k.d, h)], [q(k.d, h), q(k.d, -h)], [q(k.d, -h), q(from, -h)]];
      weldRows(C, { ...w, known: w.hand ? w.known : Math.abs(w.weld.length - lengthOf(lines)) < 0.05 * w.weld.length + 10, sides: 1, lines: w.hand ? w.lines : lines }, 'weld-beam', { F, P }, m.u, { edge: k.tw });
      const bw = steel(C, c.beam, 'beam-web'), rel = Math.min(1, worstOf(C, 'weld', 'weld-beam')); a = k.d - (k.d - from) ** 2 / (L + 2 * (k.d - from));
      if (bw) C.R.limit('baseThick', 'beam-web', 'M 9-7', m.prof.tw, W.matchThickness({ w: w.size, n: 1, fexx: C.o.fexx, fu: bw.fu }) * rel, { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', bw.fu, 'MPa']] });
      if (st) { C.R.limit('baseThick', 'tee-stem', 'M 9-7', k.tw, W.matchThickness({ w: w.size, n: 1, fexx: C.o.fexx, fu: st.fu }) * rel, { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', st.fu, 'MPa']] }); if (V > TINY) C.R.add('shearYield', 'tee-stem', EL.grossShear({ A: L * k.tw, fy: st.fy }), V); }
    }
    beamWeb(C, m, null, F, P, { lc: L, lap: { deep: L, wide: k.d - (p.gap || 0), foot: m.prof.d / 2 - dot(sub(c0, m.on(0)), m.up) + L / 2 } }); memberPull(C, m, N, { held: (m.prof.d - 2 * m.prof.tf) * m.prof.tw });
  }
  if (st && V > TINY) stemTogether(C, { place: 'tee-stem', t: k.tw, d: L, a, fy: st.fy, V, N });
  // the flange on the support
  const gs = groupOf(D, tee.id, c.column)[0], fl = steel(C, tee.id, 'tee-flange'), b = (gs ? (p.gauge || 0) / 2 : k.bf / 2) - (k.tw / 2 + (k.r || 0));
  if (gs) {
    const r = boltsInPlane(C, gs, { F: down, P: gs.c }, { from: new Set([tee.id]), place: 'bolts-support', at: (id) => (id === tee.id ? 'tee-flange' : 'support') }); if (r) slipRow(C, gs, r, Math.max(0, N), 'bolts-support');
    const hs = holesOf(gs, tee.id), one = hs.filter((h) => h.y > 0); if (V > TINY) plateShear(C, { id: tee.id, place: 'tee-flange', face: faceOf(gs, tee.id), holes: one, u: down, force: V, share: 0.5, width: L, block: false });
    if (V > TINY && fl) { const e = k.bf / 2 - Math.max(...hs.map((h) => Math.abs(h.y))), lev = Math.min(...hs.map((h) => Math.min(h.x, L - h.x))), dh = Math.max(...hs.map(EL.netHole)), n = one.length, Agv = (L - lev) * k.tf, Anv = Agv - (n - 0.5) * dh * k.tf, Ant = Math.max(0, e - dh / 2) * k.tf; C.R.add('blockShear', 'tee-flange', S('J4-5', Math.min(0.6 * fl.fu * Anv, 0.6 * fl.fy * Agv) + fl.fu * Ant, ...RUPTURE, [['F_y', fl.fy, 'MPa'], ['F_u', fl.fu, 'MPa'], ['A_{gv}', Agv, 'mm2'], ['A_{nv}', Anv, 'mm2'], ['A_{nt}', Ant, 'mm2'], ['U_{bs}', 1, '']]), V / 2, { note: 'path-l' }); }
    if (N > TINY) {
      const xs = [...new Set(hs.map((h) => Math.round(h.x)))].sort((x, y) => x - y), s = spacing(xs), pf = pulledFlange(gs, c.column, D), y = Math.min(...hs.map((h) => Math.abs(h.y)));
      boltsPulled(C, gs, { Fz: N, Mx: 0, My: 0, Mz: 0 }, r, [{ id: tee.id, place: 'tee-flange', t: k.tf, b: y - k.tw / 2, a: k.bf / 2 - Math.max(...hs.map((h) => Math.abs(h.y))), before: s / 2, after: Math.min(xs[0], s / 2), dh: Math.max(...hs.map((h) => h.d)) }, ...(pf ? [pf] : [])], 'bolts-support');
      if (!pf) C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: L, at: P });
    } else if (N < -TINY) { if (faceOf(gs, c.column) === 'web') C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); else webForces(C, c.column, 'support', { P: N, lb: L, at: P }); }
  } else {
    const w = weldsOf(D, tee.id, c.column)[0], ss = steel(C, c.column, 'support'), tube = sup.prof.kind === 'RHS'; if (!w) C.R.open('weld', 'weld-support', 'J2-4', 'not-built');
    else {
            if (Math.abs(N) > TINY) C.R.open('weld', 'weld-support', 'J2-4', 'force-n');
      const off = offEnd(D, sup, tee);   // on a flange or a web each line is half a flange from the plane of the shear, as the toe of an angle is a leg from it; on a tube's wall, which gives, the shear alone (Design Examples K.2)
      if (V > TINY && !(w.size > 0)) C.R.open('weld', 'weld-support', 'J2-4', 'weld-size'); else if (V > TINY && off) C.R.open('weld', 'weld-support', 'J2-4', 'weld-off');
      else if (V > TINY && tube) { const side = norm(tee.part.frame.u), x = tee.part.frame.x, at = (u, s) => add(add(P, mul(side, u)), mul(x, s)), lines = [1, -1].map((u) => [at(u * k.bf / 2, -L / 2), at(u * k.bf / 2, L / 2)]); C.say('tee-tube'); weldRows(C, { ...w, known: true, sides: 1, lines }, 'weld-support', { F: down, P: lineMiddle(lines) }, m.away, { edge: k.tf }); }
      else if (V > TINY) { weldSizes(C, w, 'weld-support', k.tf); C.say('tee-turn'); C.R.add('weld', 'weld-support', turnedWelds(C, w.size, L, k.bf / 2), V); }
      if (V > TINY && fl) C.R.add('shearYield', 'tee-flange', EL.grossShear({ A: L * k.tf, fy: fl.fy }), V / 2);
      if (V > TINY && ss) { if (tube) { const dw = H.designWall(sup.part.material, sup.prof); if (dw.factor < 1) C.say('design-wall'); const [y, r] = H.wallShear({ t: dw.t, l: L, n: 2, fy: ss.fy, fu: ss.fu }); C.R.add('wallShearYield', 'support', y, V); C.R.add('wallShearRupture', 'support', r, V); } else C.R.add('baseShear', 'support', EL.netShear({ A: 2 * L * thickAt(sup, m), fu: ss.fu }), V); }
    }
  }
  // how the beam's end turns: by the bolts in the stem moving (9-53), else by the flange bending before its weld or its bolts break (9-51, 9-52)
  const thin = Math.min(k.tw, m.prof.tw), most = g ? g.d / 2 + IN / 16 : 0;
  if (g && thin <= most + 0.05) C.R.limit('plateThickMax', 'tee-stem', 'M 9-53', thin, most, { unit: 'mm', inputs: [['d', g.d, 'mm']] });
  else if (fl && !gs) { const w = weldsOf(D, tee.id, c.column)[0]; if (w?.size > 0 && b > 0) C.R.limit('weldTurn', 'weld-support', 'M 9-51', w.size, Math.min(0.0155 * (fl.fy / KSI) * (k.tf / IN) ** 2 / (b / IN) * (b * b / (L * L) + 2), 0.625 * k.tw / IN) * IN * Math.max(1, 70 * KSI / C.o.fexx), { unit: 'mm', least: true, inputs: [['F_y', fl.fy, 'MPa'], ['t_f', k.tf, 'mm'], ['b', b, 'mm'], ['l', L, 'mm'], ['t_{sw}', k.tw, 'mm']] }); }
  else if (fl && gs) { const s = Math.min(L / Math.max(1, holesOf(gs, tee.id).length / 2), 2 * b); if (b > 0) C.R.limit('boltTurn', 'bolts-support', 'M 9-52', gs.d, Math.min(0.0941 * (k.tf / IN) * Math.sqrt((fl.fy / KSI) * (s / IN) / (b / IN) * (b * b / (L * L) + 2)), 0.115 * Math.sqrt(fl.fy / KSI * k.tw / IN)) * IN, { unit: 'mm', least: true, inputs: [['F_y', fl.fy, 'MPa'], ['t_f', k.tf, 'mm'], ['p', s, 'mm'], ['b', b, 'mm'], ['l', L, 'mm']] }); }
});
/** A flat piece fixed at one edge, with a shear at the lever a and a force along it. */
function stemTogether(C, { place, t, d, a, fy, V, N = 0, Cb = 1 }) {
  const mc = available(C.method, EL.plateBending({ t, d, Lb: a, Cb, fy })), vc = available(C.method, EL.grossShear({ A: d * t, fy })), M = V * a;
  if (Math.abs(N) > TINY) { const pc = available(C.method, EL.grossTension({ A: d * t, fy })); C.R.limit('plateTogether', place, 'M 9-1', M / mc + (N / pc) ** 2 + (V / vc) ** 4, 1, { inputs: [['V_r', V, 'N'], ['V_c', vc, 'N'], ['M_r', M, 'Nmm'], ['M_c', mc, 'Nmm'], ['P_r', Math.abs(N), 'N'], ['P_c', pc, 'N']] }); }
  else C.R.limit('plateTogether', place, 'M 10-8', (V / vc) ** 2 + (M / mc) ** 2, 1, { inputs: [['V_r', V, 'N'], ['V_c', vc, 'N'], ['a', a, 'mm'], ['M_r', M, 'Nmm'], ['M_c', mc, 'Nmm']] });
}

// ---------------------------------------------------------------------------------------------------------------- splice with end plates

defineCheck('splice', (C, D) => {
  const c = D.conn, a = endOfMember(D, c.a, c.aEnd), ea = C.own('ea'), eb = C.own('eb'), pb = D.parts.get(c.b); if (!a || !ea || !eb || !pb) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'H']);
  const g = groupOf(D, ea.id, eb.id)[0]; if (!g) return C.R.open('boltShear', 'bolts', 'J3-1', 'no-bolts');
  const b = endOfMember(D, c.b, dot(pb.part.frame.x, a.away) < 0 ? 'start' : 'end'), N = C.F.N, side = add(mul(a.up, -C.F.V), mul(a.u, C.F.H)), r = boltsInPlane(C, g, { F: side, P: g.c }, { from: new Set([ea.id]), at: () => 'plate' }); if (r) slipRow(C, g, r, Math.max(0, N));
  if (N > TINY) { boltsPulled(C, g, { Fz: N, Mx: 0, My: 0, Mz: 0 }, r); C.R.open('prying', 'plate', 'M 9-26', 'ep-pull'); } else if (N < -TINY) C.say('ep-contact');
  // each piece's weld to its plate, all round
  for (const [m, pl, sg] of [[a, ea, 1], [b, eb, -1]]) {
    const w = weldsOf(D, pl.id, m.p.id).find((x) => !x.hand), at = m.on(m.away === m.f.x ? 0 : m.p.part.length), lines = w && endLines(m, at); if (!lines) { C.R.open('weld', 'weld-member', 'J2-4', w ? 'weld-lines' : 'not-built'); continue; }
    const pull = Math.max(0, N); if (N < -TINY) C.say('base-contact');
    weldRows(C, { ...w, known: true, sides: 1, lines }, 'weld-member', { F: add(mul(m.away, pull), mul(side, sg)), P: at, M: mul(cross(a.up, a.away), C.F.M * sg) }, m.away); memberPull(C, m, N, { all: true });
  }
}, way('spWay', 2));

// ---------------------------------------------------------------------------------------------------------------- beam flanges welded to the column

defineCheck('moment', (C, D) => {
  const c = D.conn, p = D.params, m = endOfMember(D, c.beam, c.end), sup = D.parts.get(c.column); if (!m || !sup) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M']); C.say('fr-welded');
  const k = m.prof, st = steel(C, c.beam, 'beam-flange'), web = steel(C, c.beam, 'beam-web'), Af = k.bf * k.tf, flanges = weldsOf(D, c.beam, c.column).filter((w) => w.kind === 'cjp' && !w.hand); let most = 0;
  if (flanges.length !== 2) C.R.open('weld', 'weld-flange', 'J2-4', 'not-built'); else C.say('cjp');
  for (const sg of [1, -1]) {
    const F = sg * C.F.M / (k.d - k.tf) + C.F.N / 2; if (Math.abs(F) < TINY) continue; most = Math.max(most, Math.abs(F));
    if (st) { C.R.add('tensionYield', 'beam-flange', EL.grossTension({ A: Af, fy: st.fy }), Math.abs(F)); if (F > 0) C.R.add('tensionRupture', 'beam-flange', EL.netTension({ A: Af, fu: st.fu }), F); }
    const f = sup.part.frame, z = add(m.on(m.away === m.f.x ? 0 : m.p.part.length), mul(m.up, sg * (k.d - k.tf) / 2)), at = add(toWorld(f, dot(sub(z, f.o), f.x), 0, 0, sup.part.voff || 0), mul(m.away, sup.prof.d / 2));
    webForces(C, c.column, 'support', { P: F, lb: k.tf, at, wide: k.bf, pair: true });
  }
  panel(C, D, { sup, m, most });
  // what the two access holes leave of the web carries the shear
  const holes = (m.p.part.cuts || []).filter((q) => q.kind === 'access' && q.end === c.end), hw = k.d - 2 * k.tf - holes.reduce((s, q) => s + q.h, 0); if (holes.length !== 2) C.R.open('shearYield', 'beam-web', 'J4-3', 'not-built'); else if (web && Math.abs(C.F.V) > TINY) C.R.add('shearYield', 'beam-web', EL.grossShear({ A: hw * k.tw, fy: web.fy }), Math.abs(C.F.V));
  if (Math.abs(C.F.V) > TINY || !(most > 0)) shearTab(C, D, { concentric: true }); else for (const g of D.groups) C.used.add(g);
}, way('flangeJoin', 1));

// ---------------------------------------------------------------------------------------------------------------- moment plates over a girder

defineCheck('beamplate', (C, D) => {
  const c = D.conn, p = D.params, ends = [[c.a, c.aEnd], [c.b, c.bEnd]].map(([id, e]) => endOfMember(D, id, e)), top = C.own('top'); if (ends.includes(null) || !top) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['V', 'N', 'M']); C.say('beamplate-even'); if (Math.abs(C.F.V) > TINY) C.say('beamplate-shear');
  const low = C.own('low'), lows = [low || C.own('low1'), low || C.own('low2')], g0 = D.parts.get(c.girder)?.part.frame.o;
  ends.forEach((m, i) => {
    const k = m.prof, id = m.p.id, bolted = p.plJoin !== 1, sides = [[top, 1, 'top'], [lows[i], -1, 'bottom']], pull = bolted ? memberPull(C, m, C.F.N, { out: sides.reduce((s, [pl]) => { const g = pl && groupOf(D, pl.id, id)[0]; return s + (g ? holesOut(m.p.part, faceOf(g, id), holesOf(g, id), m.away) : 0); }, 0), held: 2 * k.bf * k.tf }) : null;
    for (const [pl, sg, name] of sides) {
      const place = 'plate-' + name, Fb = sg * C.F.M / k.d + C.F.N / 2; if (!pl) { if (Math.abs(Fb) > TINY) C.R.open('tensionYield', place, 'J4-1', 'no-plate'); continue; }
      const Fp = sg * C.F.M / (k.d + pl.prof.t) + C.F.N / 2, g = groupOf(D, pl.id, id)[0]; if (Math.abs(Fb) < TINY) { if (g) C.used.add(g); continue; }
      const st = steel(C, pl.id, place), over = pl === top || pl === low, far = Math.abs(dot(sub(m.on(m.away === m.f.x ? 0 : m.p.part.length), g0), m.away));   // from the girder's middle to the beam's end
      if (g) {
        slipRow(C, g, boltsInPlane(C, g, { F: mul(m.away, Fb), P: g.c }, { from: new Set([id]), place: 'bolts-' + name, at: (x) => (x === pl.id ? place : 'beam-flange') }), 0, 'bolts-' + name);
        const near = Math.min(...g.bolts.map((b) => dot(sub(b.at, g0), m.away))); plateTension(C, { id: pl.id, place, face: 'plate', holes: holesOf(g, pl.id), u: mul(m.away, Math.sign(Fp)), force: Fp, Lc: 0.65 * near * (over ? 2 : 1), limitWidth: spread(g, m.away) });
        if (Fb > 0) beamFlange(C, D, m, g, Fb, sg, pull);
      } else {
        const w = weldsOf(D, pl.id, id)[0], run = w?.weld.run; if (!run) { C.R.open('weld', 'weld-' + name, 'J2-4', bolted ? 'no-bolts' : 'not-built'); continue; }
        // along both sides of the plate, or of the flange when that is the narrower one, and across the plate's end where it is on the flange
        const wide = Math.min(pl.prof.b, k.bf), tip = pl.part.length / 2 + dot(sub(middleOf(pl.part), g0), m.away), c0 = add(middleOf(pl.part), mul(m.away, tip - dot(sub(middleOf(pl.part), g0), m.away))), on = sub(c0, mul(m.up, sg * pl.prof.t / 2)), q = (s, u) => add(on, add(mul(m.away, -s), mul(m.u, u * wide / 2))), lines = [[q(run.lap, 1), q(0, 1)], [q(run.lap, -1), q(0, -1)], ...(run.end ? [[q(0, 1), q(0, -1)]] : [])];
        const strength = W.line({ length: run.lap, w: w.size, n: 2, fexx: C.o.fexx }), end = run.end ? W.line({ length: run.end, w: w.size, n: 1, fexx: C.o.fexx, angle: 90 }) : null, plain = strength.Rn + (end ? W.line({ length: run.end, w: w.size, n: 1, fexx: C.o.fexx }).Rn : 0), mixed = end ? Math.max(plain, 0.85 * strength.Rn + end.Rn) : strength.Rn;   // J2-10a, J2-10b
        weldSizes(C, { ...w, lines }, 'weld-' + name, pl.prof.b < k.bf ? pl.prof.t : k.tf); if (!(w.size > 0)) C.R.open('weld', 'weld-' + name, 'J2-4', 'weld-size'); else C.R.add('weld', 'weld-' + name, { ...strength, eq: end ? 'J2-10' : strength.eq, Rn: mixed, inputs: [['w', w.size, 'mm'], ['F_{EXX}', C.o.fexx, 'MPa'], ['l_l', run.lap, 'mm'], ['l_t', run.end || 0, 'mm']] }, Math.abs(Fp));
        if (st) {
          const A = pl.prof.b * pl.prof.t, U = run.end ? 1 : 3 * run.lap ** 2 / (3 * run.lap ** 2 + pl.prof.b ** 2) * Math.max(0, 1 - pl.prof.t / 2 / run.lap);
          if (Fp > 0) { C.R.add('tensionYield', place, EL.grossTension({ A, fy: st.fy }), Fp); C.R.add('tensionRupture', place, EL.netTension({ A, fu: st.fu, U }), Fp); } else C.R.add('compression', place, EL.compression({ A, r: pl.prof.t / Math.sqrt(12), Lc: 0.65 * far * (over ? 2 : 1), fy: st.fy }), -Fp);
          C.R.add('baseShear', place, EL.netShear({ A: 2 * run.lap * pl.prof.t, fu: st.fu }), Math.abs(Fp));
        }
        const bf = steel(C, id, 'beam-flange'); if (bf) { C.R.add('baseShear', 'beam-flange', EL.netShear({ A: 2 * run.lap * k.tf, fu: bf.fu }), Math.abs(Fb)); if (Fb > 0) C.R.add('tensionYield', 'beam-flange', EL.grossTension({ A: k.bf * k.tf, fy: bf.fy }), Fb); }
      }
      if (!over && st) {   // a lower plate of its own ends at the girder's web
        const w = weldsOf(D, pl.id, c.girder)[0]; if (!w || !w.lines.length) C.R.open('weld', 'weld-girder', 'J2-4', w ? 'weld-lines' : 'not-built'); else weldRows(C, w, 'weld-girder', { F: mul(m.away, Fp), P: lineMiddle(w.lines) }, m.away);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------- braces on one gusset

defineCheck('bracing', (C, D) => {
  const c = D.conn, gu = C.own('gusset'), info = D.info; if (!gu || !info.braces || !info.work) return C.R.open('joint', 'joint', '', 'not-built'); uses(C, ['N']); if (info.braces.length > 1 && Math.abs(C.F.N) > TINY) C.R.open('forceN', 'brace', '', 'brace-n');
  for (const id of Object.keys(C.force.braces || {})) if (Math.abs(C.force.braces[id]) > 1e-3 && !info.braces.some((b) => b.id === id)) C.R.open('forceN', 'brace', '', 'brace-gone', { text: id }); C.say('brace-self');
  // each brace's force: of the load case, else its own
  const P = info.braces.map((b, i) => { const v = C.force.braces?.[b.id] ?? (info.braces.length === 1 ? C.force.N : undefined) ?? c.extra?.braces?.[b.id]?.P; if (v === undefined) C.R.open('forceN', 'brace', '', 'brace-force', { text: b.name }); return (v || 0) * 1e3; });
  if (info.braces.length > 1) C.say('brace-worst');
  const lines = Object.values(info.edges).map((e) => [e.from, e.to]);
  info.braces.forEach((b, i) => {
    const m = endOfMember(D, b.id, c.braces[i].end); for (const g of D.groups) if (g.ids.some((q) => q.includes('.stitch'))) C.used.add(g);
    if (!m) return C.R.open('joint', 'brace', '', 'not-built'); if (Math.abs(P[i]) < TINY) { for (const g of D.groups) if (g.ids.some((q) => q === b.id || q.startsWith(c.id + '.b' + (i + 1) + '.'))) C.used.add(g); return; }
    const at = braceEnd(C, D, { b, i, m, N: P[i], gu }); if (at) whitmoreRows(C, D, { gu, whit: at.whit, N: P[i], d: m.away, g: at.bolted, lines, K: lines.length > 1 ? 0.5 : 1.2 });
  });
  if (!P.some((v) => Math.abs(v) > TINY)) return;
  if (c.params.brTo === 4) C.say('gusset-free');
  // the forces on the gusset's edges
  const f = edgeForces(info.work, P); if (f.why) { C.R.open('gussetEdges', 'gusset-edge', 'M 13', f.why.replace('brac.why.', 'brac-')); for (const g of D.groups) if (!g.ids.some((q) => c.braces.some((b) => q === b.id) || /\.b\d+\./.test(q))) C.used.add(g); return; }
  if (info.work.corner) { C.say('ufm'); C.say('brace-joint'); if (f.beam) C.say('brace-beam-moment'); if (f.column) C.say('brace-column-moment'); }
  const st = steel(C, gu.id, 'gusset'), tp = gu.prof.t, dir = { beam: 'weld-beam', column: 'weld-support', base: 'weld-base' };
  for (const r of f.rows) {
    const V = r.V * 1e3, N = r.N * 1e3, M = r.M * 1e6;
    if (r.edge === 'middle') { if (st) edgePlate(C, { st, tp, Lg: r.h, Va: Math.abs(V), Na: N, Ma: Math.abs(M), place: 'gusset-middle' }); continue; }
    if (r.edge === 'joint') { if (Math.abs(M) > 1000) C.R.open('gussetEdges', 'joint', 'M 13', 'brac-end-moment'); continue; }
    const e = info.edges[r.edge]; if (!e) continue; const Lg = e.L, mid = mul(add(e.from, e.to), 0.5), t3 = norm(sub(e.to, e.from)), n = gu.part.frame.v, away = lineMiddle([[info.braces[0].at, info.braces[0].at], [mid, mid]].map(([a, b]) => [a, add(b, mul(t3, 1e-6))])), n1 = norm(cross(t3, n)), out = dot(sub(away || info.braces[0].at, mid), n1) < 0 ? mul(n1, -1) : n1, sup = D.parts.get(e.id);
    if (!sup) { C.R.open('gussetEdges', 'gusset-edge', 'M 13', 'not-built'); continue; }
    if (st) edgePlate(C, { st, tp, Lg, Va: Math.abs(V), Na: N, Ma: Math.abs(M) });
    if (r.edge === 'column' && c.params.brTo) { columnSide(C, D, { gu, sup, mid, t3, out, V, N, M, Lg }); continue; }
    const place = dir[r.edge], w = weldsOf(D, gu.id, e.id)[0]; if (!w) { C.R.open('weld', place, 'J2-4', 'not-built'); continue; }
    weldRows(C, { ...w, lines: [[e.from, e.to]], sides: 2, known: Math.abs(2 * Lg - w.weld.length) < 3 }, place, { F: add(mul(t3, V), mul(out, N)), P: mid, M: mul(n, M) }, out, { ductile: 1.25 }); if (st && w.size > 0) baseMetal(C, 'gusset-edge', place, w, tp, st);
    if (r.edge === 'base') { C.R.open('plateBending', 'plate', '', 'base-gusset'); continue; }
    C.say('gusset-moment'); edgeOnSupport(C, { sup, sheetN: n, along: t3, wc: mid, Lg, Va: Math.abs(V), Neq: Math.sign(N || 1) * (Math.abs(N) + 4 * Math.abs(M) / Lg), tp, size: w.size, place: r.edge === 'beam' ? 'beam' : 'support' });
  }
  if (info.braces.length > 1 && !f.rows.some((r) => r.edge === 'middle')) C.R.open('gussetEdges', 'gusset-middle', 'M 13', 'brac-between');
});

/** The end of one brace on the gusset, by how it is held (conn-brace-ends.js) → { whit, bolted } for the plate in front of it. */
function braceEnd(C, D, { b, i, m, N, gu }) {
  const c = D.conn, d = m.away, F = mul(d, N), k = m.prof, tp = gu.prof.t, sheetN = gu.part.frame.v, bs = steel(C, b.id, 'brace'), pull = N > 0, twin = D.parts.get(b.id + TWIN), ids = [b.id, ...(twin ? [twin.id] : [])], n = ids.length;
  const flat = (q) => sub(q, mul(sheetN, dot(sub(q, gu.part.frame.o), sheetN))), across = norm(cross(sheetN, d));
  if (b.mode === 'slot') { const whit = tubeOnPlate(C, D, { id: b.id, end: c.braces[i].end, m, kn: weldsOf(D, gu.id, b.id)[0], pl: gu, place: 'gusset', N, sheetN }); return whit && { whit, bolted: null }; }
  if (b.mode === 'claw') return clawEnd(C, D, { b, i, m, N, gu, flat, across });
  const g = groupOf(D, gu.id, b.id)[0], face = g ? faceOf(g, b.id) : null, onLeg = k.kind === 'L' ? (Math.abs(dot(m.f.u, sheetN)) > 0.7 ? 'web' : 'bottom') : null;
  // from the steel that lies on the gusset to the member's center of gravity, and how much of its area lies there
  const [xbar, on] = k.kind === 'L' ? [legCentre(k, face || onLeg), 0] : k.kind === 'T' ? [teeCentre(k), k.bf * k.tf / k.area] : k.kind === 'C' ? [channelCentre(k), k.d * k.tw / k.area] : [0, 1];
  if (k.kind === 'L') C.say('angle-line');
  if (g) {
    const r = boltsInPlane(C, g, { F, P: g.c }, { from: new Set(ids), at: (id) => (id === gu.id ? 'gusset' : 'brace') }); slipRow(C, g, r);
    const s = g.bolts.map((q) => dot(sub(q.at, m.on(0)), d)), l = Math.max(...s) - Math.min(...s), off = g.bolts.map((q) => dot(sub(q.at, g.c), across));
    if (pull) {
      if (l > 1) plateTension(C, { id: b.id, place: 'brace', face, holes: holesOf(g, b.id), u: mul(F, -1), force: N, share: 1 / n, area: k.kind === 'PL' ? null : { g: k.area }, U: k.kind === 'PL' ? 1 : Math.max(0, on, 1 - xbar / l) });
      else { C.R.open('tensionRupture', 'brace', 'J4-2', 'one-bolt'); if (bs) C.R.add('tensionYield', 'brace', EL.grossTension({ A: k.area, fy: bs.fy }), N / n); }
    }
    return { bolted: g, whit: { back: g.bolts[s.indexOf(Math.max(...s))].at, front: g.bolts[s.indexOf(Math.min(...s))].at, half: (Math.max(...off) - Math.min(...off)) / 2, holes: holesOf(g, gu.id) } };
  }
  const ws = ids.map((id) => weldsOf(D, gu.id, id)[0]); if (ws.some((w) => !w)) { C.R.open('weld', 'weld-brace', 'J2-4', 'not-built'); return null; }
  const w = ws[0], l = w.weld.length / 2, wide = b.width, t = k.kind === 'L' || k.kind === 'PL' ? k.t : k.kind === 'T' ? k.tf : k.tw, st = steel(C, gu.id, 'gusset');
  weldSizes(C, w, 'weld-brace', k.kind === 'C' ? 0 : t);
  if (!(w.size > 0)) C.R.open('weld', 'weld-brace', 'J2-4', 'weld-size'); else C.R.add('weld', 'weld-brace', W.line({ length: l, w: w.size, n: 2 * n, fexx: C.o.fexx }), Math.abs(N));
  if (bs) {
    C.R.add('baseShear', 'brace', EL.netShear({ A: 2 * l * t, fu: bs.fu }), Math.abs(N) / n);
    if (pull) { const U = 3 * l * l / (3 * l * l + wide * wide) * Math.max(0, 1 - xbar / l); C.R.add('tensionYield', 'brace', EL.grossTension({ A: k.area, fy: bs.fy }), N / n); C.R.add('tensionRupture', 'brace', { ...EL.netTension({ A: k.area, fu: bs.fu, U }), inputs: [['F_u', bs.fu, 'MPa'], ['A_n', k.area, 'mm2'], ['\\bar{x}', xbar, 'mm'], ['l', l, 'mm'], ['w', wide, 'mm'], ['U', U, '']] }, N / n); }
  }
  if (st) { C.R.add('baseShear', 'gusset', EL.netShear({ A: 2 * l * tp, fu: st.fu }), Math.abs(N)); if (pull) { const Agv = 2 * l * tp, Ant = wide * tp; C.R.add('blockShear', 'gusset', S('J4-5', Math.min(0.6 * st.fu, 0.6 * st.fy) * Agv + st.fu * Ant, ...RUPTURE, [['A_{gv}', Agv, 'mm2'], ['A_{nv}', Agv, 'mm2'], ['A_{nt}', Ant, 'mm2'], ['U_{bs}', 1, '']]), N); } }
  const tip = flat(m.on(d === m.f.x ? 0 : m.p.part.length)); return { bolted: null, whit: { front: tip, back: add(tip, mul(d, l)), half: wide / 2, holes: [] } };
}
/** From the face of a tee's flange, or the back of a channel's web, to the center of gravity (without the fillets). */
const teeCentre = (k) => { const f = k.bf * k.tf, s = (k.d - k.tf) * k.tw; return (f * k.tf / 2 + s * (k.d + k.tf) / 2) / (f + s); };
const channelCentre = (k) => { const w = k.d * k.tw, f = 2 * (k.bf - k.tw) * k.tf; return (w * k.tw / 2 + f * (k.bf + k.tw) / 2) / (w + f); };

/** A wide flange held by an angle at each side of the gusset on each of its flanges, and by plates on its web: every flange and the web by its area. */
function clawEnd(C, D, { b, i, m, N, gu, across }) {
  const c = D.conn, d = m.away, k = m.prof, own = (key) => D.parts.get(c.id + '.b' + (i + 1) + '.' + key), claws = [1, 2, 3, 4].map((q) => own('claw' + q)), webs = [own('web1'), own('web2')].filter(Boolean), Pf = webs.length ? N * k.bf * k.tf / k.area : N / 2, Pw = N - 2 * Pf, gusset = []; if (claws.some((q) => !q)) { C.R.open('joint', 'brace', '', 'not-built'); return null; }
  C.say(webs.length ? 'claw-share' : 'claw-flanges'); const outs = [];
  for (const pair of [[claws[0], claws[1]], [claws[2], claws[3]]]) {
    const F = mul(d, Pf), gg = groupOf(D, gu.id, pair[0].id)[0]; if (!gg) { C.R.open('boltShear', 'bolts-gusset', 'J3-1', 'no-bolts'); continue; }
    slipRow(C, gg, boltsInPlane(C, gg, { F, P: gg.c }, { from: new Set(pair.map((q) => q.id)), place: 'bolts-gusset', at: (id) => (id === gu.id ? 'gusset' : 'claw') }), 0, 'bolts-gusset'); gusset.push(gg);
    for (const a of pair) {
      const gb = groupOf(D, b.id, a.id)[0]; if (!gb) { C.R.open('boltShear', 'bolts-brace', 'J3-1', 'no-bolts'); continue; }
      slipRow(C, gb, boltsInPlane(C, gb, { F: mul(F, 0.5), P: gb.c }, { from: new Set([b.id]), place: 'bolts-brace', at: (id) => (id === b.id ? 'brace' : 'claw') }), 0, 'bolts-brace');
      const l = extentAlong(gb, d), apart = Math.min(...gb.bolts.flatMap((q) => gg.bolts.map((r) => Math.abs(dot(sub(q.at, r.at), d))))), as = steel(C, a.id, 'claw'), bs = steel(C, b.id, 'brace');
      outs.push(holesOut(m.p.part, faceOf(gb, b.id), holesOf(gb, b.id), d));
      if (N > 0) { for (const g of [gb, gg]) { const f = faceOf(g, a.id), lg = extentAlong(g, d); plateTension(C, { id: a.id, place: 'claw', face: f, holes: holesOf(g, a.id), u: mul(d, g === gb ? -1 : 1), force: Pf / 2, area: { g: a.prof.area }, U: lg > 1 ? Math.max(0, 1 - legCentre(a.prof, f) / lg) : 0 }); } if (bs) blockRow(C, { place: 'brace', sh: shapeOf(m.p.part, faceOf(gb, b.id)), holes: holesOf(gb, b.id), d2: onFace(m.p.part, faceOf(gb, b.id), mul(d, -1)), t: k.tf, mat: bs, F: Pf / 2 }); }
      else if (as) C.R.add('compression', 'claw', EL.compression({ A: a.prof.area, r: a.prof.t / Math.sqrt(12), Lc: 0.65 * apart, fy: as.fy }), -Pf / 2);
      if (!(l > 1)) C.R.open('tensionRupture', 'brace', 'J4-2', 'one-bolt');
    }
  }
  let web = 0;
  if (webs.length) {
    const F = mul(d, Pw), set = new Set(webs.map((q) => q.id)), gw = groupOf(D, b.id, webs[0].id)[0], gg = groupOf(D, gu.id, webs[0].id)[0];
    if (!gw || !gg) C.R.open('boltShear', 'bolts-web', 'J3-1', 'no-bolts');
    else {
      gusset.push(gg); slipRow(C, gw, boltsInPlane(C, gw, { F, P: gw.c }, { from: new Set([b.id]), place: 'bolts-web', at: (id) => (id === b.id ? 'brace' : 'plate-web') }), 0, 'bolts-web'); slipRow(C, gg, boltsInPlane(C, gg, { F, P: gg.c }, { from: set, place: 'bolts-gusset', at: (id) => (id === gu.id ? 'gusset' : 'plate-web') }), 0, 'bolts-gusset');
      const apart = Math.min(...gw.bolts.flatMap((q) => gg.bolts.map((r) => Math.abs(dot(sub(q.at, r.at), d))))), bs = steel(C, b.id, 'brace'); web = holesOut(m.p.part, 'web', holesOf(gw, b.id), d);
      for (const [g, u] of [[gw, mul(d, -1)], [gg, d]]) plateTension(C, { id: webs[0].id, place: 'plate-web', face: 'plate', holes: holesOf(g, webs[0].id), u, force: Pw, share: 1 / webs.length, Lc: 0.65 * apart });
      if (N > 0 && bs) blockRow(C, { place: 'brace', sh: shapeOf(m.p.part, 'web'), holes: holesOf(gw, b.id), d2: onFace(m.p.part, 'web', mul(d, -1)), t: k.tw, mat: bs, F: Pw });
    }
  }
  const out = outs.reduce((s, v) => s + v, 0) + web; memberPull(C, m, N, webs.length ? { out, all: true } : { out, held: 2 * k.bf * k.tf }); if (!gusset.length) return null;
  const all = gusset.flatMap((g) => g.bolts), s = all.map((q) => dot(sub(q.at, m.on(0)), d)), off = all.map((q) => dot(sub(q.at, m.on(0)), across)), mid = (Math.max(...off) + Math.min(...off)) / 2, at = (v) => add(m.on(0), add(mul(d, v), mul(across, mid)));
  return { bolted: gusset[0], whit: { back: at(Math.max(...s)), front: at(Math.min(...s)), half: (Math.max(...off) - Math.min(...off)) / 2, holes: gusset.flatMap((g) => holesOf(g, gu.id)) } };
}

/** The gusset held to the column by two angles, a tab or an end plate: V along the column's face, N square to it (over 0 pulls the gusset away), M in the gusset's plane, all at `mid`. */
function columnSide(C, D, { gu, sup, mid, t3, out, V, N, M }) {
  const c = D.conn, p = D.params, Vv = mul(t3, V), Nv = mul(out, N), F = add(Vv, Nv), n3 = gu.part.frame.v, Mv = mul(n3, M), av = Math.abs(V), tp = gu.prof.t, st = steel(C, gu.id, 'gusset'), onWeb = Math.abs(dot(out, sup.part.frame.u)) > 0.7;
  const push = (lb, pf) => { if (Math.abs(N) < TINY) return; if (sup.prof.kind === 'I' && !onWeb) webForces(C, sup.id, 'support', { P: N, lb, at: mid }); else C.R.open('webPlastic', 'support', 'M 9-45', 'support-web'); };
  const gussetAt = (g) => { if (av > TINY) plateShear(C, { id: gu.id, place: 'gusset-edge', face: 'plate', holes: holesOf(g, gu.id), u: mul(t3, -Math.sign(V)), force: av }); if (st && N > TINY) blockRow(C, { place: 'gusset-edge', sh: shapeOf(gu.part, 'plate', held(D, gu.id)), holes: holesOf(g, gu.id), d2: onFace(gu.part, 'plate', mul(F, -1)), t: tp, mat: st, F: len(F), nonuniform: true }); };
  if (Math.abs(M) > 1000 && p.brTo !== 2) C.R.open('gussetEdges', 'gusset-edge', 'M 13', 'brac-side-moment');
  if (p.brTo === 1) {
    const angles = [C.own('angle1'), C.own('angle2')]; if (angles.some((q) => !q)) return C.R.open('joint', 'angle', '', 'not-built'); const a0 = angles[0].prof, t = a0.t, as = steel(C, angles[0].id, 'angle'), g = groupOf(D, gu.id, angles[0].id)[0];
    if (g) {
      const far = Math.abs(dot(sub(g.c, mid), out)); slipRow(C, g, boltsInPlane(C, g, { F, P: far > 3 * IN + 0.5 ? add(g.c, mul(out, -far)) : g.c }, { from: new Set([gu.id]), place: 'bolts-gusset', at: (id) => (id === gu.id ? 'gusset-edge' : 'angle-gusset-leg') }), 0, 'bolts-gusset'); gussetAt(g);
      const hs = holesOf(g, angles[0].id), f = faceOf(g, angles[0].id); if (av > TINY) plateShear(C, { id: angles[0].id, place: 'angle-gusset-leg', face: f, holes: hs, u: Vv, force: av, share: 0.5 }); if (Math.abs(N) > TINY) plateTension(C, { id: angles[0].id, place: 'angle-gusset-leg', face: f, holes: hs, u: F, force: N, share: 0.5, Lc: 1.2 * far });
    } else {
      const w = weldsOf(D, gu.id, angles[0].id)[0], f = angles[0].part, leg = legOn(angles[0], out), gap = p.brOff || 0, c0 = add(mid, mul(t3, dot(sub(middleOf(f), mid), t3))), q = (h, z) => add(c0, add(mul(out, h), mul(t3, z))), h = f.length / 2, lines = [[q(gap, h), q(leg, h)], [q(leg, h), q(leg, -h)], [q(leg, -h), q(gap, -h)]];
      if (!w) C.R.open('weld', 'weld-angles', 'J2-4', 'not-built'); else { weldRows(C, { ...w, known: Math.abs(w.weld.length - lengthOf(lines)) < 3, sides: 1, lines }, 'weld-angles', { F: mul(F, 0.5), P: mid }, n3, { edge: t }); if (st) C.R.limit('baseThick', 'gusset-edge', 'M 9-7', tp, W.matchThickness({ w: w.size, n: 2, fexx: C.o.fexx, fu: st.fu }) * Math.min(1, worstOf(C, 'weld', 'weld-angles')), { unit: 'mm', least: true, inputs: [['w', w.size, 'mm'], ['F_u', st.fu, 'MPa']] }); }
      if (as && av > TINY) C.R.add('shearYield', 'angle-gusset-leg', EL.grossShear({ A: f.length * t, fy: as.fy }), av / 2);
    }
    for (const a of angles) {
      const gc = groupOf(D, a.id, sup.id)[0]; if (!gc) { C.R.open('boltShear', 'bolts-support', 'J3-1', 'no-bolts'); continue; } const r = boltsInPlane(C, gc, { F: mul(Vv, 0.5), P: gc.c }, { from: new Set([a.id]), place: 'bolts-support', at: (id) => (id === a.id ? 'angle-support-leg' : 'support') }), hs = holesOf(gc, a.id), f = faceOf(gc, a.id); if (r) slipRow(C, gc, r, Math.max(0, N) / 2, 'bolts-support'); C.used.add(gc);
      if (av > TINY) plateShear(C, { id: a.id, place: 'angle-support-leg', face: f, holes: hs, u: mul(Vv, -1), force: av, share: 0.5 });
      if (N > TINY) { const leg = legOn(a, n3), gage = Math.min(...gc.bolts.map((b) => Math.abs(dot(sub(b.at, mid), n3)))) - tp / 2, xs = [...new Set(hs.map((h) => Math.round(h.x)))].sort((q, y) => q - y), s = spacing(xs), pf = pulledFlange(gc, sup.id, D); boltsPulled(C, gc, { Fz: N / 2, Mx: 0, My: 0, Mz: 0 }, r, [{ id: a.id, place: 'angle-support-leg', t, b: gage - t / 2, a: leg - gage, before: s / 2, after: Math.min(xs[0], s / 2), dh: Math.max(...hs.map((h) => h.d)) }, ...(pf ? [pf] : [])], 'bolts-support'); }
    }
    return push(angles[0].part.length);
  }
  if (p.brTo === 2) {
    const tab = C.own('tab'), g = tab && groupOf(D, gu.id, tab.id)[0], w = tab && weldsOf(D, tab.id, sup.id)[0]; if (!g) return C.R.open('boltShear', 'bolts-gusset', 'J3-1', 'no-bolts');
    const P = add(mid, mul(n3, dot(sub(g.c, mid), n3))), a = Math.min(...g.bolts.map((b) => Math.abs(dot(sub(b.at, mid), out)))), e = Math.abs(dot(sub(g.c, mid), out)), hs = holesOf(g, tab.id), ts = steel(C, tab.id, 'tab'), L = tab.part.length; C.say('tab-lap');
    slipRow(C, g, boltsInPlane(C, g, { F, P, M: Mv }, { from: new Set([gu.id]), place: 'bolts-gusset', at: (id) => (id === gu.id ? 'gusset-edge' : 'tab') }), 0, 'bolts-gusset'); gussetAt(g);
    if (av > TINY) plateShear(C, { id: tab.id, place: 'tab', face: 'plate', holes: hs, u: Vv, force: av, nonuniform: true }); if (Math.abs(N) > TINY) plateTension(C, { id: tab.id, place: 'tab', face: 'plate', holes: hs, u: Nv, force: N, Lc: 1.2 * a });
    if (ts) { stemTogether(C, { place: 'tab', t: tab.prof.t, d: L, a: a + Math.abs(M) / Math.max(av, 1), fy: ts.fy, V: av, N }); if (av > TINY && N > TINY) blockRow(C, { place: 'tab', sh: shapeOf(tab.part, 'plate', held(D, tab.id)), holes: hs, d2: onFace(tab.part, 'plate', F), t: tab.prof.t, mat: ts, F: len(F), nonuniform: true }); }
    if (!w || !w.lines.length) return C.R.open('weld', 'weld-support', 'J2-4', w ? 'weld-lines' : 'not-built');
    weldRows(C, w, 'weld-support', { F, P, M: Mv }, out); if (ts && w.size > 0) baseMetal(C, 'tab', 'weld-support', w, tab.prof.t, ts);
    return tabSupport(C, D, { sup, plate: tab, w, m: { away: out }, F, P, V: av, N, R: av * e + Math.abs(M) });
  }
  const pl = C.own('endplate'), g = pl && groupOf(D, pl.id, sup.id)[0], w = pl && weldsOf(D, gu.id, pl.id)[0]; if (!g) return C.R.open('boltShear', 'bolts-support', 'J3-1', 'no-bolts');
  const r = boltsInPlane(C, g, { F: Vv, P: g.c }, { from: new Set([pl.id]), place: 'bolts-support', at: (id) => (id === pl.id ? 'end-plate' : 'support') }), hs = holesOf(g, pl.id), u2 = onFace(pl.part, 'plate', n3), v2 = onFace(pl.part, 'plate', t3), on = (h, q) => (h.x - pl.part.length / 2) * q[0] + h.y * q[1], one = hs.filter((h) => on(h, u2) > 0); if (r) slipRow(C, g, r, Math.max(0, N), 'bolts-support'); C.used.add(g);
  if (av > TINY) plateShear(C, { id: pl.id, place: 'end-plate', face: 'plate', holes: one, u: Vv, force: av, share: 0.5 });
  if (N > TINY) { const gs = hs.map((h) => Math.abs(on(h, u2))), ys = [...new Set(hs.map((h) => Math.round(on(h, v2))))].sort((q, y) => q - y), s = spacing(ys), pf = pulledFlange(g, sup.id, D), across = Math.abs(u2[0]) > 0.7 ? pl.part.length : pl.prof.b, tall = Math.abs(u2[0]) > 0.7 ? pl.prof.b : pl.part.length; boltsPulled(C, g, { Fz: N, Mx: 0, My: 0, Mz: 0 }, r, [{ id: pl.id, place: 'end-plate', t: pl.prof.t, b: Math.min(...gs) - tp / 2, a: across / 2 - Math.max(...gs), before: s / 2, after: Math.min(s / 2, (tall - ys[ys.length - 1] + ys[0]) / 2), dh: Math.max(...hs.map((h) => h.d)) }, ...(pf ? [pf] : [])], 'bolts-support'); }
  if (!w) C.R.open('weld', 'weld-end-plate', 'J2-4', 'not-built'); else { const l = w.weld.length / 4, at = add(add(mid, mul(out, pl.prof.t)), mul(t3, dot(sub(middleOf(pl.part), mid), t3))); weldRows(C, { ...w, known: true, sides: 2, lines: [[sub(at, mul(t3, l)), add(at, mul(t3, l))]] }, 'weld-end-plate', { F, P: at, M: Mv }, out, { ductile: 1.25 }); if (st && w.size > 0) baseMetal(C, 'gusset-edge', 'weld-end-plate', w, tp, st); }
  push(2 * (w ? w.weld.length / 4 : 0));
}
