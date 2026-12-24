/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-beam.js — the beam's side of the prequalified connections with welded flanges and with bolted flange plates: pieces that must be there, their sizes, their design
 * steps. ANSI/AISC 358-22 Chapters 5, 7 and 8; access holes 360-22 J1.6 or AWS D1.8:2021 6.11.1.2. No DOM. N, mm, MPa.
 *
 *   weldedRows(C, d)  reduced beam section, and welded flanges with a welded web      plateRows(C, d)  bolted flange plates      d: demand() of seismic-data.js
 */
import { allParams } from '../conn-kinds.js';
import { S, IN } from './strength.js';
import { steel, boltSteel, held, dot, mul } from './joints.js';
import { shapeOf, onFace } from './describe.js';
import { toWorld } from '../geom.js';
import { holeSizes } from '../conn-moment.js';
import { runOut } from '../access-hole.js';
import { expected } from './seismic-data.js';
import { DUCTILE, BRITTLE, most, least, count } from './seismic-rows.js';
import { groupOf, holesOf, faceOf, weldsOf, shearTab } from './kinds.js';
import * as EL from './elements.js';
import * as BO from './bolts.js';
import * as W from './weldgroup.js';

const near = (a, b, tol = 0.05) => Math.abs(a - b) <= tol;

export function weldedRows(C, d) {
  const { D } = C, { m, kind, seis } = d, c = D.conn, p = allParams(D.conn), b = m.prof, wuf = kind === 'wufw', at = wuf ? '358 8.4' : '358 5.4', on = weldsOf(D, c.beam, c.column).filter((w) => w.kind === 'cjp' && !w.hand);
  if (!wuf) for (const [dim, v, lo, hi, eq] of [['rbs-a', p.rbsA, 0.5 * b.bf, 0.75 * b.bf, '358 5.7-1'], ['rbs-b', p.rbsB, 0.65 * b.d, 0.85 * b.d, '358 5.7-2'], ['rbs-c', p.rbsC, 0.1 * b.bf, 0.25 * b.bf, '358 5.7-3']]) { least(C, dim, eq, v, lo); most(C, dim, eq, v, hi); }
  count(C, 'flange-welds', at + '(1)', on.filter((w) => w.weld.zone).length, 2); C.say('cjp');
  if (p.wBevel > 0 && p.wBack === 1) { count(C, 'bar-off', '358 3.3.2', p.barOff === 1); if (p.barOff === 1) least(C, 'reinf', '358 3.3.2', p.wReinf, 8); least(C, 'bar-weld', '358 3.3.1', p.barWeld, 8); }
  const holes = (m.p.part.cuts || []).filter((q) => q.kind === 'access' && q.end === c.end), toe = holeSizes(p, b).toe, eq = wuf ? 'D1.8 6.11.1.2' : 'J1.6';
  count(C, 'holes', at + '(2)', holes.filter((q) => !wuf || q.meet > 0).length, 2);
  for (const q of holes) {
    least(C, 'hole-r', eq, q.r, 9.5);
    if (!wuf) { least(C, 'hole-up', eq, q.h, Math.min(Math.max(b.tw, 19), 50)); least(C, 'hole-run', eq, (q.meet > 0 ? q.length : q.length - runOut(q)) - toe, Math.max(1.5 * b.tw, 38)); }
    else if (q.meet > 0) { least(C, 'hole-up', eq, q.h - q.r, b.tf <= 25.4 ? 19 : 0.75 * b.tf); least(C, 'hole-run', eq, q.length - q.r, 3 * b.tf); most(C, 'hole-slope', eq, q.slope, 25, '°'); least(C, 'hole-meet', eq, q.meet - toe, Math.max(b.tf, 12)); }
  }
  const web = on.find((w) => w.weld.zone === 0), hw = b.d - 2 * b.tf - holes.reduce((s, q) => s + q.h, 0), st = steel(C, c.beam, 'beam-web'), tab = C.own('plate'), bolted = !wuf && !web && seis.frame !== 'smf';
  if (bolted) {   // 5.5(2): intermediate frames only
    if (seis.frame === 'imf') count(C, 'slip', '358 5.5(2)', !!C.o.slip); else C.R.open('preqCount', 'has-web-weld', '358 5.5', 'seis-frame'); boltedTab(C, tab); return tabRows(C, d);
  }
  for (const g of D.groups) C.used.add(g); count(C, 'web-weld', wuf ? '358 8.5(5)' : '358 5.5(1)', !!web);
  if (st && holes.length === 2) { C.R.add('shearYield', 'beam-web', EL.grossShear({ A: hw * b.tw, fy: st.fy }), d.Vu); C.R.add('shearRupture', 'beam-web', EL.netShear({ A: hw * b.tw, fu: st.fu }), d.Vu); }
  if (!tab) return count(C, 'tab', wuf ? '358 8.5' : '358 5.5(1)', false);
  const tp = tab.prof.t, H = tab.part.length;
  if (!wuf) { least(C, 'tab-t', '358 5.5(1)', tp, 9.5); least(C, 'tab-h', '358 5.5(1)', H, hw); return; }
  const over = (H - hw) / 2, from = dot(m.on(m.away === m.f.x ? 0 : m.p.part.length), m.away), far = Math.max(...[1, -1].map((s) => dot(toWorld(tab.part.frame, H / 2, s * tab.prof.b / 2, 0, tab.part.voff || 0), m.away))) - from;
  const onWeb = weldsOf(D, tab.id, c.beam).find((w) => w.kind === 'fillet' && !w.hand), onCol = weldsOf(D, tab.id, c.column).find((w) => !w.hand), ts = steel(C, tab.id, 'plate'), e = ts && expected(tab.mat.name, 'plate');
  least(C, 'tab-t', '358 8.5(1)', tp, b.tw); least(C, 'tab-over', '358 8.5(1)', over, 6); most(C, 'tab-over', '358 8.5(1)', over, 13); least(C, 'tab-past', '358 8.5(1)', far - Math.max(0, ...holes.map((q) => q.length)), 50);
  if (onWeb) least(C, 'tab-weld', '358 8.5(3)', onWeb.size, tp - 2); else count(C, 'tab-weld', '358 8.5(3)', false);
  if (!ts) return; if (!e) return C.R.open('weld', 'weld-support', '358 8.5(2)', 'seis-ry', { grade: tab.part.material || '' });
  if (onCol?.kind === 'cjp') return; if (onCol?.kind !== 'fillet') return C.R.open('weld', 'weld-support', '358 8.5(2)', onCol ? 'weld-kind' : 'not-built');
  const s = W.line({ length: H, w: onCol.size, n: 2, fexx: C.o.fexx }); C.R.add('weld', 'weld-support', { ...s, eq: '358 8.5(2), J2-4' }, 0.6 * e.ry * ts.fy * H * tp);
}

