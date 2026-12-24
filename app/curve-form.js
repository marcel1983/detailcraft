/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-form.js — what is typed for a rolled member (curve-ui.js), and what comes of it. No DOM. Millimeters, degrees.
 *
 *   formOf(m, part)       → the form filled in with what the member has: { kind: 'straight' | 'arc' | 'runs' | 'helix', arc, runs, helix, cut, keep }
 *     arc    { R, chord, rise, a, dev, by: [two of them, the last typed last], axis, side, follow }     follow: its ends, holes and connections go along the curve
 *     runs   [{ L } | { R, by: 'a' | 'dev' | 'chord' | 'rise', v, axis, side }]
 *     helix  { R, turn, H, climb, pitch, by: [two], way: 1 (counter-clockwise from above, start to end) | -1, down, sec }     sec, how the section stands: 'up' its web plumb and its
 *            top up, 'down' the same turned over, 'top' its web flat and its top away from the axis, 'bottom' the other way (standOf, secOf ↔ axis and side)
 *     cut    '' | 'start' | 'end' | 'both': these ends square to the line between the ends · keep: 'start' (the end goes where the runs take it) | the number of the straight run
 *            that takes what is left, so that both ends stay
 *   typed(form, group, key, value)  → the form with a figure typed: of figures that depend on each other the two typed last count
 *   solve(form, m, { profile, part }) → { patch } for model.updateMember, with { L, moved, shifted, said: { … } }; or { error, fills }: a key of 'curve.err.'
 *       moved: how far the end goes · shifted: the member was drawn by the top or bottom of its section, its line goes to the middle, the steel stays
 *   bender(L, profile, material)    → null or { R, D, ratio, strain, alpha, fy, known }: a bend the bender must be asked about (curve-shape.js tight)
 */
import { arcFrom, helixFrom, closeRuns, lineOfMember, placeAt, shapeFault, tight } from './curve-shape.js';
import { cleanCurve, riseFits } from './curve.js';
import { lineOf } from './curve-line.js';
import { follows } from './curve-edit.js';
import { voffFor, add, sub, mul, len, norm } from './geom.js';
import { materialOf } from './aisc/materials.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, fix = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? r3(v) : v]));
const ARC = ['R', 'chord', 'rise', 'a', 'dev'], HELIX = ['turn', 'H', 'climb', 'pitch'];
const D2R = Math.PI / 180;

/** Seen along the piece with its top up, +u is on the left; turning to the left, the axis is there too. */
export const standOf = (sec, way) => (sec === 'top' || sec === 'bottom' ? { axis: 'strong', side: sec === 'top' ? 1 : -1 } : { axis: 'weak', side: sec === 'up' ? -way : way });
export const secOf = (c) => (c.axis === 'strong' ? (c.side > 0 ? 'top' : 'bottom') : c.side === (c.turn < 0 ? 1 : -1) ? 'up' : 'down');

export function formOf(m) {
  const c = m.curve || null, W = lineOfMember(m), chord = W?.F.len || 0;
  const arc = { by: ['chord'], chord: r3(chord), axis: 'weak', side: 1, follow: true }, helix = { R: 2000, by: ['turn', 'H'], turn: 90, H: 1500, way: 1, down: false, sec: 'up' };
  const f = { kind: 'straight', arc, runs: [{ L: r3(chord / 4) }, { R: r3(chord / 2), by: 'a', v: 45, axis: 'weak', side: 1 }, { L: r3(chord / 4) }], helix: { ...helix, ...fix(helixFrom({ R: 2000, turn: 90, H: 1500 })) }, cut: c?.chordCut || '', keep: 'start' };
  if (c && !c.kind) { f.kind = 'arc'; Object.assign(arc, fix(arcFrom({ chord, rise: Math.abs(c.rise) })), { by: ['chord', 'rise'], axis: c.axis, side: c.rise < 0 ? -1 : 1, follow: false }); }
  if (c?.kind === 'runs') {
    f.runs = c.runs.map((r) => (r.R ? { R: r3(r.R), by: 'a', v: Math.round(r.a * 1e6) / 1e6, axis: r.axis, side: r.side } : { L: r3(r.L) })); f.kind = 'runs';
    if (c.runs.length === 1) { const r = c.runs[0]; f.kind = 'arc'; Object.assign(arc, fix(arcFrom({ R: r.R, a: r.a })), { by: ['R', 'chord'], axis: r.axis, side: r.side }); if (r.a >= 180) arc.by = ['R', 'a']; }
  }
  if (c?.kind === 'helix') { f.kind = 'helix'; f.helix = { ...fix(helixFrom({ R: c.R, turn: Math.abs(c.turn), H: Math.abs(c.H) })), by: ['turn', 'H'], way: c.turn < 0 ? -1 : 1, down: c.H < 0, sec: secOf(c) }; }
  return f;
}

