/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-rules.js — the mark rules a project can set (state.numbering.rules): prefix and start number by kind of piece or by a condition, digits, separator,
 * what makes two pieces equal, the order of the numbers, a number for every placed assembly. No DOM. marks.js numbers by them; mark-plan.js shows what
 * they would change and keeps what was issued; mark-rules-ui.js is the window.
 *
 *   RULES (every key but v is optional, and is there only when it says something else than the usual):
 *   { v: 1,
 *     base: { part: { beam: { pre: 'B', start: 100 }, … }, asm: { … }, foot: { pre, start } }     each kind's own series
 *     rows: [{ of: 'part' | 'asm', kinds?: ['beam'], phases?: '2, 4-6', profile?: 'W*, HSS*', material?: 'A36', name?: 'Roof*', pre, start }]
 *           series for the pieces that fit every condition of the row; the first row that fits is the one. An assembly is looked at by its main part
 *     sep: '-'       between the prefix and the number       pad: 3        digits: 001
 *     main: 'asm'    a main part has the mark of its assembly
 *     grade | finish | camber: false   it does not make two pieces different       holes: 2   nor do holes 2 mm or less from each other's places (usually places are compared to the nearest mm)
 *     order: 'gridx' | 'gridy' | 'level'   numbered as they stand, not by size     pos: true   B5/1, B5/2 …     loc: true   where each goes, on the drawings }
 * The separator and the digits are for parts and assemblies; a footing's mark is its prefix and a number.
 * Series with the same prefix and start share their numbers. A prefix may be '' (1001, 1002 …).
 *
 *   cleanRules(o) → rules or null · badRules(o) → is there something in it that cleanRules leaves out?
 *   markOpts(state) → what marks.js markParts and markFootings take, all from the model
 *   ruleSet(rules, where) → what marks.js asks while it numbers, or null · schemeOf(rules) → the same as a plain scheme, or undefined when it cannot say it
 *   rulesOf(numbering) → the rules a numbering has, or the ones that say the same as its scheme
 *   filledRows(rows) → { rows, at, blank }   the window's special series without those just added and still empty (which would take every piece); at, blank: their numbers there
 *   rowFits(row, p, kind) · readPhases(text) · usesRules(state): does the file need version 10?
 */
import { gridLocal } from './grids.js';
import { gridFor } from './site-places.js';
import { sheetGenOn } from './sheet-gen.js';
import { sentMarks } from './sent-marks.js';
import { PART_PREFIX, ASM_PREFIX, PREFIX_RE, MARK_RE, cleanScheme } from './numbering.js';

export const KINDS = ['column', 'beam', 'brace', 'stringer', 'plate', 'hr', 'ld', 'angle'];   // in the order marks are numbered
export const SEPS = ['', '-', '.', '_'];
export const ORDERS = ['size', 'gridx', 'gridy', 'level'];
export const HOLE_STEPS = [1, 2, 3, 5];
export const MAX_ROWS = 60, MAX_START = 99999, MAX_PAD = 5, FINISH_LEN = 40;
const TEXTS = ['profile', 'material', 'name'], ROOM = { phases: 120, profile: 120, material: 120, name: 120 };
const line = (v, max = 120) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');