/** 358-22 5.5(2): the weld and the holes of a web plate that holds an intermediate frame's beam with bolts. */
function boltedTab(C, tab) {
  const { D } = C, eq = '358 5.5(2)'; if (!tab) return count(C, 'tab', eq, false);
  const w = weldsOf(D, tab.id, D.conn.column).find((q) => !q.hand); if (w?.kind === 'fillet') least(C, 'tab-col-weld', eq, w.size, 0.625 * tab.prof.t); else if (w?.kind === 'cjp') C.say('cjp'); else C.R.open('weld', 'weld-support', eq, w ? 'weld-kind' : 'not-built');
  const g = groupOf(D, tab.id, D.conn.beam)[0]; if (!g) return; const kinds = [tab.id, D.conn.beam].map((id) => [...new Set(holesOf(g, id).map((h) => BO.holeKind(g.d, h)))]);
  count(C, 'tab-holes', eq, kinds.flat().every((k) => k === 'std' || k === 'short') && !kinds.every((l) => l.includes('short')));
}

/** The web's plate and its bolts under the shear at the hinge, at the column's face: the rows of a shear tab beside flanges that take the moment. */
function tabRows(C, d) { const { F, force } = C; C.F = { V: d.Vu, N: 0, M: 0, H: 0 }; C.force = { V: d.Vu / 1e3 }; shearTab(C, C.D, { concentric: true }); C.F = F; C.force = force; }

