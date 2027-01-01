/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-move.js — a concrete beam, column, slab or wall moved, turned in plan or mirrored (transform.js), with its corbels and with bars read from a file. No DOM. Millimeters, degrees.
 *
 *   tilts(xf)                     does it lean what stands upright: a turn about a line that is not plumb, a mirror in a plane that is not upright. Concrete, footings and stairs stay then
 *   planTurn(xf)                  the degrees it turns in plan, or null when it is no turn
 *   moveConcrete(state, ids, bars, xf) → { elements: Map(id → record), corbels: the list | null, loose: Map(id → record), sided: [names], swung }   everything of these elements and bars of a file where xf puts it; nothing is
 *                                 written. Throws a sentence with the name of the first one that cannot stand there. sided: slabs that cannot be their exact mirror image (oneSided). swung: how many beams now run the other way for the project's rule of beams at the columns
 *   movedRc(el, xf, o)            → the element where xf puts it, checked. Throws the refusal in words. o: { bars(layer) how many bars a layer of a beam has, stock the longest bar }
 *   oneSided(el, xf, stock)       → is something of a slab set by distances from one side in both directions, so that no mirror image can keep all of them
 *   movedCorbel(host, xf)         → a corbel's place on its column
 *   movedLoose(bar, xf)           → a bar read from a file: its corners
 *   rcLines(el)  rcPoints(el)     what is drawn while it is dragged · its own points, which snap onto the grid
 *   looseLeft(state, refs)        → null, or { n, name }: bars read from a file that say they are of an element of refs and are not in refs. The file gives only the name, so they are told and not moved
 *   rcSpot(el)                    where it stands, as a key: two with the same one stand on the same place, whatever their sizes
 *
 * A beam and a wall keep their start as their start in every case, so what is measured from it (openings, a sloped top, laps, dapped ends) lands right by itself.
 * A curved wall keeps its radius, and in a mirror it curves to the other side (rc/wall-arc.js).
 * In a mirror what lies across them changes over: a beam's bars are counted from the other side, a wall's near mesh is its far one. A column keeps its x side and turns its y side over.
 * A slab turns over the side whose bars are set evenly, so that what is typed by distance from an edge (laps, a number of bars at a spacing) keeps its edge.
 */
import { applyPt, cleanPt, norm360 } from './transform.js';
import { cleanOne, ctxOf, rcLabels } from './rc-detail.js';
import { elementBars } from './rc/elements.js';
import { flipInner } from './rc/inner-ties.js';
import { topsOf } from './rc/outline.js';
import { isArc } from './rc/wall-arc.js';
import { geoOf, stations } from './gwall.js';
import { t } from './i18n.js';

const R = Math.PI / 180;
const HAIR = 0.002;   // mm a wall or a beam may grow when turning it left it a hair short for an opening that reaches the cover

export const tilts = (xf) => xf.kind === 'mirror3' || (xf.kind === 'rotate3' && Math.abs(Math.abs(xf.axis[2]) - 1) > 1e-9);
export const planTurn = (xf) => (xf.kind === 'rotate' ? xf.deg : xf.kind === 'rotate3' ? xf.deg * Math.sign(xf.axis[2]) : null);
const headingOf = (deg, xf) => { const d = planTurn(xf); return d !== null ? norm360((Number(deg) || 0) + d) : xf.det < 0 ? norm360(2 * xf.phi - (Number(deg) || 0)) : deg; };

/** Which directions of a slab have something set by distance from one side: { x, y }. */
function uneven(el, stock = Infinity) {
  const at = (el.lapPlan?.mode === 'at' && el.lapPlan.at.length) || el.lapPlan?.free?.length, row = (k) => el.bot[k].rule?.k === 'nAt' || (el.top.on && el.top[k].rule?.k === 'nAt');
  return { x: !!(at && el.L > stock) || row('v'), y: !!(at && el.B > stock) || row('u') };   // the u bars run along x, one beside the other along y
}
export function oneSided(el, xf, stock) { if (el.kind !== 'slab' || xf.det > 0) return false; const s = uneven(el, stock); return s.x && s.y; }

/** The slab's own y turned over (or its x, turned half round then): its outline, openings and mesh sheets with it. */
function slabOver(el, o, stock) {
  const s = uneven(el, stock), k = s.y && !s.x ? 0 : 1, over = (p) => p.map((v, i) => (i === k ? -v + 0 : v));
  if (!k) o.rot = norm360(o.rot + 180);
  if (el.outline) o.outline = el.outline.map(over).reverse();   // it runs the same way round as before
  o.open = el.open.map((q) => { const [x, y] = over([q.x, q.y]); return { ...q, x, y }; });
  if (el.mesh) o.mesh = Object.fromEntries(Object.entries(el.mesh).map(([layer, m]) => [layer, { ...m, startCorner: m.startCorner ^ (k ? 2 : 1), shift: over(m.shift), moved: Object.fromEntries(Object.entries(m.moved).map(([i, v]) => [i, over(v)])) }]));
}

