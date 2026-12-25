/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-base.js — more ways to make a base plate (extendKind('baseplate', …), conn-kinds.js): any anchor rod pattern, a round plate, how it is
 * leveled, grout holes, washers welded on, stiffeners on a tube's walls and round a pipe, the lug the other way and its pocket. No DOM. mm.
 *
 * A base plate with none of these settings is made by buildBasePlate (connections.js) as it always was. Rod places are [x, y] from the middle of
 * the column's foot: x along the column's depth (the plate's length), y across it (the plate's width), to the left of x seen from above: the same
 * whichever end of the column was drawn first. Turns are counter-clockwise seen from above.
 *
 *   rodPattern  0 four rods sx × sy apart   1 rows of rodNx × rodNy, sx and sy from one to the next   2 the same, only those round the outside
 *               3 rodN on a circle rodCircle across, the first one rodTurn degrees from x   4 as typed (extra.rods)
 *   extra       { rods: [{ x, y }], holes: [{ x, y, d }] (grout holes), footing: id of the footing it stands on, footingAt: { x, y } where its
 *                 middle was from the column's foot when they were tied (base-footing.js) }
 *
 * What the numbers rest on: AISC Design Guide 1, 3rd ed.: grout holes for a plate over 24 in. (600 mm) or with a lug (Section 2.4 and 5), one leveling
 * nut with its washer under the plate on each rod, a setting plate drilled 1/16 in. over the rods. No strength is worked out here.
 */
import { mirrorDesign } from './anchor/rec.js';
import { add, mul, norm, frame } from './geom.js';
import { buildBasePlate, dg1Row, isVertical, webFaceAt, num, plName, defineParams, memberOf } from './connections.js';
import { extendKind, allParams, setting } from './conn-kinds.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const RODS_MAX = 100, GROUT_HOLES_MAX = 20;
const MORE = { rodPattern: 0, rodNx: 3, rodNy: 2, rodN: 8, rodCircle: 350, rodTurn: 0, bpRound: 0, level: 0, levelT: 6, washerWeld: 0, lugTurn: 0, lugPocket: 0, stiffTip: 0, stiffClip: 0, stiffTwo: 0, stiffN: 0 };
const TALKS = new Set(['lugPocket']);   // changes nothing of what is made here
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const inRange = (v, m) => Number.isFinite(v) && Math.abs(v) <= m;

/** The rods' places: [[x, y]]. Empty when none are typed yet. */
export function rodPlaces(c) {
  const p = allParams(c), n = (v, lo) => Math.max(lo, Math.min(RODS_MAX, Math.round(v)));
  if (p.rodPattern === 1 || p.rodPattern === 2) {
    const nx = n(p.rodNx, 1), ny = n(p.rodNy, 1), out = [];
    for (let i = 0; i < nx && out.length < RODS_MAX; i++) for (let j = 0; j < ny && out.length < RODS_MAX; j++) if (p.rodPattern === 1 || i === 0 || j === 0 || i === nx - 1 || j === ny - 1) out.push([(i - (nx - 1) / 2) * p.sx, (j - (ny - 1) / 2) * p.sy]);
    return out;
  }
  if (p.rodPattern === 3) { const k = n(p.rodN, 2); return Array.from({ length: k }, (_, i) => { const a = (p.rodTurn + 360 * i / k) * Math.PI / 180; return [r3(Math.cos(a) * p.rodCircle / 2), r3(Math.sin(a) * p.rodCircle / 2)]; }); }
  if (p.rodPattern === 4) return (c.extra?.rods || []).map((q) => [q.x, q.y]);
  return [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * p.sx / 2, b * p.sy / 2]));
}
/** Whether the rods are two and two at ±sx/2, ±sy/2, however they are given: what the EN 1993-1-8 check and the older drawings know. */
export function fourRods(c) {
  const { sx, sy } = c.params, at = rodPlaces(c);
  return at.length === 4 && [-1, 1].every((a) => [-1, 1].every((b) => at.some(([x, y]) => Math.abs(x - a * sx / 2) < 0.01 && Math.abs(y - b * sy / 2) < 0.01)));
}
/** Places typed as text: 'x, y; x, y', or 'x, y, d; …' for holes. Returns the list, or null when it cannot be read. */
export function readPlaces(text, hole = false) {
  const rows = String(text).split(/[;\n]+/).map((q) => q.trim()).filter(Boolean).map((q) => q.split(/[,\s]+/).filter(Boolean).map(Number));
  if (rows.some((r) => r.length !== (hole ? 3 : 2) || !r.every(Number.isFinite))) return null;
  const list = rows.map(([x, y, d]) => (hole ? { x, y, d } : { x, y })), read = clean(hole ? { holes: list } : { rods: list });
  return (hole ? read.holes : read.rods)?.length === rows.length || !rows.length ? (hole ? read.holes : read.rods) || [] : null;
}
export const placesText = (l) => (l || []).map((q) => [q.x, q.y, ...(q.d ? [q.d] : [])].join(', ')).join('; ');

