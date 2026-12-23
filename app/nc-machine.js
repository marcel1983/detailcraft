/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-machine.js — what each machine's NC files have in them, and how they are named. No DOM. Kept on this computer (localStorage), like the person's own
 * joint templates: a machine is the shop's, not the model's, so no model file changes.
 *
 *   NC_DEFAULTS     the files as they always were, with the pieces that had none before
 *   cleanOptions(o) → every choice, checked        readMachines(storage) → { list: [{ name, opt }], now }       writeMachines(storage, m) → saved?
 *   fileName(pattern, row, taken) → a name without what a disk refuses, never the same twice (capital letters or not; taken null: as it comes, file-names.js looks at all of them together); PLACEHOLDERS
 *
 *   sign      the part mark (SI)                         ink     KO: punched marks, PU: powder
 *   marks     where pieces go: 'none', 'plates' (plates on I-shapes), 'all' (every welded piece, on every flat face)
 *   cuts      slots, access holes, slanted ends and unrolled round tubes; off: those pieces get no file
 *   sections  cold-formed channels and Zs, as a section of their own (code SO, PR)
 *   bends     KA for bent plates          bevels  the bevels of beam and tube ends, on the edges
 *   round     every round tube unrolled, a plain one too
 *   each      'mark': one file for each part mark, with its quantity · 'piece': one for each piece
 *   name, ext how the files are called
 */
export const NC_DEFAULTS = Object.freeze({ sign: true, ink: 'KO', marks: 'plates', cuts: true, sections: true, bends: false, bevels: false, round: false, each: 'mark', name: '{mark}', ext: 'nc1' });
export const NC_FULL = Object.freeze({ ...NC_DEFAULTS, marks: 'all', bends: true, bevels: true });
export const PLACEHOLDERS = Object.freeze(['mark', 'order', 'phase', 'profile', 'material', 'count', 'piece']);
export const MAX_MACHINES = 30;
const KEY = 'detailcraft.nc-machines', FORBID = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]+/g;

const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
export function cleanOptions(o) {
  const q = o && typeof o === 'object' ? o : {}, D = NC_DEFAULTS, out = {};
  for (const k of Object.keys(D)) if (typeof D[k] === 'boolean') out[k] = typeof q[k] === 'boolean' ? q[k] : D[k];
  const one = (k, list) => (list.includes(q[k]) ? q[k] : D[k]);
  const name = text(q.name, 60), ext = text(q.ext, 6).replace(/^\./, '').toLowerCase();
  return { ...out, ink: one('ink', ['KO', 'PU']), marks: one('marks', ['none', 'plates', 'all']), each: one('each', ['mark', 'piece']), name: name || D.name, ext: /^[a-z0-9]{1,5}$/.test(ext) ? ext : D.ext };
}
/** What is wrong with a name pattern: a key for the screen, or null. */
export function namePatternError(name) {
  const used = [...String(name).matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
  if (used.some((k) => !PLACEHOLDERS.includes(k)) || /[{}]/.test(String(name).replace(/\{[^{}]*\}/g, ''))) return 'word';
  return used.includes('mark') || used.includes('piece') ? null : 'mark';
}
export function readMachines(storage) {
  let raw = null;
  try { raw = JSON.parse(String(storage?.getItem(KEY) || 'null')); } catch { /* not ours any more */ }
  const seen = new Set(), list = (Array.isArray(raw?.list) ? raw.list : []).slice(0, MAX_MACHINES).map((m) => ({ name: text(m?.name, 40), opt: cleanOptions(m?.opt) })).filter((m) => m.name && !seen.has(m.name) && seen.add(m.name));
  return { list, now: seen.has(raw?.now) ? raw.now : '' };
}
export function writeMachines(storage, m) {
  try { storage.setItem(KEY, JSON.stringify({ list: m.list.slice(0, MAX_MACHINES), now: m.now })); return true; } catch { return false; }
}
/** The choices in force: the machine that is set, or the plain ones. */
export const optionsNow = (storage) => { const m = readMachines(storage); return m.list.find((q) => q.name === m.now)?.opt || { ...NC_DEFAULTS }; };

export function fileName(pattern, row, taken) {
  const raw = String(pattern).replace(/\{([^{}]*)\}/g, (_, k) => (PLACEHOLDERS.includes(k) ? String(row[k] ?? '').replace(FORBID, '-') : ''));
  const base = raw.replace(FORBID, '-').replace(/^[\s.]+|[\s.]+$/g, '').slice(0, 100) || 'part'; if (!taken) return base;
  const safe = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(base) ? '_' + base : base;
  let name = safe;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = safe + '-' + n;
  taken.add(name.toLowerCase());
  return name;
}
