/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/drain-ui.js — "Gutters and downspouts" in the panel of a roof of sheets: one button that proposes them for the building, the edges of this roof one by one, and the gutter that is open with its section, its downspouts with their places, and the aid for its size.
 *
 *   mountDrains(ctx, { rec, preview, words, mark }) → {
 *     section(w, made) → [element]       for the panel (cover-ui.js props); nothing for a wall, a deck or a surface that lost its place
 *     pick(id, key)                      a gutter or a downspout in the 3D view, a problem or a mark of the lists: it is open when the panel is drawn next        reveal()   and in view
 *     find(made, key) → { g, d }         of 'g.eave.1' and 'd.eave.1.2', d null for a gutter; null: none        says(made, q) → it in one line        at(q) → [x, y, z] the middle of it        edgeIn(key) → { edge, run, n } | null
 *     step(id, key, by)                  an arrow key: the downspout goes `by` mm along        moveTo(id, key, u) → was it moved        room(made, q) → [from, to] where a downspout of this gutter may stand
 *     unfold()                           the part of the panel open and in view        near(ray) → run | null       the edge that the pointer is at        begin(run)   a gutter for it, or the one it has: open
 *   }
 *   ctx: that of cover-ui.js        rec(id) → a surface of the project        preview(lines | null)   lines in the 3D view        words(p) → a problem in words        mark(id, key)   one that stands out in the view
 *
 * Every choice is one step of undo. What is stored is only what the person chose (drains.js). To move one downspout is to choose the places of all of this edge: they stay where they are until "Place them again".
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { lenText } from '../dim-style.js';
import { sub, dot } from '../geom.js';
import { EDGES, FORMS, DRAIN, DRAIN_RANGE, checkDrain, pipeOf } from './drains.js';
import { guttersNow, proposeDrains, sheetsBack, moreDowns } from './gutter-build.js';
import { lineAt, pointOf } from './gutter-body.js';
import { coverMarks, pieceId } from './marks.js';
import { coverName, drainName, drainWhy, pipeName, problemKind } from './cover-words.js';
import { unitsOf } from './unit-box.js';
import { gutterScene } from './drain-draw.js';
import { sceneOn, newSvg } from './shape-ask.js';

const EAVE = 50, STEP = 100, r1 = (v) => Math.round(v * 10) / 10 + 0, isWet = (r) => !!r && FORMS.includes(r.form), rangeOf = (k) => ({ min: DRAIN_RANGE[k][0], max: DRAIN_RANGE[k][1] });
const FT2 = 0.09290304, FALL_FT = 25.4 / 3.048, UNITS = { m2: 'm²', cm2: 'cm²', ft2: 'ft²', in2: 'in²' };

