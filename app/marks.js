/* SPDX-License-Identifier: Apache-2.0 */
/**
 * marks.js — part marks, assembly marks and the bill of materials. No DOM.
 *
 * Two parts share a part mark when they are the same piece of steel: same profile, material and
 * cut length, and the same holes and copes, all compared within a tolerance (default 1 mm), in any
 * way the part could be turned over that maps its section onto itself:
 *   end for end about v (x → L − x, u → −u), end for end about u (x → L − x, v → −v), and about its
 *   own axis (u → −u, v → −v). I-shapes, HSS and plates allow all three; channels only the turn about u
 *   (their web stays on the same side); angles compare as placed, and so do round HSS unless they are rolled or cut to sit on
 *   another tube (tube-form.js). A rolled part says which side its arc goes to.
 * An assembly is a main part (a member) plus the plates welded to it, and what is welded to those; assemblies share a mark when the
 * main parts share a mark and the attached parts (by mark) sit in the same places, lying the same way, with the same welds (weldForm).
 * Plates with an outline (FX.852) are compared by their shape (plate.js canonicalPlate): the same piece gets the same mark
 * however it was drawn, turned or flipped, and different outlines of the same box get different marks. A built-up main part
 * says its assembly's family (asmAs: a tapered welded beam is B, not P).
 * Part marks: b beam, c column, br brace, st stair stringer, p plate, a a connection's angle. Assembly marks: B, C, BR, ST (a stair), P.
 * A numbering scheme (`scheme`, state.numbering.scheme, cleanScheme) can change the prefix of each family and pad the
 * number with zeros: { part: { plate: 'PL-' }, asm: { column: 'C-' }, pad: 2 } gives PL-01, C-01. Identical pieces still share
 * one mark and different pieces never do; only the text of the mark changes. Without a scheme the marks are as before.
 * The project's own mark rules (`rules`, state.numbering.rules, mark-rules.js) go further: a start number, series of their own, what makes two pieces equal,
 * the order of the numbers, a main part's mark as its assembly's, a number for each placed assembly. Without them all is as it was.
 * Marks kept since a drawing with them was issued (`kept`, kept-marks.js) stay as they were; every other mark is numbered round them.
 * Marks of pieces sent to production (`sent`, sent-marks.js) are theirs alone; equal pieces that were not sent are numbered after all the others.
 * Phases (0.4 D13): with perPhase and parts in more than one phase, each phase is numbered on its own and its marks
 * carry the phase: "2-b1", "2-B1", footings "2-F1". Identical pieces in different phases then have different marks
 * (they are made and shipped at different times). One phase in use, or perPhase off: marks as before, no prefix.
 */
import { toLocal, endX, toWorld, dot } from './geom.js';
import { canonicalPlate, centroid } from './plate.js';
import { claimKept, printOf, footingForm } from './kept-marks.js';
import { t } from './i18n.js';
import { withUnits, withDims, dimStyle, weightCols, lenText, sizeText, plateText, weightText, headText } from './dim-style.js';
import { boltLen } from './bolt-text.js';
import { netWeight, netAssemblies } from './net-weight.js';
import { fastenerRows, fastenerGaps } from './fasteners.js';
import { looseNuts } from './gen-shop.js';
import { slotForm, slotEnds } from './slot.js';
import { edgesOf, isDouble } from './prep.js';
import { cleanScheme, PART_PREFIX, ASM_PREFIX } from './numbering.js';
import { ruleSet } from './mark-rules.js';
import { markByRules } from './marks-by-rule.js';
import { tubeForm } from './tube-form.js';
import { straight, arcBetween, runsOf, dirAt } from './curve.js';
import { isPartCut, slotsOf, turnPartCut, cutForm } from './part-cuts.js';   // slots in tubes
import { formed, turnAt } from './bend.js';   // a plate bent on a press brake
import { shellForm } from './shell-part.js';   // a plate rolled, conical or twisted
import { shopStuds, studList, camberText } from './studs.js';
import { pinned, freeOf } from './sent-marks.js';   // the marks of what was sent to production
import { shopBoltsOf, settle, drawnClass } from './bolt-alike.js';   // pieces alike in steel with other bolts put in at the shop
import { sizesSaid } from './profiles.js';

const TYPE_ORDER = { column: 0, beam: 1, brace: 2, stringer: 3, plate: 4, hr: 5, ld: 6, angle: 7 };
/** The mark family of a part: its `markAs` when that is one of the families above (guard rails, ladders), else its type. */
const mt = (p) => (p.markAs && Object.hasOwn(PART_PREFIX, p.markAs) ? p.markAs : p.type);

/** The ways a part can be turned over, as what changes sign: [along the part, across (u), up (v)]. */
const FLIPS = { id: [false, false, false], rv: [true, true, false], ru: [true, false, true], rx: [false, true, true] };
const VARIANTS = {
  all: ['id', 'rv', 'ru', 'rx'],
  C: ['id', 'ru'],
  T: ['id', 'rv'],
  Z: ['id', 'rx'],
  none: ['id'],
};
function variantsFor(profile, joist = null) {
  if (joist) return VARIANTS.T;   // a bought joist: the part is one angle of its top chord, the piece is even about its web
  if (profile.kind === 'C' || profile.kind === 'LC') return VARIANTS.C;
  if (profile.kind === 'T') return VARIANTS.T;   // end for end about its stem
  if (profile.kind === 'Z') return VARIANTS.Z;   // half round about its own axis
  if (profile.kind === 'L' || profile.kind === 'CHS') return VARIANTS.none;
  return VARIANTS.all;
}

