/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-open.js — the openings in the shell of a tank on its sheets: in the elevation and the plan of TK-n.1 (gen-tank-sheet.js), on the shell laid flat of TK-n.2 with a table of where each one is and what is cut for
 * it (gen-tank-sheet-shell.js), and in the form's own view of it (tank-unroll.js). No DOM. Paper millimeters. A sheet of their own, with their details, is gen-tank-sheet-openings.js.
 *   openElevation(S, st, { X, Z, D2R }) · openPlan(S, st, { at, n, Ro })          at(R, a) → the point of the paper
 *   openFlat(S, st, { X, Y, n, round, x0, end })      X(angle), Y(height)          openRows(st, mark) → { heads, rows }      openFar(st, Ro) → how far the farthest stands out from the axis
 *   openBolts(st) → [the note with the bolt circles]      openUnread(st) → [the note with those whose reinforcement nobody checked]
 *   tagAt(S, tag, [x, y], off) writes a tag where nothing is written
 */
import { t } from './i18n.js';
import { lenText, sizeText } from './dim-style.js';
import { textWidth } from './pdf.js';
import { kindName } from './tank/open-words.js';
import { LINE, THIN, HID, AXIS, free, deg, r1 } from './gen-tank-sheet-kit.js';

const D2R = Math.PI / 180, N = 48, W = (k, o) => t('sheet.gen.tank.' + k, o);
const shellR = (st, q) => st.D / 2 + st.courses[q.course].t / 2, faceOf = (q) => q.size0.proj + (q.size0.cover ? q.size0.cover.t + 3 : 0);
export const openFar = (st) => Math.max(0, ...(st.open || []).map((q) => shellR(st, q) + faceOf(q)));

export function tagAt(S, tag, [x, y], off, h = 2.4) {
  const w = textWidth(tag, h, true), box = (a, b) => ({ x0: a - w / 2 - 0.4, x1: a + w / 2 + 0.4, y0: b - 0.4, y1: b + h * 0.8 + 0.4 }); let best = null;
  for (const words of [false, true]) for (let d = off; d < off + 16 && !best; d += 1) for (let k = 0; k < 16 && !best; k++) { const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, p = [x + (d + (w - h) / 2 * Math.abs(Math.cos(a))) * Math.cos(a), y + d * Math.sin(a) - h * 0.4]; if (free(S, box(...p), [], words)) best = p; }
  const p = best || [x, y + off]; S.T(tag, p[0], p[1], h, { align: 'center', bold: true });
}
const circle = (f) => Array.from({ length: N + 1 }, (_, i) => f(i / N * 2 * Math.PI));

