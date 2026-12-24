/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-edit-ui.js — the editor of a report format, at the left of the Own reports window (orep-ui.js): what it lists, its columns, which lines, groups and order, the page. The preview beside it
 * follows every change; nothing is kept until Save.
 *
 * mountReportEditor(ctx) → { on(), draft(), open(src, format, fresh), show(), leave() → Promise<may it close>, back(),
 *                                 stuck() (something typed cannot be used: goes to it, says it, and gives true) }
 *   ctx: { ST, ask, tell(text), soon() (the preview again, in a moment), box() (where it goes), rows(format) (the pieces), titles() (the Title blocks window), save(src, format) → kept?, done() }
 */
import { t as tr, locale } from './i18n.js';
import { el } from './ui-util.js';
import { lengthMm } from './numtext.js';
import { fieldLabel, PROJECT_FIELDS } from './title-block.js';
import { LISTS, EXTRA, UNITS, fieldsOf, fieldName, extraField, isNumber, unitsOf, unitsFor, unitWord, unitFor, inUnit, show as say } from './orep-fields.js';
import { word } from './prod-rec.js';
import { typed, shown } from './orep-formula.js';
import { REP_MAX, LANGS, SIZES, TEXTS, TEXT, NO_VALUE, opsFor, checkFormula, cleanWhere, nextCol, newFormat, headOf, footOf } from './orep-rec.js';

