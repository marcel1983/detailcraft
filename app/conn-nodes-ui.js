/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-nodes-ui.js: "Connections at each node" in Properties, under what the piece is and its size. For the selected member, or between the selected
 * ones, a row for each node: the connection it has, with Edit and Change, or the ones that fit there, with Connect
 * (conn-nodes.js says which). In a project with rules the one its rule asks for is the first. mountConnNodes(ctx) → { block(ids), can(), tells(), start() }.
 */
import { nodesOf, commandsFor, tellsFor, NODES_MOST } from './conn-nodes.js';
import { connKind, newOne } from './conn-kinds.js';
import { nodeName } from './model.js';
import { t as tr } from './i18n.js';
import { planRules, applyPlan } from './conn-rules-plan.js';
import { needForces } from './conn-rules-force.js';
import { numberOf, rowText } from './conn-rules-tell.js';

const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'dataset') Object.assign(e.dataset, v); else if (k === 'for') e.htmlFor = v; else e[k] = v; e.append(...kids); return e; };

export function mountConnNodes(ctx) {
  const { ST, print, edit, selected, typeName, finish, openConn, solved } = ctx;
  const pickedIds = () => selected().filter((r) => r.kind === 'member').map((r) => r.id);
  let kept = { key: '' };
  /** What a build and a selection give is asked by the panel and by every button: worked out once. */
  function now(ids) {
    const key = ST.model.version + '|' + ids.join(); if (kept.key === key && kept.model === ST.model) return kept;
    const small = ids.length > 0 && ids.length <= NODES_MOST;
    return (kept = { key, model: ST.model, nodes: small ? nodesOf(ST.model.state, ids) : [], commands: small ? commandsFor(ST.model.state, ids) : null, tells: tellsFor(ST.model.state, ids), rules: null });
  }
  /** What the rules ask at these pieces and is not there; asked only by the panel. */
  const asked = (ids) => { const k = now(ids), f = (needForces(ST.model.state.connRules?.rules) && solved?.()) || null; if (!k.rules || k.rules.f !== f) { const plan = ST.model.state.connRules && planRules(ST.model.state, { only: ids, solved: f }); k.rules = { f, plan, at: new Map((plan?.items || []).filter((i) => i.row && (i.state === 'new' || i.state === 'stale')).map((i) => [i.key, i])) }; } return k.rules; };
  const nameOf = (id) => { const m = ST.model.member(id); return m ? typeName(m.type) + ' ' + (ST.marks?.partMark.get(id) || id) : id; };
  const kindName = (c) => ST.model.state.ownConns?.find((d) => d.id === c.extra?.own)?.name || tr('app.props.' + connKind(c));
  function title(n, one) {
    const others = n.members.filter((id) => id !== n.member).map(nameOf), m = ST.model.member(n.member), place = m && n.end ? nodeName(ST.model.state, m[n.end]) : '';
    if (!one) return [n.members.map(nameOf).join(' + '), place].filter(Boolean).join(', ');
    return tr('conn.nodes.at.' + (n.at === 'joint' ? 'joint' : n.at)) + ': ' + [others.join(' + '), place].filter(Boolean).join(', ');
  }
  /** One connection at one node, in one undo step; in place of the one that was there when it has one. */
  function put(n, cmd) {
    const o = n.offers.find((x) => x.cmd === cmd); if (!o) return;
    if (cmd === 'mitre' && !n.conn) { ctx.openMitre({ joints: [o.row] }); return; }
    const id = edit(tr('conn.nodes.undo'), (tx) => { if (n.conn) tx.removeConnections([n.conn]); return tx.addConnection(newOne(tx.s, finish(o.row))); });
    if (id) print(tr(n.conn ? 'conn.nodes.changed' : 'conn.nodes.added', { name: tr('input.cmd.connect.' + cmd) }));
  }
  function putRule(ids, key) {
    const { plan, at } = asked(ids), i = at.get(key); if (!i) return; const r = edit(tr('conn.nodes.undo'), (tx) => applyPlan(tx, plan, new Set([key]))); if (!r) return;
    print(r.failed.length ? r.failed[0].why : tr(i.conn ? 'conn.nodes.changed' : 'conn.nodes.added', { name: rowText(ST.model.state, i) }));
  }
  function row(n, i, one, ids) {
    const ask = asked(ids).at, ruled = ask.get(n.key) || (n.conn && [...ask.values()].find((x) => x.conn === n.conn)) || null, first = ruled && tr('conn.nodes.rule', { n: numberOf(ST.model.state.connRules, ruled.rule), name: rowText(ST.model.state, ruled) });
    const c = n.conn && ST.model.connection(n.conn), id = 'dc-node-' + i, box = el('div', { className: 'dc-node', dataset: { node: n.key } }, el('p', { className: 'dc-node-at' }, title(n, one)));
    if (c) box.append(el('div', { className: 'dc-node-row' }, el('strong', {}, kindName(c)), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { nodeEdit: c.id }, onclick: () => openConn(c.id) }, tr('conn.nodes.edit'))));
    if (n.offers.length || ruled) {
      const pick = el('select', { className: 'dc-select', id }, ...(ruled ? [el('option', { value: 'rule', selected: true }, first)] : []), ...(c && !ruled ? [el('option', { value: '' }, tr('conn.nodes.other'))] : []), ...n.offers.map((o) => el('option', { value: o.cmd }, tr('input.cmd.connect.' + o.cmd))));
      const go = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { nodeGo: '' }, disabled: !!c && !ruled, onclick: () => (pick.value === 'rule' ? putRule(ids, ruled.key) : put(n, pick.value)) }, tr(c ? 'conn.nodes.change' : 'conn.nodes.connect'));
      pick.addEventListener('change', () => { go.disabled = !pick.value; });
      box.append(el('label', { className: 'visually-hidden', for: id }, tr('conn.nodes.pick', { place: title(n, one) })), el('div', { className: 'dc-node-row' }, pick, go));
    } else if (!c) box.append(el('p', { className: 'dc-note' }, tr('conn.nodes.none')));
    return box;
  }
  function block(ids) {
    const list = ids.filter((id) => ST.model.member(id) && ST.model.member(id).type !== 'plate'); if (!list.length || list.length > NODES_MOST) return [];
    const { nodes } = now(ids), one = list.length === 1;
    return [el('section', { className: 'dc-nodes', dataset: { connNodes: '' } }, el('p', { className: 'dc-sub' }, tr('conn.nodes.title')), ...(nodes.length ? nodes.map((n, i) => row(n, i, one, ids)) : [el('p', { className: 'dc-note' }, tr('conn.nodes.apart'))]))];
  }
  /** The commands that add something to what is selected; null: not worked out (nothing selected, or a great many). */
  const can = () => { const ids = pickedIds(); return ids.length ? now(ids).commands : null; };
  /** Those that add nothing here and say why: they stay on. */
  const tells = () => { const ids = pickedIds(); return ids.length ? now(ids).tells : new Set(); };
  /** Connect: the first node with something to choose, in Properties. */
  function start() {
    const ids = pickedIds(); if (!ids.length || ids.length > NODES_MOST) { print(tr('conn.nodes.select')); return; }
    const { nodes } = now(ids), side = ctx.panel().closest('[data-sheet-side]')?.getAttribute('data-sheet-side');
    if (side && window.ccShellPhone?.on?.()) window.ccShellPhone.open(side);
    const at = ctx.panel().querySelector('[data-conn-nodes]'), first = at?.querySelector('select') || at?.querySelector('button'); at?.scrollIntoView({ block: 'nearest' }); first?.focus();
    print(tr(nodes.some((n) => n.offers.length || n.conn) ? 'conn.nodes.how' : 'conn.nodes.apart'));
  }
  return { block, can, tells, start };
}
