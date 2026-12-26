/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — layout only; every word comes through `w(key, vars)` from the app's language file (foot.sheet.*) */
/**
 * foot-sheet.js — the reinforcement drawing of a footing and the table of all of them, as display lists like those of rc/sheets.js (rc-ui.js shows
 * and saves them together). Nothing is stored. No DOM. mm.
 *
 *   footingKinds(ctx, only) → [kind]     one for each mark, and for each set of plates and rods on it: { mark, f (the one drawn), rows: [{ f, turn, place }],
 *                                        bars: [{ group, mark }], plates, untied, problems }
 *                                        ctx = { state, built, marks, schedule }; only: the footing with this id alone
 *   footingSheet(kind, o) → sheet        plan, two sections, the bars, the pedestals, notes; o as in rc/sheets.js, and o.n, o.total
 *   footingTables(kinds, o) → [sheet]    the table: mark, number, places, size, levels, bars, volume, weight; o.first, o.total
 *
 * The plan and both sections are at one scale and in the footing's own axes. A section shows every bar on it: those along it once, those across it as
 * points. With a top mat the plan shows the bottom mat in its lower half and the top mat in its upper half.
 */
import { sheetKit, sketch } from './rc/sheets.js';
import { tessellate } from './rc/bars.js';
import { BARS, barPolyline, footingVolume } from './rebar.js';
import { inFoot, topOf, placesForm, usesMore } from './foot-rec.js';
import { pedestal, matsOf, lapPlan } from './foot-more.js';
import { bandOf, rowsOf } from './foot-rows.js';
import { footingsUnder } from './base-footing.js';
import { sizeText } from './dim-style.js';
import { boltLen } from './bolt-text.js';
import { placeOf } from './site-places.js';

const SCALES = [5, 10, 20, 25, 50, 75, 100, 125, 200, 250, 500], fmt = (v) => String(Math.round(v)), r1 = (v) => Math.round(v * 10) / 10 + 0;
const level = (v) => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '±') + Math.abs(Math.round(v));
const PLATE = 0.45, OUT = 0.5, BAR = 0.35, THIN = 0.18, MAX_PED = 4;

// ---- what is drawn ----
/** The base plates tied to a footing and their rods, in the footing's axes, heights from its top. */
function platesOn(ctx, f, way) {
  const { state, built } = ctx, L = ([x, y, z]) => { const [a, b] = inFoot(f, x, y); return [way * a, way * b, z - f.top]; };
  return state.connections.filter((c) => c.extra?.footing === f.id).flatMap((c) => {
    const p = built.byId.get(c.id + '.plate'); if (!p) return [];
    const half = p.profile.width / 2, x = p.frame.x, u = p.frame.u, o = p.frame.o, at = (s, k, e) => L(o.map((v, i) => v + x[i] * s + u[i] * k + p.frame.v[i] * ((p.voff || 0) + e)));
    const t = p.profile.depth ?? p.profile.t, round = c.params.bpRound === 1, C = at(p.length / 2, 0, 0);
    const ring = round ? Array.from({ length: 36 }, (_, i) => [C[0] + Math.cos(i * Math.PI / 18) * p.length / 2, C[1] + Math.sin(i * Math.PI / 18) * p.length / 2, C[2]]) : [[0, -half], [p.length, -half], [p.length, half], [0, half]].map(([s, k]) => at(s, k, 0));
    const zs = [at(0, 0, -t / 2)[2], at(0, 0, t / 2)[2]].sort((a, b) => a - b);
    const rods = built.bolts.filter((b) => b.conn === c.id && b.kind === 'ANCHORBOLT').map((b) => { const h = L(b.head), e = L(b.head.map((v, k) => v + b.axis[k] * b.length)); return { x: h[0], y: h[1], z0: Math.min(h[2], e[2]), z1: Math.max(h[2], e[2]), d: b.d, grade: b.grade || '', said: sizeText(b.d) + ' × ' + boltLen(b) }; });
    return [{ ring, z0: zs[0], z1: zs[1], size: round ? [p.length] : [p.length, p.profile.width], t, grout: c.params.grout || 0, rods, voids: (built.footings.find((r) => r.f.id === f.id)?.pockets || []).filter((q) => q.conn === c.id).map((q) => ({ at: L([...q.at.slice(0, 2), 0]), turn: Math.atan2(q.way[1], q.way[0]) - (f.rotation || 0) * Math.PI / 180, long: q.long, wide: q.wide, z0: q.bottom - f.top, z1: q.top - f.top })) }];
  });
}
const formOf = (list) => JSON.stringify(list.map((p) => JSON.stringify([p.ring.map((q) => q.map(r1)).sort(), r1(p.z1), r1(p.t), p.grout, p.rods.map((r) => [r1(r.x), r1(r.y), r1(r.z0), r1(r.z1), r.d, r.grade].join()).sort(), p.voids.map((v) => [r1(v.at[0]), r1(v.at[1]), v.long, v.wide, r1(v.z0), r1(v.z1)])])).sort());
const places = (f, sg) => JSON.stringify(['peds', 'more'].map((k) => (f[k] || []).map((p) => [r1(sg * p.x), r1(sg * p.y)].join()).sort()));

