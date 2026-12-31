/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words are in the language file (rules.*) */
/**
 * conn-rules-plan.js: what the rules of a project (conn-rules.js) say of each place of its model, and doing it. No DOM. Nothing is changed before applyPlan.
 *
 *   planRules(state, { only, solved, forces }) → { items, rules, counts }        (planSteps: the same, stopping between its searches)
 *     only     member ids: just the places of these, in a short time in a large model (after a change of profile)
 *     solved   { frame, sol } of the analysis of the model as it is now (conn-rules-force.js solvedNow); the forces the engineer gave at the ends are read without it, and come first
 *     forces   (member id, 'start' | 'end') → { V, N, M, fixed } kN, kN·m, or null: in place of both
 *     items    [{ key, type, member, end, members, state, conn, rule, row?, tpl?, why?, strength?, held? }]     conn: the connection there, or null; rule: the id of the rule that takes the place, or null
 *       'new'     nothing is there, and row goes there                      'ok'     as its rule asks
 *       'stale'   made by a rule, and it now asks for row (or, with no row, for nothing that can be made: why). The connection stays until somebody says so
 *       'hand'    put by a person, or changed since (edited: true)          'gen'    a form's
 *       'shut'    it would change, and it is locked or sent (why)           'wait'   a rule takes the place and nothing of what it says can be made: why, the first cause
 *       'left'    a rule leaves it without one: why.vars.note               'none'   no rule takes it
 *       'free', 'no-kind', 'sizes'    no rule could: see conn-index.js bareOf
 *              tries [{ rule, why }]     the rules that took the place and could make nothing there, in order, when there are any
 *              strength { status: 'ok' | 'none', … }     where its rule asks for the strength check: as conn-rules-force.js says it, and 'none' where no force is known (waits: the analysis has not been run)
 *              held     the forces it was made with are of an analysis that is not run now: what does not hang on them is looked at, and the rest is left as it was
 *     waits    a rule asks for forces, and the analysis of the project has not been run for the model as it is
 *     sides    (item) → [facts, facts from the other side | null]      what the rules asked of the place (conn-rules.js factsOf); null for one they are not asked about
 *     rules    [{ id, takes, fits, warn }]     how many places it takes, how many it would alone; warn: 'covered' the rules before it take all of them, 'unused' there is none in this model
 *     counts   { new, ok, … }: how many of each state
 *   jointOf(state, item) → { parts, bolts }      what the connection of an item (its row) would be, built by itself on a copy of the members it joins: for the picture before it is put
 *   checkPlan(state, plan, { keys, built }) → { made, clashes: [{ keys, text }] }     the whole model built once with those rows in it: what is wrong then that is not now, and at which places
 *   applyPlan(tx, plan, keys?) → { added, changed, replaced, failed: [{ key, why }] }     inside model.change(). keys: a Set of the items' keys; without it every new and stale one
 *   withProfile(state, ids, to) → { again, stay }       the connections at these members that would no longer be as their rule asks, had they that profile: what can be made again, and what no longer can
 *   follow(tx, ids, conns) → n    in the open edit that gave them the profile: makes those connections (a Set of ids) as their rules ask now
 *   backToRule(state, id, { solved }) → { row, rule, same } | { why }        what the rule for a connection's place asks for, whoever changed it (same: it is that already); giveBack(tx, id, back) does it
 *
 * A template goes in when it can be made there with no fault and no new warning, also with what is on the other side of the same web. Its strength is checked only where its rule asks for it and forces are known; else nothing is said of it but that.
 */
import { t } from './i18n.js';
import { build } from './build.js';
import { DEFAULTS_OF, newParams, newOne, kindOfType, kindAsk, kindHas, membersOf } from './conn-kinds.js';
import './conn-all.js';
import { CHECK_KEYS, findBraceEnds } from './connections.js';
import { indexOf, indexSteps, bareOf } from './conn-index.js';
import { nearBy, commandOf, placeOf } from './conn-nodes.js';
import { shutTo, pairOf } from './autopilot-left.js';
import { proposeSteps } from './autopilot.js';
import { fitEndPlate } from './conn-templates.js';
import { factsOf, choose, takes, CONDITIONS } from './conn-rules.js';
import { forceSource, asksForce, needsForce, needForces } from './conn-rules-force.js';
import { printOf, isRuled, askedOf, sidesOf } from './conn-by.js';
import { ownerOf } from './hand-welds.js';

