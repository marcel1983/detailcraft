/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/trim-ui.js — "Edges and trims" in the panel of a surface of sheets: one button that proposes a trim for every edge of the building, the edges of this surface one by one with what each has, and the one that is open with its section, its legs and the rest.
 *
 *   mountTrims(ctx, { rec, preview }) → {
 *     section(w, made) → [element]       for the panel (cover-ui.js props); nothing for a deck or a surface that lost its place
 *     pick(id, key)                      a trim in the 3D view, a problem or a mark of the lists: its edge is open when the panel is drawn next        reveal()   and in view
 *     find(made, key) → its trim | null        says(made, q) → it in one line        edgeIn(key) → { edge, run } | null      of 't.ridge.1'
 *   }
 *   ctx: that of cover-ui.js        rec(id) → a surface of the project        preview(lines | null)   lines in the 3D view
 *
 * Every choice is one step of undo. What is stored is only what the person chose (trims.js): lengths that are as proposed are not, so a better proposal would still reach them.
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { lenText } from '../dim-style.js';
import { EDGE_KEYS, TRIMS, TRIM, TRIM_RANGE, trimsFor, ownTrim, legsOf, checkTrim } from './trims.js';
import { edgesNow, proposeTrims, overhangs } from './trim-build.js';
import { guttersNow, levelValley } from './gutter-build.js';
import { coverMarks, pieceId } from './marks.js';
import { coverName, edgeName, trimName, problemText, problemKind } from './cover-words.js';
import { unitsOf } from './unit-box.js';
import { trimScene, tiltOf } from './trim-draw.js';
import { sceneOn, newSvg } from './shape-ask.js';
import { mountTrimOwn } from './trim-own-ui.js';

const NEW = '+', same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.01);

