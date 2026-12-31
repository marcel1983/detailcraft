/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-tell.js: the rules for the connections and the places of the model as they are shown: a sign for each place, a rule in a few words, and why a place got what it got. No DOM.
 * Lengths are in the units of the drawings when it is called inside withUnits (dim-style.js).
 *
 *   signOf(rec, item) → { sign, tone, shape }      sign: the number of the rule, or a letter or mark for what no rule decides; tone: a color of the page; shape: 'round' something goes or stands there, 'ring' it stands
 *                                                  there as its rule asks, 'square' it waits for somebody. What it is can be told without the color
 *   placeAt(state, item) → [x, y, z]               where its mark goes: a little way along the piece that arrives, so that two pieces at one point have a mark each
 *   ruleTitle(rule)          its name, or what it is for                 forText(rule)       'Beam to column, W12*, depth 200 to 470 mm'
 *   putText(state, rule)     what it puts: the kind and its templates    rowText(state, item) what goes in at a place: 'Shear tabs, PC 4'     connText(state, conn)  what stands there
 *   triedLines(state, plan, item, labelOf) → [{ is: 'yes' | 'no' | '', text }]       each rule for that type of place, from the first to the one that decided, and why
 *   changesOf(conn, row) → [{ label, from, to }]   the settings that would change where the kind stays the same
 *   ruleFrom(state, { conn } | { item }) → { rule, template | null } | null      a rule for places like that one, with what is there now. template: one that is not in the project yet (rule.put.tpl names it by its id)
 *   placeRule(rules, rule, plan, key) → where in the list a new rule goes: before the one that decides that place now, else after all but those for any place
 *   leftTable(state, items, labelOf, told) → rows for csv.js
 */
import { t, has as hasKey } from './i18n.js';
import { getProfile } from './profiles.js';
import { sizeText, tenthText, dimStyle } from './dim-style.js';
import { nodeName } from './model.js';
import { commandOf, nearBy } from './conn-nodes.js';
import { connKind, newParams, membersOf } from './conn-kinds.js';
import { DEFAULTS_OF, CHECK_KEYS, paramLabel, PARAM_CHOICES } from './connections.js';
import { templateFromConn, sameTemplate, freeTemplate } from './conn-templates.js';
import { indexOf } from './conn-index.js';
import { CONDITIONS, factsOf, whyNotFit } from './conn-rules.js';
import { asksForce } from './conn-rules-force.js';
import { whyText, strengthText } from './conn-rules-say.js';
import { unitSet, typedName, toShown } from './aisc/report.js';

const LOOKS = { new: ['green', 'round'], ok: ['green', 'ring'], stale: ['ochre', 'square', '!'], hand: ['blue', 'round', 'hand'], gen: ['blue', 'round', 'gen'], shut: ['line', 'square', 'shut'], wait: ['red', 'square', '\u00d7'], left: ['line', 'square', 'left'], none: ['ochre', 'square', '?'], free: ['line', 'round', '\u2013'], 'no-kind': ['line', 'square', '\u00d7'], sizes: ['line', 'square', '\u2260'], add: ['green', 'round', '+'], check: ['ochre', 'square', '!'] };
export const STATE_ORDER = Object.freeze(['stale', 'wait', 'check', 'none', 'no-kind', 'sizes', 'shut', 'left', 'free', 'new', 'add', 'hand', 'gen', 'ok']);
export const BARE = Object.freeze(new Set(['wait', 'none', 'left', 'free', 'no-kind', 'sizes']));   // those with no connection, and none on its way
export const numberOf = (rec, id) => (rec?.rules || []).findIndex((r) => r.id === id) + 1;
export function signOf(rec, item) {
  const [tone, shape, s] = LOOKS[item.state] || LOOKS.none, n = !s && numberOf(rec, item.rule);
  return { sign: s ? (/^[a-z]+$/.test(s) ? t('rules.sign.' + s) : s) : n ? String(n) : '+', tone, shape };
}