export function footingKinds(ctx, only = null) {
  const kinds = new Map(), { state, built, marks, schedule } = ctx;
  for (const { f, bars, pockets } of built.footings) {
    if (only && f.id !== only) continue;
    const mark = marks?.footingMark?.get(f.id) || f.id, plates = platesOn(ctx, f, 1), forms = [formOf(plates), formOf(platesOn(ctx, f, -1))];
    let kind = null, turn = 0;
    // one whose plates or places are those of the first turned half round is the same, standing the other way
    for (const k of kinds.get(mark) || []) { const i = k.forms[0] === forms[0] && places(k.f, 1) === places(f, 1) ? 0 : k.forms[0] === forms[1] && places(k.f, 1) === places(f, -1) ? 1 : -1; if (i >= 0) { kind = k; turn = i * 180; break; } }
    if (!kind) {
      const untied = state.connections.filter((c) => c.type === 'baseplate' && !c.extra?.footing && footingsUnder(state, c)[0]?.id === f.id).length;
      kind = { mark, f, bars: schedule.byFooting.get(f.id) || [], polys: bars, plates, untied, forms, rows: [], problems: 0, volume: footingVolume(f, pockets) }; kinds.set(mark, [...(kinds.get(mark) || []), kind]);
    }
    kind.problems += built.problems.filter((p) => (p.ref === f.id && !p.aside) || state.connections.some((c) => c.id === p.ref && c.extra?.footing === f.id)).length;
    kind.rows.push({ f, turn: (((f.rotation || 0) + turn) % 360 + 360) % 360, place: placeOf(state, [f.x, f.y, f.top - f.H], [f.x, f.y, f.top]) });
  }
  const out = [...kinds.values()].flat(), many = new Map(); for (const k of out) many.set(k.mark, (many.get(k.mark) || 0) + 1);
  const no = new Map(); for (const k of out) if (many.get(k.mark) > 1) { const n = (no.get(k.mark) || 0) + 1; no.set(k.mark, n); k.part = n; }   // the same concrete and bars with other rods
  return out.sort((a, b) => a.mark.localeCompare(b.mark, undefined, { numeric: true }) || (a.part || 0) - (b.part || 0));
}
const nameOf = (k, o) => (k.part ? o.w('foot.sheet.part', { mark: k.mark, n: k.part }) : k.mark);
export const kgOf = (k) => k.bars.reduce((s, { group: g }) => s + g.count * g.length / 1000 * BARS.get(g.bar).mass, 0);
/** Its bars by mark: the same mark for the same use once. */
function barRows(k) {
  const rows = new Map();
  for (const [i, { group: g, mark }] of k.bars.entries()) { const key = mark + '|' + g.role, r = rows.get(key), s = g.spacing ? fmt(g.spacing) : ''; if (!r) rows.set(key, { mark, g, layer: LAYER(g, i, k.f), count: g.count, s: s ? [s] : [] }); else { r.count += g.count; if (s && !r.s.includes(s)) r.s.push(s); } }
  return [...rows.values()];
}
const LAYER = (g, i, f) => g.key || (f.lap ? '' : ['bx', 'by'][i] || '');