/** How big the plate is each way, as { length, width, round }. */
export const plateSize = (p) => (p.bpRound === 1 ? { length: p.length, width: p.length, round: true } : { length: p.length, width: p.width, round: false });
/** How far inside the plate's edge a point is (less than 0: outside). */
export const insideEdge = (S, x, y) => (S.round ? S.length / 2 - Math.hypot(x, y) : Math.min(S.length / 2 - Math.abs(x), S.width / 2 - Math.abs(y)));

/** The column's section seen from above, as loops of [x, y], and how far a point is from its steel (`in`: inside a tube). */
export function sectionFrom(cp, x, y) {
  let best = Infinity, on = false, hollow = false;
  cp.loops.forEach((l, k) => {
    let inside = false;
    l.forEach(([u, v], i) => {
      const [u2, v2] = l[(i + 1) % l.length], dx = v2 - v, dy = u2 - u, q = dx * dx + dy * dy, s = q > 0 ? Math.max(0, Math.min(1, ((x - v) * dx + (y - u) * dy) / q)) : 0;
      best = Math.min(best, Math.hypot(x - v - s * dx, y - u - s * dy));
      if ((u > y) !== (u2 > y) && x < (v2 - v) * (y - u) / (u2 - u) + v) inside = !inside;
    });
    if (k === 0) on = inside; else if (inside) hollow = true;
  });
  return { gap: on && !hollow ? 0 : best, hollow };
}

/** How far a square of half side h round (x, y), turned with the section, is from the section's steel. */
function squareFrom(cp, x, y, h) {
  let best = Infinity;
  for (const l of cp.loops) l.forEach(([u, v], i) => {
    const [u2, v2] = l[(i + 1) % l.length], a = [v - x, u - y], d = [v2 - v, u2 - u];
    // cut by the square's sides: what is left of the side of the section inside it means they touch
    let lo = 0, hi = 1;
    for (const k of [0, 1]) if (Math.abs(d[k]) < 1e-9) { if (Math.abs(a[k]) >= h) hi = -1; } else { const q = [(-h - a[k]) / d[k], (h - a[k]) / d[k]]; lo = Math.max(lo, Math.min(...q)); hi = Math.min(hi, Math.max(...q)); }
    if (lo < hi) { best = 0; return; }
    for (const e of [a, [a[0] + d[0], a[1] + d[1]]]) best = Math.min(best, Math.hypot(Math.max(0, Math.abs(e[0]) - h), Math.max(0, Math.abs(e[1]) - h)));
    const n = d[0] ** 2 + d[1] ** 2; if (n > 0) for (const c of [[h, h], [h, -h], [-h, h], [-h, -h]]) { const s = Math.max(0, Math.min(1, ((c[0] - a[0]) * d[0] + (c[1] - a[1]) * d[1]) / n)); best = Math.min(best, Math.hypot(c[0] - a[0] - s * d[0], c[1] - a[1] - s * d[1])); }
  });
  return best;
}

