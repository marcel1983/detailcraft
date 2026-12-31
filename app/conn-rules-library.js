/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-library.js: sets of rules for the connections kept outside a model: the list on this computer, and the office standard as a file. No DOM.
 *
 *   pack = { name, rev, rules, templates, owns: { list, profiles } }      a set with all that its rules put in: the templates, and the connections of the user's with the sections they name. The ids in it are its own
 *   packOf(state, name, rev) → { pack, left }        the rules of a project as a set; left: how many name something that is not in the project any more
 *   packText(pack) → text      the file             readPack(text) → { pack, dropped }      from anybody: size, format, version, every part read as strictly as in a model's file; throws a sentence
 *   comparePack(state, pack, use?) → { rules: [{ i, rule, is, mine }], templates: [{ type, name, as }], owns: [{ name, as }], here }      what taking it would do, before it is done. Nothing is written over by itself:
 *       is     'same' it is there already, 'new' it comes in, 'other' the project has one of that name that says something else (mine: its id). `use`: a Set of the `i` of those where the one of the set is wanted
 *       as     the name it gets: another one ("(2)") where the project has that name for other numbers; those that are there already are not told
 *       here   the rules of the project that the set does not have: they stay
 *   takePack(tx, pack, { use, sizeOff }) → { added, replaced, left: [sentence] }      inside model.change. No connection is changed. sizeOff: the program's starting values, after the rules, are off, also when the set has them on
 *   bringTemplate(tx, template) → its id in the project      the one that is there when it says the same, never in place of another
 *   readSets(storage) → { sets, newer? }      this computer's; newer: written by a later version, so it is not touched
 *   keepSet(storage, pack) → 'added' | 'same' | 'changed'      one of that name is replaced (who calls asks first: heldSet(storage, pack) → 'none' | 'same' | 'other')      forgetSet(storage, name)
 */
import { cleanTemplate, templateSays as numbers, freeTemplate } from './conn-templates.js';
import { cleanRules, rulePrint, RULES_MAX, RULE_NAME } from './conn-rules.js';
import { readLibrary, libraryText, fromModel, takeIn, compareOwn, OWN_FORMAT, OWN_VERSION } from './own-library.js';
import { sameOwn, ownText } from './own-def.js';
import { freeName } from './own-carry.js';
import { t } from './i18n.js';

export const RULES_FORMAT = 'detailcraft-connection-rules', RULES_VERSION = 1, RULES_FILE_MB = 4, SETS_KEY = 'detailcraft.connection-rules', SETS_MAX = 50, SET_TEMPLATES = 500;
const low = (s) => String(s || '').toLowerCase(), isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const oneLine = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ').trim().slice(0, RULE_NAME).trim() : '');
const revOf = (v) => (Number.isInteger(v) && v > 0 && v < 1e9 ? v : 1);
export const isSize = (r) => r.on === 'any' && r.put.do === 'size';   // the program's starting values, for every place that is left

const plainTpl = ({ id, name, type, params, extra, design }) => ({ id, name, type, params, ...(extra ? { extra } : {}), ...(design ? { design } : {}) });
/** What a rule says, with what it puts in told by its contents and not by its name (it may have come in as "Name (2)"), so that rules of two projects can be compared. */
function teller(templates, owns) {
  const T = new Map(templates.map((x) => [x.id, x])), O = new Map(owns.map((d) => [d.id, d]));
  return (r) => { const { id, put, ...rest } = r, p = { ...put }; if (p.tpl) p.tpl = p.tpl.map((q) => (T.has(q) ? numbers(T.get(q)) : null)); if (p.own) p.own = O.has(p.own) ? ownText({ ...O.get(p.own), name: '' }) : null; return JSON.stringify([rest.name || '', !!rest.off, rest.on, Object.entries(rest.when || {}).sort(([a], [b]) => (a < b ? -1 : 1)), Object.entries(p).sort(([a], [b]) => (a < b ? -1 : 1)), !!rest.next]); };
}