export const STATES = Object.freeze(['new', 'ok', 'stale', 'hand', 'gen', 'shut', 'wait', 'left', 'none', 'free', 'no-kind', 'sizes']);
const SUITS = new Set(['tubeWay', 'colJoin', 'epThru']);   // how a plate or angles meet a tube is the column's matter; with any other number changed it is no longer the template
export const OWN_AT = { column: 'column', girder: 'girder', pair: 'line', foot: 'foot', top: 'head' };
const r1 = (v) => Math.round(v * 10) / 10 + 0, run = (steps) => { for (;;) { const r = steps.next(); if (r.done) return r.value; } };
const fullOf = (row, id) => ({ ...row, id, params: { ...DEFAULTS_OF[row.type], ...row.params } });

/** What a rule asks beside the forces. */
const apart = (r) => { const when = { ...r.when }; for (const k of CONDITIONS.slice(CONDITIONS.indexOf('force'))) delete when[k]; return { ...r, when }; };

/** (row, ids, P, beside) → null, or why it is not made there: the first fault, or the first warning that there is not without it. beside: connections that stand there already, whole. Places that look the same from P are tried once.
 *  .strength(row, ids, P, beside, source, forces) → what the source (conn-rules-force.js) says of it with these forces, worked out once for the same places and forces */
export function trier(state) {
  const by = new Map(state.members.map((m) => [m.id, m])), seen = new Map(), bare = new Map(), same = new Map(), strong = new Map();
  const like = (m) => { let k = same.get(m.id); if (k === undefined) { const { id, name, start, end, gen, phase, panel, attach, react, ...rest } = m; same.set(m.id, k = JSON.stringify(rest) + (m.curve ? start.join() + end.join() : '')); } return k; };
  const setup = (row, ids, P, beside) => {
    const list = ids.map((id) => by.get(id)), at = (q) => r1(q[0] - P[0]) + ',' + r1(q[1] - P[1]) + ',' + r1(q[2] - P[2]), where = list.map((m) => like(m) + at(m.start) + ';' + at(m.end)).join('/');
    const say = ({ id, by, type, params, extra, design, ...ends }) => [type, params, extra, design, Object.values(ends).map((v) => (ids.includes(v) ? ids.indexOf(v) : v))], there = JSON.stringify(beside.map(say)) + where;
    return { there, key: JSON.stringify(say(row)) + there, make: () => ({ ...state, members: list.map((m) => (m.attach && !ids.includes(m.attach) ? { ...m, attach: undefined } : m)), connections: beside, footings: [], stairs: [], bolts: [], welds: [], edgeWelds: [], plant: [], gens: [], groups: undefined, rc: undefined }) };
  };
  const trial = (row, ids, P, beside = []) => {
    const { there, key, make } = setup(row, ids, P, beside); if (seen.has(key)) return seen.get(key); const alone = make();
    let old = bare.get(there); if (!old) bare.set(there, old = new Set(build(alone).problems.map((p) => p.text)));
    const made = build({ ...alone, connections: [...beside, fullOf(row, 'j0')] }), off = made.parts.find((q) => q.holes?.some((h) => h.x < h.d / 2 || h.x > q.length - h.d / 2)), now = made.problems.filter((p) => !p.aside && !old.has(p.text)), hard = now.find((p) => p.hard);
    const why = hard ? { code: 'cannot', vars: { why: hard.text } } : off ? { code: 'cannot', vars: { why: t('build.err.hole-off', { part: [off.role, off.name].filter(Boolean).join(' ') }) } } : now.length ? { code: 'warns', vars: { why: now[0].text } } : null;
    seen.set(key, why); return why;
  };
  trial.strength = (row, ids, P, beside, source, F) => {
    const { key, make } = setup(row, ids, P, beside), k = JSON.stringify(F) + key; let s = strong.get(k);
    if (!s) { const c = fullOf(row, 'j0'), st = { ...make(), connections: [...beside, c] }; strong.set(k, s = source.strength(st, c, build(st), F)); } return s;
  };
  return trial;
}

