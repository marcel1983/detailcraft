/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and clause names only; the words are the app's (rc.chk.fr-b-*) */
/**
 * seismic-beam.js — the beams of moment frames by chapter 18 of ACI 318, beside the columns of seismic.js: what holds a beam in the model, its clear spans, and the checks against the bars as they are drawn. No DOM, no words. mm, MPa, kN.
 *
 *   beam.frame       'ordinary' | 'intermediate' | 'special' | 'none' of one beam, where it is not what the project says (settings.frame, seismic.js frameOf) · beam.pu: its largest factored compression with earthquake, kN
 *   The program never chooses a frame or a force, and changes no bar because of a frame: it says what is so, what is not, and what was not checked.
 *
 *   beamSpans(el, ctx, { supInfo, joints, L }) → { L, supports: [{ t0, t1, kind, ids, low, full, joint }], parts: [{ from, to, ends: [bool, bool] }], stubs: [[from, to]], unsure: [{ id, why }], cross: [id], dim: [bool, bool], sup: [mm | null, mm | null], slab }     mm along the beam from its start
 *        supports: columns; walls; pedestals of footings (kind and id 'ped': ctx.names has the word); other beams this one ends in or lies on; 'typed': only the length of support was typed (kind: the firmest of those in one place) · low: a column that ends under the beam's top: its joint is not drawn · full: one that does not · joint: joints.js draws its joint, so the stirrups can stop there
 *        parts: from face to face, or from a face to the free end of a cantilever (ends: is there a face at that end) · stubs: pieces under 300 mm · slab: a slab of the model lies on it, in it or against its side
 *        unsure: what touches the beam and is not taken: 'side' under less than two thirds of its width, and not all of it under the beam · 'above' it stands on the beam · 'open' a wall with an opening there · 'slope' a wall whose top slopes there, in part under the beam's soffit and in part not · 'corner' two beams that both end there
 *        cross: beams that cross this one where nothing holds either: which carries which is not known · dim: at that end there is something of `unsure`, which may hold it · sup: the length of support to type where a wall or a beam holds an end, for the stirrups to begin at its face; null: nothing to type
 *   beamLimits(kind, el, info, ctx) → { lo, s, mid, lap, first, d }       lo: the end zone; s: stirrups in it (null: no limit for this steel); mid: beyond it; lap: over a lap (special)
 *   beamChecks(el, res, ctx, { mk, note, clause }) → [check]               a note with ask: true was not checked because somebody has to say something first
 *   beamZones(el, res, ctx) → { patch: { stir, sup? }, set: [{ key, from, to }] } | { why }       what would have to change for the zones to be so, and only what is not so yet
 *   beamLapFree(el, info) → { free: [{ from, to, role }] } | { why }       the zones of the lap plan (laps.js) with the joints and twice the depth beside each: no lap goes there
 *   BEAM_ZONES       the checks those zones answer to
 *
 * Read in ACI 318-19 (SI, Spanish edition; the printed page in brackets), and in 318-25 (SI, printed 319, 327, 328, 331):
 *   All: 18.3.2, 18.4.2.1, 18.6.3.1 two bars along the top and two along the bottom (302, 302, 311). Intermediate: 18.4.2.2 strengths at the faces (303), 18.4.2.4 zone, first stirrup and spacing, 18.4.2.5 beyond it, 18.4.2.6 axial force (303).
 *   Special: 18.6.1.2 its columns are special too, 18.6.2.1 clear span, width, and how far it goes past the column (311), 18.6.3.1 steel (311, 312) with 9.6.1.2 (139), 18.6.3.2 strengths at the faces, 18.6.3.3 laps (312), 18.6.4.1 zone, 18.6.4.2 bars held (313)
 *   with 25.7.2.3 (518), 18.6.4.4 first stirrup and spacing (313, 314), 18.6.4.6 beyond the zone, 18.6.4.7 axial force (314). 25.7.4: hoops have seismic hooks (523). 19.2.1.1 concrete (367).
 *   318-25 numbers 18.6.4.6 and 18.6.4.7 as 18.6.4.5 and 18.6.4.6, asks for the larger of 0.3 h and 250 mm in width where 318-19 asks for the lesser, and for 0.7 c1 where 318-19 has 0.75: said in a note where only one of them holds.
 *   Strengths at the faces: nominal, of the bars of this beam alone in a rectangle of its width, without the steel in compression: As fy (d - As fy / (1.7 f'c b)).
 * Not checked, and always said: shear from the strengths of the ends (18.4.2.3, 18.6.5), the joints and what of the bars goes into them (18.4.4, 18.8), sections away from the ends that could yield (18.6.3.3 (c), 18.6.4.1 (b)), the kind of steel (20.2.2.5).
 */
import { across, stands } from './joints.js';
import { slabBox, ringSpans, lowestTop, highestTop } from './outline.js';
import { frameOf, frameIntro, gradeOf, measure, SHORT } from './seismic.js';
import { isArc, arcBox } from './wall-arc.js';
import { geoOf } from '../gwall.js';

export const BEAM_ZONES = Object.freeze(['fr-b-s', 'fr-b-zone', 'fr-b-first', 'fr-b-mid', 'fr-b-lap-s']), FIRST = 50;
const EPS = 1, FOOT = 100, PAD = 2, ALONG = Math.cos(20 * Math.PI / 180), FREE_MOST = 40, r1 = (v) => Math.round(v * 10) / 10, sum = (l) => l.reduce((a, b) => a + b, 0), RANK = ['typed', 'beam', 'wall', 'ped', 'column'];

