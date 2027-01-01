/* SPDX-License-Identifier: Apache-2.0 */
/**
 * profiles.js — steel profile catalogs and parametric section shapes. No DOM.
 *
 * The catalog is the canonical section table shapes/sections.js (a byte-identical copy of lib/shapes/sections.js, kept in
 * step by tools/shapes/sync.mjs; 0.5 MQ.3): every size copied from a published table and cross-checked row by row
 * (bin/test-shapes.mjs, and bin/test-detailcraft.mjs for the catalog here). Its header says which table each family comes
 * from and how each is drawn:
 *   AISC — "AISC Shapes Database v16.0": W, S, C, equal-leg L, HSS (rectangular, square, round) and Pipe, US units.
 *   AISC Manual, 16th ed. — MC, M, HP and the tees WT, MT, ST, US units.
 *   AISI — Cold-Formed Steel Design Manual, 2002: C with lips, studs, tracks, Z with and without lips, US units.
 *   EN   — EN 10365:2017: IPE, HEA, HEB, UPN, mm.
 *   UK   — the Blue Book: UB, UC, PFC, EA, UEA, SHS, RHS, CHS (hot finished), CFSHS, CFRHS, CFCHS (cold formed), mm.
 * A tee (kind T) has its flange on top and its stem down the middle. A cold-formed channel (LC) has its web at −u like a rolled
 * one and a Z its web in the middle; both carry one thickness t (as tw and tf too), a lip c (0 = none) and an inside bend radius ri.
 * Angles carry b (the leg along u) and, when the legs differ, h (the leg along v): members, holes, IFC and NC files use both.
 * The 45 sizes DetailCraft listed before the shared table (LEGACY below) resolve exactly as they did. A model saved before
 * a size joined the catalog may carry a custom profile of that name: it still opens, and the model's own profile wins.
 * Plates (PL<t>x<w>) are parametric: any thickness and width. Users can add custom parametric profiles.
 *
 * Model units are millimeters. Sections live in the (u, v) plane: v is "up" (the depth), u across.
 * Every outline is centered on its bounding box.
 */

import { t } from './i18n.js';
import { wallOf } from './slot.js';
import { sectionRows, findSection, outline as rowOutline, exactArea, bbox, shoelace, loopLength, STEEL_DENSITY } from './shapes/sections.js';
import { readDouble, DOUBLE_RE } from './double-angle.js';   // two angles back to back: '2L4x4x3/8x3/8'

/** A section's outline (shapes/sections.js); a double angle has its own. */
export const outline = (p, seg) => (p.kind === '2L' ? p.loops : rowOutline(p, seg));
export { exactArea, bbox, shoelace, loopLength, STEEL_DENSITY };

export const SOURCES = {
  aisc: 'AISC Shapes Database v16.0',   // i18n-ignore (a published table's title)
  aiscm: 'AISC Steel Construction Manual, 16th ed.',   // i18n-ignore (a published table's title)
  aisi: 'AISI Cold-Formed Steel Design Manual, 2002',   // i18n-ignore (a published table's title)
  en: 'EN 10365:2017',
  uk: 'Steel for Life Blue Book (UK)',   // i18n-ignore (a published table's title)
  get param() { return t('prof.source.param'); },
  get custom() { return t('prof.source.custom'); },
};

/** The catalog before the shared table (0.4): these names always mean the catalog size, never a model's custom profile. */
const LEGACY = new Set(['W8X10', 'W8X31', 'W10X33', 'W10X49', 'W12X26', 'W12X40', 'W12X50', 'W14X22', 'W14X30', 'W14X90', 'W16X26',
  'W16X31', 'W18X35', 'W21X44', 'W24X55', 'C8X11.5', 'C10X15.3', 'C12X20.7', 'L3X3X1/4', 'L4X4X3/8', 'L4X4X1/2', 'L5X5X1/2',
  'L6X6X1/2', 'HSS4X4X1/4', 'HSS6X4X1/4', 'HSS6X6X1/4', 'HSS8X8X3/8', 'HSS8X8X1/2', 'HSS4.500X0.237', 'HSS6.625X0.280', 'IPE100',
  'IPE160', 'IPE200', 'IPE240', 'IPE300', 'IPE360', 'IPE400', 'HEA160', 'HEA200', 'HEA240', 'HEA300', 'HEB160', 'HEB200', 'HEB240',
  'HEB300']);