const circle = (D) => { const k = Math.tan(Math.PI / 8), r = D / 2; return { pts: [[0, 0, k], [r, -r, k], [D, 0, k], [r, r, k]] }; };

function build(conn, ctx) {
  const C = ctx.parts.get(conn.column), p = allParams(conn);
  if (!C || !isVertical(C.m)) return buildBasePlate(conn, ctx);
  const rods = rodPlaces(conn), S = plateSize(p), holesIn = conn.extra?.holes || [];
  if (!rods.length) return { problems: [t('base.err.no-rods')] };
  const q = { ...conn, params: { ...p, width: S.width } }, made = buildBasePlate(q, ctx, { rods, across: p.lugTurn === 1, ...(S.round ? { outline: circle(p.length) } : {}) });
  if (!made.plates) return made;
  const cp = C.profile, fc = C.frame, cv = norm([fc.v[0], fc.v[1], 0]), cy = [-cv[1], cv[0], 0], hand = Math.sign(cy[0] * fc.u[0] + cy[1] * fc.u[1]) || 1, foot = C.m.start[2] <= C.m.end[2] ? C.m.start : C.m.end, O = add(foot, mul(cv, C.voff));
  const at = (x, y, z) => { const w = add(O, add(mul(cv, x), mul(cy, y))); return [w[0], w[1], O[2] + z]; };   // hand: 1 when the section's own u points to +y, −1 when it points the other way
  const plate = made.plates[0], problems = [...made.problems], plates = [...made.plates], welds = [...made.welds], holes = [...made.holes], bolts = made.bolts;
  const say = (key, v) => problems.push(t(key, v)), spot = (x, y) => ({ x: num(x), y: num(y) });

  // the rods: on the plate, clear of the column
  const row = p.washers ? dg1Row(p.rodD) : null, ws = p.washers ? p.washerSize || row?.washer || 2 * p.rodD : 2 * p.rodD;   // a round washer is drawn 2 d across
  for (const [x, y] of rods) {
    const e = insideEdge(S, x, y), g = sectionFrom(cp, x, y * hand);
    if (e < enMin(1.2, p.hole)) say('base.warn.rod-edge', { ...spot(x, y), e: num(Math.max(0, e)), min: num(1.2 * p.hole) });
    else if (e <= p.hole / 2) say('base.warn.rod-off', spot(x, y));
    if (g.hollow) say('base.warn.rod-in-tube', spot(x, y));
    else if (g.gap < ws / 2 + p.weld * (p.fJoint ? 0 : 1) || (p.washers && squareFrom(cp, x, y * hand, ws / 2) < (p.fJoint ? 0 : p.weld) - 0.05)) say('base.warn.rod-column', { ...spot(x, y), g: num(g.gap), need: num(ws / 2 + (p.fJoint ? 0 : p.weld)) });
  }
  for (let i = 0; i < rods.length; i++) for (let j = 0; j < i; j++) if (Math.hypot(rods[i][0] - rods[j][0], rods[i][1] - rods[j][1]) < p.hole + 1) { say('base.warn.rods-meet', spot(...rods[i])); break; }
  if (S.length < cp.depth || S.width < cp.width || (S.round && cp.loops[0].some(([u, v]) => Math.hypot(u, v) > p.length / 2))) say('conn.warn.plate-small');

  // stiffeners: from the column's face to the plate's edge
  const runs = stiffRuns(p, cp, S, hand, problems), H = p.stiffH, T = p.stiffT;
  const tip = p.stiffTip > 0 && p.stiffTip < H ? p.stiffTip : 0;
  if (runs.length && p.stiffTip > H + 1e-6) say('base.warn.stiff-tip', { tip: num(p.stiffTip), h: num(H) });
  runs.forEach(({ way, off, from }, i) => {
    const side = [-way[1], way[0]], P = (s) => [way[0] * s + side[0] * off, way[1] * s + side[1] * off];
    // the plate's edge along both faces of the stiffener: it stops where the first one reaches it
    const reach = Math.min(...[-T / 2, T / 2].map((e) => edgeAlong(S, way, [side[0] * (off + e), side[1] * (off + e)]))), L = Math.floor((reach - from) * 10 + 1e-6) / 10;
    if (L < 20) { say('conn.warn.stiff-room'); return; }
    const clip = Math.min(p.stiffClip, L / 2, H / 2), a = at(...P(from), p.tp + H / 2), b = at(...P(from + L), p.tp + H / 2), up = Math.sign(frame(a, b, 90).u[2]) || 1, key = conn.id + '.st' + (i + 1);
    const pts = [clip > 0 ? [clip, -H / 2] : [0, -H / 2], [L, -H / 2], ...(tip ? [[L, tip - H / 2], [Math.min(L / 4, 20), H / 2]] : [[L, H / 2]]), [0, H / 2], ...(clip > 0 ? [[0, clip - H / 2]] : [])].map(([x, y]) => [x, up * y, 0]);
    plates.push({ key, role: t('conn.role.stiffener'), profileName: plName(T, H), material: p.plateGrade || 'A36', start: a, end: b, rotation: 90, position: 'middle', attachTo: conn.column,
      ...(tip || clip > 0 ? { outline: { pts: up > 0 ? pts : pts.reverse() } } : {}) });
    welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, key], length: 2 * (H - clip), ...whereAt('base.weld.stiff-column'), both: true },
      { conn: conn.id, kind: 'fillet', size: p.weld, between: [plate.key, key], length: 2 * (L - clip), ...whereAt('base.weld.stiff-plate'), both: true });
    for (const [x, y] of rods) {   // a rod's washer and nut beside it
      const s = Math.max(from, Math.min(from + L, x * way[0] + y * way[1])), n = P(s), g = Math.hypot(x - n[0], y - n[1]) - T / 2;
      if (g < ws / 2 + p.weld) say('base.warn.rod-stiff', { ...spot(x, y), g: num(Math.max(0, g)), need: num(ws / 2 + p.weld) });
    }
    for (const h of holesIn) { const s = Math.max(from, Math.min(from + L, h.x * way[0] + h.y * way[1])), n = P(s); if (Math.hypot(h.x - n[0], h.y - n[1]) < T / 2 + p.weld + h.d / 2) say('base.warn.hole-stiff', spot(h.x, h.y)); }
  });

  // grout holes
  for (const h of holesIn) {
    holes.push({ target: plate.key, world: at(h.x, h.y, p.tp / 2), face: 'plate', d: h.d });
    const g = sectionFrom(cp, h.x, h.y * hand), r = h.d / 2, lug = p.lugD > 0 ? [Math.abs(h.x) - (p.lugTurn ? p.lugT : p.lugW) / 2, Math.abs(h.y) - (p.lugTurn ? p.lugW : p.lugT) / 2] : null;
    if (insideEdge(S, h.x, h.y) < r + p.tp / 2) say('base.warn.hole-edge', spot(h.x, h.y));
    if (g.hollow || g.gap < r + (p.fJoint ? 0 : p.weld)) say(g.hollow ? 'base.warn.hole-tube' : 'base.warn.hole-column', spot(h.x, h.y));
    if (rods.some(([x, y]) => Math.hypot(x - h.x, y - h.y) < r + Math.max(p.hole, ws) / 2 || (p.washers && Math.hypot(Math.max(0, Math.abs(x - h.x) - ws / 2), Math.max(0, Math.abs(y - h.y) - ws / 2)) < r))) say('base.warn.hole-rod', spot(h.x, h.y));
    if (lug && Math.hypot(Math.max(0, lug[0]), Math.max(0, lug[1])) < r + p.weld) say('base.warn.hole-lug', spot(h.x, h.y));
  }
  if (p.grout > 0 && !holesIn.length && (Math.min(S.length, S.width) > 610 || p.lugD > 0)) say('base.warn.grout-holes');

  // how it is leveled
  if (p.level === 1) {
    for (const b of bolts) b.level = p.projection + p.tp;   // a nut and a washer under the plate (fasteners.js, view3d.js)
    const need = 1.08 * p.rodD;
    if (p.grout < need) say('base.warn.level-nut', { g: num(p.grout), need: num(need) });
  } else if (p.level === 2) {
    const T2 = p.levelT;
    if (!(T2 > 0)) say('base.warn.set-none');
    else if (p.lugD > 0) say('base.warn.set-lug');
    else {
      // it is set and grouted before the column comes: a piece of its own, not one of the column's assembly
      const a = at(-S.length / 2, 0, -T2 / 2), b = at(S.length / 2, 0, -T2 / 2), key = conn.id + '.set';
      plates.push({ key, role: t('base.role.set'), profileName: plName(T2, S.width), material: p.plateGrade || 'A36', start: a, end: b, rotation: 0, position: 'middle', attachTo: null, phaseOf: conn.column, loose: true, ...(S.round ? { outline: circle(p.length) } : {}) });
      for (const [x, y] of rods) holes.push({ target: key, world: at(x, y, -T2 / 2), face: 'plate', d: p.rodD + 25.4 / 16 });
      if (p.grout < T2) say('base.warn.set-grout', { t: num(T2), g: num(p.grout) });
    }
  }
  // the plate washers welded down on site, once the column stands: a rod then takes shear without slipping in its big hole
  if (p.washerWeld > 0) {
    const on = plates.filter((w) => w.loose && w.key !== conn.id + '.set');
    if (!on.length) say('base.warn.washer-weld');
    else for (const w of on) welds.push({ conn: conn.id, kind: 'fillet', size: p.washerWeld, between: [plate.key, w.key], length: 4 * ws, ...whereAt('base.weld.washer'), allRound: true, field: true });
    if (on.length && p.washerWeld > (p.washerT || row?.washerT || 0) + 1e-6) say('base.warn.washer-thick', { weld: num(p.washerWeld), t: num(p.washerT || row?.washerT || 0) });
  }
  return { ...made, plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/** How far it is along `way` from the line through `o` to the plate's edge. */
function edgeAlong(S, way, o) {
  if (S.round) { const b = o[0] * way[0] + o[1] * way[1], c = o[0] ** 2 + o[1] ** 2 - (S.length / 2) ** 2; return c >= 0 ? 0 : -b + Math.sqrt(b * b - c); }
  const to = (k, half) => (Math.abs(way[k]) < 1e-9 ? Infinity : (Math.sign(way[k]) * half - o[k]) / way[k]);
  return Math.min(to(0, S.length / 2), to(1, S.width / 2));
}
/** The stiffeners: { way (a unit vector on the plate), off (to the side), from (the column's face along it) }. */
function stiffRuns(p, cp, S, hand, problems) {
  const pipe = cp.kind === 'CHS', tube = cp.kind === 'RHS';
  if (pipe && p.stiffN >= 3) return Array.from({ length: Math.min(24, Math.round(p.stiffN)) }, (_, i, l = Math.min(24, Math.round(p.stiffN))) => { const a = 2 * Math.PI * i / l; return { way: [Math.cos(a), Math.sin(a)], off: 0, from: cp.depth / 2 }; });
  if (!p.stiffeners) return [];
  if (cp.kind === 'L') { problems.push(t('conn.warn.stiff-angle')); return []; }
  if (['T', 'LC', 'Z'].includes(cp.kind)) { problems.push(t('conn.warn.stiff-kind', { profile: cp.name })); return []; }
  if (p.stiffeners !== 2 && p.stiffeners !== 4) { problems.push(t('conn.warn.stiff-count')); return []; }
  const hd = cp.depth / 2, hw = (sg) => (cp.kind === 'I' || cp.kind === 'C' ? webFaceAt(cp, sg) : cp.width / 2), web = cp.kind === 'C' ? hand * (cp.tw - cp.bf) / 2 : 0;
  const runs = [{ way: [1, 0], off: web, from: hd }, { way: [-1, 0], off: -web, from: hd }];
  if (p.stiffeners === 4) runs.push({ way: [0, hand], off: 0, from: hw(1) }, { way: [0, -hand], off: 0, from: hw(-1) });
  if (!tube || !(p.stiffTwo > 0)) return runs;
  const least = p.stiffT + 2 * p.weld;   // room for the fillets that face each other
  if (p.stiffTwo < least - 0.05) { problems.push(t('base.warn.stiff-close', { d: num(p.stiffTwo), need: num(least) })); return []; }
  return runs.flatMap((r) => {   // two on each wall of a tube
    const flat = (r.way[0] ? cp.width : cp.depth) - 2 * (cp.ro || 2 * cp.t);
    if (p.stiffTwo + p.stiffT > flat + 1e-6) problems.push(t('base.warn.stiff-two', { d: num(p.stiffTwo), flat: num(Math.max(0, flat - p.stiffT)) }));
    return [{ ...r, off: p.stiffTwo / 2 }, { ...r, off: -p.stiffTwo / 2 }];
  });
}

/** The rods and holes of an `extra`, read as strictly as a file: x and y to 0.001 mm within 5 m, a hole 10 to 500 mm across; the footing's name. */
function clean(raw) {
  const out = {}, list = (l, most, more) => { const had = new Set(), a = []; for (const q of Array.isArray(l) ? l.slice(0, most) : []) { const x = r3(Number(q?.x)), y = r3(Number(q?.y)), m = more(q); if (!inRange(x, 5000) || !inRange(y, 5000) || !m || had.has(x + ',' + y)) continue; had.add(x + ',' + y); a.push({ x, y, ...m }); } return a; };
  const rods = list(raw.rods, RODS_MAX, () => ({})), holes = list(raw.holes, GROUT_HOLES_MAX, (q) => { const d = r3(Number(q.d)); return d >= 10 && d <= 500 ? { d } : null; });
  if (rods.length) out.rods = rods;
  if (holes.length) out.holes = holes;
  if (typeof raw.footing === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(raw.footing)) {
    out.footing = raw.footing;
    const x = r3(Number(raw.footingAt?.x)), y = r3(Number(raw.footingAt?.y)); if (raw.footingAt && inRange(x, 1e5) && inRange(y, 1e5)) out.footingAt = { x, y };
  }
  return out;
}
const own = ({ footing, footingAt, ...rest }) => rest;   // each column stands on its own footing

defineParams({
  rodPattern: { label: 'base.param.pattern', help: 'base.help.pattern', choices: [0, 1, 2, 3, 4] },
  rodNx: { label: 'base.param.nx', help: 'base.help.nx' }, rodNy: { label: 'base.param.ny', help: 'base.help.ny' },
  rodN: { label: 'base.param.n' }, rodCircle: { label: 'base.param.circle', must: (p) => p.rodPattern === 3 }, rodTurn: { label: 'base.param.turn', help: 'base.help.turn' },
  bpRound: { label: 'base.param.round', help: 'base.help.round', choices: [0, 1] },
  level: { label: 'base.param.level', help: 'base.help.level', choices: [0, 1, 2] }, levelT: { label: 'base.param.level-t', must: (p) => p.level === 2 },
  washerWeld: { label: 'base.param.washer-weld', help: 'base.help.washer-weld' },
  lugTurn: { label: 'base.param.lug-turn', choices: [0, 1] }, lugPocket: { label: 'base.param.lug-pocket', help: 'base.help.lug-pocket' },
  stiffTip: { label: 'base.param.stiff-tip', help: 'base.help.stiff-tip' }, stiffClip: { label: 'base.param.stiff-clip', help: 'base.help.stiff-clip' },
  stiffTwo: { label: 'base.param.stiff-two', help: 'base.help.stiff-two' }, stiffN: { label: 'base.param.stiff-n', help: 'base.help.stiff-n' },
});
extendKind('baseplate', {
  carried: (state, c) => (setting(c, 'level') === 2 ? [[c.column, c.id + '.set']] : []),   // the column stands on its setting plate
  params: MORE,
  methods: [{ when: (c) => !!c.extra?.holes || Object.keys(MORE).some((k) => c.params?.[k] !== undefined && !TALKS.has(k)), build }],
  hides(p, k, x) {
    const pat = p.rodPattern || 0, kind = x.profile(x.c.column)?.kind, stiff = p.stiffeners > 0 || p.stiffN >= 3;
    if (k === 'sx' || k === 'sy') return pat > 2;
    if (k === 'rodNx' || k === 'rodNy') return pat !== 1 && pat !== 2;
    if (k === 'rodN' || k === 'rodCircle' || k === 'rodTurn') return pat !== 3;
    if (k === 'width') return p.bpRound === 1;
    if (k === 'levelT') return p.level !== 2;
    if (k === 'washerWeld') return !p.washers;
    if (k === 'lugTurn' || k === 'lugPocket') return !(p.lugD > 0);
    if (k === 'stiffTip' || k === 'stiffClip') return !stiff;
    if (k === 'stiffTwo') return kind !== 'RHS' || !(p.stiffeners > 0);
    if (k === 'stiffN') return kind !== 'CHS';
    return k === 'stiffeners' && kind === 'CHS' && p.stiffN >= 3;
  },
  extra: {
    clean, mapIds: (e, { footing }) => { const f = e.footing && footing(e.footing), rest = own(e); return f ? { ...rest, footing: f, ...(e.footingAt ? { footingAt: e.footingAt } : {}) } : rest; },
    template: own, like: own,
  },
  // what stood at x, y stands at its image: how x and y go there depends on the section (transform.js)
  mirrored(c, { moved, image }) {
    if (!moved.has(c.column)) return null;
    const M = image(c.column), out = {}, e = c.extra, go = (q) => ({ ...q, x: r3(M[0][0] * q.x + M[0][1] * q.y), y: r3(M[1][0] * q.x + M[1][1] * q.y) });
    if (c.params.rodPattern === 3) { const a = (c.params.rodTurn || 0) * Math.PI / 180, q = go({ x: 1000 * Math.cos(a), y: 1000 * Math.sin(a) }), turn = Math.round((Math.atan2(q.y, q.x) * 180 / Math.PI + 360) * 100) / 100 % 360; if (turn !== (c.params.rodTurn || 0)) out.rodTurn = turn; }
    if (e?.rods || e?.holes || e?.footingAt) out.extra = { ...e, ...(e.footingAt ? { footingAt: go(e.footingAt) } : {}), ...(e.rods ? { rods: e.rods.map(go) } : {}), ...(e.holes ? { holes: e.holes.map(go) } : {}) };
    const design = mirrorDesign(c.design, M); if (design) out.design = design;   // the typed edges of the concrete
    if (Math.abs(M[0][1]) > 0.5) {   // an equal angle: its two legs change places, and with them length and width
      const p = allParams(c), swap = (a, b) => { if (p[a] !== p[b]) { out[a] = p[b]; out[b] = p[a]; } };
      if (p.bpRound !== 1) swap('length', 'width');
      swap('sx', 'sy'); swap('rodNx', 'rodNy');
      if (p.lugD > 0) out.lugTurn = p.lugTurn === 1 ? 0 : 1;
    }
    return Object.keys(out).length ? out : null;
  },
});

/** The column's foot: { p (the section's middle at the plate's underside), v, u } from a base plate's connection: v along x, u along y of the rods' places. */
export function footOf(state, c, voff = 0) {
  const m = memberOf(state, c.column); if (!m) return null;
  const f = frame(m.start, m.end, m.rotation), low = m.start[2] <= m.end[2] ? m.start : m.end, v = norm([f.v[0], f.v[1], 0]);
  return { p: add(low, mul(v, voff)), v, u: [-v[1], v[0], 0] };
}
