/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plan-says.js — the levels of the steel on plans and elevations (the word 'tos' of sheet-says.js). No DOM.
 * A plan says the top of steel most of its beams have, and beside the mark of each other one how far above or below that it is; an elevation measures from the nearest level.
 *
 *   isBeam(X, part)            is it one of the pieces these levels speak of: a beam, or the web of one welded of plates. Not columns, braces, other plates, nor what a form
 *                              makes as a beam and is none: the rails of a stair, sag rods, the nozzles of a shell
 *   topsOf(X, part)            → { start, end } the top of steel (z, mm) at the two ends of a beam's line in the model, not of the cut steel, without its camber; of all the parts of the member (a double angle
 *                                is two) and of the pieces welded on in line with it, which are one beam. null where the program does not know it: steeper than 45°, rolled out of level, pieces in
 *                                line that turn up or down, or a shape made of plates it cannot tell the top of. X: { state, built }
 *   planBase(tops, z)          the top most of them have (whole steps); as many: the one nearest z; still: the higher. tops: [[a, b]]; those that slope count only when none is level
 *   planTops(X, prims, view, z)            the words beside each mark (prim.tos), and what the note under the title says → { base, slopes, welded, print } | null when it has no beam.
 *                                        welded: a beam welded to another piece has no mark, so no words of its own, and its top is another one than the note says
 *   elevTops(X, prims, view, levels)       the same against `levels` ([{ name, z }]; none: the levels are not given there) → { given, slopes, deep, welded, print } | null
 *   planNote(q) elevNote(q)                those notes in words
 *   stepOf() round(z, step) signed(n, step)   the step levels are written in, a level in whole steps, and a difference as it is written
 *   lineOf(X, part) → [start, end]   the ends of a member's line in the model, not of the cut steel
 *   offLine(X, ids)            is the top of steel of some of these beams not on its line? The table of places gives the levels of the line
 *
 * The figures are rounded as the sheet writes them, to 1 mm or 1/16 in., before one is taken from the other: base and difference add up to the level.
 */
import { toWorld, dot } from './geom.js';
import { worldCorners } from './plate.js';
import { rolledPoint, stations } from './curve.js';
import { TWIN } from './double-angle.js';
import { dimStyle, lenText } from './dim-style.js';
import { t } from './i18n.js';

const STEEP = Math.SQRT1_2, SAME = 0.5, SIXTEENTH = 25.4 / 16;   // the horizontal part of a line at 45°; mm

/** The highest point of a part's section over the vertical through `at`, the section carried along its own straight line; null when that is too steep. */
function over(part, at) {
  const f = part.frame, x = f.x, flat = Math.hypot(x[0], x[1]); if (flat < STEEP - 1e-6) return null;
  const o = toWorld(f, 0, 0, 0, part.voff || 0), s = ((at[0] - o[0]) * x[0] + (at[1] - o[1]) * x[1]) / (flat * flat);
  const up = part.profile.kind === 'CHS' ? part.profile.D / 2 * flat : Math.max(...part.profile.loops.flat().map(([u, v]) => u * f.u[2] + v * f.v[2]));   // square to the line, how much higher its highest corner is
  return o[2] + s * x[2] + up / (flat * flat);
}
/** The same all along a rolled piece that lies level; null for any other. */
function level(part) {
  const xs = stations(part.curve, 0, part.length), pts = part.profile.loops.flat();   // the ends of every run and enough places in each arc, so no short bend is passed over
  const z = xs.flatMap((x, i) => (i ? [(x + xs[i - 1]) / 2, x] : [x])).map((x) => Math.max(...pts.map(([u, v]) => rolledPoint(part, x, u, v)[2])));
  return Math.max(...z) - Math.min(...z) < SAME ? Math.max(...z) : null;
}
const MEMBERS = new WeakMap(), FLANGES = new WeakMap(), WELDED = new WeakMap();
export const lineOf = ({ state, built }, part) => { let m = MEMBERS.get(built); if (!m) MEMBERS.set(built, m = new Map(state.members.map((q) => [q.id, q]))); const q = m.get(part.member ?? part.id); return q ? [q.start, q.end] : [part.start, part.end]; };
/** The plates welded along a main one that stands on edge: the flanges of a beam made of plates, whoever put it in (builtup.js, a tapered rafter of gen-portal-joints.js). */
function flangesOf(built, part) {
  let m = FLANGES.get(built);
  if (!m) { FLANGES.set(built, m = new Map()); for (const p of built.parts) { const w = p.attachTo && p.profile.kind === 'PL' && Math.abs(p.frame.v[2]) > 0.7 && built.byId.get(p.attachTo); if (w && w.profile.kind === 'PL' && Math.abs(w.frame.v[2]) < 0.1 && p.length > w.length / 2 && Math.abs(dot(p.frame.x, w.frame.x)) > 0.9) m.set(w.id, [...(m.get(w.id) || []), p]); } }
  return m.get(part.id) || [];
}
/** What a form makes of type 'beam' that is none: a stair's rails (gen-shop.js one), sag rods, nozzles. */
const formOnly = ({ forms }, id) => !!forms && (forms.one.has(id) || forms.rods.has(id) || forms.of.get(id)?.kind === 'shell');
export const isBeam = ({ built }, part) => (part.type === 'beam' && !formOnly(built, part.member ?? part.id)) || part.asmAs === 'beam' || (part.type === 'plate' && !part.asmAs && Math.hypot(part.frame.x[0], part.frame.x[1]) > STEEP && flangesOf(built, part).length > 1);