export function placeAt(state, item, member = (id) => state.members.find((m) => m.id === id)) {
  const m = member(item.member); if (!m) return null; const a = item.end ? m[item.end] : m.start, b = item.end === 'start' || !item.end ? m.end : m.start, d = [0, 1, 2].map((k) => b[k] - a[k]), L = Math.hypot(...d) || 1;
  if (!item.end) {   // it passes over the other: where the two are nearest
    const o = item.members.map(member).find((q) => q && q !== m); if (!o) return a.map((v, k) => v + d[k] / 2);
    const u = [0, 1, 2].map((k) => o.end[k] - o.start[k]), w = [0, 1, 2].map((k) => a[k] - o.start[k]), D = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], A = D(d, d), B = D(d, u), C = D(u, u), det = A * C - B * B, s = det > 1e-6 * A * C ? Math.max(0, Math.min(1, (B * D(u, w) - C * D(d, w)) / det)) : 0.5;
    return a.map((v, k) => v + d[k] * s);
  }
  if (m.curve || m.type === 'column') return [...a]; const s = Math.min(450, L * 0.13) / L; return a.map((v, k) => v + d[k] * s);
}
export const whereText = (state, item, labelOf, member = (id) => state.members.find((m) => m.id === id)) => {
  const m = member(item.member), o = item.members.filter((id) => id !== item.member).map(labelOf).join(', '), at = m && item.end ? nodeName(state, m[item.end]) : ''; return [o, at].filter(Boolean).join(', ');
};

// ---- a rule in words ----
const typeText = (on) => t('rules.type.' + on);
const famText = (k) => { const key = 'app.kind.' + k.toLowerCase(); return hasKey(key) ? t(key) : k; };
const unit = () => (dimStyle().units === 'ftin' ? '' : ' mm');
const DEG = '\u00b0', plainNum = (v) => String(Math.round(v * 100) / 100 + 0);
function span([lo, hi], show, u) { return lo === null ? t('rules.span.to', { to: show(hi) + u }) : hi === null ? t('rules.span.from', { from: show(lo) + u }) : t('rules.span', { from: show(lo), to: show(hi) + u }); }
export const isSquare = (w) => !!w && [w.plan, w.slope].every((r) => r && !r[0] && r[1] === 1);
export function askText(k, w) {
  const v = w[k];
  if (k === 'depth') return t('rules.ask.depth', { span: span(v, sizeText, unit()) });
  if (k === 'plan' || k === 'slope') return t('rules.ask.' + k, { span: span(v, plainNum, DEG) });
  if (k === 'V' || k === 'N' || k === 'M') { const kind = k === 'M' ? 'moment' : 'force', set = unitSet(dimStyle()); return t('rules.ask.' + k.toLowerCase(), { span: span(v, (x) => plainNum(toShown(x, kind, set)), ' ' + typedName(kind, set)) }); }
  if (k === 'fam' || k === 'sfam') return t('rules.ask.' + k, { what: v.map(famText).join(', ') });
  if (k === 'at') return v.length > 1 ? t('rules.ask.at', { what: v.map((f) => t('rules.face.' + f)).join(', ') }) : t('rules.ask.at-' + v[0]);
  if (k === 'force') return t('rules.force.' + v);
  return k === 'profile' ? v : t('rules.ask.' + k, { what: v });
}
export function forText(rule) {
  const w = rule.when || {}, sq = isSquare(w), l = CONDITIONS.filter((k) => w[k] !== undefined && !(sq && (k === 'plan' || k === 'slope'))).map((k) => askText(k, w)); return [typeText(rule.on), ...l, ...(sq ? [t('rules.angle.square')] : [])].join(', ');
}
export const ruleTitle = (rule) => rule.name || (rule.put.do === 'size' && rule.on === 'any' ? t('rules.put.size') : [typeText(rule.on), rule.when?.profile].filter(Boolean).join(', '));
const kindText = (cmd) => t('input.cmd.connect.' + cmd);
export function putText(state, rule) {
  const p = rule.put; if (p.do === 'size') return t('rules.put.size'); if (p.do === 'leave') return p.note ? t('rules.put.leave-note', { note: p.note }) : t('rules.put.leave');
  if (p.do === 'own') return (state.ownConns || []).find((d) => d.id === p.own)?.name || t('rules.put.gone');
  const names = p.tpl.map((id) => (state.connTemplates || []).find((x) => x.id === id)?.name || t('rules.put.gone')); return names.length ? t('rules.put.tpls', { kind: kindText(p.cmd), list: names.join(', ') }) + (rule.strong ? '. ' + t('rules.put.strong') : '') : t('rules.put.no-tpl', { kind: kindText(p.cmd) });
}
const ownName = (state, c) => (c.extra?.own && (state.ownConns || []).find((d) => d.id === c.extra.own)?.name) || '';
export function rowText(state, item) {
  if (!item.row) return ''; const own = ownName(state, item.row); if (own) return own;
  const x = item.tpl && (state.connTemplates || []).find((q) => q.id === item.tpl); return x ? t('rules.put.tpls', { kind: kindText(commandOf(item.row)), list: x.name }) : kindText(commandOf(item.row));
}
export const connText = (state, c) => ownName(state, c) || t('app.props.' + connKind(c));