// ---- what holds the beam
const planBox = (a, b, d) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.hypot(b[0] - a[0], b[1] - a[1]), d, rot: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI });
/** As across, and also what only touches the end of the beam: a beam that is drawn up to the face of what holds it. */
function meets(el, box, L) {
  if (Math.hypot((el.a[0] + el.b[0]) / 2 - box.x, (el.a[1] + el.b[1]) / 2 - box.y) > L / 2 + el.w + Math.hypot(box.w, box.d) / 2 + 10) return null;   // far off: most of a building
  const a = across(el, box); if (a) return a; const b = across(el, { ...box, w: box.w + 2 * PAD, d: box.d + 2 * PAD }); if (!b) return null;
  return b.t1 <= 3 * PAD ? { ...b, t0: 0, t1: 0 } : b.t0 >= L - 3 * PAD ? { ...b, t0: L, t1: L } : null;
}

/** A curved wall seen from above: all of it, and the straight pieces of it that the beam meets: at each place its line crosses the wall's, or where the two are nearest. s: from where to where along the wall. */
function arcPlan(c) { const B = arcBox(c), [l, , d] = B.size, at = (i) => B.o[i] + B.ex[i] * l / 2 + B.ez[i] * d / 2; return { x: at(0), y: at(1), w: l, d, rot: Math.atan2(B.ex[1], B.ex[0]) * 180 / Math.PI }; }
function arcSpots(el, c) {
  const G = geoOf(c), S = strip(el), [x, y] = [G.c[0] - el.a[0], G.c[1] - el.a[1]], m = x * S.u[0] + y * S.u[1], n = y * S.u[0] - x * S.u[1], pad = c.t / 2 + PAD, on = (t) => [el.a[0] + S.u[0] * t, el.a[1] + S.u[1] * t], deep = G.R * G.R - n * n;
  let at = deep > 0 ? [-1, 1].map((k) => m + k * Math.sqrt(deep)).filter((t) => t > -pad && t < S.h + pad).map((t) => G.of(on(t)).s).filter((s) => s > -el.w && s < G.L + el.w) : [];
  if (!at.length) at = [[0, 0], [0, G.L], ...[0, S.h, Math.max(0, Math.min(S.h, m))].map((t) => [t, G.of(on(t)).s])].map(([, s]) => Math.max(0, Math.min(G.L, s))).map((s) => { const [u, v] = S.to(...G.at(s)); return { s, d: Math.hypot(Math.max(0, -u, u - S.h), v) }; }).sort((p, q) => p.d - q.d).slice(0, 1).map((q) => q.s);
  return at.map((q) => { const s = Math.max(0, Math.min(G.L, q)), T = G.T(s), sin = Math.max(0.25, Math.abs(T[0] * S.u[1] - T[1] * S.u[0])), half = (el.w / 2 + pad) / sin + PAD, p = Math.max(0, s - half), r = Math.min(G.L, s + half); return { ...arcPiece(G, c, p, r), s: [p, r] }; });
}
const arcPiece = (G, c, p, r) => { const m = (p + r) / 2, o = G.at(m), T = G.T(m), h = (r - p) / 2; return planBox([o[0] - T[0] * h, o[1] - T[1] * h], [o[0] + T[0] * h, o[1] + T[1] * h], c.t); };

/** The box of a slab seen from above; that of one by points need not be round its x, y. */
function slabPlan(s) {
  const box = { x: s.x, y: s.y, w: s.L, d: s.B, rot: s.rot }; if (!s.outline) return box;
  const { u0, v0, L, B } = slabBox(s), k = s.rot * Math.PI / 180, p = u0 + L / 2, q = v0 + B / 2; return { ...box, x: s.x + p * Math.cos(k) - q * Math.sin(k), y: s.y + p * Math.sin(k) + q * Math.cos(k), w: L, d: B };
}
/** The beam seen from above: a place in the plan as [along it, across it]. */
function strip(el) { const h = Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]), u = [(el.b[0] - el.a[0]) / h, (el.b[1] - el.a[1]) / h]; return { h, u, to: (x, y) => [(x - el.a[0]) * u[0] + (y - el.a[1]) * u[1], (y - el.a[1]) * u[0] - (x - el.a[0]) * u[1]] }; }
/** Does the concrete of a slab by points itself come over the beam or up to its side: its box may, where the slab has a corner cut out. By the lines along the beam between every two of its corners. */
function slabReaches(el, s) {
  const S = strip(el), k = s.rot * Math.PI / 180, ring = s.outline.map(([p, q]) => S.to(s.x + p * Math.cos(k) - q * Math.sin(k), s.y + p * Math.sin(k) + q * Math.cos(k))), w = el.w / 2 + PAD, at = [...new Set([-w, w, ...ring.map((p) => p[1]).filter((n) => n > -w && n < w)])].sort((a, b) => a - b);
  return at.slice(1).some((n, i) => n - at[i] > 1e-3 && ringSpans(ring, 'u', (n + at[i]) / 2).some(([a, b]) => Math.min(b, S.h) - Math.max(a, 0) > 3 * PAD));
}
/** The lowest and the highest top of a wall where a beam meets it (from t0 to t1 along the beam, all of its width). */
function topUnder(el, c, { t0, t1 }, L) {
  if (!c.tops) return [c.z1, c.z1]; const S = strip(el), k = S.h / L, lw = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]), us = [t0, t1].flatMap((t) => [-1, 1].map((i) => { const m = Math.max(0, Math.min(L, t)) * k, n = i * el.w / 2, x = el.a[0] + m * S.u[0] - n * S.u[1], y = el.a[1] + m * S.u[1] + n * S.u[0]; return ((x - c.a[0]) * (c.b[0] - c.a[0]) + (y - c.a[1]) * (c.b[1] - c.a[1])) / lw; }));
  const [u0, u1] = [Math.min(...us), Math.max(...us)].map((u) => Math.max(0, Math.min(lw, u))); return [c.z0 + lowestTop(c, u0, u1), c.z0 + highestTop(c, u0, u1)];
}