/** Laps typed bar by bar: bar i counted from one side is bar n − 1 − i from the other. */
function lapsOver(plan, bars) {
  const by = {};
  for (const [layer, b] of Object.entries(plan.by)) {
    if (!b.bars && !b.gone) { by[layer] = b; continue; }
    const n = bars(layer);
    by[layer] = { ...b, ...(b.bars ? { bars: Object.fromEntries(Object.entries(b.bars).map(([i, v]) => [n - 1 - Number(i), v])) } : {}) };   // `gone` names bars that are no more: as they were
  }
  return { ...plan, by };
}

export function movedRc(el, xf, { bars = null, stock } = {}) {
  const { id, phase, ...o } = structuredClone(el), over = xf.det < 0, p = (q) => cleanPt(applyPt(xf, q)), high = (z) => p([0, 0, z])[2];
  if (el.kind === 'beam') {
    o.a = p(el.a); o.b = p(el.b);
    if (over && el.lapPlan?.by) o.lapPlan = lapsOver(el.lapPlan, (layer) => bars?.(layer) ?? el[layer === 'top' ? 'top' : 'bot'].n);
  } else if (el.kind === 'column') {
    [o.x, o.y] = p([el.x, el.y, 0]); o.z0 = high(el.z0); o.z1 = high(el.z1); o.rot = headingOf(el.rot, xf);
    if (over && el.ties.inner) o.ties.inner = flipInner(el.ties.inner, el.long.nw, el.long.nd, false, true);
  } else if (el.kind === 'slab') {
    [o.x, o.y, o.z] = p([el.x, el.y, el.z]); o.rot = headingOf(el.rot, xf);
    if (over) slabOver(el, o, stock);
  } else {
    o.a = p([...el.a, 0]).slice(0, 2); o.b = p([...el.b, 0]).slice(0, 2); o.z0 = high(el.z0); o.z1 = high(el.z1);
    if (over && el.rise) o.rise = -el.rise;
    if (over && el.mesh) o.mesh = { ...(el.mesh.far ? { near: el.mesh.far } : {}), ...(el.mesh.near ? { far: el.mesh.near } : {}) };
  }
  const out = fitted(o, el);
  if (el.meshDropped) out.meshDropped = el.meshDropped;   // still to be said
  return out;
}

/** The element checked. One with two ends that came out a hair shorter than it was, and is refused for it, is made longer by HAIR. */
function fitted(o, was) {
  try { return cleanOne(o); } catch (e) {
    if (!o.a) throw e;
    const run = (q) => q.b.map((v, i) => v - q.a[i]), d = run(o), l = Math.hypot(...d), full = Math.hypot(...run(was));
    if (!(l > 0) || Math.abs(l - full) > HAIR) throw e;
    try { return cleanOne({ ...o, b: cleanPt(o.a.map((v, i) => v + d[i] / l * (full + HAIR))) }); } catch { throw e; }
  }
}

export function movedCorbel(host, xf) { return { ...host, face: xf.det < 0 ? (4 - host.face) % 4 : host.face, z: cleanPt(applyPt(xf, [0, 0, host.z]))[2] }; }

export const movedLoose = (b, xf) => ({ ...b, pts: b.pts.map((q) => cleanPt(applyPt(xf, q))) });