export function triedLines(state, plan, item, labelOf = (id) => id) {
  const rec = state.connRules, sides = plan.sides?.(item)?.filter(Boolean), out = [], tries = new Map((item.tries || []).map((x) => [x.rule, x.why])), say = (is, text) => out.push({ is, text });
  if (item.state === 'free' || item.state === 'no-kind' || item.state === 'sizes') { say('no', t('rules.told.' + item.state)); return out; }
  if (item.state === 'gen') { say('yes', t('rules.told.gen')); return out; }
  if (item.state === 'hand') say('yes', t(item.edited ? 'rules.told.edited' : 'rules.told.hand'));
  for (const [i, r] of (rec?.rules || []).entries()) {
    if (!sides?.length) break; const whys = sides.map((f) => whyNotFit(r, f)), v = { n: i + 1, name: ruleTitle(r) }; if (whys.every((w) => w === 'on')) continue;   // a rule for another type of place says nothing of this one
    if (r.off) { say('', t('rules.told.off', v)); continue; }
    const kept = item.held && item.rule === r.id;   // it was put with forces that are not known now
    if (!whys.includes(null) && !kept) { const w = r.when || {}, k = whys.find((x) => x !== 'on'); if (['force', 'V', 'N', 'M'].includes(k) && w.force !== 'none' && !sides.some((f) => f.force)) { say('no', t(plan.waits ? 'rules.told.no-force-yet' : 'rules.told.no-force', { ...v, what: askText(k, w) })); continue; } say('no', t('rules.told.asks', { ...v, what: askText(k, w) })); continue; }
    const why = tries.get(r.id); if (why) { say('no', t('rules.told.cannot', { ...v, why: whyText(why, labelOf) })); if (r.next) continue; break; }
    if (item.rule !== r.id && item.state !== 'hand') continue; say(item.state === 'hand' ? '' : 'yes', t(r.put.do === 'leave' ? 'rules.told.leaves' : item.state === 'hand' ? 'rules.told.would' : 'rules.told.takes', { ...v, note: r.put.note || '' })); if (kept && (asksForce(r) || r.strong)) say('', t('rules.told.held')); if (item.strength) say(item.strength.status === 'ok' ? 'yes' : '', strengthText(item.strength)); break;
  }
  if (item.state === 'shut') say('no', whyText(item.why, labelOf));
  if (item.state === 'none' || item.why?.code === 'no-rule') say('no', t('rules.told.none'));
  return out;
}