export function mountReportEditor(ctx) {
  const { ST } = ctx; let F = null, src = 'mine', saved = '', fresh = false, open1 = 'cols', more = '', away = false; const st = () => ST.model.state;
  const name = (k) => fieldName(F.list, k, st()), fields = () => fieldsOf(F.list, st()), units = () => unitsOf(F, ST.inForce.dims);
  /** Puts a value in the draft, or takes it out when it is as usual; `shape`: the panel is drawn again too. */
  function set(o, k, v, shape = false) { if (v === undefined || v === '' || v === false || (Array.isArray(v) && !v.length)) delete o[k]; else o[k] = v; changed(shape); }
  function changed(shape = false) { ctx.tell(''); if (shape) show(); ctx.soon(); }   // a message is about what was before the change
  const sub = (k, key, v, shape) => { const o = { ...F[k] }; if (v === undefined || v === '' || v === false) delete o[key]; else o[key] = v; if (Object.keys(o).length) F[k] = o; else delete F[k]; changed(shape); };

  // ---- the parts of the form
  let ids = 0; const field = (label, input, note = '') => { input.id ||= 'dc-orep-f' + ++ids; return el('div', { className: 'dc-orep-f' }, el('label', { for: input.id }, label), input, note ? el('p', { className: 'dc-note' }, note) : ''); };
  const text = (k, v, run, o = {}) => el('input', { type: 'text', className: 'dc-input', value: v ?? '', maxLength: o.max || 80, placeholder: o.hint || '', dataset: { k }, 'aria-label': o.label || null, oninput: (e) => run(e.target.value) });
  const area = (k, v, run, rows = 3) => { const a = el('textarea', { className: 'dc-input', rows, maxLength: 1000, dataset: { k }, oninput: () => run(a.value) }); a.value = v ?? ''; return a; };
  const choose = (k, v, opts, run, o = {}) => { const s = el('select', { className: 'dc-select', dataset: { k }, 'aria-label': o.label || null, onchange: () => run(s.value) }, ...opts.map(([val, word]) => el('option', { value: val }, word))); s.value = v ?? ''; return s; };
  const check = (k, on, label, run) => el('label', { className: 'dc-orep-check' }, el('input', { type: 'checkbox', checked: !!on, dataset: { k }, onchange: (e) => run(e.target.checked) }), ' ', label);
  const btn = (k, label, run, o = {}) => el('button', { type: 'button', className: (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { k }, disabled: !!o.off, 'aria-label': o.name || null, title: o.name || '', 'aria-expanded': o.open === undefined ? null : String(o.open), onclick: run }, label);
  const icon = (k, i, label, run, off = false) => el('button', { type: 'button', className: 'dc-orep-i', dataset: { k }, disabled: off, 'aria-label': label, title: label, onclick: run }, el('i', { className: 'bi bi-' + i, 'aria-hidden': 'true' }));
  const sorted = (keys) => keys.map((k) => [k, name(k)]).sort((a, b) => a[1].localeCompare(b[1]));
  /** What is typed → a number, undefined for an empty box, null for what is none: with a comma too, as 6,000 is six thousand to one and six to another. */
  const number = (v, lo, hi, whole = false) => { const s = String(v).trim().replace(/^[−–]/, '-'); if (!s) return undefined; const n = /^-?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN; return n >= lo && n <= hi && (!whole || Number.isInteger(n)) ? n : null; };
  /** A number of a column typed in a box: a bad one is marked, told and not saved (c.wrong keeps it as typed). */
  const figure = (k, c, key, lo, hi, o = {}) => {
    const why = () => ctx.tell(tr(o.whole ? 'orep.e.whole' : 'orep.e.number', { lo, hi })), i = text(k, c.wrong?.[key] ?? c[key], (s) => {
      const n = number(s, lo, hi, o.whole), rest = { ...c.wrong }; delete rest[key]; if (n === null) rest[key] = s; if (Object.keys(rest).length) c.wrong = rest; else delete c.wrong;
      if (n === null) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); set(c, key, n ?? undefined); if (n === null) why();
    }, o);
    if (c.wrong?.[key] !== undefined) i.setAttribute('aria-invalid', 'true'); i.inputMode = 'decimal'; return i;
  };

  // ---- the sections
  function whatPart() {
    const u = F.units || {}, unit = (k) => field(tr('orep.unit.' + k), choose('unit-' + k, u[k] || '', [['', tr('orep.as-drawings', { unit: unitWord(unitsOf({ ...F, units: { ...u, [k]: '' } }, ST.inForce.dims)[k]) })], ...UNITS[k].map((x) => [x, tr('orep.u.' + x)])], (v) => sub('units', k, v, true)));
    return [field(tr('orep.e.list'), choose('list', F.list, LISTS.map((l) => [l, tr('orep.list.' + l)]), toList)), el('p', { className: 'dc-note' }, tr('orep.about.' + F.list)), field(tr('orep.e.lang'), choose('lang', F.lang || '', [['', tr('orep.lang.page')], ...LANGS.map((l) => [l, tr('orep.lang.' + l.toLowerCase())])], (v) => { set(F, 'lang', v); }), tr('orep.e.lang.note')), unit('len'), unit('kg'), unit('area')];
  }
  function toList(list) {
    if (list === F.list) return; const base = newFormat(list, F.name, F.id), old = F, has = fieldsOf(list, st()), ok = (k) => has.has(k), keep = old.cols.filter((c) => EXTRA.includes(c.f) || (c.f !== '=' && ok(c.f)));
    // the count of bolts is not added to that of their nuts: what a list does with a sum by itself comes with the list
    const was = newFormat(old.list).cols, cols = keep.map((c) => { const q = base.cols.find((x) => x.f === c.f), p = was.find((x) => x.f === c.f), o = { ...c }; if (p && o.sum === p.sum) delete o.sum; if (q?.sum !== undefined && o.sum === undefined) o.sum = q.sum; return o; });
    F = { ...old, list, cols }; let more1 = 0;
    if (!cols.some((c) => c.f === base.cols[0].f)) {   // nothing says what a line is: the list's own columns, the ones that were there in their place
      const used = new Set(); F.cols = [...cols];
      const lead = base.cols.map((q) => { const c = cols.find((x) => x.f === q.f); if (c) { used.add(c); return c; } more1++; const o = { ...q, id: nextCol(F) }; F.cols.push(o); return o; }); F.cols = [...lead, ...cols.filter((c) => !used.has(c))].slice(0, REP_MAX.cols);
    }
    const left = new Set(F.cols.map((c) => c.id));
    for (const [k, fn] of [['where', (w) => ok(w.f) && opsFor(has.get(w.f)).includes(w.op)], ['group', (g) => ok(g.f)], ['sort', (s) => left.has(s.c) && keep.some((c) => c.id === s.c)]]) if (F[k]) { F[k] = F[k].filter(fn); if (!F[k].length) delete F[k]; }
    if ((F.where?.length || 0) < 2) delete F.any; const n = old.cols.length - keep.length; changed(true); ctx.tell([n ? tr('orep.e.list.left', { n }) : '', more1 ? tr('orep.e.list.more', { n: more1 }) : ''].filter(Boolean).join(' '));
  }
  function colsPart() {
    const cards = F.cols.map((c, i) => {
      const f = c.f === '=' ? { type: 'num', key: '=' } : extraField(c.f) || fields().get(c.f) || { type: 'text' }, calc = c.f === '=', what = calc ? tr('orep.f.calc') : name(c.f), num = isNumber(f) && c.f !== 'no', on = more === c.id;
      const move = (d) => { F.cols.splice(i, 1); F.cols.splice(i + d, 0, c); changed(true); }, drop = () => { F.cols.splice(i, 1); if (F.sort) { F.sort = F.sort.filter((s) => s.c !== c.id); if (!F.sort.length) delete F.sort; } changed(true); };
      return el('li', { className: 'dc-orep-col' + (on ? ' is-on' : '') }, el('div', { className: 'dc-orep-colhead' }, el('span', { className: 'dc-orep-n' }, String(i + 1)), text('label-' + c.id, c.label, (v) => set(c, 'label', v.trim()), { hint: what, label: tr('orep.e.heading', { name: what }) }),
        icon('up-' + c.id, 'arrow-up', tr('orep.e.up', { name: c.label || what }), () => move(-1), i === 0), icon('down-' + c.id, 'arrow-down', tr('orep.e.down', { name: c.label || what }), () => move(1), i === F.cols.length - 1),
        el('button', { type: 'button', className: 'dc-orep-i', dataset: { k: 'more-' + c.id }, 'aria-expanded': String(on), 'aria-label': tr('orep.e.more', { name: c.label || what }), title: tr('orep.e.more', { name: c.label || what }), onclick: () => { more = on ? '' : c.id; show(); } }, el('i', { className: 'bi bi-sliders', 'aria-hidden': 'true' })), icon('drop-' + c.id, 'x-lg', tr('orep.e.drop', { name: c.label || what }), drop, F.cols.length === 1)),
        calc ? formula(c) : c.label ? el('p', { className: 'dc-note dc-orep-of' }, what) : '', on ? moreOf(c, f, num, calc) : '');
    });
    const opts = [['', tr('orep.e.pick')], ...sorted([...fields().keys()]), ...EXTRA.map((k) => [k, tr('orep.f.' + k)]), ['=', tr('orep.f.calc') + ' …']], pick = choose('add', '', opts, (v) => { add.disabled = !v; }, { label: tr('orep.e.add') });
    const add = btn('add-go', tr('orep.e.add'), () => { const v = pick.value; if (!v) return; const c = { id: nextCol(F), f: v, ...(newFormat(F.list).cols.some((q) => q.f === v && q.sum === false) ? { sum: false } : {}), ...(v === '=' ? { x: firstSum(), d: 1 } : {}), ...(v === 'tick' ? { w: 17 } : {}) }; F.cols.push(c); if (v === '=') more = c.id; changed(true); ctx.box().querySelector(`[data-k="label-${c.id}"]`)?.focus(); }, { off: true });
    return [el('ol', { className: 'dc-orep-cols' }, ...cards), F.cols.length < REP_MAX.cols ? el('div', { className: 'dc-orep-row' }, pick, add) : '', check('each', F.each, tr('orep.e.each'), (v) => set(F, 'each', v)), el('p', { className: 'dc-note' }, tr('orep.e.each.note'))];
  }
  const firstSum = () => '{' + ([...fields().values()].find((f) => f.key === 'weight') || [...fields().values()].find((f) => f.add) || { key: 'count' }).key + '} * 1.05';
  function moreOf(c, f, num, calc) {
    const u = unitsFor(f.type), wide = figure('w-' + c.id, c, 'w', 5, 300, { hint: tr('orep.e.auto') });
    return el('div', { className: 'dc-orep-more' }, field(tr('orep.e.width'), wide), field(tr('orep.e.align'), choose('al-' + c.id, c.al || '', [['', tr('orep.e.auto')], ...['l', 'c', 'r'].map((k) => [k, tr('orep.al.' + k)])], (v) => set(c, 'al', v))),
      u.length ? field(tr('orep.e.unit'), choose('u-' + c.id, c.u || '', [['', tr('orep.e.unit.same', { unit: unitWord(units()[f.type]) })], ...u.map((x) => [x, tr('orep.u.' + x)])], (v) => set(c, 'u', v))) : '', num ? field(tr('orep.e.dec'), figure('d-' + c.id, c, 'd', 0, 6, { whole: true, hint: tr('orep.e.auto') })) : '',
      num && (f.add || calc) ? check('sum-' + c.id, c.sum ?? !!f.add, tr('orep.e.sum'), (v) => { if (v === !!f.add) delete c.sum; else c.sum = v; changed(); }) : '', u.length ? check('nu-' + c.id, !c.nu, tr('orep.e.unit.head'), (v) => set(c, 'nu', !v)) : '');
  }
  function formula(c) {
    const bad = el('p', { className: 'dc-orep-bad', role: 'status', id: 'dc-orep-x-' + c.id }), keys = [...fields().values()].filter(isNumber).map((f) => f.key), byName = new Map(keys.map((k) => [name(k).toLowerCase(), k])), U = units();
    const box = text('x-' + c.id, c.bad ?? shown(c.x, name), (v) => read(v), { max: 300, label: tr('orep.e.formula') }); box.setAttribute('aria-describedby', bad.id);
    const say1 = (r) => { bad.textContent = r.ok ? '' : tr('orep.fx.' + r.code, { at: (r.at || 0) + 1, text: r.text }); if (r.ok) box.removeAttribute('aria-invalid'); else box.setAttribute('aria-invalid', 'true'); };
    function read(v) { let r = typed(v, (n) => byName.get(n.toLowerCase()) || null); if (r.ok) { const q = checkFormula(F.list, r.src); if (q.ok) { c.x = r.src; delete c.bad; say1(q); changed(); return; } r = q; } c.bad = v; say1(r); }
    const put = choose('xf-' + c.id, '', [['', tr('orep.e.formula.put')], ...sorted(keys)], (k) => { if (!k) return; const a = box.selectionStart ?? box.value.length, b = box.selectionEnd ?? a, s = '[' + name(k) + ']'; box.value = box.value.slice(0, a) + s + box.value.slice(b); put.value = ''; box.focus(); box.setSelectionRange(a + s.length, a + s.length); read(box.value); }, { label: tr('orep.e.formula.put') });
    if (c.bad !== undefined) read(c.bad);
    return el('div', { className: 'dc-orep-fx' }, field(tr('orep.e.formula'), box), put, bad, el('p', { className: 'dc-note' }, tr('orep.e.formula.note', { len: unitWord(U.len === 'ftin' ? 'in' : U.len), run: unitWord(U.run), kg: unitWord(U.kg), area: unitWord(U.area) })));
  }
  function wherePart() {
    // every box works on its own filter and on F.where as they are when it is used, never on what they were when the form was drawn
    const now = () => F.where || [], put = (l) => { if (l.length) F.where = l; else delete F.where; if (l.length < 2) delete F.any; changed(true); };
    const usual = (g) => { const op = opsFor(g)[0]; return NO_VALUE.includes(op) ? { op } : { op, v: isNumber(g) ? 0 : g.type === 'enum' ? g.opts[0] || '' : '' }; };
    const become = (w, q) => { for (const k of Object.keys(w)) delete w[k]; Object.assign(w, q); };
    const rows = now().map((w, i) => {
      const f = fields().get(w.f) || { key: w.f, type: 'text' }, turn = (q) => { become(w, q); changed(true); };
      const value = NO_VALUE.includes(w.op) ? '' : f.type === 'enum' ? codes(w, f, i) : isNumber(f) ? amount(w, f, i) : words(w, f, i, (v) => { w.v = v; if (f.words) w.lang = F.lang || locale(); changed(); });
      return el('li', { className: 'dc-orep-where' }, choose('wf-' + i, w.f, sorted([...fields().keys()]), (k) => turn({ f: k, ...usual(fields().get(k)) }), { label: tr('orep.e.field') }), choose('wo-' + i, w.op, opsFor(f).map((o) => [o, tr('orep.op.' + o)]), (op) => turn(NO_VALUE.includes(op) ? { f: w.f, op } : { ...w, op, v: w.v ?? usual(f).v }), { label: tr('orep.e.op') }), value, icon('wx-' + i, 'x-lg', tr('orep.e.filter.drop', { name: name(w.f) }), () => put(now().filter((x) => x !== w))));
    });
    const first = fields().has('profile') ? 'profile' : [...fields().keys()][0], n = rows.length;
    return [el('p', { className: 'dc-note' }, tr(n ? 'orep.e.filter.some' : 'orep.e.filter.none')), el('ul', { className: 'dc-orep-wheres' }, ...rows), n > 1 ? field(tr('orep.e.any'), choose('any', F.any ? '1' : '', [['', tr('orep.e.any.all')], ['1', tr('orep.e.any.one')]], (v) => set(F, 'any', v ? true : undefined))) : '', n < REP_MAX.where ? btn('where-add', tr('orep.e.filter.add'), () => put([...now(), { f: first, ...usual(fields().get(first)), ...(first === 'profile' ? { op: 'has' } : {}) }])) : ''];
  }
  /** A choice of the list's own words (a type, a phase): one of them, or any of several. */
  function codes(w, f, i) {
    const picked = String(w.v ?? '').split(';').filter(Boolean), all = [...f.opts, ...picked.filter((v) => !f.opts.includes(v))], opts = (but) => all.filter((o) => !picked.includes(o) || o === but).map((o) => [o, f.say(o)]);
    const at = (j, v) => { const l = [...picked]; l[j] = v; w.v = l.filter(Boolean).join(';'); changed(true); };
    const out = (picked.length ? picked : ['']).map((v, j) => choose('wv-' + i + (j ? '-' + j : ''), v, [...(j || !v ? [['', j ? tr('orep.e.none') : '']] : []), ...opts(v)], (q) => at(j, q), { label: tr(j ? 'orep.e.or' : 'orep.e.value') }));
    if (picked.length && picked.length < all.length) out.push(choose('wv-' + i + '-' + picked.length, '', [['', tr('orep.e.or')], ...opts()], (q) => at(picked.length, q), { label: tr('orep.e.or') }));
    return el('span', { className: 'dc-orep-amount' }, ...out);
  }
  /** A length, a weight … as typed in the format's units; kept in millimeters and kilograms. An empty box is no filter; what cannot be read is marked, told and not saved. */
  function amount(w, f, i) {
    const u = unitFor(f, null, units()), length = unitsFor(f.type).includes('mm'), had = w.bad ?? (typeof w.v !== 'number' ? '' : u === 'ftin' ? say(w.v, f, u, null) : String(Math.round(inUnit(w.v, u) * 1e6) / 1e6));
    const box = text('wv-' + i, had, (s) => {
      const plain = number(s, -1e11, 1e11), v = plain === undefined ? '' : plain !== null ? plain / inUnit(1, u) : length ? lengthMm(s.trim()) : null;
      if (v === null) { w.v = ''; w.bad = s; box.setAttribute('aria-invalid', 'true'); changed(); ctx.tell(tr('orep.e.amount', { name: name(w.f) })); } else { w.v = v; delete w.bad; box.removeAttribute('aria-invalid'); changed(); }
    }, { label: tr('orep.e.value') });
    if (w.bad !== undefined) box.setAttribute('aria-invalid', 'true');
    return el('span', { className: 'dc-orep-amount' }, box, u ? ' ' + unitWord(u) : '');
  }
  function words(w, f, i, run) {
    const list = el('datalist', { id: 'dc-orep-dl-' + i }), box = text('wv-' + i, w.v, run, { max: 300, label: tr('orep.e.value'), hint: tr('orep.e.value.hint') }); box.setAttribute('list', list.id);
    box.addEventListener('focus', () => { if (list.childElementCount) return; const all = new Set(); for (const r of ctx.rows(F).rows) { if (r[f.key]) all.add(r[f.key]); if (all.size >= 300) break; } list.replaceChildren(...[...all].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((v) => el('option', { value: v }))); }, { once: true }); return el('span', { className: 'dc-orep-amount' }, box, list);
  }
  function orderPart() {
    const can = sorted([...fields().values()].filter((f) => !f.add && !f.after).map((f) => f.key)), group = F.group || [], sort = F.sort || [], put = (k, l) => { const q = l.filter(Boolean); if (q.length) F[k] = q; else delete F[k]; changed(true); }, colName = (c) => c.label || (c.f === '=' ? tr('orep.f.calc') : name(c.f)), out = [];
    for (let i = 0; i <= Math.min(group.length, REP_MAX.group - 1); i++) { const g = group[i], at = (q) => put('group', [...group.slice(0, i), q, ...group.slice(i + 1)]); out.push(field(tr('orep.e.group', { n: i + 1 }), choose('g-' + i, g?.f || '', [['', tr('orep.e.none')], ...can.filter(([k]) => k === g?.f || !group.some((x) => x.f === k))], (v) => at(v ? { f: v } : null)))); if (g) out.push(el('div', { className: 'dc-orep-in' }, check('gp-' + i, g.page, tr('orep.e.group.page'), (v) => at({ f: g.f, ...(v ? { page: true } : {}), ...(g.desc ? { desc: true } : {}) })), check('gd-' + i, g.desc, tr('orep.e.desc'), (v) => at({ f: g.f, ...(g.page ? { page: true } : {}), ...(v ? { desc: true } : {}) })))); }
    const cols = F.cols.filter((c) => !EXTRA.includes(c.f));
    for (let i = 0; i <= Math.min(sort.length, 2, cols.length - 1); i++) { const s = sort[i], at = (q) => put('sort', [...sort.slice(0, i), q, ...sort.slice(i + 1)]); out.push(field(tr(i ? 'orep.e.sort.then' : 'orep.e.sort'), choose('s-' + i, s?.c || '', [['', tr(i ? 'orep.e.none' : 'orep.e.sort.usual')], ...cols.filter((c) => c.id === s?.c || !sort.some((x) => x.c === c.id)).map((c) => [c.id, colName(c)])], (v) => at(v ? { c: v } : null)))); if (s) out.push(el('div', { className: 'dc-orep-in' }, check('sd-' + i, s.desc, tr('orep.e.desc'), (v) => at({ c: s.c, ...(v ? { desc: true } : {}) })))); }
    if (group.length) out.push(check('subs', F.subs !== false, tr('orep.e.subs'), (v) => { if (v) delete F.subs; else F.subs = false; changed(); }));
    out.push(check('totals', F.totals !== false, tr('orep.e.totals'), (v) => { if (v) delete F.totals; else F.totals = false; changed(); })); return out;
  }
  function pagePart() {
    const p = F.page || {}, H = headOf(F), B = footOf(F), usual = (k, key, v, was) => { const o = { ...F[k] }; if (v === was) delete o[key]; else o[key] = v; if (Object.keys(o).length) F[k] = o; else delete F[k]; changed(); }, U = { head: headOf({}), foot: footOf({}) };
    return [field(tr('orep.e.title'), text('title', F.title, (v) => set(F, 'title', v.trim()), { max: 120, hint: F.name })), field(tr('orep.e.size'), choose('size', p.size || '', [['', tr('orep.size.drawings')], ...Object.keys(SIZES).map((k) => [k, tr('orep.size.' + k.toLowerCase())])], (v) => sub('page', 'size', v))), field(tr('orep.e.orient'), choose('up', p.up ? '1' : '', [['', tr('orep.page.land')], ['1', tr('orep.page.up')]], (v) => sub('page', 'up', !!v))),
      field(tr('orep.e.text'), choose('h', String(p.h || TEXT), TEXTS.map((v) => [String(v), v + ' mm']), (v) => sub('page', 'h', Number(v) === TEXT ? undefined : Number(v)))), check('box', p.box, tr('orep.e.box'), (v) => sub('page', 'box', v)), check('logo', H.logo, tr('orep.e.logo'), (v) => usual('head', 'logo', v, true)),
      field(tr('orep.e.head.left'), area('hl', H.left, (v) => usual('head', 'left', v, U.head.left), 2)), field(tr('orep.e.head.right'), area('hr', H.right, (v) => usual('head', 'right', v, U.head.right), 4)), field(tr('orep.e.foot.left'), text('fl', B.left, (v) => usual('foot', 'left', v, U.foot.left), { max: 200 })), field(tr('orep.e.foot.right'), text('fr', B.right, (v) => usual('foot', 'right', v, U.foot.right), { max: 200 })),
      el('p', { className: 'dc-note' }, tr('orep.e.fields')), el('dl', { className: 'dc-orep-fields' }, ...[...PROJECT_FIELDS.map((k) => [k, fieldLabel(k)]), ...['title', 'model', 'date', 'page', 'pages'].map((k) => [k, tr('orep.pf.' + k)])].flatMap(([k, w]) => [el('dt', {}, el('code', {}, '{' + k + '}')), el('dd', {}, w)])), btn('titles', tr('orep.e.titles'), () => { away = true; ctx.titles(); }),
      field(tr('orep.e.note'), area('note', F.note, (v) => set(F, 'note', v), 3)), field(tr('orep.e.sign'), area('sign', (F.sign || []).join('\n'), (v) => set(F, 'sign', v.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, REP_MAX.sign)), 2), tr('orep.e.sign.note', { n: REP_MAX.sign }))];
  }
  const PARTS = { what: whatPart, cols: colsPart, where: wherePart, order: orderPart, page: pagePart };
  function show() {
    const box = ctx.box(), focus = box.contains(document.activeElement) ? document.activeElement.dataset.k : null, top = box.querySelector('.dc-orep-form')?.scrollTop || 0, n = { cols: F.cols.length, where: F.where?.length || 0, order: (F.group?.length || 0) + (F.sort?.length || 0) };
    const part = (k) => el('details', { className: 'dc-orep-part', open: open1 === k, dataset: { part: k } }, el('summary', { dataset: { k: 'part-' + k }, onclick: (e) => { e.preventDefault(); open1 = open1 === k ? '' : k; show(); } }, tr('orep.part.' + k) + (n[k] ? ' (' + n[k] + ')' : '')), ...(open1 === k ? PARTS[k]() : []));
    box.replaceChildren(el('div', { className: 'dc-orep-acts' }, btn('save', tr('orep.b.save'), save, { main: true }), btn('cancel', tr('app.ask.cancel'), async () => { if (await leave()) ctx.done(); }), el('span', { className: 'dc-note' }, tr('orep.e.where.' + src))),
      el('div', { className: 'dc-orep-form' }, field(tr('orep.e.name'), text('name', F.name, (v) => { F.name = v; ctx.tell(''); })), ...Object.keys(PARTS).map(part)));
    box.querySelector('.dc-orep-form').scrollTop = top; if (focus) (box.querySelector(`[data-k="${CSS.escape(focus)}"]:not([disabled])`) || box.querySelector('.dc-orep-part[open] summary'))?.focus();
  }

  // ---- in and out
  const open = (where, fmt, isNew = false) => { F = structuredClone(fmt); src = where; saved = JSON.stringify(F); fresh = isNew; more = ''; open1 = 'cols'; ctx.tell(''); show(); ctx.box().querySelector('[data-k="name"]')?.focus(); ctx.soon(); };
  /** The draft as it can be shown and kept: without a filter that has no value yet. */
  const noValue = (w) => !NO_VALUE.includes(w.op) && typeof w.v !== 'number' && !word(w.v, 300), draft = () => { const q = structuredClone(F); for (const c of q.cols) { delete c.bad; delete c.wrong; } if (q.where) { q.where = q.where.filter((w) => !noValue(w)); for (const w of q.where) delete w.bad; if (!q.where.length) delete q.where; if ((q.where?.length || 0) < 2) delete q.any; } return q; };
  function stuck() {
    const bad = F.cols.find((c) => c.bad !== undefined);
    const at = (part, k, text1, col) => { open1 = part; if (col) more = col; show(); ctx.box().querySelector(`[data-k="${k}"]`)?.focus(); ctx.tell(text1); return true; };
    if (bad) return at('cols', 'x-' + bad.id, tr('orep.save.formula'));
    const col = F.cols.find((c) => c.wrong); if (col) { const k = Object.keys(col.wrong)[0]; return at('cols', k + '-' + col.id, tr('orep.save.column', { name: col.label || (col.f === '=' ? tr('orep.f.calc') : name(col.f)), what: tr(k === 'w' ? 'orep.e.width' : 'orep.e.dec') }), col.id); }
    const k = (F.where || []).findIndex((w) => w.bad !== undefined || (!noValue(w) && !cleanWhere(F.list, w))); return k >= 0 && at('where', 'wv-' + k, tr('orep.save.filter', { name: name(F.where[k].f) }));
  }
  function save() {
    if (!F.name.trim()) { ctx.tell(tr('orep.save.name')); ctx.box().querySelector('[data-k="name"]')?.focus(); return; } if (stuck()) return;
    if (ctx.save(src, draft())) { F = null; ctx.done(); }
  }
  async function leave() {
    if (!F) return true; if ((fresh || JSON.stringify(F) !== saved) && await ctx.ask({ title: tr('orep.leave.title'), text: tr('orep.leave.text', { name: F.name }), buttons: [['cancel', tr('orep.leave.stay'), 'btn-line'], ['yes', tr('orep.leave.go'), 'btn-plot']] }) !== 'yes') return false; F = null; return true;
  }
  return { on: () => !!F, draft, open, show, leave, stuck, back: () => { const w = away; away = false; return w; } };
}