/** What a building has that can hold a beam or go with it, found once for all its beams: each with its box seen from above, how far that goes from its middle, and between which heights it is. */
function thingsOf(ctx) {
  if (ctx.holders) return ctx.holders; const out = { posts: [], beams: [], slabs: [], byId: new Map() }, put = (l, q, box, lo, hi) => l.push({ q, box, x: box.x, y: box.y, r: Math.hypot(box.w, box.d) / 2, lo, hi });
  for (const e of ctx.elements || []) { out.byId.set(e.id, e); if (e.kind === 'column') put(out.posts, e, e, e.z0, e.z1); else if (e.kind === 'wall') put(out.posts, e, isArc(e) ? arcPlan(e) : planBox(e.a, e.b, e.t), e.z0, e.z1); else if (e.kind === 'beam') put(out.beams, e, planBox(e.a, e.b, e.w), Math.min(e.a[2], e.b[2]) - e.h, Math.max(e.a[2], e.b[2])); else if (e.kind === 'slab') put(out.slabs, e, slabPlan(e), e.z - e.t, e.z); }
  for (const f of ctx.footings || []) for (const p of f.peds || []) { const k = (f.rotation || 0) * Math.PI / 180; put(out.posts, { kind: 'ped', id: 'ped', z0: f.top, z1: f.top + p.h }, { x: f.x + p.x * Math.cos(k) - p.y * Math.sin(k), y: f.y + p.x * Math.sin(k) + p.y * Math.cos(k), w: p.w, d: p.d, rot: f.rotation || 0 }, f.top, f.top + p.h); }
  return (ctx.holders = out);
}

