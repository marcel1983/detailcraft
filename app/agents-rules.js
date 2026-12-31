/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: tool names, descriptions and results are read by the assistant program, not shown to the person (as in agents.js) */
/**
 * agents-rules.js: the project's rules for its connections (conn-rules.js) for the person's assistant; agents.js puts these tools with its others.
 *
 *   ruleTools({ M, app, step, known, obj }) → [connection_rules, connection_rules_set, connection_rules_apply]
 *     M() the open model; app.analysis() the Analysis tab's panel, for the forces it found; step(label, fn) one undo step of the assistant; known(ids) refuses unknown members; obj(props, required) a schema; tried: checkPlan, or a stand-in of the tests
 *   END_FORCES, endForcesOn(member, given) → what member_set takes for the engineer's forces at the ends, and the member's react with them; saidForces(react) → as it is told back
 *
 * The rules are the same ones the person writes in Connect all: nothing here decides a connection by itself, and what has no known force is told as not checked.
 */
import { FACES, FORCES, AFTER, RULES_MAX, TPL_MAX, cleanRule } from './conn-rules.js';
import { NODE_TYPES, TYPE_KINDS } from './conn-types.js';
import { STATES, planRules, checkPlan, applyPlan } from './conn-rules-plan.js';
import { solvedNow } from './conn-rules-force.js';
import { whyText } from './conn-rules-say.js';
import { changesOf } from './conn-rules-tell.js';
import { cleanReact, REACT_MAX } from './end-force.js';

const QUIET = new Set(['ok', 'hand', 'gen']), NODES = 500, MOST = 100;
const FORCE = { type: 'number', minimum: -REACT_MAX, maximum: REACT_MAX }, FORCES3 = { type: 'object', properties: { V: FORCE, N: FORCE, M: FORCE }, additionalProperties: false };
export const END_FORCES = { description: 'The forces the engineer\'s drawing gives at the ends of the member: V (kN, over 0 bears down on the support), N (kN, over 0 pulls), M (kN·m). Only what is on the engineer\'s drawing: never a guess. 0 takes one off; what is left out is kept. service: true for service loads (ASD), false for factored ones. Not on a plate.', type: 'object',
  properties: { start: FORCES3, end: FORCES3, service: { type: 'boolean' } }, additionalProperties: false };
export function endForcesOn(m, f) {
  if (m.type === 'plate') throw new Error('A plate has no end forces.'); const had = m.react || {}, on = (e) => ({ ...had[e], ...f[e] });
  return cleanReact({ start: on('start'), end: on('end'), asd: f.service ?? had.asd });
}
export const saidForces = (r) => (r ? { endForces: { ...(r.start ? { start: { ...r.start } } : {}), ...(r.end ? { end: { ...r.end } } : {}), service: !!r.asd } } : {});

