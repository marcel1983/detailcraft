/* SPDX-License-Identifier: Apache-2.0 */
/**
 * studs.js — what a composite floor beam carries besides its connections: headed shear studs on its top flange, and its camber. No DOM. mm.
 *
 * member.camber = c        how far the beam is bent up at mid-length before it is loaded. A shop note: the model stays straight. A beam that
 *                          is rolled to an arc (curve.js) has none: the two are refused together (model.js).
 * member.studs = { d, length, rows, gage, mode, spacing | n | zones: [{ n, len }], e1, e2, where, slab, clear? }
 *   d, length  shank diameter (one of STUD_SIZES) and height after welding, from the steel to the top of the head
 *   rows, gage rows side by side across the flange, centered on it, and the distance between them
 *   mode       'uniform' one place every `spacing` from e1 on · 'count' n studs in all, equally spaced from e1 to e2 ·
 *              'zones'   one length after the other from e1 on, each with n studs in all at equal spaces (half a space at each side of a zone, so two
 *                        equal zones run on); the last may have len 0: the rest of the beam up to e2
 *   e1, e2     from the ends of the steel to the first and the last place
 *   where      'shop' part of the shop assembly · 'field' welded through the deck on site: never on the shop's sheets, marks or weights
 *   slab       'solid' | 'parallel' | 'perp' (the deck's ribs against the beam): it decides two of the limits below
 *   clear      true: studs that would meet something on the flange are left out (else they stay and it is said)
 *
 * Mode 'ribs', over steel deck (cover/stud-ribs.js sets it out): { d, length, rows 1 to 3, gage, mode, every, want?, off, toward, aside, e1, e2, where, slab: 'perp', clear?, at: [{ x, n?, k?, u? }] }
 *   at         the places themselves. They were worked out from the deck once and are only read after that: no change of a deck moves a stud
 *     x        from the member's `start` and not from the end of its steel, so a connection that sets the steel back leaves them in their ribs; to the middle of the group
 *     n, k, u  how many there, when not `rows` · how far the group leans with an askew rib: mm along for 1 mm across · how far its middle is from that of the flange
 *   every, want, off, toward, aside   the choices that made them: each, each second or third rib · a number somebody gave · beside the middle of the rib, and which way · single ones to both sides of the middle of the flange in turn
 *
 * build.js gives part.camber = { c, axis, s } (which way is up in the section: axis 'v' or 'u', s 1|-1: a beam turned over is a different
 * piece) and built.studs = Map(part id → { spec, member, phase, side, at: [{ x, u }], places, off, hits, weight (one stud, kg), ribs? (in ribs: how many stand at each place of spec.at) }).
 *
 * The numbers: the limits are ANSI/AISC 360-22 I8.1 (diameter), I8.2 (height) and I8.2d (spacing); the distance to the flange's edge is AWS D1.1:2020
 * 9.4.5, and the thinnest steel a stud may be welded to, over the web too, is 9.2.7; the heads are AWS D1.1:2020 Figure 9.1. What hangs on the slab's own sizes (8 slab thicknesses between studs, cover, the free edge) is not checked here.
 */
import { t } from './i18n.js';
import { toWorld, toLocal, endX } from './geom.js';
import { dimStyle, lenText, sizeText } from './dim-style.js';
import { STEEL_DENSITY, isBent } from './profiles.js';

