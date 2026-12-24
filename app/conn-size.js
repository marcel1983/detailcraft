/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-size.js — sizes for a moment connection worked out by trying them: each trial is built and checked by the app's own check (aisc/check.js), on a small copy of the model with
 * the pieces around the joint. No DOM. Nothing is changed here: the panel shows what would change and writes it as one step.
 *
 *   proposeColumn(state, conn) → { params, ok, left, why }    stiffeners and a doubler for the column, when the check asks for them. params: the settings to change (none: {});
 *                                 ok: does the column hold then; left: the rows that are still over 1; why: 'none' (the column holds as it is), 'no-check', or null
 *   sizeSeismic(state, conn) → the same for a connection that names a prequalified kind (conn-seismic.js): the pieces by the rules of AISC 358-22, the bolts and plates by its
 *                                 design steps, and the column at the end. why: 'no-data' when the frame or the span is not known, 'slope' …: nothing is guessed
 *
 *                                 open: what is wrong with its bolts and has no strength to say it (too short, a hole that is not whole)
 *   asksColumn(conn, res)   does a check's answer ask for that
 *
 * The beam and the column are never changed: when no size will do, `left` says what is over, and the answer is another section.
 */
import { build } from './build.js';
import { allParams, membersOf } from './conn-kinds.js';
import { seismicOf } from './conn-seismic.js';
import { checkCases } from './aisc/check.js';
import { demand, TABLE61 } from './aisc/seismic-data.js';
import { holeSizes as boltHole } from './aisc/bolts.js';
import { holeSizes, backHole } from './conn-moment.js';
import { edgeMin } from './bolt-code.js';
import { slotsOf } from './part-cuts.js';

const IN = 25.4;
export const up5 = (v) => Math.ceil(v / 5 - 1e-9) * 5, first = (list, v) => list.find((x) => x >= v - 1e-3);
export const PLATES = { mm: [6, 8, 10, 12, 14, 16, 20, 22, 25, 28, 32, 36, 40, 45, 50, 55, 60], in: [4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40].map((n) => n * IN / 16) };
export const BOLTS = { mm: [20, 22, 24, 27, 30, 36], in: [12, 14, 16, 18, 20, 24].map((n) => n * IN / 16) }, WELDS = { mm: [5, 6, 8, 10, 12, 14, 16, 18, 20], in: [3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => n * IN / 16) };
/** Inches where what is there is in inches: a bolt or a plate that is a whole number of sixteenths and not of millimetres. */
export const family = (p) => ([p.boltD, p.fpD, p.tp, p.fpT, p.spT, p.cstT].some((v) => v > 0 && Math.abs(v - Math.round(v)) > 0.04 && Math.abs(v * 16 / IN - Math.round(v * 16 / IN)) < 0.02) ? 'in' : 'mm');

/** The joint alone: its members, the other connections on its column and at the beam's other end, and theirs. */
function around(state, conn) {
  const near = state.connections.filter((o) => o.id === conn.id || (o.column && o.column === conn.column) || (o.beam && o.beam === conn.beam)), ids = new Set(near.flatMap(membersOf));
  return { ...state, connections: near, members: state.members.filter((m) => ids.has(m.id)), plates: [], welds: (state.welds || []).filter((w) => w.on.every((id) => ids.has(id) || near.some((o) => id.startsWith(o.id + '.')))) };
}
/** (params, last) → what the build and the check say with them; null after 400 trials (last: once more all the same). */
export function trials(state, conn) {
  const small = around(state, conn), seen = new Map(); let n = 0;
  return (params, last = false) => {
    if (++n > 400 && !last) return null; const c = { ...conn, params: { ...conn.params, ...params } }, s = { ...small, connections: small.connections.map((o) => (o.id === conn.id ? c : o)) }, built = build(s), r = checkCases(s, c, built, c.design?.cases || [], { seen });
    return { c, built, r, rows: r.rows, fails: r.rows.filter((q) => q.status === 'fail'), bad: built.problems.filter((q) => q.ref === conn.id && !q.aside).length };
  };
}
const FORCES = new Set(['flangeBending', 'epColFlange', 'webYielding', 'webCrippling', 'webBuckling', 'colFlangeThick', 'colFlangeThin', 'stiffWidth', 'stiffThick', 'stiffColumn', 'stiffSlender']);
const ofStiff = (q) => (FORCES.has(q.id) && q.place !== 'plate-stiffener') || /^(stiffener|cont-|dim-cont|has-cont)/.test(q.place), ofPanel = (q) => q.id === 'panelZone' || q.id === 'panelThin' || q.id === 'doublerThin' || /^(doubler|weld-doubler|dim-doubler)/.test(q.place);
/** Limits of the beam, the column and the span: no size of the pieces changes them. */
const GIVEN = /^dim-(nominal|weight|tbf|span|column|bbf|d|slab-depth|slab-studs)$/;
/** What a bolt needs past its grip: the nut, a washer and the thread past it, for its diameter: not under the lengths RCSC gives to add to a grip, with one flat washer. */
export const pastGrip = (d) => up5(1.2 * d + 5);
/** Is this row about the column's own plates? */
export const ofColumn = (q) => ofStiff(q) || ofPanel(q);
const mine = (r) => r.fails.filter((q) => ofStiff(q) || ofPanel(q));