/** A hole or cope seen after turning the part over by variant v. */
function turnHole(h, v, L) {
  let { face, x, y } = h;
  const [rev, fu, fv] = FLIPS[v];
  // a countersink opens to the near or the far face: turned over, the other one (a web's faces trade with u, a plate's and a flange's with v)
  const over = face === 'web' ? fu : fv, cone = h.cone && over ? { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' } : h.cone;
  if (rev) x = L - x;
  if (face === 'web') { if (fv) y = -y; }
  else if (face === 'plate') { if (fu) y = -y; }
  else { if (fu) y = -y; if (fv) face = face === 'top' ? 'bottom' : 'top'; }
  const mirrored = rev !== (face === 'web' ? fv : fu);   // turned in its own face a slot keeps its slope; seen from behind the slope is the other way
  return { face, x, y, d: h.d, slot: h.slot && mirrored ? { run: h.slot.run, a: (180 - h.slot.a) % 180 } : h.slot, wall: h.wall && fu ? -h.wall : h.wall, cone };
}
/** Whether two parts have their holes in the same places, however each is turned over; true too where that cannot be told (plates of different outlines, formed ones). */
export function holesAlike(p, q, tol = 1) {
  if (p.shell || q.shell || !p.outline !== !q.outline) return true;
  if (p.outline) {   // a shaped plate can be drawn from any corner: by how far each hole is from every corner
    const far = (s, l) => l.map((h) => s.outline.map((c) => Math.hypot(h[0] - c[0], h[1] - c[1])).sort((a, b) => a - b)), pair = (A, B) => { const left = [...B]; return A.length === B.length && A.every((a) => { const i = left.findIndex((b) => a.length === b.length && a.every((v, k) => Math.abs(v - b[k]) <= tol)); if (i < 0) return false; left.splice(i, 1); return true; }); };
    return !pair(far(p, p.outline), far(q, q.outline)) || pair(far(p, p.holes.map((h) => [h.x, h.y])), far(q, q.holes.map((h) => [h.x, h.y])));
  }
  const form = (s) => { const c = straight(s); return variantsFor(s.profile, s.joist).map((v) => JSON.stringify(c.holes.map((h) => turnHole(h, v, c.length)).map((h) => [h.face, r(h.x, tol), r(h.y, tol)]).sort(cmpArr))).sort()[0]; };
  return form(p) === form(q);
}
function turnCut(c, v) {
  const [rev, , fv] = FLIPS[v];
  return { ...c, end: rev ? (c.end === 'start' ? 'end' : 'start') : c.end, side: fv ? (c.side === 'top' ? 'bottom' : 'top') : c.side };
}
/** A bent plate's bends (bend.js) seen after turning it over by variant v: end for end moves them, face for face turns them the other way. */
function turnBends(p, v, tol) {
  const [rev, , fv] = FLIPS[v];
  return p.bends.bends.map((q) => [r(rev ? p.length - q.at : q.at, tol), r(fv ? -q.angle : q.angle, 0.1), r(q.r, 0.1)]).sort(cmpArr);
}
function turnPoint(p, v, L) {
  const [rev, fu, fv] = FLIPS[v];
  return { x: rev ? L - p.x : p.x, u: fu ? -p.u : p.u, v: fv ? -p.v : p.v };
}
/** A rolled part's bend seen after turning it over: its axis, radius and developed length, and the side the arc goes to (curve.js: + is toward +v, or +u about the weak axis). */
function turnRoll(p, v, tol) {
  const [rev, fu, fv] = FLIPS[v], c = p.curve;
  if (c.kind) { const l = runsOf(p).map((q) => [r(q.b - q.a, tol), ...(q.R ? [q.axis, r(q.R, tol), q.side * ((q.axis === 'weak' ? fu : fv) ? -1 : 1), ...(q.twist ? [r(q.twist * p.length * 180 / Math.PI, 0.1)] : [])] : [])]); return rev ? l.reverse() : l; }   // the twist's way is the same however it is turned: the left hand and the right are two pieces
  return [c.axis, r(c.R, tol), r(c.dev, tol), (c.rise < 0) !== (c.axis === 'weak' ? fu : fv) ? -1 : 1];
}

/** A square or round tube with nothing cut or drilled in it is the same piece whichever of its sides is bent up. What is on it can still tell the sides apart (markParts). */
const anyWayUp = (p) => (p.profile.kind === 'CHS' || (p.profile.kind === 'RHS' && Math.abs(p.profile.h - p.profile.b) < 0.01)) && !p.holes.length && !p.cuts.length && !p.endCuts && !p.endBevels && !p.curve;
/** Which way is up in a cambered part whose own form does not say it, as a direction (x, u, v) of the part; else null. */
export const upOfTube = (p) => (p.camber && anyWayUp(p) ? (p.camber.axis === 'u' ? [0, p.camber.s, 0] : [0, 0, p.camber.s]) : null);
/** A beam's camber seen after turning it over: how much, and which way is up (studs.js). */
function turnCamber(p, v) {
  const [, fu, fv] = FLIPS[v], c = p.camber;
  if (anyWayUp(p)) return [r(c.c, 0.1)];
  return [r(c.c, 0.1), c.axis, (c.s < 0) !== (c.axis === 'u' ? fu : fv) ? -1 : 1];
}

/** A place x along a rolled part's chord, along its center line; past its ends as far past them (the arc has nothing there to measure on). */
const alongRolled = (p, x) => (p.curve.kind ? x : x <= 0 ? x : x >= p.length ? x - p.length + p.curve.dev : arcBetween(p.curve, 0, x));

/** Where a welded-on part sits: the middle of its line, or a shaped plate's centroid. */
function centerOf(p) {
  if (p.outline) { const c = centroid(p.outline); return toWorld(p.frame, c[0], c[1], 0, p.voff); }
  if (p.bends) return toWorld(lieFrame(p), p.length / 2, 0, 0, p.voff);
  return [(p.start[0] + p.end[0]) / 2, (p.start[1] + p.end[1]) / 2, (p.start[2] + p.end[2]) / 2];
}
/**
 * The frame a part's place and turn are read in: its own; a bent plate's (bend.js) as it lies at the middle of its flat length. That is
 * the same steel whichever end the plate was drawn from, so turning it over there is a true turn of the bent piece.
 */
function lieFrame(p) {
  if (!p.bends) return p.frame;
  const F = p.frame, a = turnAt(p.bends, p.length / 2), c = Math.cos(a), s = Math.sin(a), [v, x] = formed(p.bends, 0, p.length / 2);
  const along = F.x.map((n, i) => c * n + s * F.v[i]), up = F.v.map((n, i) => c * n - s * F.x[i]), at = toWorld(F, x, 0, v, p.voff);
  return { ...F, x: along, v: up, o: at.map((n, i) => n - along[i] * p.length / 2 - up[i] * p.voff) };
}
const r = (v, tol) => {
  if (tol === 1 && Math.abs(v) < 1e9) return Math.round(v) + 0;   // the same number, without going through text: a whole one, and never −0
  const n = Math.round(v / tol) * tol; return Number((n === 0 ? 0 : n).toFixed(3));
};
/** Names in the order a person counts: b2 before b10. */
const natural = new Intl.Collator('en', { numeric: true }).compare;

/**
 * Plane-cut ends (mitres, 0.7.1 71.20) seen after turning by variant v: for each end, how far its face sits in from that end
 * at the four corners of the section box, in a fixed corner order. Square ends add nothing (older marks unchanged).
 */
function endTrims(p, v, tol) {
  if (!p.endCuts) return null;
  const [rev, fu, fv] = FLIPS[v], L = p.length, w = p.profile.width / 2, h = p.profile.depth / 2;
  return ['start', 'end'].map((end) => {
    const src = rev ? (end === 'start' ? 'end' : 'start') : end;
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, vv]) => {
      const x = endX(p, src, fu ? -u : u, fv ? -vv : vv);
      return r(src === 'start' ? x : L - x, tol);
    });
  });
}
/** A plate's prepared edges (a beveled plate is not the piece a square one is): each with its numbers and the face cut away; an arc
 *  with how far it bulges, so it is not the straight edge between the same two points. */