/** Shank → { D, T }: the head's diameter and least height (AWS D1.1:2020 Figure 9.1, millimeters). */
export const STUD_HEADS = { 10: { D: 19, T: 7.1 }, 13: { D: 25, T: 7.1 }, 16: { D: 32, T: 7.1 }, 19: { D: 32, T: 9.5 }, 22: { D: 35, T: 9.5 }, 25: { D: 41, T: 12.7 } };
export const STUD_SIZES = Object.keys(STUD_HEADS).map(Number);
export const STUD_DEFAULTS = Object.freeze({ d: 19, length: 100, rows: 1, gage: 0, mode: 'uniform', spacing: 300, e1: 150, e2: 150, where: 'shop', slab: 'solid' });
export const STUD_MODES = ['uniform', 'count', 'zones'], STUD_WHERE = ['shop', 'field'], STUD_SLABS = ['solid', 'parallel', 'perp'];
export const STUD_RIBS = 'ribs', STUD_TOWARD = ['ends', 'start', 'end'];   // not in STUD_MODES: whoever offers those gives numbers, and these places come from the deck
export const STUD_KINDS = ['I', 'C', 'RHS'];   // sections with a flat top
export const CAMBER_MAX = 500, MAX_ZONES = 20;
/** The most that somebody can ask for, and how far from the middle of a rib or of the flange a stud can be said to stand. */
export const STUD_WANT_MAX = 5000, STUD_OFF_MAX = 200;
const MAX_PLACES = 2000, CROSS = 1e-6;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** A camber from untrusted input: mm at mid-length, or null (none). */
export function cleanCamber(c) {
  const v = r3(Number(c));
  return Number.isFinite(v) && v >= 0.5 && v <= CAMBER_MAX ? v : null;
}

