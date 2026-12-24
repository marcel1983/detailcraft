/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/plates.js — treads, what holds them, and the deck of the landings with its stiffeners, by hand methods, to ANSI/AISC 360-22 and AISC Design Guide 34. No DOM. N, mm, MPa.
 *
 *   checkPlates(cx)       cx: see members.js; cx.brace what a tread has to hold for its stringers
 *   strip({ w, wLive, P, L }) → { M, V }                a piece from side to side: spread load w (N/mm) or that of the weight with one load P
 *   treadSegs(part, kind) → the sheet of a folded tread or a pan as section.js bentPlate takes it
 *   DECK_SAG              deflection of a deck over 1, 2, 3 or more bays, the worst of them loaded: × w L^4 / EI
 */
import { S as strength, E, YIELD } from '../aisc/strength.js';
import { elastic, elasticLimit, line as weldLine } from '../aisc/weldgroup.js';
import { boltStress } from '../aisc/materials.js';
import * as B from '../aisc/bolts.js';
import * as X from './section.js';
import { treadHeld } from './model.js';
import { handPairs } from './loads.js';

export const DECK_SAG = [5 / 384, 0.0092, 0.0099], THIN = 4.5;   // mm: under this a pan is cold-formed steel (AISI S100)
const R2 = Math.SQRT1_2;
export const flatBar = (b, t, fy) => strength('F11-1', Math.min(fy * b * t * t / 4, 1.5 * fy * b * t * t / 6), ...YIELD, [['F_y', fy, 'MPa'], ['b', b, 'mm'], ['t', t, 'mm']]);
/** The worst of: weight and spread live load; weight and the single load (in the middle for the bending, at the end for the shear). dead, live: N/mm. */
export function strip({ dead, live, P, L, pairs }) {
  let M = 0, V = 0, by = null; for (const [d, l] of pairs) for (const [w, p, k] of [[d * dead + l * live, 0, 'spread'], [d * dead, l * P, 'point']]) { const m = w * L * L / 8 + p * L / 4; if (m > M) { M = m; by = k; } V = Math.max(V, w * L / 2 + p); }
  return { M, V, by };
}
export function treadSegs(part, kind) {
  const at = (part.bends || []).map((q) => q.at), cut = [0, ...at, part.length], w = cut.slice(1).map((v, i) => v - cut[i]);
  if (kind === 'folded') return w.map((v, i) => ({ w: v, dir: i ? 'down' : 'flat' }));
  if (w.length === 3 && w[0] < w[1]) return [{ w: w[0], dir: 'down' }, { w: w[1], dir: 'flat' }, { w: w[2], dir: 'up' }];
  return w.map((v, i) => ({ w: v, dir: i === 1 ? 'up' : 'flat' }));
}
/** A weld of two lines on both faces of a plate, or of one. l along x; out of the plane: z. */
const twoLines = (l, t, w, one = false) => (one ? [{ a: [-l / 2, 0], b: [l / 2, 0], w, n: 1 }] : [-1, 1].map((s) => ({ a: [-l / 2, s * t / 2], b: [l / 2, s * t / 2], w, n: 1 })));

