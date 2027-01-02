/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined-ui.js — castillos and dalas on the screen, for mas-ui.js: the boxes of a confined wall, in the tool and in the panel, the list of its castillos and dalas, what is compared with the norm, their grips, and the tool mtie, which puts
 * one in or takes one out by a click. What is worked out comes from confined.js, each change from confined-edit.js.
 *
 *   mountConfined(ctx, K) → { rows, more, panel, options, how, hover, toolStarted, turned, grips, dragged, loop, said }        K: what mas-ui.js has at hand: { rec, list, plan, px, over, show, tell, note, button, then, inUnits }
 *     rows(id, conf, set, turn)   the choice and the few boxes that are asked first; conf: null while the wall has none; set('k.bar', value), turn(on)        more(id, conf, set) → the rest, folded
 *     panel(w, save) → [the places, the checks]        its castillos and dalas one by one, and what meets the norm; save(patch, said, label)
 *     turned(w) → the patch that makes a wall confined, with what it had before when it was turned back in this session; or back to pieces alone
 *     grips(w), dragged(g, w, p), loop(g, w, v), said(g, v)        as in mas-ui.js, for the parts 'k' and 'd'; key: the id of the castillo or dala
 *   confWith(conf, path, v) → conf with another value at 'k.bar' or 'fc'; no value: it is left out
 *
 * A castillo that stands where the norm wants one is not moved: it goes with the end, the crossing or the opening. It can be taken out, and then that is said, here and on the sheet. No word here says that a wall is strong enough.
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { strip } from '../gwall-ui.js';
import { confinedOf } from './confined.js';
import { lineOf } from './confined-place.js';
import { FIRST, RANGE, LONG_BARS, TIE_BARS } from './confined-rec.js';
import { checkText, codeNotes } from './confined-words.js';
import { at, bring, takenAt, takenOf, onCourse, canMove, canTake, putIn, takeOut, moveTo } from './confined-edit.js';
import { masName, whyText } from './mas-words.js';

const REACH = 10, r1 = (v) => String(Math.round(v * 10) / 10 + 0), ten = (v) => Math.round(v / 10) * 10 + 0, barText = (b) => (b === '1/4' ? '1/4"' : b), some = (l) => (l.length ? l : undefined);   // pixels beside a castillo that still are it
export function confWith(conf, path, v) {
  const [a, b] = path.split('.'), none = v === undefined || v === null || v === '' || Number.isNaN(v); if (!b) { const { [a]: _, ...c } = conf; return none ? c : { ...c, [a]: v }; }
  const { [b]: _, ...p } = conf[a] || {}; return { ...conf, [a]: none ? p : { ...p, [b]: v } };
}

