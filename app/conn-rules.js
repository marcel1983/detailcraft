/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words are in the language file (rules.*) */
/**
 * conn-rules.js: the rules that say which connection goes at each place of the model: what a rule is, how it is read, and which one a place gets. No DOM. What they would do to a model: conn-rules-plan.js.
 *
 *   state.connRules = { v: 1, rules: [rule], after?, from? }     absent when there are none; file version 65 only when there are some
 *     rule = { id 'l<n>', name?, off?: true, on, when?, put, strong?: true, next?: true }
 *       on     a type of node (conn-types.js NODE_TYPES), or 'any' for a rule that names no kind of connection
 *       when   only what is asked; empty is any:
 *                profile, support    names with * and commas ('W12*, W14*'): of the piece that arrives, and of the one it arrives at
 *                fam, sfam           [section kinds] of the two (profiles.js kind)
 *                depth               [from, to] mm, of the piece that arrives; either end null
 *                at                  ['flange' | 'web' | 'skew'] how a beam's end meets its support
 *                plan                [from, to] degrees in plan off square to its support (a corner: between the two pieces)
 *                slope               [from, to] degrees off level
 *                material            names, as profile        phases   '2, 4-6'        level, group   names, as profile
 *                force               'moment' | 'simple' | 'given' | 'none'     V, N, M   [from, to] kN, kN·m, without their sign
 *       put    { do: 'make', cmd, tpl: [template ids, in order] } | { do: 'own', own: 'd<n>' } | { do: 'size' } the program's starting values | { do: 'leave', note? } no connection
 *       strong with 'make': where forces are known, only a template that passes the strength check with them (conn-rules-force.js); where none are, it is not checked, and that is said
 *       next   what fits but cannot be built is given to the next rule (else it waits, and says why)
 *     after  what is done when a profile changes: 'always' the rules are applied, 'tell' they are only told; absent: it is asked
 *     from   { name, rev, was: { rule id: print } }     the standard it was taken from, and its rules as they were
 *
 *   cleanRules(raw, { uid, tpl, own }) → { rec: the above or null, dropped }     reads it as strictly as a file: a condition that cannot be read takes its rule with it, for without it the rule would take more places
 *   cleanRule(raw)            one rule without its id, or null
 *   factsOf(state)(node, turn) → what a rule asks of a node; two pieces end to end are looked at from both sides (turns)
 *   whyNotFit(rule, facts) → null when the rule takes it, else the condition that fails
 *   takes(rule, sides), choose(rules, sides, from, quiet) → does it take the node; the first that does, as its place in the list, or -1. sides: the facts from each side; quiet: a place that waits for nobody, which a rule for any place leaves alone
 *   rulePrint(rule, state)    what it says, with its templates and its own connection told by what is in them: another number of a template is no change, and other settings in it are one
 *   asStandard(rec, state, name, rev)      the rules as a standard of this name has them now
 *   changedHere(state)        how many rules of the project are not as its standard had them (or are new, or gone)
 *   usedBy(rec, templateId)   the rules that name a template
 */
import { getProfile } from './profiles.js';
import { NODE_TYPES, TYPE_KINDS } from './conn-types.js';
import { listed, anyOf } from './select-filter.js';
import { readPhases } from './mark-rules.js';
import { groupsOf } from './groups.js';
import { templateSays } from './conn-templates.js';
import { ownText } from './own-def.js';
import { ruleIdOk } from './conn-by.js';
import { idsHash } from './ids/record.js';
import { frame } from './geom.js';

export const RULES_MAX = 200, TPL_MAX = 20, RULE_NAME = 60, NOTE_MAX = 200, WORDS_MAX = 300;
export const FACES = Object.freeze(['flange', 'web', 'skew']), FORCES = Object.freeze(['moment', 'simple', 'given', 'none']), AFTER = Object.freeze(['always', 'tell']);
/** The conditions, in the order they are looked at and told. */
export const CONDITIONS = Object.freeze(['profile', 'support', 'fam', 'sfam', 'depth', 'at', 'plan', 'slope', 'material', 'phases', 'level', 'group', 'force', 'V', 'N', 'M']);
const WORDS = new Set(['profile', 'support', 'material', 'level', 'group']), RANGES = { depth: 10000, plan: 180, slope: 90, V: 1e6, N: 1e6, M: 1e6 };
export const usesConnRules = (s) => !!s.connRules || s.connections.some((c) => c.by);