export function checkPlates(cx) {
  const { rec, G, set, F, sol, fam, profileOf, steelOf, assume } = cx, pairs = handPairs(set.method), parts = new Map(G.parts.map((p) => [p.key, p])), Z = G.Z, tr = rec.tread, W = rec.width, La = rec.land;
  const weldOf = (a, b) => G.welds.find((w) => w.between.includes(a) && w.between.includes(b)), span = Z.two ? W + 2 * Z.inner : W;
  /** What the frame has every tread of a flight carry in its own plane: the greatest of each. */
  const plane = new Map(); sol.sets.forEach((_, i) => { for (const q of sol.treadEnds(i)) { const f = q.key.split('tread')[0], w = plane.get(f) || { N: 0, V: 0, M: 0 }; for (const k in w) w[k] = Math.max(w[k], q[k]); plane.set(f, w); } });
  for (const f of G.flights) {
    const steps = G.steps.filter((s) => s.flight === f.id), load = F.loads.flights.find((q) => q.n === f.n); if (!steps.length || !load) continue;
    const st = steps.filter((s) => !s.level).reduce((a, b) => (!a || b.back - b.front > a.back - a.front ? b : a), null) || steps[0], lv = steps.filter((s) => s.level && s.back - s.front > (st.back - st.front) + 1);
    for (const s of [st, ...lv]) tread(f, s, load);
  }
  for (const l of G.landings) landing(l);

  function tread(f, s, load) {
    const part = parts.get(s.key), who = { what: 'tread', n: f.n, side: s.j }, d = s.back - s.front, held = treadHeld(G, s.key), T = fam.of('treads'), J = fam.of('treadJoints'); if (!part) return;
    const q = strip({ dead: load.dead / 1000 * d, live: set.q / 1000 * d, P: set.P * 1000, L: span, pairs });
    if (part.bought) { T.look(who, (Q) => Q.open('tread', 'grating', '', 'maker')); }
    else {
      const p = profileOf(part.profileName), mat = steelOf(p, part.material), t = p.t, thin = tr.kind === 'pan' && t < THIN;
      if (tr.kind === 'pan') T.look(who, (Q) => { Q.open('tread', 'concrete', '', 'fill'); if (thin) Q.open('tread', 'pan', '', 'thin'); });
      if (!mat) T.look(who, (Q) => Q.open('grade', 'steel', '', 'grade', { grade: part.material }));
      else if (!thin && Z.two) T.look(who, (Q) => {
        const bent = part.bends?.length ? X.bentPlate(treadSegs(part, tr.kind), t, mat) : null, s1 = bent ? bent.mn(true) : flatBar(d, t, mat.fy), I = bent ? bent.I : d * t ** 3 / 12;
        Q.add('bend', 'tread', s1, q.M, { unit: 'Nmm', vars: { load: q.by } });
        const spread = 5 * set.q / 1000 * d * span ** 4 / (384 * E * I), single = set.P * 1000 * span ** 3 / (48 * E * I); Q.limit('sag', 'live', 'DG34 Table 3-6', Math.max(spread, single), span / set.dTread, { unit: 'mm', vars: { load: single > spread ? 'point' : 'spread' }, inputs: [['L', span, 'mm'], ['L/', set.dTread, ''], ['I', I, '']] });
      }, { fix: 'tread.t', part: s.key });
      if (!bentOf(part)) assume.add('tread-flat'); assume.add('tread-simple'); assume.add('sag-point');
    }
    if (held === 'stub') { stub(f, s, part, who, load, d); return; }
    // ---- its joints ----
    const P0 = plane.get(f.id) || { N: 0, V: 0, M: 0 }, side = f.id + 'stringer' + (Z.two ? 'L' : 'C'), pc = G.welds.find((w) => w.between.includes(s.key) && w.where === 'treads to stringers'), host = f.pieces.find((o) => o.side === 'L' && (s.front + s.back) / 2 >= o.from - 1 && (s.front + s.back) / 2 <= o.to + 1)?.key || side;
    const Sp = Z.p, smat = steelOf(Sp, rec.material), SS = smat ? X.sectionFor(Sp, smat) : null, e = !SS?.kind ? 0 : SS.kind === 'C' ? (rec.toes === 'in' ? SS.eo + SS.tw / 2 : Math.abs(SS.eo - SS.tw / 2)) : (SS.kind === 'I' ? SS.tw : Z.sw) / 2;
    const lim = elasticLimit(set.fexx), put = (Q, place, segs, F0, t, fu) => { const g = elastic(segs, F0); if (!g) return void Q.open('weld', place, 'J2-4', 'number'); const w = segs[0].w, inp = [['w', w, 'mm'], ['l', g.length, 'mm'], ...Object.entries(F0).filter(([, v]) => Math.abs(v) > 1e-6).map(([k, v]) => [k.replace('F', 'P'), v, k[0] === 'F' ? 'N' : 'Nmm'])]; Q.add('weld', place, { ...lim, inputs: [...lim.inputs, ...inp] }, g.most, { unit: 'MPa' }); if (t) Q.add('metal', place, strength('J4-4', 0.6 * fu, 0.75, 2, [['F_u', fu, 'MPa'], ['t', t, 'mm']]), g.most * w * R2 * segs.length / t, { unit: 'MPa' }); };
    if (pc) {
      const p = profileOf(part.profileName), mat = steelOf(p, part.material), t = p?.t || tr.t, m = q.V * e + (cx.brace.get(f.n) || 0); if (!mat) return;
      J.look(who, (Q) => { put(Q, 'tread', twoLines(pc.length, t, pc.size), { Fy: q.V, Fz: P0.N, Fx: P0.V, Mx: m, My: P0.M }, t, mat.fu); const s0 = flatBar(pc.length, t, mat.fy); Q.add('bend', 'treadEnd', s0, m, { unit: 'Nmm', vars: { fix: 'tread.t' } }); }, { part: s.key });
    } else if (held === 'angle') {
      const a = parts.get(s.key + 'a') || parts.get(s.key + 'aR'), pa = a && profileOf(a.profileName), ma = pa && steelOf(pa, a.material), w = a && weldOf(host, a.key) || G.welds.find((o) => a && o.between.includes(a.key) && o.where === 'carrier angle to stringer'); if (!ma || pa.kind !== 'L') { J.look(who, (Q) => Q.open('grade', 'angle', '', 'grade', { grade: a?.material || '' })); return; }
      const l = a.length, h = pa.h || pa.b, b = pa.b;
      J.look(who, (Q) => {
        Q.add('bend', 'leg', flatBar(l, pa.t, ma.fy), q.V * (b - pa.t) / 2, { unit: 'Nmm', vars: { fix: 'tread.angle' } });
        if (w) put(Q, 'angle', [-1, 1].map((k) => ({ a: [-l / 2, k * h / 2], b: [l / 2, k * h / 2], w: w.size, n: 1 })), { Fy: q.V, Mx: q.V * b / 2 }, null); else Q.open('weld', 'angle', 'J2-4', 'no-joint');
        const w2 = weldOf(a.key, s.key); if (w2) put(Q, 'treadAngle', twoLines(l, 0, w2.size, true), { Fz: P0.N, Fx: P0.V, My: P0.M }, null);
      }, { part: s.key });
    } else if (held === 'bolt' || held === 'grating') {
      const own = parts.get(s.key + 'n') || null, all = steps0(f).length * 2, bolts = G.bolts.length && G.steps.length ? Math.max(1, Math.round(boltsAt(f, s))) : 0, mw = steelOf(Z.p, rec.material); void all;
      if (!bolts) { J.look(who, (Q) => Q.open('bolt', 'tread', '', held === 'grating' ? 'maker' : 'no-joint')); return; }
      const bs = boltStress('A325', { d: tr.bolt, thread: 'N' });
      J.look(who, (Q) => {
        if (!bs.ok) return void Q.open('bolt', 'tread', 'J3-1', 'bolt', { d: tr.bolt });
        const V = q.V / bolts, sh = B.boltShear({ d: tr.bolt, stress: { ...bs, fnv: bs.fnvN }, planes: 1 }); Q.add('bolt', 'shear', sh, V, { vars: { fix: 'tread.bolt' } }); if (mw && Z.kind !== 'RHS') Q.add('bearing', 'web', B.bearing({ d: tr.bolt, t: Z.tw, fu: mw.fu }), V);
        if (own) {
          const po = profileOf(own.profileName), mo = steelOf(po, own.material); if (!mo) return void Q.open('grade', 'endPlate', '', 'grade', { grade: own.material });
          const lc = po.b / 2 - (tr.bolt + 2) / 2, xs = (own.holes || []).map((h) => h.x), gap = xs.length > 1 ? Math.max(...xs) - Math.min(...xs) : 0, T = gap ? P0.M / gap + P0.N / bolts : P0.N / bolts + (P0.M ? Infinity : 0);
          Q.add('bearing', 'endPlate', B.bearing({ d: tr.bolt, t: po.t, fu: mo.fu }), V, { vars: { fix: 'tread.t' } }); Q.add('tear', 'endPlate', B.tearout({ lc, t: po.t, fu: mo.fu }), V, { vars: { fix: 'tread.t' } });
          if (T > 1) { Q.add('bolt', 'tension', B.boltBoth({ d: tr.bolt, stress: { ...bs, fnv: bs.fnvN }, frv: V / B.area(tr.bolt), method: set.method, Fnv: bs.fnvN }), T, { vars: { fix: 'tread.bolt' } }); Q.add('bend', 'endPlate', flatBar(Math.min(po.b, 2 * po.b / 2 + tr.bolt), po.t, mo.fy), T * po.b / 2, { unit: 'Nmm', vars: { fix: 'tread.t' } }); }
          const w = weldOf(s.key, own.key); if (w) Q.add('weld', 'endPlate', weldLine({ length: w.length, w: w.size, fexx: set.fexx, angle: 0 }), q.V); else Q.open('weld', 'endPlate', 'J2-4', 'no-joint');
        } else Q.open('bolt', 'gratingEnd', '', 'maker');
      }, { part: s.key });
    } else J.look(who, (Q) => Q.open('weld', 'tread', '', 'no-joint'));
  }
  function steps0(f) { return G.steps.filter((s) => s.flight === f.id); }
  /** Bolts at one end of a tread: those of the flight, shared out over its treads. */
  function boltsAt(f, s) { const own = parts.get(s.key + 'n'); if (own) return (own.holes || []).length; const host = f.pieces.filter((p) => p.side === 'L').map((p) => parts.get(p.key)); return host.reduce((a, h) => a + (h?.holes || []).filter((q) => q.tread === s.j).length, 0); }
  function bentOf(p) { return p.bends?.length > 0; }

  /** A tread on a bearer over a stub, on a central stringer: loaded on one half. */
  function stub(f, s, part, who, load, d) {
    const T = fam.of('treads'), J = fam.of('treadJoints'), sp = parts.get(s.key + 's'), be = parts.get(s.key + 'b'), ps = sp && profileOf(sp.profileName), pb = be && profileOf(be.profileName), ms = ps && steelOf(ps, sp.material), mb = pb && steelOf(pb, be.material); if (!ms || !mb) return void T.look(who, (Q) => Q.open('grade', 'steel', '', 'grade', { grade: (sp || be)?.material || '' }));
    const a = W / 2 - ps.width / 2, dead = load.dead / 1000 * d, live = set.q / 1000 * d, end = Math.max(...pairs.flatMap(([x, y]) => [(x * dead + y * live) * a * a / 2, x * dead * a * a / 2 + y * set.P * 1000 * a])), tilt = Math.max(...pairs.map(([, y]) => y * Math.max(live * W * W / 8, set.P * 1000 * W / 2))), down = Math.max(...pairs.flatMap(([x, y]) => [(x * dead + y * live) * W, x * dead * W + y * set.P * 1000]));
    T.look(who, (Q) => {
      if (pb.kind !== 'L') Q.open('bend', 'bearer', '', 'section', { name: be.profileName }); else { const g = X.angleLeg(pb, mb, 'press'); Q.add('bend', 'bearer', g.s, end, { unit: 'Nmm', vars: { fix: 'tread.angle' } }); Q.limit('sag', 'bearer', 'DG34 Table 3-6', live * a ** 4 / (8 * E * g.I), 2 * a / set.dTread, { unit: 'mm', inputs: [['L', a, 'mm'], ['I', g.I, '']], vars: { fix: 'tread.angle' } }); }
      const SS = X.sectionFor(ps, ms), b = SS.kind && X.bend(SS, 'x'); if (b) Q.add('bend', 'stub', b, tilt, { unit: 'Nmm', vars: { fix: 'tread.stub' } }); else Q.open('bend', 'stub', '', 'section', { name: sp.profileName });
      Q.open('bend', 'tread', '', 'tread-stub'); Q.open('wall', 'stub', 'K1', 'stub-wall');
    }, { part: s.key });
    const w = G.welds.find((q) => q.between.includes(sp.key) && q.allRound), w2 = weldOf(sp.key, be.key);
    J.look(who, (Q) => { if (w) { const g = elastic(ring(ps.width, ps.depth, w.size), { Fz: down, Mx: tilt }), l = elasticLimit(set.fexx); Q.add('weld', 'stub', { ...l, inputs: [...l.inputs, ['w', w.size, 'mm'], ['Pz', down, 'N'], ['Mx', tilt, 'Nmm']] }, g.most, { unit: 'MPa', vars: { fix: 'tread.stub' } }); } if (w2) { const g = elastic([-1, 1].map((k) => ({ a: [k * ps.width / 2, -ps.depth / 2], b: [k * ps.width / 2, ps.depth / 2], w: w2.size, n: 1 })), { Fz: down, My: tilt }), l = elasticLimit(set.fexx); Q.add('weld', 'bearer', { ...l, inputs: [...l.inputs, ['w', w2.size, 'mm'], ['Pz', down, 'N'], ['My', tilt, 'Nmm']] }, g.most, { unit: 'MPa', vars: { fix: 'tread.stub' } }); } }, { part: s.key });
    assume.add('tread-half');
  }

  function landing(l) {
    const D = fam.of('decks'), T = fam.of('stiffeners'), load = F.loads.landings.find((q) => q.n === l.n), who = { what: 'landing', n: l.n }, bay = l.bay; if (!load || !bay) return;
    const cover = G.parts.find((p) => p.key === l.id + 'cover1'), stiffs = G.parts.filter((p) => p.key.startsWith(l.id + 'stiff')), dead = load.dead / 1000, live = set.qLand / 1000, sp = bay.sp;
    if (La.deck === 'grating') D.look(who, (Q) => Q.open('deck', 'grating', '', 'maker'));
    else if (La.deck === 'pan' && La.t < THIN) D.look(who, (Q) => { Q.open('deck', 'pan', '', 'thin'); Q.open('deck', 'concrete', '', 'fill'); });
    else if (cover) {
      const p = profileOf(cover.profileName), mat = steelOf(p, cover.material);
      D.look(who, (Q) => {
        if (!mat) return void Q.open('grade', 'steel', '', 'grade', { grade: cover.material }); if (La.deck === 'pan') Q.open('deck', 'concrete', '', 'fill');
        const one = strip({ dead, live, P: 0, L: sp, pairs }), wide = Math.min(sp, bay.span), pt = Math.max(...pairs.map(([x, y]) => x * dead * wide * sp * sp / 8 + y * set.PLand * 1000 * sp / 4)), n = Math.max(1, Math.round(Math.min(La.panel, bay.across ? load.V : load.D) / sp));
        if (one.M * wide >= pt) Q.add('bend', 'deck', flatBar(wide, p.t, mat.fy), one.M * wide, { unit: 'Nmm', vars: { load: 'spread' } }); else Q.add('bend', 'deck', flatBar(wide, p.t, mat.fy), pt, { unit: 'Nmm', vars: { load: 'point' } });
        Q.limit('sag', 'live', 'DG34 Table 3-6', DECK_SAG[Math.min(2, n - 1)] * live * sp ** 4 / (E * p.t ** 3 / 12), sp / set.dLive, { unit: 'mm', inputs: [['L', sp, 'mm'], ['L/', set.dLive, ''], ['n', n, '']] }); assume.add('deck-strip');
      }, { fix: 'land.t', part: cover.key });
    }
    if (stiffs.length) {
      const q0 = stiffs.reduce((a, b) => (b.length > a.length ? b : a)), p = profileOf(q0.profileName), mat = steelOf(p, q0.material), L = q0.length, q = strip({ dead: dead * sp, live: live * sp, P: set.PLand * 1000, L, pairs });
      T.look({ what: 'stiff', n: l.n }, (Q) => {
        if (!mat) return void Q.open('grade', 'steel', '', 'grade', { grade: q0.material }); const S = X.sectionFor(p, mat); if (!S.kind) return void Q.open('section', 'member', '', 'section', { name: q0.profileName });
        const g = p.kind === 'L' ? X.angleLeg(p, mat) : null, s = g ? g.s : X.bend(S, 'x', { Lb: 0 }), I = g ? g.I : S.x.I; if (!s) return void Q.open('bend', 'strong', '', 'slender-flange');
        Q.add('bend', 'strong', s, q.M, { unit: 'Nmm', vars: { load: q.by } }); const v = X.shear(S, 'z'); if (v) Q.add('shear', 'strong', v, q.V);
        const sag = (w) => 5 * w * L ** 4 / (384 * E * I); Q.limit('sag', 'live', 'DG34 Table 3-6', sag(live * sp), L / set.dLive, { unit: 'mm', inputs: [['L', L, 'mm'], ['L/', set.dLive, '']] }); Q.limit('sag', 'total', 'DG34 Table 3-6', sag((live + dead) * sp), L / set.dTotal, { unit: 'mm', inputs: [['L', L, 'mm'], ['L/', set.dTotal, '']] });
        const w = G.welds.find((o) => o.where === 'landing stiffener to beam' && o.between.includes(q0.key)); if (w) Q.add('weld', 'stiff', weldLine({ length: w.length, w: w.size, fexx: set.fexx }), q.V); else Q.open('weld', 'stiff', 'J2-4', 'no-joint'); assume.add('deck-holds');
      }, { fix: 'land.stiff', part: q0.key });
    }
  }
}
/** The weld round a tube, by its sides. */
export const ring = (b, h, w) => [{ a: [-b / 2, -h / 2], b: [b / 2, -h / 2] }, { a: [b / 2, -h / 2], b: [b / 2, h / 2] }, { a: [b / 2, h / 2], b: [-b / 2, h / 2] }, { a: [-b / 2, h / 2], b: [-b / 2, -h / 2] }].map((s) => ({ ...s, w, n: 1 }));