/** '2, 4-6' → [[2, 2], [4, 6]]; null when it cannot be read. */
export function readPhases(text) {
  const out = [];
  for (const s of String(text || '').split(/[,;]+/).map((q) => q.trim()).filter(Boolean)) {
    const m = /^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/.exec(s); if (!m) return null;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; if (a < 1 || b < a) return null;
    out.push([a, b]);
  }
  return out;
}
const cleanPre = (v) => { const s = typeof v === 'string' ? v.trim() : null; return s === '' || (s && PREFIX_RE.test(s)) ? s : null; };
const cleanStart = (v) => (Number.isInteger(v) && v >= 1 && v <= MAX_START ? v : null);
function cleanRow(r) {
  if (!r || typeof r !== 'object' || (r.of !== 'part' && r.of !== 'asm')) return null;
  const pre = cleanPre(r.pre), start = cleanStart(r.start ?? 1);
  if (pre === null || start === null) return null;
  const out = { of: r.of }, kinds = Array.isArray(r.kinds) ? KINDS.filter((k) => r.kinds.includes(k)) : [];
  if (Array.isArray(r.kinds) && r.kinds.length && !kinds.length) return null;
  if (kinds.length && kinds.length < KINDS.length) out.kinds = kinds;
  // a condition that cannot be read as it stands takes the row with it: without it, or cut short, the row would number other pieces
  if (r.kinds !== undefined && !Array.isArray(r.kinds) || r.kinds?.some((k) => !KINDS.includes(k)) || ['phases', ...TEXTS].some((k) => r[k] !== undefined && (typeof r[k] !== 'string' || r[k].trim().length > ROOM[k]))) return null;
  const ph = line(r.phases, ROOM.phases);
  if (ph) { if (!readPhases(ph)?.length) return null; out.phases = ph; }
  for (const k of TEXTS) { const v = line(r[k]); if (v) out[k] = v; }
  return { ...out, pre, start };
}
export function cleanRules(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1) return null;
  const out = { v: 1 }, base = {};
  const one = (x, usual) => { const pre = cleanPre(x?.pre ?? usual), start = cleanStart(x?.start ?? 1); return pre === null || start === null || (pre === usual && start === 1) ? null : { pre, start }; };
  for (const [kind, usual] of [['part', PART_PREFIX], ['asm', ASM_PREFIX]]) {
    const b = {};
    for (const k of KINDS) if (o.base?.[kind] && Object.hasOwn(o.base[kind], k)) { const x = one(o.base[kind][k], usual[k]); if (x) b[k] = x; }
    if (Object.keys(b).length) base[kind] = b;
  }
  const foot = o.base?.foot && one(o.base.foot, 'F'); if (foot) base.foot = foot;
  if (Object.keys(base).length) out.base = base;
  const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, MAX_ROWS).map(cleanRow).filter(Boolean); if (rows.length) out.rows = rows;
  if (SEPS.includes(o.sep) && o.sep) out.sep = o.sep;
  if (Number.isInteger(o.pad) && o.pad >= 1 && o.pad <= MAX_PAD) out.pad = o.pad;
  if (o.main === 'asm') out.main = 'asm';
  for (const k of ['grade', 'finish', 'camber']) if (o[k] === false) out[k] = false;
  if (HOLE_STEPS.includes(o.holes) && o.holes !== 1) out.holes = o.holes;
  if (ORDERS.includes(o.order) && o.order !== 'size') out.order = o.order;
  for (const k of ['pos', 'loc']) if (o[k] === true) out[k] = true;
  return out;
}
export function badRules(o) {
  if (o === undefined || o === null) return false;
  const c = cleanRules(o); if (!c || (Array.isArray(o.rows) && o.rows.length !== (c.rows || []).length)) return true;
  const odd = (k, usual) => o[k] !== undefined && o[k] !== usual && c[k] === undefined;
  if (odd('sep', '') || odd('pad', 0) || odd('main', '') || odd('holes', 1) || odd('order', 'size') || ['grade', 'finish', 'camber'].some((k) => odd(k, true)) || odd('pos', false) || odd('loc', false)) return true;
  if (o.base?.foot && (cleanPre(o.base.foot.pre ?? 'F') === null || cleanStart(o.base.foot.start ?? 1) === null)) return true;
  return ['part', 'asm'].some((k) => Object.entries(o.base?.[k] || {}).some(([q, x]) => !KINDS.includes(q) || cleanPre(x?.pre ?? '') === null || cleanStart(x?.start ?? 1) === null));
}

