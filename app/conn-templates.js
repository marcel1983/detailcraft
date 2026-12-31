/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-templates.js — a connection's settings kept under a name (0.14 MW.502). No DOM. Millimeters.
 *
 * A template is { name, type, params, extra?, design? }: every number and choice of one connection type (the parameters the type's defaults name; the typed
 * forces of the EN check are not kept). Two lists hold them: the project's (model.state.connTemplates, saved with the file and undoable) and the
 * person's own on this computer (localStorage). Both can be written to and read from a file.
 *
 * Using a template on a joint copies the numbers, then FITS them to the members at that joint: a number that does not fit is changed to the
 * nearest one that does and listed ({ key, from, to }), or, when no value can fit, the joint is skipped and the reason named.
 * Fits are worked out for end plates (plate width against the column flange or the space between flanges, bolt gauge against the flange,
 * the column stiffeners); the other types take the numbers as they are.
 */
import { SIGNED_KEYS, renamedParams, maxStiffClip, stiffFull, findJoints } from './connections.js';
import { usesSeismic } from './conn-seismic.js';
import { cleanSlots } from './conn-slots.js';
import { newerConn } from './sixteen.js';
import { DEFAULTS_OF, kindHas, newParams, cleanFields, templateFields, needsConnVersion } from './conn-kinds.js';
import './conn-all.js';
import { getProfile } from './profiles.js';

export const TEMPLATE_FORMAT = 'detailcraft-connection-templates';
export const LOCAL_KEY = 'detailcraft.connection-templates';
export const MAX_TEMPLATES = 500, NAME_MAX = 40;
const TOL = 1e-6;
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const r3 = (v) => Math.round(v * 1000) / 1000;

/** One template (untrusted): its type must be one with defaults; only the parameter names of those defaults are kept, numbers 0–10000. Null if unusable. */
export function cleanTemplate(x) {
  if (!x || typeof x !== 'object' || !Object.hasOwn(DEFAULTS_OF, x.type) || kindHas(x, 'byOwn')) return null;
  const name = text(x.name, NAME_MAX);
  if (!name) return null;
  const base = DEFAULTS_OF[x.type], params = {}, given = renamedParams(x.type, x.params, true);   // a file of 0.17
  for (const k of Object.keys(base)) {
    const v = given?.[k];
    if (typeof base[k] === 'number') { const n = Number(v); params[k] = v !== undefined && v !== null && v !== '' && Number.isFinite(n) && n >= (SIGNED_KEYS.has(k) ? -10000 : 0) && n <= 10000 ? r3(n) : base[k]; }
    else params[k] = text(v === undefined ? base[k] : v, 30) || base[k];
  }
  for (const [k, d] of Object.entries(newParams(x.type))) {   // those a connection has only once they are set
    const v = given?.[k];
    if (v === undefined || v === null || v === '') continue;
    const to = typeof d === 'number' ? Number(v) : text(v, 30);
    if (typeof d === 'number' ? Number.isFinite(to) && to >= (SIGNED_KEYS.has(k) ? -10000 : 0) && to <= 10000 && to !== d : to !== d) params[k] = typeof d === 'number' ? r3(to) : to;
  }
  delete params.boltStd;   // how long the bolts of a connection are made is the connection's own: a template says nothing of it (bolt-rule.js)
  const c = { type: x.type, params: cleanSlots(x.type, params) };
  return { name, ...c, ...templateFields({ ...c, ...cleanFields(c, x) }) };
}
/** The template a connection makes: every parameter of its type, and what it has beside them that is not of this joint alone (no ids, no forces). */
export const templateFromConn = (conn, name) => cleanTemplate({ name, type: conn.type, params: conn.params, ...templateFields(conn) });
/** A list with `tpl` in it: a template of the same type and name is replaced, else it is added. */
export function withTemplate(list, tpl) {
  const i = list.findIndex((x) => x.type === tpl.type && x.name.toLowerCase() === tpl.name.toLowerCase());
  const out = list.map((x) => ({ ...x, params: { ...x.params } }));
  if (i >= 0) out[i] = { ...tpl, ...(list[i].id ? { id: list[i].id } : {}) }; else out.push({ ...tpl });
  return out.slice(0, MAX_TEMPLATES);
}

