/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/check.js — one rolled member's strength to ANSI/AISC 360-22 and, for what the curve does, AISC Design Guide 33 (2018). No DOM, no model: from-frame.js makes the
 * input from a model, and anything else that has a line and its forces (a stair maker) may do the same. N, mm, MPa, N·mm. An engineer must review it.
 *
 *   checkCurved({ shape, sec, mat, method, line, held, feet, full, second, tight, cases }) → { method, rows, assume, summary, S }
 *     shape, sec   frame-model.js section record (shape: { kind: 'I' | 'RHS' | 'CHS', … }); mat { fy, fu } or null when the grade is not known (matWhy says why)
 *     line         { L, runs: [{ kind: 'line' | 'arc' | 'helix', s0, s1, R, axis: 'strong' | 'weak', side: ±1 }] }   R at the center line; axis: which way it is bent;
 *                  side: +1 when the center of the bend is toward the section's local z (strong) or y (weak)
 *     held         places along it (mm, 0 and L among them when its ends are) that keep it from moving out of its plane and from twisting; null when nobody said (heldWhy: 'moved' when it was said for another length)
 *     feet         'pinned' | 'fixed' | null: how the ends of an arch are held in its plane, neither free to move
 *     full         true: the user says the forces have the effects of 360-22 Chapter C (second order, less stiffness, out of plumb); second: they come from a second-order run
 *     tight        true when it is bent tighter than the usual limit
 *     holes        true when it has holes or cuts of its own
 *     casesWhy     why there are none, when the analysis has combinations that may not be used: 'cases-changed' | 'no-floor' (frame/frame-stop.js)
 *     cases        [{ name, st: [{ s, N, Vy, Vz, T, My, Mz }] }]     N > 0 pulls; My > 0 presses the +z side, Mz > 0 the +y side
 *
 * Rows are aisc/strength.js rows (rowMaker): the worst place and combination of each limit state, vars { s, a, b, case } saying where. What is not coded is a row that says
 * "not checked" and why, and then the member's verdict cannot be a pass.
 */
import { torsionShare, isMain, MOST } from '../frame/frame-status.js';
import { rowMaker, available, summary } from '../aisc/strength.js';
import * as X from './section.js';
import * as A from './arch.js';

const PI = Math.PI, NONE = 1e-4;      // a force under a ten-thousandth of what yields the section is none
const zero = { N: 0, Vy: 0, Vz: 0, T: 0, My: 0, Mz: 0 };

/** Rows that are about a main force: with one of them not checked no figure stands for the member. Buckling (archIn, archOut) and torsion (flange, torsion) are, when that force is of account. */
const MAIN = new Set(['all', 'compress', 'bendX', 'bendY']), PUSHED = new Set(['archIn', 'archOut']), TWISTED = new Set(['flange', 'torsion']);