export function beamSpans(el, ctx, { supInfo, joints, L }) {
  const list = [], unsure = [], cross = [], T = thingsOf(ctx), put = (t0, t1, kind, id, more = {}) => list.push({ t0: Math.max(0, t0), t1: Math.min(L, t1), kind, ids: id ? [id] : [], ...more }), free = (a) => !list.some((s) => a.t0 < s.t1 && a.t1 > s.t0), later = [];
  const cx = (el.a[0] + el.b[0]) / 2, cy = (el.a[1] + el.b[1]) / 2, z0 = Math.min(el.a[2], el.b[2]) - el.h - 10, z1 = Math.max(el.a[2], el.b[2]) + 10, far = L / 2 + el.w + 10, around = (l) => l.filter((q) => q.hi >= z0 && q.lo <= z1 && (cx - q.x) ** 2 + (cy - q.y) ** 2 <= (far + q.r) ** 2), holds = (a) => a.over || a.all, seen = new Set();   // all: a beam wider than its columns stands on them too
  for (const j of joints) j.cols.forEach((id) => { put(j.t0, j.t1, 'column', id, { full: true, joint: true }); seen.add(id); });
  supInfo.forEach((s, i) => {   // the column its end lies in: by the same rules as those between
    if (!s.col || seen.has(s.col)) return; seen.add(s.col); const c = T.byId.get(s.col), z = (i ? el.b : el.a)[2], a = across(el, c) || { t0: Math.min(s.near, s.far), t1: Math.max(s.near, s.far), all: true, top: z, low: z - el.h };
    if (c.z0 >= a.low - FOOT && !stands(c, ctx)) later.push({ a, id: c.id, why: 'above' }); else if (!holds(a)) later.push({ a, id: c.id, why: 'side' }); else put(Math.min(s.near, s.far), Math.max(s.near, s.far), 'column', c.id, c.z1 < a.top - EPS ? { low: true } : { full: true });
  });
  for (const { q: c, box: whole } of around(T.posts)) for (const box of isArc(c) ? arcSpots(el, c) : [whole]) {
    const wall = c.kind === 'wall', col = c.kind === 'column'; if (col && seen.has(c.id)) continue;
    const a = col ? across(el, c) : meets(el, box, L), [least, most] = a && wall ? topUnder(el, c, a, L) : [c.z1, c.z1]; if (!a || most < a.low - EPS || c.z0 > a.top + EPS) continue;   // of a sloped wall: its top where the beam is
    if (c.kind !== 'ped' && c.z0 >= a.low - (wall ? EPS : FOOT)) { later.push({ a, id: c.id, why: 'above' }); continue; }
    if (!holds(a) && !(!col && a.t1 - a.t0 < EPS)) { later.push({ a, id: c.id, why: 'side' }); continue; }
    if (least < a.low - EPS) { later.push({ a, id: c.id, why: 'slope' }); continue; }
    if (wall && c.open.some((o) => { const k = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]), at = (v) => [c.a[0] + (c.b[0] - c.a[0]) * v / k, c.a[1] + (c.b[1] - c.a[1]) * v / k], z = a.low - EPS - c.z0; if (box.s) { const p = Math.max(o.at, box.s[0]), r = Math.min(o.at + o.w, box.s[1]); return o.sill < z && o.sill + o.h > z - EPS && r - p > EPS && meets(el, arcPiece(geoOf(c), c, p, r), L); } return o.sill < z && o.sill + o.h > z - EPS && meets(el, planBox(at(o.at), at(o.at + o.w), c.t), L); })) { later.push({ a, id: c.id, why: 'open' }); continue; }
    put(a.t0, a.t1, c.kind, c.id, !col ? {} : c.z1 < a.top - EPS ? { low: true } : { full: true });
  }
  for (const { q: g, box } of around(T.beams)) {
    if (g === el || g.id === el.id) continue; const Lg = Math.hypot(...g.b.map((v, i) => v - g.a[i])), a = meets(el, box, L); if (!a || Math.abs(a.cos) > ALONG) continue; const q = planBox(el.a, el.b, el.w), b = across(g, q) || across(g, { ...q, w: q.w + 2 * PAD }) || meets(g, q, Lg); if (!b) continue; const { top, low } = b, ends = b.t0 <= EPS || b.t1 >= Lg - EPS;
    if (low >= a.top - EPS || top < a.low - EPS) continue;   // it lies on this one, or passes clear under it
    if (top <= a.low + EPS) { put(a.t0, a.t1, 'beam', g.id); continue; }   // this one lies on it
    const mine = a.t0 <= EPS || a.t1 >= L - EPS; if (mine && !ends) put(a.t0, a.t1, 'beam', g.id); else if (mine) later.push({ a, id: g.id, why: 'corner' }); else if (!ends) later.push({ a, id: g.id, why: 'cross' });   // else it ends in this one, which carries it
  }
  const at = (i) => list.filter((s) => (i ? s.t1 >= L - EPS : s.t0 <= EPS)), sup = [null, null], held = [0, 1].map((i) => at(i).some((s) => s.ids.includes(supInfo[i].col)));
  [0, 1].forEach((i) => { const v = held[i] ? 0 : el.sup[i], l = at(i); if (l.length) { if (supInfo[i].col) return; const face = i ? L - Math.min(...l.map((s) => s.t0)) : Math.max(...l.map((s) => s.t1)), to = Math.floor(face * 10 + 1e-6) / 10; if (Math.abs(to - el.sup[i]) > 0.5 && to <= 5000) sup[i] = to; } else if (v > 0) put(i ? L - v : 0, i ? L : v, 'typed', null); });
  const dim = [false, false]; for (const { a, id, why } of later.sort((p, q) => p.a.t0 - q.a.t0)) if (free(a) || why === 'open') { if (why === 'cross') cross.push(id); else unsure.push({ id, why }); if (why !== 'cross' && why !== 'above') { if (a.t0 <= EPS) dim[0] = true; if (a.t1 >= L - EPS) dim[1] = true; } }
  const supports = []; for (const s of list.sort((p, q) => p.t0 - q.t0)) { const l = supports.at(-1); if (l && s.t0 <= l.t1 + EPS) { l.t1 = Math.max(l.t1, s.t1); l.ids = [...new Set([...l.ids, ...s.ids])]; if (RANK.indexOf(s.kind) > RANK.indexOf(l.kind)) l.kind = s.kind; for (const k of ['low', 'full', 'joint']) if (s[k]) l[k] = true; } else supports.push({ ...s, ids: [...s.ids] }); }
  for (const s of supports) if (s.full) delete s.low;   // a column in two lengths: the upper one goes up beside the beam
  const parts = [], stubs = []; let from = 0; supports.forEach((s, i) => { if (s.t0 - from > EPS) parts.push({ from, to: s.t0, ends: [i > 0, true] }); from = s.t1; }); if (supports.length && L - from > EPS) parts.push({ from, to: L, ends: [true, false] });
  const slab = around(T.slabs).some(({ q: s, box }) => { let a = across(el, box); if (!a) { a = across(el, { ...box, w: box.w + 2 * PAD, d: box.d + 2 * PAD }); if (!a || Math.min(a.t1, L) - Math.max(a.t0, 0) <= 3 * PAD) return false; } if (s.outline && !slabReaches(el, s)) return false; return s.z > a.low + EPS && s.z - s.t < a.top + EPS; });   // drawn over the beam or up to its side
  return { L, supports, parts: parts.filter((p) => p.to - p.from >= SHORT || (stubs.push([p.from, p.to]), false)), stubs, unsure, cross, dim, sup, slab };
}