/** The corners of a slab at its top, or of a column's section, in the model. */
function ringAt(el, pts, z) { const a = (Number(el.rot) || 0) * R, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [el.x + c * x - s * y, el.y + s * x + c * y, z]); }
const box = (l, b) => [[-l / 2, -b / 2], [l / 2, -b / 2], [l / 2, b / 2], [-l / 2, b / 2]];
const slabRing = (el) => ringAt(el, el.outline || box(el.L, el.B), el.z);
const round = (q) => q.map((p, i) => [p, q[(i + 1) % q.length]]);
/** A wall's upright face on its center line, from the foot of its start round. */
function wallRing(el) {
  const [h0, h1, at, peak] = topsOf(el), l = Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]), up = (q, h) => [q[0], q[1], el.z0 + h];
  return [up(el.a, 0), up(el.b, 0), up(el.b, h1), ...(at === undefined ? [] : [up([0, 1].map((i) => el.a[i] + (el.b[i] - el.a[i]) * at / l), peak)]), up(el.a, h0)];
}
export function rcLines(el) {
  if (isArc(el)) { const G = geoOf(el), at = stations(el, 20, [], G).map((s) => G.at(s)), up = (z) => at.map((p) => [...p, z]); return round([...up(el.z0), ...up(el.z1).reverse()]); }
  if (el.kind === 'beam') return [[el.a, el.b]];
  if (el.kind === 'slab') return round(slabRing(el));
  if (el.kind === 'wall') return round(wallRing(el));
  return [[[el.x, el.y, el.z0], [el.x, el.y, el.z1]], ...[el.z0, el.z1].flatMap((z) => round(ringAt(el, box(el.w, el.d), z)))];
}
export function rcPoints(el) {
  if (el.kind === 'beam') return [el.a, el.b];
  if (el.kind === 'column') return [[el.x, el.y, el.z0], [el.x, el.y, el.z1]];
  return el.kind === 'slab' ? [...slabRing(el), ...(el.outline ? [] : [[el.x, el.y, el.z]])] : wallRing(el);
}

export function looseLeft(state, refs) {
  const rc = state.rc; if (!rc?.loose.length) return null;
  const ids = (kind) => new Set(refs.filter((r) => r.kind === kind).map((r) => r.id)), els = ids('rc'), bars = ids('rcbar'), names = new Set(rc.elements.filter((e) => els.has(e.id) && e.name).map((e) => e.name)), of = new Set(); let n = 0;
  if (names.size) for (const b of rc.loose) { const name = b.host?.name?.trim().slice(0, 40); if (names.has(name) && !bars.has(b.id)) { n++; of.add(name); } }   // an element keeps 40 letters of its name
  return n ? { n, name: listed([...of]) } : null;
}
/** Up to three names, each once, and a sign that there are more. */
export const listed = (all) => { const names = [...new Set(all)]; return names.slice(0, 3).join(', ') + (names.length > 3 ? ', …' : ''); };

export function rcSpot(e) {
  const say = (...v) => v.map((q) => Math.round(q) + 0).join(','), ends = () => [say(...e.a), say(...e.b)].sort();
  return [e.kind, ...(e.kind === 'beam' ? ends() : e.kind === 'wall' ? [...ends(), say(e.z0), ...(isArc(e) ? [say(...geoOf(e).at(geoOf(e).L / 2))] : [])] : e.kind === 'column' ? [say(e.x, e.y, e.z0, e.z1)] : [say(e.x, e.y, e.z)])].join('|');
}

/** Which way a beam runs for the project's rule of beams at the columns (rc/joints.js, settings.fit). */
const wayOf = (e) => (Math.round(((Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]) / R + 405) % 180) * 1e4) / 1e4 < 90 ? 'x' : 'y');

export function moveConcrete(state, ids, bars, xf) {
  const out = { elements: new Map(), corbels: null, loose: new Map(), sided: [], swung: 0 }, rc = state.rc; if (!rc || (!ids.size && !bars.size)) return out;
  const stock = rc.settings.stock; let names = null, ctx = null; const nameOf = (id) => (names ||= rcLabels(rc)).get(id);
  for (const el of ids.size ? rc.elements : []) {
    if (!ids.has(el.id)) continue;
    // a rule says how many bars a layer has: they are counted as they are laid
    const count = (layer) => { const role = layer === 'top' ? 'top' : 'bot'; return el[role].rule ? elementBars(el, (ctx ||= ctxOf(state, rc.settings))).info[role]?.ys.length ?? el[role].n : el[role].n; };
    try { out.elements.set(el.id, { id: el.id, phase: el.phase || 1, ...movedRc(el, xf, { bars: count, stock }) }); } catch (e) { throw new Error(t('xf.err.concrete', { name: nameOf(el.id), why: e.message })); }
    if (oneSided(el, xf, stock)) out.sided.push(nameOf(el.id));
    if (el.kind === 'beam' && rc.settings.fit && wayOf(el) !== wayOf(out.elements.get(el.id))) out.swung++;
  }
  if (ids.size && state.corbels?.some((c) => ids.has(c.host?.el))) out.corbels = state.corbels.map((c) => (ids.has(c.host?.el) ? { ...c, host: movedCorbel(c.host, xf) } : c));
  for (const b of bars.size ? rc.loose : []) if (bars.has(b.id)) { const q = movedLoose(b, xf); if (q.pts.some((p) => p.some((v) => !(Math.abs(v) <= 1e7)))) throw new Error(t('xf.err.concrete', { name: b.mark || b.bar, why: t('rc.err.position') })); out.loose.set(b.id, q); }
  return out;
}