/** The ones on the side one looks at, from 270°. */
export function openElevation(S, st, { X, Z }) {
  const seen = (st.open || []).filter((q) => Math.sin(q.at * D2R) < 1e-6); for (const q of seen) {
    const Ro = shellR(st, q), P = q.size0, a = q.at * D2R, on = (r) => circle((b) => { const w = a + r * Math.cos(b) / Ro; return [X(Ro * Math.cos(w)), Z(q.z + r * Math.sin(b))]; }), out = (r, R) => circle((b) => [X(R * Math.cos(a) - r * Math.cos(b) * Math.sin(a)), Z(q.z + r * Math.sin(b))]);
    if (P.pad) S.P(on(P.pad.d / 2), THIN); const F = P.flange, R = Ro + faceOf(q), r = P.od / 2, c = Math.cos(a), s = Math.abs(Math.sin(a)); for (const h of [-r, r]) S.P([[X(Ro * c), Z(q.z + h)], [X((Ro + P.proj - (F?.t || 0)) * c), Z(q.z + h)]], THIN);
    if (F) { S.P(out(F.od / 2, Ro + P.proj - F.t), THIN); S.P(out(F.od / 2, R), LINE); const e = F.od / 2; if (s < 0.5) for (const h of [-e, e]) S.P([[X((Ro + P.proj - F.t) * c), Z(q.z + h)], [X(R * c), Z(q.z + h)]], LINE); } S.P(out(r, F ? R : Ro + P.proj), LINE);
  }
  for (const q of seen) { const Ro = shellR(st, q), e = Math.max(q.size0.pad?.d || 0, q.size0.flange?.od || 0, q.size0.od) / 2; tagAt(S, q.tag, [X((Ro + q.size0.proj) * Math.cos(q.at * D2R)), Z(q.z)], Math.abs(Z(e) - Z(0)) + 2); }
}
export function openPlan(S, st, { at, n }) {
  for (const q of st.open || []) {
    const Ro = shellR(st, q), P = q.size0, turn = (r, R) => Math.asin(Math.min(1, r / R)) / D2R, pt = (R, y) => at(Math.hypot(R, y), q.at + Math.atan2(y, R) / D2R), r = P.od / 2, F = P.flange, xe = Ro + P.proj;
    for (const y of [-r, r]) S.P([pt(Math.sqrt(Ro * Ro - r * r), y), pt(xe, y)], LINE); if (F) { const e = F.od / 2, x1 = Ro + faceOf(q); S.P([pt(xe - F.t, -e), pt(xe - F.t, e), pt(x1, e), pt(x1, -e)], { ...LINE, closed: true }); } else S.P([pt(xe, -r), pt(xe, r)], LINE);
    if (P.pad) { const w = turn(P.pad.d / 2, Ro + P.pad.t), R = Ro + P.pad.t; S.P(Array.from({ length: 9 }, (_, i) => at(R, q.at - w + w * i / 4)), { w: 0.5 }); } S.P([at(Ro - 4 * n, q.at), at(Ro + faceOf(q) + 1.5 * n, q.at)], AXIS);
  }
  for (const q of st.open || []) { const R = shellR(st, q); tagAt(S, q.tag, at(R - 7 * n, q.at), 0); }
}
/** A line that runs over 0° goes on at the other side. */
const pieces = (pts, x0, end) => [0, end - x0, x0 - end].flatMap((d) => { const out = []; let run = []; for (const [x, y] of pts.map((p) => [p[0] + d, p[1]])) if (x >= x0 - 1e-6 && x <= end + 1e-6) run.push([x, y]); else { if (run.length > 1) out.push(run); run = []; } if (run.length > 1) out.push(run); return out; });
export function openFlat(S, st, { X, Y, n, round, x0, end }) {
  const list = st.open || []; for (const q of list) {
    const P = q.size0, cx = X(((q.at % 360) + 360) % 360), cy = Y(q.z), k = round / (2 * Math.PI * shellR(st, q)) / n, ring = (d, o) => { for (const l of pieces(circle((b) => [cx + d / 2 * k * Math.cos(b), cy + d / 2 / n * Math.sin(b)]), x0, end)) S.P(l, o); };   // its angle is to the scale of the degrees
    if (P.pad) ring(P.pad.d, HID); ring(P.hole, LINE); const e = P.hole / 2 / n + 1.5; S.P([[cx, cy - e], [cx, cy + e]], AXIS); for (const l of pieces([[cx - e, cy], [cx, cy], [cx + e, cy]], x0, end)) S.P(l, AXIS);
  }
  for (const q of list) tagAt(S, q.tag, [Math.min(end - 4, Math.max(x0 + 4, X(((q.at % 360) + 360) % 360))), Y(q.z)], (q.size0.pad?.d || q.size0.hole) / 2 / n + 2);
}
/** The bolt circles of the flanges in one note, those alike together: a drawing of a flange gives its holes one by one. */
export function openBolts(st) {
  const by = new Map(); for (const q of st.open || []) { const F = q.size0.flange; if (!F) continue; const k = W('open.bolts', { bc: sizeText(F.bc), n: F.n, hole: sizeText(F.hole) }); by.set(k, [...(by.get(k) || []), q.tag]); }
  return by.size ? [W('open.note-bolts', { list: [...by].map(([k, l]) => `${l.join(', ')}: ${k}`).join('; ') })] : [];
}
export const openUnread = (st) => { const l = (st.open || []).filter((q) => !q.area || q.area.ok === null).map((q) => q.tag); return l.length ? [W('open.note-sizes', { list: l.join(', ') })] : []; };
export function openRows(st, mark) {
  const heads = ['tag', 'what', 'inplate', 'angle', 'outarc', 'center', 'inshell', 'padmark', 'neckmark', 'flangemark', 'stand'].map((k) => W('open.' + k)), w = (q, p) => mark(`O.${q.tag}.${p}`) || '-';
  return { heads, rows: st.open.map((q) => [q.tag, kindName(q, t), mark(q.plate) || q.plate, deg(((q.at % 360) + 360) % 360), lenText(Math.round(((q.at % 360) + 360) % 360 * D2R * shellR(st, q))), lenText(r1(q.z)), sizeText(q.size0.hole), q.size0.pad ? `${w(q, 'P')}  ${sizeText(q.size0.pad.d)}` : '-', w(q, 'N'), q.size0.flange ? w(q, 'F') + (q.size0.cover ? ', ' + w(q, 'V') : '') : '-', lenText(r1(q.size0.proj))]) };
}