// ---- the limits
export function beamLimits(kind, el, info, ctx) {
  const db = (n) => ctx.bars.get(n).db, d = Math.min(info.d, info.dTop), lo = 2 * el.h, main = Math.min(db(el.top.bar), db(el.bot.bar)), g = gradeOf(ctx.settings.fy), mid = d / 2;
  if (kind === 'intermediate') return { lo, d, mid, lap: null, first: FIRST, s: Math.min(d / 4, 8 * Math.min(main, el.skin.n > 0 ? db(el.skin.bar) : Infinity), 24 * db(el.stir.bar), 300) };
  return { lo, d, mid, lap: Math.min(d / 4, 100), first: FIRST, s: g ? Math.min(d / 4, 150, (g === 420 ? 6 : 5) * main) : null };
}
/** The strength of one face in bending, kN·m; null where that much steel would not yield before the concrete is crushed. */
function strength(As, d, el, { fc, fy }) {
  const a = As * fy / (0.85 * fc * el.w), beta = Math.min(0.85, Math.max(0.65, 0.85 - 0.05 * (fc - 28) / 7)); return a / beta <= d * 0.003 / (0.003 + fy / 200000) ? As * fy * (d - a / 2) / 1e6 : null;
}
/** How many bars of a face there are at least between two places along the beam, as drawn. */
function fewest(el, res, role, from, to) {
  const ex = res.info.ex, l = res.groups.filter((g) => g.role === role).flatMap((g) => g.polys.map((p) => { const v = p.map((q) => sum(q.map((c, i) => (c - el.a[i]) * ex[i]))); return [Math.min(...v), Math.max(...v)]; })), cuts = [from, to, ...l.flat().filter((v) => v > from && v < to)].sort((a, b) => a - b);
  return Math.min(...cuts.slice(1).map((v, i) => [(v + cuts[i]) / 2, v - cuts[i]]).filter(([, w]) => w > 0.5).map(([m]) => l.filter(([a, b]) => a <= m && b >= m).length));
}
const lapsOf = (res) => res.laps.filter((l) => !l.above).map((l) => ({ role: l.role, a: l.at - l.provided / 2, b: l.at + l.provided / 2 }));