const line = (v, most) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g, ' ').trim().slice(0, most).trim() : '');
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x), empty = (v) => v === undefined || v === null || v === '';
const BAD = Symbol('bad');
/** One condition as it is kept, undefined when it asks nothing, BAD when it cannot be read. */
function cleanOne(k, v) {
  if (empty(v)) return undefined;
  if (WORDS.has(k)) { if (typeof v !== 'string' || v.length > WORDS_MAX) return BAD; const l = listed(line(v, WORDS_MAX)); return l.length ? l.join(', ') : undefined; }
  if (k === 'phases') { if (typeof v !== 'string' || v.length > WORDS_MAX) return BAD; const s = line(v, WORDS_MAX), l = readPhases(s); return l === null ? BAD : l.length ? s : undefined; }
  if (Object.hasOwn(RANGES, k)) {
    if (!Array.isArray(v) || v.length !== 2) return BAD; const dec = RANGES[k] === 1e6 ? 1e6 : 1000, [a, b] = v.map((x) => (empty(x) ? null : typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= RANGES[k] ? Math.round(x * dec) / dec + 0 : BAD));
    return a === BAD || b === BAD || (a !== null && b !== null && a > b) ? BAD : a === null && b === null ? undefined : [a, b];
  }
  if (k === 'force') return FORCES.includes(v) ? v : BAD;
  if (!Array.isArray(v) || v.length > 20) return BAD;
  if (!v.every((x) => typeof x === 'string' && (k === 'at' ? FACES.includes(x) : /^[A-Z0-9]{1,8}$/.test(x)))) return BAD;
  return v.length ? [...new Set(v)] : undefined;
}
export function cleanWhen(raw) {
  if (empty(raw)) return {}; if (!isObj(raw)) return null;
  if (Object.keys(raw).some((k) => !CONDITIONS.includes(k) && !empty(raw[k]))) return null;   // one this build does not know
  const out = {};
  for (const k of CONDITIONS) { const v = cleanOne(k, raw[k]); if (v === BAD) return null; if (v !== undefined) out[k] = v; }
  return out;
}
export function cleanRule(raw) {
  if (!isObj(raw) || !(raw.on === 'any' || NODE_TYPES.includes(raw.on)) || !isObj(raw.put)) return null;
  const when = cleanWhen(raw.when), p = raw.put, name = line(raw.name, RULE_NAME); if (!when) return null;
  let put = null;
  if (p.do === 'make' && raw.on !== 'any' && TYPE_KINDS[raw.on].includes(p.cmd) && Array.isArray(p.tpl)) put = { do: 'make', cmd: p.cmd, tpl: [...new Set(p.tpl.slice(0, TPL_MAX).filter((x) => typeof x === 'string' && /^t\d{1,16}$/.test(x)))] };
  else if (p.do === 'own' && raw.on !== 'any' && typeof p.own === 'string' && /^d\d{1,16}$/.test(p.own)) put = { do: 'own', own: p.own };
  else if (p.do === 'size') put = { do: 'size' };
  else if (p.do === 'leave') { const note = line(p.note, NOTE_MAX); put = { do: 'leave', ...(note ? { note } : {}) }; }
  if (!put) return null;
  return { ...(name ? { name } : {}), ...(raw.off === true ? { off: true } : {}), on: raw.on, ...(Object.keys(when).length ? { when } : {}), put, ...(raw.strong === true && put.do === 'make' ? { strong: true } : {}), ...(raw.next === true && put.do !== 'leave' ? { next: true } : {}) };
}
export function rulePrint(r, state) {
  const { id, off, put, ...rest } = r, p = { ...put }, own = p.own && (state.ownConns || []).find((d) => d.id === p.own);
  if (p.tpl) p.tpl = p.tpl.map((q) => { const x = (state.connTemplates || []).find((y) => y.id === q); return x ? templateSays(x) : null; }); if (p.own) p.own = own ? ownText({ ...own, name: '' }) : null;
  return idsHash(JSON.stringify([{ ...rest, put: p }, !!off])).slice(-14);
}
export function cleanRules(raw, { uid = (id) => id, tpl = null, own = null } = {}) {
  if (!isObj(raw) || !Array.isArray(raw.rules)) return { rec: null, dropped: raw === undefined ? 0 : 1 };
  const rules = [], now = new Map(); let dropped = Math.max(0, raw.rules.length - RULES_MAX);
  for (const x of raw.rules.slice(0, RULES_MAX)) {
    const r = cleanRule(x); if (!r) { dropped++; continue; }
    if (r.put.tpl && tpl) r.put.tpl = [...new Set(r.put.tpl.map((id) => tpl.get(id) || id))];   // the templates of the file may have got other numbers when they were read
    if (r.put.own && own) r.put.own = own.get(r.put.own) || r.put.own;
    const id = uid(ruleIdOk(x.id) ? x.id : '', 'l'); if (ruleIdOk(x.id) && !now.has(x.id)) now.set(x.id, id); rules.push({ id, ...r });
  }
  if (!rules.length) return { rec: null, dropped };
  const f = raw.from, name = isObj(f) ? line(f.name, RULE_NAME) : '', was = name && isObj(f.was) ? Object.fromEntries(Object.entries(f.was).slice(0, RULES_MAX).filter(([k, v]) => ruleIdOk(k) && typeof v === 'string' && /^[0-9a-f]{14}$/.test(v)).map(([k, v]) => [now.get(k) || k, v])) : {};
  return { rec: { v: 1, rules, ...(AFTER.includes(raw.after) ? { after: raw.after } : {}), ...(name ? { from: { name, rev: Number.isInteger(f.rev) && f.rev > 0 && f.rev < 1e9 ? f.rev : 1, was } } : {}) }, dropped, ids: now };
}
export const asStandard = (rec, state, name, rev = 1) => ({ ...rec, from: { name, rev, was: Object.fromEntries(rec.rules.map((r) => [r.id, rulePrint(r, state)])) } });
export function changedHere(state) {
  const rec = state.connRules; if (!rec?.from) return 0; const was = rec.from.was, ids = new Set(rec.rules.map((r) => r.id));
  return rec.rules.filter((r) => was[r.id] !== rulePrint(r, state)).length + Object.keys(was).filter((id) => !ids.has(id)).length;
}
export const usedBy = (rec, id) => (rec?.rules || []).filter((r) => r.put.tpl?.includes(id));