/** The piece the others of its assembly are welded to, and whether a part is the second angle of a double one. */
const mainOf = (built, part) => { let p = part; for (let i = 0; i < 100 && p.attachTo && built.byId.has(p.attachTo); i++) p = built.byId.get(p.attachTo); return p; };
const isTwin = (part) => !!part.pair && part.id !== part.member;
/** The beams welded on to each main piece: Map(its id → parts), the second angle of a double one not among them. */
function weldedOn(built) {
  let m = WELDED.get(built); if (m) return m; WELDED.set(built, m = new Map());
  for (const p of built.parts) if (p.type === 'beam' && p.attachTo && !isTwin(p)) { const id = mainOf(built, p).id, l = m.get(id); if (l) l.push(p); else m.set(id, [p]); }
  return m;
}
/** The pieces that are one beam with a part: those of its section welded on end to end with it, or with one that is (a chord with kinks, a rail in short pieces). The part first. */
function inLine(X, part) {
  const rest = (weldedOn(X.built).get(part.id) || []).filter((p) => p.profileName === part.profileName), out = [part], near = Math.min(part.profile.width, part.profile.depth) / 2;
  for (let i = 0; i < out.length; i++) for (let j = rest.length; j--;) { const a = lineOf(X, out[i]), b = lineOf(X, rest[j]); if (a.some((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= near))) out.push(...rest.splice(j, 1)); }
  return out;
}

export function topsOf(X, part) {
  const all = inLine(X, part), q = topsOne(X, part); if (!q || all.length < 2) return q;
  const ends = []; for (const p of all) { const s = p === part ? q : topsOne(X, p), l = lineOf(X, p); if (!s) return null; ends.push([l[0], s.start], [l[1], s.end]); }
  if (ends.every(([, z]) => Math.abs(z - q.start) < SAME)) return q;
  // sloping: one figure for each end is true only when they are all on one straight line; its two ends are the farthest along the first piece
  const [a, b] = lineOf(X, part), L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = ends.map(([p, z]) => ({ s: (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1], off: Math.abs((p[1] - a[1]) * d[0] - (p[0] - a[0]) * d[1]), z })).sort((m, n) => m.s - n.s), rise = (q.end - q.start) / L;
  return at.every((e) => e.off < 1 && Math.abs(e.z - q.start - rise * e.s) < SAME) ? { start: at[0].z, end: at.at(-1).z } : null;
}
function topsOne(X, part) {
  if (part.shell || part.bends) return null;
  if (part.curve) { const z = level(part); return z === null ? null : { start: z, end: z }; }
  const line = lineOf(X, part);
  if (part.outline || part.profile.kind === 'PL') {   // a web: its flanges say the top, when they are over all of it; anything else of plates, nothing does
    const own = flangesOf(X.built, part), top = (at) => Math.max(...own.map((p) => (p.bends || p.curve ? NaN : over(p, at) ?? NaN)));
    if (own.length < 2 || !worldCorners(part).every((q) => top(q) >= q[2] - SAME)) return null;
    return { start: top(line[0]), end: top(line[1]) };
  }
  const two = part.pair ? [part, X.built.byId.get(part.member + TWIN)].filter(Boolean) : [part], top = (at) => Math.max(...two.map((p) => over(p, at)));   // a double angle: the higher of the two over each end
  return over(part, line[0]) === null ? null : { start: top(line[0]), end: top(line[1]) };
}