/** A template at a place: { row } or { why }. */
function fromTemplate(state, base, tpl, ctx) {
  const c = { ...base }; delete c.params; const type = c.type, params = { ...DEFAULTS_OF[type], ...tpl.params };
  for (const [k, d] of Object.entries(newParams(type))) if (params[k] === undefined) params[k] = d;
  const own = kindHas(c, 'fit'), fit = own?.(state, c, params, ctx) || (type === 'endplate' ? fitEndPlate(state, c, params, ctx) : { params, changes: [], skip: null });
  if (fit.skip) return { why: { code: 'fit-none', vars: { reason: fit.skip } } };
  const x = fit.changes.find((q) => !SUITS.has(q.key)); if (x) return { why: { code: 'fit', vars: { type, param: x.key, from: x.from, to: x.to, reason: x.why } } };
  const out = { ...fit.params }; for (const k of CHECK_KEYS) delete out[k]; for (const [k, d] of Object.entries(newParams(type))) if (out[k] === d) delete out[k];
  return { row: { ...c, params: { ...out, ...(Object.hasOwn(newParams(type), 'boltStd') ? { boltStd: 1 } : {}) }, ...(tpl.extra ? { extra: structuredClone(tpl.extra) } : {}), ...(tpl.design ? { design: structuredClone(tpl.design) } : {}) } };
}
/** The connections that forms made. */
const formsOwn = (state) => new Set((state.gens || []).flatMap((g) => Object.values(g.made?.c || {}).map((v) => v[0])));

