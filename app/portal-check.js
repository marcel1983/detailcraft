/* SPDX-License-Identifier: Apache-2.0 */
/**
 * portal-check.js — the strength of the columns, rafters, purlins (purlin-check.js) and girts of a portal frame of rolled I sections, from the numbers of its form and the loads somebody gives. No DOM. N, mm, MPa.
 * A calculation aid: an engineer has to review it. One inside frame is checked in its own plane, with the width of building that it carries.
 *
 *   checkPortal(rec, set, { profileOf })     rec: the form's record (gen-portal.js), set: its loads (portal-check-rec.js)
 *     → { ok: true, status, rows, missing, open, util, worst, reactions, sag, sway, drift, wind, seis, combos, width } or { ok: false, why }
 *       status    'over' a member is over its strength · 'open' a load nobody gave, or a member without a check · 'ok' the members looked at have the strength
 *       rows      [{ role: 'col' | 'mid' | 'raf' | 'purlin' | 'girt', name, util, status, why?, id, clause, set, at }]     the worst place of each section of the form
 *       missing   what nobody gave: 'dead' 'wall' 'live' 'snow' 'wind' 'seis', and 'sheet' (how it is held). Those that do not apply (0, or false) are in `none`
 *       doubt     what the code asks for with these loads and is not worked out: 'snow-uneven' (the drift over a ridge) · 'r3' (R = 3 is not allowed from seismic category D on) · 'wind-parts' (the local wind on purlins and girts of this shape)
 *       sag, psag, sway, drift   { v, L, limit, over }: the rafter and the purlin down under the roof's load, sideways under 0.6 of the wind, sideways in the design earthquake
 *       open      what this never checks: keys for the words
 *       reactions the greatest of each at one foot: { down, up, push }     N, of the strength combinations
 *   propose(rec, set, { profileOf, names, cold, tick }) → { rec, changes: [{ role, from, to }], res, stuck: [role] }     names: the I sections to choose from, cold: the channels and Zs
 *
 * Stability is by the direct analysis method (AISC 360-16 chapter C), which is what makes K = 1 right for a frame that sways: second-order forces, 0.8 of the stiffness (C2.3), and
 * notional loads. These are 0.003 of the gravity load in every combination and both ways: 0.002 (C2.2b) and the 0.001 that stands for τb (C2.3(c)); more than is asked where wind governs.
 * A rafter buckles in the plane of the frame over the whole span between its columns. Sideways, columns and rafters are held at their ends and at the ridge alone unless `lbCol` or `lbRaf`
 * say how far apart both flanges are held: a purlin holds the top flange, and with uplift it is the bottom one that needs it.
 * A haunch is left out of the stiffness and of the strength. Snow is even; wind is wind-roof-asce7.js and the wall coefficients of wind-asce7.js, the greatest speed pressure over the whole wall.
 */
import { frameSection } from './analysis.js';
import { spacings } from './gen-kit.js';
import { cleanFrame, STEEL } from './frame/frame-model.js';
import { solveFrame, diagram } from './frame/frame-solve.js';
import { checkFrame, GRADES } from './frame/frame-design.js';
import { asce7Combos } from './frame/combos-asce7.js';
import { velocityPressure, CP, G_RIGID, ENCLOSURES, MIN_WALL_PSF, PSF, KD_BUILDING } from './frame/wind-asce7.js';
import { roofWind, MIN_ROOF } from './frame/wind-roof-asce7.js';
import { seismicCs, approxPeriod, DRIFT_LIMITS } from './frame/loads-asce7.js';
import { systemById } from './frame/seismic-asce7.js';
import { buildPortal } from './gen-portal.js';
import { checkRows, proposeRows } from './purlin-check.js';
export { cleanPortalCheck } from './portal-check-rec.js';