export const stepOf = () => (dimStyle().units === 'ftin' ? SIXTEENTH : 1);
export const round = (z, step) => Math.round(Math.round(z / step * 1e4) / 1e4) + 0;   // 4000.4999999 and 4000.5 are one level
export const signed = (n, step) => (n > 0 ? '+' : '') + lenText(n * step);
export function planBase(tops, z) {
  const level = tops.filter(([a, b]) => a === b).map(([a]) => a), n = new Map(); for (const v of level.length ? level : tops.flat()) n.set(v, (n.get(v) || 0) + 1);
  return [...n].sort((p, q) => q[1] - p[1] || Math.abs(p[0] - z) - Math.abs(q[0] - z) || q[0] - p[0])[0]?.[0] ?? null;
}
/** Each beam of a view that has a mark once: { list: its prims, part, tops, line: its two ends in the view, deep: seen on end }, the end that is read first being the first one. */
function beamsOf(X, prims, view) {
  const by = new Map(), P = (p) => [view.R, view.U, view.N].map((d) => d[0] * p[0] + d[1] * p[1] + d[2] * p[2]);
  for (const pr of prims) if (pr.tag && pr.part && isBeam(X, pr.part)) { const g = by.get(pr.part.id); if (g) g.list.push(pr); else by.set(pr.part.id, { list: [pr], part: pr.part }); }
  return [...by.values()].map((g) => {
    const q = topsOf(X, g.part), [a, b] = lineOf(X, g.part).map(P), dx = b[0] - a[0], dy = b[1] - a[1], deep = g.list[0].section === true;
    const back = deep ? b[2] > a[2] : Math.abs(dx) > Math.abs(dy) * 1e-6 ? dx < 0 : dy < 0;   // as its label reads: from the left, or upward; on end: the near one
    return { ...g, deep, tops: q && (back ? [q.end, q.start] : [q.start, q.end]) };
  });
}
/** Is a beam that is welded to another piece, and so has no mark, seen here with a top that is not where the note says? ok(top): is it there. */
function weldedOff(X, prims, ok) {
  const seen = new Set(), step = stepOf();
  return prims.some((pr) => {
    const p = pr.part; if (!p || pr.tag || seen.has(p.id)) return false; seen.add(p.id);
    if (!p.attachTo || isTwin(p) || !isBeam(X, p)) return false;
    const main = mainOf(X.built, p); if (main !== p && isBeam(X, main) && inLine(X, main).includes(p)) return false;   // one beam with it: said beside its mark
    const q = topsOf(X, p); return !q || ![q.start, q.end].every((v) => ok(round(v, step)));
  });
}
const put = (g, s, print) => { for (const pr of g.list) { pr.said = ' ' + s; pr.tos = print; } };
const pair = (g, a, b) => (g.deep ? t('sheet.tos.deep', { near: a, far: b }) : a + ' / ' + b);

export function planTops(X, prims, view, z) {
  const all = beamsOf(X, prims, view); if (!all.length) return null;
  const step = stepOf(), at = (u) => all.map((g) => g.tops?.map((v) => round(v, u))), n = at(step), mm = at(1), base = planBase(n.filter(Boolean), round(z, step)), zero = planBase(mm.filter(Boolean), round(z, 1));
  let slopes = false;
  all.forEach((g, i) => {
    if (!n[i]) return put(g, '(' + t('sheet.tos.unknown') + ')', '?');
    const [a, b] = n[i].map((v) => v - base); if (!a && !b) return;
    slopes ||= a !== b; put(g, '(' + (a === b ? signed(a, step) : pair(g, signed(a, step), signed(b, step))) + ')', mm[i].map((v) => v - zero).join());
  });
  const welded = base !== null && weldedOff(X, prims, (v) => v === base);
  return { base: base === null ? null : base * step, slopes, welded, print: [zero, slopes, ...(welded ? ['w'] : [])].join() };
}

/** The level an end is measured from, and whether the reader could take another one for it. */
function nearest(tops, levels, step) {
  let best = null;
  for (const v of tops) for (const l of levels) { const d = Math.abs(v - round(l.z, step)); if (!best || d < best.d) best = { l, d, v }; }
  const own = (v) => levels.reduce((m, l) => (Math.abs(v - round(l.z, step)) < Math.abs(v - round(m.z, step)) ? l : m)), next = Math.min(...levels.filter((l) => l !== best.l).map((l) => Math.abs(best.v - round(l.z, step))));
  return { l: best.l, name: next < best.d * 2 || tops.some((v) => round(own(v).z, step) !== round(best.l.z, step)) };
}
export function elevTops(X, prims, view, levels) {
  const all = beamsOf(X, prims, view); if (!all.length) return null;
  if (!levels.length) return { given: false, print: '-' };
  const step = stepOf(); let slopes = false, deep = false;
  for (const g of all) {
    if (!g.tops) { put(g, '(' + t('sheet.tos.unknown') + ')', '?'); continue; }
    const n = g.tops.map((v) => round(v, step)), { l, name } = nearest(n, levels, step), [a, b] = n.map((v) => v - round(l.z, step)); if (!a && !b) continue;
    if (a !== b) { if (g.deep) deep = true; else slopes = true; }
    put(g, '(' + (name ? l.name + ' ' : '') + (a === b ? signed(a, step) : pair(g, signed(a, step), signed(b, step))) + ')', [l.name, ...g.tops.map((v) => round(v, 1) - round(l.z, 1))].join());
  }
  const welded = weldedOff(X, prims, (v) => levels.some((l) => round(l.z, step) === v));
  return { given: true, slopes, deep, welded, print: [slopes, deep, ...(welded ? ['w'] : [])].join() };
}

const ends = (q) => (q.slopes ? '  ' + t('sheet.tos.slopes') : '') + (q.welded ? '  ' + t('sheet.tos.welded') : '');
export const planNote = (q) => (q.base === null ? '' : t('sheet.tos.plan', { z: (q.base >= 0 ? '+' : '') + lenText(q.base) }) + ends(q));
export const elevNote = (q) => (q.given ? t('sheet.tos.elev') + ends(q) : t('sheet.tos.none'));
export const offLine = (X, ids) => ids.some((id) => {
  const p = X.built.byId.get(id); if (!p || !isBeam(X, p)) return false;
  const q = topsOf(X, p), [a, b] = lineOf(X, p); return !q || Math.abs(q.start - a[2]) > SAME || Math.abs(q.end - b[2]) > SAME;
});