export const planRules = (state, options) => run(planSteps(state, options));
export function* planSteps(full, { only = null, solved = null, forces = null, back = null } = {}) {
  const rec = full.connRules, rules = rec?.rules || [], own = only && new Set(only), state = own ? nearBy(full, only) : full;
  const X = yield* indexSteps(state); yield;
  const F = needForces(rules) ? forceSource(state, solved, forces) : null, facts = factsOf(state, { forces: F?.at || null }), by = new Map(state.members.map((m) => [m.id, m])), conns = new Map(state.connections.map((c) => [c.id, c])), tpls = new Map((state.connTemplates || []).map((x) => [x.id, x])), owns = new Map((state.ownConns || []).map((x) => [x.id, x]));
  const forms = formsOwn(state), shut = shutTo(full), trial = trier(state), joints = new Map(), items = [], use = new Map(rules.map((r) => [r.id, { id: r.id, takes: 0, fits: 0, warn: null }]));
  for (const n of X.nodes) if (n.joint) joints.set(n.joint.beam + ':' + n.joint.end, n.joint);
  const ctx = { by, joint: (beam, end) => joints.get(beam + ':' + end) };
  const holds = new Map(); for (const c of state.connections) for (const k of kindAsk(c, 'takes', c) || []) holds.set(k, c.id);
  let braces = null; const atBrace = (n, P) => { if (!braces) { braces = new Map(); for (const j of findBraceEnds(state)) braces.set(j.brace + ':' + j.end, j); } const l = [...n.members]; for (const e of n.ends) { const j = braces.get(e); if (j) l.push(j.support, ...j.others); } for (const j of braces.values()) if (l.includes(j.support) && Math.hypot(...by.get(j.brace)[j.end].map((v, i) => v - P[i])) < 1) l.push(j.brace); return [...new Set(l)].filter((id) => by.has(id)); };
  const ruled = new Set(state.connections.filter((c) => c.by && !forms.has(c.id) && (c.id === back || isRuled(c))).map((c) => c.id)); if (back) ruled.add(back);
  // what the program would put, as if what the rules made were not there
  let sized = null, sizedLeft = null;
  function* size() {
    if (sized) return; const p = yield* proposeSteps({ ...state, connections: state.connections.filter((c) => !ruled.has(c.id)) }); sized = new Map(); sizedLeft = new Map();
    for (const i of p.items) sized.set(placeOf(i.conn), i.conn);
    for (const l of p.left) { const k = l.about.map((a) => a.id).join('|'); if (!sizedLeft.has(k)) sizedLeft.set(k, l); }
  }
  const pointOf = (n) => { const m = by.get(n.member); return n.end ? m[n.end] : m.start; };
  const baseRow = (n, cmd) => { const c = n.conn && conns.get(n.conn), o = n.offers.find((q) => q.cmd === cmd); if (o) return o.row; return c && commandOf(c) === cmd ? { type: c.type, ...kindOfType(c.type).place(c), ...(cmd === 'weldflanges' ? { params: { flangeJoin: 1 } } : {}) } : null; };
  /** What rule r puts at n: { row, tpl?, strength? } | { why } | { note }. held: the connection that stands there, made with forces that are not known now */
  function* put(n, r, f, held) {
    const p = r.put; if (p.do === 'leave') return { note: p.note || '' };
    const P = pointOf(n), ids = n.type === 'brace' ? atBrace(n, P) : n.members;
    if (p.do === 'size') {
      yield* size(); const row = sized.get(n.key) || [...n.ends].map((e) => sized.get('end:' + e)).find(Boolean); if (row) return { row: newOne(state, row) };
      const o = n.members.filter((id) => id !== n.member), l = [n.member + (o[0] ? '|' + o[0] : ''), o[0] + '|' + n.member, n.member, o[0]].map((k) => sizedLeft.get(k)).find(Boolean); return { why: l ? { code: 'left', vars: { left: l } } : { code: 'no-size', vars: {} } };
    }
    if (p.do === 'own') {
      const d = owns.get(p.own); if (!d) return { why: { code: 'own-gone', vars: {} } }; const name = d.name, at = OWN_AT[d.place];
      if (d.adds || !n.kinds.includes(at)) return { why: { code: 'own-place', vars: { name } } }; if (d.face && d.face !== n.joint?.face) return { why: { code: 'own-face', vars: { name, face: d.face } } };
      const e = [...n.ends].map((x) => x.split(':')), row = at === 'line' ? { type: 'ownpair', a: e[0]?.[0], aEnd: e[0]?.[1], b: e[1]?.[0], bEnd: e[1]?.[1] } : at === 'foot' || at === 'head' ? { type: 'ownfoot', column: n.member, end: n.end } : { type: 'ownend', beam: n.joint.beam, end: n.joint.end, column: n.joint.column };
      const made = { ...row, params: {}, extra: { own: p.own } }, why = tried(n, made, ids, P); return why ? { why } : { row: made };
    }
    const base = baseRow(n, p.cmd); if (!base) return { why: { code: 'kind', vars: { cmd: p.cmd, a: f.profile, b: f.support || '' } } };
    let first = null; const no = (why, tpl) => { first ||= { ...why, vars: { ...why.vars, tpl: tpl?.name || '', n: p.tpl.length } }; };
    let list = p.tpl;
    if (held && r.strong) {   // the one that passed with them comes first
      const rank = new Map(list.map((id) => { const x = tpls.get(id), q = x?.type === base.type && commandOf(x) === p.cmd ? fromTemplate(state, base, x, ctx) : null; return [id, q?.row && printOf(q.row) === askedOf(held) ? 0 : 1]; })); list = [...list].sort((a, b) => rank.get(a) - rank.get(b));
    }
    for (const id of list) {
      const tpl = tpls.get(id); if (!tpl) { no({ code: 'tpl-gone', vars: {} }); continue; } if (tpl.type !== base.type || commandOf(tpl) !== p.cmd) { no({ code: 'tpl-kind', vars: { cmd: p.cmd } }, tpl); continue; }
      const got = fromTemplate(state, base, tpl, ctx); if (got.why) { no(got.why, tpl); continue; }
      const why = tried(n, got.row, ids, P); if (why) { no(why, tpl); continue; }
      let strength = null;
      if (r.strong) {
        const q = F.forcesFor(got.row); if (q) { const x = near(n, ids); strength = trial.strength(got.row, x.list, P, x.beside, F, q); yield; if (strength.status !== 'ok') { no(strength.why, tpl); continue; } } else strength = { status: 'none', ...(F.waits ? { waits: true } : {}) };
      }
      return { row: got.row, tpl: id, ...(strength ? { strength } : {}) };
    }
    return { why: first || { code: 'no-tpl', vars: { cmd: p.cmd } } };
  }
  // two beams on the two sides of one web may share their bolts: the second one is tried with what the first one has. A connection of a rule that comes later waits for this one instead
  const facing = new Map(), done = new Map(), order = new Map(X.nodes.map((n, i) => [n, i])), slot = (n) => n.joint && n.joint.face !== 'flange' && n.joint.column;
  for (const n of X.nodes) if (slot(n)) { const l = facing.get(slot(n)); if (l) l.push(n); else facing.set(slot(n), [n]); }
  const across = (n) => { if (!slot(n)) return []; const P = pointOf(n); return facing.get(slot(n)).filter((o) => { if (o === n) return false; const Q = pointOf(o); return Math.hypot(P[0] - Q[0], P[1] - Q[1]) < 100 && Math.abs(P[2] - Q[2]) < 1000; }); };
  const has = (o, n) => (done.has(o) ? done.get(o) : o.conn && (!ruled.has(o.conn) || order.get(o) < order.get(n)) ? conns.get(o.conn) : null);
  const near = (n, ids) => { const beside = across(n).map((o) => has(o, n)).filter(Boolean); return { beside, list: beside.length ? [...new Set([...ids, ...beside.flatMap(membersOf)])].filter((id) => by.has(id)) : ids }; };
  const tried = (n, row, ids, P) => { const no = trial(row, ids, P); if (no) return no; const { beside, list } = near(n, ids); if (!beside.length) return null; const why = trial(row, list, P, beside); return why && { code: 'across', vars: { ...why.vars, why: String(why.vars.why).replace(/\bj\d+\b/g, (q) => (conns.has(q) ? q : membersOf(beside.find((x) => x.id === q) || row)[0])), on: beside[0].beam || membersOf(beside[0])[0] } }; };
  const usedEnds = new Set(), usedKeys = new Set(); let k = 0;
  for (const n of X.nodes) {
    if (own && !n.members.some((id) => own.has(id)) && !across(n).some((o) => o.members.some((id) => own.has(id)))) continue; if (back && n.conn !== back) continue; if (++k % 200 === 0) yield;
    const c = n.conn ? conns.get(n.conn) : null; if (!n.type) { if (c) items.push({ key: n.key, type: null, member: n.member, end: n.end, members: n.members, conn: n.conn, rule: null, state: forms.has(c.id) ? 'gen' : 'hand' }); continue; }
    if (!c && (n.rests || !n.offers.length || (n.type === 'over' && X.held.pairs.has(pairOf(...n.members))) || (!n.key.startsWith('head:') && [...n.ends].some((e) => X.held.ends.has(e) || usedEnds.has(e))))) continue;
    const item = { key: n.key, type: n.type, member: n.member, end: n.end, members: n.members, conn: n.conn, rule: null, state: 'none' }, sides = [facts(n), facts(n, true)], quiet = n.quiet && !c;
    const held = F?.waits && c?.by && sides.every((f) => !f?.force) ? c : null, asks = held ? rules.map((r) => (!asksForce(r) ? r : r.id === c.by.r ? apart(r) : { ...r, off: true })) : rules;
    for (const r of asks) if (!(quiet && r.on === 'any') && takes(r, sides)) use.get(r.id).fits++;
    let got = null, first = null, i = -1;
    if (c && !ruled.has(c.id)) { i = choose(asks, sides, 0, quiet); if (i >= 0) { item.rule = rules[i].id; use.get(rules[i].id).takes++; } item.state = forms.has(c.id) ? 'gen' : 'hand'; if (c.by && item.state === 'hand') item.edited = true; items.push(item); continue; }
    for (;;) {
      i = choose(asks, sides, i + 1, quiet); if (i < 0) break; const r = rules[i]; use.get(r.id).takes++; if (held && needsForce(r)) item.held = true;
      got = yield* put(n, r, sides[0], held); if (got.row) { const taken = (kindAsk(got.row, 'takes', got.row) || []).find((q) => (holds.has(q) && holds.get(q) !== n.conn) || usedKeys.has(q)); if (taken) got = { why: { code: 'taken', vars: {} } }; }
      if (!got.why) { item.rule = r.id; break; } first ||= { why: got.why, rule: r.id }; (item.tries ||= []).push({ rule: r.id, why: got.why }); if (!r.next) break;
    }
    if (got?.why || (!got && first)) { got = { why: first.why }; item.rule = first.rule; }
    if (!got) { if (quiet) continue; item.state = c ? 'stale' : 'none'; if (c) item.why = { code: 'no-rule', vars: {} }; }
    else if (got.note !== undefined) { item.state = c ? 'stale' : 'left'; item.why = { code: 'left-by', vars: { note: got.note } }; }
    else if (got.why) { const no = c ? null : n.offers[0] && shut(n.offers[0].row); item.state = c ? 'stale' : no ? 'shut' : 'wait'; item.why = no ? { code: no.code, vars: { ...no.vars, id: no.id } } : got.why; }
    else if (c && !back && askedOf(c) === printOf(got.row) && (c.extra?.own || null) === (got.row.extra?.own || null)) item.state = 'ok';
    else { item.state = c ? 'stale' : 'new'; item.row = got.row; if (got.tpl) item.tpl = got.tpl; if (c) item.swap = c.type !== got.row.type; }
    if (got?.strength) item.strength = got.strength;
    if (slot(n)) { const now = item.row && !(c && shut(c)) && !shut(item.row) ? fullOf(item.row, c?.id || 'j' + (8e14 + order.get(n))) : c; if (now) done.set(n, now); }
    if (item.row) { const no = (c && shut(c)) || shut(got.row); if (no) { item.state = 'shut'; item.why = { code: no.code, vars: { ...no.vars, id: no.id } }; } else { for (const e of n.ends) usedEnds.add(e); for (const q of kindAsk(got.row, 'takes', got.row) || []) usedKeys.add(q); } }
    items.push(item);
  }
  yield;
  if (!own && !back) { const told = new Set(items.map((i) => i.key)); for (const b of bareOf(state, X)) if (b.code !== 'open' && !(b.key && told.has(b.key))) items.push({ key: b.key || 'bare:' + b.id + ':' + (b.end || ''), type: null, member: b.id, end: b.end, members: [b.id, ...(b.on ? [b.on] : [])], conn: null, rule: null, state: b.code, why: { code: b.code, vars: b.vars } }); }
  for (const r of rules) { const u = use.get(r.id); if (!r.off && !own) u.warn = !u.fits ? 'unused' : !u.takes ? 'covered' : null; }
  const counts = {}; for (const i of items) counts[i.state] = (counts[i.state] || 0) + 1;
  return { items, rules: [...use.values()], counts, waits: !!F?.waits, sides: (i) => { const n = X.by.get(i.key); return n?.type ? [facts(n), facts(n, true)] : null; } };
}
export function jointOf(state, item) {
  const ids = new Set([...item.members, ...membersOf(item.row)].filter(Boolean)), near = nearBy(state, [...ids]);   // with what is around it: a gusset may lie against two pieces
  const made = build({ ...near, connections: [fullOf(newOne(near, item.row), 'j0')], footings: [], stairs: [], bolts: [], welds: [], edgeWelds: [], plant: [], gens: [], groups: undefined, rc: undefined });
  return { parts: made.parts.filter((p) => p.conn === 'j0' && !p.member), bolts: made.bolts.filter((b) => b.conn === 'j0') };
}

