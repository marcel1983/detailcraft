// SPDX-License-Identifier: Apache-2.0
/**
 * stair-kit.js: the tools the steel of a stair with turns, landings and storeys is made with (stair-steps.js, stair-landing.js, stair-make.js, and what stair-more.js adds). Host-free.
 *
 *   sizesOf(rec, profileOf)        → the stringer as it stands: { kind, sw (its width), sd (its depth), tw, inner (from the clear width's edge out to the face treads are fixed to), rot(side) }
 *   makeKit(rec, G, profileOf)     → { W (a, b, z → world), H(q) (the unit vector of a heading), deg(q) (its angle in plan), prof(name), mat(name), add(part) → key, weld(w), bolt(b), say(code, fills, hard),
 *                                      beam(o), post(o), tilted(o), part(key) }
 *   beam({ key, group, role, sec, a, b, za, zb, toes, planes, attachTo, type })   a straight piece between plan points a and b at the heights of its middle; toes 'left' | 'right' of the way it runs (channels)
 *   post({ key, group, role, sec, at, z0, z1, q, attachTo })                       a plumb piece, turned with the heading q
 * Heights here are over the stair's foot (rec.z); part.start and part.end are in the model. A part's `rotation` is the member's own: see geom.js frame.
 */
import { DIRS } from './stair-path.js';

const R = Math.PI / 180;
export const r1 = (v) => Math.round(v * 10) / 10;
export const thin = (p) => (p ? p.t ?? p.tw ?? Math.min(p.width, p.depth) : 6);
/** A fillet between two sections: as thick as the thinner of them, 6 mm at most, whole millimeters. A starting value, not design. */
export const filletOf = (a, b) => Math.max(3, Math.floor(Math.min(6, thin(a), thin(b)) + 1e-6));
export const roundOf = (p) => (p ? (p.kind === 'CHS' ? Math.PI * p.width : 2 * (p.width + p.depth)) : 0);
/** The same round an end cut on a slope across its depth: k is the cosine between the piece and what its cut faces (a round one: an ellipse, by Ramanujan's rule). */
export const roundCut = (p, k) => { if (!p) return 0; const a = p.depth / k, b = p.width; if (p.kind !== 'CHS') return 2 * (a + b); return Math.PI / 2 * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); };

export function sizesOf(rec, profileOf) {
  const p = profileOf(rec.stringer), two = rec.sides === 2, plate = p?.kind === 'PL';
  const sw = p ? (plate ? p.t : p.width) : 60, sd = p ? (plate ? p.b : p.depth) : 250, tw = p ? p.tw ?? p.t ?? 6 : 6;
  const inner = p?.kind === 'C' ? (rec.toes === 'in' ? sw - tw : 0) : p?.kind === 'I' ? sw / 2 - tw / 2 : 0;
  return { p, kind: p?.kind || null, two, sw, sd, tw, tf: p?.tf ?? tw, inner, rot: (sg) => (plate ? 90 : p?.kind === 'C' ? ((sg > 0) === (rec.toes === 'out') ? 0 : 180) : 0) };
}

export function makeKit(rec, G, profileOf) {
  const c = Math.cos(rec.dir * R), s = Math.sin(rec.dir * R), secs = new Map(), byKey = new Map();
  const W = (p, z) => [rec.x + c * p[0] - s * p[1], rec.y + s * p[0] + c * p[1], rec.z + z];
  const vec = (v) => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2] || 0];
  const prof = (name) => { if (!secs.has(name)) { const p = profileOf(name) || null; secs.set(name, p); if (!p) say('section', { name }, true); } return secs.get(name); };
  const said = new Set(G.problems.map((p) => p.code + JSON.stringify(p.fills)));
  function say(code, fills = {}, hard = false) { const k = code + JSON.stringify(fills); if (said.has(k)) return; said.add(k); G.problems.push({ code, fills, ...(hard ? { hard: true } : {}) }); }
  const mat = (p) => (p && (p.kind === 'RHS' || p.kind === 'CHS') && p.family !== 'custom' ? rec.tubeMaterial : rec.material);
  const add = (q) => { const p = { position: 'middle', rotation: 0, attachTo: null, holes: [], ...q }; p.length = p.cutLength ?? Math.hypot(...p.end.map((v, i) => v - p.start[i])); delete p.cutLength; if (!(p.length > 1)) return null; G.parts.push(p); byKey.set(p.key, p); return p.key; };
  const turnOf = (p, toes) => (p?.kind === 'PL' ? 90 : p?.kind === 'C' || p?.kind === 'L' ? (toes === 'right' ? 180 : 0) : 0);
  const beam = ({ sec, a, b, za, zb = za, toes = 'left', planes, type = 'stringer', rotation, ...o }) => { const p = prof(sec); if (!p) return null; return add({ type, profileName: sec, material: mat(p), start: W(a, za), end: W(b, zb), rotation: rotation ?? turnOf(p, toes), ...(planes ? { planes } : {}), ...o }); };
  const post = ({ sec, at, z0, z1, q = 0, type = 'column', ...o }) => { const p = prof(sec); if (!p || !(z1 - z0 > 1)) return null; return add({ type, profileName: sec, material: mat(p), start: W(at, z0), end: W(at, z1), rotation: (rec.dir + 90 * q) % 360, ...o }); };
  /** A cut face: outward normal n (in the stair's axes) through plan point p at height z. */
  const plane = (n, p, z) => { const l = Math.hypot(...n); return { n: vec(n.map((v) => v / l)), p: W(p, z) }; };
  return { rec, W, vec, H: (q) => DIRS[((q % 4) + 4) % 4], deg: (q) => (rec.dir + 90 * q) % 360, prof, mat, add, say, beam, post, plane, part: (k) => byKey.get(k), weld: (w) => { if (w.between.every((k) => k && byKey.has(k))) G.welds.push(w); }, bolt: (b) => G.bolts.push(b) };
}