// ---- what a node is, for the conditions ----
const DEG = 180 / Math.PI, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const along = (m, end) => { const a = m[end === 'end' ? 'end' : 'start'], b = m[end === 'end' ? 'start' : 'end'], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); };   // away from the node
export function factsOf(state, { forces = null } = {}) {
  const by = new Map(state.members.map((m) => [m.id, m])), sec = new Map(), groups = new Map();
  const secOf = (m) => { let p = sec.get(m.profile); if (p === undefined) { p = getProfile(m.profile, state.profiles) || null; sec.set(m.profile, p); } return p; };
  if (state.groups) for (const g of groupsOf(state)) for (const r of g.refs) groups.set(r.id, g.name);
  const levels = state.levels || [], levelAt = (z) => levels.reduce((q, l) => (!q || Math.abs(l.z - z) < Math.abs(q.z - z) ? l : q), null)?.name || '';
  function plan(n, a, b, d) {   // off square to what it meets, in plan
    const flat = Math.hypot(d[0], d[1]);
    if (n.type === 'corner') { const o = along(b, [...n.ends].find((e) => e.startsWith(b.id + ':'))?.slice(b.id.length + 1)); return r3(Math.acos(Math.max(-1, Math.min(1, d[0] * o[0] + d[1] * o[1] + d[2] * o[2]))) * DEG); }
    if (!b || flat < 1e-6 || !['column', 'girder', 'over'].includes(n.type)) return null;
    const f = frame(b.start, b.end, b.rotation || 0), off = (v) => { const l = Math.hypot(v[0], v[1]); return l < 1e-6 ? null : Math.acos(Math.min(1, Math.abs(d[0] * v[0] + d[1] * v[1]) / l / flat)) * DEG; };
    if (n.type === 'column') { const l = [off(f.u), off(f.v)].filter((v) => v !== null); return l.length ? r3(Math.min(...l)) : null; }
    const q = off(f.x); return q === null ? null : r3(90 - q);
  }
  /** turn: the other way round, for two pieces end to end; null when a node has no such turn. */
  return (n, turn = false) => {
    let a = by.get(n.member), b = n.members.filter((id) => id !== n.member).map((id) => by.get(id)).find((m) => m && !(n.type === 'brace' && m.type === 'brace')) || null, end = n.end;
    if (n.joint) b = by.get(n.joint.column) || b;
    if (turn) { if (!b || !['line', 'corner'].includes(n.type)) return null; [a, b] = [b, a]; end = [...n.ends].find((e) => e.startsWith(a.id + ':'))?.slice(a.id.length + 1) || null; }
    if (!a) return null;
    const d = along(a, end), A = secOf(a), z = end ? a[end][2] : (a.start[2] + a.end[2]) / 2, F = forces?.(a.id, end) || null;
    return {
      type: n.type, kinds: n.kinds, a, b, profile: a.profile, support: b?.profile ?? null, fam: A?.kind || null, sfam: (b && secOf(b)?.kind) || null, depth: A ? A.d ?? A.depth ?? null : null, at: n.joint?.face || null, plan: plan(n, a, b, d), slope: r3(Math.asin(Math.min(1, Math.abs(d[2]))) * DEG),
      material: a.material || '', phase: a.phase || 1, level: levelAt(z), groups: [...new Set([groups.get(a.id), b && groups.get(b.id)].filter(Boolean))], force: F,
    };
  };
}