export const NOTIONAL = 0.003, SOFTER = 0.8, OPEN = Object.freeze(['joints', 'base', 'bracing']);
/** The frame's lines in its own plane: the axes of the columns and of the rafters. */
export function portalLines(rec, P) {
  const spans = spacings(rec.spans, 10), bays = spacings(rec.bays, 60); if (!spans || !bays) return null;
  const G = [0]; for (const d of spans) G.push(G[G.length - 1] + d);
  const n = spans.length, L = G[n], half = P.col.d / 2, outer = rec.ref === 'outer', xL = outer ? 0 : -half, xR = outer ? L : L + half, m = rec.slope / 100, edges = [xL, ...G.slice(1, -1), xR];
  const Z = rec.roof === 'mono' ? (x) => rec.h + m * (x - xL) : rec.roof === 'gable' ? (x) => rec.h + m * Math.min(x - xL, xR - x)
    : (x) => { let i = 0; while (i < n - 1 && x > edges[i + 1]) i++; return rec.h + m * Math.min(x - edges[i], edges[i + 1] - x); };
  const ridges = rec.roof === 'mono' ? [] : rec.roof === 'gable' ? [(xL + xR) / 2] : spans.map((_, i) => (edges[i] + edges[i + 1]) / 2);
  const down = P.raf.d / 2 * Math.hypot(1, m), cols = edges.map((e, i) => (i === 0 ? xL + half : i === n ? xR - half : e)), at = (x) => [x, Z(x) - down], foot = rec.base ? rec.bt : 0;
  const widths = bays.map((b, i) => (b + (bays[i + 1] ?? 0)) / 2);
  return { cols, foot, top: cols.map((x) => at(x)[1]), xL, xR, eave: rec.h, width: Math.max(...widths), length: bays.reduce((a, b) => a + b, 0), m, theta: Math.atan(m) * 180 / Math.PI, ridges, high: Math.max(...[xL, xR, ...ridges].map(Z)),
    spans: spans.map((_, i) => { const r = ridges.filter((x) => x > cols[i] + 1 && x < cols[i + 1] - 1); return { i, pts: [cols[i], ...r, cols[i + 1]].map(at) }; }) };
}

/** The answer for a form as it is stored, kept while nothing of it changes: the drawings ask for it each time they are made. */
const kept = new Map();
export function portalState(rec, profileOf) {
  if (!rec.check) return null; const P = ['col', 'raf', 'mid'].map((k) => { const p = profileOf(rec[k] || rec.col); return p && [p.name, p.d, p.bf, p.tf, p.tw]; }).concat(['purlin', 'girt'].map((k) => { const p = profileOf(rec[k]); return p && [p.name, p.kind, p.d, p.bf, p.c, p.t]; })), key = JSON.stringify([rec, P]);
  if (!kept.has(key)) { if (kept.size > 20) kept.clear(); const r = checkPortal(rec, rec.check, { profileOf }); kept.set(key, r.ok ? { status: r.status, util: r.util } : { status: 'none', why: r.why }); }
  return kept.get(key);
}