export function mountConfined(ctx, K) {
  const { ST, opts, print, edit } = ctx, { rec, list, plan, note, button, then } = K, o = opts.mtie = { what: 'k' }, folds = new Set(), had = new WeakMap(), typed = { k: NaN, d: NaN, of: null, in: null };   // had: what the walls of a model said before they were turned back, by their id; another project has the same ids
  const of = (w) => confinedOf(w, list()), word = (kind) => tr('mas.conf.one.' + kind), field = (label, input) => ctx.field(label, input), values = (key, l) => l.map((v) => [v, tr(key + v)]), inMm = (p) => tr('mas.mm', { what: tr('mas.f.conf.' + p) }), keyOf = (id, p) => id + p.replace(/\./g, '-');

  // ---------------------------------------------------------------- the boxes
  function rows(id, conf, set, turn) {
    const c = el('input', { type: 'checkbox', checked: !!conf, id: id + 'conf', dataset: { masConf: '' } }); c.addEventListener('change', () => turn(c.checked));
    const tick = el('label', { className: 'dc-tick', for: id + 'conf' }, c, ' ' + tr('mas.conf.with')); if (!conf) return [tick];
    const k = { ...FIRST.k, ...conf.k }, d = { ...FIRST.d, ...conf.d }, counts = ['4', '6', '8'].map((n) => [n, n]), bars = LONG_BARS.map((b) => [b, b]);
    const N = (p, v) => field(inMm(p), ctx.numIn(v, (x) => set(p, x), { id: keyOf(id, p), min: RANGE.side[0], max: RANGE.side[1] })), S = (p, v, l, read = (x) => x) => field(tr('mas.f.conf.' + p), ctx.selectIn(l, String(v), (x) => set(p, read(x)), { id: keyOf(id, p) }));
    return [tick, el('div', { className: 'dc-props', dataset: { masConfRows: '' } }, ...S('class', conf.class || '', [['', tr('mas.conf.not-given')], ...values('mas.v.conf.class.', ['general', 'small'])])), note(tr('mas.conf.class.' + (conf.class || 'none')), { masClass: conf.class || '' }),
      el('div', { className: 'dc-props' }, ...N('k.along', k.along), ...S('k.n', k.n, counts, Number), ...S('k.bar', k.bar, bars), ...N('d.h', d.h), ...S('d.n', d.n, counts, Number), ...S('d.bar', d.bar, bars))];
  }
  const folded = (key, title, body, data) => el('details', { className: 'dc-bg-more', open: folds.has(key), dataset: { [data]: '' }, ontoggle: (e) => { if (e.target.open) folds.add(key); else folds.delete(key); } }, el('summary', {}, title), ...body);
  function more(id, conf, set) {
    const k = { ...FIRST.k, ...conf.k }, d = { ...FIRST.d, ...conf.d }, f = conf.foot, R = RANGE, ties = TIE_BARS.map((b) => [b, barText(b)]), num = (p, label, v, fn, [min, max], x = {}) => ctx.numIn(v, fn, { id: keyOf(id, p), min, max, ...x });
    const empty = (b, key) => { b.placeholder = tr(key); return b; }, N = (p, v, lim) => field(inMm(p), num(p, '', v, (q) => set(p, q), lim)), A = (p, v, lim, key = 'mas.conf.auto') => field(inMm(p), empty(num(p, '', v ?? NaN, (q) => set(p, q), lim, { empty: true }), key)), S = (p, v, l) => field(tr('mas.f.conf.' + p), ctx.selectIn(l, v, (q) => set(p, q), { id: keyOf(id, p) }));
    return folded('more', tr('mas.conf.more'), [note(tr('mas.conf.more.note')), el('div', { className: 'dc-props' },
      ...A('k.across', k.across, R.across), ...S('k.tie', k.tie, ties), ...A('k.s', k.s, R.s), ...A('k.sEnd', k.sEnd, R.s), ...N('k.cover', k.cover, R.cover), ...S('k.lapAt', k.lapAt || '', [['', tr('mas.conf.lap.none')], ...values('mas.v.conf.k.lapAt.', ['half', 'all'])]), ...(k.lapAt ? A('k.lap', k.lap, R.lap) : []),
      ...A('d.top', d.top, R.side, 'mas.conf.same'), ...S('d.tie', d.tie, ties), ...A('d.s', d.s, R.s), ...A('d.lap', d.lap, R.lap), ...S('edge', conf.edge || '', [['', tr('mas.conf.not-given')], ...values('mas.v.conf.edge.', ['toothed', 'wire', 'steel'])]),
      ...field(inMm('foot.into'), empty(num('foot', '', f ? f.into : NaN, (q) => set('foot', Number.isNaN(q) ? undefined : { ...f, into: q }), R.into, { empty: true }), 'mas.conf.not-given')),
      ...(f ? field(tr('mas.f.conf.foot.hook'), ctx.selectIn([['', tr('mas.conf.hook.none')], ['90', '90°'], ['180', '180°']], String(f.hook || ''), (q) => set('foot', { into: f.into, ...(q ? { hook: Number(q) } : {}) }), { id: keyOf(id, 'foot.hook') })) : []),
      ...field(tr('mas.f.conf.fc'), num('fc', '', conf.fc ?? FIRST.fc, (q) => set('fc', q), R.fc, { plain: true })), ...field(tr('mas.f.conf.fy'), num('fy', '', conf.fy ?? FIRST.fy, (q) => set('fy', q), R.fy, { plain: true })))], 'masConfMore');
  }
  function turned(w) { const mine = had.get(ST.model) || new Map(); had.set(ST.model, mine); if (w.way === 'confined') { mine.set(w.id, w.conf); return { way: null, conf: null }; } return { way: 'confined', conf: mine.get(w.id) || {} }; }

  // ---------------------------------------------------------------- one by one
  const names = (ids) => [...new Set(ids)].map(rec).filter(Boolean).map((v) => masName(v, list())).join(', '), whereOf = (kind, p) => (kind === 'k' ? p.x : p.z0);
  const refused = (r) => (r.why === 'room' ? K.inUnits(() => checkText(r.check, list())) : r.why === 'fixed' ? tr('mas.conf.fixed', { why: tr('mas.conf.at.' + r.vars.by) }) : r.why === 'gone' ? tr('mas.err.gone') : whyText(r));
  /** One change, one step; of a castillo that two walls share, both are named. → was it done */
  function change(w, kind, r, key, v) {
    if (r.why) { print(refused(r)); return false; } const wall = r.wall || w, both = r.both?.length ? [wall.id, ...r.both] : [];
    if (edit(tr('mas.conf.undo.' + key), (tx) => tx.updateMasonry(wall.id, r.patch)) === null) return false;
    K.tell(tr('mas.conf.done.' + (r.back ? 'back' : key), { what: word(kind), at: r1(r.at ?? v) }) + (both.length ? ' ' + tr('mas.conf.both', { names: names(both) }) : '')); return true;
  }
  const add = (w, kind, v) => change(w, kind, putIn(w, list(), kind, v), 'in', v), out = (w, kind, p) => change(w, kind, takeOut(w, list(), kind, p.id), 'out', whereOf(kind, p)), move = (w, kind, p, v) => change(w, kind, moveTo(w, list(), kind, p.id, v), 'move', v);

  function panel(w, save) {
    if (typed.of !== w.id || typed.in !== ST.model) Object.assign(typed, { k: NaN, d: NaN, of: w.id, in: ST.model });   // a number that was typed is for that wall
    const C = of(w), id = 'dc-mwp-', small = (text, data, fn, title) => button(text, data, fn, 'dc-linkbtn', title), box = (kind) => 'add-' + kind, without = (key, v) => ({ conf: confWith(w.conf, key, some((w.conf[key] || []).filter((q) => q !== v))) }), idOf = (pid) => id + 'at-' + pid.replace(/\W/g, '-'), named = (b, v) => { b.setAttribute('id', v); return b; };   // the boxes are called by the place, so that the one that has the focus is never another one after a change
    const line = (kind, p) => {
      const where = r1(whereOf(kind, p)), own = p.of ? rec(p.of) : null, what = p.type || (own && of(own).ks.find((k) => k.id === p.k)?.type) || word(kind), own1 = idOf(p.id), put = canMove(p) && ctx.numIn(whereOf(kind, p), (v) => {
        const now = idOf(kind + '@' + Math.round(v)), doc = put.ownerDocument || document; named(put, now); if (off1) named(off1, now + '-out');   // it is drawn again after the focus went on: by then this line has the name of its new place
        if (!move(w, kind, p, v)) { named(put, own1); if (off1) named(off1, own1 + '-out'); ctx.renderProps(); return; } const back = () => { const a = doc.activeElement; if (!a || a === doc.body) (doc.getElementById?.(now) || doc.getElementById?.(id + box(kind)))?.focus(); }; back(); setTimeout(back, 0);
      }, { id: own1 }), off1 = canTake(p) ? named(small(tr('mas.conf.take'), { masTake: p.id }, then(() => out(w, kind, p), box(kind)), tr('mas.conf.take.title', { what, at: where })), own1 + '-out') : null; if (put) put.setAttribute('aria-label', tr('mas.conf.place', { what }));
      return el('li', { dataset: { [kind === 'k' ? 'masK' : 'masD']: p.id } }, el('strong', {}, what), ' ', put || where + ' mm', ' ', el('span', { className: 'dc-note' }, own ? tr('mas.conf.of', { name: masName(own, list()) }) : tr('mas.conf.at.' + p.why)), ...(off1 ? [' ', off1] : []));
    };
    const gone = takenOf(w, list()).map((q) => el('li', { className: 'is-note', dataset: { masOff: r1(q.x) } }, q.wall.id === w.id ? tr('mas.conf.out.row', { at: r1(q.x) }) : tr('mas.conf.out.row.of', { at: r1(q.x), name: masName(q.wall, list()) }), ' ', small(tr('mas.conf.back'), { masBring: r1(q.x) }, then(() => { change(w, 'k', bring(q, list()), 'in', q.x); }, box('k')))));
    const dead = (key, kind, l) => l.map((v) => el('li', { className: 'is-note' }, tr('mas.conf.dead', { what: word(kind), at: r1(v) }), ' ', small(tr('mas.conf.drop'), { masDrop: r1(v) }, then(() => save(without(key, v), undefined, 'mas.conf.undo.out'), box(kind)))));   // asked for, and without room now
    const adds = (kind) => {
      const b = ctx.numIn(typed[kind], (v) => { typed[kind] = v; }, { id: id + box(kind), empty: true }), go = then(() => { if (b.getAttribute('aria-invalid') === 'true') return; const v = typed[kind]; if (!Number.isFinite(v)) { print(tr('mas.conf.add.none')); return; } typed[kind] = NaN; if (!add(w, kind, v)) typed[kind] = v; }, box(kind));
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) setTimeout(() => { if (rec(w.id) === w) go(e); }, 0); });   // a moment later: what was typed is read first
      return el('div', { className: 'dc-props' }, ...field(tr('mas.conf.add.' + kind), b), el('span', {}), button(tr('mas.conf.add'), { masAdd: kind }, go));
    };
    const ks = [...C.ks, ...C.shared].sort((a, b) => a.x - b.x), ds = C.ds.filter((d) => d.opening === undefined), rim = C.ds.length - ds.length, near = (l, k, v) => l.some((p) => p.why === 'hand' && Math.abs(p[k] - v) < 1);
    const meets = [...new Map(C.checks.filter((c) => c.status === 'meets').map((c) => [c.id, c])).values()], said = K.inUnits(() => meets.map((c) => checkText(c, list())));
    return [folded('places', tr('mas.conf.places', { k: ks.length, d: C.ds.length }), [el('h4', { className: 'dc-sub' }, tr('mas.conf.list.k')), el('ul', { className: 'dc-msgs', dataset: { masKs: '' } }, ...ks.map((k) => line('k', k)), ...gone, ...dead('at', 'k', (w.conf.at || []).filter((x) => !near(C.ks, 'x', x)))), adds('k'),
      el('h4', { className: 'dc-sub' }, tr('mas.conf.list.d')), el('ul', { className: 'dc-msgs', dataset: { masDs: '' } }, ...ds.map((d) => line('d', d)), ...(rim ? [el('li', { className: 'is-note' }, tr('mas.conf.rim', { n: rim }))] : []), ...dead('levels', 'd', (w.conf.levels || []).filter((z) => !near(C.ds, 'z0', z)))), adds('d'),
      el('div', { className: 'dc-actions' }, button(tr('mas.conf.click'), { masTie: '' }, () => ctx.setTool('mtie')))], 'masPlaces'),
    folded('checks', tr('mas.conf.checks', { n: meets.length }), [el('ul', { className: 'dc-msgs', dataset: { masMeets: '' } }, ...said.map((s) => el('li', { className: 'is-note' }, s))), note(codeNotes(ST.model.state).join(' '), { masCode: '' })], 'masChecks')];
  }

  // ---------------------------------------------------------------- the tool: a click puts one in, or takes out the one that is there
  const how = () => (ST.tool === 'mtie' ? tr(o.what === 'd' ? 'mas.conf.how.d' : 'app.tool.how.mtie') : '');
  function found(l) {
    const g = l && K.over(l, null), w = g && rec(g.w.id); if (!w) return null; if (w.way !== 'confined') return { w, no: 'plain' }; if (o.what === 'd' && plan()) return { w, no: 'flat' };
    const C = of(w); if (o.what === 'd') { const z = g.p[2] - w.z0, d = at(C, 'd', z); return { w, kind: 'd', p: d, v: d ? d.z0 : onCourse(C, z) }; }
    const x = lineOf(w).of(g.p)[0], k = at(C, 'k', x, Math.min(60, REACH * (K.px(g.p) || 1))); return { w, kind: 'k', p: k, v: k ? k.x : takenAt(w, list(), x)?.x ?? ten(x) };
  }
  const shape = (w, p) => { const X = lineOf(w), h = X.across / 2, high = w.z1 - w.z0, row = (off, z) => [p.x0, p.x1].map((x) => [...X.P(x, off), w.z0 + z]); return plan() ? strip(row(-h, high), row(h, high)) : strip(row(0, p.z0 ?? 0), row(0, p.z1 ?? high)); };
  const sized = (w, kind, v) => (kind === 'k' ? { x0: v - w.conf.k.along / 2, x1: v + w.conf.k.along / 2 } : { x0: 0, x1: lineOf(w).L, z0: v, z1: v + w.conf.d.h });
  function hover(l) { if (ST.tool !== 'mtie') return; const f = found(l), s = f?.kind && shape(f.w, f.p || sized(f.w, f.kind, f.v)); K.show(s && s.lines, s ? s.quads : []); ST.view?.drawOverlay(); }
  function click(l) {
    const f = found(l); if (!f || f.no) { print(tr('mas.conf.no.' + (f?.no || 'wall'))); return; }
    if (!f.p) add(f.w, f.kind, f.v); else if (canTake(f.p)) out(f.w, f.kind, f.p); else print(refused({ why: 'fixed', vars: { by: f.p.why } })); hover(l);
  }
  function toolStarted(t) { if (t === 'mtie' && ST.view) ST.view.partPick = { click: (hit, l) => click(l), move: hover }; }
  window.addEventListener('cc-input-run', (e) => { const k = { 'place.mtie': 'k', 'place.mdala': 'd' }[e.detail?.id]; if (!k || ST.tool !== 'mtie' || o.what === k) return; o.what = k; K.show(null); ctx.renderProps(); K.tell(how()); });   // CASTILLO or DALA was typed: both open this tool
  const options = () => [el('div', { className: 'dc-props' }, ...field(tr('mas.conf.what-one'), ctx.selectIn([['k', word('k')], ['d', word('d')]], o.what, (v) => { o.what = v; K.show(null); ctx.renderProps(); K.tell(how()); }, { id: 'dc-mt-what' }))), note(tr('mas.conf.click.note'))];

  // ---------------------------------------------------------------- grips
  function grips(w) {
    const C = of(w), X = lineOf(w), flat = plan(), one = (part, p, x, z) => ({ mw: true, id: w.id, part, key: p.id, p: [...X.P(x, 0), w.z0 + z], n: flat ? [0, 0, 1] : [...X.n, 0] }), b = C.bays[0];
    return [...C.ks.filter(canMove).map((k) => one('k', k, k.x, flat ? 0 : C.H * 0.6)), ...(flat ? [] : C.ds.filter(canMove).map((d) => one('d', d, b ? (b.x0 + b.x1) / 2 : C.L / 2, (d.z0 + d.z1) / 2)))];
  }
  function dragged(g, w, p) { const v = g.part === 'k' ? ten(lineOf(w).of(p)[0]) : onCourse(of(w), p[2] - w.z0, g.key), r = moveTo(w, list(), g.part, g.key, v); return r.why ? { why: r.why, text: refused(r) } : { ...r, v }; }
  return { rows, more, panel, options, how, hover, toolStarted, turned, grips, dragged, loop: (g, w, v) => shape(w, sized(w, g.part, v)).loop, said: (g, v) => tr('mas.conf.now', { what: word(g.part), at: r1(v) }) };
}