/** A stud layout from untrusted input, or null when a value is missing or out of range. 3/4 in typed as 19.05 is the 19 mm stud. */
export function cleanStuds(s) {
  if (!s || typeof s !== 'object') return null;
  const o = { ...STUD_DEFAULTS, ...s }, num = (v, lo, hi) => { const n = r3(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
  const d = STUD_SIZES.find((x) => Math.abs(x - Number(o.d)) <= 0.5), length = num(o.length, 20, 600), rows = Number(o.rows), e1 = num(o.e1, 0, 1e5), e2 = num(o.e2, 0, 1e5);
  if (!d || length === null || length <= STUD_HEADS[d].T || !Number.isInteger(rows) || rows < 1 || rows > 6 || e1 === null || e2 === null) return null;
  const gage = rows > 1 ? num(o.gage, STUD_HEADS[d].D, 1000) : 0;   // two heads cannot be in one place
  if (gage === null || ![...STUD_MODES, STUD_RIBS].includes(o.mode)) return null;
  const out = { d, length, rows, gage, mode: o.mode };
  if (o.mode === STUD_RIBS) return cleanRibs(s, out, num);
  const whole = (v, hi) => (Number.isInteger(Number(v)) && v >= 1 && v <= hi ? Number(v) : null);
  if (o.mode === 'uniform') { if ((out.spacing = num(o.spacing, STUD_HEADS[d].D, 1e4)) === null) return null; }
  else if (o.mode === 'count') { if ((out.n = whole(o.n, 5000)) === null) return null; }
  else {
    if (!Array.isArray(o.zones) || !o.zones.length || o.zones.length > MAX_ZONES) return null;
    out.zones = o.zones.map((z, i) => ({ n: Number(z?.n) === 0 ? 0 : whole(z?.n, 2000), len: num(z?.len ?? 0, i === o.zones.length - 1 ? 0 : 1, 1e5) }));
    if (out.zones.some((z) => z.n === null || z.len === null) || !out.zones.some((z) => z.n)) return null;
  }
  return { ...out, e1, e2, where: STUD_WHERE.includes(o.where) ? o.where : 'shop', slab: STUD_SLABS.includes(o.slab) ? o.slab : 'solid', ...(o.clear === true ? { clear: true } : {}) };
}

function cleanRibs(s, { rows, ...out }, num) {
  const or = (v, d, lo, hi) => (v === undefined || v === null || v === '' ? d : num(v, lo, hi)), every = or(s.every, 1, 1, 3), want = or(s.want, 0, 1, STUD_WANT_MAX), off = or(s.off, 0, 0, STUD_OFF_MAX), aside = or(s.aside, 0, 0, STUD_OFF_MAX), e1 = or(s.e1, 75, 0, 1e5), e2 = or(s.e2, 75, 0, 1e5);
  if (rows > 3 || [every, want, off, aside, e1, e2].includes(null) || !Number.isInteger(every) || !Number.isInteger(want) || !Array.isArray(s.at) || !s.at.length || s.at.length > MAX_PLACES) return null;
  const at = s.at.map((q) => {
    const x = num(q?.x ?? NaN, -1e5, 1e5), n = or(q?.n, rows, 1, rows), k = Number(q?.k ?? 0), u = or(q?.u, 0, -200, 200);   // before the start: a beam whose start was moved in
    return x === null || n === null || !Number.isInteger(n) || !(Math.abs(k) <= 6) || u === null ? null : { x: x + 0, ...(n < rows ? { n } : {}), ...(Math.abs(k) >= 5e-5 ? { k: Math.round(k * 1e4) / 1e4 } : {}), ...(u ? { u } : {}) };
  });
  if (at.some((q, i) => !q || (i && q.x <= at[i - 1].x))) return null;
  const { d, length, gage, mode } = out;
  return { d, length, rows, gage, mode, every, ...(want ? { want } : {}), off, toward: STUD_TOWARD.includes(s.toward) ? s.toward : 'ends', aside, e1, e2, where: STUD_WHERE.includes(s.where) ? s.where : 'field', slab: 'perp', ...(s.clear === true ? { clear: true } : {}), at };
}
/** The studs of one place { n, k, u } of a layout: [{ dx (along, from the place), u (across) }]. */
export const studGroup = (s, { n = s.rows, k = 0, u = 0 } = {}) => Array.from({ length: n }, (_, i) => { const a = (i - (n - 1) / 2) * s.gage; return { dx: a * k, u: a + u }; });
/** Studs in ribs of a beam that begins elsewhere than the one they were counted from, as a beam read from a file begins where its steel did. xs: where studs of it stand along this one. The same record with its places counted from here; as it was when they say nothing. */
export function seatStuds(s, xs) {
  if (s?.mode !== STUD_RIBS || !xs.length) return s; const P = s.at.flatMap((q) => studGroup(s, q).map((g) => q.x + g.dx)), all = (d) => xs.every((x) => P.some((p) => Math.abs(p - d - x) < 0.6)), by = P.map((p) => p - xs[0]).sort((a, b) => Math.abs(a) - Math.abs(b)).find(all);
  return by === undefined || Math.abs(by) < 0.01 ? s : cleanStuds({ ...s, at: s.at.map((q) => ({ ...q, x: q.x - by })) }) || s;
}
/** How many studs stand at the places of studPlaces. */
export const studSum = (s, { xs, more }) => (more ? more.reduce((t, q) => t + (q.n || s.rows), 0) : xs.length * s.rows);
/** A place seen from a section whose u runs su of this one's, and its line sx. */
export const turnPlace = (q, sx, su) => ({ ...q, ...(q.k ? { k: sx * su * q.k } : {}), ...(q.u ? { u: su * q.u } : {}) });
/** The studs of a beam that became its mirror image, from the same end; null when they say nothing of left and right. */
export const mirrorStuds = (s, su) => (s?.mode === STUD_RIBS && su < 0 && s.at.some((q) => q.k || q.u) ? { ...s, at: s.at.map((q) => turnPlace(q, 1, su)) } : null);
export const usesRibStuds = (state) => state.members.some((m) => m.studs?.mode === STUD_RIBS);

/** "12 x 3000; 6 x 2500; 12" → zones, and back. null when it cannot be read. `read` turns a length into mm (feet and inches too). */
export function parseZones(text, read = Number) {
  const rows = String(text).split(';').map((q) => q.trim()).filter(Boolean).map((q) => { const m = /^(\d+)\s*(?:[x×@*]\s*(.+))?$/i.exec(q), len = m && m[2] ? read(m[2]) : 0; return m && Number.isFinite(len) ? { n: Number(m[1]), len } : null; });
  return rows.length && !rows.includes(null) ? rows : null;
}
export const zonesText = (zones, len = String) => (zones || []).map((z) => z.n + (z.len ? ' x ' + len(z.len) : '')).join('; ');

/** One stud's weight, kg: its shank and its head. */
export function studWeight(s) {
  const h = STUD_HEADS[s.d];
  return Math.PI / 4 * (s.d * s.d * (s.length - h.T) + h.D * h.D * h.T) * STEEL_DENSITY * 1e-9;
}

/** The rows' places across the flange; in ribs those of the fullest rib. */
export const studRows = (s) => (s.mode === STUD_RIBS ? ribRows(s) : Array.from({ length: s.rows }, (_, i) => (i - (s.rows - 1) / 2) * s.gage));
const ribRows = (s, all = false) => { const n = Math.max(...s.at.map((q) => q.n || s.rows)); return [...new Set(s.at.filter((q) => all || (q.n || s.rows) === n).flatMap((q) => studGroup(s, q).map((g) => r3(g.u))))].sort((a, b) => a - b); };

/** The places along a beam of length L: { xs, over: zones or ends that do not fit, made: the studs that come of it, asked: a count that does not divide by the rows }. In ribs also more: [{ n, k, u }] beside xs; from: where the steel starts on the member's line. */
export function studPlaces(s, L, from = 0) {
  if (s.mode === STUD_RIBS) { const xs = s.at.map((q) => r3(q.x - from)); return { xs, over: xs.some((x) => x < -0.5 || x > L + 0.5), uneven: false, more: s.at.map(({ x: _, ...q }) => q) }; }
  const a = s.e1, b = L - s.e2, xs = [], per = (n) => Math.ceil(n / s.rows - CROSS);
  let over = b < a - 0.5, uneven = false;
  if (over) return { xs, over, uneven };
  if (s.mode === 'uniform') for (let x = a; x <= b + 0.5 && xs.length < MAX_PLACES; x += s.spacing) xs.push(x);
  else if (s.mode === 'count') {
    const n = per(s.n);
    uneven = s.n % s.rows > 0;
    for (let i = 0; i < n; i++) xs.push(n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
  } else {
    let from = a;
    for (const z of s.zones) {
      const len = z.len || Math.max(0, b - from), n = per(z.n);
      if (z.n % s.rows) uneven = true;
      if (from + len > b + 0.5 || (n && len <= 0)) over = true;
      for (let i = 0; i < n; i++) { const x = from + len * (i + 0.5) / n; if (x <= b + 0.5) xs.push(x); }
      from += len;
    }
  }
  return { xs: xs.map(r3), over, uneven };
}

/**
 * The layout that puts a beam's studs at the places `xs` (sorted) of a piece of steel of length L: `s` as it was set out when that still says it,
 * else zones. For a beam that is cut or joined (edit-members.js), whose studs must not move. null when no layout says it. In ribs the same places, with what each has (more), from where that steel starts on its member's line;
 * a number that was given goes when some of them did: it was for the whole beam.
 */
export function studsAt(s, xs, L, more = null, from = 0) {
  if (!xs.length) return null;
  if (s.mode === STUD_RIBS) { const { want, ...rest } = s, at = xs.map((x, i) => ({ ...more[i], x: x + from })), sum = (l) => studSum(s, { more: l }); return cleanStuds({ ...rest, ...(want && sum(at) === sum(s.at) ? { want } : {}), at }); }
  const last = xs.length - 1, step = last ? (xs[last] - xs[0]) / last : 0, even = xs.every((x, i) => Math.abs(x - xs[0] - i * step) < 0.05);
  const { spacing, n: _n, zones: _z, ...rest } = s, ends = { e1: r3(xs[0]), e2: r3(Math.max(0, L - xs[last])) };
  let out = null;
  if (s.mode === 'uniform' && even && (!last || Math.abs(step - spacing) < 0.05)) out = { ...rest, spacing, ...ends };
  else if (s.mode !== 'zones' && even) out = { ...rest, mode: 'count', n: xs.length * s.rows, ...ends };
  else {   // zones: a run of equal spaces with half a space on each side; a stud with no room for that has a short zone of its own
    const Z = [], put = (a, b, n) => {
      const from = Z.length ? Z.at(-1).b : null, gap = from === null ? 0 : a - from;
      if (gap > 1e-6) Z.push({ a: from, b: a, n: 0 });
      Z.push({ a, b, n });
    };
    for (let i = 0; i <= last;) {
      const from = Z.length ? Z.at(-1).b : 0, p = i < last ? xs[i + 1] - xs[i] : 0;
      let k = 1;
      while (i + k <= last && Math.abs(xs[i + k] - xs[i] - k * p) < 0.05) k++;
      const room = (j) => (j > last ? L : xs[j] - 0.5) - xs[j - 1];   // on the right of the place before j
      while (k > 1 && p / 2 > room(i + k) + 1e-6) k--;
      const free = xs[i] - p / 2 - from;
      if (k > 1 && (Math.abs(free) < 0.08 || free >= (Z.length ? 1 : 0))) put(Math.abs(free) < 0.08 && Z.length ? from : xs[i] - p / 2, xs[i + k - 1] + p / 2, k);
      else {
        k = 1;
        let h = Math.min(xs[i] - from, i < last ? p / 2 : L - xs[i]);
        if (Z.length && xs[i] - from - h > 1e-6 && xs[i] - from - h < 1) h = xs[i] - from - 1;   // no zone is shorter than 1 mm
        put(xs[i] - h, xs[i] + h, 1);
      }
      i += k;
    }
    out = { ...rest, mode: 'zones', zones: Z.map((z) => ({ n: z.n * s.rows, len: z.b - z.a })), e1: Math.max(0, Z[0].a), e2: Math.max(0, L - Z.at(-1).b) };
  }
  out = cleanStuds(out);
  const got = out ? studPlaces(out, L).xs : [];
  return got.length === xs.length && got.every((x, i) => Math.abs(x - xs[i]) < 0.1) ? out : null;
}

/** Which way is up in a part's section: { axis: 'v'|'u', s: 1|-1 }. */
export function upOf(frame) {
  return Math.abs(frame.v[2]) >= Math.abs(frame.u[2]) - 1e-6 ? { axis: 'v', s: frame.v[2] < 0 ? -1 : 1 } : { axis: 'u', s: frame.u[2] < 0 ? -1 : 1 };
}

/** What the codes say of a layout on this section: [{ key, fills }]. xs: the places along the beam. */
export function studLimits(s, profile, xs) {
  const out = [], say = (key, fills) => out.push({ key: 'studs.warn.' + key, fills }), mm = (v) => String(Math.round(v * 10) / 10);
  const tf = profile.kind === 'RHS' ? profile.t : profile.tf, us = s.mode === STUD_RIBS ? ribRows(s, true) : studRows(s), overWeb = profile.kind === 'I' && us.every((u) => Math.abs(u) <= profile.tw / 2 + CROSS);
  if (s.d > 2.5 * tf + CROSS && !overWeb) say('thin', { d: s.d, max: mm(2.5 * tf), t: mm(tf) });
  // AWS has no exception for a stud over the web: a third of the diameter when it is welded straight to the steel, 2.5 times the thickness through a deck
  else if (s.slab !== 'solid' && s.where === 'field' && s.d > 2.5 * tf + CROSS) say('thin-deck', { d: s.d, max: mm(2.5 * tf), t: mm(tf) });
  else if (s.d > 3 * tf + CROSS) say('thin-web', { d: s.d, min: mm(s.d / 3), t: mm(tf) });
  if (s.d > 19 && s.slab !== 'solid') say('large', { d: s.d });
  if (s.length < 4 * s.d) say('short', { length: mm(s.length), min: 4 * s.d });
  const w = profile.width, edge = w / 2 - Math.max(...us.map(Math.abs)) - s.d / 2;
  if (edge < s.d + 3 - CROSS) say('edge', { e: mm(edge), min: s.d + 3 });
  if (s.rows > 1 && s.gage < 4 * s.d) say('across', { s: mm(s.gage), min: 4 * s.d });
  const k = s.slab === 'perp' ? 4 : 6, gaps = xs.slice(1).map((x, i) => x - xs[i]), low = Math.min(...gaps), high = Math.max(...gaps);
  if (gaps.length && low < k * s.d - 0.05) say('close', { s: mm(low), min: k * s.d, k });
  if (gaps.length && high > 900.05 && s.mode !== STUD_RIBS) say('far', { s: mm(high) });
  return out;
}

const inLoop = (loop, x, y) => { let on = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) { const [a, b] = loop[i], [c, d] = loop[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
/** Is any of the stud (its shank, up to the top) inside part q? Holes in a tube count as tube. */
function meets(q, foot, up, s) {
  const loop = q.profile.loops?.[0], r = s.d / 2, steps = Math.ceil(s.length / 5);
  for (let i = 0; i <= steps; i++) {
    const h = 0.5 + (s.length - 0.5) * i / steps, p = toLocal(q.frame, foot.map((v, k) => v + up[k] * h), q.voff || 0);
    if (p.x < -r || p.x > q.length + r) continue;
    const near = (a, b) => (loop ? inLoop(loop, a, b) : Math.abs(a) < q.profile.width / 2 && Math.abs(b) < q.profile.depth / 2);
    const w = q.profile.width / 2 + r, d = q.profile.depth / 2 + r;
    if (Math.abs(p.u) > w || Math.abs(p.v) > d) continue;
    if (q.outline) { if (inLoop(q.outline.pts, p.x, p.u)) return true; continue; }
    if (q.profile.kind === 'PL' || [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => near(p.u + a, p.v + b))) return true;
  }
  return false;
}

const boxOf = (p) => {
  const a = toWorld(p.frame, 0, 0, 0, p.voff || 0), b = toWorld(p.frame, p.length, 0, 0, p.voff || 0), R = Math.hypot(p.profile.width, p.profile.depth) / 2;
  return [0, 1, 2].map((i) => [Math.min(a[i], b[i]) - R, Math.max(a[i], b[i]) + R]);
};

/**
 * The studs of a built model: { studs: Map, problems }. `specs`: [[part, member.studs, where its steel starts on the member's line]]. Every part with something on the flange (a splice or a
 * moment plate, a column standing on the beam, bolts, a cope, a slanted end) is looked at.
 */
export function buildStuds(specs, parts) {
  const studs = new Map(), problems = [];
  if (!specs.length) return { studs, problems };
  // the parts by where they are in plan, so a floor of beams does not look at every part of the building for every stud
  const CELL = 3000, cells = new Map(), boxes = new Map(), key = (i, j) => i + ',' + j, span = (B, fn) => { for (let i = Math.floor(B[0][0] / CELL); i <= Math.floor(B[0][1] / CELL); i++) for (let j = Math.floor(B[1][0] / CELL); j <= Math.floor(B[1][1] / CELL); j++) fn(key(i, j)); };
  for (const p of parts) { const B = boxOf(p); boxes.set(p, B); span(B, (k) => { const c = cells.get(k); if (c) c.push(p); else cells.set(k, [p]); }); }
  for (const [part, s, from = 0] of specs) {
    const up = upOf(part.frame), P = part.profile, say = (key, fills, hard = false) => problems.push({ ref: part.member, text: t('studs.warn.' + key, fills), hard });
    if (part.attachTo) { say('attached', {}, true); continue; }   // the studs are the main part's, in every list and drawing
    if (!STUD_KINDS.includes(P.kind)) { say('kind', { profile: part.profileName }, true); continue; }
    if (up.axis !== 'v' || Math.abs(part.frame.v[2]) < 0.5) { say('no-top', {}, true); continue; }
    const { xs, over, uneven, more } = studPlaces(s, part.length, from), side = up.s, h2 = P.depth / 2, us = studRows(s), face = side > 0 ? 'top' : 'bottom', r = s.d / 2;
    if (!xs.length) { say('no-room', {}, true); continue; }
    if (over && !more) say('over', {});
    if (uneven) say('uneven', { rows: s.rows, n: xs.length * s.rows });
    for (const w of studLimits(s, P, xs)) problems.push({ ref: part.member, text: t(w.key, w.fills), hard: false });
    const B = boxes.get(part).map(([a, b]) => [a - s.length, b + s.length]), near = new Set();
    span(B, (k) => { for (const q of cells.get(k) || []) if (q !== part && boxes.get(q).every(([a, b], i) => a <= B[i][1] && b >= B[i][0])) near.add(q); });
    const nv = part.frame.v.map((v) => v * side), holes = part.holes.filter((h) => h.face === face || (P.kind === 'RHS' && h.face === 'plate')), copes = part.cuts.filter((c) => c.kind === 'cope' && c.side === face);
    // of those, the ones that stand over the flange at all, and from where to where along it and across: looked at once for a beam, not for each stud
    const above = [...near].map((q) => {
      const o = q.outline?.pts, w = q.profile.width / 2, d = q.profile.depth / 2, xq = o ? o.map((p) => p[0]) : [0, q.length], uq = o ? o.map((p) => p[1]) : [-w, w], bulge = o ? Math.max(0, ...o.map((p, i) => Math.abs(p[2] || 0) * Math.hypot(p[0] - o[(i + 1) % o.length][0], p[1] - o[(i + 1) % o.length][1]) / 2)) : 0, ends = (l) => [Math.min(...l) - bulge, Math.max(...l) + bulge], c = [];
      for (const a of ends(xq)) for (const b of ends(uq)) for (const e of [-d, d]) c.push(toLocal(part.frame, toWorld(q.frame, a, b, e, q.voff || 0), part.voff || 0));
      const lim = (f) => [Math.min(...c.map(f)) - 2 * r, Math.max(...c.map(f)) + 2 * r];
      return { q, x: lim((p) => p.x), u: lim((p) => p.u), v: lim((p) => p.v * side) };
    }).filter((b) => b.v[1] - 2 * r > h2 - r - 0.5 && b.v[0] < h2 + s.length);
    const blocked = (x, u) => {
      const v = side * h2;
      if (x - r < endX(part, 'start', u, v) - 0.05 || x + r > endX(part, 'end', u, v) + 0.05) return 'end';
      if (copes.some((c) => (c.end === 'start' ? x - r < c.length : x + r > part.length - c.length))) return 'end';
      if (Math.abs(u) + r > P.width / 2 + CROSS) return 'edge';
      if (holes.some((h) => Math.hypot(h.x - x, h.y - u) < h.d + (h.slot?.run || 0) / 2 + r)) return 'hole';   // the bolt's head or nut is about as wide again as its hole
      const foot = toWorld(part.frame, x, u, v, part.voff || 0);
      for (const b of above) if (x > b.x[0] && x < b.x[1] && u > b.u[0] && u < b.u[1] && meets(b.q, foot, nv, s)) return 'part';
      return null;
    };
    const at = [], hits = {}, ribs = more && xs.map(() => 0);
    let off = 0;
    for (const [x, u, i] of more ? xs.flatMap((x, i) => studGroup(s, more[i]).map((g) => [r3(x + g.dx), r3(g.u), i])) : xs.flatMap((x) => us.map((u) => [x, u]))) { const why = blocked(x, u); if (why) hits[why] = (hits[why] || 0) + 1; if (why && s.clear) off++; else { at.push({ x, u }); if (ribs) ribs[i]++; } }
    const n = Object.values(hits).reduce((a, b) => a + b, 0);
    if (n) say(s.clear ? 'left-out' : 'hits', { n, why: Object.keys(hits).map((k) => t('studs.hit.' + k)).join(', ') });
    if (at.length) studs.set(part.id, { spec: s, member: part.member, phase: part.phase || 1, side, at, off, hits, weight: studWeight(s), ...(ribs ? { ribs } : {}) });
  }
  return { studs, problems };
}

/** The studs of plates cast into concrete (conn-embed.js), beside the beams' in the same map, so every list, sheet and file has them. */
export function embedStuds(parts, studs) { for (const p of parts) if (p.embed) studs.set(p.id, { spec: p.embed.spec, member: null, conn: p.conn, phase: p.phase || 1, side: p.embed.side, at: p.embed.at, off: 0, hits: {}, weight: studWeight(p.embed.spec) }); }

/** Where a stud stands in the model: { foot, up (away from the flange) }. */
export function studPoint(part, q, a) {
  return { foot: toWorld(part.frame, a.x, a.u, q.side * part.profile.depth / 2, part.voff || 0), up: part.frame.v.map((v) => v * q.side) };
}
/** The studs that belong to the shop assembly of a part, or null. */
export const shopStuds = (built, id) => { const q = built.studs?.get(id); return q && q.spec.where === 'shop' ? q : null; };

/** The studs by size, for the lists: [{ d, length, where, count, weight }]. `keep`: which entries. */
export function studList(built, keep = () => true) {
  const m = new Map();
  for (const q of built.studs?.values() || []) {
    if (!keep(q)) continue;
    const k = [q.spec.where, q.spec.d, q.spec.length].join('|');
    if (!m.has(k)) m.set(k, { d: q.spec.d, length: q.spec.length, where: q.spec.where, count: 0, weight: 0 });
    const row = m.get(k); row.count += q.at.length; row.weight += q.at.length * q.weight;
  }
  return [...m.values()].sort((a, b) => (a.where < b.where ? 1 : a.where > b.where ? -1 : 0) || a.d - b.d || a.length - b.length);
}

/** "24 studs Ø19 x 125 in 2 rows 100 apart, shop welded" */
export function studNote(q) {
  const s = q.spec;
  if (q.conn) {   // cast in: rows one above another, and side by side
    const step = (k) => { const v = [...new Set(q.at.map((a) => Math.round(a[k] * 10) / 10))].sort((a, b) => a - b); return { n: v.length, by: v.length > 1 ? v[1] - v[0] : 0 }; }, up = step('x'), side = step('u'), kind = (up.n > 1 ? '.up' : '') + (side.n > 1 ? '.side' : '');
    if (kind) return t('embed.note.studs' + kind, { n: q.at.length, d: sizeText(s.d), length: lenText(s.length), rows: up.n, pitch: lenText(up.by), cols: side.n, gage: lenText(side.by) });
  }
  return t((q.conn ? 'embed.note.studs' : 'studs.note') + (s.rows > 1 ? '.rows' : ''), { n: q.at.length, d: sizeText(s.d), length: lenText(s.length), rows: s.rows, gage: lenText(s.gage), where: t('studs.where.' + s.where) });
}
/** A camber on a sheet or in a list: to the 0.1 mm the marks tell apart (marks.js), so two marks never read the same; to 1/16 in with the other lengths in feet and inches. */
export const camberText = (c) => (dimStyle().units === 'ftin' ? lenText(c) : String(Math.round(c * 10) / 10));
/** What the shop is told of a beam's camber. Only a mill's section has a natural one to turn up: not a cold-formed one, nor a plate. */
export const camberNote = (part) => t(isBent(part.profile) || part.profile.kind === 'PL' ? 'camber.note.formed' : 'camber.note', { c: camberText(part.camber.c) });

/** On the framing plan, after the beam's mark: how many studs in brackets, and the camber. '' when it has neither. */
export function planWords(built, part) {
  const q = built.studs?.get(part.id);
  return (q ? ' [' + q.at.length + ']' : '') + (part.camber ? ' ' + t('camber.short', { c: camberText(part.camber.c) }) : '');
}

/**
 * The camber's sketch: the straight line between the ends dashed, the beam bent up over it, the rise dimensioned at mid-length. draw = { P, T } of a
 * sheet, (x, y) the left end of the line, w its width (paper mm). `down`: the beam is drawn with its lower side up, so the sketch bends down. Not to scale.
 */
export function drawCamber({ P, T }, x, y, w, part) {
  const up = part.camber.axis === 'v' && part.camber.s < 0 ? -1 : 1, h = up * 4, at = (k) => [x + w * k, y + 4 * h * k * (1 - k)], thin = { w: 0.18 };
  P([[x, y], [x + w, y]], { w: 0.18, dash: [3, 1.5] });
  P(Array.from({ length: 17 }, (_, i) => at(i / 16)), { w: 0.5 });
  for (const k of [0, 1]) P([[x + w * k, y - 1.2], [x + w * k, y + 1.2]], thin);
  P([[x + w / 2, y], [x + w / 2, y + h]], thin);
  for (const [b, sg] of [[y, up], [y + h, -up]]) P([[x + w / 2, b], [x + w / 2 - 0.5, b + sg * 1.3], [x + w / 2 + 0.5, b + sg * 1.3]], { w: 0.18, closed: true, fill: true });
  T(t('camber.short', { c: camberText(part.camber.c) }), x + w / 2, y + (up > 0 ? -3.4 : 1.4), 2.2, { bold: true, align: 'center' });
  T(t('camber.title'), x, y + (up > 0 ? 6 : 5), 2.2, { bold: true });
}