export const isLegacyName = (name) => LEGACY.has(String(name).trim().toUpperCase());

function build() {
  const out = new Map();
  for (const p of sectionRows()) out.set(p.name.toUpperCase(), p);
  return out;
}

export const CATALOG = build();

const NAMES_BY_FAMILY = new Map();   // the picker is rebuilt on every selection: 3,137 sizes, so do not walk them per family each time
for (const p of CATALOG.values()) { if (!NAMES_BY_FAMILY.has(p.family)) NAMES_BY_FAMILY.set(p.family, []); NAMES_BY_FAMILY.get(p.family).push(p.name); }

/** Catalog groups for pickers: [{label, source, names[]}] in a sensible order. */
export function catalogGroups(custom = []) {
  const groups = [
    [t('prof.group.w'), 'W'], [t('prof.group.c'), 'C'], [t('prof.group.l'), 'L'], ['HSS', 'HSS'],
    ['IPE', 'IPE'], ['HEA', 'HEA'], ['HEB', 'HEB'],
    [t('prof.group.s'), 'S'], [t('prof.group.pipe'), 'Pipe'], ['UPN', 'UPN'],
    [t('prof.group.mc'), 'MC'], [t('prof.group.m'), 'M'], [t('prof.group.hp'), 'HP'],
    [t('prof.group.wt'), 'WT'], [t('prof.group.mt'), 'MT'], [t('prof.group.st'), 'ST'],
    [t('prof.group.cs'), 'CS'], [t('prof.group.stud'), 'STUD'], [t('prof.group.track'), 'TRACK'], [t('prof.group.zs'), 'ZS'], [t('prof.group.zu'), 'ZU'],
    ...['UB', 'UC', 'PFC', 'EA', 'UEA', 'SHS', 'RHS', 'CHS', 'CFSHS', 'CFRHS', 'CFCHS'].map((f) => [f, f]),
  ].map(([label, fam]) => {
    const names = NAMES_BY_FAMILY.get(fam);
    const src = CATALOG.get(names[0].toUpperCase()).source;
    return { label, source: SOURCES[src], names };
  });
  if (custom.length) groups.push({ label: t('prof.group.custom'), source: SOURCES.custom, names: custom.map((c) => c.name) });
  return groups;
}

const PL_RE = /^PL\s*(\d+(?:\.\d+)?)\s*[xX*]\s*(\d+(?:\.\d+)?)$/;
/** The largest thickness and width of a plate. */
export const PL_MAX_T = 500, PL_MAX_W = 5000;
/** "PL20x200" = 20 mm thick, 200 mm wide. */
export function plateName(t, w) { return 'PL' + num(t) + 'x' + num(w); }
const num = (v) => String(Number(Number(v).toFixed(2)));
/** The sizes in a plate's name that no plate has, by a connection's names for them: { tp, width }; empty when both are fine or the name is no plate's. */
export function badPlateSizes(name) {
  const m = typeof name === 'string' && name.trim().match(/^PL\s*(-?\d+(?:\.\d+)?)\s*[xX*]\s*(-?\d+(?:\.\d+)?)$/), out = {};   // a typed size can be under 0
  if (m && !(m[1] > 0 && m[1] <= PL_MAX_T)) out.tp = Number(m[1]);
  if (m && !(m[2] > 0 && m[2] <= PL_MAX_W)) out.width = Number(m[2]);
  return out;
}

