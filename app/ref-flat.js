/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-flat.js — a DXF or DWG drawing (the model dxfread/dxf-model.js and dwg/read.js both give) → plain lines, points and words, to lie under the steel as a
 * background (ref-rec.js). No DOM. Written from the public DXF reference (group codes, arbitrary axis, text codes).
 *
 *   flatten(model, { layout }) → flat
 *     layout '' = the model space, else the name of a layout (a sheet of the drawing)
 *   flat = { units (code), unitMm (mm per drawing unit, or null when the file does not say), layouts: [names with something on them],
 *            layers: [{ name, off }]            off: frozen or switched off in the file
 *            n, xy: Float64Array [x1, y1, x2, y2 …], lay: Uint16Array, rgb: Int32Array (-1 = the ink of the sheet), flag: Uint8Array (CURVE = a chord of a curve:
 *            its ends are no corners), dash: Float32Array (the length of the line type's pattern, 0 = a full line)
 *            pts: Float64Array [x, y …], ptLay, ptKind (CENTER, POINT)
 *            texts: [{ s, x, y, ux, uy, vx, vy, lay, rgb }]   from the left of its base line; u = along it for one height of capitals, v = up, as long as a capital
 *            box: [x0, y0, x1, y1] | null, main: the box of nearly all of it (a stray line far away leaves it as it is)
 *            notes: [{ key, n, what }]          what is not shown, or not as the drawing program shows it (words: bg.note.<key>) }
 * Throws RefError(key, fills) past the limits: a drawing is shown whole or not at all.
 */
import { advance } from './font.js';
import { unescapeText } from './dxfread/dxf-decode.js';
import { fitSplineControl } from './dwg/spline-fit.js';

export const LIMITS = Object.freeze({ lines: 1000000, steps: 6000000, texts: 60000, depth: 20, inserts: 400000, layers: 5000 });
export const CURVE = 1, CENTER = 1, POINT = 2;
export class RefError extends Error { constructor(key, fills = {}) { super(key); this.key = key; this.fills = fills; } }

/** $INSUNITS → mm per unit. */
export const UNIT_MM = Object.freeze({ 1: 25.4, 2: 304.8, 3: 1609344, 4: 1, 5: 10, 6: 1000, 7: 1e6, 8: 25.4e-6, 9: 0.0254, 10: 914.4, 13: 1e-3, 14: 100, 15: 1e4, 16: 1e5, 21: 1200 / 3937 * 1000 });

// ---- 3 × 4 matrices, row by row: [a b c x | d e f y | g h i z] ----
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const mulM = (A, B) => { const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + (c === 3 ? A[r * 4 + 3] : 0); return o; };
const at = (M, x, y, z) => [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7]];
const zOf = (M, x, y, z) => M[8] * x + M[9] * y + M[10] * z + M[11];
/** The object's own axes for its extrusion (the reference's "arbitrary axis"): null when they are the drawing's. */
function ocs(e) {
  const n = e.extrusion;
  if (!n || (!n.x && !n.y && n.z >= 0)) return null;
  const l = Math.hypot(n.x, n.y, n.z) || 1, N = [n.x / l, n.y / l, n.z / l];
  const w = Math.abs(N[0]) < 1 / 64 && Math.abs(N[1]) < 1 / 64 ? [0, 1, 0] : [0, 0, 1];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let X = cr(w, N); const lx = Math.hypot(...X); X = X.map((v) => v / lx);
  const Y = cr(N, X);
  return [X[0], Y[0], N[0], 0, X[1], Y[1], N[1], 0, X[2], Y[2], N[2], 0];
}