/** Does the check ask for plates in the column, or for others than it has? */
export const asksColumn = (conn, res) => (conn.type === 'moment' || conn.type === 'endplate') && mine({ fails: res.rows.filter((q) => q.status === 'fail') }).length > 0;

export function proposeColumn(state, conn, start = {}) {
  const run = trials(state, conn), seis = seismicOf(conn), p0 = { ...allParams(conn), ...start }, F = family(p0), base = run(start); if (!base) return { params: {}, ok: false, left: [], why: 'no-check' };
  if (!base.rows.some((q) => q.status !== 'not-checked' && (ofStiff(q) || ofPanel(q)))) return { params: {}, ok: false, left: [], why: 'no-check' };
  if (!mine(base).length) return { params: {}, ok: true, left: [], why: 'none' };
  let params = {}, best = base; const better = (r, a = best) => r && r.bad <= base.bad && (mine(r).length < mine(a).length || (mine(r).length === mine(a).length && mine(r).reduce((s, q) => s + Math.min(q.ratio, 9), 0) < mine(a).reduce((s, q) => s + Math.min(q.ratio, 9), 0) - 1e-6)), take = (x, r) => { params = x; best = r; };
  const r0 = base.built.byId.get(conn.column)?.profile.r || 0;
  const stiffen = () => {
    if (!best.fails.some(ofStiff)) return;
    const clip = seis ? { cstClip: up5(r0 + 38), cstClipF: up5(r0) } : { cstClip: Math.max(20, up5(r0)) }, keep = params;
    for (const at of p0.haunchD > 0 ? [0, 4] : [0]) for (const t of PLATES[F].filter((v) => v >= 9 && v <= 41)) {   // 4: at the haunch's flange too
      const list = WELDS[F].filter((v) => v <= t + 0.1), go = (w) => { const x = { ...keep, cstSides: 2, cstAt: at, cstLen: 0, cstWidth: 0, cstT: t, ...clip, cstWeld: w, cstJoint: seis ? 1 : 0, cstWeldF: 0 }, r = run({ ...start, ...x }); if (better(r)) take(x, r); return !!r && r.bad <= base.bad && !r.fails.some(ofStiff) && (take(x, r), true); };
      if (!go(list.at(-1))) continue; for (const w of list.slice(0, -1)) if (go(w)) break; return;   // with the greatest weld this thickness will do: then the least weld
    }
  };
  const double = () => {
    if (!best.fails.some(ofPanel)) return; const keep = params, held = best.built.parts.some((q) => q.id.startsWith(conn.id + '.cs')) || keep.cstSides;
    // between the stiffeners, welded to them; where its end welds cannot be made large enough, past the beam (AISC 341-22 E3.6e.3(b)(1)): that one needs none there
    for (const n of [1, 2]) for (const t of PLATES[F].filter((v) => v >= 6 && v <= 26)) for (const ext of held ? [0, 150] : [150]) {
      const x = { ...keep, dblT: t, dblSides: n, dblExt: ext, dblJoint: 1, dblWeld: first(WELDS[F], Math.min(t, 0.75 * t + 2)) ?? WELDS[F].at(-1) }, r = run({ ...start, ...x }); if (better(r)) take(x, r); if (!r) return; if (r.bad <= base.bad && !r.fails.some(ofPanel)) return take(x, r); if (r.fails.some((q) => q.id === 'panelZone')) break;   // too thin either way
    }
  };
  stiffen(); double(); stiffen();
  const at = { ...allParams(conn), ...start }; params = Object.fromEntries(Object.entries(params).filter(([k, v]) => at[k] !== v)); return { params, ok: !mine(best).length, left: mine(best), why: null };
}

