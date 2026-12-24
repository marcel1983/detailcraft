/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — limit state ids, reasons and symbols */
/**
 * anchor/base.js — a base plate's anchor rods in its concrete and the way its shear goes down: what aisc/kinds.js asks for when the connection's `design.anc` is there. No DOM.
 *
 *   baseHost(C, D) → A        the concrete and the rods, before the plate is worked out: it gives C.o.fc and C.o.a2 where nobody typed them, and A.lugM, the moment the
 *                             lug's push adds to the plate's own (Design Guide 1, 3rd ed., 4.7)
 *   A.finish({ r, P, M, V, H, B, N, fy, tp, uneven })    the rows, once basePlate() has answered (r) or could not (r null)
 *   webStrip({ pts, one, tw, N }) → { mpl, l }            rods between the flanges: the plate bent about the web, over the length a 45° spread from the rods gives
 *
 * The forces of a case have a size and no way: moment and shear are taken both ways and the worse answer of each limit state stays. Who takes the shear is the person's
 * word (anc.shear); friction counts the case's own compression and not the couple's, so it is never more than the guide allows.
 */
import { dot, sub } from '../geom.js';
import { S, rowMaker } from '../aisc/strength.js';
import { boltBoth, boltShear } from '../aisc/bolts.js';
import { boltStress } from '../aisc/materials.js';
import { basePlate } from '../aisc/base.js';
import { materialOf } from '../aisc/materials.js';
import { footOf } from '../conn-base.js';
import { dg1Row } from '../connections.js';
import { allParams } from '../conn-kinds.js';
import { hostOf, anchorOf, common, turned, full } from './host.js';
import { anchorRows, sizeRows, worse } from './group.js';
import { factors } from './code.js';
import { lugRows } from './lug.js';

const FEW = 1;

export function webStrip({ pts, one, tw, N }) {
  let worst = null;
  for (const side of [1, -1]) {
    const on = pts.filter(([, y]) => y * side > 0); if (!on.length) continue;
    const a = Math.max(0, Math.max(...on.map(([, y]) => Math.abs(y))) - tw / 2), sp = on.map(([x]) => [Math.max(-N / 2, x - a), Math.min(N / 2, x + a)]).sort((p, q) => p[0] - q[0]); let up = -Infinity, L = 0;
    for (const [p, q] of sp) { const s = Math.max(p, up); if (q > s) { L += q - s; up = q; } }
    const mpl = L > 0 ? one * on.length * a / L : 0; if (!worst || mpl > worst.mpl) worst = { mpl, l: a, L };
  }
  return worst;
}

