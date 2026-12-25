/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plan-says.js — the levels of the steel on plans and elevations (the word 'tos' of sheet-says.js). No DOM.
 * A plan says the top of steel most of its beams have, and beside the mark of each other one how far above or below that it is; an elevation measures from the nearest level.
 *
 *   isBeam(X, part)            is it one of the pieces these levels speak of: a beam, or the web of one welded of plates. Not columns, braces, other plates or rails
 *   topsOf(X, part)            → { start, end } the top of steel (z, mm) at the two ends of a beam's line in the model, not of the cut steel, without its camber; null where the program does
 *                                not know it: steeper than 45°, rolled out of level, or a shape made of plates it cannot tell the top of. X: { state, built }
 *   planBase(tops, z)          the top most of them have (whole steps); as many: the one nearest z; still: the higher. tops: [[a, b]]; those that slope count only when none is level
 *   planTops(X, prims, view, z)            the words beside each mark (prim.tos), and what the note under the title says → { base, slopes, print } | null when it has no beam
 *   elevTops(X, prims, view, levels)       the same against `levels` ([{ name, z }]; none: the levels are not given there) → { given, slopes, deep, print } | null
 *   planNote(q) elevNote(q)                those notes in words
 *   offLine(X, ids)            is the top of steel of some of these beams not on its line? The table of places gives the levels of the line
 *
 * The figures are rounded as the sheet writes them, to 1 mm or 1/16 in., before one is taken from the other: base and difference add up to the level.
 */
import { toWorld, dot } from './geom.js';
import { worldCorners } from './plate.js';
import { rolledPoint } from './curve.js';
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
  const z = Array.from({ length: 9 }, (_, i) => Math.max(...part.profile.loops.flat().map(([u, v]) => rolledPoint(part, part.length * i / 8, u, v)[2])));
  return Math.max(...z) - Math.min(...z) < SAME ? Math.max(...z) : null;
}
const MEMBERS = new WeakMap(), FLANGES = new WeakMap();
const lineOf = ({ state, built }, part) => { let m = MEMBERS.get(built); if (!m) MEMBERS.set(built, m = new Map(state.members.map((q) => [q.id, q]))); const q = m.get(part.member ?? part.id); return q ? [q.start, q.end] : [part.start, part.end]; };
/** The plates welded along a main one that stands on edge: the flanges of a beam made of plates, whoever put it in (builtup.js, a tapered rafter of gen-portal-joints.js). */
function flangesOf(built, part) {
  let m = FLANGES.get(built);
  if (!m) { FLANGES.set(built, m = new Map()); for (const p of built.parts) { const w = p.attachTo && p.profile.kind === 'PL' && Math.abs(p.frame.v[2]) > 0.7 && built.byId.get(p.attachTo); if (w && w.profile.kind === 'PL' && Math.abs(w.frame.v[2]) < 0.1 && p.length > w.length / 2 && Math.abs(dot(p.frame.x, w.frame.x)) > 0.9) m.set(w.id, [...(m.get(w.id) || []), p]); } }
  return m.get(part.id) || [];
}
export const isBeam = ({ built }, part) => part.type === 'beam' || part.asmAs === 'beam' || (part.type === 'plate' && !part.asmAs && Math.hypot(part.frame.x[0], part.frame.x[1]) > STEEP && flangesOf(built, part).length > 1);

export function topsOf(X, part) {
  if (part.shell || part.bends) return null;
  if (part.curve) { const z = level(part); return z === null ? null : { start: z, end: z }; }
  const line = lineOf(X, part);
  if (part.outline || part.profile.kind === 'PL') {   // a web: its flanges say the top, when they are over all of it; anything else of plates, nothing does
    const own = flangesOf(X.built, part), top = (at) => Math.max(...own.map((p) => (p.bends || p.curve ? NaN : over(p, at) ?? NaN)));
    if (own.length < 2 || !worldCorners(part).every((q) => top(q) >= q[2] - SAME)) return null;
    return { start: top(line[0]), end: top(line[1]) };
  }
  const start = over(part, line[0]); return start === null ? null : { start, end: over(part, line[1]) };
}

const stepOf = () => (dimStyle().units === 'ftin' ? SIXTEENTH : 1), round = (z, step) => Math.round(Math.round(z / step * 1e4) / 1e4) + 0;   // 4000.4999999 and 4000.5 are one level
const signed = (n, step) => (n > 0 ? '+' : '') + lenText(n * step);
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
  return { base: base === null ? null : base * step, slopes, print: [zero, slopes].join() };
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
  return { given: true, slopes, deep, print: [slopes, deep].join() };
}

const ends = (q) => (q.slopes ? '  ' + t('sheet.tos.slopes') : '');
export const planNote = (q) => (q.base === null ? '' : t('sheet.tos.plan', { z: (q.base >= 0 ? '+' : '') + lenText(q.base) }) + ends(q));
export const elevNote = (q) => (q.given ? t('sheet.tos.elev') + ends(q) : t('sheet.tos.none'));
export const offLine = (X, ids) => ids.some((id) => {
  const p = X.built.byId.get(id); if (!p || !isBeam(X, p)) return false;
  const q = topsOf(X, p), [a, b] = lineOf(X, p); return !q || Math.abs(q.start - a[2]) > SAME || Math.abs(q.end - b[2]) > SAME;
});