export function plateRows(C, d) {
  const { D, R } = C, { m, by } = d, c = D.conn, b = m.prof, plates = ['top', 'bottom'].map((k) => [k, C.own(k)]);
  if (plates.some(([, q]) => !q)) return R.open('joint', 'joint', '', 'not-built');
  const [a, z] = plates.map(([, q]) => q); count(C, 'plates-alike', '358 7.4.6', near(a.prof.t, z.prof.t) && near(a.prof.b, z.prof.b) && near(a.part.length, z.part.length, 0.5) && a.part.material === z.part.material); C.say('cjp');
  for (const [name, pl] of plates) {
    const place = 'plate-' + name, bolts = 'bolts-' + name, g = groupOf(D, pl.id, c.beam)[0], w = weldsOf(D, pl.id, c.column).find((q) => !q.hand), t = pl.prof.t, bfp = pl.prof.b;
    count(C, 'plate-steel', '358 7.4.1', ['A36', 'A572 Gr 50'].includes(pl.mat.name)); count(C, 'plate-weld', '358 7.4.2', w?.kind === 'cjp'); C.say('seis-bfp-backing');
    if (!g) { R.open('boltShear', bolts, '358 7.5-3', 'no-bolts'); continue; }
    const st = steel(C, pl.id, place), rows = new Map(), hb = holesOf(g, c.beam), hp = holesOf(g, pl.id), n = g.bolts.length; for (const q of g.bolts) { const s = Math.round(dot(q.at, m.away)); rows.set(s, (rows.get(s) || 0) + 1); }
    const xs = [...rows.keys()].sort((x, y) => x - y), pitch = xs.length > 1 ? Math.min(...xs.slice(1).map((v, i) => v - xs[i])) : Infinity, all = (hs, ok) => hs.every((h) => ok.includes(BO.holeKind(g.d, h)));
    R.limit('preqMax', 'dim-in-row', '358 7.4.4', Math.max(...rows.values()), 2); most(C, 'group', '358 7.4.4', xs.at(-1) - xs[0], b.d);
    count(C, 'std-holes', '358 7.4.4', all(hb, ['std']) && all(hp, ['std', 'over'])); count(C, 'bolt-490', '358 7.4.4', /A490|F2280/i.test(g.grade || '')); most(C, 'bolt-d', '358 7.4.4', g.d, 1.125 * IN);
    if (D.design.thread) count(C, 'threads-out', '358 7.4.4', C.o.thread === 'X'); else R.open('preqCount', 'has-threads-out', '358 7.4.4', 'seis-thread');
    const shims = g.bolts[0].plies.filter((q) => /\.(shim|fill)/i.test(q.id)).reduce((s, q) => s + q.t, 0); if (shims > 0) most(C, 'shims', '358 7.4.5', shims, 6);
    // the clear distance along the force: between the holes, and to the ends of the beam and of the plate
    const big = (hs) => Math.max(...hs.map((h) => h.d)), end = (hs, L) => Math.min(...hs.map((h) => Math.min(h.x, L - h.x))), far = pl.part.length - Math.max(...hp.map((h) => (dot(pl.part.frame.x, m.away) > 0 ? h.x : pl.part.length - h.x)));
    least(C, 'clear', '358 7.5', Math.min(pitch - Math.max(big(hb), big(hp)), end(hb, m.p.part.length) - big(hb) / 2, far - big(hp) / 2), 2 * g.d);
    // Eq. 7.5-1, with the holes of both flanges
    const hole = Math.max(...hb.map(EL.netHole)), Znet = d.Zx - 2 * hole * b.tf * (b.d - b.tf);
    R.add('flangeHoles', 'beam', S('358 7.5-1', d.rt * by.fu * Znet, ...DUCTILE, [['R_t', d.rt, ''], ['F_u', by.fu, 'MPa'], ['Z_{b,net}', Znet, 'mm3'], ['R_y', d.ry, ''], ['F_y', by.fy, 'MPa'], ['Z_b', d.Zx, 'mm3']]), d.ry * by.fy * d.Zx, { unit: 'Nmm' });
    C.used.add(g); if (!st) continue;
    const Fpr = d.Mf / (b.d + t), bs = boltSteel(C, g), Ab = BO.area(g.d), base = [['M_f', d.Mf, 'Nmm']];
    if (bs) { const rn = Math.min(bs.fnv * Ab, 2.4 * by.fu * g.d * b.tf, 2.4 * st.fu * g.d * t); R.add('boltShear', bolts, S('358 7.5-3, 7.5-7', n * rn, ...BRITTLE, [...base, ['n', n, ''], ['F_{nv}', bs.fnv, 'MPa'], ['A_b', Ab, 'mm2'], ['d_b', g.d, 'mm'], ['t_f', b.tf, 'mm'], ['t_p', t, 'mm'], ['r_n', rn, 'N']]), Fpr); }
    R.add('tensionYield', place, S('358 7.5-8', st.fy * bfp * t, ...DUCTILE, [...base, ['F_y', st.fy, 'MPa'], ['b_{fp}', bfp, 'mm'], ['t_p', t, 'mm']]), Fpr);
    const An = (bfp - Math.max(...rows.values()) * Math.max(...hp.map(EL.netHole))) * t; R.add('tensionRupture', place, S('358 7.5-9, J4-2', st.fu * An, ...BRITTLE, [['F_u', st.fu, 'MPa'], ['A_n', An, 'mm2']]), Fpr);
    const block = (id, face, hs, th, mat, dir, where) => { const q = D.parts.get(id), sh = shapeOf(q.part, face, held(D, id)), one = EL.blockPaths(sh, hs, onFace(q.part, face, dir), { t: th, fy: mat.fy, fu: mat.fu }).filter((x) => face === 'plate' || x.path === 'LL'); if (one.length) R.add('blockShear', where, { ...one[0], eq: '358 7.5-10, J4-5', phi: BRITTLE[0] }, Fpr, { note: 'path-' + one[0].path.toLowerCase() }); else R.open('blockShear', where, '358 7.5-10', 'shape'); };
    block(pl.id, 'plate', hp, t, st, m.away, place); block(c.beam, faceOf(g, c.beam), hb, b.tf, by, mul(m.away, -1), 'beam-flange');
    const S1 = xs[0] - Math.min(...[0, pl.part.length].map((x) => dot(toWorld(pl.part.frame, x, 0, 0, pl.part.voff || 0), m.away))), cp = EL.compression({ A: bfp * t, r: t / Math.sqrt(12), Lc: 0.65 * S1, fy: st.fy }); R.add('compression', place, { ...cp, eq: '358 7.5-11, ' + cp.eq, phi: BRITTLE[0] }, Fpr);
  }
  tabRows(C, d);
}