/** The template in `list` that `tpl` would take the place of, when it says something else; null when nothing would be lost. */
export function wouldReplace(list, tpl) {
  const had = list.find((x) => x.type === tpl.type && x.name.toLowerCase() === tpl.name.toLowerCase()), says = (x) => { const c = cleanTemplate(x); return c && JSON.stringify([Object.entries(c.params).sort(([a], [b]) => (a < b ? -1 : 1)), c.extra || null, c.design || null]); };
  return had && says(had) !== says(tpl) ? had : null;
}

/** What a template says, whatever its name and its number are; null for one that cannot be read. */
export const templateSays = (x) => { const c = cleanTemplate(x); return c && JSON.stringify([c.type, Object.entries(c.params).sort(([a], [b]) => (a < b ? -1 : 1)), c.extra || null, c.design || null]); };
/** The one in the list that says the same, of any name, or null. */
export const sameTemplate = (list, x) => { const say = templateSays(x); return list.find((y) => y.type === x.type && templateSays(y) === say) || null; };
/** A name for it that no other of its type has in the list: "Name (2)". */
export const freeTemplate = (list, x) => { const has = new Set(list.filter((y) => y.type === x.type).map((y) => y.name.toLowerCase())); if (!has.has(x.name.toLowerCase())) return x.name; for (let n = 2; ; n++) { const end = ' (' + n + ')', v = x.name.slice(0, NAME_MAX - end.length).trim() + end; if (!has.has(v.toLowerCase())) return v; } };

/** The file: { format, version, templates: [{ name, type, params, extra?, design? }] }. Version 2, 3 or 4 only when a build before it would lose something. */
const listText = (list, version) => JSON.stringify({ format: TEMPLATE_FORMAT, version, templates: list.map(({ name, type, params, extra, design }) => ({ name, type, params, ...(extra ? { extra } : {}), ...(design ? { design } : {}) })) }, null, 1);
export const templateFileText = (list) => listText(list, list.some(newerConn) ? 4 : list.some(usesSeismic) ? 3 : list.some(needsConnVersion) ? 2 : 1);
/** Reads a file (untrusted): { list, dropped }; throws a plain Error when it is not a template file. */
export function readTemplateFile(src, fail = (code) => new Error(code)) {
  let j;
  try { j = JSON.parse(src); } catch { throw fail('json'); }
  if (!j || j.format !== TEMPLATE_FORMAT || !Array.isArray(j.templates)) throw fail('format');
  if (!(Number(j.version) <= 4)) throw fail('version');
  const list = [];
  let dropped = 0;
  for (const x of j.templates.slice(0, MAX_TEMPLATES)) { const c = cleanTemplate(x); if (c) { list.splice(0, list.length, ...withTemplate(list, c)); } else dropped++; }
  return { list, dropped };
}

/** The person's own list on this computer (`storage` is localStorage or a stand-in; a refusing store gives an empty list). */
export function readLocal(storage) {
  try { return readTemplateFile(storage.getItem(LOCAL_KEY) || '', () => new Error('x')).list; } catch { return []; }
}
/** Always as version 1: an older build on this computer that could not read the list would write a new one over it. */
export function writeLocal(storage, list) {
  try { storage.setItem(LOCAL_KEY, listText(list, 1)); return true; } catch { return false; }
}

/**
 * Fits the numbers of an end plate to its joint. Returns { params, changes: [{ key, from, to, why }], skip } — `skip` is a reason code
 * ('no-room-gauge', 'not-i' …) when no value fits. why is a key for the language file. `state` is the model state.
 */