function prepsOf(p) {
  if (!p.preps?.length || p.profile.kind !== 'PL') return [];
  const edges = edgesOf(p);
  return p.preps.filter((g) => g.edge < edges.length).map((g) => { const { a, b } = edges[g.edge]; return { edge: g.edge, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], text: [g.type, g.angle, g.land, g.gap, ...(a[2] ? [r(Math.abs(a[2]), 0.001)] : [])].join('/'), side: isDouble(g.type) ? 0 : g.side === 'far' ? -1 : 1 }; });
}
/** The prepared edges of a rectangular plate seen after turning by variant v: its ends trade, its long edges trade, its faces trade. */
function turnPreps(p, v) {
  const [rev, fu, fv] = FLIPS[v];
  return prepsOf(p).map((g) => [(g.edge % 2 ? rev : fu) ? (g.edge + 2) % 4 : g.edge, g.text, (fv ? -g.side : g.side) + 0]).sort(cmpArr);
}
/** The welds that counted in an assembly's mark in the main repository before every weld did: those of grooved flanges, of moment connections, and of haunches and stiffened seats (`told`). Marks were kept, and sheets issued, by them alone. */
export const countedBefore = (w) => !!(w.open || (w.both && (w.moment || w.zone === 0 || w.told)));
/** A shaped plate's form: the same whichever way it was drawn. Kept per part object. */
const SHAPE = new WeakMap();
function shapeOf(p, tol) {
  let c = SHAPE.get(p);
  if (p.shell) return shellForm(p, tol);
  if (!c || c.tol !== tol) { c = { tol, ...canonicalPlate(p.outline, p.holes, tol, prepsOf(p)) }; SHAPE.set(p, c); }
  return c;
}
/** A round tube that is rolled, slotted or cut to sit on another tube has no top of its own (tube-form.js). */
const isTubeForm = (p) => p.profile.kind === 'CHS' && !!(p.curve || p.endCuts?.start?.saddle || p.endCuts?.end?.saddle || slotsOf(p).length);
/** The part's own signature in variant v. */
function partSig(p, v, tol) {
  if (isTubeForm(p)) return JSON.stringify([p.type, 'tube', p.profileName.toUpperCase(), p.material.toUpperCase(), r(p.curve ? p.curve.dev : p.length, tol), tubeForm(p, tol).sig, ...(mt(p) !== p.type ? [mt(p)] : []), ...finishForm(p), ...sizesSaid(p.profile)]);
  if (p.outline) return JSON.stringify(['plate', p.shell ? 'formed' : 'outline', r(p.profile.t, 0.1), p.material.toUpperCase(), shapeOf(p, tol).sig, ...finishForm(p)]);
  const q = straight(p), L = q.length;   // a rolled part as it is cut and drilled: two with one developed length can have their arcs' middles at different places
  const holes = q.holes.map((h) => turnHole(h, v, L)).map((h) => [h.face, r(h.x, tol), r(h.y, tol), r(h.d, 0.1), ...slotForm(h, (v) => r(v, tol)), ...coneForm(h)]).sort(cmpArr);
  const slots = slotsOf(q).map((c) => { const [rev, fu, fv] = FLIPS[v]; return cutForm(turnPartCut(c, { L, rev, fu, fv }), (n, step = tol) => r(n, step)); }).sort(cmpArr);
  const cuts = q.cuts.filter((c) => !isPartCut(c)).map((c) => turnCut(c, v)).map((c) => [c.kind, c.end, c.side, r(c.length, tol), r(c.depth, tol), ...(c.r > 0 ? [r(c.r, tol)] : []), ...(c.depthIn > 0 ? ['i', r(c.depthIn, tol)] : [])]).sort(cmpArr);
  const ends = endTrims(p.curve?.kind ? p : q, v, tol), preps = turnPreps(p, v), bev = endBevelForm(p, v);
  return JSON.stringify([p.type === 'plate' ? 'plate' : p.type, p.profileName.toUpperCase(), p.material.toUpperCase(), r(L, tol), holes, cuts, ...(slots.length ? [{ slots }] : []), ...(ends ? [ends] : []), ...(preps.length ? [{ preps }] : []), ...(bev ? [{ bev }] : []), ...(p.protect ? [{ pz: zoneForm(p, v, tol) }] : []), ...(p.threads ? [{ th: threadForm(p, v) }] : []), ...(p.joist ? [{ joist: joistForm(p, v, L, tol) }] : []), ...(mt(p) !== p.type ? [mt(p)] : []), ...(p.curve ? [{ roll: turnRoll(p, v, tol) }] : []), ...(p.bends ? [{ bends: turnBends(p, v, tol) }] : []), ...(p.camber ? [{ camber: turnCamber(p, v) }] : []), ...finishForm(p), ...sizesSaid(p.profile)]);
}
/** A piece that is painted or galvanized is not a bare one (a member's `finish`); nothing where none is said (older marks unchanged). */
const finishForm = (p) => (p.finish ? [{ finish: p.finish.toUpperCase().replace(/\s+/g, ' ') }] : []);
/** A beam with a protected zone (conn-seismic.js) is not one without: its sheet says where nothing may be welded. */
const zoneForm = (p, v, tol) => { const e = ['start', 'end'].map((k) => r(p.protect[k] || 0, tol)); return FLIPS[v][0] ? e.reverse() : e; };
/** What is inside a bought joist (joist-shape.js): one with a longer bottom chord is another piece, and one turned end for end is the same. */
const joistForm = ({ joist: J }, v, L, tol) => { const [s0, s1, b0, b1] = FLIPS[v][0] ? [L - J.s1, L - J.s0, L - J.b1, L - J.b0] : [J.s0, J.s1, J.b0, J.b1]; return [J.bot.toUpperCase(), r(J.d, tol), r(J.w, 0.1), r(J.p, tol), J.kg || 0, ...[s0, s1, b0, b1].map((q) => r(q + 1e-4, tol))]; };
/** The threaded ends of a bar (conn-tierod.js): how far, and which hand. */
const threadForm = (p, v) => { const e = ['start', 'end'].map((k) => { const q = p.threads[k]; return q ? (q.left ? -1 : 1) * r(q.l, 0.1) : 0; }); return FLIPS[v][0] ? e.reverse() : e; };
/** An end whose flanges are beveled for a groove weld (an end plate's, a base plate's): turned end for end the two ends swap; nothing when square. */
function endBevelForm(p, v) {
  if (!p.endBevels) return null;
  const [rev, fu, fv] = FLIPS[v], f = (g) => (g ? [g.kind, r(g.angle || 0, 0.1), r(g.depth || 0, 0.1), g.double ? 2 : 1, ...(g.up ? [fv ? 'down' : 'up'] : []), ...(g.web ? ['web', fu ? -g.web : g.web] : [])] : 0);
  const e = [f(p.endBevels.start), f(p.endBevels.end)];
  return rev ? e.reverse() : e;
}
/** A countersunk hole is not a plain one (FX.1154): its cone's large diameter, angle and the face it opens to; nothing for a plain hole (older marks unchanged). */
const coneForm = (h) => (h.cone ? ['cone', r(h.cone.D, 0.1), r(h.cone.angle, 0.1), h.cone.side === 'far' ? 'far' : 'near'] : []);
function cmpArr(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }

/**
 * The ways part p can be laid down as the piece its mark names, each a map of its own coordinates (x along it, u, v from the section's
 * middle) → that piece's. `own`: the part's canonical form.
 */
function waysToLie(p, tol, own) {
  // a shaped part: its own canonical ways of lying (turned over = the side coordinate changes sign); a round tube's turns about itself; else the box's turns
  if (p.outline) return shapeOf(p, tol).maps.map((m) => (c) => { const [x, u] = m.at(c.x, c.u); return { x, u, v: m.flip ? -c.v : c.v }; });
  if (isTubeForm(p)) return tubeForm(p, tol).maps;
  const had = PART_SIG.get(p), kept = had && had.tol === tol && had.best === own ? had : null, ways = kept?.ways || variantsFor(p.profile, p.joist).filter((v) => partSig(p, v, tol) === own), L = straight(p).length;   // only turns that give the part's own canonical form
  if (kept) kept.ways = ways;
  return ways.map((v) => (c) => turnPoint(c, v, L));
}
/**
 * Pieces that are alike but for holes no more than `near` mm from each other's places (mark-rules.js holes): Map(part → itself with the holes of the first of them),
 * only those that differ. A rolled part and a tube cut to sit on another are taken as they are.
 */
export function settleHoles(parts, near, tol = 1) {
  const firsts = new Map(), out = new Map(), n4 = (v) => Number(v.toFixed(4)), rest = (h) => JSON.stringify([h.face, r(h.d, 0.1), ...slotForm(h, (v) => r(v, tol)), ...coneForm(h)]);
  for (const p of parts) {
    if (!p.holes.length || p.curve || isTubeForm(p)) continue;
    const body = { ...p, holes: [] }, ways = [];   // each way: a hole as it is on the piece as it lies, and back
    let key;
    if (p.outline) {
      key = partSig(body, variantsFor(p.profile)[0], tol);
      for (const m of shapeOf(body, tol).maps) {
        const o = m.at(0, 0), a = m.at(1, 0).map((v, i) => v - o[i]), b = m.at(0, 1).map((v, i) => v - o[i]);
        ways.push({ to: (h) => { const [x, y] = m.at(h.x, h.y); return { x, y, rest: JSON.stringify([rest({ ...h, slot: undefined, cone: undefined }), slotEnds(h).map((e) => m.at(e[0], e[1]).map((v, i) => r(v - [x, y][i], tol))).sort(cmpArr), h.cone ? [r(h.cone.D, 0.1), r(h.cone.angle, 0.1), (h.cone.side === 'far') !== m.flip] : 0]) }; }, back: (q) => { const x = q.x - o[0], y = q.y - o[1]; return { x: n4(a[0] * x + a[1] * y), y: n4(b[0] * x + b[1] * y) }; } });
      }
    } else {
      const L = p.length, all = variantsFor(p.profile, p.joist).map((v) => [v, partSig(body, v, tol)]); key = all.map((q) => q[1]).sort()[0];
      for (const [v, s] of all) if (s === key) ways.push({ to: (h) => { const q = turnHole(h, v, L); return { x: q.x, y: q.y, face: q.face, rest: rest(q) }; }, back: (q) => { const h = turnHole({ face: q.face, x: q.x, y: q.y, d: 1 }, v, L); return { x: n4(h.x), y: n4(h.y) }; } });
    }
    key += '#' + p.holes.length;
    const list = firsts.get(key) || firsts.set(key, []).get(key); let got = null;
    for (const f of list) {
      for (const w of ways) {
        const left = [...f], holes = [];
        for (const h of p.holes) {
          const q = w.to(h); let best = -1, d = near + 1e-6;
          left.forEach((g, i) => { const e = Math.hypot(g.x - q.x, g.y - q.y); if (g.rest === q.rest && e <= d) { best = i; d = e; } });
          if (best < 0) break;
          holes.push({ ...h, ...w.back(left.splice(best, 1)[0]) });
        }
        if (holes.length === p.holes.length) { got = holes; break; }
      }
      if (got) break;
    }
    if (got) { if (got.some((h, i) => h.x !== p.holes[i].x || h.y !== p.holes[i].y)) out.set(p, { ...p, holes: got }); } else list.push(p.holes.map(ways[0].to));
  }
  return out;
}
/**
 * The turns (named as turnHole, turnCut and turnPoint take them) that lay part p on part q, a piece with the same mark. Both go by way of the
 * form they share: seen as they lie, two such pieces can round to different numbers.
 */