export function checkPortal(rec, set, { profileOf, rows: withRows = true }) {
  if (rec.can) return { ok: false, why: 'canopy' };
  if (rec.build === 'truss' || rec.build === 'joist') return { ok: false, why: rec.build };
  if (rec.build !== 'rolled') return { ok: false, why: 'tapered' };
  const P = { col: profileOf(rec.col), raf: profileOf(rec.raf), mid: profileOf(rec.mid || rec.col) };
  if ([P.col, P.raf, P.mid].some((p) => p?.kind !== 'I')) return { ok: false, why: 'section' };
  if (!GRADES['asce-aisc'][rec.material]) return { ok: false, why: 'steel' };
  const F = portalLines(rec, P); if (!F) return { ok: false, why: 'size' };
  const role = (i) => (i > 0 && i < F.cols.length - 1 ? 'mid' : 'col'), nodes = [], members = [], supports = [], held = [], sections = Object.entries(P).map(([k, p]) => ({ id: k, name: p.name, ...frameSection(p) }));
  const node = ([x, z]) => { const q = nodes.find((n) => Math.hypot(n.x - x, n.z - z) < 1); if (q) return q.id; const id = 'n' + (nodes.length + 1); nodes.push({ id, x, y: 0, z }); return id; };
  const add = (id, a, b, sec) => { members.push({ id, i: node(a), j: node(b), section: sec, material: 'steel', roll: 0, from: { part: id } }); return id; };
  const feet = F.cols.map((x) => node([x, F.foot]));
  const cols = F.cols.map((x, i) => add('c' + (i + 1), [x, F.foot], [x, F.top[i]], role(i)));
  const rafs = F.spans.flatMap((s) => s.pts.slice(1).map((b, k) => ({ id: add(`r${s.i + 1}.${k + 1}`, s.pts[k], b, 'raf'), a: s.pts[k], b, span: s, full: s.pts.slice(1).reduce((t, q, j) => t + Math.hypot(q[0] - s.pts[j][0], q[1] - s.pts[j][1]), 0) })));
  // every node stays in the plane of the frame; the feet are pinned or fixed in it
  for (const n of nodes) { const f = feet.includes(n.id); supports.push({ node: n.id, fix: [f, true, f, true, f && set.base === 'fixed', true].map(Number) }); if (!f) held.push(n.id); }

  // ---- the loads, one case each ----
  const s = F.width, W = 1e-3 * s, wPa = 1e-6 * s, cases = [], missing = [], none = [], line = (q, dir, w) => ({ type: 'udl', member: q, dir, w }), run = (r) => Math.abs(r.b[0] - r.a[0]), slope = (r) => Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
  const rho = STEEL.rho * 9.80665e-9, own = [...rafs.map((r) => slope(r) * sections.find((q) => q.id === 'raf').A), ...F.cols.map((_, i) => (F.top[i] - F.foot) * sections.find((q) => q.id === role(i)).A)].reduce((a, v) => a + v * rho, 0);
  const flat = rafs.reduce((a, r) => a + run(r), 0), long = rafs.reduce((a, r) => a + slope(r), 0), gravity = [];
  const put = (id, name, kind, loads, total = 0, self = 0) => { cases.push({ id, name, kind, selfWeight: self, loads }); if (total) gravity.push([id, total]); };
  if (set.dead === null) missing.push('dead');
  else if (!set.dead) none.push('dead');
  if (set.wall === null) missing.push('wall'); else if (!set.wall) none.push('wall');
  const wallW = (set.wall || 0) * W, outer = [0, F.cols.length - 1], tall = outer.map((i) => F.top[i] - F.foot), walls = wallW * (tall[0] + tall[1]);
  put('D', 'D', 'dead', [...rafs.map((r) => line(r.id, 'Z', -(set.dead || 0) * W)), ...(wallW ? outer.map((i) => line(cols[i], 'Z', -wallW)) : [])], own + (set.dead || 0) * W * long + walls, 1);
  for (const [k, id, kind] of [['live', 'Lr', 'roof'], ['snow', 'S', 'snow']]) {
    const q = set[k]; if (q === null) missing.push(k); else if (!q) none.push(k); else {
      const over = (list) => [list.map((r) => line(r.id, 'Z', -q * W * run(r) / slope(r))), q * W * list.reduce((a, r) => a + run(r), 0)];
      put(id, id, kind, ...over(rafs));
      // people and tools on every other span alone
      if (kind === 'roof' && F.spans.length > 1) for (const odd of [0, 1]) put(id + (odd + 1), `${id} (${F.spans.filter((p) => p.i % 2 === odd).map((p) => p.i + 1).join(', ')})`, kind, ...over(rafs.filter((r) => r.span.i % 2 === odd)));
    }
  }
  let wind = null;
  if (set.wind === null || set.wind?.v === null) missing.push('wind'); else if (set.wind === false) none.push('wind');
  else {
    const w = set.wind, h = Math.max((F.eave + F.high) / 2, 1), vee = rec.roof === 'duo' && F.spans.length > 1, g = { V: w.v, exposure: w.exp, Kzt: w.kzt, enclosure: w.enc, h, theta: F.theta };
    const across = roofWind({ ...g, L: F.xR - F.xL }), along = roofWind({ ...g, L: F.length, along: true }), bad = vee ? 'valley' : across.error || along.error || null;
    if (bad) { missing.push('wind'); wind = { bad }; } else {
      const qh = across.qh, qz = velocityPressure({ V: w.v, exposure: w.exp, z: Math.max(F.eave, h), Kzt: w.kzt, Kd: KD_BUILDING }), gc = ENCLOSURES[w.enc], first = cols[0], last = cols[cols.length - 1], wall = (cp, q, gi) => q * G_RIGID * cp - qh * gi;
      wind = { qh, qz, hL: across.hL, theta: F.theta };
      for (const way of [1, -1]) {
        const a = way > 0 ? first : last, b = way > 0 ? last : first, edge = way > 0 ? F.xL : F.xR, tag = way > 0 ? 'L' : 'R';
        across.cases.forEach((c) => {
          const loads = [line(a, 'X', way * wall(CP.windward, qz, c.gcpi) * wPa), line(b, 'X', -way * wall(CP.leeward, qh, c.gcpi) * wPa)];
          for (const r of rafs) {
            if (c.zones) {      // under 10°: by the distance from the windward edge
              const len = slope(r), at = (x) => (x - r.a[0]) / (r.b[0] - r.a[0]) * len;
              for (const z of c.zones) { const x = [edge + way * z.from, z.to === null ? edge + way * 1e9 : edge + way * z.to].sort((p, q) => p - q), lo = Math.max(r.a[0], x[0]), hi = Math.min(r.b[0], x[1]); if (hi - lo > 1) loads.push({ ...line(r.id, 'z', -z.p * wPa), a: at(lo), b: at(hi) }); }
            } else { const up = (r.b[1] - r.a[1]) * way > 0; loads.push(line(r.id, 'z', -(up ? c.windward : c.leeward) * wPa)); }
          }
          put(`W${tag}${c.cp === 'neg' ? 1 : 2}${c.gcpi > 0 ? '+' : '-'}`, `W${tag} ${c.cp === 'neg' ? 'a' : 'b'}${c.gcpi > 0 ? '+' : '-'}`, 'wind', loads);
        });
        // the least wind: on the wall and on the roof's upright projection at once
        const rise = rafs.filter((r) => (r.b[1] - r.a[1]) * way > 0);
        put(`Wmin${tag}`, `W${tag} min`, 'wind', [line(a, 'X', way * MIN_WALL_PSF * PSF * wPa), ...rise.map((r) => line(r.id, 'X', way * MIN_ROOF * wPa * Math.abs(r.b[1] - r.a[1]) / slope(r)))]);
      }
      // along the ridge: a frame near the windward end has the greatest suction over its whole width, and both walls are side walls
      for (const c of along.cases) put(`WA${c.cp === 'neg' ? 1 : 2}${c.gcpi > 0 ? '+' : '-'}`, `WA ${c.cp === 'neg' ? 'a' : 'b'}${c.gcpi > 0 ? '+' : '-'}`, 'wind', [line(first, 'X', wall(CP.side, qh, c.gcpi) * wPa), line(last, 'X', -wall(CP.side, qh, c.gcpi) * wPa), ...rafs.map((r) => line(r.id, 'z', -c.zones[0].p * wPa))]);
    }
  }
  let seis = null; const quake = set.seis && set.seis.sds !== null && set.seis.sd1 !== null ? set.seis : null;
  if (set.seis !== false && !quake) missing.push('seis'); else if (set.seis === false) none.push('seis');
  else {
    const q = quake, sys = systemById(q.sys), T = approxPeriod(sys.period, Math.max(...F.top) - F.foot), cs = seismicCs({ SDS: q.sds, SD1: q.sd1, S1: q.s1, R: sys.R, Ie: q.ie, T }), snow = typeof set.snow === 'number' ? 0.2 * set.snow * W * flat : 0, weight = own + (set.dead || 0) * W * long + walls / 2 + snow, V = cs.Cs * weight;
    seis = { V, Cs: cs.Cs, T, W: weight, R: sys.R, Cd: sys.Cd }; put('E', 'E', 'seismic', rafs.map((r) => line(r.id, 'X', V / long)));
  }
  // the notional load of each gravity case, across the roof
  for (const [id, total] of gravity) cases.push({ id: 'N' + id, name: 'N' + id, kind: 'other', selfWeight: 0, loads: rafs.map((r) => line(r.id, 'X', NOTIONAL * total / long)) });
  const made = asce7Combos(cases.filter((c) => c.kind !== 'other'), { method: 'lrfd', SDS: quake?.sds || 0, rho: quake?.rho || 1 }).combos.filter((c) => c.limit === 'strength'), combos = [];
  for (const c of made) for (const way of [1, -1]) combos.push({ ...c, id: c.id + (way > 0 ? 'a' : 'b'), factors: [...c.factors, ...c.factors.filter((f) => gravity.some(([g]) => g === f.case)).map((f) => ({ case: 'N' + f.case, f: way * f.f }))] });

  // ---- the forces, with the lower stiffness, and the strengths, with the true one ----
  const raw = { format: 'cadcraft-frame', version: 1, name: 'portal', nodes, sections, members, supports, cases, combos, materials: [{ id: 'steel', name: rec.material, ...STEEL }] }, soft = { ...raw, materials: [{ ...raw.materials[0], E: STEEL.E * SOFTER, G: STEEL.G * SOFTER }] };
  const mSoft = cleanFrame(soft).model, mTrue = cleanFrame(raw).model;
  mSoft.combos.forEach((c, i) => { c.limit ||= combos[i].limit; }); mTrue.combos.forEach((c, i) => { c.limit ||= combos[i].limit; });
  const sol = solveFrame(mSoft, { sets: mSoft.combos.map((c) => ({ id: c.id, kind: 'combo' })), secondOrder: true });
  if (!sol.ok) return { ok: false, why: 'unstable' };
  const overrides = {}; for (const r of rafs) overrides[r.id] = { ky: r.full / slope(r), ...(set.lbRaf ? { lb: set.lbRaf } : {}) };
  if (set.lbCol) for (const c of cols) overrides[c] = { lb: set.lbCol };
  const res = checkFrame(mTrue, sol, { code: 'asce-aisc', grade: rec.material, braced: 'both', overrides }); if (!res.ok) return { ok: false, why: res.error };
  const rows = [];
  for (const m of res.members) {
    // said of a rafter that goes on over the ridge: its length in the plane is that of the whole span here
    const k = members.find((q) => q.id === m.id).section, left = (m.partial || []).filter((w) => w !== 'spliced-length'), q = { role: k, name: P[k].name, util: m.util, status: m.status === 'not-checked' ? 'open' : m.util > 1 ? 'over' : left.length ? 'open' : 'ok', why: m.why || left[0] || null, id: m.check?.id, clause: m.check?.clause, set: made.find((c) => m.set && c.id === m.set.slice(0, -1))?.name || '', at: m.id };
    const i = rows.findIndex((r) => r.role === k), rank = (r) => (r.status === 'over' ? 1e3 : r.status === 'open' ? 1e2 : 0) + (r.util ?? 50); if (i < 0) rows.push(q); else if (rank(q) > rank(rows[i])) rows[i] = q;
  }
  const at = (id) => mSoft.nodes.findIndex((n) => n.id === id), reactions = { down: 0, up: 0, push: 0 };
  for (const c of mSoft.combos) { const R = sol.results['combo:' + c.id].reactions; for (const f of feet) { const i = 6 * at(f); reactions.down = Math.max(reactions.down, R[i + 2]); reactions.up = Math.max(reactions.up, -R[i + 2]); reactions.push = Math.max(reactions.push, Math.abs(R[i])); } }
  // how far it moves, with the true stiffness: the roof's own load down, and 0.6 of the wind sideways
  const move = solveFrame(mTrue, { sets: mTrue.cases.map((c) => ({ id: c.id, kind: 'case' })) }), of = (id, nd, d) => move.results['case:' + id].u[6 * at(nd) + d];
  let sag = null, sway = null, drift = null;
  const lower = (c, id) => { const k = mTrue.members.findIndex((m) => m.id === id), ax = move.prep.mem[k].ax, d = diagram(move.prep, move.results['case:' + c.id], k, 24); return Math.max(...d.x.map((_, i) => -(d.dx[i] * ax.ex[2] + d.dy[i] * ax.ey[2] + d.dz[i] * ax.ez[2]))); };
  for (const c of mTrue.cases) {
    if (c.kind === 'roof' || c.kind === 'snow') for (const sp of F.spans) { const L = sp.pts[sp.pts.length - 1][0] - sp.pts[0][0], v = Math.max(0, ...rafs.filter((r) => r.span === sp).map((r) => lower(c, r.id))); if (!sag || v / L > sag.v / sag.L) sag = { v, L }; }
    if (c.kind === 'wind' || c.kind === 'seismic') F.cols.forEach((x, i) => {
      const shake = c.kind === 'seismic', v = (shake ? seis.Cd / quake.ie : 0.6) * Math.abs(of(c.id, node([x, F.top[i]]), 0)), L = F.top[i] - F.foot;
      if (shake) { if (!drift || v / L > drift.v / drift.L) drift = { v, L }; } else if (!sway || v / L > sway.v / sway.L) sway = { v, L };
    });
  }
  const storey = 1 / DRIFT_LIMITS[quake?.ie >= 1.5 ? 'IV' : quake?.ie >= 1.25 ? 'III' : 'II'];
  for (const [q, n] of [[sag, set.sag], [sway, set.sway], [drift, storey]]) if (q) { q.limit = n; q.over = q.v > q.L / n; }
  // the purlins and girts, each as a beam over the frames
  const lay = withRows ? buildPortal(rec, { profileOf }).stats?.layout : null, R = withRows ? checkRows(rec, wind?.bad ? { ...set, wind: null } : set, { profileOf, lines: F, layout: lay }) : null, psag = R?.sag ? { ...R.sag, limit: set.sag, over: R.sag.v > R.sag.L / set.sag } : null, extra = [];
  if (R) { rows.push(...R.rows); missing.push(...R.missing); extra.push(...(R.rows.length ? ['rods'] : ['norows']), ...R.open); }
  // what a rule asks for and nobody looked at, though all the loads were given
  const doubt = [...(set.snow > 0 && F.m > 0 ? ['snow-uneven'] : []), ...(quake && quake.sys === 'steel-nd' && (quake.sds >= 0.5 || quake.sd1 >= 0.2) ? ['r3'] : []), ...(R?.doubt || [])];
  const over = rows.some((r) => r.status === 'over') || sag?.over || psag?.over || sway?.over || drift?.over, half = rows.some((r) => r.status === 'open') || missing.length > 0 || doubt.length > 0, utils = rows.map((r) => r.util).filter((v) => v !== null);
  return { ok: true, status: over ? 'over' : half ? 'open' : 'ok', rows, missing, none, doubt, open: [...extra, ...OPEN, ...(rec.haunchD > 0 ? ['haunch'] : [])], util: utils.length ? Math.max(...utils) : null, reactions, sag, psag, sway, drift, layout: lay, wind, seis, combos: combos.length, width: s, lines: F, model: mTrue, sol, move };
}