const squeeze = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
/** 'W*, HSS*' against a text: any of them, * for whatever stands there, no matter the case or the spaces. In one pass, whatever is typed. */
export function wild(list, text) {
  const s = squeeze(text);
  return String(list).split(/[,;]+/).map(squeeze).filter(Boolean).some((q) => {
    const bits = q.split('*'); if (bits.length === 1) return s === q;
    const first = bits[0], last = bits[bits.length - 1]; if (!s.startsWith(first) || s.length < first.length + last.length || !s.endsWith(last)) return false;
    let at = first.length; const end = s.length - last.length;
    for (const b of bits.slice(1, -1)) { const i = s.indexOf(b, at); if (i < 0 || i + b.length > end) return false; at = i + b.length; }
    return true;
  });
}
export function filledRows(rows) {
  const out = { rows: [], at: [], blank: [] }, empty = (r) => r.added && !r.kinds?.length && !r.pre && r.start === 1 && ['phases', ...TEXTS].every((k) => !r[k]);
  rows.forEach((r, i) => { if (empty(r)) out.blank.push(i + 1); else { out.rows.push(r); out.at.push(i + 1); } });
  return out;
}
export const rowFits = (r, p, kind) => (!r.kinds || r.kinds.includes(kind)) && (!r.phases || (readPhases(r.phases) || []).some(([a, b]) => (p.phase || 1) >= a && (p.phase || 1) <= b))
  && (!r.profile || wild(r.profile, p.profileName) || (!!p.pair && wild(r.profile, p.pair))) && (!r.material || wild(r.material, p.material)) && (!r.name || wild(r.name, p.name || ''));

const near = (list, v, at) => { let best = 0; list.forEach((g, i) => { if (Math.abs(at(g) - v) < Math.abs(at(list[best]) - v)) best = i; }); return best; };
/** Where a part stands, as numbers to compare: its grid (the first one, or the further one it stands in), the line of each direction and the level nearest to it, then its place in that grid. */
export function spotOf(p, where) {
  const a = p.start, b = p.end, up = Math.abs(b[2] - a[2]) > Math.hypot(b[0] - a[0], b[1] - a[1]), at = up ? (a[2] <= b[2] ? a : b) : [0, 1, 2].map((i) => (a[i] + b[i]) / 2), at1 = (g) => g.at;   // a column by its foot
  const G = where?.moreGrids?.length ? gridFor(where, a, b) : null, main = !G || G.main, [x, y] = main ? at : gridLocal(G, at), of = main ? where?.grids : G;
  return { g: main ? 0 : 1 + where.moreGrids.findIndex((q) => q.id === G.id), gx: near(of?.x || [], x, at1), gy: near(of?.y || [], y, at1), lv: near(where?.levels || [], at[2], (l) => l.z), at: [x, y, at[2]].map((v) => Math.round(v)) };
}
const KEY = { gridx: (s) => [s.g, s.gx, s.gy, s.lv], gridy: (s) => [s.g, s.gy, s.gx, s.lv], level: (s) => [s.lv, s.g, s.gx, s.gy] };
const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

export function ruleSet(rules, where = null) {
  const R = cleanRules(rules); if (!R) return null;
  const sep = R.sep || '', full = (pre) => (pre ? pre + sep : ''), made = (x, i) => ({ pre: full(x.pre), start: x.start, i, key: full(x.pre).toLowerCase() + '|' + x.start });
  const usual = { part: PART_PREFIX, asm: ASM_PREFIX }, base = {}, rows = (R.rows || []).map((r, i) => ({ r, s: made(r, i) }));
  for (const k of ['part', 'asm']) base[k] = Object.fromEntries(KINDS.map((q, i) => [q, made(R.base?.[k]?.[q] || { pre: usual[k][q], start: 1 }, 1000 + i)]));
  const foot = { ...(R.base?.foot || { pre: 'F', start: 1 }) }, order = R.order || null, spots = new WeakMap(), spot = (p) => { let k = spots.get(p); if (!k) { const s = spotOf(p, where); spots.set(p, k = KEY[order || 'level'](s).concat(s.at)); } return k; };
  const plain = R.grade !== false && R.finish !== false && R.camber !== false && !R.holes;
  return {
    rules: R, main: R.main === 'asm', pos: !!R.pos, loc: !!R.loc, order, foot,
    num: (n) => String(n).padStart(R.pad || 0, '0'),
    /** The series of a piece of this kind: { pre (with the separator), start, i (its place in the list), key (the same for those that share numbers) }. */
    series(of, p, kind) { for (const { r, s } of rows) if (r.of === of && rowFits(r, p, kind)) return s; return base[of][kind]; },
    /** Every prefix a mark of this kind of piece can have or have had. */
    letters: (of, kind) => [...new Set([usual[of][kind], base[of][kind].pre, ...rows.filter(({ r }) => r.of === of && (!r.kinds || r.kinds.includes(kind))).map(({ s }) => s.pre)])],
    /** (settled: marks.js settleHoles) → part → the part as it is compared: without what does not count. The same object for the same part. */
    alike: (settled, loose = new Map()) => (p) => {
      if (plain) return p;
      let q = loose.get(p);
      if (!q) { q = { ...(settled.get(p) || p) }; if (R.grade === false) q.material = ''; if (R.finish === false) q.finish = ''; if (R.camber === false) q.camber = undefined; loose.set(p, q); }
      return q;
    },
    plain,
    /** Before or after, as the pieces stand on site. */
    bySpot: (p, q) => cmp(spot(p), spot(q)), spot, cmp,
  };
}

