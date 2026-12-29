/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-stand-ui.js — in the form of purlins and girts on steel of the model (gen-ui.js): which beams and columns they stand on. What was selected in the model when the form was opened is
 * taken; with nothing selected, the frames the program finds. Either can be changed here.
 *   firstHosts(state, chosen) → [member id]      standFields({ state, draft, chosen, selectIn, field, again }) → nodes      chosen: the ids selected in the model
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { canStand, standSets } from './gen-stand.js';

const usable = (state, ids) => ids.filter((id) => canStand(state, id)), same = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
export function firstHosts(state, chosen) { const l = usable(state, chosen); return l.length > 1 ? l : standSets(state)[0]?.hosts || []; }
export function standFields({ state, draft, chosen, selectIn, field, again }) {
  const mine = usable(state, chosen), sets = standSets(state), by = new Map(state.members.map((m) => [m.id, m])), have = draft.hosts.filter((id) => by.has(id)), n = (list, type) => list.filter((id) => (by.get(id)?.type === 'column') === (type === 'column')).length;
  const opts = [...(mine.length > 1 ? [['mine', tr('gen.stand.mine', { b: n(mine, 'beam'), c: n(mine, 'column') }), mine]] : []), ...sets.map((s, i) => ['s' + i, tr('gen.stand.set', { f: s.frames, b: s.beams, c: s.cols, a: String(Math.round(s.angle * 10) / 10) }), s.hosts])], at = opts.find((o) => same(o[2], have))?.[0] ?? 'kept';
  const list = at === 'kept' ? [['kept', have.length ? tr('gen.stand.kept', { b: n(have, 'beam'), c: n(have, 'column') }) : tr('gen.stand.none'), draft.hosts], ...opts] : opts;
  const sel = selectIn(list.map(([k, text]) => [k, text]), at, (v) => { draft.hosts = [...list.find((o) => o[0] === v)[2]]; again(); }); sel.dataset.genField = 'hosts';
  return [el('div', { className: 'dc-props', dataset: { genStand: '' } }, ...field(tr('gen.stand.on'), sel)), el('p', { className: 'dc-note' }, tr(have.length ? 'gen.stand.how' : 'gen.stand.how.none'))];
}
