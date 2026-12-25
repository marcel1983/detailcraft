/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-symbol.js — a welding symbol written by hand (AWS A2.4), for the symbols a person places or changes on a sheet (annotations.js). The symbols the
 * sheets make themselves are still drawings.js drawWeldSymbol, so an issued sheet stays as it was. No DOM.
 *
 *   drawWeld(S, { tips, knee, dir, h }, weld) → { x0, y0, x1, y1 } what it covers but for the arrows. S: P, T and C (drawings.js sheetBuilder); tips: the points
 *       the arrows touch (paper mm); knee: where they meet the reference line; dir: 1, the line runs right of it, −1 left; h: the height of its figures
 *   What it keeps to: the weld of the arrow's side is under the line and the other side's above it; it reads from left to right whichever way the line runs, a fillet's,
 *       bevel's, J's and flare bevel's upright leg always on the left; size, or S and (E), on the left of the symbol, length-pitch on its right; from the line outward:
 *       root opening or depth of filling, angle, contour, finish, and (number of welds); the flag of a field weld and the circle of one all round at the knee;
 *       the arrow is broken where only the part it points at is prepared; what else must be said goes in the tail
 *   drawArrow(S, tip, from, h, broken) one arrow, from the knee to the tip
 *   WELD_FIELDS[type]                  the entries of a SIDE (sheet-state.js) that its symbol has a place for
 *   sideOf(side)                       the side with those only
 *   broken(weld)                       is its arrow broken: one part only is prepared
 *   weldFrom(w, tail)                  the WELD that says what the automatic symbol of a weld of the model says
 *   formOf(welds)                      what the model says of the welds one symbol stands for, as a text (sheetEdits `was`)
 *   weldHints(weld)                    what looks wrong in it: [text key]
 */
import { textWidth } from './pdf.js';
import { dimStyle, lenText } from './dim-style.js';
import { weldForm } from './marks.js';
import { weldPending } from './connections.js';
import { crc32 } from './zip.js';
import { t } from './i18n.js';

const LINE = { w: 0.18 };
const GROOVE = ['S', 'E', 'root'], ENDS = ['length', 'pitch', 'contour', 'finish'];
export const WELD_FIELDS = Object.freeze({
  fillet: ['size', 'size2', ...ENDS], square: [...GROOVE, ...ENDS], v: [...GROOVE, 'angle', ...ENDS], bevel: [...GROOVE, 'angle', ...ENDS], u: [...GROOVE, 'angle', ...ENDS], j: [...GROOVE, 'angle', ...ENDS],
  'flare-v': [...GROOVE, ...ENDS], 'flare-bevel': [...GROOVE, ...ENDS], plug: ['size', 'S', 'angle', 'length', 'pitch', 'count', 'contour', 'finish'], spot: ['size', 'pitch', 'count', 'contour', 'finish'],
  seam: ['size', 'length', 'pitch', 'count', 'contour', 'finish'], back: ['size', 'contour', 'finish'], backing: [], surfacing: ['size'],
});
/** The types whose symbol says that one of the two parts only is prepared. */
const ONE_PART = new Set(['bevel', 'j', 'flare-bevel']);
export const broken = (weld) => [weld.arrow, weld.other].some((s) => s && ONE_PART.has(s.type));

export function sideOf(s) {
  if (!s || !WELD_FIELDS[s.type]) return null;
  return { type: s.type, ...Object.fromEntries(WELD_FIELDS[s.type].filter((k) => s[k] !== undefined && s[k] !== null && s[k] !== '').map((k) => [k, s[k]])), ...(s.type === 'plug' && s.round ? { round: true } : {}) };
}

const tenth = (v) => String(Math.round(v * 10) / 10 + 0);
const mm = (v) => (dimStyle().units === 'ftin' ? lenText(v) : tenth(v));   // a size, or a length along the weld
const deg = (v) => tenth(v) + '°';

/** An S that also remembers how far what is drawn on it reaches. */
function measured(S) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, see = (x, y) => { b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y); };
  return { box: b,
    P(pts, o) { for (const p of pts) see(...p); S.P(pts, o); },
    C(c, r, o) { see(c[0] - r, c[1] - r); see(c[0] + r, c[1] + r); S.C(c, r, o); },
    T(s, x, y, h, o = {}) { const w = textWidth(s, h, o.bold), x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; see(x0, y - 0.25 * h); see(x0 + w, y + 0.8 * h); S.T(s, x, y, h, o); } };
}