export function fitEndPlate(state, conn, params, ctx = null) {
  const p = { ...params }, changes = [];
  const by = ctx?.by || new Map(state.members.map((m) => [m.id, m]));   // FX.1102: planUse hands these over, made once for all the joints
  const B = by.get(conn.beam), C = by.get(conn.column);
  if (!B || !C) return { params: p, changes, skip: 'missing' };
  const cp = getProfile(C.profile, state.profiles), bp = getProfile(B.profile, state.profiles);
  if (!cp || !bp || cp.kind !== 'I' || bp.kind !== 'I') return { params: p, changes, skip: 'not-i' };
  const j = ctx ? ctx.joint(conn.beam, conn.end) : findJoints(state).find((x) => x.beam === conn.beam && x.end === conn.end);
  const onWeb = j ? j.face === 'web' : false;
  const set = (key, to, why) => { if (Math.abs(p[key] - to) > TOL) { changes.push({ key, from: p[key], to: r3(to), why }); p[key] = r3(to); } };
  // plate width: not wider than the flange (or than the clear space between the flanges for a joint to the web)
  const wMax = onWeb ? cp.d - 2 * cp.tf - 2 * cp.r : cp.bf;
  if (p.width > wMax + TOL) set('width', wMax, onWeb ? 'tpl.why.width-web' : 'tpl.why.width-flange');
  // bolt gauge: holes inside the flange edge, and clear of the web and its fillets (flange joints only)
  if (!onWeb) {
    const gMax = cp.bf - p.hole, gMin = cp.tw + 2 * cp.r + p.hole;
    if (gMin > gMax + TOL) return { params: p, changes, skip: 'no-room-gauge' };
    if (p.gauge > gMax + TOL) set('gauge', gMax, 'tpl.why.gauge-max');
    else if (p.gauge < gMin - TOL) set('gauge', gMin, 'tpl.why.gauge-min');
  }
  // column stiffeners (flange joints): width out to the flange tip at most, clip within what leaves a land to weld
  // FX.1117: column stiffeners are made for a beam into a column flange only; on a joint to the web the template turns them off (said in the list), not a Problems message
  if (p.cstSides && onWeb) set('cstSides', 0, 'tpl.why.cst-web');
  if (p.dblT > 0 && onWeb) set('dblT', 0, 'tpl.why.cst-web');
  if (p.cstSides && !onWeb) {
    const L = cp.d - 2 * cp.tf, full = stiffFull(cp);
    if (!(L > 1) || !(full > 1)) return { params: p, changes, skip: 'no-room-stiff' };
    if (p.cstWidth > full + TOL) set('cstWidth', full, 'tpl.why.cst-width');
    const w = p.cstWidth > 0 ? p.cstWidth : full, cMax = maxStiffClip(w, L);
    if (p.cstClip > cMax + TOL) set('cstClip', cMax, 'tpl.why.cst-clip-max');
    else if (p.cstClip > 0 && p.cstClip < cp.r - TOL) set('cstClip', Math.min(cp.r, cMax), 'tpl.why.cst-clip-min');
  }
  return { params: p, changes, skip: null };
}
const FIT = { endplate: fitEndPlate };

/**
 * What using `tpl` on the connections `connIds` would do: { set: [{ id, params, changes, fields? }], skipped: [{ id, reason }] }.
 * A connection of another type than the template's is skipped ('type'). Nothing is changed here.
 */
export function planUse(state, tpl, connIds) {
  const set = [], skipped = [];
  // FX.1102: the members and the joints of the model are read once for all the connections (findJoints scans the whole model: once per connection took about 60 s for 1,900 joints)
  let by = null, byEnd = null;
  const ctx = {
    get by() { return by || (by = new Map(state.members.map((m) => [m.id, m]))); },
    joint(beam, end) { if (!byEnd) { byEnd = new Map(); for (const x of findJoints(state)) { const k = x.beam + ':' + x.end; if (!byEnd.has(k)) byEnd.set(k, x); } } return byEnd.get(beam + ':' + end); },
  };
  const byId = new Map(state.connections.map((x) => [x.id, x]));
  for (const id of connIds) {
    const c = byId.get(id);
    if (!c) { skipped.push({ id, reason: 'missing' }); continue; }
    if (c.type !== tpl.type) { skipped.push({ id, reason: 'type' }); continue; }
    const base = { ...c.params };
    for (const k of Object.keys(DEFAULTS_OF[c.type])) if (Object.hasOwn(tpl.params, k)) base[k] = tpl.params[k];
    for (const [k, d] of Object.entries(newParams(c.type))) if (k !== 'boltStd' && (Object.hasOwn(tpl.params, k) || Object.hasOwn(base, k))) base[k] = tpl.params[k] ?? d;
    const fields = {};   // set only when there is something to put or to take away
    if (tpl.extra || (c.extra && !kindHas(c, 'extra')?.mapIds)) fields.extra = tpl.extra || null;
    if (tpl.design) fields.design = { ...(c.design?.cases ? { cases: c.design.cases } : {}), ...tpl.design };
    const own = kindHas(c, 'fit'), first = own?.(state, c, base, ctx), fit = first || FIT[c.type] ? first || FIT[c.type](state, c, base, ctx) : { params: base, changes: [], skip: null };
    if (fit.skip) skipped.push({ id, reason: fit.skip }); else set.push({ id, params: fit.params, changes: fit.changes, ...(Object.keys(fields).length ? { fields } : {}) });
  }
  return { set, skipped };
}