export function checkCurved(q) {
  const method = q.method === 'ASD' ? 'ASD' : 'LRFD', R = rowMaker(method), assume = new Set(['engineer', 'joints', 'warp', 'oval']), alpha = method === 'ASD' ? 1.6 : 1;
  // the main force (axial or bending) with no check: no figure stands for the member, unless something is over already
  const share = { push: 0, twist: 0 }, main = (id, worst) => MAIN.has(id) || (PUSHED.has(id) && isMain(share.push, worst, MOST.compression)) || (TWISTED.has(id) && isMain(share.twist, worst, MOST.torsion));
  const whole = () => { const s = summary(R.rows); return !s.over && R.rows.some((r) => r.status === 'not-checked' && main(r.id, s.worst)) ? { ...s, governing: null, worst: null, main: true } : s; };
  const end = (S = null) => ({ method, rows: R.rows, assume: [...assume], summary: whole(), S });
  if (!q.cases?.length) { R.open('all', 'member', '', q.casesWhy || 'no-cases', { m: method }); return end(); }
  if (!q.mat) { R.open('all', 'member', 'A3.1', q.matWhy || 'grade'); return end(); }
  const S = X.sectionOf(q.shape, q.sec, q.mat); if (S.why === 'section') { R.open('all', 'member', '', 'section'); return end(); }
  const can = (s) => available(method, s), L = q.line.L, runs = q.line.runs, bends = runs.filter((r) => r.kind !== 'line');
  if (q.cases.some((c) => c.st.some((p) => ['s', ...Object.keys(zero)].some((k) => !Number.isFinite(p[k]))))) { R.open('all', 'member', '', 'number'); return end(S); }
  const Py = S.fy * S.A, small = { N: NONE * Py, My: NONE * S.fy * S.x.S, Mz: NONE * S.fy * S.y.S, T: NONE * 0.6 * S.fy * (S.C || S.tf * S.bf ** 2) };
  const cases = q.cases.map((c) => ({ name: c.name, st: c.st.map((p) => { const o = { s: p.s, ...zero }; for (const k of Object.keys(zero)) o[k] = Math.abs(p[k]) > (small[k] || 0) ? p[k] : 0; return o; }) }));
  const any = (k) => cases.some((c) => c.st.some((p) => p[k])), has = { T: any('T'), My: any('My'), Mz: any('Mz') };
  const pressed = cases.some((c) => c.st.some((p) => p.N < 0)), pulled = cases.some((c) => c.st.some((p) => p.N > 0));

  // how much of the member the forces use that may be left without a check (frame/frame-status.js isMain): the push over the strength of a straight one as long as all of it, pinned; the twist over 0.6 Fy
  for (const c of cases) for (const p of c.st) share.push = Math.max(share.push, -p.N / can(X.compressionE(S, PI * PI * S.E / (L / Math.min(S.x.r, S.y.r)) ** 2)));
  share.twist = Math.max(...cases.flatMap((c) => c.st.map((p) => torsionShare(q.shape, q.sec.J, p.T, S.fy))));

  /** The worst of a limit state: { ratio, put } of every place and combination. */
  const worst = new Map();
  const keep = (id, ratio, put) => { const w = worst.get(id); if (!w || Number.isNaN(ratio) || ratio > w.ratio) worst.set(id, { ratio, put }); };
  const force = (id, s, need, vars, unit = 'N') => { const a = can(s), n = Math.abs(need); keep(id, Number.isFinite(n) ? (a > 0 ? n / a : n > 0 ? Infinity : 0) : NaN, () => R.add(id, 'at', s, need, { unit, vars })); };
  const sum = (id, eq, total, inputs, vars) => keep(id, total, () => R.limit(id, 'at', eq, total, 1, { inputs, vars }));

  // ---- what the section and the bend leave out ----
  if (q.tight) R.open('bend', 'member', 'DG33 3.2', 'tight');
  const worstBend = bends.map((r) => X.curveOf(S, r.axis, r.R)).sort((a, b) => a.ratio - b.ratio)[0];
  if (worstBend?.tight) R.open('curve', 'member', 'DG33 5-4', 'deep', { r: worstBend.ratio });
  if (pressed && S.why.comp) R.open('compress', 'member', 'E7', 'slender');
  if (has.My && S.why.bend.x) R.open('bendX', 'member', S.kind === 'I' ? (S.why.bend.x === 'web' ? 'F4' : 'F3') : S.kind === 'RHS' ? 'F7' : 'F8', S.why.bend.x === 'web' ? 'web' : 'slender');
  if (has.Mz && S.why.bend.y) R.open('bendY', 'member', S.kind === 'I' ? 'F6' : S.kind === 'RHS' ? 'F7' : 'F8', 'slender');
  if (q.holes) R.open('holes', 'member', 'F13.1', 'holes');
  if (!q.full) R.open('stability', 'member', 'C1', 'chapter-c'); else assume.add('full');

  const runAt = (s, before = false) => runs.find((r) => (before ? s <= r.s1 + 1e-6 : s < r.s1 - 1e-6)) || runs[runs.length - 1];
  const helix = runs.some((r) => r.kind === 'helix');

  // ---- out of the plane: the stretches between the places it is held ----
  const held = q.held?.length ? [...new Set(q.held.map((s) => Math.max(0, Math.min(L, s))))].sort((a, b) => a - b) : null, both = held && held[0] < 1 && held.at(-1) > L - 1 && held.length > 1;
  const spanWhy = !held ? q.heldWhy || 'held' : !both ? 'held-ends' : null, spans = [];
  if (both) for (let i = 0; i + 1 < held.length; i++) {
    const a = held[i], b = held[i + 1], in_ = runs.filter((r) => Math.min(r.s1, b) - Math.max(r.s0, a) > 1), g = in_[0], sp = { a, b, Ldb: b - a, why: null, th: 0, run: g };
    if (helix && in_.some((r) => r.kind === 'helix')) sp.why = 'helix';
    else if (in_.length > 1) sp.why = 'mixed';
    else if (g.kind === 'arc') { sp.th = sp.Ldb / g.R; if (sp.th >= PI - 1e-6) sp.why = 'half-turn'; }
    // the axis it bends about when it moves out of its plane; a straight stretch may go either way
    if (!sp.why) {
      if (g.kind === 'arc') { const o = g.axis === 'strong' ? 'y' : 'x', f = A.outFactor(S, o, sp.Ldb, sp.th), I = S[o].I; sp.o = o; sp.f = f; sp.Fe = PI * PI * S.E * I / (f.Ko * sp.Ldb) ** 2 / S.A; sp.eq = 'DG33 6-6'; sp.inputs = [['C_o', f.Co, ''], ['K_o', f.Ko, ''], ['L_db', sp.Ldb, 'mm'], ['r_o', S[o].r, 'mm'], ['theta', sp.th * 180 / PI, '°']]; }
      else { const o = S.y.I < S.x.I ? 'y' : 'x', fl = PI * PI * S.E / (sp.Ldb / S[o].r) ** 2, tw = S.kind === 'I' ? X.twistFe(S, sp.Ldb) : Infinity; sp.o = o; sp.Fe = Math.min(fl, tw); sp.inputs = [['L_c', sp.Ldb, 'mm'], ['r', S[o].r, 'mm']]; }
      // an open section may twist on its own first, above all one bent about its weak axis (E4-2)
      if (g.kind === 'arc' && S.kind === 'I') { const tw = X.twistFe(S, sp.Ldb); if (tw < sp.Fe) { sp.Fe = tw; sp.eq = 'E4-2'; sp.inputs = [['L_cz', sp.Ldb, 'mm'], ['C_w', S.Cw, 'mm6'], ['J', S.J, 'mm4']]; } }
      sp.Pn = X.compressionE(S, sp.Fe, sp.inputs); sp.Pe = sp.Fe * S.A;
    }
    spans.push(sp);
  }
  if (both) assume.add('held');
  const spanOf = (s, before) => spans.find((p) => (before ? s <= p.b + 1e-6 : s < p.b - 1e-6)) || spans.at(-1);
  const place = (sp) => ({ a: sp.a, b: sp.b });

  // ---- in the plane: the whole arch ----
  let arch = null, archWhy = null;
  if (pressed) {
    if (helix) archWhy = 'helix'; else if (runs.length > 1) archWhy = 'arch-runs'; else if (!q.feet) archWhy = q.heldWhy || 'feet';
    else {
      const g = runs[0], i = g.axis === 'strong' ? 'x' : 'y', geo = A.archOf(g.R, L / g.R), K = A.inPlane(geo, q.feet, S[i].r);
      if (K.why) archWhy = K.why === 'rise' ? 'arch-rise' : 'arch-snap';
      else { const c = X.curveOf(S, g.axis, g.R), Pe = PI * PI * S.E * c.ki * S[i].I / (K.K * geo.Ld) ** 2; arch = { i, Pe, Pn: X.compressionE(S, Pe / S.A, [['K_i', K.K, ''], ['L_d', geo.Ld, 'mm'], ['r_i', S[i].r, 'mm'], ['H/L_s', geo.rise, ''], ...(c.ki < 1 ? [['k_i', c.ki, '']] : [])]) }; assume.add('arch'); }
    }
    if (archWhy) R.open('archIn', 'member', 'DG33 6.3.1', archWhy);
    if (spanWhy) R.open('archOut', 'member', 'DG33 6.3.2', spanWhy); else for (const sp of spans) if (sp.why && cases.some((c) => c.st.some((p) => p.N < 0 && p.s >= sp.a - 1e-6 && p.s <= sp.b + 1e-6))) R.open('archOut', 'span', 'DG33 6.3.2', sp.why, place(sp));
  }

  // ---- bending: which strengths need the places it is held ----
  const sideways = S.kind === 'I' || (S.kind === 'RHS' && S.H > S.B + 1);
  if (has.My && sideways) { if (spanWhy) R.open('ltb', 'member', S.kind === 'I' ? 'F2.2' : 'F7.4', spanWhy); else for (const sp of spans) if (sp.why && cases.some((c) => c.st.some((p) => p.My && p.s >= sp.a - 1e-6 && p.s <= sp.b + 1e-6))) R.open('ltb', 'span', S.kind === 'I' ? 'F2.2' : 'F7.4', sp.why, place(sp)); }
  const twistOpen = has.T && S.kind === 'I' ? spanWhy || (helix ? 'helix-open' : null) : null, flange = has.T && S.kind === 'I' ? X.flange(S) : null;
  if (twistOpen) R.open('flange', 'member', 'DG33 7.5.2', twistOpen);
  if (has.T && S.kind === 'I' && !flange) R.open('flange', 'member', 'DG33 7-34', 'flange-slender');
  if (has.T && S.kind === 'I' && !twistOpen) assume.add('isolated');
  if (has.My || has.Mz) assume.add('cb');

  let togetherOpen = false;
  const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
  /** Mc of a place: about 'x' or 'y'; closing: the moment presses the inner side. ltb false: the section alone. */
  const strengthAt = (run, sp, about, closing, ltb) => once([run?.s0, sp?.a, about, closing, ltb].join(), () => {
    const inPl = run.kind !== 'line' && run.axis === (about === 'x' ? 'strong' : 'weak'), c = run.kind === 'line' ? null : X.curveOf(S, run.axis, run.R), kz = !c ? 1 : inPl ? c.kz : c.kzo;
    let Cb = 1; const Lb = ltb && sideways && about === 'x' && sp && !sp.why ? sp.Ldb : 0;
    if (Lb && run.kind === 'arc') { Cb = !inPl ? A.ltbOut(sp.th) : A.ltbIn(S, Lb, run.R, closing).Cb; if (S.kind !== 'I') Cb = Math.min(1, Cb); }
    return X.bending(S, about, { Lb, Cb, kz });
  });

  if (pressed) assume.add('p-max');
  for (const c of cases) {
    const P = Math.max(0, ...c.st.map((p) => -p.N)), flangeAt = has.T && S.kind === 'I' && !twistOpen ? A.flangeMoments(c.st, held, S.ho) : null;
    const spanP = new Map(spans.map((sp) => [sp, Math.max(0, ...c.st.filter((p) => p.s >= sp.a - 1e-6 && p.s <= sp.b + 1e-6).map((p) => -p.N))]));
    if (P > 0 && !S.why.comp) {
      if (arch) force('archIn', arch.Pn, P, { case: c.name });
      for (const [sp, p] of spanP) if (p > 0 && !sp.why) force('archOut', sp.Pn, p, { case: c.name, ...place(sp) });
    }
    const Bi = !(P > 0) || (q.second && method === 'LRFD') ? 1 : arch ? A.grows(P, arch.Pe, alpha) : null;
    c.st.forEach((p, k) => {
      // where two stretches meet, the station before belongs to the one before
      const before = k > 0 && (k === c.st.length - 1 || (c.st[k - 1].s < p.s - 1e-9 && c.st[k + 1].s - p.s < 1e-9));
      for (const edge of before ? [true] : k > 0 && c.st[k - 1].s < p.s - 1e-9 ? [true, false] : [false]) at(c, p, runAt(p.s, edge), both ? spanOf(p.s, edge) : null, { P, Bi, spanP, flangeAt });
    });
  }

  function at(c, p, run, sp, { P, Bi, spanP, flangeAt }) {
    const vars = { case: c.name, s: p.s }, arcIn = run.kind === 'line' ? null : run.axis === 'strong' ? 'x' : 'y';
    const spOk = sp && !sp.why, Ps = sp ? spanP.get(sp) || 0 : 0;
    // second-order growth: in the plane by the arch, out of it by the stretch (App. 8, B1 with Cm = 1)
    const Bo1 = !(Ps > 0) || (q.second && method === 'LRFD') ? 1 : spOk ? A.grows(Ps, sp.Pe, alpha) : null, plane = arcIn || arch?.i;
    const grow = { x: plane === 'x' ? Bi : Bo1, y: plane === 'y' ? Bi : Bo1 }, known = grow.x !== null && grow.y !== null;
    const Mx = Math.abs(p.My) * (grow.x ?? 1), My = Math.abs(p.Mz) * (grow.y ?? 1);
    const closing = arcIn === 'x' ? p.My * run.side > 0 : p.Mz * run.side > 0;
    const okX = !p.My || !S.why.bend.x, okY = !p.Mz || !S.why.bend.y, ltbOk = !p.My || !sideways || spOk;
    const sx = okX && p.My ? strengthAt(run, sp, 'x', closing, true) : null, sy = okY && p.Mz ? strengthAt(run, sp, 'y', closing, true) : null;
    const secX = okX && p.My ? strengthAt(run, null, 'x', closing, false) : null;
    if (sx) force('bendX', ltbOk ? sx : secX, Mx, { ...vars, ...(ltbOk && sp ? place(sp) : {}), plane: arcIn === 'x' ? 'in' : 'out' }, 'Nmm');
    if (sy) force('bendY', sy, My, { ...vars, plane: arcIn === 'y' ? 'in' : 'out' }, 'Nmm');
    if (S.kind === 'I' && arcIn === 'x' && p.My && closing) force('webPinch', X.webPinch(S, run.R), Mx, vars, 'Nmm');

    // axial
    const Pt = X.tension(S); if (p.N > 0) force('tension', Pt, p.N, vars);
    // shear and twist
    const Lv = Math.max(p.s, L - p.s), vz = X.shear(S, 'z', Lv), vy = X.shear(S, 'y', Lv), shearZ = Math.abs(p.Vz), shearY = Math.abs(p.Vy);
    let V = 0, Tq = 0;
    if (S.kind === 'I') {
      if (shearZ) force('shearZ', vz, shearZ, vars);
      const add = 2 * Math.abs(p.T) / S.ho; if (shearY + add) force('shearY', vy, shearY + add, { ...vars, twist: add > 0 });
    } else {
      if (S.kind === 'CHS') { const v = Math.hypot(shearZ, shearY); if (v) force('shearZ', vz, v, vars); V = v / can(vz); }
      else { if (shearZ) force('shearZ', vz, shearZ, vars); if (shearY) force('shearY', vy, shearY, vars); V = Math.max(shearZ / can(vz), shearY / can(vy)); }
      if (p.T) { const t = X.torsion(S, L); if (t) { force('torsion', t, p.T, vars, 'Nmm'); Tq = Math.abs(p.T) / can(t); } else { R.open('torsion', 'member', 'H3-1', 'thin-tube'); return; } }
    }
    if (!okX || !okY) return;

    // ---- together ----
    const mx = (s) => (p.My ? Mx / can(s) : 0), my = p.Mz ? My / can(sy) : 0, joined = (a, b) => (S.kind === 'CHS' ? Math.hypot(a, b) : a + b);
    let twist = 0, Mw = 0;
    if (S.kind === 'I' && flangeAt && flange) {
      let o = 1;       // DG33 7-37: not for a short stretch
      if (spOk && p.My && sp.Ldb > 1.76 * S.y.r * Math.sqrt(S.E / S.fy)) {
        const Me = X.elasticLtb(S, sp.Ldb), most = 1 - 0.85 / 10; o = A.growsFlange(Mx, Me, alpha);
        if (alpha * Mx >= Me * most) keep('elastic', alpha * Mx / (Me * most), () => R.limit('elastic', 'at', 'DG33 7-37', alpha * Mx, Me * most, { unit: 'Nmm', vars: { ...vars, ...place(sp) } }));
      }
      Mw = o * flangeAt(p.s); if (Mw) { force('flange', flange, Mw, { ...vars, ...place(sp) }, 'Nmm'); twist = Mw / can(flange); }
    }
    const line = (pr, m) => {
      const inputs = [['P_r/P_c', pr, ''], ['M_r/M_c', m, ''], ...(twist ? [['M_rw/M_cw', twist, '']] : []), ...(V || Tq ? [['V_r/V_c', V, ''], ['T_r/T_c', Tq, '']] : [])];
      if (Tq > 0.2) return ['H3-6', pr + m + (V + Tq) ** 2, inputs];
      if (S.kind !== 'I' && Tq > 0) assume.add('t20');
      if (twist) return ['DG33 7-38', pr + 8 / 9 * (m + twist) > pr / 2 + m + 8 / 9 * twist ? pr + 8 / 9 * (m + twist) : pr / 2 + m + 8 / 9 * twist, inputs];
      return pr >= 0.2 ? ['H1-1a', pr + 8 / 9 * m, inputs] : ['H1-1b', pr / 2 + m, inputs];
    };
    const flangeOk = !(has.T && S.kind === 'I') || (!twistOpen && flange), axOk = !(p.N < 0 || (P > 0 && p.N <= 0)) || (arch && spOk && !S.why.comp);
    // the section on its own always; with buckling and sideways buckling when they are known
    const pin = p.N > 0 ? p.N / can(Pt) : 0, bare = p.N < 0 ? -p.N / can(X.compressionE(S, 1e12)) : pin;
    const parts = [p.N, p.My, p.Mz, p.T || Mw].filter(Boolean).length;
    if (parts > 1 && !(S.why.comp && P > 0)) {
      if (axOk && ltbOk && flangeOk && known) {
        const pr = P > 0 && arch && spOk ? Math.max(P / can(arch.Pn), Ps / can(sp.Pn), pin) : pin, [eq, t, i] = line(pr, joined(mx(sx || secX), my));
        sum('together', eq, t, i, { ...vars, ...(sp ? place(sp) : {}) });
      } else { const [eq, t, i] = line(bare, joined(mx(secX), my)); sum('sect', eq, t, i, vars); togetherOpen = true; }
    } else if (parts > 1) togetherOpen = true;
    if (S.kind === 'I' && flangeOk && Mw && (p.N || p.Mz)) {
      const f = Math.abs(p.N) / S.A + Mx / S.x.S + My / S.y.S + Mw / (S.tf * S.bf ** 2 / 6);
      force('stress', { eq: 'H3-7', Rn: S.fy, phi: 0.9, omega: 1.67, inputs: [['P/A', Math.abs(p.N) / S.A, 'MPa'], ['M_x/S_x', Mx / S.x.S, 'MPa'], ['M_y/S_y', My / S.y.S, 'MPa'], ['M_w/S_f', Mw / (S.tf * S.bf ** 2 / 6), 'MPa']] }, f, vars, 'MPa');
    }
  }

  if (togetherOpen) R.open('together', 'member', 'H1', 'needs-rest');
  if (pulled) R.open('rupture', 'member', 'D2-2', 'net-area');
  for (const [, w] of worst) w.put();
  if (!R.rows.some((r) => r.status !== 'not-checked')) R.open('all', 'member', '', 'idle');
  return end(S);
}