export function beamChecks(el, res, ctx, { mk, note, clause }) {
  const S = ctx.settings, info = res.info, F = info.frame, { out, kind, stop } = frameIntro(el, ctx, { note, clause }); if (stop) return out;
  const special = kind === 'special', plain = kind === 'ordinary', c = (a, b) => clause(special ? a : b), B = (n) => ctx.bars.get(n), named = (ids) => { const l = [...new Set(ids)].map((i) => ctx.names?.get(i) || i); return l.slice(0, 3).join(', ') + (l.length > 3 ? ', +' + (l.length - 3) : ''); };
  const ask = (id, code, cl, vars = {}) => ({ ...note(id, code, cl ? clause(cl) : '', vars), ask: true }), fail = (id, code, cl, vars = {}) => ({ id, code, clause: cl ? clause(cl) : '', status: 'fail', severity: 'warning', vars }), n = { top: info.top.n, bot: info.bot.n }, As = (r) => n[r] * B(el[r].bar).area, d = { top: info.dTop, bot: info.d };
  // what it stands on
  const spans = F.parts.filter((p) => p.ends[0] && p.ends[1]), tips = F.parts.filter((p) => (!p.ends[0] && !F.dim[0]) || (!p.ends[1] && !F.dim[1])), long = (l) => l.map((p) => Math.round(p.to - p.from)).join(', '), onBeam = F.supports.filter((s) => s.kind === 'beam'), first = F.supports[0], last = F.supports.at(-1);
  if (first) {
    const thick = Math.max(B(el.top.bar).db, B(el.bot.bar).db), start = first.t0 <= EPS ? first.t1 : info.top.x0 + thick, stop_ = last.t1 >= F.L - EPS ? last.t0 : info.top.x1 - thick, few = stop_ - start > EPS ? ['top', 'bot'].map((role) => ({ role, n: fewest(el, res, role, start, stop_) })).reduce((p, q) => (q.n < p.n ? q : p)) : null;
    if (few) out.push(mk('fr-b-two', 'fr-b-two', clause(special ? '18.6.3.1' : plain ? '18.3.2' : '18.4.2.1'), few.n, 2, '>=', 'bars', { role: few.role }));
  }
  if (plain) return out;
  if (!first) out.push(ask('fr-b-none', F.cross.length || F.unsure.some((q) => q.why !== 'above') ? 'fr-b-none-sure' : 'fr-b-none', ''));
  else {
    if (spans.length) { const names = named(F.supports.flatMap((s) => s.ids)); out.push(note('fr-b-spans', names ? 'fr-b-spans' : 'fr-b-spans-typed', '', { list: long(spans), names })); }
    if (tips.length) out.push(note('fr-b-tip', tips.length > 1 ? 'fr-b-tips' : 'fr-b-tip', '', { list: long(tips), end: tips[0].ends[0] ? 1 : 0 }));
    if (onBeam.length) out.push(note('fr-b-on', special ? 'fr-b-on-special' : 'fr-b-on', c('18.6.1.2, 18.6.4.1', '18.4.2.4'), { names: named(onBeam.flatMap((s) => s.ids)) }));
    if (F.supports.some((s) => s.kind === 'ped')) out.push(note('fr-b-ped', 'fr-b-ped', clause('18.13.3, 18.13.4'), {}));
    if (F.supports.some((s) => s.kind === 'typed')) out.push(note('fr-b-typed', 'fr-b-typed', ''));
    if (F.supports.some((s) => s.low)) out.push(note('fr-b-low', 'fr-b-low', '', { names: named(F.supports.filter((s) => s.low).flatMap((s) => s.ids)) }));
    if (!F.parts.length) out.push(ask('fr-b-no-span', 'fr-b-no-span', ''));
  }
  if (F.stubs.length) out.push(ask('fr-b-stub', 'fr-b-stub', '', { n: F.stubs.length, mm: Math.round(Math.max(...F.stubs.map(([a, b]) => b - a))) }));
  for (const why of ['side', 'open', 'slope', 'corner', 'above']) { const l = F.unsure.filter((q) => q.why === why); if (l.length) out.push((why === 'above' ? note : (i, k, cl, v) => ask(i, k, '', v))('fr-b-' + why, 'fr-b-' + why, '', { names: named(l.map((q) => q.id)) })); }
  if (F.cross.length) out.push(ask('fr-b-cross', 'fr-b-cross', '', { names: named(F.cross) }));
  const g = gradeOf(S.fy); if (special && !g) out.push(fail('fr-b-fy', 'fr-b-fy', '20.2.2.5', { fy: S.fy }));
  out.push(el.stir.hook === 135 ? { ...note('fr-b-hook', 'fr-b-hook', c('18.6.4.1, 18.6.4.6, 25.7.4', '18.4.2.4, 25.7.4'), { hook: 135 }), status: 'ok' } : fail('fr-b-hook', 'fr-b-hook', special ? '18.6.4.1, 18.6.4.6, 25.7.4' : '18.4.2.4, 25.7.4', { hook: el.stir.hook }));
  // its size and its steel
  if (special) {
    const need = Math.min(0.3 * el.h, 250), more = Math.max(0.3 * el.h, 250); out.push(mk('fr-b-width', 'fr-b-width', clause('18.6.2.1 (b)'), el.w, need, '>=', 'mm')); if (el.w >= need - 1e-6 && el.w < more - 1e-6) out.push(note('fr-b-width25', 'fr-b-width25', 'ACI 318-25 18.6.2.1 (b)', { w: el.w, need: r1(more) }));
    out.push(mk('fr-b-fc', 'fr-b-fc', clause('19.2.1.1'), S.fc, 21, '>=', 'MPa'), ...(S.lambda < 1 ? [mk('fr-b-fc-light', 'fr-b-fc-light', clause('19.2.1.1 (d)'), S.fc, 35, '<=', 'MPa')] : []));
    const rho = ['top', 'bot'].map((role) => ({ role, v: 100 * As(role) / (el.w * d[role]) })).reduce((p, q) => (q.v > p.v ? q : p)); if (g) out.push(mk('fr-b-rho', 'fr-b-rho', clause('18.6.3.1'), rho.v, g === 420 ? 2.5 : 2, '<=', 'pct', { role: rho.role }));
    const least = Math.max(0.25 * Math.sqrt(S.fc), 1.4) / S.fy, thin = ['top', 'bot'].map((role) => ({ role, A: As(role), min: least * el.w * d[role] })).reduce((p, q) => (q.A / q.min < p.A / p.min ? q : p)); out.push(mk('fr-b-min', 'fr-b-min', clause('18.6.3.1, 9.6.1.2'), thin.A, thin.min, '>=', 'mm²', { role: thin.role }));
    spans.forEach((p, i) => out.push(mk('fr-b-span:' + i, 'fr-b-span', clause('18.6.2.1 (a)'), p.to - p.from, 4 * Math.max(d.top, d.bot), '>=', 'mm', { d: Math.round(Math.max(d.top, d.bot)) })));
    for (const s of F.supports) for (const id of s.kind === 'column' ? s.ids : []) {   // how far its width goes past each side of the column
      const col = ctx.elements.find((e) => e.id === id), a = col && across(el, col); if (!a) continue; const w = Math.abs(a.cos), name = ctx.names?.get(id) || id; if (Math.max(w, Math.sqrt(Math.max(0, 1 - w * w))) < Math.cos(0.5 * Math.PI / 180)) { if (el.w > Math.min(col.w, col.d)) out.push(ask('fr-b-past:' + id, 'fr-b-past-turned', '18.6.2.1 (c)', { names: name })); continue; }
      const [c1, c2] = w > 0.5 ? [col.w, col.d] : [col.d, col.w], past = Math.max(0, el.w / 2 - c2 / 2 + Math.abs(a.n)); if (past < 0.5) continue; out.push(mk('fr-b-past:' + id, 'fr-b-past', clause('18.6.2.1 (c)'), past, Math.min(c2, 0.75 * c1), '<=', 'mm', { names: name }));
      if (past <= Math.min(c2, 0.75 * c1) + 1e-6 && past > Math.min(c2, 0.7 * c1) + 1e-6) out.push(note('fr-b-past25:' + id, 'fr-b-past25', 'ACI 318-25 18.6.2.1 (c)', { names: name, mm: r1(past), need: r1(Math.min(c2, 0.7 * c1)) }));
    }
  }
  if (special && first) for (const role of ['top', 'bot']) {   // held in the zones: only the corners are, no leg is drawn between them
    const ys = [...info[role].ys].sort((a, b) => a - b), gap = Math.max(...ys.slice(1).map((y, i) => y - ys[i])) - B(el[role].bar).db; out.push(mk('fr-b-hx:' + role, 'fr-b-hx', clause('18.6.4.2'), ys.at(-1) - ys[0], 350, '<=', 'mm', { role }));
    if (ys.length > 3) out.push(fail('fr-b-held:' + role, 'fr-b-held', '18.6.4.2, 25.7.2.3', { role, n: ys.length - 2 })); else if (ys.length === 3 && gap > 150 + 1e-6) out.push(mk('fr-b-held:' + role, 'fr-b-held-far', clause('18.6.4.2, 25.7.2.3'), gap, 150, '<=', 'mm', { role }));
  }
  // the axial force
  const limP = el.w * el.h * S.fc / 10000, pu = Number.isFinite(el.pu) ? el.pu : null, vars = { limit: Math.floor(limP) }, over = pu !== null && pu > limP;
  if (pu === null) out.push(ask('fr-b-pu', 'fr-b-pu', special ? '18.6.4.7' : '18.4.2.6', vars)); else if (over) out.push(ask('fr-b-pu', 'fr-b-pu-over', special ? '18.6.4.7' : '18.4.2.6', { ...vars, pu })); else out.push({ ...note('fr-b-pu', 'fr-b-pu-low', c('18.6.4.7', '18.4.2.6'), { ...vars, pu }), status: 'ok' });
  if (first) out.push(...faces(el, res, ctx, { special, As, d, mk, ask, fail, c }));
  // the stirrups, measured from face to face
  const L = beamLimits(kind, el, info, ctx), M0 = F.parts.map((p) => measure(info.stations, p.from, p.to, L.lo, Math.max(L.s || 0, el.stir.ends.s), p.ends));
  F.parts.forEach((p, i) => {
    const M = M0[i], at = { x0: Math.round(p.from), x1: Math.round(p.to) }, all = p.to - p.from, firsts = p.ends.map((e, k) => (e ? (M.none ? all : r1(M.first[k])) : 0)), reach = Math.min(...p.ends.map((e, k) => (e ? M.reach[k] : Infinity)));
    if (L.s) out.push(mk('fr-b-s:' + i, 'fr-b-s', c('18.6.4.4', '18.4.2.4'), M.zone, L.s, '<=', 'mm', { ...at, lo: Math.round(L.lo) }));
    out.push(mk('fr-b-zone:' + i, 'fr-b-zone', c('18.6.4.1 (a)', '18.4.2.4'), reach, M.none ? L.lo : Math.min(L.lo, all - sum(p.ends.map((e, k) => (Number.isFinite(M.first[k]) ? M.first[k] : 0)))), '>=', 'mm', at));
    out.push(mk('fr-b-first:' + i, 'fr-b-first', c('18.6.4.4', '18.4.2.4'), Math.max(...firsts), L.first, '<=', 'mm', at), mk('fr-b-mid:' + i, 'fr-b-mid', c('18.6.4.6', '18.4.2.5'), M.none ? all : Math.max(M.all, ...p.ends.map((e, k) => (e ? 0 : M.first[k]))), L.mid, '<=', 'mm', at));
  });
  if (special && first) out.push(...lapPlaces(el, res, { L, F, mk, fail, clause }));
  if (out.some((q) => q.status === 'fail' && BEAM_ZONES.includes(q.code))) {   // the stirrups begin where the program has them begin, whatever is typed
    const inside = F.supports.filter((s) => s.t0 > EPS && s.t1 < F.L - EPS), byFit = inside.filter((s) => s.joint), rest = inside.filter((s) => !byFit.includes(s));
    if (byFit.length && !S.fit) out.push(note('fr-b-fit', 'fr-b-fit', '', { names: named(byFit.flatMap((s) => s.ids)) })); if (rest.length) out.push(note('fr-b-thru', 'fr-b-thru', '', { names: named(rest.flatMap((s) => s.ids)) }));
    F.sup.forEach((v, i) => { if (v !== null) out.push(note('fr-b-sup:' + i, 'fr-b-sup', '', { end: i, mm: v, was: r1(el.sup[i]) })); });
  }
  return out;
}