export function packOf(state, name, rev = 1) {
  const tpls = new Map((state.connTemplates || []).map((x) => [x.id, x])), owns = new Set((state.ownConns || []).map((d) => d.id)), all = state.connRules?.rules || [], rules = [], used = new Set(), own = new Set();
  for (const r of all) {
    if (r.put.own && !owns.has(r.put.own)) continue; const one = structuredClone(r); if (one.put.tpl) { one.put.tpl = one.put.tpl.filter((id) => tpls.has(id)); for (const id of one.put.tpl) used.add(id); } if (one.put.own) own.add(one.put.own); rules.push(one);
  }
  const lib = fromModel(state, [...own]); return { pack: { name: oneLine(name), rev: revOf(rev), rules, templates: [...used].map((id) => structuredClone(plainTpl(tpls.get(id)))), owns: { list: structuredClone(lib.list), profiles: structuredClone(lib.profiles) } }, left: all.length - rules.length };
}

const plain = ({ name, rev, rules, templates, owns }) => ({ name, rev, rules, templates, ...(owns.list.length ? { connections: owns.list, ...(owns.profiles.length ? { profiles: owns.profiles } : {}) } : {}) });
export const packText = (pack) => JSON.stringify({ format: RULES_FORMAT, version: RULES_VERSION, ...plain(pack) }, null, 1);

/** One set as it was read: { pack, dropped }, or null when there is no rule in it. */
function cleanPack(j) {
  if (!isObj(j) || !Array.isArray(j.rules)) return null; let dropped = 0; const templates = [], tpl = new Map(), names = new Set(), given = Array.isArray(j.templates) ? j.templates : [];
  dropped += Math.max(0, given.length - SET_TEMPLATES);
  for (const x of given.slice(0, SET_TEMPLATES)) { const c = cleanTemplate(x), key = c && c.type + ':' + low(c.name); if (!c || typeof x.id !== 'string' || tpl.has(x.id) || names.has(key)) { dropped++; continue; } const id = 't' + (templates.length + 1); names.add(key); tpl.set(x.id, id); templates.push({ id, ...c }); }
  let owns = { list: [], profiles: [] }; const own = new Map();
  if (Array.isArray(j.connections)) {
    const lib = readLibrary(JSON.stringify({ format: OWN_FORMAT, version: OWN_VERSION, connections: j.connections, profiles: Array.isArray(j.profiles) ? j.profiles : [] })); dropped += lib.dropped;
    owns = { list: lib.list.map((d, i) => ({ id: 'd' + (i + 1), ...d })), profiles: lib.profiles };
    for (const x of j.connections) { const d = isObj(x) && typeof x.id === 'string' && !own.has(x.id) && owns.list.find((q) => q.uid === x.uid); if (d) own.set(x.id, d.id); }
  }
  // what names something that is not in the set cannot be put in anywhere
  const rules = j.rules.slice(0, RULES_MAX).filter((r) => { const gone = isObj(r) && isObj(r.put) && r.put.do === 'own' && !own.has(r.put.own); if (gone) dropped++; return !gone; }).map((r) => (isObj(r) && isObj(r.put) && Array.isArray(r.put.tpl) ? { ...r, put: { ...r.put, tpl: r.put.tpl.filter((id) => { const ok = tpl.has(id); if (!ok) dropped++; return ok; }) } } : r));
  let n = 0; const got = cleanRules({ rules }, { uid: () => 'l' + (++n), tpl, own }); dropped += got.dropped + Math.max(0, j.rules.length - RULES_MAX); if (!got.rec) return { pack: null, dropped };
  return { pack: { name: oneLine(j.name), rev: revOf(j.rev), rules: got.rec.rules, templates, owns }, dropped };
}
export function readPack(text) {
  if (typeof text !== 'string' || text.length > RULES_FILE_MB * 1048576) throw new Error(t('rules.lib.big', { max: RULES_FILE_MB }));
  let j; try { j = JSON.parse(text); } catch { throw new Error(t('rules.lib.format')); }
  if (!isObj(j) || j.format !== RULES_FORMAT || !Array.isArray(j.rules)) throw new Error(t('rules.lib.format')); if (!(Number(j.version) <= RULES_VERSION)) throw new Error(t('rules.lib.version'));
  const r = cleanPack(j); if (!r?.pack) throw new Error(t('rules.lib.none', { dropped: r?.dropped || 0 }));
  if (!r.pack.name) r.pack.name = t('rules.lib.unnamed'); return r;
}

