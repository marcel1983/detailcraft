/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-ui.js: the railing in a window: its fields (rail-form.js), what each stretch has of its own, what it comes to against the rule set. Used by the window of a stair (stair-dlg-ui.js) and by that of a railing by
 * itself (rail-dlg-ui.js).
 *
 *   railFields(kit, { rail, own, opening, slab, steel, list, put }) → [nodes]     list = [{ key, chain, open }] the stretches; put(rail) takes the changed one
 *     kit = { fold(key, open, …kids), props(…kids), field, named(input, key), numIn, selectIn, textIn, sectionOptions(kinds, the largest), profileOf, wrong(key, input, text, why), bad (Map), btn }
 *   railChecks(G)            → a list of what was checked, with what it has and what is asked                    railRows(G) → [[key, text]] for the list of results
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { lenText } from './dim-style.js';
import { RAIL_FORM, stretchWord, wallAsked } from './rail-form.js';
import { at, withAt } from './stair-form.js';
import { INFILLS, KINDS, railAt } from './steelstair/rail-rec.js';

const F = (p) => 'rail.' + p, PIPE = 'A53 Gr B', TUBE = 'A500 Gr C';
/** Pipe and structural tube come in steels of their own: the usual one goes with the section, another that was chosen stays. */
const steelOf = (rail, top) => { const was = /^pipe/i.test(rail.top), now = /^pipe/i.test(top); return was !== now && rail.mat === (was ? PIPE : TUBE) ? (now ? PIPE : TUBE) : rail.mat; };
export function railFields(kit, w) {
  const { rail, list, put } = w, { fold, props, field, named, numIn, selectIn, textIn, bad } = kit, has = { own: !!w.own, opening: !!w.opening, slab: !!w.slab, steel: !!w.steel, wall: wallAsked(rail, list) }, fit = (r, v) => (v === 'glass' && r.panel.t < 8 ? withAt(r, 'panel.t', 12) : v === 'plate' && r.panel.t > 8 ? withAt(r, 'panel.t', 3) : r), set = (p, v, r = rail) => { if (v !== at(rail, p)) put(p === 'infill' ? fit(withAt(r, p, v), v) : withAt(r, p, v)); };   // glass is thicker than a plate
  const bar = (path, now, take) => { const i = textIn(now, (q) => { const v = q.trim(), p = v && kit.profileOf(v); if (!p || !['PL', 'CHS', 'RHS'].includes(p.kind)) { kit.wrong(path, i, q, tr('stair.rl.bad.bar', { text: q })); return; } bad.delete(path); take(p.name); }, { max: 30 }); return i; };
  function input(p, type, o) {
    const v = at(rail, p);
    if (type === 'n') return kit.numOf(F(p), tr('stair.rl.f.' + p), v, (q) => set(p, q), { min: o.min, max: o.max });
    if (type === 'm') return selectIn([[PIPE, PIPE], ...kit.materialOptions().filter(([q]) => q !== PIPE)], v, (q) => set(p, q));
    if (type === 't') return bar(F(p), v, (q) => set(p, q));
    if (type === 's') { const L = kit.sectionOptions(o.kinds, 115); if (o.more?.[0] === '') L.unshift({ group: '', items: [['', tr('stair.rl.c.hand.none').split(':')[0]]] }); else if (o.more) L.unshift({ group: tr('stair.rl.flat'), items: o.more.map((q) => [q, q]) }); if (!L.some((g) => g.items.some(([q]) => q === v))) L.unshift({ group: tr('stair.sc.other'), items: [[v, v]] }); return selectIn(L, v, (q) => set(p, q, p === 'top' ? withAt(rail, 'mat', steelOf(rail, q)) : rail)); }
    return selectIn(o.list.map((q) => [q, tr(`stair.rl.c.${p}.${q}`)]), v, (q) => set(p, q));
  }
  const out = RAIL_FORM.map((g) => {
    const p = props(), shown = g.fields.filter(([k, , o]) => { const on = !o.when || o.when(rail, has); if (!on) bad.delete(F(k)); return on; }); if (!shown.length) return null;
    for (const [k, ty, o] of shown) p.append(...field(tr('stair.rl.f.' + k), named(input(k, ty, o), F(k)))); return fold('rail-' + g.group, g.group === 'rail', tr('stair.rl.g.' + g.group), p, ...(g.group === 'rail' && w.drop ? [el('div', { className: 'dc-actions' }, w.drop)] : []), el('p', { className: 'dc-note' }, tr('stair.rl.hint.' + g.group)));
  });
  // ---- each stretch ----
  const row = (q) => {
    const own = rail.at?.[q.key] || {}, now = railAt(rail, q.key, q.chain, q.open), one = (patch) => { const h = { ...own, ...patch }, A = { ...(rail.at || {}) }; for (const k of Object.keys(h)) if (h[k] === undefined) delete h[k]; if (Object.keys(h).length) A[q.key] = h; else delete A[q.key]; const { at: _a, ...r } = fit(rail, patch.infill); put(Object.keys(A).length ? { ...r, at: A } : r); }, cell = (i, k, c) => { i.setAttribute('aria-label', `${stretchWord(q.key)}: ${tr('stair.rl.col.' + c)}`); return el('td', {}, named(i, `rail-${k}-${q.key}`)); };
    const kinds = KINDS.filter((k) => k !== 'wall' || (!w.own && q.key[0] !== 'o')), same = w.own ? [] : [['', `${tr('stair.rl.same')} (${tr('stair.rl.c.L.' + railAt({ ...rail, at: undefined }, q.key, q.chain, q.open).kind)})`]], guard = now.kind === 'guard';
    return el('tr', { dataset: { rlAt: q.key } }, el('th', { scope: 'row' }, stretchWord(q.key)), cell(selectIn([...same, ...kinds.map((k) => [k, tr('stair.rl.c.L.' + k)])], own.kind || (w.own ? 'guard' : ''), (v) => one({ kind: v && !(w.own && v === 'guard') ? v : undefined })), 'kind', 'kind'),
      ...(guard ? [cell(selectIn([['', tr('stair.rl.same.infill')], ...INFILLS.map((k) => [k, tr('stair.rl.c.infill.' + k)])], own.infill || '', (v) => one({ infill: v || undefined })), 'infill', 'infill'), q.kind === 'flight' ? el('td', {}, '–') : cell(numIn(now.toe, (v) => one({ toe: v === rail.toe ? undefined : v }), { min: 0, max: 400 }), 'toe', 'toe')] : [el('td', {}, '–'), el('td', {}, '–')]));
  };
  const shown = list.slice(0, 200); if (shown.length > (w.own ? 1 : 0)) out.push(fold('rail-at', false, tr('stair.rl.g.at'), el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['at', 'kind', 'infill', 'toe'].map((k) => el('th', {}, tr('stair.rl.col.' + k))))), el('tbody', {}, ...shown.map(row)))), el('p', { className: 'dc-note' }, tr('stair.rl.hint.at'))));
  return out.filter(Boolean);
}