/** The same said by a prefix of each kind and a number of digits (numbering.js), as { scheme } (null: the usual marks); null when the rules say more than that. */
export function schemeOf(rules) {
  const R = cleanRules(rules); if (!R) return { scheme: null };
  if (['rows', 'main', 'grade', 'finish', 'camber', 'holes', 'order', 'pos', 'loc'].some((k) => R[k] !== undefined) || R.base?.foot || R.pad > 4) return null;
  const out = { part: {}, asm: {}, pad: R.pad || 0 };
  for (const [k, usual] of [['part', PART_PREFIX], ['asm', ASM_PREFIX]]) for (const q of KINDS) {
    const x = R.base?.[k]?.[q] || { pre: usual[q], start: 1 }, pre = x.pre && x.pre + (R.sep || '');
    if (x.start !== 1 || !PREFIX_RE.test(pre)) return null;
    if (pre !== usual[q]) out[k][q] = pre;
  }
  return { scheme: cleanScheme(out) };
}
export function rulesOf(numbering) {
  const own = cleanRules(numbering?.rules); if (own) return own;
  const s = cleanScheme(numbering?.scheme), base = { part: {}, asm: {} };
  if (!s) return { v: 1 };
  const all = ['part', 'asm'].flatMap((k) => KINDS.map((q) => s[k][q] || '')), sep = SEPS.slice(1).find((c) => all.every((v) => v.length > 1 && v.endsWith(c))) || '';
  for (const k of ['part', 'asm']) for (const q of KINDS) if (s[k][q]) base[k][q] = { pre: s[k][q].slice(0, s[k][q].length - sep.length), start: 1 };
  return cleanRules({ v: 1, base, sep, pad: s.pad });
}

/**
 * Pieces with other bolts put in at the shop (bolt-alike.js): 'split' when the project says so; 'hold' in an older project with anything issued: a plan, a site detail and a part's drawing
 * print the marks of assemblies too, and one issued before marks were kept, or a part's drawing, left nothing that says which piece had which; else as each kept mark allows. A project whose
 * sheets are written the newer way had its marks settled when it got them (sheet-gen-ui.js steady).
 */
const shopBoltsWay = (s) => (s.numbering?.shopBolts ? 'split' : s.issues?.length && !sheetGenOn(s) ? 'hold' : null);
export const markOpts = (state) => ({ perPhase: state.numbering?.perPhase !== false, kept: state.keptMarks, ...(state.sendings?.length ? { sent: sentMarks(state) } : {}), scheme: state.numbering?.scheme, rules: state.numbering?.rules || null, shopBolts: shopBoltsWay(state), where: { grids: state.grids, levels: state.levels, ...(state.moreGrids?.length ? { moreGrids: state.moreGrids } : {}) } });
/** Kept marks an older build cannot read or would not hold as this one does. */
export const newKept = (k) => k.f !== undefined || k.n !== undefined || k.o !== undefined || !MARK_RE.test(k.m);
export const usesRules = (s) => !!s.numbering?.rules || !!s.keptMarks?.some(newKept) || (s.members || []).some((m) => m.finish);
