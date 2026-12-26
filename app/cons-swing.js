/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cons-swing.js — can a beam be brought in between its two supports (rule 'swing' of constructability.js)? Advice with figures, no verdict: how it is put up is for the one who erects it. No DOM. mm.
 *
 *   swingSteps(X, solid, kept) → a generator that stops after each beam; its return value: [{ find, mark, marks, ids, n, where, L, B, play, D?, advice? }]      X: { state, built, marks }; solid(id): the solid of clash.js of a
 *                                part; kept: a Map with the answers of alike beams, by what they hang on: the prints of the beam, of what the shop fixes to it and of both supports
 *     find   'long' longer than the room between its supports · 'tight' it has under PLAY to spare · 'turn' swung in level, corner to corner it is longer than the room · 'tilt' let down tilted, it is
 *            longer than the room less UNDER · 'tight-turn', 'tight-tilt' both. One for all the beams of a mark with the same finding, with the figures of the worst; for 'tight' alone one for all marks (marks), since
 *            joints are made right against their support and in a large job nearly every beam has it
 *     advice what could be left loose at an end is not the angles the shop fixes to the beam: 'seat' it sits on a seat, whose top angle can wait · 'plain' it has neither, only another joint helps
 *   wayIn({ start, end, B, how }) → { find, L, play, D? } | null       start, end: the points [along, across, up] of the steel at each end. how: 'level' | 'tilted' | 'side'
 *
 * L: over all that the shop fixes to the beam, along it. B: the clear distance between the faces of the supports where the beam's axis meets them. How it comes in is known by what holds it:
 *   'level'   both ends on beams: it is swung in level, so its longest line seen from above counts
 *   'tilted'  both ends on webs of columns, whose flanges close the sides: it is let down tilted, so its longest line seen from the side counts
 *   'side'    any other two: it can come in from the side, or the two ends differ, and only its length is looked at
 * AISC, Detailing for Steel Construction, 3rd edition, pages 7-80 to 7-82: a framed beam is usually forced in with the ordinary set-back, but may need one end's angles loose; between column webs the
 * longest diagonal is to be about 1/8 in. under the distance from web to web. PLAY is ours.
 * Not looked at: a beam that slopes, is curved, or meets its support at an angle; one with an end that no connection of the program holds, or two supports at one end; and what else is in the way.
 */
import { supportAt } from './beam-ends.js';
import { isBeamEnd, allParams } from './conn-kinds.js';
import { isBeam } from './plan-says.js';
import { depthIn, loopsAt } from './clash.js';
import { endX } from './geom.js';
import { levelAt } from './conn-names.js';
import { placeOf } from './site-places.js';
import { lenText } from './dim-style.js';
import { t } from './i18n.js';

export const PLAY = 1.5, UNDER = 3;
const NEAR = 300, REACH = 700, SQUARE = 0.9998, SAME = 0.05, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], at = (o, x, k) => [o[0] + x[0] * k, o[1] + x[1] * k, o[2] + x[2] * k];

/** Of the points at one height (or place across) only the one farthest out counts. */
const outer = (pts, k, way) => { const by = new Map(); for (const p of pts) { const h = Math.round(p[k] * 100), q = by.get(h); if (!q || (p[0] - q[0]) * way > 0) by.set(h, p); } return [...by.values()]; };
export function wayIn({ start, end, B, how }) {
  const L = Math.max(...end.map((p) => p[0])) - Math.min(...start.map((p) => p[0])), play = B - L; if (play < -SAME) return { find: 'long', L, play };
  const k = how === 'level' ? 1 : how === 'tilted' ? 2 : 0; let D = 0; if (k) { const A = outer(start, k, -1), Z = outer(end, k, 1); for (const a of A) for (const b of Z) D = Math.max(D, Math.hypot(b[0] - a[0], b[k] - a[k])); }
  const turn = k && D > B - (k === 2 ? UNDER : 0) + 1e-6, tight = play < PLAY - 1e-6;
  return turn || tight ? { find: [tight && 'tight', turn && (k === 1 ? 'turn' : 'tilt')].filter(Boolean).join('-'), L, play, ...(turn ? { D } : {}) } : null;
}