export function drawArrow(S, tip, from, h = 2, broken = false) {
  const k = h / 2, dx = from[0] - tip[0], dy = from[1] - tip[1], L = Math.hypot(dx, dy);
  if (L < 0.3) return;
  const c = dx / L, s = dy / L, at = (d, o) => [tip[0] + c * d - s * o, tip[1] + s * d + c * o];
  // broken: a jog in it, so it is seen to point at the part that is prepared
  S.P(broken && L > 5 * k ? [tip, at(L * 0.84, 0.8 * k), at(L * 0.7, -0.8 * k), from] : [tip, from], LINE);
  const a = Math.min(1.6 * k, L * 0.6);
  S.P([tip, at(a, 0.35 * a), at(a, -0.35 * a)], { ...LINE, closed: true, fill: true });
}

const arc = (cx, cy, rx, ry, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });

/**
 * The form of a side's symbol: { w, H, draw(S, x, y, sg), out? }: w wide from x, H deep from the reference line y on the side sg (−1 below, 1 above). opposite: the
 * width of the symbol across the line, which a backing bar covers.
 */
function formFor(side, k, opposite) {
  const root = side.root !== undefined && side.type !== 'plug' ? mm(side.root) : '', h = 1.8 * k, rw = root ? textWidth(root, h) : 0;
  const inside = (S, s, x, y, sg, top) => S.T(s, x, sg < 0 ? y - top : y + top - 0.72 * h, h, { align: 'center' });   // against the open end of the symbol, `top` from the line
  switch (side.type) {
    case 'fillet': { const a = 2.6 * k; return { w: a, H: a, draw: (S, x, y, sg) => S.P([[x, y], [x, y + sg * a], [x + a, y]], { ...LINE, closed: true }) }; }
    case 'square': { const H = 3.6 * k, w = Math.max(1.4 * k, rw + 0.8 * k); return { w, H, draw(S, x, y, sg) { for (const q of [x, x + w]) S.P([[q, y], [q, y + sg * H]], LINE); if (root) inside(S, root, x + w / 2, y, sg, 3 * k); } }; }
    case 'v': { const H = 4 * k, w = Math.max(4.6 * k, (rw + 0.7 * k) * 1.7); return { w, H, draw(S, x, y, sg) { S.P([[x, y + sg * H], [x + w / 2, y], [x + w, y + sg * H]], LINE); if (root) inside(S, root, x + w / 2, y, sg, 3.8 * k); } }; }
    case 'bevel': { const H = 4 * k, w = Math.max(4 * k, (rw + 0.7 * k) * 1.8); return { w, H, draw(S, x, y, sg) { S.P([[x, y + sg * H], [x, y], [x + w, y + sg * H]], LINE); if (root) inside(S, root, x + 0.4 * k + rw / 2, y, sg, 3.8 * k); } }; }
    case 'u': { const r = Math.max(1.8 * k, Math.hypot(rw / 2 + 0.6 * k, 1.5 * k)), H = 1.2 * k + r; return { w: 2 * r, H, draw(S, x, y, sg) { S.P([[x + r, y], [x + r, y + sg * 1.2 * k]], LINE); S.P(arc(x + r, y + sg * H, r, -sg * r, 0, 180, 16), LINE); if (root) inside(S, root, x + r, y, sg, H); } }; }
    case 'j': { const r = Math.max(2 * k, Math.hypot(rw + 1 * k, 1.5 * k)), H = 1.2 * k + r; return { w: r, H, draw(S, x, y, sg) { S.P([[x, y], [x, y + sg * H]], LINE); S.P(arc(x, y + sg * H, r, -sg * r, 0, 90), LINE); if (root) inside(S, root, x + 0.4 * k + rw / 2, y, sg, H); } }; }
    case 'flare-v': { const r = 3 * k, g = Math.max(0.9 * k, rw + 0.8 * k); return { w: 2 * r + g, H: r, draw(S, x, y, sg) { S.P(arc(x, y, r, sg * r, 0, 90), LINE); S.P(arc(x + 2 * r + g, y, r, sg * r, 180, 90), LINE); if (root) inside(S, root, x + r + g / 2, y, sg, 1.9 * k); } }; }
    case 'flare-bevel': { const r = 3 * k, g = Math.max(0.9 * k, rw + 0.8 * k); return { w: r + g, H: r, draw(S, x, y, sg) { S.P([[x, y], [x, y + sg * r]], LINE); S.P(arc(x + g + r, y, r, sg * r, 180, 90), LINE); if (root) inside(S, root, x + g / 2, y, sg, 1.9 * k); } }; }
    case 'plug': { const s = side.S ? mm(side.S) : '', H = 2.6 * k, w = Math.max(4.6 * k, (s ? textWidth(s, h) : 0) + 1.2 * k); return { w, H, draw(S, x, y, sg) { S.P([[x, y], [x, y + sg * H], [x + w, y + sg * H], [x + w, y]], LINE); if (s) inside(S, s, x + w / 2, y, sg, 2 * k); } }; }
    case 'spot': { const r = 1.6 * k; return { w: 2 * r, H: 2 * r, draw: (S, x, y, sg) => S.C([x + r, y + sg * r], r, { ...LINE, fill: null }) }; }
    case 'seam': { const r = 1.6 * k, e = 0.9 * k; return { w: 2 * (r + e), H: 2 * r, draw(S, x, y, sg) { S.C([x + r + e, y + sg * r], r, { ...LINE, fill: null }); for (const o of [-0.45, 0.45]) S.P([[x, y + sg * r + o * k], [x + 2 * (r + e), y + sg * r + o * k]], LINE); } }; }
    case 'back': { const r = 2 * k; return { w: 2 * r, H: r, middle: true, draw: (S, x, y, sg) => S.P(arc(x + r, y, r, sg * r, 0, 180, 14), LINE) }; }
    case 'backing': { const w = Math.max(5 * k, opposite + 1.2 * k), H = 1.7 * k; return { w, H, middle: true, draw: (S, x, y, sg) => S.P([[x, y], [x, y + sg * H], [x + w, y + sg * H], [x + w, y]], LINE) }; }
    default: { const r = 1.3 * k; return { w: 4 * r, H: r, middle: true, draw(S, x, y, sg) { for (const q of [r, 3 * r]) S.P(arc(x + q, y, r, sg * r, 0, 180, 10), LINE); } }; }   // surfacing
  }
}