/**
 * Larger sections for what is over: the lightest one of the list that is heavier, stiffer and stronger by what is missing, and then all of it again; once nothing is over, lighter ones
 * than those found are tried. Then the purlins and girts, which change nothing of the frame. `fits(rec)` says whether the frame can still be made with them.
 */
export async function propose(rec, set, { profileOf, names, cold = [], fits = () => true, tick = async () => {} }) {
  const o = { profileOf, rows: false }; let now = { ...rec, mid: rec.mid || rec.col }, res = checkPortal(now, set, o), n = 0; const stuck = new Set(), from = {}, size = new Map();
  const of = (k) => { if (!size.has(k)) { const p = profileOf(k); size.set(k, p?.kind === 'I' ? { n: k, mass: p.mass, ...frameSection(p) } : null); } return size.get(k); };
  const S = (q) => q.Iy / q.shape.d, list = names.map(of).filter(Boolean).sort((a, b) => a.mass - b.mass || b.Iy - a.Iy), need = (r) => Math.max(...[r.sag, r.sway, r.drift].map((q) => (q?.over ? q.v / q.L * q.limit : 0)));
  for (let i = 0; i < 16 && res.ok && res.status === 'over'; i++) {
    const want = new Map(res.rows.filter((r) => r.status === 'over').map((r) => [r.role, r.util])), stiff = need(res); let moved = false;
    if (!want.size && stiff > 1) for (const k of ['col', 'raf']) want.set(k, 1);
    for (const [k, u] of want) {
      const was = of(now[k]), f = Math.min(1.6, Math.max(1.001, u)) ** 0.8, next = list.find((q) => q.mass > was.mass * 1.001 && q.Iy >= was.Iy * Math.max(1, Math.min(1.6, stiff)) && S(q) >= S(was) * f && fits({ ...now, [k]: q.n }));
      if (!next) { stuck.add(k); continue; }
      from[k] ??= now[k]; now = { ...now, [k]: next.n }; moved = true;
    }
    if (!moved) break;
    await tick(++n); res = checkPortal(now, set, o);
  }
  if (res.ok && res.status !== 'over') for (const k of Object.keys(from)) {
    const top = of(now[k]), u = res.rows.find((r) => r.role === k)?.util ?? 1;
    for (const q of list.filter((c) => c.mass < top.mass * 0.999 && c.mass > of(from[k]).mass && S(c) * 1.05 >= S(top) * u).slice(0, 8)) {
      const less = { ...now, [k]: q.n }; if (!fits(less)) continue;
      await tick(++n); const r = checkPortal(less, set, o); if (r.ok && r.status !== 'over') { now = less; res = r; break; }
    }
  }
  res = checkPortal(now, set, { profileOf });
  const weak = res.ok ? ['purlin', 'girt'].filter((k) => res.rows.some((r) => r.role === k && r.status === 'over') || (k === 'purlin' && res.psag?.over)) : [];
  if (weak.length) {
    const q = await proposeRows(now, res.wind?.bad ? { ...set, wind: null } : set, { profileOf, lines: res.lines, layout: res.layout }, { roles: weak, limit: set.sag, names: cold, fits, tick: () => tick(++n) });
    for (const [k, v] of Object.entries(q.to)) { from[k] = now[k]; now = { ...now, [k]: v }; } for (const k of q.stuck) stuck.add(k); res = checkPortal(now, set, { profileOf });
  }
  return { rec: now, res, stuck: [...stuck], changes: Object.entries(from).map(([role, f]) => ({ role, from: f, to: now[role] })) };
}