export function turnsOnto(p, q, tol = 1) {
  const all = VARIANTS.all, onto = (s) => { const sigs = variantsFor(s.profile, s.joist).map((v) => [partSig(s, v, tol), v]), best = sigs.map((a) => a[0]).sort()[0]; return sigs.filter((a) => a[0] === best).map((a) => all.indexOf(a[1])); };
  const back = onto(q);
  return [...new Set(onto(p).flatMap((a) => back.map((b) => all[a ^ b])))];   // two turns one after the other: the numbers in VARIANTS.all, exclusive or
}
/**
 * How a welded-on part lies, as text: which way the piece its mark names runs and faces, in the main part's coordinates. `dir` turns a direction
 * of the part's own (x, u, v) into them. A piece that looks the same turned some way is the same lying either way.
 */
function poseOf(p, tol, own, dir) {
  const k = p.profile, bare = !p.holes.length && !p.cuts.length && !p.endCuts && !p.endBevels && !p.curve && !p.bends && !p.preps?.length && !p.outline;
  const text = (a) => a.map((n) => r(n, 0.01)).join();
  if (bare && k.kind === 'CHS') return [text(dir([1, 0, 0])), text(dir([-1, 0, 0]))].sort()[0];   // a plain tube: only the line it runs along
  let best = null;
  const take = (x, face) => { const s = text(dir(x)) + '/' + text(dir(face)); if (best === null || s < best) best = s; };
  for (const way of waysToLie(p, tol, own)) {
    const o = way({ x: 0, u: 0, v: 0 }), col = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, u, v]) => { const q = way({ x, u, v }); return [q.x - o.x, q.u - o.u, q.v - o.v]; });
    const axis = (i) => col.map((c) => c[i]);   // the piece's own x, u or v, in the part's coordinates
    take(axis(0), axis(2));
    if (!bare) continue;
    if (k.kind === 'PL' && Math.abs(p.length - k.b) < tol) take(axis(1), axis(2));            // a square plate, a quarter turn
    if (k.kind === 'RHS' && Math.abs(k.h - k.b) < tol) take(axis(0), axis(1));                // a square tube, a quarter turn about itself
    if (k.kind === 'L' && Math.abs((k.h ?? k.b) - k.b) < tol) take(axis(0).map((n) => -n), axis(1));   // an equal angle, end for end about its diagonal
  }
  return best;
}

/** The same in the main repository's words: the piece's own x and u, seen from the main part (formsThere). */
function lieThere(p, tol, own, dir) {
  const k = p.profile, plain = !p.holes.length && !p.cuts.length && !p.endCuts && !p.curve && !p.bends && !p.preps?.length && !p.outline, text = (a) => a.map((n) => r(n, 0.01)).join();
  if (plain && k.kind === 'CHS') return [text(dir([1, 0, 0])), text(dir([-1, 0, 0]))].sort()[0];
  let best = null;
  const take = (x, u) => { const s = text(dir(x)) + '/' + text(dir(u)); if (best === null || s < best) best = s; };
  for (const way of waysToLie(p, tol, own)) {
    const o = way({ x: 0, u: 0, v: 0 }), col = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, u, v]) => { const q = way({ x, u, v }); return [q.x - o.x, q.u - o.u, q.v - o.v]; }), axis = (i) => col.map((c) => c[i]);
    take(axis(0), axis(1));
    if (plain && (k.kind === 'RHS' || k.kind === 'PL') && Math.abs(k.width - k.depth) < 0.1) take(axis(0), axis(2));
    if (plain && k.kind === 'L' && Math.abs(k.width - k.depth) < 0.1) take(axis(0).map((n) => -n), axis(2));
    if (plain && k.kind === 'PL' && Math.abs(k.width - p.length) <= tol) take(axis(1), axis(0).map((n) => -n));
  }
  return best;
}

/** What a sheet says of a weld: kind, size, both sides, all round, its groove and a tube's slot. Not its length or class, which no sheet shows. */
export function weldForm(w) {
  const g = w.groove;
  return [w.kind, r(w.size || 0, 0.01), w.both ? 1 : 0, w.allRound ? 1 : 0, g ? [r(g.angle || 0, 1), r(g.root || 0, 1), r(g.depth || 0, 0.1), r(g.throat || 0, 0.1), g.double ? 2 : g.bar ? 1 : 0] : 0, ...(w.slot ? [[r(w.slot.t, 0.1), r(w.slot.lap, 1)]] : []), ...(w.dc ? ['dc'] : []),
    ...(w.hand ? [{ hand: [w.sides === 'far' ? 'near' : w.sides, r(w.sizeFar || 0, 0.01), r(w.len || 0, 0.1), r(w.pitch || 0, 0.1), w.field ? 1 : 0, g?.bar ? 1 : 0, w.tail || '', ...(g?.vee ? ['v'] : g?.square ? ['s'] : [])] }] : [])];   // put in by hand: what its symbol says besides
}

/**
 * What a mark is kept and a piece is sent to production by. The treads of a generator stair (gen: 1) were said to be welded on one side until their symbol was set right, though their length
 * counted two: the piece is the same steel, so its form says what it said, and a stair sent before does not read as another one. Those of the later stairs carry `oneSide` (stair.js).
 */
const keptForm = (w) => weldForm(w.both && w.stair && !w.oneSide && w.where === 'treads to stringers' ? { ...w, both: false } : w);   // i18n-ignore

/** What the main repository says of a weld in the marks and prints it keeps: kind, size, groove and whether nobody has sized it, which a groove joint's or a moment connection's weld says itself there; `sides`: both sides and all round too. */
export const weldThere = (w, sides = true) => JSON.stringify([w.kind, w.size, w.groove || 0, w.pending || (w.kind === 'fillet' ? !w.size && (w.moment || w.zone === 0) : w.kind === 'pjp' && !(w.groove?.angle && w.groove.depth && w.groove.throat)) ? 1 : 0, ...(sides ? [w.both ? 1 : 0, w.allRound ? 1 : 0] : [])]);

/** Where a weld put in by hand lies in its assembly: the ends and the middle of its line on each side that has one, whichever end it was drawn from. */
function linesOfHand(w, at) {
  const line = (pts) => { const q = [pts[0], pts[Math.floor((pts.length - 1) / 2)], pts[Math.ceil((pts.length - 1) / 2)], pts[pts.length - 1]].map(at).map((a) => [r(a.x, 1), r(a.u, 1), r(a.v, 1)].join()), back = [...q].reverse(); return [q.join(' '), back.join(' ')].sort()[0]; };
  return [w.sides !== 'far' ? line(w.path) : '', w.sides !== 'near' ? line(w.pathFar || w.path) : ''].sort();
}

const PART_SIG = new WeakMap();   // a part object kept by build()'s cache keeps its form
const ASM_FORMS = new WeakMap();  // a main part → the last two forms worked out for its assembly, each with all it was made from (formOfAsm)
const allSame = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const SIG_CACHE = new Map(), SIG_CACHE_MAX = 200000;   // part fingerprint -> its own canonical form
/**
 * Marks for a built model. Returns {
 *   partMark: Map(part id → mark), asmMark: Map(main part id → mark), asmOf: Map(part id → main part id),
 *   parts: [{ mark, type, profile, material, length, count, unitWeight, ids }],
 *   assemblies: [{ mark, main, count, weight, ids, members: [part marks], studs? (shear studs welded on in the shop) }]
 *   forms: Map('part:<mark>' | 'asm:<mark>' → what the pieces with that mark have in common)
 *   byRule: only with mark rules, what else is known then (marks-by-rule.js)
 *   unlike: [{ mark, classes: [{ ids }] }] marks kept as issued although the bolts put in at the shop differ (bolt-alike.js); only when there are any
 *   piece(id), print(kind, id), markOf(kind, print, mark): what tells a piece on a drawing from another one that has its mark later (sheet-anchor.js)
 * }
 */
