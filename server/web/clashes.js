/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clashes.js — what the project and a copy brought back both changed (server/web/): one row for each, with what each side says; filters by person, kind and phase, and one answer for all that is shown.
 * The rows stay where they are while a person answers them: only what an answer changes is drawn again.
 *
 *   const L = clashList({ said, about, onTake });   L.node     said(c) → [theirs, mine] in words      about(c) → [nodes] what it is
 *   L.show(plan)   the rows of a plan (the same ones: nothing moves)      L.take   { clash id: 'mine' | 'theirs' | 'both' }, only what is not the usual answer      onTake()   somebody answered
 */
import { el, put, t, has, btn } from './parts.js';

const WORD = { theirs: 'central.join.theirs', mine: 'central.join.mine', both: 'central.join.both' }, usual = (c) => c.usual || (c.can.includes('both') ? 'both' : 'theirs');
const kindOf = (c) => { if (c.why === 'lacks') return t('central.thing.other'); const k = 'central.thing.' + c.what.list; return t(has(k) ? k : 'central.thing.other'); };
export function clashList({ said, about, onTake }) {
  const node = el('div', { className: 'clashes' }), L = { node, take: {}, show }; let list = [], rows = new Map(), key = '', names = new Map(), pick = { by: '', kind: '', phase: '' }, body = null, count = null;
  const now = (c) => L.take[c.id] || usual(c), shown = () => list.filter((c) => (!pick.by || c.by === pick.by) && (!pick.kind || kindOf(c) === pick.kind) && (!pick.phase || (pick.phase === '-' ? !c.phase.length : c.phase.includes(Number(pick.phase)))));
  const set = (c, v) => { if (!c.can.includes(v)) return false; if (v === usual(c)) delete L.take[c.id]; else L.take[c.id] = v; const r = rows.get(c.id); if (r) for (const i of r.radios) i.checked = i.value === v; return true; };
  function row(c) {
    const words = said(c), radios = [], cell = (v, text) => { const i = c.can.includes(v) ? el('input', { type: 'radio', name: 'c:' + c.id, value: v, checked: now(c) === v, onchange: () => { set(c, v); tell(); onTake(); } }) : null; if (i) radios.push(i); return i ? el('label', { className: 'check' }, i, ' ', text) : el('span', { className: 'note' }, text); };
    const node = el('tr', { dataset: { clash: c.id } }, el('th', { scope: 'row' }, ...about(c), el('div', { className: 'note' }, [c.by ? t('central.join.by', { by: c.by }) : '', c.phase.length ? t('central.join.phase', { n: c.phase.join(', ') }) : ''].filter(Boolean).join(' · '))), el('td', {}, cell('theirs', words[0])), el('td', {}, cell('mine', words[1]), c.can.includes('both') ? cell('both', t('central.join.both')) : null)); return { node, radios };
  }
  function tell() { const s = shown(), n = { theirs: 0, mine: 0, both: 0 }; for (const c of list) n[now(c)]++; count.textContent = [s.length < list.length ? t('central.join.shown', { n: s.length, all: list.length }) : '', t('central.join.count', { mine: n.mine, theirs: n.theirs }) + (n.both ? ' ' + t('central.join.count.both', { n: n.both }) : '')].filter(Boolean).join(' '); }
  function filter() { const s = new Set(shown().map((c) => c.id)); for (const [id, r] of rows) r.node.hidden = !s.has(id); tell(); }
  const choice = (label, id, options) => { if (options.length < 2) { pick[id] = ''; return null; } const s = el('select', { dataset: { pick: id }, onchange: () => { pick[id] = s.value; filter(); } }, el('option', { value: '' }, t('central.join.all')), ...options.map(([v, w]) => el('option', { value: v }, w))); if (![...options].some(([v]) => v === pick[id])) pick[id] = ''; s.value = pick[id]; return el('label', {}, label + ' ', s); };
  const all = (v) => { let n = 0, no = 0; for (const c of shown()) if (set(c, v)) n++; else no++; tell(); if (no) count.textContent += ' ' + t('central.join.all.no', { n: no }); if (n) onTake(); };
  function show(plan) {
    list = plan.clashes; names = new Map(plan.phases || []); const k = JSON.stringify(list.map((c) => [c.id, c.why, c.mine, c.theirs, c.did, c.by, c.can, c.usual, c.list])); if (k === key && body) return; key = k;
    const ids = new Set(list.map((c) => c.id)); for (const id of Object.keys(L.take)) if (!ids.has(id)) delete L.take[id];
    if (!list.length) { put(node); body = null; return; }
    const top = node.querySelector('.scroll')?.scrollTop || 0, people = [...new Set(list.map((c) => c.by).filter(Boolean))].sort(), kinds = [...new Set(list.map(kindOf))].sort(), phases = [...new Set(list.flatMap((c) => c.phase))].sort((a, b) => a - b);
    rows = new Map(list.map((c) => [c.id, row(c)])); count = el('p', { className: 'note', role: 'status' }); body = el('tbody', {}, ...[...rows.values()].map((r) => r.node));
    const box = el('div', { className: 'scroll tall', tabIndex: 0, role: 'region', 'aria-label': t('central.join.clashes', { n: list.length }) }, el('table', {}, el('thead', {}, el('tr', {}, ...['central.what', WORD.theirs, WORD.mine].map((w) => el('th', { scope: 'col' }, t(w))))), body));
    put(node, el('h3', {}, t('central.join.clashes', { n: list.length + plan.more })), el('p', {}, t('central.join.clashes.text')),
      el('div', { className: 'filters' }, choice(t('central.join.f.by'), 'by', people.map((p) => [p, p])), choice(t('central.join.f.kind'), 'kind', kinds.map((w) => [w, w])), choice(t('central.join.f.phase'), 'phase', [...phases.map((n) => [String(n), n + (names.get(n) ? ' · ' + names.get(n) : '')]), ...(list.some((c) => !c.phase.length) && phases.length ? [['-', t('central.join.f.none')]] : [])])),
      el('div', { className: 'foot start' }, btn(t('central.join.all.theirs'), () => all('theirs'), { key: 'all-theirs' }), btn(t('central.join.all.mine'), () => all('mine'), { key: 'all-mine' }), list.some((c) => c.can.includes('both')) ? btn(t('central.join.all.both'), () => all('both'), { key: 'all-both' }) : null), count, box, plan.more ? el('p', { className: 'warn' }, t('central.join.more', { n: plan.more })) : null);
    filter(); box.scrollTop = top;
  }
  return L;
}
