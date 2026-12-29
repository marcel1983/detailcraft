/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-kit.js — what the generators (gen-truss.js, gen-portal.js, gen-spiral.js) set their steel out with. No DOM. Millimeters, z up.
 *
 * A generator works in its own axes: x along the piece, y to the left of it, z up, from the record's `origin` turned by `angle` in plan. The kit
 * turns that into the model's: members with their rotation, plates from an outline in space, connections and welds that name members by their KEY.
 *
 *   new Kit({ origin, angle, profileOf })
 *     .bar(key, { type, profile, material, a, b, v | u, name, attach, ... })   a member from a to b with its section's v (or u) along that direction
 *     .plate(key, { loop | rect, n, t, material, holes, attach, ... })         a flat plate: its corners on its middle plane, n across it
 *     .bevel(key, prep)     the straight edges of that plate prepared for a weld (prep.js), the bevel open to the upper face
 *     .cut(key, end, p, n)                                                      a bar's end cut on the plane through p square to n; false when it is too sharp
 *     .conn(key, body)      '#key' in any value or name of the body stands for that member's id
 *     .weld(key, a, b, { size, type, most, field })                            welds where bar or plate a touches b, found on the made steel (gen-make.js); path: the line itself, on a, when it is known
 *     .drill(key, at, axis, d)                                                  a hole in a member where the line through `at` along `axis` goes through it
 *     .through(key, { at, axis, grip, d, hole, on })                            a bolt from its head's face `at` along `axis`, and its hole in each member of `on`
 *     .bolt(key, { ... })   a bolt put in one by one      .under(key, { ... })   holes in what the piece stands on, found in the model
 *     .profiles             sections that no catalog has, of the form's own: [{ name, kind, D, t }] (gen-make.js adds those that are used)
 *     .note(code, fills)    what the model around it lacks: gen.note.<code>
 *     .say(code, fills, hard)                                                   a problem, in words of the language file: gen.prob.<code>
 *     .done(stats) → { members, conns, welds, bolts, unders, problems, stats }
 */
import { add, sub, mul, dot, cross, norm, len, frame, toWorld, faceCut } from './geom.js';
import { plateFromWorld, rotationFor } from './plate.js';
import { plateName } from './profiles.js';
import { shellOf } from './shell.js';
import { lineOf } from './curve-line.js';

export const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
export const mm = (v) => String(Math.round(v * 10) / 10);
export const MOST = Object.freeze({ members: 5000, conns: 5000, welds: 50000, bolts: 50000 });   // what one form may make

/** Twice the area between an arc of an outline and its chord: q [x, y, bulge], bulge the tangent of a quarter of its sweep. */
const bow = (q, r) => { if (!q[2]) return 0; const a = 4 * Math.atan(q[2]), R = Math.hypot(r[0] - q[0], r[1] - q[1]) / 2 / Math.sin(a / 2); return R * R * (a - Math.sin(a)); };

/** What a plate cut to these points weighs, kg: a piece out of round weighs what the lists say of it. */
export const cutKg = (pts, t) => Math.abs(pts.reduce((s, q, i) => { const r = pts[(i + 1) % pts.length]; return s + q[0] * r[1] - r[0] * q[1] + bow(q, r); }, 0)) / 2 * t * 7.85e-6;

/** Plates as they are bought, mm: the next one no thinner than t. */
const BOUGHT = [3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 35, 38, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100];
export const realPlate = (t) => BOUGHT.find((b) => b >= t - 0.05) || Math.ceil(t);

/** The middle of a section's area, from the middle of its box: [u, v]. */
export function middleOfArea(p) {
  let A = 0, U = 0, V = 0;
  for (const loop of p.loops || []) loop.forEach(([u, v], i) => { const q = loop[(i + 1) % loop.length], c = u * q[1] - q[0] * v; A += c; U += (u + q[0]) * c; V += (v + q[1]) * c; });
  return Math.abs(A) < 1e-9 ? [0, 0] : [U / (3 * A), V / (3 * A)];
}

/** '6x1500', '3 x 2000 1500', '1500 1500': the spacings, or null when a word of it is not one; at most `most`. */
export function spacings(text, most = 60) {
  const out = [];
  for (const w of String(text ?? '').trim().replace(/(\d)\s*[x*×]\s*(\d)/gi, '$1x$2').split(/[\s,;]+/).filter(Boolean)) {
    const m = /^(\d{1,3})x(\d+(?:\.\d+)?)$/.exec(w), n = m ? Number(m[1]) : 1, d = m ? Number(m[2]) : Number(w);
    if (!(d > 0) || !(n > 0) || !Number.isFinite(d) || out.length + n > most) return null;
    for (let i = 0; i < n; i++) out.push(d);
  }
  return out.length ? out : null;
}
/** The places of spacings one after the other, from 0. */
export const places = (list) => list.reduce((a, d) => [...a, r3(a[a.length - 1] + d)], [0]);