/** The strengths at the faces of its supports, as far as they can be read from its own bars, which run from one end to the other. */
function faces(el, res, ctx, { special, As, d, mk, ask, fail, c }) {
  const S = ctx.settings, F = res.info.frame, P = strength(As('bot'), d.bot, el, S), N = strength(As('top'), d.top, el, S), part = special ? 1 / 2 : 1 / 3, any = special ? 1 / 4 : 1 / 5, cl = c('18.6.3.2', '18.4.2.2'); if (P === null || N === null) return [ask('fr-b-face', 'fr-b-face-rich', special ? '18.6.3.2' : '18.4.2.2')];
  const v = { neg: r1(N), pos: r1(P), part: special ? '1/2' : '1/3', any: special ? '1/4' : '1/5' }, short = P < part * N - 1e-9, face = mk('fr-b-face', 'fr-b-face', cl, P, part * N, '>=', 'kN·m', v);
  if (F.slab) return [short && As('bot') * S.fy * d.bot / 1e6 < part * N - 1e-9 ? face : ask('fr-b-face', 'fr-b-face-slab', special ? '18.6.3.2' : '18.4.2.2', v)];   // its bars make the strength over the support more than what is read here
  // bars that are not known to carry their yield strength at the face: too short in the support at an end, or from the last face to a free end
  const first = F.supports[0], last = F.supports.at(-1), loose = res.anchors.filter((a) => { const held = a.end ? last.t1 >= F.L - EPS : first.t0 <= EPS, has = held ? a.provided : a.end ? res.info[a.role].x1 - last.t1 : first.t0 - res.info[a.role].x0; return has === null || has < a.req - 1e-6; });
  const out = [], roles = new Set(loose.map((a) => a.role)), ends = new Set(loose.map((a) => a.end)), code = 'fr-b-face-anchor' + (ends.size > 1 ? 's' : '') + (roles.size > 1 ? '-both' : roles.has('top') ? '-top' : '');
  out.push(short || !loose.length ? face : ask('fr-b-face', code, special ? '18.6.3.2' : '18.4.2.2', { ...v, end: loose[0].end }));   // too little even with all of the bars: it stays so once they are anchored
  if (Math.min(P, N) < any * Math.max(P, N) - 1e-9 || !loose.length) out.push(mk('fr-b-along', 'fr-b-along', cl, Math.min(P, N), any * Math.max(P, N), '>=', 'kN·m', v)); return out;
}