// ---- the drawing of one ----
export function footingSheet(kind, o) {
  const K = sheetKit(o), { S, P, T, C, dimH, dimV } = K, { f } = kind, name = nameOf(kind, o), n = kind.rows.length, w = o.w, bars = kind.bars.map(({ group, mark }, i) => ({ g: group, mark, layer: LAYER(group, i, f) }));
  const cut = (s, max, h) => { if (o.textWidth(s, h) <= max) return s; let q = s; while (q.length > 1 && o.textWidth(q + '…', h) > max) q = q.slice(0, -1); return q + '…'; };
  const local = ([x, y, z]) => { const [a, b] = inFoot(f, x, y); return [a, b, z - f.top]; }, line = (g, set, seg = 4) => barPolyline(g, set, seg).map(local);
  const narrow = S.w < 280, zone = narrow ? { x: 12, y: S.h * 0.44, w: S.w - 24, h: S.h * 0.56 - 34 } : { x: 12, y: 14, w: S.w - 24 - 134, h: S.h - 48 };
  const area = zone, col = narrow ? { x: 14, w: S.w - 28, top: S.h * 0.44 - 6, low: 50 } : { x: S.w - 142, w: 130, top: S.h - 17, low: 50 };
  const tall = Math.max(topOf(f) - f.top, ...kind.plates.flatMap((p) => [p.z1, ...p.rods.map((r) => r.z1)]), ...bars.flatMap(({ g }) => (g.sets[0] ? line(g, g.sets[0]).map((q) => q[2]) : []))), Ht = f.H + tall;
  // the three views at one scale: the sections one under the other, or side by side under the plan
  const L0 = 24, GAP = 34, VG = 38, fit = (s) => { const L = f.L / s, B = f.B / s, H = Ht / s; const up = (right) => (!narrow && zone.x + right > S.w - 194 ? 38 : 0); if (L + B + L0 * 2 + GAP <= zone.w && B + H + VG + 34 + up(L + B + L0 * 2 + GAP + 16) <= zone.h) return 'side'; if (L + L0 + 26 <= zone.w && B + 2 * H + 2 * VG + 30 + up(L0 + (L + B) / 2 + 18) <= zone.h) return 'stack'; return ''; };
  const scale = SCALES.find(fit) || SCALES[SCALES.length - 1], how = fit(scale) || 'stack', s = 1 / scale, X = zone.x + L0 + f.L * s / 2, Yp = zone.y + zone.h - 16 - f.B * s / 2, Ya = Yp - f.B * s / 2 - VG - tall * s, XB = how === 'side' ? X + f.L * s / 2 + GAP + L0 + f.B * s / 2 : X, Yb = how === 'side' ? Ya : Ya - f.H * s - VG - tall * s;
  const box = (x0, y0, x1, y1, st = { w: OUT }) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { closed: true, ...st });

  // the plan
  const px = (x) => X + x * s, py = (y) => Yp + y * s, half = !!f.upper;
  T(w('foot.sheet.plan', { scale: '1:' + scale }), px(-f.L / 2), py(f.B / 2) + 15, 3, { bold: true });
  box(px(-f.L / 2), py(-f.B / 2), px(f.L / 2), py(f.B / 2));
  const clip = (a, b, up) => { if (!half) return [a, b]; const sg = up ? 1 : -1, u = sg * a[1], v = sg * b[1]; if (u < 0 && v < 0) return null; if (u >= 0 && v >= 0) return [a, b]; const k = u / (u - v), m = [a[0] + (b[0] - a[0]) * k, 0]; return u >= 0 ? [a, m] : [m, b]; };
  const inPed = (x, y) => (f.peds || []).some((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(y - p.y) < p.d / 2);
  for (const { g, layer } of bars) for (const set of g.sets) {
    const pts = line(g, set, 3);
    if (/^[bu][xy]$/.test(layer)) { const up = layer[0] === 'u'; for (let i = 1; i < pts.length; i++) { const q = clip(pts[i - 1], pts[i], up); if (q && Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > 1) P(q.map(([x, y]) => [px(x), py(y)]), { w: 0.2 }); } }
    else if (g.shape === 'L' || layer === 'pl') { const top = pts.reduce((a, b) => (b[2] > a[2] ? b : a)); C([px(top[0]), py(top[1])], Math.max(0.35, BARS.get(g.bar).db / 2 * s), { fill: true }); }   // a bar that stands up
  }
  if (half) { P([[px(-f.L / 2) - 4, py(0)], [px(f.L / 2) + 4, py(0)]], { w: THIN, dash: [6, 1.5, 1, 1.5] }); }
  (f.peds || []).forEach((p, i) => { box(px(p.x - p.w / 2), py(p.y - p.d / 2), px(p.x + p.w / 2), py(p.y + p.d / 2), { w: OUT }); T('P' + (i + 1), px(p.x + p.w / 2) + 0.8, py(p.y + p.d / 2) + 0.8, 2.4, { bold: true }); });
  for (const p of kind.plates) { P(p.ring.map(([x, y]) => [px(x), py(y)]), { w: THIN, dash: [2, 1], closed: true }); rodsOnPlan(p, px, py, s); }
  function rodsOnPlan(p, X1, Y1, k) {
    for (const r of p.rods) { const R = Math.max(0.6, r.d / 2 * k); C([X1(r.x), Y1(r.y)], R, { w: 0.3 }); P([[X1(r.x) - R - 0.7, Y1(r.y)], [X1(r.x) + R + 0.7, Y1(r.y)]], { w: 0.13 }); P([[X1(r.x), Y1(r.y) - R - 0.7], [X1(r.x), Y1(r.y) + R + 0.7]], { w: 0.13 }); }
    for (const v of p.voids) { const c = Math.cos(v.turn), e = Math.sin(v.turn); P([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [X1(v.at[0] + (c * i * v.long - e * j * v.wide) / 2), Y1(v.at[1] + (e * i * v.long + c * j * v.wide) / 2)]), { w: THIN, closed: true }); }
  }
  // dimensions: from side to side by way of what stands on it, then the whole; the ranges of the mats' bars on the other two sides
  const centres = [...(f.starters.on ? [[0, 0]] : []), ...(f.more || []).map((p) => [p.x, p.y]), ...(f.peds || []).map((p) => [p.x, p.y]), ...(!f.peds && !f.more ? kind.plates.map((p) => [(Math.min(...p.ring.map((q) => q[0])) + Math.max(...p.ring.map((q) => q[0]))) / 2, (Math.min(...p.ring.map((q) => q[1])) + Math.max(...p.ring.map((q) => q[1]))) / 2]) : [])];
  const B0 = f.band ? rowsOf(f, bandOf(f).along || 'x').band : null, edges = (k) => (B0 && k === (B0.along === 'y' ? 0 : 1) ? [B0.x0, B0.x1].filter((v) => [-(k ? f.B : f.L) / 2, B0.at, (k ? f.B : f.L) / 2].every((e) => Math.abs(v - e) * s > 7)).map(r1) : []),
    chain = (k, size) => [...new Set([-size / 2, ...edges(k), ...centres.map((c) => r1(c[k])), size / 2])].sort((a, b) => a - b), cx = chain(0, f.L), cy = chain(1, f.B);
  if (cx.length > 2) for (let i = 1; i < cx.length; i++) dimH(px(cx[i - 1]), px(cx[i]), py(-f.B / 2) - 10.5, py(-f.B / 2) - 1, cx[i] - cx[i - 1]);
  dimH(px(-f.L / 2), px(f.L / 2), py(-f.B / 2) - (cx.length > 2 ? 17 : 10.5), py(-f.B / 2) - 1, f.L);
  if (cy.length > 2) for (let i = 1; i < cy.length; i++) dimV(py(cy[i - 1]), py(cy[i]), px(-f.L / 2) - 7, px(-f.L / 2) - 1, cy[i] - cy[i - 1]);
  dimV(py(-f.B / 2), py(f.B / 2), px(-f.L / 2) - 14, px(-f.L / 2) - 1, f.B);
  const said = (layer, zone) => { const of = bars.filter((b) => b.layer === layer && b.g.zone === zone); if (!of.length) return null; const by = new Map(); for (const b of of) by.set(b.mark, (by.get(b.mark) || 0) + b.g.count); return { marks: [...by].map(([m, c]) => c + '×' + m), bar: o.barLabel(of[0].g.bar) + ' @' + fmt(of[0].g.spacing), mat: half ? w(layer[0] === 'u' ? 'foot.sheet.upper-half' : 'foot.sheet.lower-half') : '', sets: of.flatMap((b) => b.g.sets.map((q) => line(b.g, q)[0])) }; };
  const range = (layer, across, a, lift) => {   // from the first bar to the last, with what they are; the short bars outside their band only by number, mark and spacing
    const zones = [...new Set(bars.filter((b) => b.layer === layer).map((b) => b.g.zone))]; for (const z of zones) reach(layer, across, a, lift, z, B0 && z !== undefined && z !== B0.zone);
  };
  const reach = (layer, across, a, lift, zone, small) => {
    const q = said(layer, zone); if (!q || (across && half && layer[0] === 'b' && Math.min(...q.sets.map((v) => v[1])) > 0)) return;   // a part all in the half that shows the top mat is in the note
    if (small) { q.bar = q.bar.split(' ').pop(); q.mat = ''; } const vs = q.sets.map((v) => v[across]), sg = layer[0] === 'u', lo = Math.min(...vs), hi = Math.max(...vs);
    if (across) { const x = a + lift, y0 = py(half && sg ? Math.max(0, lo) : lo), y1 = py(half && !sg ? Math.min(0, hi) : hi); P([[x, y0], [x, y1]], { w: THIN }); for (const y of [y0, y1]) P([[x - 1, y], [x + 1, y]], { w: BAR }); const say = small ? [q.marks.join(' + ') + ' ' + q.bar] : [...(q.mat ? [q.mat] : []), ...q.marks, q.bar], h = 2.8, at = (y0 + y1) / 2 + say.length * h / 2, m = !half ? at : sg ? Math.max(at, py(0) + say.length * h + 0.5) : Math.min(at, py(0) - 0.5); say.forEach((v, i) => T(v, x + 1.8, m - (i + 0.8) * h, 2)); }
    else { const y = a + lift; P([[px(lo), y], [px(hi), y]], { w: THIN }); for (const x of [lo, hi]) P([[px(x), y - 1], [px(x), y + 1]], { w: BAR }); const text = (q.mat ? q.mat + ': ' : '') + q.marks.join(' + ') + '  ' + q.bar, room = area.w - L0, wide = small ? Math.max((hi - lo) * s, 6) + 3 : room, sm = [text, q.marks.join(' + '), q.bar].find((v) => o.textWidth(v, 1.8) <= wide) ?? ''; T(small ? sm : cut(text, room, 2.2), px((lo + hi) / 2), y + 0.9, small || o.textWidth(text, 2.2) > (hi - lo) * s - 2 ? 1.8 : 2.2, { align: 'center' }); }
  };
  range('bx', 1, px(f.L / 2), 8); range('ux', 1, px(f.L / 2), 8); range('by', 0, py(f.B / 2), 3); range('uy', 0, py(f.B / 2), 7.6);
  // where the sections look
  for (const [a, b, letter, look] of [[[px(-f.L / 2) - 3, py(-f.B / 2) + 3], [px(f.L / 2) + 3, py(-f.B / 2) + 3], 'A', [0, 1]], [[px(f.L / 2) - 3, py(-f.B / 2) - 3], [px(f.L / 2) - 3, py(f.B / 2) + 14], 'B', [-1, 0]]]) for (const [q, e] of [[a, b], [b, a]]) {
    const l = Math.hypot(e[0] - q[0], e[1] - q[1]), u = [(e[0] - q[0]) / l, (e[1] - q[1]) / l]; P([q, [q[0] + u[0] * 2.5, q[1] + u[1] * 2.5]], { w: 0.7 });
    const e2 = [q[0] + look[0] * 3, q[1] + look[1] * 3], n2 = [look[1] * 0.8, look[0] * 0.8]; P([q, e2], { w: BAR }); P([[e2[0] - look[0] * 1.3 + n2[0], e2[1] - look[1] * 1.3 + n2[1]], e2, [e2[0] - look[0] * 1.3 - n2[0], e2[1] - look[1] * 1.3 - n2[1]]], { w: BAR });   // the way it looks
    T(letter, q[0] - u[0] * 1.8, q[1] - u[1] * 1.8 - 1, 2.6, { align: 'center', bold: true });
  }

  // the sections
  const section = (letter, x0, y0, a, size, across) => {
    const sx = (q) => x0 + q[a] * s, sy = (z) => y0 + z * s, seen = new Set(), once = (pts, st) => { const key = pts.map((q) => q.map((v) => v.toFixed(1)).join()).join(' '); if (seen.has(key)) return; seen.add(key); P(pts, st); };
    const e = size / 2 * s, left = x0 - e, right = x0 + e;
    T(w('foot.sheet.section', { name: letter + '–' + letter, scale: '1:' + scale }), left, sy(tall) + 5, 3, { bold: true });
    box(left, sy(-f.H), right, sy(0));
    for (const p of f.peds || []) { const at = (a ? p.y : p.x) * s, h = (a ? p.d : p.w) * s / 2; once([[x0 + at - h, sy(0)], [x0 + at - h, sy(p.h)], [x0 + at + h, sy(p.h)], [x0 + at + h, sy(0)]], { w: OUT }); }
    for (const { g, layer } of bars) for (const set of g.sets) {
      if (layer === 'pw' || layer === 'pd' || layer === 'ph') continue;   // the crossties and further closed ties are in the pedestal's own section
      const pts = line(g, set, 4);
      if (layer && layer[1] === (a ? 'x' : 'y') && layer[0] !== 'p') { const q = pts.reduce((m, v) => (layer[0] === 'u' ? (v[2] > m[2] ? v : m) : v[2] < m[2] ? v : m)); const id = 'o' + sx(q).toFixed(1) + sy(q[2]).toFixed(1); if (!seen.has(id)) { seen.add(id); C([sx(q), sy(q[2])], Math.max(0.35, BARS.get(g.bar).db / 2 * s), { fill: true }); } }
      else once(pts.map((q) => [sx(q), sy(q[2])]), { w: layer === 'pt' ? THIN : BAR });
    }
    for (const p of kind.plates) {
      const v = p.ring.map((q) => q[a]), lo = Math.min(...v), hi = Math.max(...v), at = (x) => x0 + x * s;
      box(at(lo), sy(p.z0), at(hi), sy(p.z1), { w: PLATE });
      if (p.grout > 0) box(at(lo), sy(p.z0 - p.grout), at(hi), sy(p.z0), { w: THIN });
      for (const r of p.rods) { const d = Math.max(0.35, r.d / 2 * s), x = at(a ? r.y : r.x); once([[x - d, sy(r.z0)], [x - d, sy(r.z1)], [x + d, sy(r.z1)], [x + d, sy(r.z0)], [x - d, sy(r.z0)]], { w: 0.25 }); }
      for (const q of p.voids) { const c = Math.abs(Math.cos(q.turn)), k = Math.abs(Math.sin(q.turn)), h = (a ? k * q.long + c * q.wide : c * q.long + k * q.wide) / 2; box(at(q.at[a] - h), sy(q.z0), at(q.at[a] + h), sy(q.z1), { w: THIN, dash: [2, 1] }); }
    }
    dimV(sy(-f.H), sy(0), left - 7, left - 1, f.H);
    const hs = [...new Set((f.peds || []).map((p) => p.h))]; hs.slice(0, 2).forEach((h, i) => dimV(sy(0), sy(h), left - 7 - 7 * i, left - 1, h));
    const pro = [...new Set([...(f.starters.on ? [f.starters.projection] : []), ...(f.more || []).map((q) => q.projection)].filter((v) => v > 0))]; pro.slice(0, 2).forEach((v, i) => dimV(sy(0), sy(v), right + 7 + 7 * i, right + 1, v));
    dimH(left, right, sy(-f.H) - 7, sy(-f.H) - 1, across);
    if (kind.rows.every((r) => Math.abs(r.f.top - f.top) < 0.5)) for (const z of [...new Set([-f.H, 0, ...hs])]) { const y = sy(z), x = right + (pro.length ? 12 + 7 * Math.min(1, pro.length - 1) : 4); P([[right + 0.8, y], [x + 9, y]], { w: 0.13 }); P([[x, y], [x - 1.1, y + 1.8], [x + 1.1, y + 1.8]], { w: THIN, closed: true }); T(level(f.top + z), x + 1.8, y + 0.6, 2); }
  };
  section('A', X, Ya, 0, f.L, f.L); section('B', XB, Yb, 1, f.B, f.B);

  // the pedestals from above, each kind once
  const own = []; (f.peds || []).forEach((p, i) => { const key = JSON.stringify({ ...p, x: 0, y: 0 }) + formOf(kind.plates.filter((q) => q.ring.some(([x, y]) => inPed(x, y) && Math.abs(x - p.x) < p.w / 2 && Math.abs(y - p.y) < p.d / 2)).map((q) => ({ ...q, ring: q.ring.map(([x, y, z]) => [x - p.x, y - p.y, z]), rods: q.rods.map((r) => ({ ...r, x: r.x - p.x, y: r.y - p.y })), voids: [] }))), had = own.find((q) => q.key === key); if (had) had.nos.push(i + 1); else own.push({ key, p, nos: [i + 1] }); });
  const rows = barRows(kind), shown = own.slice(0, MAX_PED), cell = shown.length ? col.w / shown.length : 0, most = shown.length ? Math.min(62, Math.max(44, cell)) : 0;
  const notes = notesOf(kind, o, own), wrap = notes.flatMap((q) => lines(q, col.w, 2.2, o)), noteH = wrap.length * 3.3 + 3;
  const detail = most && col.top - col.low - most - noteH - 14 < rows.length * 3.7 ? 46 : most, free = col.top - col.low - detail - noteH - 14, step = Math.max(3.7, Math.min(7, free / Math.max(1, rows.length))), max = Math.max(3, Math.floor(free / step)), list = rows.length > max ? rows.slice(0, max - 1) : rows;
  // the list
  const cols = [['mark', 12], ['size', 10], ['shape', 14], ['count', 8], ['spacing', 12], ['cut', 11], ['a', 10], ['b', 9], ['c', 8], ['used', 0]], xs = []; cols.reduce((x, [, q]) => { xs.push(x); return x + q; }, col.x);
  let y = col.top;
  P([[col.x, y], [col.x + col.w, y]], { w: BAR }); cols.forEach(([key], i) => T(w('foot.sheet.col.' + key), xs[i] + 0.8, y - 3.6, 1.9, { bold: true })); y -= 5; P([[col.x, y], [col.x + col.w, y]], { w: 0.25 });
  for (const r of list) {
    const d = o.scheduleDims(r.g.shape, r.g.dims), t = y - step / 2 - 0.8, val = (v) => (v === undefined ? '' : fmt(v));
    [r.mark, o.barLabel(r.g.bar), '', String(r.count), r.count > 1 ? r.s.join('/') : '', fmt(r.g.length), val(d.A), val(d.B), val(d.C), cut(/^[bu][xy]$/.test(r.layer) ? w('foot.sheet.role.' + r.layer) : r.g.role, col.x + col.w - xs[9] - 1, 1.8)].forEach((q, i) => { if (q) T(q, xs[i] + 0.8, t, i === 9 ? 1.8 : 2.1, { bold: !i }); });
    if (step < 5.2 && !/^[SLU]$/.test(r.g.shape)) T(o.shapeCode(r.g.shape), xs[2] + 0.8, t, 2.1); else sketch(K, r.g.shape, xs[2], y - step + 0.3, 13, step - 0.6); y -= step; P([[col.x, y], [col.x + col.w, y]], { w: 0.13 });
  }
  if (list.length < rows.length) { T(w('foot.sheet.more-bars', { n: rows.length - list.length }), col.x + 0.8, y - 3.6, 2.1, { bold: true }); y -= step; }
  y -= 4;
  shown.forEach(({ p, nos }, i) => {
    const cx0 = col.x + cell * (i + 0.5), room = Math.min(cell - 18, detail - 19), ds = SCALES.find((q) => p.w / q <= room && p.d / q <= room) || 500, k = 1 / ds, cy0 = y - 9 - p.d * k / 2, X1 = (x) => cx0 + (x - p.x) * k, Y1 = (v) => cy0 + (v - p.y) * k, G = pedestal(f, p);
    T(cut(w('foot.sheet.ped', { nos: nos.map((q) => 'P' + q).join(', '), scale: '1:' + ds }), cell - 2, 2.4), cx0, y - 3.5, 2.4, { bold: true, align: 'center' });
    box(X1(p.x - p.w / 2), Y1(p.y - p.d / 2), X1(p.x + p.w / 2), Y1(p.y + p.d / 2));
    for (const [px0, py0] of G.at) C([X1(p.x + px0), Y1(p.y + py0)], Math.max(0.4, G.b.db / 2 * k), { fill: true });
    const ties = bars.filter((b) => b.layer === 'pt' || b.layer === 'pw' || b.layer === 'pd' || b.layer === 'ph'), hi = Math.max(...[...G.zs.low, ...G.zs.main, ...G.zs.top]);
    for (const { g } of ties) for (const set of g.sets) { const q = set.pts.map(local), m = [0, 1].map((j) => (Math.min(...q.map((v) => v[j])) + Math.max(...q.map((v) => v[j]))) / 2), z = q[0][2]; if (Math.abs(m[0] - p.x) < p.w / 2 && Math.abs(m[1] - p.y) < p.d / 2 && (set.level === undefined ? Math.abs(z + f.top - hi) < 3 * G.q.db : set.level === G.zs.low.length + G.zs.main.length + G.zs.top.length - 1)) P(tessellate(q, g.rc, 5).map((v) => [X1(v[0]), Y1(v[1])]), { w: 0.25 }); }
    for (const q of kind.plates) if (q.ring.some(([x, v]) => Math.abs(x - p.x) < p.w / 2 && Math.abs(v - p.y) < p.d / 2)) { P(q.ring.map(([x, v]) => [X1(x), Y1(v)]), { w: THIN, dash: [2, 1], closed: true }); rodsOnPlan(q, X1, Y1, k); }
    dimH(X1(p.x - p.w / 2), X1(p.x + p.w / 2), Y1(p.y - p.d / 2) - 5.5, Y1(p.y - p.d / 2) - 1, p.w); dimV(Y1(p.y - p.d / 2), Y1(p.y + p.d / 2), X1(p.x - p.w / 2) - 4, X1(p.x - p.w / 2) - 1, p.d);
  });
  y -= detail;
  wrap.forEach((q, i) => T(q, col.x, y - 3 - i * 3.3, 2.2));
  const title = w('foot.sheet.title', { mark: name });
  K.frameAndTitle(title, w('foot.sheet.sub', { n, size: [f.L, f.B, f.H].map(fmt).join(' × ') }), o.n || 1, o.total || 1);
  return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-footing', scale, labels: [...new Set(rows.map((r) => r.mark))] };
}