// ---- fields of a record as a file or a person gives them ----
export const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
export const txt = (v, d, n = 40) => { const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n); return s || d; };
export const num = (v, lo, hi, d) => { const n = v === '' || v === null || v === undefined ? NaN : Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? r3(n) : d; };
export const pick = (v, list, d) => (list.includes(v) ? v : d);
export const turn360 = (a) => ((a % 360) + 360) % 360;
export const place = (raw) => ({ origin: [0, 1, 2].map((i) => num(raw?.origin?.[i], -1e7, 1e7, 0)), angle: turn360(num(raw?.angle, -3600, 3600, 0)) });

export class Kit {
  constructor({ origin = [0, 0, 0], angle = 0, profileOf }) {
    const a = angle * Math.PI / 180;
    this.o = origin; this.c = Math.cos(a); this.s = Math.sin(a); this.profileOf = profileOf;
    if (Math.abs(this.c) < 1e-12) this.c = 0; if (Math.abs(this.s) < 1e-12) this.s = 0;
    this.members = []; this.by = new Map(); this.conns = []; this.welds = []; this.bolts = []; this.unders = []; this.problems = []; this.notes = []; this.missing = new Set(); this.drills = []; this.profiles = [];
  }
  D(d) { return [this.c * d[0] - this.s * d[1], this.s * d[0] + this.c * d[1], d[2]]; }
  W(p) { return add(this.o, this.D(p)); }
  /** A section by its name; one that is not known is said once, and stops the piece from being made. */
  sec(name) { const p = this.profileOf(name); if (!p && !this.missing.has(name)) { this.missing.add(name); this.say('section', { name }, true); } return p; }
  say(code, fills = {}, hard = false) { if (this.problems.length < 200 && !this.problems.some((p) => p.code === code && JSON.stringify(p.fills) === JSON.stringify(fills))) this.problems.push({ code, fills, ...(hard ? { hard: true } : {}) }); }
  /** What the model lacks for all of it to be made, told with what was made: gen.note.<code>. */
  note(code, fills = {}) { if (this.notes.length < 40) this.notes.push({ code, fills }); }
  put(m) { this.members.push(m); this.by.set(m.key, m); return m; }
  bar(key, { type = 'beam', a, b, v, u, holes = [], cuts = [], ...more }) {
    const start = this.W(a).map(r3), end = this.W(b).map(r3), f0 = frame(start, end, 0);
    let rotation = 0;
    if (v) rotation = rotationFor(start, end, this.D(v)); else if (u) { const w = this.D(u); rotation = turn360(Math.round(Math.atan2(dot(w, f0.v), dot(w, f0.u)) * 180 / Math.PI * 1e6) / 1e6); }
    return this.put({ key, type, start, end, rotation, position: 'middle', holes, cuts: [...cuts], ...more });
  }
  /** loop: [[x, y, z, bulge?]] on the middle plane, inner: loops cut out of it; n across it. Holes: [{ at: [x, y, z], d, slot? }]. */
  /** like: { of, turn, up }: the same as plate `of` turned about the vertical through the origin and raised, exactly, so that the pieces number as one. */
  plate(key, { loop, inner = [], n, t, holes = [], like = null, ...more }) {
    const was = like && this.by.get(like.of);
    if (was) {
      const o = this.W([0, 0, 0]), c = Math.cos(like.turn), s = Math.sin(like.turn), go = (p) => [o[0] + (p[0] - o[0]) * c - (p[1] - o[1]) * s, o[1] + (p[0] - o[0]) * s + (p[1] - o[1]) * c, p[2] + like.up].map(r3);
      const start = go(was.start), end = go(was.end), f = frame(was.start, was.end, was.rotation), up = Math.abs(f.x[2]) > 0.9998;   // one that stands upright is turned by its rotation, not by its line
      return this.put({ ...structuredClone(was), key, start, end, ...(up ? { rotation: turn360(rotationFor(start, end, [f.v[0] * c - f.v[1] * s, f.v[0] * s + f.v[1] * c, f.v[2]])) } : {}), ...more });
    }
    const g = plateFromWorld({ loops3: [loop, ...inner].map((l) => l.map((p) => [...this.W(p), ...(p[3] ? [p[3]] : [])])), normal: this.D(n), thickness: t, holes: holes.map((h) => ({ at: this.W(h.at), d: h.d })) });
    if (g.error) { this.say('plate', { key }, true); return null; }
    return this.put({ key, type: 'plate', profile: plateName(g.t, g.w), start: g.start, end: g.end, rotation: g.rotation, position: 'middle', outline: g.outline || null, holes: g.holes.map((h, i) => ({ ...h, ...(holes[i].slot ? { slot: holes[i].slot } : {}) })), cuts: [], ...more });
  }
  bevel(key, prep) {
    const m = this.by.get(key), f = frame(m.start, m.end, m.rotation), pts = m.outline?.pts || [0, 0, 0, 0].map(() => []); m.preps = pts.flatMap((p, edge) => (p[2] ? [] : [{ edge, ...prep, side: f.v[2] > 0 ? 'near' : 'far' }]));
  }
  /** A rectangle round c: `l` along x, `w` across, on the plane they span. */
  rect(key, { c, x, y, l, w, ...more }) {
    const at = (i, j) => add(c, add(mul(x, i * l / 2), mul(y, j * w / 2)));
    return this.plate(key, { loop: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n: cross(x, y), ...more });
  }
  cut(key, end, p, n) {
    const m = this.by.get(key), f = frame(m.start, m.end, m.rotation), P = this.sec(m.profile); if (!P) return true;
    const N = this.D(n), Q = this.W(p), nx = dot(N, f.x); if (Math.abs(nx) < 0.05) return false;
    const F = { c: dot(N, sub(Q, f.o)) / nx, ku: -dot(N, f.u) / nx, kv: -dot(N, f.v) / nx }, s = end === 'start' ? 1 : -1, x0 = end === 'start' ? 0 : f.len;
    const back = s * (F.c - x0) - Math.abs(F.ku) * P.width / 2 - Math.abs(F.kv) * P.depth / 2;
    if (back < 0) {   // the longest point of the steel is past the end of the line: the line goes on to it
      const q = toWorld(f, x0 + s * back, 0, 0); m[end] = q.map(r3);
      if (end === 'start') { F.c -= s * back; f.len -= back; f.o = m.start; } else f.len -= back;
    }
    if (Math.hypot(F.ku, F.kv) < 3e-4) { m[end] = toWorld(f, F.c, 0, 0).map(r3); m.cuts = m.cuts.filter((q) => q.end !== end); return true; }   // square (to 0.02°; geom.js faceCut writes no cut under 0.01°): it stops there
    const c = faceCut(F, end, f, P.width, P.depth, end === 'start' ? 0 : f.len);
    if (c === null) return false;
    if (c) { if (c.kind === 'plumb' && Math.abs(c.back) < 0.005) c.back = 0; m.cuts = [...m.cuts.filter((q) => q.end !== end), c]; }
    return true;
  }
  conn(key, body) { this.conns.push({ key, body }); }
  weld(key, a, b, o = {}) { this.welds.push({ key, a, b, ...o, ...(o.path ? { path: o.path.map((p) => this.W(p)) } : {}) }); }
  bolt(key, b) { this.bolts.push({ key, ...b, at: this.W(b.at).map(r3), axis: this.D(b.axis) }); }
  under(key, u) { this.unders.push({ key, ...u, at: u.at.map((p) => this.W(p).map(r3)), c: this.W(u.c) }); }
  drill(key, at, axis, d) { this.drills.push({ key, at, axis, d }); }
  through(key, { at, axis, grip, d, hole, on, grade = 'A325', kind = 'BOLT', length = 0 }) {
    for (const k of on) this.drill(k, at, axis, hole);
    this.bolt(key, { d, length: length || Math.ceil((grip + 1.2 * d + 8) / 5 - 1e-9) * 5, grade, kind, at, axis, ...(kind === 'BOLT' && !length ? { grip } : {}) });   // grip: a new form's bolts have their standard's length (gen-make.js fitted)
  }
  /** The holes, once every end is cut: x is from where the member starts now. */
  drilled() {
    for (const { key, at, axis, d } of this.drills) {
      const m = this.by.get(key); if (!m) continue;
      const P = this.profileOf(m.profile), f = frame(m.start, m.end, m.rotation), w = this.D(axis), q = sub(this.W(at), f.o), u = dot(q, f.u), v = dot(q, f.v), flat = m.type === 'plate', web = !flat && Math.abs(dot(w, f.u)) > 0.7;
      const h = { face: flat ? 'plate' : web ? 'web' : v >= 0 ? 'top' : 'bottom', x: r3(dot(q, f.x)), y: r3(web ? v : u), d };
      if (web && (P?.kind === 'RHS' || P?.kind === 'CHS') && this.oneWall?.has(key)) h.wall = u >= 0 ? 1 : -1;
      m.holes.push(h);
    }
    this.drills = [];
  }
  done(stats = {}) {
    this.drilled();
    for (const k of ['welds', 'bolts']) if (this[k].length > MOST[k]) this.say('many', { n: this[k].length, max: MOST[k] }, true);
    if (this.members.length > MOST.members || this.conns.length > MOST.conns) this.say('many', { n: Math.max(this.members.length, this.conns.length), max: MOST.members }, true);
    let kg = 0;
    for (const m of this.members) {
      const p = this.profileOf(m.profile); if (!p) continue;
      if (m.shell) { kg += shellOf(m.shell, len(sub(m.end, m.start)), p.t).area * p.t * 7.85e-6; continue; }
      if (m.curve?.kind) { kg += p.mass * lineOf(m.curve).dev / 1000; continue; }   // rolled: as long as its line, not as the chord
      const pts = m.outline?.pts; kg += pts ? cutKg(pts, p.t) - (m.outline.inner || []).reduce((s, l) => s + cutKg(l, p.t), 0) : p.mass * len(sub(m.end, m.start)) / 1000;
    }
    return { ...(this.profiles.length ? { profiles: this.profiles } : {}), members: this.members, conns: this.conns, welds: this.welds, bolts: this.bolts, unders: this.unders, problems: this.problems, ...(this.notes.length ? { notes: this.notes } : {}), stats: { ...stats, kg: Math.round(kg), members: this.members.length } };
  }
}
export { add, sub, mul, dot, cross, norm, len };