const doable = (plan, keys) => plan.items.filter((i) => i.row && (i.state === 'new' || i.state === 'stale') && (!keys || keys.has(i.key)));
/** The row that goes in place of c: what the rule asks, on the side where a mirror had put it. */
function withSides(row, c) {
  if (!c?.by?.q || c.type !== row.type) return row; const s = sidesOf(c); if (row.params?.dblSides === 2) delete s.dblSides;
  return { ...row, params: { ...row.params, ...s } };
}
/** What a connection keeps beside its settings when the rule makes it again: the footing its plate stands on. */
const besides = (row, c) => { const { footing, footingAt } = c.extra || {}, x = { ...(row.extra || {}), ...(footing ? { footing, ...(footingAt ? { footingAt } : {}) } : {}) }; return Object.keys(x).length ? x : null; };
export function checkPlan(state, plan, { keys = null, built = null } = {}) {
  const list = doable(plan, keys), gone = new Map(list.filter((i) => i.conn).map((i) => [i.conn, i])), at = new Map(state.connections.map((c) => [c.id, c])), of = new Map(), out = [];
  for (const c of state.connections) { const i = gone.get(c.id); if (!i) out.push(c); else if (!i.swap) { const x = besides(i.row, c); out.push({ ...fullOf(withSides(i.row, c), c.id), ...(x ? { extra: x } : {}) }); of.set(c.id, i); } }
  let n = 9e14; for (const i of list) if (!i.conn || i.swap) { const id = 'j' + n++; out.push(fullOf(i.row, id)); of.set(id, i); }
  const say = (p) => (p.ref || '') + '|' + p.text.replace(/\bj\d+\b/g, '#'), was = new Set((built || build(state)).problems.map(say)), made = build({ ...state, connections: out }), clashes = [], told = new Map();
  for (const p of made.problems) {
    if (p.aside || was.has(say(p))) continue; const ref = p.ref ? ownerOf(p.ref) : null, named = [...new Set([ref, ...(p.text.match(/\bj\d+\b/g) || [])])].filter((id) => of.has(id)), hit = named.length ? named.map((id) => of.get(id)) : list.filter((i) => i.members.includes(ref)); if (!hit.length) continue;
    const k = [...new Set(hit.map((i) => i.key))], key = k.join() + '|' + p.text.replace(/\bj\d+\b/g, '#'); if (told.has(key)) continue; told.set(key, 1); clashes.push({ keys: k, text: p.text.replace(/\bj\d+\b/g, (id) => (of.has(id) ? of.get(id).member : at.has(id) ? membersOf(at.get(id))[0] : id)), hard: !!p.hard });
  }
  return { made: list.length, clashes };
}