export { cleanScheme };
/** Which assembly each part is in: Map(part id → its main part's id). */
export function asmOfBuilt(built) {
  const mainOf = (p) => {
    const seen = new Set();
    let q = p;
    while (q.attachTo && built.byId.has(q.attachTo) && !seen.has(q.id)) { seen.add(q.id); q = built.byId.get(q.attachTo); }
    if (!seen.has(q.id)) return q.id;
    const ring = [q.id];   // parts attached in a ring: one of them, the same from wherever it is entered
    for (let o = built.byId.get(q.attachTo); o.id !== q.id; o = built.byId.get(o.attachTo)) ring.push(o.id);
    return ring.sort()[0];
  };
  return new Map(built.parts.map((p) => [p.id, mainOf(p)]));
}
export function markParts(built, { tol = 1, perPhase = false, kept = [], scheme = null, rules = null, where = null, shopBolts = null, sent = null } = {}) {
  const R = ruleSet(rules, where), SCH = R ? null : cleanScheme(scheme), PP = { ...PART_PREFIX, ...SCH?.part }, AP = { ...ASM_PREFIX, ...SCH?.asm }, pad = SCH?.pad || 0, num = R ? R.num : (n) => String(n).padStart(pad, '0');
  const parts = built.parts.some((p) => p.within) ? built.parts.filter((p) => !p.within) : built.parts, alike = R ? R.alike(R.rules.holes ? settleHoles(parts, R.rules.holes, tol) : new Map()) : (p) => p;
  kept = kept || []; const allKept = kept; if (sent) kept = freeOf(sent, kept);
  const phased = perPhase && new Set(parts.map((p) => p.phase || 1)).size > 1;
  const ph = (p) => (phased ? p.phase || 1 : 0);
  const pre0 = (p) => (phased ? (p.phase || 1) + '-' : '');
  /** The part's own canonical form, without the phase. */
  const formOfPart = (p) => {
    // 0.11 PERF.36: a part's own form depends on these fields only; found again by their text after an edit elsewhere
    const had = PART_SIG.get(p);
    if (had && had.tol === tol) return had.best;
    const fp = JSON.stringify([p.type, p.profileName, p.profile.kind, p.profile.width, p.profile.depth, p.material, p.length, p.holes.map((h) => [h.face, h.x, h.y, h.d, ...slotForm(h), ...(h.cone ? [h.cone] : [])]), p.cuts, p.endCuts || 0, p.endBevels || 0, tol, mt(p), ...(p.joist ? [p.joist] : []), ...(p.protect ? [{ pz: p.protect }] : []), ...(p.threads ? [{ th: p.threads }] : []), ...(p.outline ? [p.outline] : []), ...(p.shell ? [{ shell: p.shell.rec, h: p.shell.H }] : []), ...(p.preps?.length ? [{ preps: p.preps }] : []), ...(p.curve?.kind ? [{ roll: p.curve }] : p.curve ? [{ roll: [p.curve.axis, p.curve.R, p.curve.dev, p.curve.x0, Math.sign(p.curve.rise)] }] : []), ...(p.bends ? [{ bends: p.bends.list }] : []), ...(p.camber ? [{ camber: p.camber }] : []), ...(p.finish ? [{ finish: p.finish }] : []), ...sizesSaid(p.profile)]);
    let best = SIG_CACHE.get(fp);
    if (best === undefined) {
      best = null;
      for (const v of variantsFor(p.profile, p.joist)) { const s = partSig(p, v, tol); if (best === null || s < best) best = s; }
      if (SIG_CACHE.size > SIG_CACHE_MAX) SIG_CACHE.clear();
      SIG_CACHE.set(fp, best);
    }
    PART_SIG.set(p, { tol, best });
    return best;
  };
  const sigOf = new Map(), ownSig = new Map();          // ownSig: the part's own canonical form, without the phase
  for (const p of parts) { const best = formOfPart(p); ownSig.set(p.id, best); sigOf.set(p.id, phased ? (p.phase || 1) + '|' + best : best); }

  // assemblies: every part that is not attached to another is a main part; what is welded to a welded-on part goes with it, down to the main part
  const asmOf = asmOfBuilt(built);
  const attached = new Map();
  for (const p of parts) {
    const main = asmOf.get(p.id);
    if (main !== p.id) { if (!attached.has(main)) attached.set(main, []); attached.get(main).push(p); }
  }
  const weldsOf = new Map();   // main part → the welds within its assembly
  for (const w of built.welds || []) {
    const on = asmOf.get(w.between[0]);
    if (on && w.between.every((id) => asmOf.get(id) === on)) (weldsOf.get(on) || weldsOf.set(on, []).get(on)).push(w);
  }
  /** An assembly's form: { best, plain (without its welds, which marks were kept by before they counted) }, its parts called by `name`: their marks, or what they are. `as`: how its parts are looked at (mark-rules.js alike). */
  const formOfAsm = (p0, name, as = (q) => q) => {
    const p = as(p0), subs = (attached.get(p.id) || []).map(as);
    const own = weldsOf.get(p.id) || [], st = shopStuds(built, p.id);
    // build() makes a part or a weld anew when anything of it changes: the same pieces and welds, called the same, are the same assembly. Shop studs are made at every build, so a beam with them is looked at every time
    const names = st ? null : [name(p.id), ...subs.map((s) => name(s.id))], had = st ? null : ASM_FORMS.get(p) || [], same = had?.find((q) => q.tol === tol && allSame(q.subs, subs) && allSame(q.own, own) && allSame(q.names, names));
    if (same) return same.form;
    let best = null, plain = null, ways = [];
    const turns = waysToLie(p, tol, formOfPart(p)), M = lieFrame(p), lies = subs.map(lieFrame);
    for (const turn of turns) {
      const o = turn({ x: 0, u: 0, v: 0 }), spots = new Map([[p.id, 'main']]);
      const at = subs.map((s, i) => {
        const F = lies[i], c = toLocal(M, centerOf(s), p.voff), W = p.curve?.kind ? dirAt(p, c.x) : M, tp = turn(p.curve ? { ...c, x: alongRolled(p, c.x) } : c);
        const dir = (d) => { const w = [0, 1, 2].map((k) => F.x[k] * d[0] + F.u[k] * d[1] + F.v[k] * d[2]), q = turn({ x: dot(w, W.x), u: dot(w, W.u), v: dot(w, W.v) }); return [q.x - o.x, q.u - o.u, q.v - o.v]; };
        const spot = [name(s.id), r(tp.x, tol), r(tp.u, tol), r(tp.v, tol), poseOf(s, tol, formOfPart(s), dir)];
        const up = upOfTube(s);
        if (up) spot.push(dir(up).map((n) => r(n, 0.01)).join());
        spots.set(s.id, spot.join());
        return spot;
      }).sort(cmpArr);
      // each weld by the two parts it joins, the flange it is on and the side its groove opens to, turned over with the assembly
      const welds = own.map((w) => {
        const up = w.zone ? w.zone * Math.sign(turn({ x: 0, u: 0, v: 1 }).v - o.v) : 0, c = w.groove && !w.groove.double && w.open ? turn({ x: dot(w.open, M.x), u: dot(w.open, M.u), v: dot(w.open, M.v) }).x - o.x : 0;
        return JSON.stringify([w.between.map((id) => spots.get(id)).sort(), keptForm(w), up, Math.abs(c) > 0.7 ? Math.sign(c) : 0, ...(w.hand ? [linesOfHand(w, (q) => turn(toLocal(M, q, p.voff)))] : [])]);
      }).sort();
      // shop studs: their size and every place, turned over with the beam; those welded on site are not on the piece
      const studs = st ? [{ studs: [st.spec.d, r(st.spec.length, tol), st.at.map((a) => { const q = turn({ x: a.x, u: a.u, v: st.side }); return [r(q.x, tol), r(q.u, tol), Math.sign(q.v - o.v)]; }).sort(cmpArr)] }] : [];
      const mainUp = subs.length || st ? upOfTube(p) : null, q = mainUp && turn({ x: mainUp[0], u: mainUp[1], v: mainUp[2] });   // the side bent up, against what is on the tube
      if (q) studs.push({ up: [r(q.u - o.u, 0.01), r(q.v - o.v, 0.01)] });
      const bare = JSON.stringify([name(p.id), at, ...studs]), s = welds.length ? JSON.stringify([name(p.id), at, welds, ...studs]) : bare;
      if (best === null || s < best) { best = s; ways = []; }
      if (s === best) ways.push(turn);
      if (plain === null || bare < plain) plain = bare;
    }
    const form = { best, plain, ways };
    if (!st) ASM_FORMS.set(p, [{ tol, subs, own, names, form }, ...had.slice(0, 1)]);
    return form;
  };
  /** An assembly's forms as the main repository words them (its marks.js): with every weld, and with those that counted before (countedBefore). A mark kept there is found by them. */
  const formsThere = (p) => {
    const subs = attached.get(p.id) || [], M = lieFrame(p), said = [new Map(), new Map()], say = (m, id, f) => m.set(id, [...(m.get(id) || []), f].sort());
    for (const w of weldsThere().get(p.id) || []) {
      const on = w.between.filter((id) => asmOf.get(id) !== id);
      if (w.between.every((id) => asmOf.get(id) === p.id)) for (const id of on) say(said[0], id, weldThere(w));
      if (countedBefore(w) && on.length && asmOf.get(on[0]) === p.id) say(said[1], on[0], weldThere(w, false));
    }
    const ways = waysToLie(p, tol, formOfPart(p)), lies = subs.map(lieFrame);
    return said.map((m) => {
      let best = null;
      for (const turn of ways) {
        const o = turn({ x: 0, u: 0, v: 0 }), at = subs.map((s, i) => {
          const F = lies[i], c = toLocal(M, centerOf(s), p.voff), tp = turn(p.curve ? { ...c, x: alongRolled(p, c.x) } : c);
          const dir = (d) => { const w = [0, 1, 2].map((k) => F.x[k] * d[0] + F.u[k] * d[1] + F.v[k] * d[2]), q = turn({ x: dot(w, M.x), u: dot(w, M.u), v: dot(w, M.v) }); return [q.x - o.x, q.u - o.u, q.v - o.v]; };
          return [partMark.get(s.id), r(tp.x, tol), r(tp.u, tol), r(tp.v, tol), lieThere(s, tol, formOfPart(s), dir), (m.get(s.id) || []).join()];
        }).sort(cmpArr), text = JSON.stringify([partMark.get(p.id), at.map((a) => a.slice(0, 4)), at.map((a) => a[4]), ...(at.some((a) => a[5]) ? [at.map((a) => a[5])] : [])]);
        if (best === null || text < best) best = text;
      }
      return best;
    });
  };
  let byMain = null;   // main part → the welds that touch its assembly, site welds too
  const weldsThere = () => { if (!byMain) { byMain = new Map(); for (const w of built.welds || []) for (const id of new Set(w.between.map((q) => asmOf.get(q)))) (byMain.get(id) || byMain.set(id, []).get(id)).push(w); } return byMain; };
  /** Equal assemblies by the bolts put in at the shop: bolt-alike.js settle, or null when the model cannot have such a case. */
  const shopB = shopBoltsOf(built, asmOf), unlike = [];
  /** The shop bolts an assembly holds, in its main part's own coordinates. */
  const boltsIn = (p, of) => { const M = lieFrame(p); return (of?.get(p.id) || []).map((b) => { const c = toLocal(M, b.at, p.voff); return { k: b.k, c: p.curve ? { ...c, x: alongRolled(p, c.x) } : c }; }); };
  const byBolts = !shopB ? null : (ids, name, as) => (ids.length < 2 || !ids.some((id) => shopB.has(id)) ? null : settle({ ids, kept, how: shopBolts, placed: (id) => {
    const p = built.byId.get(id), l = boltsIn(p, shopB);
    return formOfAsm(p, name, as).ways.map((turn) => l.map((b) => { const q = turn(b.c); return { k: b.k, at: [q.x, q.u, q.v] }; }));
  } }));
  const isMain = (p) => asmOf.get(p.id) === p.id, fam = (p) => (p.asmAs && attached.has(p.id) && Object.hasOwn(ASM_PREFIX, p.asmAs) ? p.asmAs : mt(p));
  /** What an assembly is, its parts named by what they are and not by their marks. */
  const formByParts = (p) => formOfAsm(p, (q) => printOf(ownSig.get(q))).best;

  // number groups in a stable, readable order
  const newRow = (p, sig) => ({ sig, type: p.type, mtype: mt(p), profile: p.profileName, material: p.material, length: p.curve ? p.curve.dev : p.length, ids: [], weight: p.weight, first: p, camber: p.camber?.c || 0, phase: p.phase || 1 });
  const bySize = (a, b) => TYPE_ORDER[a.mtype] - TYPE_ORDER[b.mtype] || natural(a.profile, b.profile) || b.length - a.length || (a.sig < b.sig ? -1 : 1);
  const partRow = (g) => ({ mark: g.mark, type: g.type, profile: g.profile, material: g.material, length: g.length, count: g.ids.length, unitWeight: g.weight, ids: g.ids, phase: g.phase, ...(g.camber ? { camber: g.camber } : {}), ...(built.byId.get(g.ids[0])?.bought && g.type !== 'plate' ? { bought: true } : {}) });
  const asmRow = (g, main) => {
    const subs = attached.get(g.main.id) || [], st = shopStuds(built, g.main.id), n = st ? st.at.length : 0;
    return { mark: g.mark, main, count: g.ids.length, weight: g.main.weight + subs.reduce((s, x) => s + x.weight, 0) + (n && n * st.weight), ...(n ? { studs: n } : {}), ids: g.ids, members: [main, ...subs.filter((s) => !s.within).map((s) => partMark.get(s.id))], phase: g.main.phase || 1 };
  };
  const forms = new Map(), partMark = new Map(), asmMark = new Map(), partRows = [], asmRows = [];
  let byRule = null;
  const pins = sent ? { part: pinned(sent, 'part', { ids: ownSig.keys(), print: (id) => printOf(ownSig.get(id)), mainOf: (id) => asmOf.get(id) }), asm: pinned(sent, 'asm', { ids: parts.filter(isMain).map((p) => p.id), print: (id) => printOf(formByParts(built.byId.get(id))) }) } : null;
  /** Rows in the order they get their numbers: what is equal to a sent piece and was not sent, and what was sent and is another thing now, last of all, so that no other mark moves. */
  const lateLast = (of, rows) => {
    if (!pins) return rows;
    const is = (id) => { const p = built.byId.get(id); return ph(p) + '|' + (of === 'part' ? ownSig.get(id) : formByParts(p)); }, sentForms = new Set([...pins[of].at.keys()].map(is));
    return rows.map((g) => [g, sentForms.has(is(g.ids[0])) || g.ids.some((id) => sent.ids[of].has(id)) ? 1 : 0]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
  };
  if (R) byRule = markByRules({ R, sent, pins, lateLast, allKept, built, kept, phased, ph, pre0, isMain, mt, fam, alike, ownSig, formOfPart, formOfAsm, formByParts, newRow, bySize, partRow, asmRow, forms, partMark, asmMark, partRows, asmRows, byBolts, unlike });
  else {
    const groups = new Map(), sentSig = { part: new Map(), asm: new Map() };   // the form of a sent piece → its mark, or null where its equals get another one
    if (pins) for (const p of parts) { const m = pins.part.at.get(p.id), s = sigOf.get(p.id); if (m) sentSig.part.set(s, pins.part.closed(m) ? sentSig.part.get(s) || null : m); }
    for (const p of parts) {
      const m = pins && (pins.part.at.get(p.id) || sentSig.part.get(sigOf.get(p.id))), s = m ? 'sent|' + m : sigOf.get(p.id);
      if (!groups.has(s)) groups.set(s, newRow(p, s));
      const g = groups.get(s); g.ids.push(p.id); if (m) g.mark = m;
    }
    const ordered = [...groups.values()].sort((a, b) => ph(a.first) - ph(b.first) || bySize(a, b));
    const counters = {};
    const next = (count, pre, taken) => { do count[pre] = (count[pre] || 0) + 1; while (taken.has(pre + num(count[pre])) || sent?.taken[count === counters ? 'part' : 'asm'].has((pre + num(count[pre])).toLowerCase())); const m = pre + num(count[pre]); taken.add(m); return m; };   // B and 11, B1 and 1: a mark is given once
    const claim = (list, kind, form, letters, kindOf) => {
      if (!kept.length) return { marks: new Map(), taken: new Set() };
      const as = new Map(list.filter((g) => !g.mark).map((g) => [{ print: printOf(form(g)), ...(g.prints ? { prints: g.prints } : {}), old: g.there ? [...new Set([...(g.old && g.old !== g.sig ? [g.old] : []), ...g.there])].map(printOf) : null, ids: g.ids, phase: (g.first || g.main).phase || 1, letters: letters(g), kind: kindOf(g) }, g])), c = claimKept([...as.keys()], kept, kind, { phased });
      return { marks: new Map([...c.marks].map(([q, m]) => [as.get(q), m])), taken: c.taken };
    };
    const partKept = claim(ordered, 'part', (g) => ownSig.get(g.ids[0]), (g) => PP[g.mtype], (g) => g.mtype);
    for (const g of lateLast('part', ordered)) {
      const pre = pre0(g.first) + PP[g.mtype];
      g.mark ||= partKept.marks.get(g) || next(counters, pre, partKept.taken);
      forms.set('part:' + g.mark, ownSig.get(g.ids[0]));
      for (const id of g.ids) partMark.set(id, g.mark);
      partRows.push(partRow(g));
    }
    const asmSig = new Map(), oldSig = new Map();
    for (const p of parts) if (isMain(p)) { const { best, plain } = formOfAsm(p, (id) => partMark.get(id)); asmSig.set(p.id, best); oldSig.set(p.id, plain); }
    const agroups = new Map();
    if (pins) for (const [id, s] of asmSig) { const m = pins.asm.at.get(id); if (m) sentSig.asm.set(s, pins.asm.closed(m) ? sentSig.asm.get(s) || null : m); }
    for (const [id, s0] of asmSig) {
      const m = pins && (pins.asm.at.get(id) || (byBolts ? null : sentSig.asm.get(s0))), s = m ? 'sent|' + m : s0;
      if (m) { const g = agroups.get(s) || agroups.set(s, { sig: s0, ids: [], main: built.byId.get(id), mark: m }).get(s); g.ids.push(id); continue; }
      if (!agroups.has(s)) agroups.set(s, { sig: s, old: oldSig.get(id), ids: [], main: built.byId.get(id) });
      agroups.get(s).ids.push(id);
    }
    if (byBolts && pins) for (const g of [...agroups.values()]) {   // of equal steel: those with the same shop bolts too are the sent mark's
      const m = !g.mark && sentSig.asm.get(g.sig), to = m && agroups.get('sent|' + m); if (!to) continue;
      const one = to.ids.find((id) => pins.asm.at.has(id) && asmSig.get(id) === g.sig), q = byBolts([one, ...g.ids], (id) => partMark.get(id)), go = !q || q.classes.length < 2 ? g.ids : q.classes.find((c) => c.ids.includes(one)).ids.filter((id) => id !== one);
      to.ids.push(...go); g.ids = g.ids.filter((id) => !go.includes(id)); if (g.ids.length) g.main = built.byId.get(g.ids[0]); else agroups.delete(g.sig);
    }
    if (byBolts) for (const g of [...agroups.values()]) {
      if (g.mark) continue;
      const q = byBolts(g.ids, (id) => partMark.get(id)); if (!q || (q.classes.length < 2 && !kept.length)) continue;
      const say = (c) => g.sig + '|bolts ' + c.text;
      if (q.classes.length < 2) { g.prints = [printOf(g.sig), printOf(say(q.classes[0]))]; continue; }
      if (q.hold) { g.unlike = q.classes; continue; }
      agroups.delete(g.sig);   // the mark they had together stays with the pieces its sheet was drawn from
      const had = kept.filter((k) => k.id === 'asm:' + k.m).map((k) => drawnClass(k, q.classes)).find(Boolean) || q.classes[0];
      for (const c of q.classes) agroups.set(say(c), { sig: say(c), old: c === had ? g.old : null, prints: [printOf(say(c)), ...(c === had ? [printOf(g.sig)] : [])], ids: c.ids, main: built.byId.get(c.ids[0]) });
    }
    const aordered = [...agroups.values()].sort((a, b) => ph(a.main) - ph(b.main) || TYPE_ORDER[fam(a.main)] - TYPE_ORDER[fam(b.main)] || natural(partMark.get(a.main.id), partMark.get(b.main.id)) || (a.sig < b.sig ? -1 : 1));
    if (kept.some((k) => k.id === 'asm:' + k.m)) for (const g of aordered) g.there = g.mark ? null : formsThere(g.main);
    const acount = {}, asmKept = claim(aordered, 'asm', (g) => g.sig, (g) => AP[fam(g.main)], (g) => fam(g.main));
    for (const g of lateLast('asm', aordered)) {
      const pre = pre0(g.main) + AP[fam(g.main)];
      g.mark ||= asmKept.marks.get(g) || next(acount, pre, asmKept.taken);
      forms.set('asm:' + g.mark, g.sig);
      for (const id of g.ids) asmMark.set(id, g.mark);
      if (g.unlike) unlike.push({ mark: g.mark, classes: g.unlike });
      asmRows.push(asmRow(g, partMark.get(g.main.id)));
    }
    if (kept.length || pins) {   // kept marks break the order of the numbers: list by mark within each phase and family
      const byMark = (kind) => (a, b) => (phased ? a.phase - b.phase : 0) || kind(a) - kind(b) || natural(a.mark, b.mark);
      partRows.sort(byMark((q) => TYPE_ORDER[mt(built.byId.get(q.ids[0]))])); asmRows.sort(byMark((q) => TYPE_ORDER[fam(built.byId.get(q.ids[0]))]));
    }
  }
  for (const p of built.parts) if (p.within) partMark.set(p.id, partMark.get(p.within));   // the jaws of a clevis are the clevis (conn-tierod.js)
  /** What a piece is, for a note on it to be put on the one that stands in its place: profile and length. */
  const piece = (id) => { const p = built.byId.get(id); return p ? p.profileName + ' x ' + Math.round(p.length) : ''; };
  const prints = new Map(), homes = {};
  /** What the piece of a drawing is ('shop': the part, 'assembly': the main part with all that is welded to it), whatever its marks are now; '' when it is not such a piece. */
  const like = new Map(); if (!R) for (const a of asmRows) { const l = pins ? a.ids.filter((id) => !pins.asm.at.has(id)) : a.ids; for (const q of l) like.set(q, l[0]); }   // equal ones are worked out once; what was sent has its mark whatever it is
  const print = (kind, id) => {
    if (kind === 'assembly' && like.has(id)) id = like.get(id);
    const key = kind + '|' + id;
    if (!prints.has(key)) prints.set(key, kind === 'shop' ? (ownSig.has(id) ? printOf(ownSig.get(id)) : '') : asmOf.get(id) === id ? printOf(formByParts(built.byId.get(id))) : '');
    return prints.get(key);
  };
  /** The mark of the pieces that are what `is` says: `name` when it is one of them, else the only one; null when there is none, or several (a phase each). */
  const markOf = (kind, is, name) => {
    const by = homes[kind] ||= (kind === 'shop' ? partRows : asmRows).reduce((m, q) => { for (const id of R ? q.ids : [q.ids[0]]) { const k = print(kind, id), l = m.get(k) || m.set(k, []).get(k); if (!l.includes(q.mark)) l.push(q.mark); } return m; }, new Map()), l = by.get(is) || [];
    return l.includes(name) ? name : l.length === 1 ? l[0] : null;
  };
  let anyBolts;   // also where all the shop bolts are of one kind: they still tell one end from the other
  /**
   * How the assembly of a main part can be laid as the one form of all that have its mark: { form: equal for two that are the same piece, ways: [turn, a map of its own coordinates → that form's],
   * bolts: its shop bolts as [{ k, c }] in its own coordinates }; null for a part that is no main one. How one piece lies on another (lies-on.js). `alone`: any part by itself, without what is
   * welded to it.
   */
  const lies = (id, alone = false) => {
    const p = built.byId.get(id); if (!p || !(alone || isMain(p))) return null;
    const q = alike(p); if (alone) { const own = formOfPart(q); return { form: own, ways: waysToLie(q, tol, own), bolts: [] }; }
    const f = formOfAsm(p, (q) => partMark.get(q), alike); if (anyBolts === undefined) anyBolts = shopBoltsOf(built, asmOf, true);
    // the main part by itself too, but for what a rule may leave out and that has no end: marks kept from other rules can hold parts that differ
    return { form: f.best + '|' + formOfPart({ ...q, material: '-', finish: undefined, camber: undefined }), ways: f.ways, bolts: boltsIn(p, anyBolts) };
  };
  /** What kind of piece it is, 'part' or 'asm' by its main part: mark-rules.js KINDS. */
  const kindOf = (of, id) => (of === 'part' ? mt : fam)(built.byId.get(id));
  return { partMark, asmMark, asmOf, parts: partRows, assemblies: asmRows, phased, forms, piece, print, markOf, kindOf, lies, ...(byRule ? { byRule } : {}), ...(unlike.length ? { unlike } : {}) };
}

/** Bolts grouped by kind, diameter, length and grade. */
export function boltList(bolts) {
  const m = new Map();
  for (const b of bolts) {
    const k = [b.kind, b.d, b.length, b.grade].join('|');
    if (!m.has(k)) m.set(k, { kind: b.kind, d: b.d, length: b.length, grade: b.grade, ...(b.std ? { std: 1 } : {}), count: 0 });
    m.get(k).count++;
  }
  return [...m.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.d - b.d || a.length - b.length);
}

/** A list's rows of shear studs (studs.js studList), as its rows of bolts are: which way they are welded on, no grade, and what they weigh. */
export const studRowsOf = (studs) => studs.map((s) => [t('studs.list.' + s.where), sizeText(s.d), sizeText(s.length), '', String(s.count), weightText(s.weight, 2)]);

/**
 * The bolt list of the bill and of the weight report: header, then bolts by length, their nuts and washers (fasteners.js), with an estimated
 * weight where there is a published one, those of the sag rods (gen-shop.js looseNuts), and last the shear studs (studs.js studList). `words`: the i18n keys of the column headings and of the items, each list's own.
 */
export function fastenerTable(bolts, words, studs = [], nuts = []) {
  const { cols, bolt, rod } = words;
  return [cols.map((k) => headText(t(k))),
    ...fastenerRows(bolts).map((b) => [t(b.item === 'rod' ? rod : b.item === 'bolt' ? bolt : 'fast.' + b.item), sizeText(b.d), b.length === null ? '' : boltLen(b), b.grade, String(b.count), b.kg === null ? '' : weightText(b.kg, 2)]), ...nuts.map((q) => [t('fast.' + (q.of || 'sag') + '.' + q.item), sizeText(q.d), '', '', String(q.count), '']), ...studRowsOf(studs)];
}
/** The sentences under a bolt list: where the weights come from, and what has none. */
export function fastenerNotes(bolts, studs = []) {
  const { unweighed, bare } = fastenerGaps(bolts), n = bolts.length;
  return [...(n ? [t('fast.note')] : []), ...(unweighed ? [t('fast.note.unweighed', { n: unweighed, all: n })] : []), ...(bare ? [t('fast.note.bare', { n: bare })] : []), ...(studs.length ? [t('fast.note.studs')] : [])];
}
/** A unit and a total weight as the columns a list shows (dim-style.js weightCols), gross first. */
export const weightCells = (gross, net, dec = 1) => { const w = weightCols(); return [...(w.gross ? gross.map((v) => (v === null ? '' : weightText(v, dec))) : []), ...(w.net ? net.map((v) => (v === null ? '' : weightText(v, dec))) : [])]; };

/**
 * The bill of materials as table rows (header first), parts then assemblies then bolts (and `built`'s shear studs); `numeric`: which columns of each hold numbers.
 * With `built` and a style that asks for them, the net weights (net-weight.js) beside the gross ones or instead of them. A column says the camber when any part has one.
 */
export function bomTables(marks, bolts, dims = null, built = null) {
  if (dims) return withUnits(dims, () => bomTables(marks, bolts, null, built));   // the lists in the drawings' units (dim-style.js)
  if (!built && weightCols().net) return withDims({ ...dimStyle(), weights: 'gross' }, () => bomTables(marks, bolts));   // no model to work the net weights out from
  const col = (k) => headText(t('marks.col.' + k)), w = weightCols(), weights = [...(w.gross ? ['unit-weight', 'total-weight'] : []), ...(w.net ? ['unit-net', 'total-net'] : [])];
  const net = (p) => (w.net ? netWeight(built.byId.get(p.ids[0])) : 0), nets = w.net ? netAssemblies(built, marks) : null;
  const cb = marks.parts.some((p) => p.camber) ? (v) => [v ? camberText(v) : ''] : () => [], studs = built ? studList(built) : [];
  const pieces = marks.parts.reduce((s, p) => s + p.count, 0), tw = marks.parts.reduce((s, p) => s + p.unitWeight * p.count, 0), tn = marks.parts.reduce((s, p) => s + net(p) * p.count, 0);
  const parts = [[...['part-mark', 'type', 'profile', 'material', 'length', 'count', ...weights].map(col), ...cb(0).map(() => headText(t('marks.col.camber')))],
    ...marks.parts.map((p) => [p.mark, t('rep.type.' + p.type), plateText(p.profile), p.material, lenText(p.length), String(p.count), ...weightCells([p.unitWeight, p.unitWeight * p.count], [net(p), net(p) * p.count]), ...cb(p.camber)])];
  parts.push([t('marks.total'), '', '', '', '', String(pieces), ...weightCells([null, tw], [null, tn]), ...cb(0)]);
  const asm = [['assembly-mark', 'main-part', 'parts', 'count', ...weights].map(col),
    ...marks.assemblies.map((a) => { const n = nets?.get(a.ids[0]) || 0; return [a.mark, a.main, a.members.join(' + ') + (a.studs ? ' + ' + t('studs.count', { n: a.studs }) : ''), String(a.count), ...weightCells([a.weight, a.weight * a.count], [n, n * a.count])]; })];
  const bl = fastenerTable(bolts, { cols: ['marks.col.fastener', 'marks.col.diameter', 'marks.col.length', 'marks.col.grade', 'marks.col.count', 'fast.col.kg'], bolt: 'marks.bolt', rod: 'marks.anchor-rod' }, studs, looseNuts(built));
  const from = (a, n) => Array.from({ length: n - a }, (_, i) => a + i);
  return { parts, assemblies: asm, bolts: bl, totalWeight: tw, totalNet: w.net ? tn : null, numeric: { parts: from(4, parts[0].length), assemblies: from(3, asm[0].length), bolts: [1, 2, 4, 5] } };
}

/** Footing marks: footings with the same size, concrete, mat, starters and pockets (pits: base-footing.js pocketForms) share "F<n>" ("2-F1" per phase). Map(id → mark). */
export function markFootings(footings, { perPhase = false, kept = [], pits = null, rules = null, where = null } = {}) {
  kept = kept || [];
  const R = ruleSet(rules, where), F = R?.foot.pre ?? 'F', from = (R?.foot.start || 1) - 1;
  const phased = perPhase && new Set(footings.map((f) => f.phase || 1)).size > 1;
  const out = new Map(), seen = new Map(), count = new Map();
  const list = phased ? [...footings].sort((a, b) => (a.phase || 1) - (b.phase || 1)) : footings;
  const asPart = (f) => ({ start: [f.x, f.y, f.top], end: [f.x, f.y, f.top] }), walk = R?.order ? [...list].sort((a, b) => (phased ? (a.phase || 1) - (b.phase || 1) : 0) || R.bySpot(asPart(a), asPart(b))) : list;
  for (const f of walk) {
    const pre = phased ? (f.phase || 1) + '-' : '', form = footingForm(f, pits?.get(f.id)), k = pre + form;
    if (!seen.has(k)) seen.set(k, { pre, print: kept.length ? printOf(form) : '', ids: [], phase: f.phase || 1, letters: R ? ['F', F] : 'F' });
    seen.get(k).ids.push(f.id);
  }
  const { marks, taken } = claimKept([...seen.values()], kept, 'foot', { phased });
  for (const g of seen.values()) {
    let m = marks.get(g);
    while (!m || (!marks.has(g) && taken.has(m))) { count.set(g.pre, (count.get(g.pre) || from) + 1); m = g.pre + F + count.get(g.pre); }
    for (const id of g.ids) out.set(id, m);
  }
  return new Map(list.map((f) => [f.id, out.get(f.id)]));
}