export const CUSTOM_KINDS = {
  I: ['d', 'bf', 'tw', 'tf', 'r'],
  C: ['d', 'bf', 'tw', 'tf'],
  L: ['b', 't'],
  RHS: ['h', 'b', 't'],
  CHS: ['D', 't'],
  FLAT: ['b', 't'],
  T: ['d', 'bf', 'tw', 'tf', 'r'],
  LC: ['d', 'bf', 'c', 't', 'ri'],
  Z: ['d', 'bf', 'c', 'lipA', 't', 'ri'],
};
/** Sizes that may be 0: no fillet, no lip, a sharp bend. */
export const ZERO_OK = new Set(['r', 'c', 'ri']);
/** The two open sections bent from one strip (a lipped channel and a Z). */
export const isBent = (p) => p?.kind === 'LC' || p?.kind === 'Z';
/** The box of each size in the Custom profile form (a language key), and the largest size (mm). */
export const DIM_BOX = { d: 'app.dim.depth', bf: 'app.dim.flange-width', tw: 'app.dim.web', tf: 'app.dim.flange', r: 'app.dim.fillet', b: 'app.dim.width', t: 'app.dim.thickness', h: 'app.dim.height', D: 'app.dim.diameter', c: 'app.dim.lip', ri: 'app.dim.bend', lipA: 'app.dim.lip-angle' };
const DIM_MAX = 5000;
/** Why `v` cannot be size `k` of a custom profile, by the name of its box; null when it can. Those of ZERO_OK can be 0. */
function dimError(k, v) {
  const name = t(DIM_BOX[k]), hi = DIM_MAX;
  if (ZERO_OK.has(k)) return v >= 0 && v <= hi ? null : t('rc.err.range', { name, lo: 0, hi });
  if (!(v > 0)) return t('prof.err.size', { name });
  return v <= hi ? null : t('prof.err.size-max', { name, hi });
}

/**
 * Checks a custom profile definition (untrusted: from a file or a form). Returns { ok, profile | error }.
 * `saved`: it comes from a model file, which may predate a catalog size of that name (allowed unless it is a LEGACY name).
 */
export function cleanCustom(c, { saved = false } = {}) {
  if (!c || typeof c !== 'object') return { ok: false, error: t('prof.err.not-profile') };
  const name = String(c.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40);
  if (!name) return { ok: false, error: t('prof.err.name') };
  if ((CATALOG.has(name.toUpperCase()) && (!saved || LEGACY.has(name.toUpperCase()))) || PL_RE.test(name) || (!saved && DOUBLE_RE.test(name))) return { ok: false, error: t('prof.err.catalog-name', { name }) };
  const kind = String(c.kind || '');
  if (!CUSTOM_KINDS[kind]) return { ok: false, error: t('prof.err.shape', { kind }) };
  const p = { name, kind, family: 'custom', source: 'custom' };
  for (const k of CUSTOM_KINDS[kind]) {
    const v = Number(c[k]);
    const error = dimError(k, v);
    if (error) return { ok: false, error };
    p[k] = v;
  }
  if (kind === 'T') {
    if (p.tw >= p.bf || p.tf >= p.d) return { ok: false, error: t('prof.err.web-flanges') };
    if (p.tw / 2 + p.r > p.bf / 2) return { ok: false, error: t('prof.err.fillet-flange') };
    if (p.tf + p.r >= p.d) return { ok: false, error: t('prof.err.fillet-depth') };
  }
  if (kind === 'LC' || kind === 'Z') {   // each flat must be longer than the bends at its ends take of it
    if (kind === 'Z' && !(p.lipA >= 30 && p.lipA <= 90)) return { ok: false, error: t('prof.err.lip-angle') };
    const bend = p.ri + p.t, a = (kind === 'Z' ? p.lipA : 90) * Math.PI / 180, turn = Math.tan(a / 2);
    if (p.d <= 2 * bend || p.bf <= bend * (p.c > 0 ? 1 + turn : 1)) return { ok: false, error: t('prof.err.bend') };
    if (p.c > 0 && p.c <= bend * turn) return { ok: false, error: t('prof.err.lip-short') };
    if ((kind === 'LC' ? 2 * p.c : p.c * Math.sin(a) + p.t) >= p.d) return { ok: false, error: t('prof.err.lip-long') };
    p.tw = p.tf = p.t;
  }
  if (kind === 'I' || kind === 'C') {
    if (p.tw >= p.bf || 2 * p.tf >= p.d) return { ok: false, error: t('prof.err.web-flanges') };
    if (kind === 'I' && p.tw / 2 + p.r > p.bf / 2) return { ok: false, error: t('prof.err.fillet-flange') };
    if (kind === 'I' && 2 * (p.tf + p.r) >= p.d) return { ok: false, error: t('prof.err.fillet-depth') };
  }
  const dn = Number(c.density);   // 0.8 round 3: a profile of another material (a placed timber panel, EG.6) says its density in kg/m³
  if (c.density !== undefined && Number.isFinite(dn) && dn >= 100 && dn <= 8000) p.density = dn;
  if (saved && Number.isInteger(c.rev) && c.rev > 0) p.rev = c.rev;   // sizesSaid, below
  if (kind === 'L' && p.t >= p.b) return { ok: false, error: t('prof.err.leg') };
  if (kind === 'RHS') { if (2 * p.t >= Math.min(p.h, p.b)) return { ok: false, error: t('prof.err.wall') }; p.ro = 2 * p.t; p.ri = p.t; }
  if (kind === 'CHS' && 2 * p.t >= p.D) return { ok: false, error: t('prof.err.wall') };
  return { ok: true, profile: p };
}

