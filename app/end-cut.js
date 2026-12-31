/* SPDX-License-Identifier: Apache-2.0 */
/** end-cut.js — an end that is not square, in words, for the part and the assembly drawings. No DOM. Millimeters. */
import { t } from './i18n.js';
import { endX } from './geom.js';
import { lenText as fmtLen, dimStyle } from './dim-style.js';
import { unroll } from './saddle.js';
import { copedOutline } from './cope.js';
import { slotsOf, shapeOfCut, cutNote, notched } from './part-cuts.js';   // slots in tubes
import { tessellate } from './plate.js';
import { trimsOf } from './roll-trim.js';

const num = (v) => String(Math.round(v * 10) / 10 + 0);   // an angle: never written as a length

/**
 * A member seen square to its web (from −u): { loop, x0(v), x1(v) }, the outline with its copes and end cuts, heights from the section's
 * middle, and where each end is at a height. flat: a plate seen on its face instead, its heights across its width (u); an end beveled through
 * the thickness shows the face that goes farther out. A round tube cut to sit on another (saddle.js) shows the farther out of its near and far walls.
 */
export function elevationOutline(part, depth = part.profile.depth, flat = false) {
  const h2 = depth / 2, L = part.length, ends = {}, between = {};
  for (const end of ['start', 'end']) {
    const saddled = part.profile.kind === 'CHS' && part.endCuts?.[end]?.saddle;
    const w = (part.profile.t || 0) / 2;
    ends[end] = flat ? (u) => (end === 'start' ? Math.min : Math.max)(endX(part, end, u, w), endX(part, end, u, -w)) : !saddled ? (v) => endX(part, end, 0, v) : (v) => { const u = Math.sqrt(Math.max(0, h2 * h2 - v * v)), a = endX(part, end, u, v), b = endX(part, end, -u, v); return end === 'start' ? Math.min(a, b) : Math.max(a, b); };
    if (['C', 'LC', 'L'].includes(part.profile.kind)) ends[end] = (v) => endX(part, end, -part.profile.width / 2, v);   // a channel's web, an angle's leg: at the near edge, not in the middle
    if (saddled) between[end] = Array.from({ length: 23 }, (_, i) => -h2 + (i + 1) * depth / 24).map((v) => [ends[end](v), v]);
  }
  const loop = copedOutline(L, -h2, h2, (part.cuts || []).filter((c) => c.kind === 'cope'), ends.start, ends.end, between);
  return { loop: !flat && slotsOf(part).length ? notched(part, 'front', tessellate(loop)) : loop, x0: ends.start, x1: ends.end };
}

/** The ends of a rolled part that are trimmed once it is rolled (roll-trim.js), as built or as cut: what to do, then for each end its angles off square and how far short of the bar's end each corner is. */
export function trimNotes(part) {
  const list = part.rolled ? part.rolled.trims || [] : part.curve ? trimsOf(part) : []; if (!list.length) return [];
  const deg = (k) => (Math.atan(Math.abs(k)) * 180 / Math.PI).toFixed(1);
  return [t('shopdwg.roll.trim'), ...list.map((q) => { const b = Object.fromEntries(Object.entries(q.back).map(([k, v]) => [k, fmtLen(v)])); const end = t('shopdwg.end.' + q.end);
    return (q.plate ? t('shopdwg.endcut.plate', { end, across: deg(q.flange), thick: deg(q.web) }) + ' ' + (Math.abs(q.web) > 1e-3 ? t('shopdwg.endcut.plate-four', { ft: b.tb, fb: b.tf, bt: b.bb, bb: b.bf }) : t('shopdwg.endcut.two', { t: b.k, b: b.f }))
      : t('shopdwg.endcut', { end, web: deg(q.web), flange: deg(q.flange) }) + ' ' + t(Math.abs(q.flange) > 1e-3 ? 'shopdwg.endcut.four' : 'shopdwg.endcut.two', b)) + (q.to ? ' ' + t('roll.trim.is.' + q.to) : ''); })];
}

/** The slots cut in a tube (part-cuts.js) in words, a line each: where, how large, in which walls, and how far off the middle. before: how far ahead of the part's start the drawing counts from. */
export function slotNotes(part, before = 0) {
  return slotsOf(part).map((c) => {
    const own = cutNote(c, part, before); if (own !== null) return own;
    const s = shapeOfCut(c, part), a = (Math.atan2(s.r[1], s.r[0]) * 180 / Math.PI + 360) % 180, one = s.sides.length === 1 ? s.sides[0] : 0, flat = a < 0.05 || a > 179.95 ? 0 : Math.abs(a - 90) < 0.05 ? 1 : 2;
    const sg = one * (flat === 0 ? Math.sign(s.r[0]) : Math.sign(s.r[1])), walls = t(flat === 2 ? (one ? 'slot.walls.turned-one' : 'slot.walls.turned') : 'slot.walls.' + (flat ? (one ? (sg > 0 ? 'top' : 'bottom') : 'top-bottom') : one ? (sg > 0 ? 'far' : 'near') : 'sides'), { a: num(one ? (Math.atan2(one * s.r[1], one * s.r[0]) * 180 / Math.PI + 360) % 360 : a) });
    const size = { width: num1(s.width), length: fmtLen(s.x1 - s.x0), walls }, off = Math.abs(s.y) >= 0.5 ? ' ' + t('slot.off', { off: fmtLen(Math.abs(s.y)) }) : '';
    return (s.open ? t(s.round ? 'slot.note.end-round' : 'slot.note.end', { ...size, end: t('shopdwg.end.' + s.open) }) : t('slot.note.wall', { ...size, x: fmtLen(before + (s.x0 + s.x1) / 2) })) + off;
  }).filter(Boolean);
}