/** The corners of the steel fixed to the beam near each of its ends, as [along, across, up] from the beam's start: of each part the corners of its section at both ends, and where a cope stops. */
function corners(beam, list) {
  const o = beam.frame.o, x = beam.frame.x, w = [-x[1], x[0], 0], pts = [];
  for (const q of list) {
    const f = q.frame, d = [f.o[0] - o[0], f.o[1] - o[1], f.o[2] - o[2]], from = [dot(d, x), dot(d, w), d[2]], [fx, fu, fv] = [f.x, f.u, f.v].map((a) => [dot(a, x), dot(a, w), a[2]]);
    for (const end of ['start', 'end']) for (const s of new Set([0, ...q.cuts.filter((c) => c.end === end).map((c) => c.length)])) {
      if (s > q.L) continue; const near = Math.min(s + 0.01, q.L / 2), loops = loopsAt(q, end === 'start' ? near : q.L - near);
      for (const [u, v] of loops[0] || []) { const cut = q.ends ? endX(q.ends, end, u, v) : end === 'start' ? 0 : q.L, k = end === 'start' ? Math.max(s, cut) : Math.min(q.L - s, cut); pts.push([0, 1, 2].map((i) => from[i] + fx[i] * k + fu[i] * u + fv[i] * (v + q.voff))); }
    }
  }
  if (!pts.length) return null; let lo = Infinity, hi = -Infinity; for (const p of pts) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); }
  return hi - lo < 2 * NEAR ? null : { start: pts.filter((p) => p[0] < lo + NEAR), end: pts.filter((p) => p[0] > hi - NEAR) };
}
/** How far from the middle of the support its face is, on the side the beam is, along the beam's axis at height z; null: it has no steel there. */
function faceOf(q, c, way) {   // from outside in: the first steel met is the face
  const { c: m, ax, h } = q.box, mid = (m[0] - c[0]) * way[0] + (m[1] - c[1]) * way[1] + (m[2] - c[2]) * way[2], far = mid + ax.reduce((r, a, i) => r + Math.abs(dot(a, way)) * h[i], 0), on = (d) => depthIn(q, at(c, way, d)) > 0;
  for (let d = Math.min(REACH, far) + 0.5; d > -2; d -= 2) if (on(d)) { let a = d, b = d + 2; while (b - a > 0.005) { const k = (a + b) / 2; if (on(k)) a = k; else b = k; } return (a + b) / 2; }
  return null;
}

/** [how it is held, the clear distance, where the first face is along the beam] or null. */
function between(X, p, S, solid) {
  const x = p.frame.x, o = at(p.frame.o, p.frame.v, p.voff || 0), kinds = [], faces = [];
  for (const [s, way] of [[S[0], 1], [S[1], -1]]) {
    const q = X.built.byId.get(s.of), sol = solid(s.of), dir = [x[0] * way, x[1] * way, 0]; if (!q || !sol) return null;
    const u = Math.abs(dot(q.frame.u, x)), v = Math.abs(dot(q.frame.v, x)), up = Math.abs(q.frame.x[2]); if (q.profile.kind !== 'CHS' && Math.max(u, v) < SQUARE) return null;
    // a girder may be less deep than the beam: the middle of the height they share
    const P = p.profile.depth / 2, m = q.frame.o[2] + q.frame.v[2] * (q.voff || 0), half = q.profile.depth / 2, z = up > 0.5 ? o[2] : (Math.min(o[2] + P, m + half) + Math.max(o[2] - P, m - half)) / 2; if (up <= 0.5 && Math.min(o[2] + P, m + half) < Math.max(o[2] - P, m - half)) return null;
    const c = at(o, x, s.x), f = faceOf(sol, [c[0], c[1], z], dir); if (f === null) return null;
    faces.push(s.x + way * f); kinds.push(up < 0.02 ? 'beam' : ['I', 'H', 'C'].includes(q.profile.kind) && u > v ? 'web' : 'side');
  }
  return { how: kinds.every((k) => k === 'beam') ? 'level' : kinds.every((k) => k === 'web') ? 'tilted' : 'side', B: faces[1] - faces[0], from: faces[0] };
}