/** My profiles (kept in the browser for every new model): an untrusted stored list -> the valid, distinct entries, at most 200. */
export function cleanLibrary(raw) {
  const out = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const r = cleanCustom(c);
    if (r.ok && !out.some((x) => x.name.toUpperCase() === r.profile.name.toUpperCase())) out.push(r.profile);
    if (out.length >= 200) break;
  }
  return out;
}

const DIMS = ['d', 'bf', 'tw', 'tf', 'r', 'b', 't', 'h', 'D'];   // this order is in what was issued
const sizesOf = (p) => [...DIMS, ...(isBent(p) ? ['c', 'lipA', 'ri'] : [])].map((k) => p[k] ?? 0);
/** Two custom profiles of one shape and the same sizes, whatever they are called. */
export const sameSizes = (a, b) => a.kind === b.kind && String(sizesOf(a)) === String(sizesOf(b));
/** The same profile altogether: its name, its sizes and what it is made of. */
export const sameProfile = (a, b) => a.name.toUpperCase() === b.name.toUpperCase() && sameSizes(a, b) && (a.density || 0) === (b.density || 0);
/**
 * What the print of a part (marks.js, drawings.js partPrints) says of its profile besides the name: nothing for a catalog size, a plate or a
 * custom profile that is as it came, so what was issued stays as it was; the sizes of one that has a `rev`. The model counts there how often a
 * profile was changed, and starts at 1 for one added once drawings were issued (Tx.updateProfile, Tx.addProfile): from then on the name alone does
 * not tell which sizes were drawn.
 */
export const sizesSaid = (p) => (p.rev ? [{ sizes: sizesOf(p) }] : []);

/** Resolves a profile name against the catalog, plates and the model's custom profiles. Null if unknown. */
export function getProfile(name, custom = []) {
  if (typeof name !== 'string') return null;
  const key = name.trim().toUpperCase();
  const own = LEGACY.has(key) ? null : custom.find((x) => x.name.toUpperCase() === key);   // a model's own profile of a newer catalog name
  const cat = own ? null : CATALOG.get(key);
  if (cat) return withDerived(cat);
  const m = name.trim().match(PL_RE);
  if (m) {
    const t = Number(m[1]), w = Number(m[2]);
    if (t > 0 && w > 0 && t <= PL_MAX_T && w <= PL_MAX_W) return withDerived({ name: plateName(t, w), family: 'PL', kind: 'PL', source: 'param', t, b: w });
    return null;
  }
  if (!own && DOUBLE_RE.test(name)) {
    if (!DOUBLES.has(key)) { const d = readDouble(name, (n) => { const q = findSection(n); return q && withDerived(CATALOG.get(q.name.toUpperCase())); }); DOUBLES.set(key, d && Object.freeze(d)); }
    const d = DOUBLES.get(key);
    if (d) return withDerived(d);
  }
  const c = custom.find((x) => x.name.toUpperCase() === key);
  if (c) {
    const k = c.kind === 'FLAT' ? { ...c, kind: 'PL' } : c;
    return withDerived(k);
  }
  const alias = findSection(name);   // the way a UK size is written on drawings: "305x165x40 UB", "L100x100x10"
  return alias ? withDerived(CATALOG.get(alias.name.toUpperCase())) : null;
}

const derived = new WeakMap(), DOUBLES = new Map();   // name → the double angle, or null
function withDerived(p) {
  if (derived.has(p)) return derived.get(p);
  const q = { ...p };
  q.loops = outline(q);
  if (q.kind !== '2L') q.area = exactArea(q);
  const rho = q.density || STEEL_DENSITY;
  q.mass = q.massPub ?? q.area * 1e-6 * rho;        // kg/m: published where there is one
  q.massFrom = q.massPub !== undefined ? SOURCES[q.source] : 'Area × ' + rho + ' kg/m³';
  const bb = bbox(q.loops[0]);
  q.width = bb.w; q.depth = bb.h;
  q.perimeter = loopLength(q.loops[0]);
  q.label = q.name;
  Object.freeze(q);
  if (Object.isFrozen(p)) derived.set(p, q);
  return q;
}