export function sizeSeismic(state, conn) {
  const kind = seismicOf(conn), none = (why) => ({ params: {}, ok: false, left: [], why }); if (!kind) return none('no-kind');
  const run = trials(state, conn), p0 = allParams(conn), F = family(p0), r0 = run({}), d = demand(state, conn, r0.built); if (!d.m || !d.sup || d.m.prof.kind !== 'I' || d.sup.prof.kind !== 'I') return none('no-check'); if (!conn.design?.seis?.frame || d.why) return none('no-data');
  if (r0.built.infos.get(conn.id)?.face === 'web') return none('web'); if (Math.abs(d.m.f.x[2]) > 1e-3) return none('slope');
  const b = d.m.prof, plate = (v) => first(PLATES[F], v) ?? v, weld = (v) => first(WELDS[F], v) ?? Math.ceil(v), Fexx = conn.design?.fexx > 0 ? conn.design.fexx : 482.633, steel = /^(A36|A572 Gr\.? ?50)$/.test(p0.plateGrade) ? p0.plateGrade : 'A572 Gr 50', fy = steel === 'A36' ? 248.2 : 344.7, per = (f) => f / (2 * 0.75 * 0.6 * Fexx * Math.SQRT1_2);   // the fillets on both sides that hold f, N per mm
  const given = (q) => GIVEN.test(q.place) || ['ductWeb', 'seisSteel', 'seisBrace'].includes(q.id) || (kind !== 'rbs' && q.id === 'ductFlange');
  let x = { plateGrade: steel, ...(p0.boltStd === 1 || kind === 'bfp' ? {} : { allowance: Math.max(p0.allowance || 0, pastGrip(BOLTS[F].at(-1))) }) }, best = null;   // long enough for any bolt tried; the one chosen has its own below
  const beamSide = (r) => r.fails.filter((q) => !ofStiff(q) && !ofPanel(q) && !given(q)), tryAll = (list, by = null) => { const lost = new Set(); for (const one of list) { if (by && lost.has(by(one))) continue; const y = { ...x, ...one }, r = run(y); if (!r) break; if (by && r.fails.some((q) => /^beam/.test(q.place) && !given(q))) lost.add(by(one)); const n = beamSide(r).length + r.bad; if (!best || n < best.n || !best.x) best = { x: y, r, n }; if (!n) return true; } return false; };
  if (kind === 'rbs' || kind === 'wufw') {
    const back = kind === 'wufw', common = { flangeJoin: 1, wWeb: 1, wBevel: p0.wBevel > 0 ? p0.wBevel : 45, wRoot: p0.wRoot > 0 ? p0.wRoot : 6, wBack: 1, barOff: 1, wReinf: Math.max(8, p0.wReinf), barWeld: Math.max(8, p0.barWeld), holeWay: back ? 1 : 0, holeH: 0, holeL: 0, holeR: 10 };
    const q = { ...p0, ...common }, H = (back ? backHole : holeSizes)(q, b), tp = plate(Math.max(b.tw, 9.6)), hw = b.d - 2 * b.tf - 2 * H.h, w = weld(per(0.6 * (steel === 'A36' ? 1.3 : 1.1) * fy * tp)), rows = Math.max(2, Math.min(4, Math.floor(hw / 150)));
    // the plate past the hole: its own length is read from the beam as it is built
    x = { ...x, ...common, tp, tabH: Math.floor(hw + (back ? 18 : 10)), tabSlope: back ? 30 : 0, wwSize: Math.max(5, Math.ceil(tp - 2)), weld: w, rows, pitch: 75 }; const len = Math.max(0, ...slotsOf(run(x).built.byId.get(conn.beam)).filter((c) => c.kind === 'access' && c.end === conn.end).map((c) => c.length));
    x = { ...x, width: up5(common.wRoot + len + 55), eh: up5(common.wRoot + len + 55) - 40 }; if (x.width < 115) x = { ...x, width: 115, eh: 65 };
    if (!back) x = { ...x, rbsA: up5(0.6 * b.bf), rbsB: up5(0.75 * b.d) }; else x = { ...x, rbsA: 0, rbsB: 0, rbsC: 0 };
    if (back) tryAll([{}]); else { const cuts = []; for (let c = up5(0.1 * b.bf); c <= 0.25 * b.bf; c += 5) cuts.push({ rbsC: c }); tryAll(cuts); }
  } else if (kind === 'bfp') {
    const D = BOLTS[F].filter((v) => v <= 1.125 * IN + 0.05), list = [];
    for (const g of D) { const hole = boltHole(g)[0], pitch = up5(Math.max(3 * g, 2 * g + hole)), edge = up5(2 * g + hole / 2), side = up5(edgeMin(g, hole)), gauge = Math.max(up5(b.tw + 2 * (b.r || 0) + 1.6 * g), Math.floor((b.bf - 2 * side) / 5) * 5); if (gauge + 2 * 1.25 * g > b.bf) continue; for (let n = 2; (n - 1) * pitch <= b.d; n++) list.push({ fpD: g, fpHole: hole, fpPitch: pitch, fpFirst: edge, fpEdge: edge, fpGauge: gauge, fpRows: n, side }); }
    if (!list.length) return none('narrow');
    const need = d.Mpr * 1.12 / b.d, seen = []; for (const one of list) { const { side, ...rest } = one; for (const W of [up5(Math.max(rest.fpGauge + 2 * side, b.bf)), up5(Math.max(rest.fpGauge + 2 * side, b.bf) + 40)]) { const T = PLATES[F].filter((t) => t * W * fy > need && t * W * fy < 2.2 * need); for (const t of T) seen.push({ ...rest, fpW: W, fpT: t, key: rest.fpRows * 3 + t * W * (2 * rest.fpEdge + (rest.fpRows - 1) * rest.fpPitch) * 7.85e-6 }); } }
    // the lightest first, a row of bolts counted as 3 kg; those far from the bolts' force are not tried, nor other plates on bolts the beam's own flange does not hold
    const Ab = (g) => Math.PI * g * g / 4, able = seen.filter((q) => 0.9 * 2 * q.fpRows * Math.min(579 * Ab(q.fpD), 2.4 * d.by.fu * q.fpD * b.tf) >= need * 0.98).sort((p, q) => p.key - q.key).slice(0, 400).map(({ key, ...q }) => q);
    x = { ...x, flangeJoin: 0, fpGrade: 'A490', fpJoint: 1, fpBevel: p0.fpBevel > 0 ? p0.fpBevel : 45, fpRoot: p0.fpRoot > 0 ? p0.fpRoot : 6, fpBack: 0, fpL: 0, grade: /A325|A490/.test(p0.grade) ? p0.grade : 'A325', tp: Math.max(p0.tp, plate(9.6)), rows: Math.max(3, Math.min(6, Math.floor((b.d - 120) / 75))), pitch: 75 }; x = { ...x, weld: weld(0.625 * x.tp) };
    // the web's plate after the flanges': it holds the same shear with any of them
    if (!tryAll(able, (q) => [q.fpD, q.fpRows, q.fpGauge].join()) && best) {
      const y = best.x, most = Math.max(y.rows, Math.floor((b.d - 2 * b.tf - 2 * (b.r || 0) - 80) / 75)), more = []; for (const t of PLATES[F].filter((v) => v >= y.tp && v <= 25.5)) for (const g of [y.boltD ?? p0.boltD, ...BOLTS[F].filter((v) => v > (y.boltD ?? p0.boltD) + 0.05 && v < 25)]) for (let n = y.rows; n <= most; n++) more.push({ ...y, tp: t, weld: weld(0.625 * t), rows: n, ...(g === p0.boltD ? {} : { boltD: g, hole: boltHole(g)[0] }) });
      tryAll(more);
    }
  } else {
    const T = TABLE61[kind], eight = kind === '8es', st = kind !== '4e', list = [], W = Math.min(Math.floor(T.bp[0]), Math.max(up5(b.bf), up5(T.bp[1]))), ts = plate(Math.max(9.6, b.tw * d.by.fy / fy));
    for (const grade of ['A325', 'A490']) for (const g of BOLTS[F]) {
      const hole = boltHole(g)[0], pf = up5(Math.max(T.pf[1], g + (g <= 25.4 ? 12.7 : 19.05), hole / 2 + 26)), pb = eight ? Math.min(Math.floor(T.pb[0]), Math.max(up5(T.pb[1]), Math.ceil(8 / 3 * g))) : 0, de = up5(edgeMin(g, hole) + 2), gauge = Math.floor(Math.min(b.bf, T.g[0], W - 2 * edgeMin(g, hole)) / 5) * 5; if (pf > T.pf[0] || pb && pb < 8 / 3 * g || gauge < T.g[1]) continue;
      const y = b.d / 2 - b.tf - pf - pb, ext = pf + pb + de; for (const tp of PLATES[F].filter((v) => v >= T.tp[1] && v <= T.tp[0])) list.push({ grade, boltD: g, hole, gauge, tp, mid: Math.round(2 * y), pitch: eight ? pb : Math.round((2 * pf + b.tf) * 10) / 10, pFlange: eight ? Math.round((2 * pf + b.tf) * 10) / 10 : 0, extTop: ext, extBottom: ext, epsT: st ? plate(Math.max(ts, ext / (0.56 * Math.sqrt(199948 / fy)))) : 0 });
    }
    if (!list.length) return none('narrow');
    x = { ...x, width: W, rows: eight ? 8 : 4, boltL: 0, haunchD: 0, fJoint: 1, fBevel: p0.fBevel > 0 ? p0.fBevel : 45, fRoot: p0.fRoot, fBack: 0, epReinf: Math.max(8, p0.epReinf), weld: Math.max(8, weld(per(d.by.fy * b.tw / 1.5))), epsL: 0, epsJoint: st ? 1 : 0, epsWeld: st ? weld(per(0.6 * fy * plate(Math.max(ts, 12)))) : p0.epsWeld };
    // the bolts first: they do not change with the plate; then the plate
    const bolts = new Map(); for (const q of list) { const k = q.grade + q.boltD; if (!bolts.has(k)) bolts.set(k, []); bolts.get(k).push(q); }
    for (const l of bolts.values()) { const r = run({ ...x, ...l.at(-1) }); if (!r) break; if (r.fails.some((q) => q.id === 'epBolt')) { const k = 99 + r.fails.find((q) => q.id === 'epBolt').ratio; if (!best || k < best.n) best = { x: { ...x, ...l.at(-1) }, r, n: k }; continue; } const fixed = l.map((q) => ({ ...q, ...(st ? { epsWeld: weld(per(0.6 * fy * q.epsT)) } : {}) })); if (tryAll(fixed)) break; }
  }
  if (!best) return none('narrow');
  // long enough bolts for the thicker ones: a length typed by hand stays only while it does
  if (p0.boltStd !== 1) best.x.allowance = Math.max(p0.allowance || 0, pastGrip(Math.max(best.x.boltD ?? p0.boltD, kind === 'bfp' ? best.x.fpD : 0)));
  if (p0.boltL > 0 && best.x.boltL === undefined && run(best.x)?.rows.some((q) => q.why === 'bolt-short')) best.x.boltL = 0;
  const col = proposeColumn(state, conn, best.x), all = { ...best.x, ...col.params }, r = run(all), at = allParams(conn), params = Object.fromEntries(Object.entries(all).filter(([k, v]) => at[k] !== v));
  return { params, ok: !!r && !r.fails.length, left: r?.fails || [], open: (r?.rows || []).filter((q) => q.id === 'boltFit'), why: null };
}