/** One connection as its rule asks now. The same kind: in place, so its number, its forces and what is drawn of it stay. */
function putRow(tx, row, id, r) {
  const c = id && tx.s.connections.find((x) => x.id === id), by = { r, q: printOf(row) };
  if (!c || c.type !== row.type) { if (c) tx.removeConnections([id]); return tx.addConnection({ ...row, by }); }
  const to = withSides(row, c), params = { ...newParams(c.type), ...DEFAULTS_OF[c.type], ...to.params }; delete params.boltStd; for (const k of CHECK_KEYS) delete params[k];
  tx.updateConnection(id, params);
  if (c.extra || row.extra || c.design || row.design) tx.setConnFields(id, { extra: besides(row, c), design: { ...row.design, ...(c.design?.cases ? { cases: c.design.cases } : {}) } });   // of what the last template said of its check only the forces typed for it stay
  tx.stampConnection(id, by); return id;
}
export function applyPlan(tx, plan, keys = null) {
  const out = { added: 0, changed: 0, replaced: 0, failed: [], ids: [] };
  for (const i of doable(plan, keys)) {
    try { out.ids.push(putRow(tx, i.row, i.conn, i.rule)); out[!i.conn ? 'added' : i.swap ? 'replaced' : 'changed']++; } catch (e) { if (i.conn && i.swap) throw e; out.failed.push({ key: i.key, why: e.message }); }   // one taken out for another that does not go in: nothing of it all
  }
  return out;
}

