/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-sheet-more.js — what every setting-out sheet of a form says besides its drawing (gen-sheet.js): which assemblies it is for, how many and where they go by the
 * grid, and those of the form's warnings that the shop or the erector has to know. No DOM.
 *   places(S, ctx, g, box) → the y it ends at           ctx { state, built, marks }; box { x, y, w, floor }: from the top down, as many rows as there is room for, the rest counted
 *   warnings(r) → sentences                             of what buildGen gave
 *   table(S, x, y, heads, rows, step) → the y below it      wrap(text, most) → its lines
 *   steps([500, 1900, 3300]) → '500, 2 x 1400 = 3300'          distances one after the other, equal ones together, and how far the last is
 */
import { t } from './i18n.js';
import { lenText } from './dim-style.js';
import { placeRows } from './site-places.js';

const THIN = { w: 0.18 };
export const wrap = (text, most) => { const out = ['']; for (const w of text.split(' ')) { const l = out[out.length - 1]; if (l && l.length + w.length + 1 > most) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; } return out; };
export function table(S, x, y, heads, rows, step) {
  heads.forEach((h, k) => S.T(h, x + step[k], y, 2.1, { bold: true, align: k ? 'right' : 'left' })); S.P([[x, y - 1.6], [x + step[step.length - 1], y - 1.6]], THIN);
  rows.forEach((r, j) => r.forEach((v, k) => S.T(v, x + step[k], y - 5 - j * 4, 2.1, { align: k ? 'right' : 'left' })));
  return y - 5 - rows.length * 4;
}
export const steps = (list) => { const out = []; list.forEach((v, i) => { const d = Math.round((v - (i ? list[i - 1] : 0)) * 10) / 10, l = out[out.length - 1]; if (l && Math.abs(l.d - d) < 0.15) l.n++; else out.push({ d, n: 1 }); }); return out.map((q) => (q.n > 1 ? q.n + ' x ' : '') + lenText(q.d)).join(', ') + (list.length > 1 ? ' = ' + lenText(Math.round(list[list.length - 1] * 10) / 10) : ''); };

const TELL = ['ecc', 'ecc-far', 'bend-weld', 'kink-gap', 'end-moment', 'splice-butt', 'lap-spacer', 'lap-nest', 'strut-low', 'taper-ref', 'sleeve-loose', 'sleeve-weld', 'landing-floor', 'girt-out', 'girt-out-win', 'win-sag', 'sag-nuts', 'sag-diag', 'post-slots', 'post-slots-truss', 'post-ridge', 'truss-over', 'truss-bottom', 'truss-between', 'rs-node', 'rod-nuts', 'wm-weak', 'can-check', 'joist-seat-deep', 'joist-splice-at', 'joist-shift', 'joist-far', 'joist-tandem', 'joist-bridge-mid', 'joist-bridge-safe', 'joist-bridge-long', 'joist-bridge-long-mid', 'joist-bridge-all', 'joist-bridge-first', 'joist-bridge-other', 'joist-bridge-other-own', 'joist-bridge-fixed-mid', 'joist-bridge-fixed-all', 'joist-bridge-not-safe', 'joist-bridge-few', 'joist-bridge-past', 'joist-bridge-unknown', 'joist-bridge-own', 'joist-bridge-tight', 'joist-bridge-end', 'joist-anchor-room', 'joist-anchor-slim', 'joist-no-uplift', 'joist-no-bridge', 'joist-no-stab', 'joist-stab-ridge', 'joist-bought', 'joist-bought-kg', 'joist-ext', 'joist-side'];
export const warnings = (r) => [...new Set(r.problems.filter((p) => !p.hard && TELL.includes(p.code)).map((p) => t('gen.prob.' + p.code, { ...p.fills, ...(p.fills.wall ? { wall: t('gen.wall.' + p.fills.wall) } : {}) })))];

export function places(S, { state, built, marks }, g, { x, y, w, floor }) {
  const rows = [], z = (v) => (v > 0 ? '+' : '') + lenText(v);
  for (const a of marks.assemblies) {
    const ids = a.ids.filter((id) => built.forms?.of.get(id)?.id === g.id); if (!ids.length) continue;
    if (g.kind === 'spiral') { const own = new Set(ids), zs = built.parts.filter((p) => own.has(marks.asmOf.get(p.id)) && (own.has(p.id) || built.forms.one.has(p.id))).flatMap((p) => [p.start[2], p.end[2]]); rows.push([a.mark, String(ids.length), z(Math.round(Math.min(...zs))) + ' / ' + z(Math.round(Math.max(...zs)))]); continue; }   // all round the post, whose place the sheet says
    placeRows(state, built, ids).forEach((r, i) => rows.push([i ? '' : a.mark, i ? '' : String(ids.length), r.place + (r.count > 1 ? ' x' + r.count : ''), r.from === r.to ? z(r.from) : z(r.from) + ' / ' + z(r.to)]));
  }
  if (!rows.length) return y;
  const room = Math.max(1, Math.floor((y - 9 - floor) / 4)), shown = rows.slice(0, rows.length > room ? room - 1 : room), from = S.items.length;
  S.T(t('sheet.gen.for'), x, y, 2.6, { bold: true });
  const at = g.kind === 'spiral' ? [] : [t('sheet.places.place')];
  let end = table(S, x, y - 4.6, [t('sheet.gen.mark'), t('sheet.places.qty'), ...at, t('sheet.gen.level')], shown, at.length ? [0, w * 0.22, w * 0.66, w] : [0, w * 0.35, w]);
  if (shown.length < rows.length) { S.T(t('sheet.places.more', { n: rows.length - shown.length }), x, end, 2.1); end -= 4; }
  S.says('places', rows, from);
  return end - 2;
}