// ---- into a project ----
/** The rule of the project that each one of the set is: the same one, or the one of its name (one without a name: for the same places and the same kind). */
function pairs(state, pack) {   // the starting values are the same rule also when one has them off: that is asked by itself (sizeOff)
  const mine = [...(state.connRules?.rules || [])], still = (say) => (r) => say(isSize(r) ? { ...r, off: false } : r), sayMine = still(teller(state.connTemplates || [], state.ownConns || [])), sayIts = still(teller(pack.templates, pack.owns.list)), out = pack.rules.map((rule, i) => ({ i, rule, is: 'new', mine: null })), left = new Map(mine.map((r) => [r.id, sayMine(r)])), kind = (r) => JSON.stringify([r.on, r.when || {}, r.put.do, r.put.cmd || '']);
  const give = (o, id, is) => { o.is = is; o.mine = id; left.delete(id); };
  for (const o of out) { const s = sayIts(o.rule), id = [...left].find(([, q]) => q === s)?.[0]; if (id) give(o, id, 'same'); }
  for (const o of out) if (!o.mine) { const id = [...left.keys()].find((q) => { const r = mine.find((x) => x.id === q); return o.rule.name || r.name ? !!o.rule.name && low(r.name) === low(o.rule.name) : kind(r) === kind(o.rule); }); if (id) give(o, id, 'other'); }
  return { list: out, here: mine.filter((r) => left.has(r.id)) };
}
/** The template of the project that says the same under that name (or under it with a number: it came in like that before). */
function hasTemplate(list, x) { const say = numbers(x), like = low(x.name), of = (y) => y.type === x.type && numbers(y) === say; return list.find((y) => of(y) && low(y.name) === like) || list.find((y) => of(y) && /^ \(\d+\)$/.test(low(y.name).slice(like.length)) && low(y.name).startsWith(like)) || null; }
export function bringTemplate(tx, x) { const list = tx.s.connTemplates || [], had = hasTemplate(list, x); if (had) return had.id; const { id: _, ...c } = x; return tx.addTemplate({ ...structuredClone(c), name: freeTemplate(list, x) }); }

const needs = (pack, rules) => { const T = new Set(rules.flatMap((r) => r.put.tpl || [])), O = new Set(rules.map((r) => r.put.own).filter(Boolean)); return { templates: pack.templates.filter((x) => T.has(x.id)), owns: pack.owns.list.filter((d) => O.has(d.id)) }; };
export function comparePack(state, pack, use = new Set()) {
  const P = pairs(state, pack), N = needs(pack, P.list.filter((o) => o.is === 'new' || (o.is === 'other' && use.has(o.i))).map((o) => o.rule)), had = [...(state.connTemplates || [])], templates = [], owns = [];
  for (const x of N.templates) if (!hasTemplate(had, x)) { const as = freeTemplate(had, x); had.push({ ...x, name: as }); templates.push({ type: x.type, name: x.name, as }); }
  const mine = [...(state.ownConns || [])]; for (const d of N.owns) if (compareOwn(d, state) !== 'same' && !mine.some((q) => sameOwn(q, d))) { const as = freeName(d.name, mine); mine.push({ name: as }); owns.push({ name: d.name, as }); }
  return { rules: P.list, templates, owns, here: P.here };
}
export function takePack(tx, pack, { use = new Set(), sizeOff = false } = {}) {
  const P = pairs(tx.s, pack), out = { added: 0, replaced: 0, left: [] }, coming = P.list.filter((o) => o.is === 'new' || (o.is === 'other' && use.has(o.i))), N = needs(pack, coming.map((o) => o.rule));
  const tpl = new Map(N.templates.map((x) => [x.id, bringTemplate(tx, x)])), got = N.owns.length ? takeIn(tx, { list: N.owns.map(({ id, ...d }) => d), profiles: pack.owns.profiles }) : { ids: new Map(), left: [] }, own = new Map(N.owns.map((d) => [d.id, got.ids.get(d.uid)])); out.left.push(...got.left);
  const here = (r) => ({ ...r, put: { ...r.put, ...(r.put.tpl ? { tpl: r.put.tpl.map((id) => tpl.get(id)) } : {}), ...(r.put.own ? { own: own.get(r.put.own) } : {}) } });
  // one of the project that is replaced stays where it is; each new one goes after the one that is before it in the set, or before the one after it, or after those of the project
  const list = (tx.s.connRules?.rules || []).map((r) => ({ r, of: null })), end = () => { let i = list.length; while (i > 0 && list[i - 1].r.on === 'any') i--; return i; }; let at = -1;
  for (const o of P.list) {
    const i = o.mine ? list.findIndex((q) => q.r.id === o.mine) : -1, comes = o.is === 'new' || (o.is === 'other' && use.has(o.i)); if (comes && o.rule.put.own && !own.get(o.rule.put.own)) { if (i >= 0) at = i + 1; continue; }   // its connection could not come: said above
    if (i >= 0) { if (comes) { list[i].r = { ...here(o.rule), id: o.mine }; out.replaced++; } list[i].of = o; at = i + 1; continue; }
    const { id: _, ...r } = here(o.rule); if (at < 0) { const next = P.list.slice(o.i + 1).find((q) => q.mine); at = next ? list.findIndex((q) => q.r.id === next.mine) : end(); } list.splice(at++, 0, { r, of: o }); out.added++;
  }
  const size = list.find((q) => isSize(q.r)); if (!size) list.push({ r: { on: 'any', ...(sizeOff ? { off: true } : {}), put: { do: 'size' } }, of: null, size: true }); else { if (!size.of) size.size = true; if (sizeOff && !size.r.off) { size.r = { ...size.r, off: true }; size.size = true; } }
  const { from: _, ...rec } = tx.s.connRules || {}; tx.setConnRules({ ...rec, rules: list.map((q) => q.r) });
  const now = tx.s.connRules.rules, was = {}; list.forEach((q, i) => { if (q.of || q.size) was[now[i].id] = q.of?.is === 'other' && !use.has(q.of.i) ? rulePrint({ ...q.of.rule, put: { ...q.of.rule.put, its: 1 } }) : rulePrint(now[i]); });   // one that stayed as the project had it is one changed here
  tx.setConnRules({ ...tx.s.connRules, from: { name: pack.name, rev: pack.rev, was } }); return out;
}