/** A round tube's saddle cuts in words, one line for each end that has one; and the flat ones made to sit on a rectangular tube. */
export function saddleNotes(part) {
  return ['start', 'end'].filter((end) => part.profile.kind === 'CHS' && (part.endCuts?.[end]?.saddle?.cut || part.endCuts?.[end]?.wrap)).map((end) => {
    const c = part.endCuts[end].saddle?.cut, back = Math.max(...unroll(part, end, 72).map((r) => r.back)), at = t('shopdwg.end.' + end);
    return !c ? t('shopdwg.saddle.flat', { end: at, back: fmtLen(back) }) : t('shopdwg.saddle.note', { end: at, d: num1(c.d), angle: num(c.angle), offset: fmtLen(Math.abs(c.offset)), gap: fmtLen(c.gap), back: fmtLen(back) });
  });
}
/** What the cut is through the wall, every 45 degrees round the tube, for the ends that ask for it. */
export function bevelNotes(part) {
  return ['start', 'end'].filter((end) => part.profile.kind === 'CHS' && (part.endCuts?.[end]?.saddle?.cut?.bevel || part.endCuts?.[end]?.wrap)).map((end) => t('shopdwg.saddle.bevel', { end: t('shopdwg.end.' + end),
    list: unroll(part, end, 8).slice(0, 8).map((r) => r.deg + '°: ' + Math.round(r.walls) + '° / ' + (Math.abs(r.lean) < 0.5 ? '0' : (r.lean > 0 ? '+' : '−') + Math.round(Math.abs(r.lean))) + '°').join('; ') }));
}
const num1 = (v) => (dimStyle().units === 'ftin' ? fmtLen(v) : num(v));

/** An end in words, a bar's thread (conn-tierod.js), then a cut (mitres 0.7.1 71.20, plumb and angled ends): its angles from square, and how far each corner is from the part's end. */
export function endCutNotes(part) {
  const out = ['start', 'end'].filter((e) => part.threads?.[e]).map((e) => t(part.threads[e].left ? 'tierod.sheet.left' : 'tierod.sheet.right', { end: t('shopdwg.end.' + e), d: num1(part.profile.D), l: fmtLen(part.threads[e].l) })), deg = (k) => (Math.atan(Math.abs(k)) * 180 / Math.PI).toFixed(1), w = part.profile.width / 2, h = part.profile.depth / 2;
  for (const end of ['start', 'end']) {
    const c = part.endCuts && part.endCuts[end];
    if (!c || c.saddle || c.plane) continue;   // plane: trimmed once it is rolled (trimNotes); a saddle cut has its own note (saddleNotes) and template (shop.js)
    const plate = part.profile.kind === 'PL';
    const back = (u, v) => (end === 'start' ? 1 : -1) * (endX(part, end, u, v) - (end === 'start' ? 0 : part.length)), bare = !plate && [[w, h], [-w, h], [w, -h], [-w, -h]].some((q) => back(...q) < -0.01);   // bare: the farthest corner has no steel (a tee's stem, a pipe): then each is told at the steel nearest to it
    const at = (u, v) => fmtLen(Math.abs(back(...(bare ? part.profile.loops[0].reduce((b, q) => (Math.hypot(q[0] - u, q[1] - v) < Math.hypot(b[0] - u, b[1] - v) - 1e-9 ? q : b)) : [u, v])))), both = Math.abs(plate ? c.kv : c.ku) > 1e-3;
    if (plate) {   // as its own drawing shows it: the width up the sheet
      out.push(t('shopdwg.endcut.plate', { end: t('shopdwg.end.' + end), across: deg(c.ku), thick: deg(c.kv) }) + ' ' + (both ? t('shopdwg.endcut.plate-four', { ft: at(w, h), fb: at(-w, h), bt: at(w, -h), bb: at(-w, -h) }) : t('shopdwg.endcut.two', { t: at(w, 0), b: at(-w, 0) })));
      continue;
    }
    out.push(t('shopdwg.endcut', { end: t('shopdwg.end.' + end), web: deg(c.kv), flange: deg(c.ku) }) + ' ' + (both ? t('shopdwg.endcut.four', { tf: at(-w, h), tb: at(w, h), bf: at(-w, -h), bb: at(w, -h) }) : t('shopdwg.endcut.two', { t: at(0, h), b: at(0, -h) })));
  }
  return out;
}