/** Is this name one of the sections that came with file version 6 (model.js): a tee, a cold-formed shape, or a size of the AISC Manual's MC, M and HP? The model's own profile wins, as in getProfile. */
export function newSection(name, custom = []) {
  const p = getProfile(name, custom);
  return !!p && (p.kind === 'T' || isBent(p) || p.source === 'aiscm' || p.source === 'aisi');
}

/** Which hole faces a profile has (see geom.js holeFrame). */
export function holeFaces(p) {
  if (!p) return [];
  if (p.kind === 'I' || p.kind === 'C' || isBent(p)) return ['web', 'top', 'bottom'];
  if (p.kind === 'T') return ['web', 'top'];                                        // web = the stem, top = the flange
  if (p.kind === 'RHS' || p.kind === 'CHS') return ['web', 'top', 'bottom'];   // a round tube as a square one: web = across u through both walls, top / bottom = one wall
  if (p.kind === 'L') return ['web', 'bottom'];                                   // an angle's legs: web = the leg along v (the elevation's), bottom = the leg along u
  if (p.kind === 'PL') return ['plate'];
  return [];
}

/**
 * Is this hole where the section has no steel: a face it does not have (a bottom flange hole left on a beam that became a tee), the side of a Z a
 * flange does not reach, or wholly past the side of its face? `shaped`: a plate with its own outline, whose sides are not the section's.
 */
export function missesSteel(p, h, shaped = false) {
  if (!holeFaces(p).includes(h.face)) return true;
  const r = h.d / 2 + (h.slot ? h.slot.run / 2 * Math.abs(Math.sin(h.slot.a * Math.PI / 180)) : 0), half = (h.face === 'web' ? p.depth : h.face === 'plate' ? p.b : p.width) / 2;
  if (!shaped && Math.abs(h.y) - r >= half) return true;
  return p.kind === 'Z' && h.face !== 'web' && (h.face === 'top' ? h.y : -h.y) > p.tw / 2;   // a Z's top flange is at -u, its bottom one at +u
}

/**
 * The long lines inside a tee's, a cold-formed channel's or a Z's outline, for the drawings: [{ at, hidden, side? }]. view 'front' (seen from −u,
 * the web as it is drawn everywhere): heights v; 'top' (from +v) and 'bottom' (from −v): places u. side: the flange the line belongs to, whose
 * cope takes it. Other kinds: [] (each drawing has its own rule for them).
 */
export function edgeLines(p, view) {
  if (p.kind !== 'T' && !isBent(p)) return [];
  const h = p.depth / 2, w = p.width / 2, t = p.tw / 2;
  if (p.kind === 'T') return view === 'front' ? [{ at: h - p.tf, hidden: false, side: 'top' }] : [-t, t].map((at) => ({ at, hidden: view === 'top' }));   // the stem is seen from below only
  if (p.kind === 'LC') return view === 'front' ? [{ at: h - p.t, hidden: true, side: 'top' }, { at: -h + p.t, hidden: true, side: 'bottom' }] : [{ at: -w + p.t, hidden: true }];   // its back covers the rest
  // a Z: its top flange (at −u) and the lip that hangs from it are in front of the web, the bottom one behind
  const lip = p.c > 0 ? p.c * Math.sin((p.lipA ?? 90) * Math.PI / 180) : p.t, near = view === 'top' ? 1 : -1;
  return view === 'front' ? [{ at: h - lip, hidden: false, side: 'top' }, { at: -h + p.t, hidden: true, side: 'bottom' }] : [{ at: near * t, hidden: false }, { at: -near * t, hidden: true }];
}

/** Thickness a hole on a face goes through. */
export function faceThickness(p, face) {
  if (p.kind === 'PL' || p.kind === 'L') return p.t;                // an angle's legs (connection holes only: 'bottom' = the leg along u, 'web' = along v)
  if (face === 'web') return p.kind === 'RHS' ? p.b : p.tw;
  if (p.kind === 'RHS' || p.kind === 'CHS') return p.t;
  return p.tf;
}