const sum = (l) => l.reduce((a, b) => a + b, 0);
export function railRows(G) {
  const q = G.railing; if (!q) return tr('stair.sc.out.none-yet');
  const at = new Set(G.parts.filter((p) => /^r\w*post\d+$/.test(p.key)).map((p) => p.key)), bad = q.checks.filter((c) => c.ok === false).length;
  return [tr('stair.rl.out.v', { p: at.size, m: lenText(Math.round(sum(q.runs.map((r) => r.strip.len)))), h: lenText(Math.round(sum(q.hands.map((r) => r.strip.len)))) }), bad ? tr('stair.rl.out.bad', { n: bad }) : tr('stair.rl.out.ok'), ...(q.clips ? [tr('stair.rl.out.clips', { n: q.clips })] : []), ...(q.vents ? [tr('stair.rl.out.vents', { n: q.vents })] : [])].join('. ') + '.';
}
export function railChecks(G) {
  const q = G.railing; if (!q || !q.checks.length) return [];
  const need = (c) => (c.min !== null && c.max !== null ? tr('stair.rl.ck.both', { min: lenText(Math.round(c.min)), max: lenText(Math.floor(c.max + 0.06)) }) : c.min !== null ? tr('stair.rl.ck.min', { v: lenText(Math.round(c.min)) }) : c.max !== null ? tr('stair.rl.ck.max', { v: lenText(Math.floor(c.max)) }) : '–');
  const seen = new Map(); for (const c of q.checks) { const k = [c.key, Math.round(c.have), c.min, c.max, c.ok].join('|'); if (!seen.has(k)) seen.set(k, { ...c, all: [] }); const l = seen.get(k).all, w = stretchWord(c.at); if (!l.includes(w)) l.push(w); }
  const rows = [...seen.values()].map((c) => [tr('stair.rl.ck.' + c.key), c.all.slice(0, 4).join('; ') + (c.all.length > 4 ? ' …' : ''), c.have === null ? '–' : lenText(Math.round(c.have)), need(c), c.ok]), res = (ok) => tr(ok === null ? 'stair.rl.ck.none' : ok ? 'stair.rl.ck.ok' : 'stair.rl.ck.no');
  rows.push([tr(G.gen === 2 ? 'stair.rl.ck.loads.at' : 'stair.rl.ck.loads'), '', '–', '–', null]);
  return [el('details', { className: 'dc-fold', dataset: { rlChecks: '' }, open: q.checks.some((c) => c.ok === false) }, el('summary', {}, tr('stair.rl.g.checks')), el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['what', 'res', 'have', 'need', 'at'].map((k) => el('th', {}, tr('stair.rl.ck.' + k))))), el('tbody', {}, ...rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, r[0]), el('td', { className: r[4] === false ? 'is-hard' : '' }, res(r[4])), el('td', {}, r[2]), el('td', {}, r[3]), el('td', {}, r[1])))))),
    el('ul', { className: 'dc-msgs' }, ...q.rule.cite.map((c) => el('li', { className: c.checked === 'unverified' ? 'is-hard' : '' }, `${c.ref}: ${c.says} (${tr('app.stair.gen.checked.' + c.checked)}). ${c.note}`))))];
}