export function mountTrims(ctx, { rec, preview = () => {} }) {
  const { ST, print, edit } = ctx, S = () => ST.model.state, built = () => ST.built?.covers || new Map(), own = () => S().trimShapes || [], units = () => unitsOf(ctx.dims()), nf = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d });
  const T = { open: false, at: null, run: 1, more: false, lit: false }, windows = mountTrimOwn(ctx), id = (k) => ({ id: 'dc-tr-' + k.replace(/\./g, '-') });   // at: 'l1/ridge', the edge that is open
  const long = (v) => { const U = units(); return U.ft ? U.len(v) : tr('cover.mm', { v: nf(v, 1) }); }, far = (v) => { const U = units(); return U.ft ? U.run(() => lenText(v)) : tr('cover.m', { v: nf(v / 1000, 2) }); };
  const btn = (label, data, onclick, { cls = 'btn-line btn-sm-dc', off = false, k = null } = {}) => el('button', { type: 'button', className: cls, disabled: off, ...(k ? id(k) : {}), dataset: data, onclick }, label), note = (text, hard = false) => el('p', { className: 'dc-note' + (hard ? ' is-hard' : '') }, text), name = (x) => coverName(rec(x) || {}, S().covers || []);

  let head1 = null;   // the line that folds the part: it is always there
  /** After a button that is gone or off once it did its work: who came with the keyboard goes on from the top of this part, and not from the top of the page. */
  const goOn = () => { setTimeout(() => { const at = head1?.ownerDocument || document, a = at.activeElement; if (!a || a === at.body || a.disabled || a.isConnected === false) head1?.focus?.(); }, 0); };

  // ---------------------------------------------------------------- what is there
  const edgeIn = (key) => { const m = /^t\.([a-z.]+)\.(\d+)/i.exec(key || ''); return m && EDGE_KEYS.includes(m[1]) ? { edge: m[1], run: Number(m[2]) } : null; };
  const find = (made, key) => { const e = edgeIn(key); return (e && made?.trims?.find((q) => q.edge === e.edge && q.run === e.run)) || null; };
  /** "TR1, 20 pieces" of these runs. */
  function count(made, list) { const { of } = coverMarks(S(), ST.built), marks = [...new Set(list.map((q) => of.get(pieceId(made, { key: q.key + '.1' }))).filter(Boolean))], n = list.reduce((t, q) => t + q.n, 0); return n ? tr('trim.count', { marks: marks.join(', '), n }) : ''; }
  const says = (made, q) => [tr('trim.row', { edge: edgeName(q.edge), trim: trimName(q.trim, own()) }), far(q.len), count(made, [q])].filter(Boolean).join(', ') + '.';

  // ---------------------------------------------------------------- what is changed
  /** The record of one edge of a surface: another in its place, or none (null). It says what came of it. */
  function put(x, edge, q) {
    const w = rec(x); if (!w) return null; let next = null;
    if (q) { const c = checkTrim(q), b = c.bad[0]; if (!c.r || b) { print(b?.why === 'lap' ? tr('trim.err.lap') : b?.why === 'range' ? tr('app.num.range', { min: units().len(b.min), max: units().len(b.max) }) : tr('trim.err.what')); ctx.renderProps(); return null; } next = c.r; }
    const was = w.trims || [], list = !next ? was.filter((y) => y.edge !== edge) : was.some((y) => y.edge === edge) ? was.map((y) => (y.edge === edge ? next : y)) : [...was, next]; if (JSON.stringify(list) === JSON.stringify(was)) { ctx.renderProps(); return null; }
    const r = edit(tr('trim.undo.edit'), (tx) => tx.editCover(x, { trims: list.length ? list : null })); if (r !== null) print(after(x, edge, next)); return r;
  }
  function after(x, edge, q) { const m = built().get(x), L = m?.trims?.filter((y) => y.edge === edge) || []; return [tr('trim.row', { edge: edgeName(edge), trim: q ? trimName(q.trim, own()) : tr('trim.undecided') }), count(m, L)].filter(Boolean).join(', ') + '.'; }
  /** Another kind: its lengths, its hems and its closure were those of the old one. Its sheet and its pieces stay. */
  function choose(x, edge, run, v) {
    const old = rec(x)?.trims?.find((q) => q.edge === edge), { size: _s, hem: _h, close: _c, ...keep } = old && old.trim !== 'none' ? old : { edge };
    if (v === NEW) { ctx.renderProps(); const k = legsOf({ trim: trimsFor(run.use)[0] }, run.turn, 0)?.legs, up = !!k?.[1] && ((k[1][1] - k[0][1]) % 360 + 360) % 360 <= 180; windows.open({ from: { name: '', legs: [[100, 0], [100, up ? run.turn : -run.turn]], follow: 2 }, ...into(x, edge, keep) }); return; }
    if (!v) { put(x, edge, null); return; } if (v !== 'none') Object.assign(T, { at: x + '/' + edge, run: 1 }); put(x, edge, { ...keep, edge, trim: v });
  }
  /** An own trim that is made for an edge goes there in the same step. */
  const into = (x, edge, keep) => ({ more: (tx, k) => { const w = tx.s.covers?.find((q) => q.id === x); if (!w) return; const q = checkTrim({ ...keep, edge, trim: k }).r, L = w.trims || []; tx.editCover(x, { trims: L.some((y) => y.edge === edge) ? L.map((y) => (y.edge === edge ? q : y)) : [...L, q] }); }, done: () => { Object.assign(T, { at: x + '/' + edge, run: 1 }); ctx.renderProps(); } });

  // ---------------------------------------------------------------- the proposal
  /** The surfaces that are one building: those of the same form, or all of them. */
  function building(w) { const all = (S().covers || []).filter((q) => q.kind !== 'deck'), g = w.on?.gen; return { form: !!g, ids: all.filter((q) => !g || q.on?.gen === g).map((q) => q.id) }; }
  function propose(ids) {
    const P = proposeTrims(built(), ids), had = ids.reduce((n, x) => n + (rec(x)?.trims || []).filter((q) => q.trim !== 'none').length, 0), n = [...P].reduce((t, [x, l]) => t + l.length - (rec(x).trims || []).length, 0); if (!n) { print(tr('trim.put.none')); return; }
    if (edit(tr('trim.undo.put'), (tx) => { for (const [x, trims] of P) tx.editCover(x, { trims }); }) !== null) { const s = short(ids); print([tr('trim.put.done', { n }), had ? tr('trim.put.had', { n: had }) : '', s ? tr('trim.reach.n', { n: s }) : ''].filter(Boolean).join(' ')); } goOn();
  }
  /** How many trims of these surfaces do not reach their sheets. */
  const short = (ids) => ids.reduce((n, x) => n + (built().get(x)?.problems.filter((p) => p.why === 'trim-reach').length || 0), 0);
  /** The sheets come to their trims. Only when it is asked for: it changes how long the sheets are. */
  function extend(ids) { const P = overhangs(built(), ids); if (P.size && edit(tr('trim.undo.reach'), (tx) => { for (const [x, patch] of P) tx.editCover(x, patch); }) !== null) { const s = short(ids); print(tr('trim.reach.done', { n: P.size }) + (s ? ' ' + tr('trim.reach.n', { n: s }) : '')); } goOn(); }

  // ---------------------------------------------------------------- the panel
  function section(w, made) {
    if (T.lit) { T.lit = false; preview(null); } if (!made || made.kind === 'deck' || made.lost) return [];
    const d = el('details', { className: 'dc-bg-more dc-tr', open: T.open, dataset: { trEdges: '' } }, head1 = el('summary', id('sum'), tr('trim.title', { n: new Set((made.trims || []).map((q) => q.edge)).size })), ...(T.open ? inside(w, made) : []));   // the edges are worked out when somebody looks
    d.addEventListener('toggle', () => { if (d.open === T.open) return; T.open = d.open; ctx.renderProps(); }); return [d];
  }
  function inside(w, made) {
    const E = edgesNow(built()), B = building(w), all = proposeTrims(built(), B.ids).size > 0, one = B.ids.length > 1 && all && proposeTrims(built(), [w.id]).size > 0;
    const far1 = short(B.ids), keys = EDGE_KEYS.filter((k) => E.seats.has(w.id + '/' + k) || w.trims?.some((q) => q.edge === k));
    return [el('div', { className: 'dc-actions' }, btn(tr(B.form ? 'trim.put.all' : B.ids.length > 1 ? 'trim.put.every' : 'trim.put.here'), { trPut: '' }, () => propose(B.ids), { cls: 'btn-plot btn-sm-dc', off: !all, k: 'put' }), ...(one ? [btn(tr('trim.put.one'), { trPutOne: '' }, () => propose([w.id]), { cls: 'dc-linkbtn', k: 'put-one' })] : [])), ...(all ? [] : [note(tr('trim.put.none'))]), ...(far1 ? [el('div', { className: 'dc-actions', dataset: { trShort: '' } }, note(tr('trim.reach.n', { n: far1 }), true), ...(overhangs(built(), B.ids).size ? [btn(tr('trim.reach.do'), { trReach: '' }, () => extend(B.ids), { k: 'reach' })] : []))] : []), note(tr('trim.proposal')), el('ul', { className: 'dc-tr-list' }, ...keys.map((k) => row(w, made, k, E)))];
  }
  /** One edge: what it is and how long, what goes there, and what that makes. What the other surface holds is said, with a way there. */
  function row(w, made, edge, E) {
    const at = w.id + '/' + edge, r0 = w.trims?.find((q) => q.edge === edge), runs = E.seats.get(at) || [], theirs = runs.filter((r) => r.on && r.id !== w.id), mine = runs.filter((r) => !theirs.includes(r)), list = (made.trims || []).filter((q) => q.edge === edge), can = !!r0 && r0.trim !== 'none' && list.length > 0, open = can && T.at === at, bad = [...new Map(made.problems.filter((p) => edgeIn(p.key)?.edge === edge).map((p) => [problemKind(p), p])).values()];
    const len = runs.reduce((t, r) => t + r.len, 0), title = [edgeName(edge), ...(len ? [far(len)] : [])].join(', '), toggle = () => { Object.assign(T, { at: open ? null : at, run: 1 }); ctx.renderProps(); };
    const head = el('div', { className: 'dc-tr-head' }, can ? el('button', { type: 'button', className: 'dc-linkbtn', 'aria-expanded': String(open), dataset: { trOpen: edge }, ...id('open-' + edge), onclick: toggle }, title) : el('span', {}, title), ' ', el('span', { className: 'dc-muted' }, count(made, list))), parts = [head, ...bad.map((p) => note(units().run(() => problemText(p, S().covers || [])), true))];
    if (edge === 'valley' && runs.length && runs.every(levelValley) && !guttersNow(built()).seats.get(at)?.some((r) => r.on)) parts.push(el('p', { className: 'dc-note', dataset: { trValley: '' } }, tr('trim.valley')));   // water stands in a trim there
    for (const r of new Map(theirs.map((q) => [q.id + '/' + q.edge, q])).values()) {
      const m = built().get(r.id), L = (m?.trims || []).filter((q) => q.edge === r.edge && theirs.some((y) => y.id === q.id && y.n === q.run));
      parts.push(el('p', { className: 'dc-note', dataset: { trWith: r.id } }, [trimName(E.by.get(r.id + '/' + r.edge).trim, own()), count(m, L)].filter(Boolean).join(', ') + ' ', btn(tr('trim.with', { name: name(r.id) }), { trGo: r.id }, () => { Object.assign(T, { open: true, at: r.id + '/' + r.edge, run: 1 }); ctx.setSelection([{ kind: 'cover', id: r.id }]); reveal(); goOn(); }, { cls: 'dc-linkbtn', k: 'go-' + edge })));
    }
    if (mine.length) {
      const none = !r0 && mine.some((r) => E.by.get(r.id + '/' + r.edge)?.trim === 'none'), v = r0?.trim || (none ? 'none' : ''), kinds = trimsFor(mine[0].use), shown = [...kinds, ...(Object.hasOwn(TRIMS, v) && !kinds.includes(v) ? [v] : [])], ours = [...own().map((q) => [q.id, q.name]), ...(/^l\d/.test(v) && !ownTrim(v, own()) ? [[v, trimName(v, own())]] : [])];
      if (kinds.length) { const s = ctx.selectIn([...(v ? [] : [['', tr('trim.choose')]]), ['none', tr('trim.k.none')], ...shown.map((k) => [k, trimName(k)]), ...(ours.length ? [{ group: tr('trim.own'), items: ours }] : []), [NEW, tr('trim.new')]], v, (x) => choose(w.id, edge, mine[0], x), id('kind-' + edge)); s.setAttribute('aria-label', edgeName(edge)); parts.push(s); }
    }
    if (open) parts.push(detail(w, made, r0, list.find((q) => q.run === T.run) || list[0], list));
    else if (r0 && r0.trim !== 'none' && !list.length) parts.push(el('div', { className: 'dc-actions' }, off(w, edge)));   // it holds nothing: its edge is gone, or another surface has it
    const lit = (on) => { if (on === T.lit) return; T.lit = on; preview(on ? runs.map((r) => [r.a, r.b]) : null); }; let over = false, inn = false; const see = () => lit((over || inn) && runs.length > 0), li = el('li', { className: 'dc-tr-row' + (open ? ' is-on' : '') + (bad.length ? ' is-bad' : ''), dataset: { trRow: edge } }, ...parts);   // which one is the left edge is seen in the model
    head.addEventListener('pointerenter', () => { over = true; see(); }); head.addEventListener('pointerleave', () => { over = false; see(); }); li.addEventListener('focusin', () => { inn = true; see(); }); li.addEventListener('focusout', () => { inn = false; see(); }); return li;
  }
  const off = (w, edge) => btn(tr('trim.off'), { trOff: edge }, () => { put(w.id, edge, null); goOn(); }, { cls: 'dc-linkbtn', k: 'off-' + edge });

  /** The edge that is open: its section, its legs, what it makes, and the rest folded. */
  function detail(w, made, r0, q, list) {
    const U = units(), { edge } = r0, mine = ownTrim(r0.trim, own()), set = (patch) => put(w.id, edge, { ...r0, ...patch }), out = [], range = ([min, max]) => ({ min, max }), box = (label, k, value, onSet, o) => ctx.field(o.kind === 'num' ? label : U.label(label), U.box(value, onSet, { ...id(k), label, wrong: print, ...o }));
    const svg = q.legs && newSvg('dc-tr-svg', tr('trim.picture', { name: trimName(r0.trim, own()) })), draw = (mark = null) => { const scene = trimScene(q.legs, { len: (v) => (U.ft ? U.len(v) : nf(v, 1)), say: (k) => tr('trim.d.' + k), hem: q.hem, tilt: tiltOf(q), back: q.back, seat: q.seat, bend: q.bend, mark, both: edge === 'valley' }); return scene && sceneOn(svg, scene); };
    if (q.legs) { if (draw()) out.push(svg); } else out.push(note(tr('trim.rough')));
    if (q.legs && !mine) {
      const base = legsOf({ trim: r0.trim }, q.turn, made.shape?.depth || 0).legs.map((l) => l[0]), now = q.legs.map((l) => l[0]);
      const lights = (l, i) => { const b = l.at(-1); b.addEventListener('focus', () => draw(i + 1)); b.addEventListener('blur', () => draw()); return l; };   // the leg of the box one is in
      out.push(el('div', { className: 'dc-props' }, ...now.flatMap((v, i) => lights(box(tr('trim.leg', { n: i + 1 }), 'leg-' + (i + 1), v, (x) => { const l = now.map((y, j) => (j === i ? x ?? base[i] : y)); set({ size: same(l, base) ? null : l }); }, range(TRIM_RANGE.size)), i))));
    }
    if (q.legs && (mine ? mine.follow : TRIMS[r0.trim]?.follow)) out.push(note(tr('trim.follow')));
    const dl = el('dl', { className: 'dc-props', dataset: { trFacts: '' } }), fact = (k, v) => dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v' }, v)), sum = (f) => list.reduce((t, x) => t + f(x), 0), n = sum((x) => x.n), none = tr('cover.none');
    fact('trim.flat', q.flat === null ? none : long(q.flat)); fact('cover.f.t', q.t === null ? none : long(q.t)); fact('clist.c.n', q.stock ? tr('trim.of', { n: nf(n), l: long(q.stock) }) : nf(n)); fact('cover.sum.k.weight', list.some((x) => x.weight === null) ? none : tr('cover.kg', { v: nf(sum((x) => x.weight), 1) }));
    if (list.every((x) => x.screws)) fact('trim.screws', nf(sum((x) => x.screws.n))); const shut = list.filter((x) => x.close); if (shut.length) fact('trim.close', tr('trim.close.' + shut[0].close.kind) + ', ' + far(shut.reduce((t, x) => t + x.close.metres * 1000, 0))); out.push(dl);
    const text = (k) => ctx.field(tr('cover.f.' + k), ctx.textIn(r0[k] || '', (v) => set({ [k]: v.trim() || null }), { ...id(k), max: k === 'screw' ? 60 : 40 })), hem = (i) => box(tr(i ? 'trim.hem.b' : 'trim.hem.a'), 'hem-' + i, r0.hem?.[i] || null, (v) => { const h = [...(r0.hem || [0, 0])]; h[i] = v ?? 0; set({ hem: h }); }, range(TRIM_RANGE.hem)), stays = (k) => (v) => set({ [k]: v === TRIM[k] ? null : v });
    const more = el('details', { className: 'dc-bg-more', open: T.more, dataset: { trMore: '' } }, el('summary', id('more'), tr('trim.more')), el('div', { className: 'dc-props' }, ...(q.rib ? [] : [...hem(0), ...hem(1)]), ...box(tr('cover.f.t'), 't', r0.t ?? null, (v) => set({ t: v }), { ...range(TRIM_RANGE.t), hint: tr('trim.as-sheet') }), ...text('finish'), ...text('colour'),
      ...(q.rib ? [] : [...box(tr('trim.stock'), 'stock', q.stock, stays('stock'), range(TRIM_RANGE.stock)), ...box(tr('trim.lap'), 'lap', q.lap, stays('lap'), range(TRIM_RANGE.lap))]),
      ...box(tr('trim.every'), 'every', q.screws?.every ?? null, (v) => set({ every: v }), range(TRIM_RANGE.every)), ...(q.screws ? box(tr('trim.rows'), 'rows', q.screws.rows, (v) => set({ rows: v === null ? null : Math.round(v) }), { kind: 'num', ...range(TRIM_RANGE.rows) }) : []), ...text('screw'),
      ...ctx.field(tr('trim.close'), ctx.selectIn([['', tr('trim.close.auto')], ...['in', 'out', 'none'].map((k) => [k, tr('trim.close.' + k)])], r0.close || '', (v) => set({ close: v || null }), id('close')))), note(tr('trim.ask')));
    more.addEventListener('toggle', () => { T.more = more.open; }); const { size: _s, ...keep } = r0;
    out.push(more, el('div', { className: 'dc-actions' }, ...(mine ? [btn(tr('trim.own.edit'), { trOwnEdit: '' }, () => windows.open({ id: mine.id, done: () => ctx.renderProps() }), { k: 'own' })] : q.legs ? [btn(tr('trim.own.from'), { trOwnFrom: '' }, () => windows.open({ from: { name: trimName(r0.trim), legs: q.legs, follow: TRIMS[r0.trim].follow, seat: q.seat, back: q.back }, ...into(w.id, edge, keep) }), { k: 'own' })] : []), off(w, edge)));
    return el('div', { className: 'dc-tr-in', dataset: { trDetail: edge } }, ...out);
  }

  function pick(x, key) { const e = edgeIn(key); if (e) Object.assign(T, { open: true, at: x + '/' + e.edge, run: e.run }); return !!e; }
  const reveal = () => { const e = T.at && T.at.slice(T.at.indexOf('/') + 1); if (e) ctx.root.querySelector(`[data-tr-row="${e}"]`)?.scrollIntoView?.({ block: 'nearest' }); };
  return { section, pick, reveal, find, says, edgeIn, windows };
}