const staleAt = (state, ids) => planRules(state, { only: ids }).items.filter((i) => i.state === 'stale');
export function withProfile(state, ids, to) {
  const own = new Set(ids); if (!state.connRules || !ids.length || !state.connections.some((c) => c.by)) return { again: [], stay: [] };
  const was = new Set(staleAt(state, ids).map((i) => i.conn)), list = staleAt({ ...state, members: state.members.map((m) => (own.has(m.id) ? { ...m, profile: to } : m)) }, ids).filter((i) => !was.has(i.conn));   // those that were out of date before are no matter of this change
  return { again: list.filter((i) => i.row), stay: list.filter((i) => !i.row) };
}
export function follow(tx, ids, conns) {
  const plan = planRules(tx.s, { only: ids }), keys = new Set(plan.items.filter((i) => i.state === 'stale' && conns.has(i.conn)).map((i) => i.key)); if (!keys.size) return 0;
  const r = applyPlan(tx, plan, keys); return r.changed + r.replaced;
}

export function backToRule(state, id, { solved = null } = {}) {
  const c = state.connections.find((x) => x.id === id); if (!c) return { why: { code: 'gone', vars: {} } }; if (formsOwn(state).has(id)) return { why: { code: 'form', vars: {} } };
  const i = planRules(state, { only: membersOf(c).filter(Boolean), back: id, solved }).items.find((x) => x.conn === id);
  return i?.row && i.state !== 'shut' ? { row: i.row, rule: i.rule, same: !!c.by && printOf(c) === printOf(withSides(i.row, c)) } : { why: i?.why || { code: 'no-rule', vars: {} } };
}
export const giveBack = (tx, id, back) => putRow(tx, back.row, id, back.rule);