function lapPlaces(el, res, { L, F, mk, fail, clause }) {
  const out = [], zs = res.info.stations;
  lapsOf(res).forEach((l, i) => {
    const at = { role: l.role, x0: Math.round(l.a), x1: Math.round(l.b) }, meet = (a, b) => l.a < b - EPS && l.b > a + EPS;
    if (F.supports.some((s) => meet(s.t0, s.t1))) { out.push(fail('fr-b-lap:' + i, 'fr-b-lap-joint', '18.6.3.3 (a)', at)); return; }   // whatever its stirrups are
    if (F.supports.some((s) => meet(s.t0 - L.lo, s.t1 + L.lo))) out.push(fail('fr-b-lap:' + i, 'fr-b-lap-zone', '18.6.3.3 (b)', { ...at, lo: Math.round(L.lo) }));
    else out.push({ id: 'fr-b-lap:' + i, code: 'fr-b-lap-ok', clause: clause('18.6.3.3'), status: 'ok', severity: 'note', vars: at });
    const over = zs.slice(1).map((z, k) => [zs[k], z]).filter(([a, b]) => b > l.a + EPS && a < l.b - EPS), gap = Math.max(over.length ? Math.max(...over.map(([a, b]) => b - a)) : l.b - l.a, zs.length ? zs[0] - l.a : 0, zs.length ? l.b - zs.at(-1) : 0); out.push(mk('fr-b-lap-s:' + i, 'fr-b-lap-s', clause('18.6.3.3'), gap, L.lap, '<=', 'mm', at));
  });
  return out;
}

// ---- what would have to change
const down = (v, step = 5) => Math.max(40, Math.floor(v / step + 1e-6) * step), up = (v, step = 25) => Math.ceil(v / step - 1e-6) * step;

export function beamZones(el, res, ctx) {
  const S = ctx.settings, kind = frameOf(el, S), F = res.info.frame; if (S.code === 'ec2' || !F?.parts.length || (kind !== 'intermediate' && kind !== 'special')) return { why: 'none' }; const L = beamLimits(kind, el, res.info, ctx); if (!L.s) return { why: 'fy' };
  const T = el.stir, set = [], stir = {}, put = (key, from, to) => { if (from !== to) set.push({ key, from, to }); }, laps = kind === 'special' && lapsOf(res).length > 0, beyond = Math.min(L.mid, 600, laps ? L.lap : Infinity);
  const len = T.ends.len < L.lo - 1e-6 ? up(L.lo) : T.ends.len, es = T.ends.s > L.s + 1e-6 ? down(L.s) : T.ends.s, ms = T.s > beyond + 1e-6 ? down(beyond) : T.s, first = Math.min(T.first, FIRST);
  put('hook', T.hook, 135); put('len', T.ends.len, len); put('ends', T.ends.s, es); put(laps && ms < down(Math.min(L.mid, 600)) ? 'mid-lap' : 'mid', T.s, ms); put('first', T.first, first);
  if (T.hook !== 135) stir.hook = 135; if (len !== T.ends.len || es !== T.ends.s || T.ends.rule) stir.ends = { len, s: es, ...(T.ends.rule ? { rule: null } : {}) }; if (ms !== T.s) stir.s = ms; if (first !== T.first) stir.first = first;
  if (T.rule) stir.rule = null; if (T.rule || T.ends.rule) set.push({ key: 'rule', from: '', to: '' });
  const sup = F.sup.map((v, i) => (v === null ? el.sup[i] : v)); F.sup.forEach((v, i) => { if (v !== null) set.push({ key: 'sup' + i, from: el.sup[i], to: v }); });
  return { patch: { stir, ...(F.sup.some((v) => v !== null) ? { sup } : {}) }, set };
}

export function beamLapFree(el, info) {
  const F = info.frame; if (!F?.supports.length) return { why: 'none' }; const lo = 2 * el.h, was = el.lapPlan?.free || [], all = [...was.filter((z) => z.role === 'all'), ...F.supports.map((s) => ({ from: Math.floor(s.t0 - lo), to: Math.ceil(s.t1 + lo), role: 'all' }))].sort((a, b) => a.from - b.from), free = [];
  for (const z of all) { const l = free.at(-1); if (l && z.from <= l.to) l.to = Math.max(l.to, z.to); else free.push({ ...z }); }
  const list = [...free, ...was.filter((z) => z.role !== 'all')]; return list.length > FREE_MOST ? { why: 'many' } : { free: list };
}
