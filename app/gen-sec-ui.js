/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-sec-ui.js — a section in a form (gen-ui.js): typed, or picked by its family and then its size, with only the shapes that serve in that field.
 *
 *   sectionPicker({ el, tr, selectIn, groups, profileOf, host }) → { list(kinds), row(k, input, { kinds, blank, value, pick, label }) }
 *       groups(): [{ group, items: [[name, words]] }] of all the sections there are      host: where the lists that help typing are put
 *       list(kinds) → the id of such a list, made once      row(…) → the field with its button, and the two lists under it once that is pressed
 *   KINDS: shapes by what the field is for. A field without one offers them all
 */
export const KINDS = Object.freeze({ I: ['I'], angle: ['L'], round: ['CHS'], tube: ['CHS', 'RHS'], cold: ['C', 'LC', 'Z', 'RHS'], jamb: ['C', 'LC', 'RHS'], strut: ['I', 'C'], roofStrut: ['RHS', 'CHS', 'C', 'LC', 'I'], chordTop: ['I', 'RHS', 'T'], chord: ['I', 'RHS', 'C', 'T', '2L'], web: ['L', '2L', 'C', 'T', 'RHS', 'CHS', 'I'] });

export function sectionPicker({ el, tr, selectIn, groups, profileOf, host }) {
  const made = new Map(), open = new Set(), family = new Map();
  /** The families that have a shape of these kinds, each with its sizes. */
  function families(kinds) {
    const key = kinds ? kinds.join() : ''; if (made.has(key)) return made.get(key);
    const list = groups().map((g) => (g.group ? g : { group: '', items: [g] })).map((g) => ({ group: g.group, names: g.items.map(([n]) => n).filter((n) => !kinds || kinds.includes(profileOf(n)?.kind)) })).filter((g) => g.names.length);
    made.set(key, list); return list;
  }
  function list(kinds) {
    const id = 'dc-gen-secs' + (kinds ? '-' + kinds.join('') : '');
    if (!host.querySelector('#' + id)) host.append(el('datalist', { id }, ...families(kinds).flatMap((g) => g.names).map((value) => el('option', { value }))));
    return id;
  }
  function row(k, input, { kinds = null, blank = false, value = '', pick, label }) {
    input.setAttribute('list', list(kinds));
    const under = el('div', { className: 'dc-secpick', id: 'dc-sec-' + k, hidden: !open.has(k) });
    const btn = el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-expanded': String(open.has(k)), 'aria-controls': under.id, 'aria-label': tr('gen.sec.pick', { what: label }), title: tr('gen.sec.pick', { what: label }), dataset: { secOpen: k } }, el('i', { className: 'bi bi-list-ul', 'aria-hidden': 'true' }));
    const draw = () => {
      const all = families(kinds), at = Math.max(0, all.findIndex((g) => g.group === family.get(k)) >= 0 ? all.findIndex((g) => g.group === family.get(k)) : all.findIndex((g) => g.names.includes(value))), sizes = all[at]?.names || [], has = sizes.includes(value);
      const fam = selectIn(all.map((g, i) => [String(i), g.group.split(' — ')[0]]), String(at), (v) => { family.set(k, all[Number(v)].group); draw(); under.querySelector('[data-sec-family]')?.focus(); });
      const size = selectIn([...(has ? [] : [['', tr(blank && !value ? 'gen.nothing' : 'gen.sec.choose')]]), ...(has && blank ? [['', tr('gen.nothing')]] : []), ...sizes.map((n) => [n, n])], has ? value : '', (v) => { if (v || blank) { family.delete(k); pick(v); } });
      fam.dataset.secFamily = k; fam.setAttribute('aria-label', tr('gen.sec.family')); size.dataset.secSize = k; size.setAttribute('aria-label', tr('gen.sec.size'));
      under.replaceChildren(fam, size);
    };
    btn.addEventListener('click', () => { const on = !open.has(k); if (on) { open.add(k); draw(); } else { open.delete(k); family.delete(k); } under.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) under.querySelector('[data-sec-family]')?.focus(); });
    if (open.has(k)) draw();
    return el('div', { className: 'dc-secbox' }, input, btn, under);
  }
  return { list, row };
}