/** What a TEXT says: %%c, %%d, %%p, %%nnn and \U+ as characters. */
export function plainText(s) {
  return unescapeText(String(s ?? '')).replace(/%%(\d{3}|.)/g, (m, c) => {
    if (/^\d{3}$/.test(c)) return Number(c) > 31 && Number(c) < 256 ? String.fromCharCode(Number(c)) : '';
    return { c: '\u00d8', C: '\u00d8', d: '\u00b0', D: '\u00b0', p: '\u00b1', P: '\u00b1', '%': '%' }[c] ?? (/[uok]/i.test(c) ? '' : m);
  }).replace(/[\u0000-\u001f]/g, ' ');
}
/** The lines of an MTEXT without its codes. */
export function mtextLines(raw) {
  let out = '';
  const s = String(raw ?? '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{' || c === '}') continue;
    if (c === '\n') { out += '\n'; continue; }
    if (c !== '\\') { out += c; continue; }
    const d = s[++i];
    if (d === undefined) break;
    if (d === '\\' || d === '{' || d === '}') out += d;
    else if (d === 'P' || d === 'X' || d === 'N') out += '\n';
    else if (d === '~') out += ' ';
    else if (d === 'U' && /^\+[0-9a-fA-F]{4}/.test(s.slice(i + 1, i + 6))) { out += String.fromCharCode(parseInt(s.slice(i + 2, i + 6), 16)); i += 5; }
    else if (d === 'M' && s[i + 1] === '+') { out += unescapeText(s.slice(i - 1, i + 7)); i += 6; }
    else if (d === 'S') { const e = s.indexOf(';', i); const f = s.slice(i + 1, e < 0 ? s.length : e); out += f.replace(/\\(.)/g, '$1').replace(/\s*[#^/]\s*/, (m) => (m.includes('^') ? ' ' : '/')); i = e < 0 ? s.length : e; }
    else if ('ACcFfHQTWp'.includes(d)) { const e = s.indexOf(';', i); if (e >= 0 && e - i < 400) i = e; }
    else if ('LlOoKk'.includes(d)) { /* underline, overline, strike: the words are the same */ }
    else out += d;
  }
  return out.split('\n').map(plainText);
}
const EM = 0.718;   // Helvetica's capitals per em, as dwgout.js
/** The width of words for capitals 1 high. */
const wide = (s) => advance(s) / 1000 / EM;
/** Breaks a line at its spaces where it is wider than `max` capitals. */
function wrap(s, max) {
  if (!(max > 0) || wide(s) <= max * 1.02) return [s];
  const out = []; let cur = '';
  for (const w of s.split(' ')) { const next = cur ? cur + ' ' + w : w; if (cur && wide(next) > max * 1.02) { out.push(cur); cur = w; } else cur = next; }
  if (cur) out.push(cur);
  return out;
}

class Grow {
  constructor(T, n = 4096) { this.T = T; this.a = new T(n); this.n = 0; }
  push(v) { if (this.n === this.a.length) { const b = new this.T(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; }
  done() { return this.a.slice(0, this.n); }
}

const ACI = [-1, 0xff0000, 0xffff00, 0x00ff00, 0x00ffff, 0x0000ff, 0xff00ff, -1, 0x808080, 0xc0c0c0];
function aci(i) {
  if (i < 10) return ACI[Math.max(0, i)];
  if (i >= 250) return [0x333333, 0x505050, 0x696969, 0x828282, 0xbebebe, -1][i - 250] ?? -1;
  const v = [1, 0.65, 0.5, 0.3, 0.15][(i % 10) >> 1], s = i % 2 ? 0.5 : 1, h = (Math.floor(i / 10) - 1) * 15 / 60, f = h - Math.floor(h);
  const p = v * (1 - s), q = v * (1 - s * f), u = v * (1 - s * (1 - f));
  const [r, g, b] = [[v, u, p], [q, v, p], [p, v, u], [p, q, v], [u, p, v], [v, p, q]][Math.floor(h) % 6];
  return (Math.floor(r * 255) << 16) | (Math.floor(g * 255) << 8) | Math.floor(b * 255);
}
const WHOLE = 2 * Math.PI;

export function flatten(model, { layout = '' } = {}) {
  const xy = new Grow(Float64Array, 16384), lay = new Grow(Uint16Array), rgb = new Grow(Int32Array), flag = new Grow(Uint8Array), dash = new Grow(Float32Array);
  const pts = new Grow(Float64Array, 1024), ptLay = new Grow(Uint16Array, 512), ptKind = new Grow(Uint8Array, 512), texts = [], endless = [];
  const notes = new Map(), note = (key, what = '') => { const k = key + '|' + what, x = notes.get(k); if (x) x.n++; else if (notes.size < 200) notes.set(k, { key, n: 1, what: String(what).slice(0, 120) }); };
  const T = model.tables, layers = [], byName = new Map(), H = model.header || {};
  const layerOf = (name) => {
    const k = String(name ?? '0').toLowerCase();
    let i = byName.get(k);
    if (i === undefined) { if (layers.length >= LIMITS.layers) throw new RefError('layers', { max: LIMITS.layers }); i = layers.length; byName.set(k, i); layers.push({ name: String(name ?? '0').slice(0, 255), off: false, frozen: false, rgb: -1, dash: 0 }); }
    return i;
  };
  const ltScale = Number(H.LTSCALE) > 0 ? Number(H.LTSCALE) : 1, pattern = new Map();
  for (const l of T.linetypes || []) pattern.set(String(l.name).toLowerCase(), Math.abs(Number(l.patternLength) || (l.elements || []).reduce((s, e) => s + Math.abs(e.length || 0), 0)) || 0);
  const colorOf = (c) => (!c ? -1 : c.rgb !== undefined ? (c.rgb === 0xffffff || c.rgb === 0 ? -1 : c.rgb) : aci(c.index ?? 7));
  for (const l of T.layers || []) { const x = layers[layerOf(l.name)]; x.off = !!(l.off || l.frozen); x.frozen = !!l.frozen; x.rgb = colorOf(l.color); x.dash = pattern.get(String(l.linetypeName || '').toLowerCase()) || 0; }

  const byRecord = new Map(), byBlock = new Map();
  for (const b of model.blocks || []) { byRecord.set(b.record, b); if (!byBlock.has(String(b.name).toUpperCase())) byBlock.set(String(b.name).toUpperCase(), b); }
  const paperOf = (l) => byRecord.get(l.block);
  const drawn = (b) => !!b && b.entities.some((e) => e.type !== 'VIEWPORT');
  const sheets = (model.layouts || []).filter((l) => !/^model$/i.test(l.name) && drawn(paperOf(l))).sort((a, b) => (a.tabOrder || 0) - (b.tabOrder || 0));
  const space = layout ? paperOf(sheets.find((l) => l.name === layout) || {}) : byBlock.get('*MODEL_SPACE');
  if (layout && !space) throw new RefError('layout', { name: layout });

  let inserts = 0, steps = 0;
  /** Every piece looked at, also one that leaves nothing on the paper: a block of many points put a million times ends too. */
  const step = () => { if (++steps > LIMITS.steps) throw new RefError('pieces', { max: LIMITS.steps }); };
  const line = (M, x1, y1, z1, x2, y2, z2, st, curve = 0) => {
    step();
    const a = at(M, x1, y1, z1), b = at(M, x2, y2, z2);
    if (!Number.isFinite(a[0] + a[1] + b[0] + b[1]) || Math.abs(a[0]) > 1e13 || Math.abs(a[1]) > 1e13 || Math.abs(b[0]) > 1e13 || Math.abs(b[1]) > 1e13) { note('broken'); return; }
    if (a[0] === b[0] && a[1] === b[1]) { if (!curve && Math.abs(zOf(M, x1, y1, z1) - zOf(M, x2, y2, z2)) > 0) note('upright'); return; }
    if (lay.n >= LIMITS.lines) throw new RefError('lines', { max: LIMITS.lines });
    xy.push(a[0]); xy.push(a[1]); xy.push(b[0]); xy.push(b[1]); lay.push(st.lay); rgb.push(st.rgb); flag.push(curve); dash.push(st.dash);
  };
  const point = (M, x, y, z, st, kind) => { step(); const p = at(M, x, y, z); if (!Number.isFinite(p[0] + p[1]) || pts.n > 2 * LIMITS.lines) return; pts.push(p[0]); pts.push(p[1]); ptLay.push(st.lay); ptKind.push(kind); };
  const near = (d) => (Math.abs(d) > 100 ? d % WHOLE : d);   // a few turns at most, whatever the file says; NaN and Infinity end as NaN, which ellipse() leaves out
  const arc = (M, cx, cy, z, r, a0, a1, st) => {
    let sweep = near(a1 - a0); while (sweep <= 1e-12) sweep += WHOLE; while (sweep > WHOLE + 1e-9) sweep -= WHOLE;
    ellipse(M, [cx, cy, z], [r, 0, 0], [0, r, 0], a0, sweep, st);
  };
  const ellipse = (M, c, u, v, t0, sweep, st) => {
    if (!(Math.abs(t0) < 1e6) || !Number.isFinite(sweep)) { note('broken'); return; }   // no angle anybody drew
    if (Math.abs(sweep) > WHOLE + 1e-6) sweep = WHOLE * Math.sign(sweep);
    const n = Math.max(3, Math.ceil(Math.abs(sweep) / (Math.PI / 24) - 1e-6));
    let px = null;
    for (let i = 0; i <= n; i++) {
      const t = t0 + sweep * i / n, k = Math.cos(t), s = Math.sin(t), p = [c[0] + u[0] * k + v[0] * s, c[1] + u[1] * k + v[1] * s, c[2] + u[2] * k + v[2] * s];
      if (px) line(M, px[0], px[1], px[2], p[0], p[1], p[2], st, CURVE);
      if ((i === 0 || i === n) && Math.abs(sweep) < WHOLE - 1e-6) point(M, p[0], p[1], p[2], st, 0);   // an arc's ends
      px = p;
    }
    point(M, c[0], c[1], c[2], st, CENTER);
  };
  /** A polyline with bulges: [{ x, y, bulge }]. */
  const poly = (M, vs, z, closed, st) => {
    for (let i = 0; i + (closed ? 0 : 1) < vs.length; i++) {
      const a = vs[i], b = vs[(i + 1) % vs.length];
      if (!a.bulge) { line(M, a.x, a.y, z, b.x, b.y, z, st); continue; }
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
      if (!(L > 0)) continue;
      const th = 4 * Math.atan(a.bulge), r = L / 2 / Math.sin(Math.abs(th) / 2), h = r * Math.cos(Math.abs(th) / 2) * Math.sign(a.bulge);
      const cx = (a.x + b.x) / 2 - dy / L * h, cy = (a.y + b.y) / 2 + dx / L * h, a0 = Math.atan2(a.y - cy, a.x - cx);
      ellipse(M, [cx, cy, z], [r, 0, 0], [0, r, 0], a0, th, st);
    }
  };
  const words = (M, s, o, dir, up, h, wf, shift, st) => {   // o the start, dir and up unit vectors, shift = how far left the start is, in capitals
    if (!s.trim() || !(h > 0)) return;
    if (texts.length >= LIMITS.texts) throw new RefError('texts', { max: LIMITS.texts });
    const p = [0, 1, 2].map((i) => o[i] + dir[i] * h * wf * shift), a = at(M, p[0], p[1], p[2]);
    const u = [M[0] * dir[0] + M[1] * dir[1] + M[2] * dir[2], M[4] * dir[0] + M[5] * dir[1] + M[6] * dir[2]], v = [M[0] * up[0] + M[1] * up[1] + M[2] * up[2], M[4] * up[0] + M[5] * up[1] + M[6] * up[2]];
    if (!Number.isFinite(a[0] + a[1] + u[0] + u[1] + v[0] + v[1])) { note('broken'); return; }
    texts.push({ s: s.slice(0, 500), x: a[0], y: a[1], ux: u[0] * h * wf, uy: u[1] * h * wf, vx: v[0] * h, vy: v[1] * h, lay: st.lay, rgb: st.rgb });
  };
  const text = (M0, e, st, value = plainText(e.value)) => {
    const O = ocs(e), M = O ? mulM(M0, O) : M0, ha = e.hAlign || 0, va = e.vAlign || 0, z = e.insert.z || e.elevation || 0;
    let p = ha || va ? e.align || e.insert : e.insert, wf = (e.widthFactor || 1) * (e.generation & 2 ? -1 : 1), rot = e.rotation || 0, h = e.height, shift = 0;
    const W = wide(value);
    if ((ha === 3 || ha === 5) && e.align && W > 0) {   // between two points
      const dx = e.align.x - e.insert.x, dy = e.align.y - e.insert.y, L = Math.hypot(dx, dy);
      if (L > 0) { rot = Math.atan2(dy, dx); p = e.insert; if (ha === 3) { h = L / W / Math.abs(wf); } else wf = L / W / h; }
    } else shift = ha === 1 || ha === 4 ? -W / 2 : ha === 2 ? -W : 0;
    const dir = [Math.cos(rot), Math.sin(rot), 0], up = [-Math.sin(rot) * (e.generation & 4 ? -1 : 1), Math.cos(rot) * (e.generation & 4 ? -1 : 1), 0];
    const down = ha === 4 || va === 2 ? 0.5 : va === 3 ? 1 : va === 1 ? -0.29 : 0;
    words(M, value, [p.x - up[0] * h * down, p.y - up[1] * h * down, z], dir, up, h, wf, shift, st);
  };
  const mtext = (M, e, st) => {
    const n = e.extrusion && (e.extrusion.x || e.extrusion.y || e.extrusion.z) ? e.extrusion : { x: 0, y: 0, z: 1 }, X = e.xAxis || { x: 1, y: 0, z: 0 }, l = Math.hypot(X.x, X.y, X.z || 0) || 1;
    const dir = [X.x / l, X.y / l, (X.z || 0) / l], up = [n.y * dir[2] - n.z * dir[1], n.z * dir[0] - n.x * dir[2], n.x * dir[1] - n.y * dir[0]], h = e.height;
    if (!(h > 0)) return;
    if (/\\[HW][\d.]/.test(e.value || '')) note('mtext-size');
    const rows = mtextLines(e.value).flatMap((s) => wrap(s, (e.width || 0) / h)), pitch = h * 5 / 3 * (e.lineSpacing || 1), tall = h + pitch * (rows.length - 1);
    const at0 = Math.floor(((e.attach || 1) - 1) / 3), col = ((e.attach || 1) - 1) % 3, top = at0 === 0 ? 0 : at0 === 1 ? tall / 2 : tall;
    rows.forEach((s, i) => { const k = top - h - pitch * i; words(M, s, [e.insert.x + up[0] * k, e.insert.y + up[1] * k, (e.insert.z || 0) + up[2] * k], dir, up, h, 1, col === 0 ? 0 : col === 1 ? -wide(s) / 2 : -wide(s), st); });
  };
  const spline = (M, e, st) => {
    let P = e.control || [], K = e.knots || [], w = e.weights, p = e.degree || 3;
    if (P.length < 2 && e.fit?.length > 1) { const f = fitSplineControl(e.fit, p, e.startTangent, e.endTangent, e.knotParam || 0); if (f) { P = f.control; K = f.knots; w = null; p = 3; } else { for (let i = 1; i < e.fit.length; i++) line(M, e.fit[i - 1].x, e.fit[i - 1].y, e.fit[i - 1].z || 0, e.fit[i].x, e.fit[i].y, e.fit[i].z || 0, st, CURVE); note('spline'); return; } }
    if (P.length <= p || K.length < P.length + p + 1 || p > 12) { note('spline'); return; }
    const t0 = K[p], t1 = K[P.length], n = Math.min(2000, Math.max(8, (P.length - p) * 8));
    if (!(t1 > t0)) { note('spline'); return; }
    let was = null, k = p;
    for (let i = 0; i <= n; i++) {
      const u = i === n ? t1 : t0 + (t1 - t0) * i / n;
      while (k < P.length - 1 && u >= K[k + 1]) k++;
      const d = []; for (let j = 0; j <= p; j++) { const c = P[j + k - p], q = w?.[j + k - p] ?? 1; d.push([c.x * q, c.y * q, (c.z || 0) * q, q]); }
      for (let r = 1; r <= p; r++) for (let j = p; j >= r; j--) { const den = K[j + 1 + k - r] - K[j + k - p], a = den ? (u - K[j + k - p]) / den : 0; for (let c = 0; c < 4; c++) d[j][c] = (1 - a) * d[j - 1][c] + a * d[j][c]; }
      const q = [d[p][0] / d[p][3], d[p][1] / d[p][3], d[p][2] / d[p][3]];
      if (was) line(M, was[0], was[1], was[2], q[0], q[1], q[2], st, CURVE); else point(M, q[0], q[1], q[2], st, 0);
      was = q;
    }
    point(M, was[0], was[1], was[2], st, 0);
  };
  const hatch = (M0, e, st) => {
    const O = ocs(e), M = O ? mulM(M0, O) : M0, z = e.elevation || 0;
    note(e.solid || /^solid$/i.test(e.pattern || '') ? 'fill' : 'hatch');
    for (const L of e.loops || []) {
      if (L.polyline) { poly(M, L.polyline.vertices || [], z, true, st); continue; }
      for (const g of L.edges || []) {
        if (g.type === 'line') line(M, g.start.x, g.start.y, z, g.end.x, g.end.y, z, st);
        else if (g.type === 'arc') { const s = g.ccw === false ? -1 : 1; arc(M, g.center.x, g.center.y, z, g.radius, s > 0 ? g.startAngle : -g.endAngle, s > 0 ? g.endAngle : -g.startAngle, st); }
        else if (g.type === 'ellipse') { const a = g.majorAxis, s = g.ccw === false ? -1 : 1; let sw = g.endAngle - g.startAngle; if (Math.abs(sw) < 1e-9) sw = WHOLE; ellipse(M, [g.center.x, g.center.y, z], [a.x, a.y, 0], [-a.y * g.ratio * s, a.x * g.ratio * s, 0], g.startAngle, sw, st); }
        else if (g.type === 'spline') spline(M, { ...g, control: g.control }, st);
      }
    }
  };
  const style = (e, up) => {   // up: the style of the block's insert
    const own = layerOf(e.layer), l = up && layers[own].name === '0' ? up.lay : up?.shut !== undefined ? up.shut : own, L = layers[l], c = e.color;
    const lt = String(e.linetype || 'ByLayer').toLowerCase();
    return { lay: l, rgb: !c || (c.rgb === undefined && c.index === 256) ? L.rgb : c.rgb === undefined && c.index === 0 ? (up ? up.rgb : -1) : colorOf(c),
      dash: (lt === 'bylayer' ? L.dash : lt === 'byblock' ? (up ? up.dash / ltScale : 0) : pattern.get(lt) || 0) * (e.ltscale || 1) * ltScale, shut: up?.shut };
  };
  function block(M, b, st, depth) {
    if (depth > LIMITS.depth) throw new RefError('depth', { max: LIMITS.depth });
    if (++inserts > LIMITS.inserts) throw new RefError('lines', { max: LIMITS.lines });
    if (b.xrefPath || b.flags & 4) { note('xref', b.xrefPath || b.name); return; }
    for (const e of b.entities) entity(M, e, st, depth);
  }
  function entity(M, e, up, depth) {
    step();
    if (e.invisible) return;
    if (e.damaged) { note('damaged', e.type); return; }
    const st = style(e, up), xyz = (p) => [p.x, p.y, p.z || 0];
    const inOcs = () => { const O = ocs(e); return O ? mulM(M, O) : M; };
    switch (e.type) {
      case 'LINE': return line(M, ...xyz(e.start), ...xyz(e.end), st);
      case 'POINT': return point(M, ...xyz(e.position), st, POINT);
      case 'CIRCLE': return e.radius > 0 ? arc(inOcs(), e.center.x, e.center.y, e.center.z || 0, e.radius, 0, WHOLE, st) : undefined;
      case 'ARC': return e.radius > 0 ? arc(inOcs(), e.center.x, e.center.y, e.center.z || 0, e.radius, e.startAngle, e.endAngle, st) : undefined;
      case 'ELLIPSE': {
        const n = e.extrusion && (e.extrusion.x || e.extrusion.y || e.extrusion.z) ? e.extrusion : { x: 0, y: 0, z: 1 }, a = xyz(e.majorAxis), r = e.ratio;
        const b = [(n.y * a[2] - n.z * a[1]) * r, (n.z * a[0] - n.x * a[2]) * r, (n.x * a[1] - n.y * a[0]) * r];
        let sw = near(e.endParam - e.startParam); while (sw <= 1e-12) sw += WHOLE;
        return ellipse(M, xyz(e.center), a, b, e.startParam, Math.min(sw, WHOLE), st);
      }
      case 'LWPOLYLINE': if (e.vertices.some((v) => v.startWidth > 0 || v.endWidth > 0) || e.constantWidth > 0) note('wide'); return poly(inOcs(), e.vertices, e.elevation || 0, e.closed, st);
      case 'POLYLINE_2D': { const vs = e.vertices.filter((v) => !(v.flags & 16)); if (vs.some((v) => v.startWidth > 0 || v.endWidth > 0) || e.startWidth > 0) note('wide'); return poly(inOcs(), vs, e.elevation || 0, e.closed, st); }
      case 'POLYLINE_3D': { const vs = e.vertices.filter((v) => !(v.flags & 16)), n = vs.length; for (let i = 0; i + (e.closed ? 0 : 1) < n; i++) line(M, ...xyz(vs[i]), ...xyz(vs[(i + 1) % n]), st); return undefined; }
      case 'POLYLINE_PFACE': for (const f of e.faces || []) { const c = f.filter((i) => i); for (let i = 0; i < c.length; i++) { const a = e.vertices[Math.abs(c[i]) - 1], b = e.vertices[Math.abs(c[(i + 1) % c.length]) - 1]; if (c[i] > 0 && a && b) line(M, ...xyz(a), ...xyz(b), st); } } return undefined;
      case 'POLYLINE_MESH': { const { m, n } = e, V = (i, j) => e.vertices[i * n + j]; if (m * n > e.vertices.length || !(m > 0 && n > 0)) { note('broken'); return undefined; } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { if (i + 1 < m) line(M, ...xyz(V(i, j)), ...xyz(V(i + 1, j)), st); if (j + 1 < n) line(M, ...xyz(V(i, j)), ...xyz(V(i, j + 1)), st); } return undefined; }
      case 'SOLID': case 'TRACE': { const O = inOcs(), p = e.points; note('fill'); for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) line(O, ...xyz(p[i]), ...xyz(p[j]), st); return undefined; }
      case '3DFACE': for (let i = 0; i < 4; i++) if (!(e.invisibleEdges & (1 << i))) line(M, ...xyz(e.points[i]), ...xyz(e.points[(i + 1) % 4]), st); return undefined;
      case 'SPLINE': return spline(M, e, st);
      case 'RAY': case 'XLINE': endless.push({ a: at(M, ...xyz(e.start)), b: at(M, e.start.x + e.direction.x, e.start.y + e.direction.y, (e.start.z || 0) + (e.direction.z || 0)), ray: e.type === 'RAY', st }); return undefined;
      case 'TEXT': return text(M, e, st);
      case 'ATTRIB': return e.flags & 1 ? undefined : e.mtext && e.mtext.insert && e.mtext.value ? mtext(M, e.mtext, st) : text(M, e, st);
      case 'ATTDEF': return up ? (e.flags & 2 && !(e.flags & 1) ? text(M, e, st) : undefined) : text(M, e, st, plainText(e.tag));
      case 'MTEXT': return mtext(M, e, st);
      case 'HATCH': return hatch(M, e, st);
      case 'INSERT': case 'MINSERT': case 'ACAD_TABLE': {
        const b = byRecord.get(e.blockRecord) || byBlock.get(String(e.block).toUpperCase());
        for (const a of e.attribs || []) entity(M, a, up, depth);
        if (!b) { note('noblock', e.block || e.type); return undefined; }
        const O = inOcs(), s = e.scale || { x: 1, y: 1, z: 1 }, base = b.base || { x: 0, y: 0, z: 0 }, c = Math.cos(e.rotation || 0), q = Math.sin(e.rotation || 0);
        const cols = Math.max(1, e.cols || 1), rows = Math.max(1, e.rows || 1);
        if (cols * rows > LIMITS.inserts) throw new RefError('lines', { max: LIMITS.lines });
        const inner = { ...st, shut: st.shut !== undefined ? st.shut : layers[st.lay].frozen ? st.lay : undefined };   // a frozen layer hides the whole of a block put on it
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const dx = i * (e.colSpacing || 0), dy = j * (e.rowSpacing || 0), x = e.insert.x + c * dx - q * dy, y = e.insert.y + q * dx + c * dy;
          const L = [c * s.x, -q * s.y, 0, x, q * s.x, c * s.y, 0, y, 0, 0, s.z || 1, e.insert.z || 0];
          block(mulM(mulM(O, L), [1, 0, 0, -base.x, 0, 1, 0, -base.y, 0, 0, 1, -(base.z || 0)]), b, inner, depth + 1);
        }
        return undefined;
      }
      case 'LEADER': { const v = e.vertices || []; for (let i = 1; i < v.length; i++) line(M, ...xyz(v[i - 1]), ...xyz(v[i]), st); note('arrow'); return undefined; }
      case 'MULTILEADER': {
        const C = e.context || { roots: [] }; note('arrow');
        for (const r of C.roots) for (const l of r.lines || []) { const v = [...(l.points || []), ...(r.connection ? [r.connection] : [])]; for (let i = 1; i < v.length; i++) line(M, ...xyz(v[i - 1]), ...xyz(v[i]), st); }
        if (C.text?.label && C.text.location && C.textHeight > 0) mtext(M, { value: C.text.label, insert: C.text.location, xAxis: C.text.direction, height: C.textHeight, attach: 1, width: C.text.width }, st);
        else if (C.block?.location) { const h = C.block.blockHandle || C.block.handle || e.contentBlock, b = byRecord.get(h) || byBlock.get(String(C.block.name || '').toUpperCase()); if (b) entity(M, { ...e, type: 'INSERT', block: b.name, blockRecord: b.record, insert: C.block.location, scale: C.block.scale, rotation: C.block.rotation, attribs: [] }, up, depth); else note('noblock', e.type); }
        return undefined;
      }
      case 'MLINE': { const v = (e.vertices || []).map((x) => x.point); for (let i = 0; i + (e.closed ? 0 : 1) < v.length; i++) line(M, ...xyz(v[i]), ...xyz(v[(i + 1) % v.length]), st); note('mline'); return undefined; }
      case 'IMAGE': case 'PDFUNDERLAY': case 'OLE2FRAME': case 'OLEFRAME': {
        note('picture');
        if (e.type === 'IMAGE' && e.u && e.v && e.size) { const o = xyz(e.insert), u = xyz(e.u).map((x) => x * e.size.x), v = xyz(e.v).map((x) => x * e.size.y), c = [o, o.map((x, i) => x + u[i]), o.map((x, i) => x + u[i] + v[i]), o.map((x, i) => x + v[i])]; for (let i = 0; i < 4; i++) line(M, ...c[i], ...c[(i + 1) % 4], st); }
        return undefined;
      }
      case 'WIPEOUT': return note('mask');
      case 'VIEWPORT': if (layout && !(e.id === 1) && e.width > 0) note('viewport'); return undefined;
      case 'LIGHT': case 'CAMERA': case 'BLOCK': case 'ENDBLK': case 'SEQEND': return undefined;
      default:
        if (/^(DIMENSION|ARC_DIMENSION|LARGE_RADIAL)/.test(e.type)) {
          const b = byRecord.get(e.blockRecord) || byBlock.get(String(e.block || '').toUpperCase());
          if (b && b.entities.length) { block(M, b, st, depth + 1); return undefined; }
          return note('dim');
        }
        return note('kind', e.type === 'UNKNOWN' ? e.dxfName || e.className || '?' : e.type);
    }
  }
  if (space) for (const e of space.entities) entity(ID, e, null, 0);

  const n = lay.n, X = xy.done();
  let box = null, main = null;
  const grow = (b, x, y) => { if (!b) return [x, y, x, y]; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; return b; };
  for (let i = 0; i < 4 * n; i += 2) box = grow(box, X[i], X[i + 1]);
  for (const t of texts) box = grow(box, t.x, t.y);
  for (let i = 0; i < pts.n; i += 2) if (!n) box = grow(box, pts.a[i], pts.a[i + 1]);
  main = mainBox(X, n, box);
  // lines without an end: as far as the rest of the drawing goes
  if (endless.length && main) {
    const w = Math.max(main[2] - main[0], main[3] - main[1], 1e-6) * 0.05, B = [main[0] - w, main[1] - w, main[2] + w, main[3] + w];
    for (const { a, b, ray, st } of endless) {
      const d = [b[0] - a[0], b[1] - a[1]]; let t0 = ray ? 0 : -Infinity, t1 = Infinity;
      for (const i of [0, 1]) { if (Math.abs(d[i]) < 1e-12) { if (a[i] < B[i] || a[i] > B[i + 2]) t1 = -Infinity; continue; } const p = (B[i] - a[i]) / d[i], q = (B[i + 2] - a[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t1 > t0) line(ID, a[0] + d[0] * t0, a[1] + d[1] * t0, 0, a[0] + d[0] * t1, a[1] + d[1] * t1, 0, st, CURVE);
    }
  } else if (endless.length) note('endless');
  if (box && main && Math.max(box[2] - box[0], box[3] - box[1]) > 20 * Math.max(main[2] - main[0], main[3] - main[1], 1e-9)) note('far');
  const units = Number(H.INSUNITS) || 0;
  return {
    units, unitMm: UNIT_MM[units] || null, layouts: sheets.map((l) => l.name), layers: layers.map((l) => ({ name: l.name, off: l.off })),
    n: lay.n, xy: lay.n === n ? X : xy.done(), lay: lay.done(), rgb: rgb.done(), flag: flag.done(), dash: dash.done(), pts: pts.done(), ptLay: ptLay.done(), ptKind: ptKind.done(), texts, box, main, notes: [...notes.values()],
  };
}

/** The box of nearly all the lines: the middle 98 % of them each way, with a margin, cut to the whole box. */
export function mainBox(xy, n, box) {
  if (!box || n < 50) return box ? [...box] : null;
  const step = Math.max(1, Math.floor(n / 20000)), xs = [], ys = [];
  for (let i = 0; i < n; i += step) { xs.push(xy[4 * i], xy[4 * i + 2]); ys.push(xy[4 * i + 1], xy[4 * i + 3]); }
  xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
  const cut = (v) => { const k = Math.floor(v.length * 0.01), a = v[k], b = v[v.length - 1 - k], m = Math.max(b - a, 1e-9) * 0.25; return [a - m, b + m]; };
  const [x0, x1] = cut(xs), [y0, y1] = cut(ys);
  return [Math.max(x0, box[0]), Math.max(y0, box[1]), Math.min(x1, box[2]), Math.min(y1, box[3])];
}