export function baseHost(C, D) {
  const anc = D.design.anc, c = D.conn, p = allParams(c), voff = D.parts.get(c.column)?.part.voff || 0, h = hostOf(D.state, c, anc, voff, C.o.fc), g = D.groups.find((q) => q.anchor), F = footOf(D.state, c, voff), lug = anc.shear === 'lug', R = C.R;
  if (!h.why) { if (!C.o.fc) C.o.fc = h.fc; if (!C.o.a2 && h.k) { const plate = D.parts.get(c.id + '.plate'); C.o.a2 = h.k ** 2 * plate.part.length * plate.prof.b; C.say('aci-a2'); } }
  const lugOK = lug && p.lugD > 0, reach = Math.max(0, p.lugD - (p.grout || 0)), arm = lugOK ? (p.grout || 0) + Math.min(reach, 2 * p.lugT) / 2 : 0, way = p.lugTurn === 1 ? 'V' : 'H';   // a lug holds the shear square to its broad face: turned across, the column's strong way
  return { lugM: lugOK && way === 'V' ? Math.abs(C.F.V) * arm : 0, finish };

  function finish({ r, P, M, V, H, B, N, d, bf, tp, fy, uneven, st }) {
    const shear = Math.hypot(V, H), concrete = C.method !== 'ASD';
    if (!g) { R.open('anchorConcrete', 'anchors', '', 'aci-no-rods'); return; }
    const pts = g.bolts.map((b) => { const q = sub(b.at, F.p); return [dot(q, F.v), dot(q, F.u)]; }), n = pts.length, grade = p.grade || g.grade, a = anchorOf(anc, { d: g.d, embed: p.embed, grade });
    if (!concrete) R.open('anchorConcrete', 'anchors', '', 'aci-asd'); else if (h.why || a.why) R.open('anchorConcrete', 'anchors', '', h.why || a.why);
    C.anchor = !h.why && !a.why ? { host: { edges: h.edges, ha: h.ha, from: h.from }, a: { d: a.d, hef: a.hef, kind: a.kind, wide: a.wide }, turn: h.turn, plate: { N, B, round: p.bpRound === 1 }, base: true } : null;
    // each rod's pull, moment one way; the other way it is the mirror's
    let pull = null, comp = null, share = 0; const xs = pts.map(([x]) => x), f = Math.max(...xs), row = (s) => xs.filter((x) => Math.abs(x - s * f) < 1).length;
    if (!r || r.why || (r.T > FEW && uneven)) { if (P < -FEW || M > 1000) R.open('anchorConcrete', 'anchors', '', 'aci-forces'); }
    else if (r.up) { const I = xs.reduce((q, x) => q + x * x, 0); pull = (s) => xs.map((x) => Math.max(0, -P / n + (M > 1000 && I > 0 ? s * M * x / I : 0))); }
    else if (r.T > FEW) { pull = (s) => xs.map((x) => (Math.abs(x - s * f) < 1 ? r.T / row(s) : 0)); comp = { z: f + N / 2 - r.Y / 2, ratio: (r.T + Math.max(0, P)) / r.T }; }
    else pull = () => xs.map(() => 0);

    // the shear
    const byRods = anc.shear === 'rods', slots = p.shbL > p.hole, welded = p.washerWeld > 0 || (anc.tight === true && !slots);   // a rod slides in a slot, whatever was said, until its washer is welded
    if (shear > FEW) {
      if (!anc.shear) R.open('anchorShear', 'anchors', '', 'base-shear');
      else if (anc.shear === 'embed') R.open('anchorShear', 'anchors', 'DG1 4.3.4', 'aci-embedded');
      else if (anc.shear === 'friction') friction();
      else if (anc.shear === 'lug') lugIt();
      else if (!welded) C.say('aci-front'); else if (!(p.washerWeld > 0)) C.say('aci-tight');
    }
    if (slots) { C.say('aci-slots', { mm: { l: (p.shbL - p.hole) / 2 } }); if (byRods && shear > FEW && anc.tight && !welded) R.open('anchorShear', 'anchors', '', 'aci-slots-tight'); }
    const wide = dg1Row(p.rodD)?.hole, held = (byRods && shear > FEW) || P < -FEW || M > 1000;   // J9: a hole much wider than its rod needs a washer that bridges it
    if (held && !p.washers && Math.max(p.hole, p.shbL || 0) > p.rodD + 8) R.open('boltHoles', 'anchors', 'J9', 'rod-washer'); else if (held && !slots && wide && p.hole > wide + 1) R.open('boltHoles', 'anchors', 'J9', 'rod-wide', { mm: { h: p.hole, d: wide } });
    if (byRods && shear > FEW) rodSteel();
    if (!concrete || h.why || a.why) return;
    const base = { ...common(anc, h), ...a, stiff: false, grout: (p.grout || 0) > 0, gone: !byRods, share, barN: anc.barN && full(anc.barN, ['bar', 'legs', 'at', 'top', 'deep', 'fy']), barV: anc.barV && full(anc.barV, ['bar', 'legs', 'long', 'fy']), comp };
    if (anc.barN && !base.barN || anc.barV && !base.barV) R.open('aciBarN', 'concrete', 'ACI 318 17.5.2.1', 'aci-bar-said');
    say();
    const at = pts.map((q) => turned(q, h.turn));
    sizeRows(R, { ...base, rods: at.map(([x, y]) => ({ x, y, N: 0, v: [0, 0] })) });
    if (!pull) return;
    let rows = null, best = null; const ways = (v) => (Math.abs(v) > FEW ? [1, -1] : [1]);
    for (const sm of M > 1000 ? [1, -1] : [1]) for (const sv of byRods ? ways(V) : [1]) for (const sh of byRods ? ways(H) : [1]) {
      const N1 = pull(sm), v = byRods ? shares(sv * V, sh * H) : pts.map(() => [0, 0]), R1 = rowMaker('LRFD'), got = anchorRows(R1, { ...base, rods: at.map(([x, y], i) => ({ x, y, N: N1[i], v: turned(v[i], h.turn) })) }), top = Math.max(0, ...R1.rows.map((q) => q.ratio || 0));
      rows = rows ? worse(rows, R1.rows) : R1.rows; if (!best || top > best.top + 1e-9) best = { top, got };
    }
    R.rows.push(...rows); Object.assign(C.anchor, { boxes: best.got.boxes, hef: best.got.h, runs: best.got.runs, edge: best.got.edge, rods: best.got.rods, top: best.top });

    /** Which rods the shear reaches: all of them when none can slide, else the row that leads (Design Guide 1, 4.3.3). */
    function shares(v, w) { const lead = (k, s) => { const m = Math.max(...pts.map((q) => s * q[k])); return pts.map((q) => (welded || m - s * q[k] < 1 ? 1 : 0)); }, a1 = lead(0, Math.sign(v)), a2 = lead(1, Math.sign(w)), t = (l) => l.reduce((x, y) => x + y, 0); return pts.map((_, i) => [v * a1[i] / t(a1), w * a2[i] / t(a2)]); }
    function rodShear() { return Math.max(...shares(V || 0, H || 0).map((q) => Math.hypot(...q))); }
    function rodSteel() {
      const s0 = boltStress(grade, { d: g.d, thread: C.o.thread }); if (!s0.ok) { R.open('boltShear', 'anchors', 'J3-1', 'bolt-grade', { grade, reason: s0.reason }); return; }
      const s = { ...s0, fnv: s0.fnv ?? (C.o.thread === 'X' ? s0.fnvX : s0.fnvN) }, v = rodShear(), Ab = Math.PI / 4 * g.d ** 2; R.add('boltShear', 'anchors', boltShear({ d: g.d, stress: s, planes: 1 }), v, { note: 'worst-bolt' });
      // washers welded on: the rod bends from the washer to the grout, held at both ends, so half of that is its arm
      const tw = p.washers ? p.washerT || dg1Row(p.rodD)?.washerT || 0 : 0, arm = welded ? (tp + tw / 2) / 2 : 0, T = pull ? Math.max(...pull(1)) : 0, fb = v * arm / (g.d ** 3 / 6), both = boltBoth({ d: g.d, stress: s, frv: v / Ab, method: C.method });
      if (T > FEW || fb > 0) R.add('boltTension', 'anchors', S(both.eq, both.Rn, both.phi, both.omega, [...both.inputs, ...(fb > 0 ? [['\\ell', arm, 'mm'], ['f_{ub}', fb, 'MPa']] : [])]), T + fb * Ab, { note: fb > 0 ? 'aci-rod-bends' : 'worst-bolt' });
    }
    function friction() {
      if (anc.seis) { R.open('baseFriction', 'concrete', 'DG1 4-30', 'friction-seis'); return; }
      if (!(P > FEW)) { R.open('baseFriction', 'concrete', 'DG1 4-30', 'friction-none'); return; }
      if (!concrete) { R.open('baseFriction', 'concrete', 'DG1 4-30', 'aci-asd'); return; }
      const Ac = r && !r.why ? B * Math.min(N, r.Y || N) : 0, slide = S('DG1 4-30', 0.4 * P, 0.65, null, [['\\mu', 0.4, ''], ['P_u', P, 'N']]), cap = S('DG1 4-30', Math.min(0.2 * C.o.fc, 0.8 * 1000 * 0.006894757) * Ac, 0.75, null, [["f'_c", C.o.fc, 'MPa'], ['A_c', Ac, 'mm2']]);
      if (!Ac || !C.o.fc) { R.open('baseFriction', 'concrete', 'DG1 4-30', 'concrete'); return; }
      C.say('friction'); R.add('baseFriction', 'concrete', slide.phi * slide.Rn <= cap.phi * cap.Rn ? slide : cap, shear);
    }
    function lugIt() {
      if (!lugOK) { R.open('lugBear', 'concrete', '', 'lug-none'); return; }
      const v = way === 'V' ? V : H, other = way === 'V' ? H : V; if (Math.abs(other) > FEW) R.open('anchorShear', 'anchors', '', 'lug-way');
      if (Math.abs(v) <= FEW) return; if (!concrete || h.why || a.why) { R.open('lugBear', 'concrete', '', h.why || a.why || 'aci-asd'); return; }
      const mat = materialOf(p.plateGrade || 'A36', { product: 'plate', thickness: p.lugT }); if (!mat.ok) { R.open('material', 'plate', '', 'grade', { grade: p.plateGrade || '', reason: mat.reason }); return; }
      const dir = way === 'V' ? [1, 0] : [0, 1], k = way === 'V' ? 0 : 1, half = k ? B / 2 : N / 2, out = Math.max(...pts.map((q) => Math.abs(q[k]))), wide = way === 'V' ? p.lugW : p.lugW, up = pull && pull(1).some((x) => x > FEW);
      if (Math.abs(Math.sin(2 * h.turn * Math.PI / 180)) > 1e-4) { R.open('lugBreak', 'concrete', 'ACI 318 17.11', 'lug-turned'); return; }
      let rows = null; for (const s of [1, -1]) {
        const R1 = rowMaker('LRFD'); const got = lugRows(R1, { ...common(anc, h), V: v, dir: turned([dir[0] * s, dir[1] * s], h.turn), w: wide, t: p.lugT, deep: p.lugD, grout: p.grout || 0, fy: mat.fy, fu: mat.fu, weld: p.weld, fexx: C.o.fexx, tp, fyp: fy, hef: a.hef, csl: out, anchors: n, pulled: up || way === 'H', P: Math.max(0, P), pull: Math.max(0, -P), nNsa: a.Ase * Math.min(a.fu, 860) * (pull ? pull(1).filter((x) => x > FEW).length : 0), Abp: N * B, lever: 0 });
        if (p.washers && p.washerWeld > 0 && got.A) share = Math.abs(v) * 2 * g.d ** 2 / (got.A + n * 2 * g.d ** 2);   // rods welded to the plate take their part (17.11.1.1.3 and its commentary)
        rows = rows ? worse(rows, R1.rows) : R1.rows; if (got.box) C.anchor.lug = { w: wide, t: p.lugT, dir, edge: got.box.edge, run: got.box.run };
      }
      R.rows.push(...rows);
      if (way === 'H') {   // the lug's push bends the plate about its other axis: the rods beside it hold that
        if (M > 1000 || P < -FEW) R.open('anchorConcrete', 'anchors', 'DG1 4.3.8', 'aci-two-ways');
        else { const w = basePlate({ P, M: Math.abs(v) * arm, N: B, B: N, d: 0.8 * bf / 0.95, bf: 0.95 * d / 0.8, tf: 0, hss: null, f: out, fc: C.o.fc, A2: C.o.a2, method: C.method }); if (w.why) R.open('anchorConcrete', 'anchors', 'DG1 4', w.why); else { const ys = pts.map((q) => q[1]), m = ys.filter((y) => Math.abs(y - out) < 1).length; if (w.T > FEW) { pull = (s) => ys.map((y) => (Math.abs(y - out) < 1 ? w.T / m : 0)); comp = null; } if (w.mpl > 0) R.add('plateBending', 'plate', S('DG1 4-14', fy * tp * tp / 4, 0.9, 1.67, [['F_y', fy, 'MPa'], ['t_p', tp, 'mm'], ['l', w.l, 'mm']]), w.mpl, { unit: 'Nmm/mm' }); } }
      }
    }
    function say() {
      C.say('aci-confirm'); if (h.from === 'typed') C.say('aci-typed'); if (h.none.length) C.say('aci-no-edge', { text: h.none.map((k) => k[0] + (k[1] === 'p' ? '+' : '−')).join(', ') });
      if (!anc.un) C.say('aci-cracked'); if (!h.saidCover) C.say('aci-cover', { mm: { c: h.cover } }); if (anc.barN || anc.barV) C.say('aci-bars'); if (anc.wash) C.say('aci-washer'); if (anc.seis) C.say('aci-seis-confirm');
      if (anc.end === 'post') C.say('aci-post', { text: anc.post?.name || '' }); if (a.kind === 'hook') C.say('aci-hook');
    }
  }
}