/**
 * Where a hole goes through its section, for everything that makes it (the IFC file, the KISS file, the 3D view):
 *   u, v   the middle of the steel it goes through, on the section (v without the part's voff)
 *   axis   'u' or 'v', the way it is drilled
 *   t      how far it runs from the first face to the last: a hole through both walls of a tube takes the room between them too
 *   steel  how much steel the drill meets: both walls of that tube, without the room
 * A round tube's wall curves away under the hole, so there t is a little more than the wall: the hole's edge is through as well.
 */
export function holeSpot(p, h) {
  const one = wallOf(p, h), tube = p.kind === 'RHS' || p.kind === 'CHS';
  if (h.face === 'plate') return { u: h.y, v: 0, axis: 'v', t: p.t, steel: p.t };
  const t = one ? one.t : p.kind === 'CHS' && h.face === 'web' ? p.D : faceThickness(p, h.face);
  if (h.face === 'web') return { u: one ? one.u : p.kind === 'C' || p.kind === 'LC' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0, v: h.y, axis: 'u', t, steel: tube && !one ? 2 * p.t : t };   // a channel's web and an angle's leg are at -u
  const sg = h.face === 'top' ? 1 : -1;
  if (p.kind === 'CHS') {
    const R = p.D / 2, r = h.d / 2 + (h.slot ? h.slot.run / 2 * Math.abs(Math.sin(h.slot.a * Math.PI / 180)) : 0), at = (rad, u) => Math.sqrt(Math.max(0, rad * rad - u * u));
    const out = at(R, Math.max(0, Math.abs(h.y) - r)), inn = at(R - p.t, Math.abs(h.y) + r);
    return { u: h.y, v: sg * (out + inn) / 2, axis: 'v', t: out - inn, steel: t };
  }
  return { u: h.y, v: sg * (p.depth / 2 - t / 2), axis: 'v', t, steel: t };
}

/** Profile summary in published units for the properties panel. */
export function describe(p) {
  const KIND = { I: 'i', C: 'c', L: 'l', RHS: 'rhs', CHS: 'chs', PL: 'pl', T: 't', '2L': 'double', LC: 'lc', Z: 'z' };
  const L = (k) => t('prof.row.' + k);
  const rows = [[L('shape'), KIND[p.kind] ? t('prof.kind.' + KIND[p.kind]) : p.kind]];
  const mm = (v) => Number(v.toFixed(1)) + ' mm';
  if (isBent(p)) {
    rows.push([L('depth'), mm(p.d)], [L('flange-width'), mm(p.bf)], [L('lip'), p.c > 0 ? mm(p.c) + (p.kind === 'Z' ? ' · ' + num(p.lipA) + '°' : '') : '—'],
      [L('thickness'), Number(p.t.toFixed(2)) + ' mm'], [L('bend'), mm(p.ri)]);
  }
  if (p.kind === 'I' || p.kind === 'C' || p.kind === 'T') rows.push([L('depth'), mm(p.d)], [L('flange-width'), mm(p.bf)], [L(p.kind === 'T' ? 'stem' : 'web'), mm(p.tw)], [L('flange'), mm(p.tf)]);
  if (p.kind === 'I' || p.kind === 'T') rows.push([L('fillet'), mm(p.r) + (p.source === 'aisc' || p.family === 'WT' ? ' (kdes − tf)' : p.source === 'aiscm' && p.r > 0 ? ' (h/tw)' : '')]);   // i18n-ignore (symbols)
  if (p.kind === 'L') rows.push([L('legs'), mm(p.h ?? p.b) + ' × ' + mm(p.b)], [L('thickness'), mm(p.t)]);
  if (p.kind === '2L') rows.push([L('legs'), mm(p.back) + ' × ' + mm(p.out)], [L('thickness'), mm(p.t)], [L('gap'), mm(p.gap)]);
  if (p.kind === 'RHS') rows.push([L('size'), mm(p.h) + ' × ' + mm(p.b)], [L('wall'), mm(p.t)]);
  if (p.kind === 'CHS') rows.push([L('diameter'), mm(p.D)], [L('wall'), mm(p.t)]);
  if (p.kind === 'PL') rows.push([L('thickness'), mm(p.t)], [L('width'), mm(p.b)]);
  rows.push([L('area'), Number((p.area / 100).toFixed(2)) + ' cm²'], [L('mass'), Number(p.mass.toFixed(2)) + ' kg/m'], [L('from'), p.massPub !== undefined ? SOURCES[p.source] : SOURCES[p.source] || '']);
  return rows;
}