export function mountDrains(ctx, { rec, preview = () => {}, words, mark = () => {} }) {
  const { ST, print, edit } = ctx, S = () => ST.model.state, built = () => ST.built?.covers || new Map(), units = () => unitsOf(ctx.dims()), nf = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d });
  const T = { open: false, at: null, more: false, downs: true, pipe: false, size: false, down: null, lit: false, rain: null }, id = (k) => ({ id: 'dc-dr-' + k.replace(/\./g, '-') });   // at: 'l1/eave', the edge that is open        down: 'l1/d.eave.1.2', the downspout that is picked        rain: what was typed of a rain that is not whole yet
  const long = (v) => { const U = units(); return U.ft ? U.len(v) : tr('cover.mm', { v: nf(v, 1) }); }, far = (v) => { const U = units(); return U.ft ? U.run(() => lenText(v)) : tr('cover.m', { v: nf(v / 1000, 2) }); }, name = (x) => coverName(rec(x) || {}, S().covers || []), edgeSays = (k) => tr('drain.edge.' + k);
  const btn = (label, data, onclick, { cls = 'btn-line btn-sm-dc', off = false, k = null, aria = null } = {}) => el('button', { type: 'button', className: cls, disabled: off, ...(k ? id(k) : {}), ...(aria ? { 'aria-label': aria } : {}), dataset: data, onclick }, label), note = (text, hard = false, data = {}) => el('p', { className: 'dc-note' + (hard ? ' is-hard' : ''), dataset: data }, text);
  let head1 = null;   // the line that folds the part: it is always there
  const goOn = () => { setTimeout(() => { const at = head1?.ownerDocument || document, a = at.activeElement; if (!a || a === at.body || a.disabled || a.isConnected === false) head1?.focus?.(); }, 0); };   // as in trim-ui.js

  // ---------------------------------------------------------------- what is there
  const edgeIn = (key) => { const m = /^([gd])\.([a-z]+)\.(\d+)(?:\.(\d+))?/.exec(key || ''); return m && EDGES.includes(m[2]) ? { edge: m[2], run: Number(m[3]), n: m[1] === 'd' ? Number(m[4]) : null } : null; };
  const find = (made, key) => { const e = edgeIn(key), g = e && made?.gutters?.find((q) => q.edge === e.edge && q.run === e.run); if (!g) return null; const d = e.n === null ? null : g.downs.find((q) => q.n === e.n); return d === undefined ? null : { g, d }; };
  const at = ({ g, d }) => { if (!d) return lineAt(g, (g.uv[0] + g.uv[1]) / 2); const L = d.legs; return L.length ? L[0].a.map((v, i) => (v + L.at(-1).b[i]) / 2) : lineAt(g, d.u); };
  const room = (made, g) => { const a = g.pipe.a / 2; return [Math.min(...g.uv) + a, Math.max(...g.uv) - a]; }, from = (g, u) => r1(u - Math.min(...g.uv));   // a person measures from the left end of the gutter
  const marksOf = (made, keys) => { const { of } = coverMarks(S(), ST.built); return [...new Set(keys.map((k) => of.get(pieceId(made, { key: k + '.1' }))).filter(Boolean))].join(', '); };
  /** "GU1, 5 pieces; DS1, 4 pieces" of these gutters. */
  function count(made, list) {
    const D = list.flatMap((g) => g.downs.filter((d) => d.pieces)), part = (keys, n) => (n ? tr('trim.count', { marks: marksOf(made, keys), n }) : ''); return [part(list.map((g) => g.key), list.reduce((t, g) => t + g.n, 0)), part(D.map((d) => d.key), D.reduce((t, d) => t + d.pieces, 0))].filter(Boolean).join('; ');
  }
  const named = (g) => units().run(() => drainName(g.rec)), colSays = (g, d) => (d.col === null || d.col === undefined ? tr('drain.col.none') : Math.abs(d.col - d.u) < 1 ? tr('drain.col.at') : tr('drain.col.by', { d: long(Math.abs(d.col - d.u)) }));
  const says = (made, { g, d }) => (d ? tr('trim.row', { edge: edgeSays(g.edge) + ', ' + tr('drain.row.down', { n: d.n }), trim: [marksOf(made, [d.key]), units().run(() => pipeName(d.pipe)), tr('drain.from', { d: long(from(g, d.u)) }), colSays(g, d)].filter(Boolean).join(', ') }) : [tr('trim.row', { edge: edgeSays(g.edge), trim: named(g) }), far(g.len), count(made, [g])].filter(Boolean).join(', ')) + '.';

  // ---------------------------------------------------------------- what is changed
  /** The record of one edge of a roof: another in its place, or none (null). It says what came of it, and why it was refused. */
  function put(x, edge, q, label = 'drain.undo.edit') {
    const w = rec(x); if (!w) return null; let next = null; if (q) { const c = checkDrain(q); if (!c.ok) { print(units().run(() => drainWhy(c))); ctx.renderProps(); return null; } next = c.r; }
    const was = w.drains || [], list = !next ? was.filter((y) => y.edge !== edge) : was.some((y) => y.edge === edge) ? was.map((y) => (y.edge === edge ? next : y)) : [...was, next]; if (JSON.stringify(list) === JSON.stringify(was)) { ctx.renderProps(); return null; }
    const back = edge === 'valley' && !isWet(next) ? uncut(x) : [], r = edit(tr(label), (tx) => { tx.editCover(x, { drains: list.length ? list : null }); for (const k of back) tx.editCover(k, { over: { eave: EAVE } }); }); if (r !== null) print(after(x, edge, next) + (back.length ? ' ' + tr('drain.back.off', { d: long(EAVE) }) : '')); return r;
  }
  /** The sheets of a valley that end over its gutter: without it there would be a gap. */
  const uncut = (x) => { const C = built(), back = sheetsBack(C, x); return (guttersNow(C).seats.get(x + '/valley') || []).filter((r) => r.on).flatMap((r) => r.ends).filter((e, i, l) => e.side === 'eave' && !back.has(e.id) && (rec(e.id)?.over?.eave ?? 0) < 0 && l.findIndex((y) => y.id === e.id) === i).map((e) => e.id); };
  function after(x, edge, q) { const m = built().get(x), L = m?.gutters?.filter((y) => y.edge === edge) || []; return [tr('trim.row', { edge: edgeSays(edge), trim: q ? units().run(() => drainName(q)) : tr('trim.undecided') }), count(m, L)].filter(Boolean).join(', ') + '.'; }
  function choose(x, edge, v) { const old = rec(x)?.drains?.find((q) => q.edge === edge); if (!v) { put(x, edge, null); return; } if (v !== 'none') { T.at = x + '/' + edge; T.open = true; } put(x, edge, v === 'none' ? { edge, form: 'none' } : { ...(isWet(old) ? old : {}), edge, form: v }); }
  const placesOf = (x, edge) => { const q = rec(x)?.drains?.find((y) => y.edge === edge), made = (built().get(x)?.gutters || []).filter((g) => g.edge === edge).flatMap((g) => g.downs); return q?.downs ? q.downs.map((d) => ({ ...d })) : made.map((d) => ({ u: r1(d.u) })).sort((a, b) => a.u - b.u); };
  function places(x, edge, list, label) { const r = put(x, edge, { ...rec(x).drains.find((q) => q.edge === edge), downs: list }, label); if (r !== null && T.down?.startsWith(x + '/')) { T.down = null; mark(x, null); } return r; }
  function moveTo(x, key, u) {
    const m = built().get(x), q = find(m, key); if (!q?.d) return false; const { g, d } = q, [lo, hi] = room(m, g), to = r1(Math.max(lo, Math.min(hi, u))), L = placesOf(x, g.edge), i = L.reduce((a, y, j) => (Math.abs(y.u - d.u) < Math.abs(L[a].u - d.u) ? j : a), 0); if (!L.length || Math.abs(to - d.u) < 0.05) return false; L[i] = { ...L[i], u: to };
    if (places(x, g.edge, L, 'drain.undo.move') === null) return false; const n = built().get(x), h = (n?.gutters || []).filter((y) => y.edge === g.edge).flatMap((y) => y.downs.map((z) => ({ g: y, d: z }))).reduce((a, y) => (!a || Math.abs(y.d.u - to) < Math.abs(a.d.u - to) ? y : a), null); if (h) { T.down = x + '/' + h.d.key; mark(x, h.d.key); ctx.renderProps(); print(says(n, h)); } return true;
  }
  const step = (x, key, by) => { const q = find(built().get(x), key); if (!q?.d) return false; if (!moveTo(x, key, q.d.u + by)) print(tr('drain.move.end')); return true; };

  // ---------------------------------------------------------------- the proposal
  function building(w) { const all = (S().covers || []).filter((q) => q.kind === 'roof'), g = w.on?.gen; return { form: !!g, ids: all.filter((q) => !g || q.on?.gen === g).map((q) => q.id) }; }
  function propose(ids) {
    const P = proposeDrains(built(), ids, 'box'), n = [...P].reduce((t, [x, l]) => t + l.length - (rec(x).drains || []).length, 0); if (!n) { print(tr('drain.put.none')); return; }
    if (edit(tr('drain.undo.put'), (tx) => { for (const [x, drains] of P) tx.editCover(x, { drains }); }) !== null) print(tr('drain.put.done', { n }) + (endsOf(ids).size ? ' ' + tr('drain.back.need') : '')); goOn();
  }
  /** The overhangs with which the sheets of these valleys end over their gutters. */
  const endsOf = (ids) => { const C = built(), out = new Map(); for (const x of ids) if (C.get(x)?.gutters?.some((g) => g.edge === 'valley')) for (const [k, p] of sheetsBack(C, x)) out.set(k, p); return out; };
  function backAll(ids) { const P = endsOf(ids); if (P.size && edit(tr('drain.undo.back'), (tx) => { for (const [x, patch] of P) tx.editCover(x, patch); }) !== null) print(tr('drain.back.done', { n: P.size })); goOn(); }

  // ---------------------------------------------------------------- the panel
  function section(w, made) {
    if (T.lit) { T.lit = false; preview(null); } if (!made || made.kind !== 'roof' || made.lost) return [];
    const d = el('details', { className: 'dc-bg-more dc-tr', open: T.open, dataset: { drEdges: '' } }, head1 = el('summary', id('sum'), tr('drain.title.n', { n: new Set((made.gutters || []).map((q) => q.edge)).size })), ...(T.open ? inside(w, made) : []));
    d.addEventListener('toggle', () => { if (d.open === T.open) return; T.open = d.open; ctx.renderProps(); }); return [d];
  }
  function inside(w, made) {
    const E = guttersNow(built()), B = building(w), all = proposeDrains(built(), B.ids).size > 0, one = B.ids.length > 1 && all && proposeDrains(built(), [w.id]).size > 0, short = endsOf(B.ids).size, keys = EDGES.filter((k) => E.seats.has(w.id + '/' + k) || w.drains?.some((q) => q.edge === k)), high = E.seats.has(w.id + '/wall.eave');
    return [el('div', { className: 'dc-actions' }, btn(tr(B.form ? 'drain.put.all' : B.ids.length > 1 ? 'drain.put.every' : 'drain.put.here'), { drPut: '' }, () => propose(B.ids), { cls: 'btn-plot btn-sm-dc', off: !all, k: 'put' }), ...(one ? [btn(tr('drain.put.one'), { drPutOne: '' }, () => propose([w.id]), { cls: 'dc-linkbtn', k: 'put-one' })] : [])), ...(all ? [] : [note(tr(keys.length ? 'drain.put.none' : 'drain.no-edge'))]),
      ...(short ? [el('div', { className: 'dc-actions', dataset: { drShort: '' } }, note(tr('drain.back.need'), true), btn(tr('drain.back.do'), { drBack: '' }, () => backAll(B.ids), { k: 'back' }))] : []), note(tr('drain.proposal')), ...(high ? [note(tr('cover.prob.gut-wall'))] : []), el('ul', { className: 'dc-tr-list' }, ...keys.map((k) => row(w, made, k, E)))];
  }
  function row(w, made, edge, E) {
    const seat = w.id + '/' + edge, r0 = w.drains?.find((q) => q.edge === edge), runs = E.seats.get(seat) || [], theirs = runs.filter((r) => r.on && r.id !== w.id), mine = runs.filter((r) => !theirs.includes(r)), list = (made.gutters || []).filter((q) => q.edge === edge), can = isWet(r0) && list.length > 0, open = can && T.at === seat, here = made.problems.filter((p) => edgeIn(p.key)?.edge === edge), bad = [...new Map(here.map((p) => [problemKind(p) + (edgeIn(p.key).n || ''), p])).values()];
    const len = runs.reduce((t, r) => t + r.len, 0), title = [edgeSays(edge), ...(len ? [far(len)] : [])].join(', '), toggle = () => { T.at = open ? null : seat; ctx.renderProps(); };
    const head = el('div', { className: 'dc-tr-head' }, can ? el('button', { type: 'button', className: 'dc-linkbtn', 'aria-expanded': String(open), dataset: { drOpen: edge }, ...id('open-' + edge), onclick: toggle }, title) : el('span', {}, title), ' ', el('span', { className: 'dc-muted' }, count(made, list))), parts = [head, ...bad.filter((p) => !(open && T.downs && edgeIn(p.key).n)).slice(0, 6).map((p) => note(words(p), !p.note, { drProb: p.why }))];
    for (const r of new Map(theirs.map((q) => [q.id + '/' + q.edge, q])).values()) { const m = built().get(r.id), L = (m?.gutters || []).filter((q) => q.edge === r.edge && theirs.some((y) => y.id === q.id && y.n === q.run)); parts.push(el('p', { className: 'dc-note', dataset: { drWith: r.id } }, [units().run(() => drainName(E.by.get(r.id + '/' + r.edge))), count(m, L)].filter(Boolean).join(', ') + ' ', btn(tr('trim.with', { name: name(r.id) }), { drGo: r.id }, () => { Object.assign(T, { open: true, at: r.id + '/' + r.edge }); ctx.setSelection([{ kind: 'cover', id: r.id }]); reveal(); goOn(); }, { cls: 'dc-linkbtn', k: 'go-' + edge }))); }
    if (mine.length) { const none = !r0 && mine.some((r) => r.seats.some((k) => E.by.get(k)?.form === 'none')), v = r0?.form || (none ? 'none' : ''), s = ctx.selectIn([...(v ? [] : [['', tr('trim.choose')]]), ['none', tr('drain.none')], ...(edge === 'valley' ? ['box'] : FORMS).map((k) => [k, tr('drain.form.' + k)])], v, (x) => choose(w.id, edge, x), id('kind-' + edge)); s.setAttribute('aria-label', edgeSays(edge) + ': ' + tr('drain.f.form')); parts.push(s); if (edge === 'high' && !isWet(r0)) parts.push(note(tr('drain.high.note'))); }
    if (open) parts.push(detail(w, made, r0, list, here)); else if (isWet(r0) && !list.length) parts.push(el('div', { className: 'dc-actions' }, off(w, edge)));
    const lit = (on) => { if (on === T.lit) return; T.lit = on; preview(on ? runs.map((r) => [r.a, r.b]) : null); }; let over = false, inn = false; const see = () => lit((over || inn) && runs.length > 0), li = el('li', { className: 'dc-tr-row' + (open ? ' is-on' : '') + (bad.some((p) => !p.note) ? ' is-bad' : ''), dataset: { drRow: edge } }, ...parts);
    head.addEventListener('pointerenter', () => { over = true; see(); }); head.addEventListener('pointerleave', () => { over = false; see(); }); li.addEventListener('focusin', () => { inn = true; see(); }); li.addEventListener('focusout', () => { inn = false; see(); }); return li;
  }
  const off = (w, edge) => btn(tr('trim.off'), { drOff: edge }, () => { put(w.id, edge, null, 'drain.undo.off'); goOn(); }, { cls: 'dc-linkbtn', k: 'off-' + edge });
  const fold = (k, title, data, ...inside) => { const d = el('details', { className: 'dc-bg-more', open: T[k], dataset: data }, el('summary', id('fold-' + k), title), ...inside); d.addEventListener('toggle', () => { T[k] = d.open; }); return d; };

  /** The gutter that is open. */
  function detail(w, made, r0, list, here) {
    const U = units(), { edge } = r0, [g] = list, set = (patch) => put(w.id, edge, { ...r0, ...patch }), pipe0 = r0.pipe || {}, setPipe = (patch) => { const p = Object.fromEntries(Object.entries({ ...pipe0, ...patch }).filter(([, v]) => v !== null && v !== undefined)); set({ pipe: Object.keys(p).length ? p : null }); }, out = [], box = (label, k, value, onSet, o) => ctx.field(o.kind === 'num' ? label : U.label(label), U.box(value, onSet, { ...id(k), label, wrong: print, ...o })), sum = (f) => list.reduce((t, x) => t + f(x), 0), none = tr('cover.none');
    const F = (k, value, o = {}) => box(tr('drain.f.' + k), k, value, (v) => set({ [k]: v }), { ...rangeOf(k), ...o }), text = (k, o, to, p = '') => ctx.field(tr('drain.f.' + k), ctx.textIn(o[k] || '', (v) => to({ [k]: v.trim() || null }), { ...id(p + k), max: k === 'label' ? 12 : 40 })), stays = (k) => (v) => set({ [k]: v === DRAIN[k] ? null : v });
    const svg = newSvg('dc-tr-svg', tr('drain.picture', { name: named(g) })); sceneOn(svg, gutterScene(g, { len: (v) => (U.ft ? U.len(v) : nf(v, 1)), say: (k) => tr('drain.d.' + k), slope: made.slope ?? 0 })); out.push(svg);
    out.push(el('div', { className: 'dc-props' }, ...F('w', g.w), ...F('back', g.back), ...(['half'].includes(g.form) || edge === 'valley' ? [] : F('front', g.front)), ...F('lip', g.lip), ...(g.form === 'k' ? F('foot', g.foot) : [])));
    const dl = el('dl', { className: 'dc-props', dataset: { drFacts: '' } }), fact = (k, v) => dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v' }, v)), kg = list.some((x) => x.weight === null) ? null : sum((x) => x.weight);
    fact('trim.flat', long(g.flat)); fact('drain.f.t', g.t === null ? none : long(g.t)); fact('clist.c.n', tr('trim.of', { n: nf(sum((x) => x.n)), l: long(g.stock) })); fact('drain.hanger', nf(sum((x) => x.hangers))); fact('drain.cap', nf(sum((x) => x.caps))); if (sum((x) => x.joints)) fact('drain.joint', nf(sum((x) => x.joints))); if (sum((x) => x.corners)) fact('drain.corner', nf(sum((x) => x.corners))); if (g.off) fact('drain.off-wall', long(r1(g.off))); if (g.fall) fact('drain.drop', long(Math.max(...list.map((x) => x.drop)))); fact('cover.sum.k.weight', kg === null ? none : tr('cover.kg', { v: nf(kg, 1) })); out.push(dl);
    if (g.form === 'k') out.push(note(tr('clist.note.gutter-k'))); if (edge === 'high') out.push(note(tr('drain.high.note'))); if (list.some((x) => x.notes.includes('hang'))) out.push(note(tr('drain.hang.far', { d: long(914) }), true));
    out.push(fold('more', tr('drain.more'), { drMore: '' }, el('div', { className: 'dc-props' }, ...F('t', r0.t ?? null, { hint: tr('trim.as-sheet') }), ...text('label', r0, set), ...text('finish', r0, set), ...text('colour', r0, set), ...box(tr('drain.f.stock'), 'stock', g.stock, stays('stock'), rangeOf('stock')), ...box(tr('drain.f.lap'), 'lap', g.lap, stays('lap'), rangeOf('lap')), ...box(tr('drain.f.every'), 'every', g.every, stays('every'), rangeOf('every')), ...box(tr('drain.f.part'), 'part', r0.part ?? DRAIN.part, stays('part'), rangeOf('part')),
      ...(U.ft ? box(tr('drain.f.fall.ft'), 'fall', r0.fall ? Math.round(r0.fall / FALL_FT * 1000) / 1000 : null, (v) => set({ fall: v ? v * FALL_FT : null }), { kind: 'num', min: 0, max: DRAIN_RANGE.fall[1] / FALL_FT }) : box(tr('drain.f.fall'), 'fall', r0.fall ?? null, (v) => set({ fall: v || null }), { kind: 'num', ...rangeOf('fall') })), ...(r0.fall ? ctx.field(tr('drain.f.high'), ctx.selectIn([['', tr('drain.high.mid')], ...['left', 'right'].map((k) => [k, tr('drain.high.' + k)])], r0.high || '', (v) => set({ high: v || null }), id('high'))) : [])), note(tr('clist.note.gutter-hang'))));
    out.push(fold('downs', tr('drain.downs.n', { n: sum((x) => x.downs.filter((d) => d.legs.length).length) }), { drDowns: '' }, ...downsPart(w, made, r0, list, { box, setPipe, set, text, pipe0, long, here })), fold('size', tr('drain.size'), { drSize: '' }, ...sizePart(w, made, r0, list, { box, set })), el('div', { className: 'dc-actions' }, off(w, edge))); return el('div', { className: 'dc-tr-in', dataset: { drDetail: edge } }, ...out);
  }

  function downsPart(w, made, r0, list, { box, setPipe, set, text, pipe0, here }) {
    const { edge } = r0, p = pipeOf(r0), rows = list.flatMap((g) => g.downs.map((d) => ({ g, d }))), P = (k, o = {}) => box(tr('drain.f.pipe.' + k), 'pipe-' + k, p[k], (v) => setPipe({ [k]: v === DRAIN.pipe[k] ? null : v }), { ...rangeOf(k), ...o }), sum = (f) => rows.reduce((t, q) => t + f(q.d), 0);
    const line1 = ({ g, d }, i) => {
      const k = d.key, on = T.down === w.id + '/' + k, off1 = d.bad === 'down-off', wrong = here.filter((q) => q.key === k), to = (patch) => { const L = placesOf(w.id, edge), j = L.reduce((a, y, n) => (Math.abs(y.u - d.u) < Math.abs(L[a].u - d.u) ? n : a), 0); L[j] = { ...L[j], ...patch }; return L; }, label = tr('drain.row.down', { n: i + 1 }).replace(/^./u, (c) => c.toLocaleUpperCase(locale()));
      return el('li', { className: 'dc-tr-row' + (on ? ' is-on' : '') + (wrong.some((q) => !q.note) ? ' is-bad' : ''), dataset: { drDown: k } }, el('div', { className: 'dc-tr-head' }, btn(label, { drDownPick: k }, () => { T.down = on ? null : w.id + '/' + k; mark(w.id, on ? null : k); ctx.renderProps(); if (!on) print(says(made, { g, d }) + ' ' + tr('drain.move.how', { d: long(STEP) })); }, { cls: 'dc-linkbtn', k: 'down-' + (i + 1) }), ' ', el('span', { className: 'dc-muted' }, colSays(g, d) + (d.legs.length ? ', ' + tr('drain.tall', { d: long(r1(d.H)) }) : ''))), ...wrong.map((q) => note(words(q), !q.note, { drProb: q.why })),
        el('div', { className: 'dc-props' }, ...box(tr('drain.place'), 'u-' + (i + 1), from(g, d.u), (v) => { if (v === null) { ctx.renderProps(); return; } const u = v + Math.min(...g.uv); if (off1) places(w.id, edge, to({ u: r1(u) }), 'drain.undo.move'); else moveTo(w.id, k, u); }, { min: off1 ? null : 0, max: off1 ? null : Math.ceil(Math.abs(g.uv[1] - g.uv[0])) }), ...box(tr('drain.f.pipe.up'), 'up-' + (i + 1), d.up, (v) => places(w.id, edge, to({ up: v === p.up ? null : v }), 'drain.undo.edit'), rangeOf('up'))), el('div', { className: 'dc-actions' }, btn(tr('drain.down.off'), { drDownOff: k }, () => { const L = placesOf(w.id, edge), j = L.reduce((a, y, n) => (Math.abs(y.u - d.u) < Math.abs(L[a].u - d.u) ? n : a), 0); L.splice(j, 1); places(w.id, edge, L, 'drain.undo.down-off'); goOn(); }, { cls: 'dc-linkbtn', k: 'down-off-' + (i + 1), aria: tr('drain.down.off') + ': ' + label })));
    };
    const more = () => { const L = placesOf(w.id, edge), best = list.flatMap((g) => g.parts.map((q) => [g, q])).flatMap(([g, q]) => { const off = Math.min((q.u1 - q.u0) / 2, 101 + g.pipe.a / 2), [lo, hi] = [q.u0 + off, q.u1 - off], at = [lo, ...L.map((d) => d.u).filter((u) => u >= q.u0 && u <= q.u1), hi]; return at.length === 2 ? [{ gap: 1e9 + hi - lo, u: (lo + hi) / 2 }] : at.slice(1).map((v, i) => ({ gap: (v - at[i]) * (i === 0 || i === at.length - 2 ? 2 : 1), u: i === 0 ? lo : i === at.length - 2 ? hi : (v + at[i]) / 2 })); }).sort((a, b) => b.gap - a.gap)[0]; if (best) places(w.id, edge, [...L, { u: r1(best.u) }], 'drain.undo.down'); };   // in the middle of the longest stretch without one, a part without any first. Each part between two expansion joints has closed ends, so none goes on a joint
    return [el('div', { className: 'dc-props' }, ...ctx.field(tr('drain.f.pipe.form'), ctx.selectIn(['rect', 'round'].map((k) => [k, tr('drain.pipe.' + k)]), p.form, (v) => setPipe({ form: v === DRAIN.pipe.form ? null : v, b: v === 'round' ? null : pipe0.b }), id('pipe-form'))), ...P('a'), ...(p.form === 'round' ? [] : P('b')), ...box(tr('drain.f.apart'), 'apart', r0.apart ?? DRAIN.apart, (v) => set({ apart: v === DRAIN.apart ? null : v }), rangeOf('apart'))), note(tr(r0.downs ? 'drain.downs.hand' : 'drain.downs.auto'), false, { drHow: '' }),
      el('ol', { className: 'dc-tr-list' }, ...rows.slice(0, 60).map(line1)), ...(rows.length > 60 ? [note(tr('drain.downs.rest', { n: rows.length - 60 }))] : []), el('div', { className: 'dc-actions' }, btn(tr('drain.down.add'), { drDownAdd: '' }, more, { k: 'down-add' }), ...(r0.downs ? [btn(tr('drain.again'), { drAgain: '' }, () => { set({ downs: null }); goOn(); }, { k: 'again' })] : [])),
      note([tr('trim.of', { n: nf(sum((d) => d.pieces)), l: long(p.stock) }), ...['elbow', 'shoe', 'clip'].map((k) => tr('cdwg.g.n.' + k, { n: sum((d) => (k === 'clip' ? d.clips.length : k === 'elbow' ? d.elbows : d.shoe || 0)) }))].join(', ') + '.', false, { drSmall: '' }),
      fold('pipe', tr('drain.more.pipe'), { drPipe: '' }, el('div', { className: 'dc-props' }, ...box(tr('drain.f.t'), 'pipe-t', pipe0.t ?? null, (v) => setPipe({ t: v }), { ...rangeOf('t'), hint: tr('drain.as-gutter') }), ...['label', 'finish', 'colour'].flatMap((k) => text(k, pipe0, setPipe, 'pipe-')), ...box(tr('drain.f.stock'), 'pipe-stock', p.stock, (v) => setPipe({ stock: v === DRAIN.pipe.stock ? null : v }), rangeOf('stock')), ...box(tr('drain.f.lap'), 'pipe-lap', p.lap, (v) => setPipe({ lap: v === DRAIN.pipe.lap ? null : v }), rangeOf('lap')), ...P('every'), ...P('up'), ...box(tr('drain.f.pipe.angle') + ' (°)', 'pipe-angle', p.angle, (v) => setPipe({ angle: v === DRAIN.pipe.angle ? null : v }), { kind: 'num', ...rangeOf('angle') })))];
  }

  // ---------------------------------------------------------------- is it big enough
  /** A value in the units of the job, and in the others beside it. */
  function both(v, unit, us) { const a = unit === 'mm' && !units().ft ? long(v) : nf(v, unit === 'mm' ? 1 : 2) + (unit ? ' ' + (UNITS[unit] || unit) : ''); if (!us) return nf(v, 2); const b = nf(us[0], 2) + ' ' + (UNITS[us[1]] || us[1]); return units().ft ? `${b} (${a})` : `${a} (${b})`; }
  const US = { mm: [25.4, 'in'], cm2: [6.4516, 'in2'] }, same = (v, unit) => both(v, unit, [v / US[unit][0], US[unit][1]]);
  function stepSays(s) {
    const V = s.vars, head = tr('drain.s.' + s.key, { src: V.src || '', p: nf(V.slope ?? 0, 1), len: V.len === undefined ? '' : far(V.len * 1000), all: V.all === undefined ? '' : both(V.all, 'm2', [V.all / FT2, 'ft2']) }), is = V.is === undefined ? '' : same(V.is, s.unit), L = [head + ': ', el('strong', {}, both(s.value, s.unit, s.us)), ' ', el('div', { className: 'dc-muted' }, s.f + (s.src.length ? ' · ' + s.src.join(', ') : ''))];
    if (s.key === 'pipe' && V.rules === 'least') L.push(' ', tr('drain.s.least')); if (s.ok !== undefined) L.push(' ', el('span', { className: s.ok ? '' : 'dc-dr-short' }, tr('drain.s.' + (s.key === 'fits' ? (s.ok ? 'fits.ok' : 'fits.no') : (V.like ? 'k.' : '') + (s.ok ? 'enough' : 'short')), { is }))); return el('li', { dataset: { drStep: s.key } }, ...L);
  }
  function sizePart(w, made, r0, list, { box, set }) {
    const at = w.id + '/' + r0.edge, had = r0.rain, draft = !had && T.rain?.at === at ? T.rain : {}, R = had || draft, { ft } = units(), inch = ft ? 25.4 : 1, turn = (v, k, d) => (ft ? Number((v / k).toFixed(d)) : v); if (r0.edge === 'valley') return [note(tr('drain.s.closed.valley'), false, { drClosed: 'valley' })];
    const to = (patch) => { const q = { ...(had || draft), ...patch }; if (q.i && q.src) { T.rain = null; set({ rain: { i: q.i, src: q.src, ...(q.per ? { per: q.per } : {}), ...(q.more ? { more: q.more } : {}), ...(q.small ? { small: true } : {}), ...(q.shown ? { shown: true } : {}) } }); return; } T.rain = { ...q, at }; if (had) set({ rain: null }); else ctx.renderProps(); };   // without where it comes from there is no result: it is kept here until it is whole
    const tick = (k, label) => { const c = el('input', { type: 'checkbox', checked: !!R[k], ...id('rain-' + k) }); c.addEventListener('change', () => to({ [k]: c.checked })); return el('label', { className: 'dc-tick' }, c, ' ' + tr(label)); }, water = (g) => g.size?.steps.find((s) => s.key === 'water')?.value ?? 0, shown = had ? [...list].sort((a, b) => Number(a.size?.ok ?? true) - Number(b.size?.ok ?? true) || water(b) - water(a))[0] : null, Z = shown?.size;
    const out = [note(tr('drain.s.how')), el('div', { className: 'dc-props' }, ...box(tr(ft ? 'drain.f.rain.i.in' : 'drain.f.rain.i'), 'rain-i', R.i ? turn(R.i, 25.4, 3) : null, (v) => to({ i: v && v * inch }), { kind: 'num', min: ft ? 0.04 : DRAIN_RANGE.i[0], max: turn(DRAIN_RANGE.i[1], 25.4, 1) }), ...ctx.field(tr('drain.f.rain.src'), ctx.textIn(R.src || '', (v) => to({ src: v.trim() || null }), { ...id('rain-src'), max: DRAIN.text })), ...ctx.field(tr('drain.f.rain.per'), ctx.selectIn([['', tr('drain.per.none')], ['5min', tr('drain.per.5min')], ['1h', tr('drain.per.1h')]], R.per || '', (v) => to({ per: v || null }), id('rain-per'))), ...box(tr(ft ? 'drain.f.rain.more.ft' : 'drain.f.rain.more'), 'rain-more', R.more ? turn(R.more, FT2, 1) : null, (v) => to({ more: v && v * (ft ? FT2 : 1) }), { kind: 'num', min: 0, max: DRAIN_RANGE.more[1] })), note(tr('drain.s.others')), tick('small', 'drain.f.rain.small')];
    if (!had) return [...out, note(tr('drain.s.closed.' + (R.i ? 'nosrc' : 'norain')), false, { drClosed: R.i ? 'nosrc' : 'norain' })]; if (!Z) return out;
    if (Z.closed) out.push(note(tr('drain.s.closed.' + Z.closed), true, { drClosed: Z.closed })); else {
      const can = !Z.ok && !r0.downs && Z.steps.every((s) => s.key !== 'fits' || s.ok); out.push(el('ol', { className: 'dc-dr-steps' }, ...Z.steps.map(stepSays)), el('p', { className: 'dc-note' + (Z.ok ? '' : ' is-hard'), dataset: { drResult: Z.ok ? 'ok' : 'short' } }, el('strong', {}, tr(Z.ok ? 'drain.s.ok' : 'drain.s.no')), ' ', tr('cdwg.g.size.review')), note(tr('drain.s.margin')));
      if (can) out.push(el('div', { className: 'dc-actions' }, btn(tr('drain.s.place'), { drPlace: '' }, () => { const q = moreDowns(built(), S(), ST.built, w.id, r0.edge); if (!q) { print(tr('drain.s.place.none')); return; } if (set({ apart: q.apart }) !== null) print(tr('drain.s.placed', { n: (built().get(w.id)?.gutters || []).filter((g) => g.edge === r0.edge).reduce((n, g) => n + g.downs.length, 0) })); }, { k: 'place' })));
    }
    out.push(tick('shown', 'drain.s.shown')); return out;
  }

  // ---------------------------------------------------------------- by the pointer
  /** The edge of a roof that a ray of the view comes nearest to: no farther than a hundredth and a half of how far away it is. */
  function near(ray) {
    let best = null; for (const r of guttersNow(built()).runs) { if (!EDGES.includes(r.use === 'eave' || r.use === 'high' || r.use === 'valley' ? r.use : '') || ST.view?.hiddenPhases?.has(rec(r.id)?.phase || 1) || ST.hidden?.off?.('cover:' + r.id)) continue; const v = sub(r.b, r.a), q = sub(ray.o, r.a), a = dot(v, v), b = dot(v, ray.d), c = dot(ray.d, ray.d), d = dot(v, q), e = dot(ray.d, q), D = a * c - b * b; let s = D > 1e-9 * a * c ? (c * d - b * e) / D : 0; s = Math.max(0, Math.min(1, s)); const t = (b * s - e) / c; if (t <= 0) continue; const gap = Math.hypot(...[0, 1, 2].map((i) => r.a[i] + v[i] * s - ray.o[i] - ray.d[i] * t)), l = gap / (t * Math.sqrt(c)); if (l < 0.015 && (!best || l < best.l - 1e-4)) best = { l, r }; }
    return best?.r || null;
  }
  function begin(r) {
    const E = guttersNow(built()), had = r.seats.find((k) => isWet(E.by.get(k))), seat = had || r.seats.find((k) => E.by.has(k)) || r.seats[0], [x, edge] = [seat.slice(0, seat.indexOf('/')), seat.slice(seat.indexOf('/') + 1)]; Object.assign(T, { open: true, at: seat, down: null }); const go = had ? true : put(x, edge, { edge, form: 'box' }, 'drain.undo.put') !== null;
    ctx.setTool('select'); ctx.setSelection([{ kind: 'cover', id: x }]); reveal(); if (had) { const m = built().get(x), g = m?.gutters?.find((q) => q.edge === edge); if (g) print(says(m, { g, d: null })); } else if (go) print(after(x, edge, rec(x)?.drains?.find((q) => q.edge === edge)) + (edge === 'valley' && endsOf([x]).size ? ' ' + tr('drain.back.need') : '')); return go;
  }

  /** The part of the panel, open and in view: from the command. */
  function unfold() { T.open = true; ctx.renderProps(); head1?.scrollIntoView?.({ block: 'start' }); head1?.focus?.(); }
  function pick(x, key) { const e = edgeIn(key); if (e) Object.assign(T, { open: true, at: x + '/' + e.edge, down: e.n ? x + '/' + key : null, ...(e.n ? { downs: true } : {}) }); else T.down = null; return !!e; }
  const reveal = () => { const e = T.at && T.at.slice(T.at.indexOf('/') + 1), q = T.down && ctx.root.querySelector(`[data-dr-down="${T.down.slice(T.down.indexOf('/') + 1)}"]`); (q || (e && ctx.root.querySelector(`[data-dr-row="${e}"]`)))?.scrollIntoView?.({ block: 'nearest' }); };
  /** Where a grip of a downspout is, and what its plane is: the top of it, along the gutter. */
  const gripAt = (g, u) => pointOf(g, u, g.x0 + g.w, 0), alongOf = (g, p) => { const v = sub(g.b, g.a), l2 = v[0] * v[0] + v[1] * v[1]; return g.uv[0] + ((p[0] - g.a[0]) * v[0] + (p[1] - g.a[1]) * v[1]) / l2 * (g.uv[1] - g.uv[0]); };
  /** A dragged downspout stops at a round distance from the left end, and at its column when it is close to it. */
  const near10 = (g, u) => { const k = units().ft ? 12.7 : 10, lo = Math.min(...g.uv), c = g.downs.map((d) => d.col).filter((v) => v !== null && v !== undefined && !g.parts.some((q) => q.joint && Math.abs(q.u1 - v) < 101 + g.pipe.a / 2)).find((v) => Math.abs(v - u) < 60); return c ?? lo + Math.round((u - lo) / k) * k; };
  return { section, pick, near10, unfold, reveal, find, says, at, edgeIn, step, moveTo, room, near, begin, gripAt, alongOf, from, colSays, STEP };
}