export function changesOf(c, row) {
  if (!row || c.type !== row.type) return []; const base = { ...newParams(c.type), ...DEFAULTS_OF[c.type] }, was = { ...base, ...c.params }, now = { ...base, ...row.params }, val = (k, v) => (PARAM_CHOICES[k] && hasKey('app.conn.choice.' + k.toLowerCase() + '.' + v) ? t('app.conn.choice.' + k.toLowerCase() + '.' + v) : String(v)), out = [];
  for (const k of Object.keys(now)) if (k !== 'boltStd' && !CHECK_KEYS.has(k) && (typeof now[k] === 'number' ? Math.abs(now[k] - Number(was[k] ?? 0)) > 0.01 : String(now[k] ?? '') !== String(was[k] ?? ''))) out.push({ key: k, label: paramLabel(c.type, k), from: val(k, was[k]), to: val(k, now[k]) });
  return out;
}

// ---- a rule from a place ----
export const NEW_RULE = 'l' + 9e15, newTemplate = (n) => 't' + (9e15 + n);   // names while they are being written: a project never gets as far
const about = (v) => (v <= 1 ? [null, 1] : [Math.max(0, Math.round(v) - 2), Math.round(v) + 2]);
export function ruleFrom(state, { conn = null, item = null }) {
  const c = conn && state.connections.find((x) => x.id === conn), ids = c ? membersOf(c).filter(Boolean) : item?.members || []; if (!ids.length) return null;
  const near = nearBy(state, ids), n = indexOf(near).nodes.find((q) => (c ? q.conn === c.id : q.key === item.key)); if (!n?.type) return null; const f = factsOf(near)(n), when = {}; if (!f) return null;
  when.profile = f.profile; if (f.support && !['foot', 'head'].includes(n.type)) when.support = f.support;
  if (f.at) when.at = [f.at]; if (f.plan !== null) when.plan = about(f.plan); if (['column', 'girder', 'over', 'brace'].includes(n.type)) when.slope = about(f.slope);
  const name = (what) => (what + ' ' + f.profile).trim().slice(0, 60); let put = null, template = null;
  if (c?.extra?.own) put = { do: 'own', own: c.extra.own };
  else {
    const cmd = c ? commandOf(c) : n.offers[0]?.cmd || null, on = n.type; if (!cmd) return { rule: { id: NEW_RULE, name: name(typeText(on)), on, when, put: { do: 'leave' } }, template };
    put = { do: 'make', cmd, tpl: [] };
    if (c) { const list = state.connTemplates || [], x = templateFromConn(c, (kindText(cmd) + ' ' + f.profile).slice(0, 40)), had = x && sameTemplate(list, x); if (had) put.tpl = [had.id]; else if (x) { template = { ...x, name: freeTemplate(list, x), id: newTemplate(1) }; put.tpl = [template.id]; } }
  }
  return { rule: { id: NEW_RULE, name: name(typeText(n.type)), on: n.type, when, put }, template };
}
export function placeRule(rules, plan = null, key = null) {
  const i = key && plan?.items.find((x) => x.key === key), by = i?.rule ? rules.findIndex((r) => r.id === i.rule) : -1; if (by >= 0) return by; let n = rules.length; while (n > 0 && rules[n - 1].on === 'any') n--; return n;
}

export function leftTable(state, items, labelOf, told) {
  const by = new Map(state.members.map((m) => [m.id, m])), get = (id) => by.get(id);
  return [[...['piece', 'profile', 'node', 'where', 'state', 'why', 'note'].map((k) => t('rules.col.' + k))], ...items.map((i) => [labelOf(i.member), get(i.member)?.profile || '', i.type ? typeText(i.type) : '', whereText(state, i, labelOf, get), t('rules.state.' + i.state), told(i).why, told(i).note])];
}
export { typeText, famText, kindText, tenthText };