/** A text in lines no wider than `max`. */
function lines(text, max, h, o) {
  const out = []; let at = '';
  for (const q of String(text).split(' ')) { const next = at ? at + ' ' + q : q; if (at && o.textWidth(next, h) > max) { out.push(at); at = q; } else at = next; }
  if (at) out.push(at); return out;
}
/** The ties of a pedestal up from the footing: 50 + 4 × 190 + 56. */
function tieSteps(G, f) {
  const zs = [...G.zs.main, ...G.zs.top].map((z) => z - f.top), runs = [];
  zs.forEach((z, i) => { const d = Math.round(z - (i ? zs[i - 1] : 0)), last = runs[runs.length - 1]; if (last && Math.abs(last.d - d) <= 1) last.n++; else runs.push({ d, n: 1 }); });
  return runs.map((r) => (r.n > 1 ? r.n + ' × ' : '') + r.d).join(' + ');
}
/** The bars of a mat along the footing: 3 @245 + 12 @142 + 3 @245. */
const listOf = (rows) => rows.zones.map((z) => z.n + ' @' + fmt(z.s)).join(' + ');
function notesOf(kind, o, own) {
  const { f } = kind, w = o.w, n = kind.rows.length, out = [], levels = [...new Set(kind.rows.map((r) => Math.round(r.f.top)))].sort((a, b) => a - b), kg = kgOf(kind);
  out.push(w('foot.sheet.note.concrete', { conc: f.concrete || '?', cover: fmt(f.mat.cover) }) + (usesMore(f) ? ' ' + w('foot.sheet.note.fy', { fy: fmt(f.fy) }) : ''));
  own.forEach(({ p, nos }) => { const G = pedestal(f, p); out.push(w('foot.sheet.note.ped', { nos: nos.map((q) => 'P' + q).join(', '), size: [p.w, p.d].map(fmt).join(' × '), h: fmt(p.h), top: level(f.top + p.h), bars: G.n + ' ' + o.barLabel(p.long.bar), tie: o.barLabel(p.ties.bar), s: fmt(p.ties.s), cover: fmt(p.cover) }) + (G.zs.top.length ? ' ' + w('foot.sheet.note.top-ties', { n: G.zs.top.length }) : '') + ' ' + w('foot.sheet.note.tie-steps', { steps: tieSteps(G, f) }) + (G.zs.low.length ? ' ' + w('foot.sheet.note.tie-low', { n: G.zs.low.length, s: fmt(p.ties.s) }) : '') + (G.lap ? ' ' + w('foot.sheet.note.ped-lap', { len: fmt(G.lap.len) }) : '')); });
  if (levels.length > 1 || !f.peds) out.push(w('foot.sheet.note.levels', { top: levels.map(level).join(', '), bottom: levels.map((z) => level(z - f.H)).join(', ') }));
  const band = bandOf(f), Rb = f.band && !band.why ? rowsOf(f, band.along) : null, short = BARS.get(f.L > f.B ? f.mat.barY : f.mat.barX);
  if (Rb) out.push(w('foot.sheet.note.band', { n: Rb.zones[Rb.band.zone].n, all: Rb.n, wide: fmt(band.wide), way: Rb.band.along === 'x' ? 'L' : 'B', list: listOf(Rb) }));
  else if (!band.why && short.set !== 'bs') out.push(w('foot.sheet.note.even', { pct: fmt(band.share * 100), wide: fmt(band.wide), way: band.along === 'x' ? 'L' : 'B' }));
  if (f.lap) {   // only the mats that are lapped, each by its name
    const all = matsOf(f).map((m) => [m, lapPlan(f, m)]).filter(([, p]) => p.at);
    for (const apart of [true, false]) {
      const list = all.filter(([, p]) => p.apart === apart).map(([m, p]) => w(m.key[0] === 'u' ? 'foot.sheet.upper-half' : 'foot.sheet.lower-half') + ' ' + o.barLabel(m.b.name) + ' ' + fmt(p.len));
      if (list.length) out.push(w(apart ? 'foot.sheet.note.laps' : 'foot.sheet.note.laps-beside', { list: [...new Set(list)].join(', '), stock: fmt(f.lap.stock) }));
    }
  }
  const groups = new Map(); for (const q of [...(f.starters.on ? [f.starters] : []), ...(f.more || [])]) { const text = w('foot.sheet.note.starters', { bar: o.barLabel(q.bar), n: q.nx + ' × ' + q.ny, at: fmt(q.sx) + ' × ' + fmt(q.sy), up: fmt(q.projection) }); groups.set(text, (groups.get(text) || 0) + 1); }
  for (const [text, m] of groups) out.push((m > 1 ? m + ' × ' : '') + text);
  const plates = new Map(); for (const p of kind.plates) { const r = p.rods[0], key = w('foot.sheet.note.plate', { size: (p.size.length > 1 ? p.size.map(fmt).join(' × ') : 'Ø' + fmt(p.size[0])) + ' × ' + r1(p.t), grout: fmt(p.grout) }) + (r ? ' ' + w('foot.sheet.note.rods', { n: p.rods.length, d: r.said, grade: r.grade, up: fmt(r.z1 - (p.z0 - p.grout)), deep: fmt(p.z0 - p.grout - r.z0) }) : ''); plates.set(key, (plates.get(key) || 0) + 1); }
  for (const [text, m] of plates) out.push((m > 1 ? m + ' × ' : '') + text);
  if (kind.untied) out.push(w('foot.sheet.note.untied', { n: kind.untied }));
  out.push(w('foot.sheet.note.amount', { m3: kind.volume.toFixed(2), kg: kg.toFixed(1), n, m3all: (kind.volume * n).toFixed(2), kgall: (kg * n).toFixed(1) }));
  out.push(w('foot.sheet.note.places', { list: kind.rows.map((r) => r.place + (r.turn > 0.05 && r.turn < 359.95 ? ' (' + r1(r.turn) + '°)' : '')).join('; ') }));
  if (o.frame) out.push(...o.frame);      // the moment frame said of the columns (rc-frame.js listFrame)
  if (o.loadsFrom) out.push(...o.loadsFrom(kind.rows));      // only of loads taken from the analysis (foundation-from.js)
  if (kind.problems) out.push(w('foot.sheet.note.problems', { n: kind.problems }));
  return out;
}