export function ruleTools({ M, app, step, known, obj, tried = checkPlan }) {
  const solved = () => solvedNow(app.analysis?.()?.result, M()), text = (maxLength) => ({ type: 'string', maxLength }), IDS = { type: 'array', items: text(80), minItems: 1, maxItems: 1000 }, SPAN = { type: 'array', items: { type: ['number', 'null'] }, minItems: 2, maxItems: 2 };
  const RULE = { type: 'object', additionalProperties: false, required: ['on', 'put'], properties: {
    id: { description: 'Of a rule that is there: it is replaced whole. Left out: a new rule.', ...text(20) }, name: text(60), off: { description: 'true: kept, and not used.', type: 'boolean' },
    on: { description: 'The kind of place: foot (column on its base), head (beam over a column\'s top), column (beam end on a column), girder (beam end on a beam), line (two members end to end), corner, brace, over (a member across another), concrete; any only with put.do size or leave.', type: 'string', enum: [...NODE_TYPES, 'any'] },
    when: { description: 'Only what is asked; the conditions must all hold. profile and support are names with * and commas (W12*, W14*).', type: 'object', additionalProperties: false, properties: {
      profile: text(300), support: text(300), fam: { type: 'array', items: text(8), maxItems: 20 }, sfam: { type: 'array', items: text(8), maxItems: 20 }, depth: { description: '[from, to] mm of the member that arrives; null for no limit. So also V, N, M (kN, kN·m, without sign), plan and slope (degrees).', ...SPAN },
      at: { type: 'array', items: { type: 'string', enum: [...FACES] }, maxItems: 3 }, plan: SPAN, slope: SPAN, material: text(300), phases: text(300), level: text(300), group: text(300), force: { type: 'string', enum: [...FORCES] }, V: SPAN, N: SPAN, M: SPAN } },
    put: { description: 'make: a kind of connection (cmd) with templates of the project, tried in order; own: a connection the person drew; size: the program\'s starting values; leave: no connection, with a note.', type: 'object', additionalProperties: false, required: ['do'], properties: {
      do: { type: 'string', enum: ['make', 'own', 'size', 'leave'] }, cmd: { type: 'string', enum: [...new Set(Object.values(TYPE_KINDS).flat())] }, tpl: { description: 'Templates by id or by name, the first to try first.', type: 'array', items: text(80), maxItems: TPL_MAX }, own: text(80), note: text(200) } },
    strong: { description: 'With make: where the forces are known, only a template that passes the strength check is put. Where they are not, the connection is not checked.', type: 'boolean' }, next: { description: 'true: what cannot be built is given to the next rule.', type: 'boolean' },
  } };
  const byName = (list, v, what) => { const x = list.filter((q) => q.id === v), l = x.length ? x : list.filter((q) => q.name.toLowerCase() === String(v).toLowerCase()); if (l.length !== 1) throw new Error((l.length ? 'More than one ' : 'No ') + what + ' "' + v + '" in the project' + (l.length ? ': name it by its id.' : '.')); return l[0].id; };
  const ofRule = (r, i) => { const { id, name, off, on, when, put, strong, next } = r; return { n: i + 1, id, ...(name ? { name } : {}), ...(off ? { off } : {}), on, when: when || {}, put, ...(strong ? { strong } : {}), ...(next ? { next } : {}) }; };
  const strengthOf = (s) => (s ? { strength: s.status === 'ok' ? { checked: true, method: s.method, forces: s.from, ratio: Math.round(s.ratio * 1000) / 1000 } : { checked: false, why: s.waits ? 'the analysis has not been run for the model as it is' : 'no force is known there' } } : {});
  const place = (i) => { const s = M().state, c = i.conn && s.connections.find((x) => x.id === i.conn); return { key: i.key, ...(i.type ? { type: i.type } : {}), member: i.member, ...(i.end ? { end: i.end } : {}), members: i.members, state: i.state, ...(i.conn ? { connection: i.conn } : {}), ...(i.rule ? { rule: i.rule } : {}),
    ...(i.row && (i.state === 'new' || i.state === 'stale') ? { puts: i.row.type, ...(i.tpl ? { template: i.tpl } : {}) } : {}), ...(i.state === 'stale' && c && i.row ? { changes: changesOf(c, i.row).map((x) => ({ name: x.key, from: x.from, to: x.to })) } : {}), ...(i.why ? { why: whyText(i.why) } : {}), ...strengthOf(i.strength) }; };
  const need = () => { if (!M().state.connRules) throw new Error('The project has no rules for its connections. Write them with connection_rules_set, or use connection_autopilot.'); };
  /** The places an apply would do, tried in the whole model at once. */
  const pick = (a) => {
    need(); if (a.members) known(a.members); const s = M().state, plan = planRules(s, { solved: solved(), ...(a.members ? { only: a.members } : {}) }), can = plan.items.filter((i) => i.row && (i.state === 'new' || i.state === 'stale')), at = new Set(can.map((i) => i.key)), bad = (a.keys || []).filter((k) => !at.has(k));
    if (bad.length) throw new Error('Nothing to put at: ' + bad.slice(0, 10).join(', ') + '. connection_rules gives the keys, with state new or stale.');
    const want = a.keys && new Set(a.keys), list = can.filter((i) => (!want || want.has(i.key)) && (a.again !== false || i.state === 'new')), trial = tried(s, plan, { keys: new Set(list.map((i) => i.key)), built: app.built() }), hit = new Set(trial.clashes.flatMap((c) => c.keys)), go = a.leaveProblems ? list.filter((i) => !hit.has(i.key)) : list;
    return { plan, go, keys: new Set(go.map((i) => i.key)), clashes: trial.clashes, left: list.length - go.length };
  };
  const told = (p) => ({ ...(p.clashes.length ? { problems: p.clashes.slice(0, MOST), problemsTotal: p.clashes.length } : {}), ...(p.left ? { leftForProblems: p.left } : {}), strengthPassed: p.go.filter((i) => i.strength?.status === 'ok').length, strengthNotChecked: p.go.filter((i) => i.strength?.status !== 'ok').length });
  const APPLY = obj({ members: { description: 'Only the places of these members.', ...IDS }, keys: { description: 'Only these places, by key (from connection_rules).', ...IDS }, again: { description: 'false: only the new connections; those that are out of date stay (default true). Connections put or changed by hand are never touched.', type: 'boolean' }, leaveProblems: { description: 'true: leaves out the places where the trial finds something wrong (default false: they are put, and told).', type: 'boolean' } });
  return [
    {
      name: 'connection_rules', group: 'read', untrusted: true, title: 'Rules for the connections',
      description: 'The project\'s own rules for its connections, in the order they are tried (the first that takes a place decides), the templates they can name, and what they say of each place of the model: new (nothing is there yet), stale (made by a rule that now asks for something else), wait (cannot be built, with the reason), none (no rule), left, free, no-kind, sizes, shut (locked or sent), hand, gen and ok. strength tells whether a connection was checked with known forces; one that was not has not been checked at all.',
      inputSchema: obj({ states: { description: 'Only places in these states. Left out: all but ok, hand and gen.', type: 'array', items: { type: 'string', enum: [...STATES] }, maxItems: STATES.length }, members: { description: 'Only the places of these members.', ...IDS }, limit: { description: 'How many places at most (default 100).', type: 'integer', minimum: 1, maximum: NODES }, offset: { type: 'integer', minimum: 0 } }),
      run: (a) => {
        if (a.members) known(a.members); const s = M().state, rec = s.connRules, templates = (s.connTemplates || []).map((x) => ({ id: x.id, name: x.name, type: x.type })), own = (s.ownConns || []).map((x) => ({ id: x.id, name: x.name }));
        const head = { rules: (rec?.rules || []).map(ofRule), afterProfileChange: rec?.after || 'ask', ...(rec?.from ? { standard: { name: rec.from.name, revision: rec.from.rev } } : {}), templates, ...(own.length ? { ownConnections: own } : {}) }; if (!rec) return { ...head, note: 'The project has no rules: Connect all uses the program\'s starting values.' };
        const plan = planRules(s, { solved: solved(), ...(a.members ? { only: a.members } : {}) }), use = new Map(plan.rules.map((r) => [r.id, r])), ask = a.states && new Set(a.states), list = plan.items.filter((i) => (ask ? ask.has(i.state) : !QUIET.has(i.state))), from = a.offset || 0;
        return { ...head, rules: head.rules.map((r) => { const u = use.get(r.id); return { ...r, ...(u ? { places: u.takes, ...(u.warn ? { warning: u.warn === 'covered' ? 'the rules before it take all its places' : 'no place of this model fits it' } : {}) } : {}) }; }), counts: plan.counts, ...(plan.waits ? { analysis: 'Some rules ask for forces and the analysis has not been run for the model as it is.' } : {}), total: list.length, places: list.slice(from, from + (a.limit || 100)).map(place) };
      },
    },
    {
      name: 'connection_rules_set', group: 'edit', rollbackPreview: true, title: 'Change the rules for the connections',
      description: 'Adds, changes, orders or deletes the project\'s rules for its connections. It changes no connection of the model: connection_rules shows what they would do, connection_rules_apply does it. A new rule goes after the others, before those for any place, unless order says so. Which connection goes where is the engineer\'s or the person\'s decision: write only what they said. One undo step.',
      inputSchema: obj({ save: { description: 'Rules to add or to replace.', type: 'array', items: RULE, minItems: 1, maxItems: RULES_MAX }, remove: { description: 'Ids of rules to delete.', type: 'array', items: text(20), minItems: 1, maxItems: RULES_MAX }, order: { description: 'Ids of all the rules that were there before, in their new order.', type: 'array', items: text(20), minItems: 1, maxItems: RULES_MAX },
        afterProfileChange: { description: 'What is done with the connections when a member gets another profile: ask, always (made again), or tell (only told).', type: 'string', enum: ['ask', ...AFTER] } }),
      run: (a) => {
        if (!a.save && !a.remove && !a.order && !a.afterProfileChange) throw new Error('Nothing to change: give save, remove, order or afterProfileChange.');
        const s = M().state, had = s.connRules; let rules = (had?.rules || []).map((r) => structuredClone(r)); const find = (id) => { const i = rules.findIndex((r) => r.id === id); if (i < 0) throw new Error('No rule "' + id + '".'); return i; };
        for (const id of a.remove || []) rules.splice(find(id), 1);
        if (a.order) { const l = a.order.map((id) => rules[find(id)]); if (new Set(l).size !== rules.length || l.length !== rules.length) throw new Error('order names each rule that stays once: ' + rules.map((r) => r.id).join(', ') + '.'); rules = l; }
        for (const [n, x] of (a.save || []).entries()) {
          const put = { ...x.put }; if (put.do === 'make') { if (!put.tpl?.length) throw new Error('Rule ' + (n + 1) + ' names no template: connection_rules lists those of the project.'); put.tpl = put.tpl.map((v) => byName(s.connTemplates || [], v, 'template')); } if (put.do === 'own') put.own = byName(s.ownConns || [], put.own, 'drawn connection');
          const r = cleanRule({ ...x, put }); if (!r) throw new Error('Rule ' + (n + 1) + ' cannot be read: look at its conditions, and at whether that kind of connection goes at that kind of place (' + (TYPE_KINDS[x.on] || ['size', 'leave']).join(', ') + ').');
          if (x.id !== undefined) rules[find(x.id)] = { id: x.id, ...r }; else { let i = rules.length; if (r.on !== 'any') while (i > 0 && rules[i - 1].on === 'any') i--; rules.splice(i, 0, { id: '', ...r }); }
        }
        const after = a.afterProfileChange ?? had?.after; if (!rules.length && a.afterProfileChange) throw new Error('Without rules there is nothing to do after a change of profile.');
        step('rules for the connections', (tx) => tx.setConnRules(rules.length ? { ...(had || {}), rules, after: after === 'ask' ? undefined : after } : null));
        const now = M().state.connRules, plan = now ? planRules(M().state, { solved: solved() }) : null; return { rules: (now?.rules || []).map(ofRule), afterProfileChange: now?.after || 'ask', ...(plan ? { counts: plan.counts } : {}) };
      },
    },
    {
      name: 'connection_rules_apply', group: 'edit', title: 'Put the connections the rules ask for',
      description: 'Puts the connections that the project\'s rules ask for, and makes again those that a rule made and that are out of date. Those put or changed by hand, made by a form, or on locked or sent members are left. The whole model is tried first: problems says what would be wrong with them, and where. Run clash_check afterwards: the trial does not look for pieces that run into each other. Passing the strength check needs known forces and an engineer\'s review; strengthNotChecked counts the ones that were not checked. One undo step.',
      inputSchema: APPLY,
      preview: (a) => { const p = pick(a); return { wouldAdd: p.go.filter((i) => !i.conn).length, wouldMakeAgain: p.go.filter((i) => i.conn).length, ...told(p), places: p.go.slice(0, NODES).map(place) }; },
      run: (a) => {
        const p = pick(a); if (!p.go.length) throw new Error('Nothing to put: every place the rules can fill has its connection' + (p.left ? ', or has something wrong with it' : '') + '. connection_rules tells what waits, and why.');
        const r = step('connections by the rules', (tx) => applyPlan(tx, p.plan, p.keys)); return { added: r.added, changed: r.changed, replaced: r.replaced, ids: r.ids, ...(r.failed.length ? { failed: r.failed } : {}), ...told(p) };
      },
    },
  ];
}