const inside = ([lo, hi], v) => typeof v === 'number' && (lo === null || v >= lo - 0.05) && (hi === null || v <= hi + 0.05);
const moment = (f) => (typeof f.fixed === 'boolean' ? f.fixed : Math.abs(f.M || 0) > 0.05);
const names = (w, l) => { const is = anyOf(listed(w)); return l.some((v) => typeof v === 'string' && is(v.trim())); };
const TESTS = {
  profile: (w, f) => names(w, [f.profile]), support: (w, f) => names(w, [f.support]), material: (w, f) => names(w, [f.material]), level: (w, f) => names(w, [f.level]), group: (w, f) => names(w, f.groups),
  fam: (l, f) => l.includes(f.fam), sfam: (l, f) => l.includes(f.sfam), at: (l, f) => l.includes(f.at), depth: (r, f) => inside(r, f.depth), plan: (r, f) => inside(r, f.plan), slope: (r, f) => inside(r, f.slope),
  phases: (s, f) => (readPhases(s) || []).some(([a, b]) => f.phase >= a && f.phase <= b),
  force: (k, f) => (k === 'none' ? !f.force : k === 'given' ? !!f.force : !!f.force && moment(f.force) === (k === 'moment')),
  V: (r, f) => !!f.force && inside(r, Math.abs(f.force.V || 0)), N: (r, f) => !!f.force && inside(r, Math.abs(f.force.N || 0)), M: (r, f) => !!f.force && inside(r, Math.abs(f.force.M || 0)),
};
export function whyNotFit(rule, f) {
  if (rule.on !== 'any' && !f.kinds.includes(rule.on)) return 'on';
  for (const k of CONDITIONS) if (rule.when?.[k] !== undefined && !TESTS[k](rule.when[k], f)) return k;
  return null;
}
/** Does a rule take the node, from one side or from the other? facts: factsOf(state) */
export const takes = (rule, sides) => !rule.off && sides.some((f) => f && whyNotFit(rule, f) === null);
export function choose(rules, sides, from = 0, quiet = false) {
  for (let i = from; i < rules.length; i++) if (!(quiet && rules[i].on === 'any') && takes(rules[i], sides)) return i;
  return -1;
}
