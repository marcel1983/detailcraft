/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/members.js — the members of a stair (stringers, landing beams, posts, braces, hangers, brackets) with the forces of its frame, to ANSI/AISC 360-22. No DOM. N, mm, MPa.
 *
 *   checkMembers(cx)      cx = { rec, G, set, F (model.js), sol (solve.js), fam (family.js), profileOf, steelOf(profile, material), assume, tw }  adds the rows; sets cx.brace: Map stringer's
 *                         flight → what each tread must hold { m (N·mm) }, for plates.js
 *   ladder({ S, Mr, L, n, width, tread: { t, d }, method })  → { ok, need, has, Mbr, inputs }      treads as point torsional braces of two stringers, App. 6, 6.3.2a
 *   interact({ N, Mx, My, Pc, Mcx, Mcy }) → { eq, v }                                              H1-1a, H1-1b
 *   kinkForce(M, ho, deg) → what each flange pushes square to itself where a stringer bends
 */
import { S as strength, E, available, SHEAR } from '../aisc/strength.js';
import * as X from './section.js';
import { axialCounts, torsionStress, MOST } from '../frame/frame-status.js';
import { treadHeld } from './model.js';

const R = Math.PI / 180;
export const kinkForce = (M, ho, deg) => 2 * Math.abs(M) / ho * Math.sin(Math.abs(deg) * R / 2);
export function interact({ N, Mx, My, Pc, Mcx, Mcy }) { const p = Math.abs(N) / Pc, b = Math.abs(Mx) / Mcx + Math.abs(My) / Mcy; return p >= 0.2 ? { eq: 'H1-1a', v: p + 8 / 9 * b } : { eq: 'H1-1b', v: p / 2 + b }; }

export function ladder({ S, Mr, L, n, width, tread, method, step }) {
  const Ib = tread.d * tread.t ** 3 / 12, bTb = 6 * E * Ib / width, Iy = S.y.I, k = method === 'ASD' ? 3 : 1 / 0.75;
  const need0 = k * 3.6 * L / (n * E * Iy) * Mr ** 2, sec = 3.3 * E / S.ho * (1.5 * S.ho * S.tw ** 3 / 12), need = sec > need0 ? need0 / (1 - need0 / sec) : Infinity;
  const Mbr = Math.max(0.02 * Mr, 3.6 * L / (n * E * Iy) * Mr ** 2 * step / (500 * S.ho));
  return { ok: bTb >= need, need, has: bTb, Mbr, inputs: [['M_r', Mr, 'Nmm'], ['L', L, 'mm'], ['n', n, ''], ['I_{yeff}', Iy, ''], ['\\beta_T', need0, ''], ['\\beta_{sec}', sec, ''], ['\\beta_{Tb}', bTb, '']] };
}

/** Is a push without a check of account? Over 1 % of what yields the section, or 5 % of what buckles it whole about its weak axis (frame/frame-status.js). */
const pushes = (S, N, L) => N > 0 && (axialCounts(N, S.A, S.fy) || N / (0.877 * Math.PI ** 2 * E / (L / Math.min(S.x.r, S.y.r)) ** 2 * S.A) > MOST.compression);
/** And a twist: its shear stress over a fifth of 0.6 Fy. */
const twists = (S, T) => torsionStress(S.kind === 'RHS' ? { kind: 'RHS', h: S.H, b: S.B, t: S.t } : S.kind === 'CHS' ? { kind: 'CHS', D: S.D } : { kind: S.kind, tf: S.tf || S.t || 0, tw: S.tw || 0 }, S.J, T) > MOST.torsion * 0.6 * S.fy;

const slice = (st, a, b) => st.filter((q) => q.s >= a - 1 && q.s <= b + 1);

