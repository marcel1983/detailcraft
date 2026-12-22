/* SPDX-License-Identifier: Apache-2.0 */
/** end-cut.js — an end that is not square, in words, for the part and the assembly drawings. No DOM. Millimeters. */
import { t } from './i18n.js';
import { endX } from './geom.js';
import { lenText as fmtLen, dimStyle } from './dim-style.js';
import { unroll } from './saddle.js';
import { copedOutline } from './cope.js';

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
    if (part.profile.kind === 'C' || part.profile.kind === 'L') ends[end] = (v) => endX(part, end, -part.profile.width / 2, v);   // a channel's web, an angle's leg: at the near edge, not in the middle
    if (saddled) between[end] = Array.from({ length: 23 }, (_, i) => -h2 + (i + 1) * depth / 24).map((v) => [ends[end](v), v]);
  }
  return { loop: copedOutline(L, -h2, h2, (part.cuts || []).filter((c) => c.kind === 'cope'), ends.start, ends.end, between), x0: ends.start, x1: ends.end };
}

/** A round tube's saddle cuts in words, one line for each end that has one. */
export function saddleNotes(part) {
  return ['start', 'end'].filter((end) => part.profile.kind === 'CHS' && part.endCuts?.[end]?.saddle?.cut).map((end) => {
    const c = part.endCuts[end].saddle.cut, back = Math.max(...unroll(part, end, 72).map((r) => r.back));
    return t('shopdwg.saddle.note', { end: t('shopdwg.end.' + end), d: num1(c.d), angle: num(c.angle), offset: fmtLen(Math.abs(c.offset)), gap: fmtLen(c.gap), back: fmtLen(back) });
  });
}
const num1 = (v) => (dimStyle().units === 'ftin' ? fmtLen(v) : num(v));

/** A cut end in words (mitres 0.7.1 71.20, plumb and angled ends): its angles from square, and how far each corner is from the part's end. */
export function endCutNotes(part) {
  const out = [], deg = (k) => (Math.atan(Math.abs(k)) * 180 / Math.PI).toFixed(1), w = part.profile.width / 2, h = part.profile.depth / 2;
  for (const end of ['start', 'end']) {
    const c = part.endCuts && part.endCuts[end];
    if (!c || c.saddle) continue;   // a saddle cut has its own note (saddleNotes) and template (shop.js)
    const plate = part.profile.kind === 'PL';
    const at = (u, v) => fmtLen(Math.abs(endX(part, end, u, v) - (end === 'start' ? 0 : part.length))), both = Math.abs(plate ? c.kv : c.ku) > 1e-3;
    if (plate) {   // as its own drawing shows it: the width up the sheet
      out.push(t('shopdwg.endcut.plate', { end: t('shopdwg.end.' + end), across: deg(c.ku), thick: deg(c.kv) }) + ' ' + (both ? t('shopdwg.endcut.plate-four', { ft: at(w, h), fb: at(-w, h), bt: at(w, -h), bb: at(-w, -h) }) : t('shopdwg.endcut.two', { t: at(w, 0), b: at(-w, 0) })));
      continue;
    }
    out.push(t('shopdwg.endcut', { end: t('shopdwg.end.' + end), web: deg(c.kv), flange: deg(c.ku) }) + ' ' + (both ? t('shopdwg.endcut.four', { tf: at(-w, h), tb: at(w, h), bf: at(-w, -h), bb: at(w, -h) }) : t('shopdwg.endcut.two', { t: at(0, h), b: at(0, -h) })));
  }
  return out;
}