export function typed(form, group, key, value) {
  const g = { ...form[group], [key]: value }, pair = group === 'arc' ? ARC : group === 'helix' ? HELIX : [];
  if (pair.includes(key)) {
    g.by = [...g.by.filter((k) => k !== key), key].slice(-2);
    if (group === 'helix' && g.by.includes('climb') && g.by.includes('pitch')) g.by = [g.by.includes('H') ? 'H' : 'turn', key];
  }
  const out = group === 'arc' ? arcFrom(Object.fromEntries(g.by.map((k) => [k, g[k]]))) : group === 'helix' ? helixFrom({ R: g.R, ...Object.fromEntries(g.by.map((k) => [k, g[k]])) }) : null;
  if (out && !out.error) { const { bend, ...rest } = fix(out); for (const k of Object.keys(rest)) if (!g.by.includes(k) && (k !== 'R' || group === 'arc')) g[k] = rest[k]; if (bend) g.bend = bend; }
  return { ...form, [group]: g };
}

/** One run as it is stored, from what is typed; { error } when it cannot be. */
function runOf(r) {
  if (r.L !== undefined) return Number(r.L) > 0 ? { L: Number(r.L) } : { error: 'over-zero' };
  const q = arcFrom({ R: r.R, [r.by]: r.v });
  return q.error ? q : { R: q.R, a: q.a, axis: r.axis, side: r.side };
}