/** What the advice of a beam that cannot be turned in may speak of: '' the angles fixed to it. */
function adviceOf({ state, built }, id, find, parts) {
  if (!/turn|tilt/.test(find)) return '';
  const held = state.connections.filter((c) => isBeamEnd(c) && c.beam === id); if (find.endsWith('tilt') && held.some((c) => c.type === 'clipangle' && allParams(c).seat === 1)) return 'seat';
  const of = new Set(held.map((c) => c.id)); return parts.some((k) => { const p = built.byId.get(k); return p?.type === 'angle' && of.has(p.conn); }) ? '' : 'plain';
}

export function* swingSteps(X, solid, kept, prints, asked) {
  const { state, built, marks } = X, by = new Map(), parts = new Map(); for (const p of built.parts) { const a = marks.asmOf.get(p.id) || p.id, l = parts.get(a); if (l) l.push(p.id); else parts.set(a, [p.id]); }
  for (const m of state.members) {
    const p = built.byId.get(m.id); if (m.type !== 'beam' || !p?.frame || p.curve || p.bends || p.shell || Math.abs(p.frame.x[2]) > 0.001 || !isBeam(X, p)) continue;
    const a = marks.asmOf.get(m.id) || m.id; if (a !== m.id) continue;
    const S = [supportAt(X, m.id, 'start'), supportAt(X, m.id, 'end')]; if (!S[0] || !S[1] || S[0].of === S[1].of || S.some((s) => marks.asmOf.get(s.of) === a) || S[0].x > NEAR || S[1].x < p.length - NEAR) continue;
    const list = parts.get(a).map(solid).filter(Boolean), sup = S.map((s) => solid(s.of)); if (list.length !== parts.get(a).length || sup.some((q) => !q)) continue;
    const org = p.frame.o, mid = at(org, p.frame.x, p.length / 2), far = p.length / 2 + 2 * REACH, key = 's' + S.map((s) => Math.round(s.x * 100)).join() + '|' + [...list, ...sup].map((q) => prints.solid(q, org, mid, far)).join('|');
    let r = kept.get(key); asked.add(key);
    if (r === undefined) {
      const g = between(X, p, S, solid), c = g && corners(p, list); r = null;
      // a beam that goes over a support or past its middle is not between the two
      if (c && Math.min(...c.start.map((q) => q[0])) > S[0].x && Math.max(...c.end.map((q) => q[0])) < S[1].x) { const f = wayIn({ ...c, B: g.B, how: g.how }); r = f && { ...f, B: g.B }; }
      kept.set(key, r);
    }
    yield;
    if (!r) continue;
    const mark = marks.asmMark.get(a) || marks.partMark.get(m.id) || m.id, advice = adviceOf(X, m.id, r.find, parts.get(a)), k = r.find === 'tight' ? 'tight' : [mark, r.find, advice].join('|'), z = Math.max(m.start[2], m.end[2]), lv = levelAt(state, z), where = placeOf(state, m.start, m.end) + ', ' + (lv?.name ?? t('sbolt.high', { z: lenText(Math.round(z)) }).toLowerCase()), had = by.get(k);
    const worse = (f, g) => (f.find === 'long' || f.find === 'tight' ? f.play < g.play : f.D - f.B > g.D - g.B);
    if (!had) by.set(k, { ...r, advice, mark, ids: [m.id], places: [where], marks: new Set([mark]) }); else { had.ids.push(m.id); had.marks.add(mark); if (!had.places.includes(where)) had.places.push(where); if (worse(r, had)) Object.assign(had, r, { mark }); }
  }
  return [...by.values()].map((r) => ({ ...r, n: r.ids.length, marks: [...r.marks].slice(0, 6).join(', ') + (r.marks.size > 6 ? ', …' : ''), where: r.places.slice(0, 3).join('; ') + (r.places.length > 3 ? '; …' : '') }));
}