// ---- the table of all ----
export function footingTables(kinds, o) {
  const w = o.w, S = o.paper, cols = [['mark', 14], ['n', 8], ['where', 40], ['size', 28], ['levels', 24], ['conc', 20], ['bottom', 42], ['upper', 42], ['starters', 32], ['peds', 58], ['m3', 14], ['kg', 16]], full = cols.reduce((q, [, v]) => q + v, 0), kx = (S.w - 28) / full, h = 2 * Math.min(1.1, Math.max(0.62, kx));
  const xs = []; cols.reduce((x, [, v]) => { xs.push(x); return x + v * kx; }, 14);
  const mat = (m) => [o.barLabel(m.barX) + ' @' + fmt(m.sX) + ' L', o.barLabel(m.barY) + ' @' + fmt(m.sY) + ' B'], starter = (q) => `${q.nx} × ${q.ny} ${o.barLabel(q.bar)}, ${fmt(q.projection)}`, tally = (list) => { const m = new Map(); for (const q of list) m.set(q, (m.get(q) || 0) + 1); return [...m].map(([q, c]) => (c > 1 ? c + ': ' : '') + q); };
  const data = kinds.map((k) => {
    const { f } = k, tops = [...new Set(k.rows.map((r) => Math.round(r.f.top)))].sort((a, b) => a - b), n = k.rows.length;
    const cells = [[nameOf(k, o)], [String(n)], k.rows.map((r) => r.place + (r.turn > 0.05 && r.turn < 359.95 ? ' (' + r1(r.turn) + '°)' : '') + ';'), [[f.L, f.B, f.H].map(fmt).join(' × ')], tops.map((z) => level(z) + ' / ' + level(z - f.H)), [f.concrete || '?'], [...mat(f.mat), ...(f.band && !bandOf(f).why ? [w('foot.sheet.t.band', { way: bandOf(f).along === 'x' ? 'L' : 'B', list: listOf(rowsOf(f, bandOf(f).along)) })] : []), ...(f.lap ? [w('foot.sheet.t.stock', { stock: fmt(f.lap.stock) })] : [])], f.upper ? mat(f.upper) : ['–'], tally([...(f.starters.on ? [starter(f.starters)] : []), ...(f.more || []).map(starter)]), tally((f.peds || []).map((p) => `${fmt(p.w)} × ${fmt(p.d)} × ${fmt(p.h)}, ${pedestal(f, p).n} ${o.barLabel(p.long.bar)}, ${o.barLabel(p.ties.bar)} @${fmt(p.ties.s)}`)), [(k.volume * n).toFixed(2)], [(kgOf(k) * n).toFixed(1)]];
    const text = cells.map((list, i) => (i === 2 ? lines(list.join(' ').replace(/;$/, ''), cols[i][1] * kx - 1.6, h, o) : list.flatMap((q) => lines(q, cols[i][1] * kx - 1.6, h, o)))); for (const i of [8, 9]) if (!text[i].length) text[i] = ['–'];
    return text;
  });
  const top = S.h - 42, low = 52, line = h * 1.55, room = (top - low - 9) / line, pages = [[]]; let used = 0;
  for (const row of data) { let rest = row; while (rest) { const need = Math.max(...rest.map((c) => c.length)) + 0.7; if (used && used + need > room) { pages.push([]); used = 0; } if (need <= room) { pages[pages.length - 1].push(rest); used += need; rest = null; } else { const m = Math.floor(room - 0.7); pages[pages.length - 1].push(rest.map((c) => c.slice(0, m))); rest = rest.map((c, i) => (i ? c.slice(m) : c)); used = room; } } }
  const all = kinds.reduce((q, k) => { q.n += k.rows.length; q.m3 += k.volume * k.rows.length; q.kg += kgOf(k) * k.rows.length; return q; }, { n: 0, m3: 0, kg: 0 }), title = w('foot.sheet.table');
  return pages.map((rows, i) => {
    const K = sheetKit(o), { P, T } = K; let y = top;
    P([[14, y], [S.w - 14, y]], { w: BAR }); cols.forEach(([key], j) => T(w('foot.sheet.t.' + key), xs[j] + 0.8, y - h - 1.8, h, { bold: true })); y -= h + 4; P([[14, y], [S.w - 14, y]], { w: 0.25 });
    for (const r of rows) { r.forEach((c, j) => c.forEach((q, m) => T(q, xs[j] + 0.8, y - line * (m + 0.9), h, { bold: !j }))); y -= line * (Math.max(...r.map((c) => c.length)) + 0.7); P([[14, y], [S.w - 14, y]], { w: 0.13 }); }
    if (i === pages.length - 1) T(w('foot.sheet.t.total', { n: all.n, m3: all.m3.toFixed(2), kg: all.kg.toFixed(1) }), 15, y - 5, 2.6, { bold: true });
    K.frameAndTitle(title, w('foot.sheet.t.sub'), (o.first || 0) + i + 1, o.total || pages.length);
    return { w: S.w, h: S.h, paper: S.key, items: K.items, dims: K.dims, title, kind: 'rc-footings', rows: rows.map((r) => r[0][0]) };
  });
}