export function checkMembers(cx) {
  const { F, sol, fam, set, profileOf, steelOf, assume } = cx, m = set.method; cx.brace = new Map();
  for (const ch of F.chains) {
    const p = profileOf(ch.part.profileName), mat = steelOf(p, ch.part.material), family = { stringer: 'stringers', beam: 'beams', post: 'posts', brace: 'braces', hanger: 'hangers', arm: 'brackets', strut: 'brackets' }[ch.kind], FM = fam.of(family), who = ch.name;
    const fix = { stringer: 'stringer', beam: 'land.beam', post: 'hold.post', brace: 'hold.braceSec', hanger: 'hold.hanger', arm: 'hold.bracket', strut: 'hold.bracket' }[ch.kind];
    if (!mat) { FM.look(who, (Q) => Q.open('grade', 'steel', '', 'grade', { grade: ch.part.material }), { part: ch.key }); continue; }
    const S = X.sectionFor(p, mat); if (!S.kind) { FM.look(who, (Q) => Q.open('section', 'member', '', 'section', { name: ch.part.profileName })); continue; }
    FM.look(who, (Q) => member(cx, ch, S, p, Q), { fix, part: ch.key });
  }
  assume.add('pins'); assume.add('cb'); assume.add('second'); void m;

  function member(c, ch, S, p, Q) {
    const stations = sol.sets.map((q, i) => sol.at(ch, i)), say = (i) => ({ set: sol.sets[i].id }), cap = (s) => (s ? available(set.method, s) : NaN);
    /** The set and the station where fn is greatest. */
    const worst = (fn, a = -Infinity, b = Infinity) => { let v = 0, at = null, k = 0; stations.forEach((st, i) => { for (const q of slice(st, a, b)) { const x = fn(q); if (x > v) { v = x; at = q; k = i; } } }); return { v, at, k }; };
    if (ch.kind === 'brace') { const w = worst((q) => Math.abs(q.N)); assume.add('brace'); Q.add('tens', 'gross', X.tense(S), w.v, { vars: say(w.k) }); return; }
    if (ch.kind === 'hanger') { const w = worst((q) => q.N), c0 = worst((q) => -q.N); Q.add('tens', 'thread', X.thread(S), w.v, { vars: say(w.k) }); if (c0.v > 50) Q.open('comp', 'member', '', 'rod-pushed', { main: axialCounts(c0.v, S.A, S.fy) }); return; }
    if (ch.kind === 'strut') { const w = worst((q) => -q.N), s = X.compress(S, { Lx: ch.len }); if (s) Q.add('comp', 'member', s, w.v, { vars: say(w.k) }); else Q.open('comp', 'member', 'E7', 'slender', { main: pushes(S, w.v, ch.len) }); return; }
    // the spans: from one place that carries it to the next
    const spans = sol.sag(ch).filter((q) => q.len > 5);
    if (ch.kind === 'arm' && spans.length) { spans.length = 0; spans.push({ len: ch.len, a: 0, b: ch.len }); }
    let shearDone = false;
    for (const sp of spans) {
      const M = worst((q) => Math.abs(q.My), sp.a, sp.b), all = sp.len; let Lb = all, Ly = all;
      if (ch.kind === 'beam') { const bay = ch.land.bay, carries = bay && (bay.across ? 'NF' : 'LR').includes(who(ch)); if (carries) { Lb = Ly = Math.min(all, bay.sp); assume.add('stiff-hold'); } }
      if (ch.kind === 'stringer' && S.kind !== 'RHS' && S.kind !== 'CHS' && c.G.Z.two) {
        const B = braced(c, ch, S, M.v, sp); if (B) { Lb = B.Lb; Ly = B.Lb; Q.limit('hold', 'treads', 'A-6-10', B.has, B.need, { least: true, unit: 'Nmm', inputs: B.inputs, vars: say(M.k) }); } else assume.add('unheld');
      }
      const bx = X.bend(S, 'x', { Lb }), by = X.bend(S, 'y'), pc = X.compress(S, { Lx: all, Ly, Lz: Ly }), pt = X.tense(S);
      if (!bx) { Q.open('bend', 'strong', S.kind === 'C' ? 'F3' : '', 'slender-flange'); continue; }
      Q.add('bend', 'strong', bx, M.v, { unit: 'Nmm', vars: { ...say(M.k), Lb } });
      const W = worst((q) => Math.abs(q.Mz), sp.a, sp.b); if (W.v > 1e4 && by) Q.add('bend', 'weak', by, W.v, { unit: 'Nmm', vars: say(W.k) });
      if (!pc) { Q.open('comp', 'member', 'E7', 'slender', { main: pushes(S, worst((q) => -q.N, sp.a, sp.b).v, Math.max(all, Ly)) }); }
      else {
        const C = worst((q) => -q.N, sp.a, sp.b); if (C.v > 100) Q.add('comp', 'member', pc, C.v, { vars: say(C.k) });
        const Mcx = cap(bx), Mcy = cap(by), v = (q) => interact({ N: q.N, Mx: q.My, My: q.Mz, Pc: cap(q.N < 0 ? pc : pt), Mcx, Mcy }), H = worst((q) => v(q).v, sp.a, sp.b);
        if (H.at) { const r = v(H.at); Q.limit('comb', 'member', r.eq, r.v, 1, { inputs: [['P_r', H.at.N, 'N'], ['M_{rx}', H.at.My, 'Nmm'], ['M_{ry}', H.at.Mz, 'Nmm'], ['P_c', cap(H.at.N < 0 ? pc : pt), 'N'], ['M_{cx}', Mcx, 'Nmm'], ['M_{cy}', Mcy, 'Nmm']], vars: say(H.k) }); }
        twisted(c, ch, S, Q, { sp, worst, say, cap, v, Lb });
      }
      if (ch.kind === 'stringer' || ch.kind === 'beam') { const n = set.dLive, t = set.dTotal; if (sp.plan > 300 || sp.rise > 300) { const L = Math.max(sp.plan, 1); Q.limit('sag', 'live', 'DG34 Table 3-6', sp.live, L / n, { unit: 'mm', inputs: [['L', L, 'mm'], ['L/', n, '']] }); Q.limit('sag', 'total', 'DG34 Table 3-6', sp.total, L / t, { unit: 'mm', inputs: [['L', L, 'mm'], ['L/', t, '']] }); } }
      if (!shearDone) { shearDone = true; const V = worst((q) => Math.abs(q.Vz)), U = worst((q) => Math.abs(q.Vy)), s = X.shear(S, 'z'), s2 = X.shear(S, 'y'); if (s) Q.add('shear', 'strong', s, V.v, { vars: say(V.k) }); if (s2 && U.v > 100) Q.add('shear', 'weak', s2, U.v, { vars: say(U.k) }); }
    }
    if (ch.kind === 'stringer') kinks(c, ch, S, Q, { stations, say });
    if (ch.kind === 'post') seat(c, ch, Q, worst((q) => -q.N), say);
  }
  function who(ch) { return ch.name.side; }

  /** Is a stringer held sideways by the treads welded to it and to the other one? */
  function braced(c, ch, S, Mr, sp) {
    const { G, rec } = c, mine = G.steps.filter((s) => ch.flights.some((n) => G.flights.find((f) => f.id === s.flight).n === n)), held = mine.filter((s) => treadHeld(G, s.key) === 'weld'); if (!held.length || rec.tread.kind === 'grating') return null;
    const f = G.flights.find((q) => q.n === ch.flights[0]), cos = Math.cos(f.angle * R), step = G.going / cos, n = Math.max(1, Math.floor(sp.len / step) - 1), d = Math.max(60, G.going - rec.tread.nosing);
    if (S.kind === 'PL') { S = { ...S, ho: S.d, tw: S.t }; }
    const q = ladder({ S, Mr, L: sp.len, n, width: rec.width + (S.kind === 'PL' ? S.t : 0), tread: { t: rec.tread.t, d }, method: set.method, step }); if (!q.ok || held.length < mine.length - 2) return null;
    // level pieces at a landing are held no closer than what lies between them
    const longest = Math.max(step, ...ch.lines.filter((l) => l.piece.key !== l.flight.id + 'stringer' + l.side).map((l) => Math.min(l.len, rec.land.stiffAt + step)));
    c.brace.set(f.n, Math.max(c.brace.get(f.n) || 0, q.Mbr)); assume.add('treads-hold'); return { ...q, Lb: longest };
  }

  /** What twists it: the treads reach a channel beside its shear center; a central stringer is loaded on one side. */
  function twisted(c, ch, S, Q, { sp, worst, say, cap, v, Lb }) {
    const T = worst((q) => Math.abs(q.T), sp.a, sp.b);
    if (S.kind === 'RHS' || S.kind === 'CHS') {
      const s = X.twist(S, sp.len); if (!s) return void Q.open('twist', 'member', 'H3-1', 'slender', { main: twists(S, T.v) }); const Tc = cap(s); if (T.v / Tc > 0.02) Q.add('twist', 'member', s, T.v, { unit: 'Nmm', vars: say(T.k) });
      const Vc = cap(X.shear(S, 'z')), f = (q) => (Math.abs(q.T) <= 0.2 * Tc ? 0 : v(q).v + (Math.abs(q.Vz) / Vc + Math.abs(q.T) / Tc) ** 2), W = worst(f, sp.a, sp.b);
      if (W.v) Q.limit('comb', 'twist', 'H3-6', W.v, 1, { inputs: [['T_r', W.at.T, 'Nmm'], ['T_c', Tc, 'Nmm'], ['V_r', W.at.Vz, 'N'], ['V_c', Vc, 'N']], vars: say(W.k) });
      return;
    }
    const t = S.tf || S.t || 0, Aw = S.kind === 'PL' ? S.A : S.d * S.tw, tau = (q) => Math.abs(q.T) * t / S.J + (S.kind === 'PL' ? 1.5 : 1) * Math.abs(q.Vz) / Aw, W = worst(tau, sp.a, sp.b);
    if (W.at && Math.abs(W.at.T) * t / S.J > 5) Q.add('twist', 'shear', strength('H3-8', 0.6 * S.fy, 0.9, 1.67, [['F_y', S.fy, 'MPa'], ['T_r', W.at.T, 'Nmm'], ['J', S.J, ''], ['t', t, 'mm'], ['V_r', W.at.Vz, 'N']]), W.v, { unit: 'MPa', vars: say(W.k) });
    if (ch.kind !== 'stringer') return;
    if (!c.G.Z.two) return void Q.open('twist', 'member', 'H3.3', 'open-twist', { main: twists(S, T.v) });
    if (S.kind !== 'C') return;
    const f = c.G.flights.find((q) => q.n === ch.flights[0]), load = c.F.loads.flights.find((q) => q.n === f.n), e = c.rec.toes === 'in' ? S.eo + S.tw / 2 : Math.abs(S.eo - S.tw / 2), pairs = set.method === 'ASD' ? [1, 1] : [1.2, 1.6], w = (pairs[0] * load.dead + pairs[1] * load.live) / 1000 * c.rec.width / 2 * Math.cos(f.angle * R);
    if (treadHeld(c.G, f.id + 'tread1') === 'weld') { assume.add('shear-center'); return; }   // the treads hold it straight: their welds get the moment (plates.js)
    const q = X.flangeTwist(S, w * e, sp.len), g = (x) => Math.abs(x.N) / S.A + Math.abs(x.My) / S.x.S + Math.abs(x.Mz) / S.y.S + q.f, G = worst(g, sp.a, sp.b); assume.add('flange-twist');
    if (G.at) Q.add('twist', 'normal', strength('H3-7', S.fy, 0.9, 1.67, [['F_y', S.fy, 'MPa'], ['e', e, 'mm'], ...q.inputs, ['f_w', q.f, 'MPa'], ['M_{rx}', G.at.My, 'Nmm'], ['M_{ry}', G.at.Mz, 'Nmm']]), G.v, { unit: 'MPa', vars: { ...say(G.k), Lb } });
  }

  function kinks(c, ch, S, Q, { stations, say }) {
    if (S.kind === 'PL') return; let s0 = 0;
    for (let i = 0; i + 1 < ch.lines.length; i++) {
      const a = ch.lines[i], b = ch.lines[i + 1]; s0 += a.len; const deg = Math.abs(Math.atan2(a.b[2] - a.a[2], Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1])) - Math.atan2(b.b[2] - b.a[2], Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]))) / R; if (deg < 0.5) continue;
      if (S.kind !== 'C' && S.kind !== 'I') { Q.open('kink', 'wall', 'DG34 6.2', 'kink-tube'); continue; }
      let M = 0, k = 0; stations.forEach((st, j) => { for (const q of st) if (Math.abs(q.s - s0) < 2 && Math.abs(q.My) > M) { M = Math.abs(q.My); k = j; } });
      const P = kinkForce(M, S.ho, deg), one = S.kind === 'C' ? 0.5 : 1; if (one < 1) assume.add('kink-half'); const inp = [['M_r', M, 'Nmm'], ['\\theta', deg, '°'], ['t_f', S.tf, 'mm']];
      Q.add('kink', 'flange', strength('J10-1', one * 6.25 * S.fy * S.tf ** 2, 0.9, 1.67, inp), P, { vars: say(k) });
      const kk = S.k || S.tf + (S.d - 2 * S.tf - S.h) / 2; Q.add('kink', 'web', strength('J10-2', S.fy * S.tw * (5 * kk + S.tf), ...SHEAR, [...inp, ['t_w', S.tw, 'mm'], ['k', kk, 'mm']]), P, { vars: say(k) });
    }
  }
  /** The beam's web over a post, at the corner of the landing. */
  function seat(c, ch, Q, w, say) {
    const sup = c.G.supports.find((q) => q.key === ch.key), bp = sup && c.G.parts.find((q) => q.key === sup.beam), p = bp && c.profileOf(bp.profileName), mat = p && c.steelOf(p, bp.material), S = mat && X.sectionFor(p, mat), pp = c.profileOf(ch.part.profileName);
    if (!S?.kind) return; if (S.kind !== 'C' && S.kind !== 'I') { Q.open('seat', 'beam', 'J10', 'seat'); return; }
    const lb = pp.width, k = S.k || S.tf + (S.d - 2 * S.tf - S.h) / 2, inp = [['l_b', lb, 'mm'], ['k', k, 'mm'], ['t_w', S.tw, 'mm'], ['t_f', S.tf, 'mm']], q = lb / S.d, r = (S.tw / S.tf) ** 1.5, root = Math.sqrt(E * S.fy * S.tf / S.tw);
    Q.add('seat', 'yield', strength('J10-3', S.fy * S.tw * (2.5 * k + lb), ...SHEAR, inp), w.v, { vars: { ...say(w.k), fix: 'land.beam' } });
    Q.add('seat', 'cripple', q <= 0.2 ? strength('J10-5a', 0.4 * S.tw ** 2 * (1 + 3 * q * r) * root, 0.75, 2, inp) : strength('J10-5b', 0.4 * S.tw ** 2 * (1 + (4 * q - 0.2) * r) * root, 0.75, 2, inp), w.v, { vars: { ...say(w.k), fix: 'land.beam' } });
  }
}