export function solve(form, m, { profile, part = null, profiles = null } = {}) {
  void profiles;
  const W0 = lineOfMember(m), chord = W0.F.len, bad = (error, fills = {}) => ({ error, fills });
  if (form.kind === 'straight') return { patch: { curve: null }, L: null, moved: 0, shifted: false };
  // the steel is where it was: a member drawn by its top or bottom gets its line in the middle of its section
  const voff = voffFor(m.position, profile.depth), base = voff ? { ...m, start: add(m.start, mul(W0.F.v, voff)), end: add(m.end, mul(W0.F.v, voff)), position: 'middle' } : m;
  const done = (curve, place, more = {}) => {
    const clean = cleanCurve({ ...curve, ...(form.cut ? { chordCut: form.cut } : {}) }); if (!clean) return bad('figures');
    const f = shapeFault(clean, lineOf(clean).chord, profile); if (f) return bad(f.key, f.fills);
    const end = place.end, was = base.end;
    return { patch: { curve: clean, position: 'middle', ...place, ...more }, L: lineOf(clean), moved: len(sub(end, was)), shifted: !!voff };
  };
  if (form.kind === 'arc') {
    const g = form.arc, q = arcFrom(Object.fromEntries(g.by.map((k) => [k, g[k]]))); if (q.error) return bad(q.error);
    const same = Math.abs(q.chord - chord) < 0.02, x = W0.F.x, rise = r3(q.rise) * g.side;
    if (!g.follow) {   // as an arc has always been kept: over the line between the ends
      if (form.cut) return bad('cut-follow');
      const c = same ? chord : r3(q.chord); if (!riseFits(c, rise)) return bad('half');
      const r = arcFrom({ chord: c, rise: Math.abs(rise) }), reach = (g.axis === 'weak' ? profile.width : profile.depth) / 2; if (r.R <= reach) return bad('inner', { r: r3(r.R), min: r3(reach) });
      if (m.curve?.kind && m.holes.length + m.cuts.length) return bad('back');
      const end = same ? m.end : add(m.start, mul(x, c)); return { patch: { curve: { rise, axis: g.axis }, start: m.start, end }, L: lineOf({ rise, axis: g.axis }, c), moved: len(sub(end, m.end)), shifted: false };
    }
    const runs = [{ R: q.R, a: q.a, axis: g.axis, side: g.side }], curve = { kind: 'runs', runs };
    if (same) runs[0].a = 2 * Math.asin(Math.min(1, chord / 2 / q.R)) / D2R * (q.a > 180 ? -1 : 1) + (q.a > 180 ? 360 : 0);   // to the last digit: the ends stay
    const old = m.curve && !m.curve.kind && same && Math.abs(Math.abs(m.curve.rise) - Math.abs(rise)) < 0.002 && m.curve.axis === g.axis && Math.sign(m.curve.rise) === g.side ? follows(m, part) : null;
    return done(curve, { start: base.start, end: same ? base.end : add(base.start, mul(x, lineOf(cleanCurve(curve) || curve).chord)), rotation: m.rotation }, old?.holes ? { holes: old.holes, cuts: old.cuts } : {});
  }
  if (form.kind === 'runs') {
    if (!form.runs.length) return bad('none');
    let runs = form.runs.map(runOf); const i = runs.findIndex((r) => r.error); if (i >= 0) return bad('run', { n: i + 1, why: runs[i].error });
    if (!runs.some((r) => r.R)) return bad('none');
    const k = form.keep === 'start' ? -1 : Number(form.keep);
    if (k >= 0) { if (runs[k]?.L === undefined) return bad('keep'); runs = closeRuns(runs, chord, k); if (!runs) return bad('keep-far', { chord: r3(chord) }); }
    const curve = cleanCurve({ kind: 'runs', runs }); if (!curve) return bad('figures');
    if (k >= 0 || Math.abs(lineOf(curve).chord - chord) < 0.02) return done(curve, { start: base.start, end: base.end, rotation: m.rotation });
    const q = lineOfMember(base).at(0); return done(curve, placeAt(curve, q.p, q.x, q.v));   // it goes on in the direction it leaves its start
  }
  const g = form.helix, q = helixFrom({ R: g.R, ...Object.fromEntries(g.by.map((k) => [k, g[k]])) }); if (q.error) return bad(q.error);
  const curve = cleanCurve({ kind: 'helix', R: q.R, turn: q.turn * g.way, H: q.H * (g.down ? -1 : 1), ...standOf(g.sec, g.way) }); if (!curve) return bad('figures');
  return done(curve, helixAt(curve, base.start, lineOfMember(base).at(0).x));
}

/** Where a helix goes that starts at P and leaves it, seen from above, along the direction `way`: its axis is plumb. */
export function helixAt(curve, P, way) {
  const flat = Math.hypot(way[0], way[1]), h = flat > 0.05 ? [way[0] / flat, way[1] / flat, 0] : [1, 0, 0], th = Math.abs(curve.turn) * D2R, run = curve.R * th, l = Math.hypot(run, curve.H), T = [h[0] * run / l, h[1] * run / l, curve.H / l];
  const out = curve.turn > 0 ? [h[1], -h[0], 0] : [-h[1], h[0], 0], side = mul(out, curve.side);   // away from the axis; seen from above the piece turns to its left when turn > 0
  const V = curve.axis === 'strong' ? side : norm([T[1] * side[2] - T[2] * side[1], T[2] * side[0] - T[0] * side[2], T[0] * side[1] - T[1] * side[0]]);   // v = x × u
  return placeAt(curve, P, T, V);
}

const NAMED = [[/S?\s?235/i, 235], [/S?\s?275/i, 275], [/S?\s?355/i, 355]];
export function bender(L, profile, material) {
  if (!L) return null;
  const k = profile.kind, product = ['RHS', 'CHS'].includes(k) ? 'hss' : 'shape'; let fy = 0;
  for (const p of [product, 'shape', 'hss', 'pipe', 'plate']) { const q = materialOf(material, { product: p, thickness: profile.tf || profile.t || profile.tw || 10 }); if (q.ok) { fy = q.fy; break; } }
  if (!fy) fy = NAMED.find(([re]) => re.test(material || ''))?.[1] || 0;
  const w = tight(L, profile, fy || 250); return w && { ...w, fy: fy || 250, known: !!fy };
}