function leftText(s) {
  if (s.type === 'fillet') return s.size ? (s.size2 && s.size2 !== s.size ? mm(s.size) + ' x ' + mm(s.size2) : mm(s.size)) : '';
  if (s.type === 'plug') return s.size ? (s.round ? 'Ø' : '') + mm(s.size) : '';   // a round plug's diameter, a slot's width
  if (WELD_FIELDS[s.type].includes('E')) return (s.S ? mm(s.S) : '') + (s.E ? '(' + mm(s.E) + ')' : '');
  return s.size ? mm(s.size) : '';
}
/** 50-150; with a hyphen inside one of them (1'-0"), room round the one between. */
const rightText = (s) => { const l = [s.length, s.pitch].filter((v) => v > 0).map(mm); return l.join(l.some((x) => /[- ]/.test(x)) ? ' - ' : '-'); };

/** The contour, finish, angle and number of a side, each farther from the line than the one before. A fillet's contour goes along its sloped face. */
function outward(S, s, f, x, y, sg, k, h) {
  const cx = x + f.w / 2, up = (d, hh = h) => (sg < 0 ? y - d - 0.75 * hh : y + d);   // the baseline of a text whose near edge is d from the line
  const bow = s.contour === 'convex' ? 1 : s.contour === 'concave' ? -1 : 0;
  let d = f.H + 0.6 * k;
  if (s.angle) { S.T(deg(s.angle), cx, up(d), h, { align: 'center' }); d += 0.75 * h + 0.6 * k; }
  if (s.contour && s.type === 'fillet') {
    const n = Math.SQRT1_2, m = [x + 1.3 * k + n * 0.7 * k, y + sg * (1.3 * k + n * 0.7 * k)], half = 1.5 * k;
    S.P([-1, -0.5, 0, 0.5, 1].map((u) => { const o = bow * 0.7 * k * (1 - u * u) + (bow < 0 ? 0.7 * k : 0); return [m[0] + n * u * half + n * o, m[1] + sg * (-n * u * half + n * o)]; }), LINE);
    if (s.finish) S.T(s.finish, m[0] + 1.1 * k, sg < 0 ? m[1] - 1.1 * k - 0.6 * h : m[1] + 0.9 * k, h);
    d = Math.max(d, 4.6 * k);
  } else if (s.contour) {
    const half = Math.max(1.6 * k, Math.min(f.w, 6 * k) / 2), sag = 0.8 * k, base = d + (bow < 0 ? sag : 0);
    S.P(bow ? [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((u) => [cx + u * half, y + sg * (base + bow * sag * (1 - u * u))]) : [[cx - half, y + sg * base], [cx + half, y + sg * base]], LINE);
    d = base + (bow > 0 ? sag : 0) + 0.6 * k;
    if (s.finish) { S.T(s.finish, cx, up(d), h, { align: 'center' }); d += 0.75 * h + 0.6 * k; }
  }
  if (s.count) S.T('(' + s.count + ')', cx, up(d), h, { align: 'center' });
}

export function drawWeld(S0, { tips = [], knee, dir = 1, h = 2 }, weld) {
  const k = h / 2, [kx, ky] = knee, arrow = sideOf(weld.arrow), other = sideOf(weld.other), jog = broken(weld);
  for (const tip of tips) drawArrow(S0, tip, knee, h, jog);
  const S = measured(S0), sides = [];
  for (const [s, sg, across] of [[arrow, -1, other], [other, 1, arrow]]) {
    if (!s) continue;
    const f = formFor(s, k, across && across.type !== 'backing' ? formFor(across, k, 0).w : 0), left = leftText(s), right = rightText(s);
    sides.push({ s, sg, f, left, right, lw: left ? textWidth(left, h) + 0.8 * k : 0, rw: (s.type === 'fillet' && s.contour ? (s.finish ? 3 : 1.4) * k : 0) + (right ? textWidth(right, h) + 0.8 * k : 0) });
  }
  const max = (g) => Math.max(0, ...sides.map(g)), W = max((q) => q.f.w), near = (weld.field || weld.around ? 3.4 : 2.4) * k, far = 2.2 * k;
  const step = weld.stagger && sides.length === 2 ? W + 1.2 * k : 0;   // staggered: the other side's symbol farther along
  const lw = max((q) => q.lw), run = sides.length ? near + lw + W + step + max((q) => q.rw) + far : 8 * k, x0 = dir > 0 ? kx : kx - run, a = x0 + (dir > 0 ? near : far) + lw;
  S.P([[kx, ky], [kx + dir * run, ky]], LINE);
  for (const { s, sg, f, left, right } of sides) {
    const x = a + (sg > 0 ? step : 0) + (f.middle ? (W - f.w) / 2 : 0), y = sg < 0 ? ky - 1.2 * h : ky + 0.4 * h;
    f.draw(S, x, ky, sg);
    if (left) S.T(left, x - 0.8 * k, y, h, { align: 'right' });
    if (right) S.T(right, x + f.w + 0.8 * k + (s.type === 'fillet' && s.contour ? (s.finish ? 3 : 1.4) * k : 0), y, h);
    outward(S, s, f, x, ky, sg, k, h);
  }
  if (weld.tail) drawTail(S, [kx + dir * run, ky], dir, weld.tail, h);
  if (weld.around) S.C(knee, 1.2 * k, { ...LINE, fill: null });
  if (weld.field) { S.P([knee, [kx, ky + 5.5 * k]], LINE); S.P([[kx, ky + 5.5 * k], [kx + dir * 3 * k, ky + 4.5 * k], [kx, ky + 3.5 * k]], { ...LINE, fill: true, closed: true }); }
  return S.box;
}
export function drawTail(S, [x, y], dir, text, h = 2) {
  const k = h / 2;
  S.P([[x + dir * 2 * k, y + 2 * k], [x, y], [x + dir * 2 * k, y - 2 * k]], LINE);
  S.T(text, x + dir * 2.7 * k, y - 0.35 * h, h, dir < 0 ? { align: 'right' } : {});
}

export function weldFrom(w, tail = '') {
  if (w.hand) return handSymbol(w, tail);
  const cjp = w.dc ? 'CJP DC' : 'CJP', g = w.groove, more = { ...(w.allRound ? { around: true } : {}) }, say = (...l) => { const s = l.filter(Boolean).join(' '); return s ? { tail: s } : {}; };
  if (w.kind === 'cjp' || w.kind === 'pjp') {
    if (!g?.angle) return { arrow: null, other: null, ...more, ...say(tail || (w.kind === 'cjp' ? cjp : t('sheet.weld.tbd'))) };
    const side = sideOf({ type: 'bevel', angle: g.angle, ...(w.kind === 'cjp' || g.root > 0 ? { root: g.root || 0 } : {}), ...(w.kind === 'pjp' ? { S: g.depth || null, E: g.throat || null } : {}) });
    const back = g.double ? { ...side } : w.kind === 'pjp' ? null : { type: g.bar ? 'backing' : 'back' };
    return { arrow: side, other: back, ...more, ...say(tail || (w.kind === 'cjp' ? cjp : weldPending(w) ? t('sheet.weld.tbd') : '')) };
  }
  const side = w.size ? { type: 'fillet', size: w.size } : null;
  return { arrow: side, other: side && w.both ? { ...side } : null, ...more, ...say(tail || (side ? '' : t('sheet.weld.tbd'))) };
}

/** The WELD of one put in by hand (hand-welds.js). Its near side is where the arrow points. */
function handSymbol(w, tail) {
  const g = w.groove || {}, some = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v)), run = w.kind === 'plug' ? { length: w.len, pitch: w.pitch } : w.pitch ? { length: w.len, pitch: w.pitch } : {}, out = { ...(w.allRound ? { around: true } : {}), ...(w.field ? { field: true } : {}) }, said = [];
  let near = null, far = null;
  if (w.kind === 'fillet') { if (w.size) { near = { type: 'fillet', ...some({ size: w.size, ...run }) }; far = { ...near, size: w.sizeFar || w.size }; } else said.push(t('sheet.weld.tbd')); }
  else if (w.kind === 'flare') { near = { type: 'flare-bevel', ...some({ S: g.depth, E: g.throat, ...run }) }; far = { ...near }; }
  else if (w.kind === 'plug') { near = { type: 'plug', ...some({ size: w.size, S: g.depth, ...run, round: !w.len }) }; far = { ...near }; if (!w.size) said.push(t('sheet.weld.tbd')); }
  else {
    const back = () => (g.double ? { ...near } : w.kind === 'pjp' ? null : { type: g.bar ? 'backing' : 'back' });
    if (w.kind === 'cjp') said.push('CJP'); else if (weldPending(w)) said.push(t('sheet.weld.tbd'));
    if (g.angle) { near = { type: g.vee ? 'v' : 'bevel', angle: g.angle, ...(w.kind === 'cjp' || g.root > 0 ? { root: g.root || 0 } : {}), ...some({ ...(w.kind === 'pjp' ? { S: g.depth, E: g.throat } : {}), ...run }) }; far = back(); }
    else if (g.square) { near = { type: 'square', ...(w.kind === 'cjp' || g.root > 0 ? { root: g.root || 0 } : {}), ...some({ ...(w.kind === 'pjp' ? { S: g.depth, E: g.throat } : {}), ...run }) }; far = back(); }   // only when it is said: a joint without an angle is as it was
  }
  const groove = w.kind === 'cjp' || w.kind === 'pjp', sides = w.sides || 'near', [arrow, other] = groove ? (sides === 'far' ? [far, near] : [near, far]) : [sides === 'far' ? null : near, sides === 'near' ? null : far];
  if (sides === 'stagger' && arrow && other) out.stagger = true;
  const words = [...said, w.tail, tail].filter(Boolean).join(' ');
  return { arrow, other, ...out, ...(words ? { tail: words } : {}) };
}

export function formOf(welds) {
  const s = JSON.stringify(welds.map((w) => JSON.stringify(weldForm(w))).sort());
  return s.length <= 600 ? s : crc32(new TextEncoder().encode(s)).toString(16).toUpperCase().padStart(8, '0');   // as long as the record keeps
}

export function weldHints(w) {
  const out = new Set();
  for (const s of [w.arrow, w.other]) {
    if (!s) continue;
    if (s.type === 'fillet' && !s.size) out.add('note.weld.hint.size');
    if (s.pitch && s.length && s.pitch < s.length) out.add('note.weld.hint.pitch');
    if (s.pitch && !s.length && !['plug', 'spot'].includes(s.type)) out.add('note.weld.hint.length');
    if (s.finish && !s.contour) out.add('note.weld.hint.finish');
  }
  if (w.stagger && !(w.arrow?.pitch && w.other?.pitch)) out.add('note.weld.hint.stagger');
  if (w.other?.type === 'surfacing') out.add('note.weld.hint.surfacing');
  if ([w.arrow, w.other].some((s) => ['back', 'backing'].includes(s?.type)) && !(w.arrow && w.other)) out.add('note.weld.hint.back');
  return [...out];
}