// ---- on this computer ----
const listText = (sets) => JSON.stringify({ format: RULES_FORMAT, version: RULES_VERSION, sets: sets.map(plain) });
export function readSets(storage) {
  let text = null; try { text = storage.getItem(SETS_KEY); } catch { /* a browser that refuses: an empty list */ } if (!text) return { sets: [] };
  let j; try { j = JSON.parse(text); } catch { return { sets: [] }; } if (!isObj(j) || j.format !== RULES_FORMAT || !Array.isArray(j.sets)) return { sets: [] }; if (!(Number(j.version) <= RULES_VERSION)) return { sets: [], newer: true };
  const sets = [], names = new Set(); for (const x of j.sets.slice(0, SETS_MAX)) { let p = null; try { p = cleanPack(x)?.pack; } catch { /* one that cannot be read is not shown */ } if (p?.name && !names.has(low(p.name))) { names.add(low(p.name)); sets.push(p); } }
  return { sets };
}
function writeSets(storage, sets) {
  const text = listText(sets); if (readSets(storage).newer) throw new Error(t('rules.lib.store')); if (text.length > RULES_FILE_MB * 1048576) throw new Error(t('rules.lib.big', { max: RULES_FILE_MB }));
  try { storage.setItem(SETS_KEY, text); } catch { throw new Error(t('rules.lib.no-store')); }
}
const says = (p) => { const say = teller(p.templates, p.owns.list); return JSON.stringify([p.rules.map(say), p.owns.list.map((d) => libraryText({ list: [d], profiles: p.owns.profiles }))]); };
const held = (sets, pack) => { const q = sets.find((x) => low(x.name) === low(pack.name)); return !q ? 'none' : says(q) === says(pack) && q.rev === pack.rev ? 'same' : 'other'; };
export const heldSet = (storage, pack) => held(readSets(storage).sets, pack);
export function keepSet(storage, pack) {
  const { sets } = readSets(storage), is = held(sets, pack); if (is === 'same') return 'same'; if (is === 'none' && sets.length >= SETS_MAX) throw new Error(t('rules.lib.full', { max: SETS_MAX }));
  const one = cleanPack(JSON.parse(JSON.stringify(plain(pack)))).pack; writeSets(storage, is === 'other' ? sets.map((x) => (low(x.name) === low(pack.name) ? one : x)) : [...sets, one]); return is === 'other' ? 'changed' : 'added';
}
export function forgetSet(storage, name) { writeSets(storage, readSets(storage).sets.filter((x) => low(x.name) !== low(name))); }
