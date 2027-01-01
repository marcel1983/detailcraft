/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/shape-ui.js — the assistant "New sheet profile": one screen. Beside a drawing that is made again after each change, with the same scale across and up, stands what every supplier says of a sheet: its kind, name, cover width, how many
 * ribs or waves that holds, height, side lap, gauge and source. All the rest may be left out and is folded away. A gauge has a thickness, or a weight for one metre, or both; a fold says in one line what is in it, and opens by itself when something in it is wrong. What is typed is a draft (shape-form.js);
 * nothing of the project changes until Save, and that is one step of undo. The window has an undo of its own.
 *
 *   mountShapeUi(ctx) → { open({ id, from, mine, done }), list(), remove(id) → promise, copy(key) }
 *     id       a profile of the project that is changed        from   a shape to begin a new one from (shapes.js shapeOf)        done(id)   it is in the project now
 *   ctx: { ST, print, edit, ask, root, restoreFocus, storage() → localStorage or a stand-in, download(name, text, type) → promise, fileHost() → host.js, dims() → the dimension style in force }
 *
 * Folds: start (a copy, a file) · sizes (the pitch that is printed and what governs, the ribs, the flat sheet, legs, a DXF) · laps (end lap, least slope) · fix (screws, or clips and no clips) · limits (support spacing, longest sheet) · keep (its use, and where it is kept). It says at all times that no strength and no span is given.
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { SHAPES, OWN, SEAMS, CLIPS, shapeOf, checkShape, measuresOf, compareFigures } from './shapes.js';
import { FORMS, newDraft, fromShape, rawOf, lookAt, drawable, withForm, withCover, withCount, withSide, withLap, wholesOf, mended, ribsIn, sideOf, lapsOf, weightsOf, gapOf, laidOf, withRule, withPrinted, withHeld, isEmpty } from './shape-form.js';
import { profileScene, sectionScene, lapsScene } from './shape-draw.js';
import { legsTable } from './legs-ui.js';
import { linesIn, legsIn, DXF } from './from-dxf.js';
import { toFile, fromFile, readMine, writeMine, withShape, wouldReplace, sameShape, FILE_BYTES } from './shape-list.js';
import { shapeWhy, readWhy, figureWhy } from './cover-words.js';
import { mountShapeAsks, sceneOn, newSvg } from './shape-ask.js';
import { mountShapeList } from './shape-list-ui.js';
import { freeName } from '../own-carry.js';

const waves = (form) => (form === 'wave' ? 'wave' : 'rib');
/** What a box is called: a sheet has ribs or waves, and a standing seam its seam. */
const fieldName = (k, form) => tr({ name: 'app.f.name', use: 'cover.sp.h.use', cover: 'cover.f.wide', pitch: 'cover.sp.n.' + waves(form), total: 'cover.sp.k.wide', depth: form === 'wave' || form === 'seam' ? 'cover.sp.depth.' + form : 'cover.f.depth' }[k] || 'cover.f.' + k);
const DXF_UNITS = [['mm', 1], ['cm', 10], ['m', 1000], ['in', 25.4], ['ft', 304.8]], WHOLE = ['ends', 'field'], json = (v) => JSON.stringify(v);
export const fileNameOf = (name) => name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 80) || 'profile';

export function mountShapeUi(ctx) {
  const { ST, print, root } = ctx, asks = mountShapeAsks(ctx), { btn } = asks, own = () => ST.model.state.coverShapes || [];
  /** A name nobody has: neither the project nor the program. */
  const taken = (except = null) => [...Object.values(SHAPES), ...own().filter((q) => q.id !== except)], free = (name, except, more = []) => { const all = [...taken(except), ...more], n = freeName(name.slice(0, OWN.name), all); return n.length <= OWN.name ? n : freeName(name.slice(0, OWN.name - 6).trim(), all); };
  const pickFile = async (label, ext) => { const f = (await ctx.fileHost().openFile({ types: [{ description: label, extensions: [ext] }] }))?.[0]; return f || null; };
  const bytesOf = async (f) => (f.bytes ? f.bytes() : new Uint8Array(await f.arrayBuffer())), textOf = async (f) => (f.text ? f.text() : new TextDecoder().decode(await bytesOf(f)));

  function open({ id = null, from = null, mine = false, done = null } = {}) {
    const was = id ? own().find((q) => q.id === id) : null; if (id && !was) { print(tr('cover.shape.gone')); return null; }
    const U = asks.units(), first = was ? fromShape(shapeOf(id, own())) : from ? { ...fromShape(from), name: free(from.name) } : newDraft(), S = { d: first, at: null, open: new Set(), undo: [], redo: [], mark: null, down: false, wait: false, focus: null, dxf: null, file: null, project: !mine, mine, bad: new Map(), saving: false, from: '', named: !!was };
    if (was) first.name = was.name; const model = ST.model, start = json(first), look = () => (S.look ||= lookAt(S.d)), bare = (v) => (U.ft ? U.len(v) : asks.nf(v, 3)), long = (v) => (U.ft ? U.len(v) : tr('cover.mm', { v: asks.nf(v, 2) }));

    // ---- the window: the same one as for the connections of one's own (own-edit-ui.js) ----
    const svg = newSvg('dc-sp-svg', tr('cover.sp.picture')), facts = el('dl', { className: 'dc-props dc-sp-facts', dataset: { spFacts: '' } }), says = el('ul', { className: 'dc-msgs dc-own-says', 'aria-live': 'polite', dataset: { spSays: '' } });
    const body = el('div', { className: 'dc-own-page', role: 'group', 'aria-labelledby': 'dc-sp-h', dataset: { spBody: '' } }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { spMsg: '' } }), h = el('h2', { className: 'dc-h', id: 'dc-sp-h' }, was ? tr('cover.sp.title.change', { name: was.name }) : tr('cover.sp.title'));
    const undoB = btn(tr('own.ed.undo'), () => step(S.undo, S.redo, 'own.ed.undone'), { data: { spUndo: '' } }), redoB = btn(tr('own.ed.redo'), () => step(S.redo, S.undo, 'own.ed.redone'), { data: { spRedo: '' } });
    const dlg = el('dialog', { className: 'dc-dialog dc-own dc-sp', 'aria-labelledby': 'dc-sp-h', dataset: { spEditor: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, h, el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), dataset: { spClose: '' }, onclick: () => void leave() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-own-cols dlg-body-cc' }, el('div', { className: 'dc-own-left' }, svg, facts, says, el('p', { className: 'dc-note', dataset: { spNoStrength: '' } }, tr('cover.sp.no-strength'))), body), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, undoB, redoB, el('span', { className: 'dc-own-gap' }), btn(tr('app.ask.cancel'), () => void leave(), { data: { spCancel: '' } }), btn(tr('cover.sp.save'), () => void save(), { cls: 'btn-plot', data: { spSave: '' } }))));

    // ---- what happens ----
    const say = (text, bad = false) => { msg.textContent = text || ''; msg.classList.toggle('is-bad', !!bad); }, wrong = (text, i) => { if (i?.id) S.bad.set(i.id, [i.value, text, i.closest?.('details')?.dataset.spFold]); say(text, true); };
    function set(to) { S.bad.clear(); if (json(to) === json(S.d)) { say(''); later(); return; } S.undo.push(S.d); if (S.undo.length > 200) S.undo.shift(); S.redo = []; S.d = to; say(''); again(); }
    const put = (k, v) => { const { [k]: _, ...d } = S.d; set(v === null || v === undefined ? d : { ...d, [k]: v }); }, into = (k, q, v) => put(k, { ...(S.d[k] || {}), [q]: v });
    function step(a, b, key) { if (!a.length) return; b.push(S.d); S.d = a.pop(); S.bad.clear(); S.mark = null; again(); say(tr(key)); }
    function again() { S.look = null; if (S.mark && !(S.d.legs?.length >= S.mark)) S.mark = null; picture(); verdict(); later(); }
    const words = (k, v) => tr('cover.sp.d.' + k, v), made = () => S.guessed.filter((k) => k !== 'sideLap');
    /** The drawing goes with what one is at: a rib and its sizes, the end lap, or else the whole sheet and its side lap. */
    function picture() {
      const { shape, guessed } = drawable(S.d), o = { len: bare, say: words, guessed, mark: S.d.form === 'free' && !guessed.includes('legs') ? S.mark : null, laps: S.d.laps || [] }, at = S.open.has(S.at) && S.d.form !== 'seam' ? S.at : null; let scene = null;
      try { scene = (at === 'laps' ? lapsScene : at === 'sizes' ? sectionScene : profileScene)(shape, o); } catch (e) { console.warn('DetailCraft: no drawing of the profile', e); } S.guessed = guessed; svg.classList.toggle('is-guess', made().length > 0); if (scene) sceneOn(svg, scene);
    }
    function verdict() {
      const L = look(), d = S.d, { shape } = drawable(d), only = made(), m = only.length ? null : measuresOf(shape), isFree = d.form === 'free', row = (k, v) => [el('dt', { className: 'k' }, tr('cover.sp.k.' + (k === 'pitch' && d.form === 'wave' ? 'waves' : k))), el('dd', { className: 'v', dataset: { spFact: k } }, v)], none = tr('cover.sp.later'), about = (v) => (m.rough ? tr('cover.sp.about', { v: long(v) }) : long(v));
      const n = isFree || d.form === 'seam' ? null : ribsIn(d), Q = sideOf(d), A = laidOf(d), G = gapOf(d), lap = m && !S.guessed.includes('sideLap') && !(d.form === 'wave' && isEmpty(d.lapped) && d.total === undefined);
      facts.replaceChildren(...(G?.by === 'pitch' ? row('cover', tr('cover.sp.sum.cover', { v: long(G.made), n: G.n, p: bare(G.pitch) })) : []), ...(isFree || d.form === 'seam' ? row('cover', m && (lap || !isFree) ? long(m.cover) : none) : row('pitch', n > 0 && d.cover > 0 && (!isEmpty(d.pitch) || !only.includes('pitch')) ? tr('cover.sp.sum.pitch', { v: long(isEmpty(A.pitch) ? A.cover / n : A.pitch), a: bare(A.cover), n: asks.nf(n, 2) }) : none)),
        ...(d.form === 'seam' ? [] : [...row('lap', !lap ? none : !isFree && Q.by === 'total' && d.total !== undefined ? tr('cover.sp.sum.lap', { v: long(m.lap), a: bare(d.total), b: bare(A.cover) }) : about(m.lap)), ...row('wide', m && (lap || isFree) ? about(m.wide) : none), ...row('coil', m && !m.rough && (lap || isFree) ? long(m.coil) : none)]), ...(isFree ? row('ribs', m ? asks.nf(m.ribs, 1) : none) : []));
      const out = [], add = (t, c, k) => out.push(el('li', { className: c, dataset: { spSay: k } }, t)); if (only.length) add(tr(isFree ? 'cover.sp.guess.legs' : 'cover.sp.guess', { list: only.map((k) => fieldName(k, d.form)).join(', ') }), '', 'guess');
      S.trouble = new Set(L.wrong && L.wrong.fold !== 'main' ? [L.wrong.fold] : []); for (const [, , fold] of S.bad.values()) if (fold) S.trouble.add(fold); for (const q of L.lacks) if (q.k === 'legs' || q.k === 'use') S.trouble.add(q.fold);
      if (L.wrong) add(U.run(() => shapeWhy(L.wrong)), 'is-hard', 'wrong'); if (L.shape && !only.length) for (const f of compareFigures(L.shape)) { S.trouble.add('sizes'); add(U.run(() => figureWhy(f)), 'is-hard', 'figure-' + f.k); } if (m?.rough && d.form !== 'seam') add(tr('cover.sp.rough'), '', 'rough'); if (G?.far) add(tr('cover.sp.gap.far', { p: asks.nf(Math.abs(G.off) / G.cover * 100, 1) }), 'is-hard', 'far');   // it may be a mistake in the paper, and it may not: it does not stop anybody
      const lacks = L.lacks.filter((q) => q.k !== 'legs' || !only.includes('legs')); if (lacks.length) add(tr('cover.sp.lacks', { list: lacks.map((q) => fieldName(q.k, d.form)).join(', ') }), '', 'lacks'); if (L.ready && !out.some((q) => q.className === 'is-hard' && q.dataset.spSay !== 'far')) add(tr('cover.sp.ready'), 'is-ok', 'ready'); says.replaceChildren(...out); for (const k of S.trouble) S.open.add(k);
    }
    /** The page is drawn again when the pointer is up, so that a press on a button is not lost under it. */
    function later() { if (S.down) S.wait = true; else setTimeout(render, 0); }
    const up = () => { S.down = false; if (S.wait) { S.wait = false; setTimeout(render, 0); } }; dlg.addEventListener('pointerdown', () => { S.down = true; }, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    function render() {
      if (!dlg.isConnected) return; const a = document.activeElement, had = a && body.contains(a) ? { id: a.id, data: { ...a.dataset } } : null, top = body.scrollTop;
      body.replaceChildren(...page()); body.scrollTop = top; for (const [k, [text]] of S.bad) { const i = [...body.querySelectorAll('input')].find((x) => x.id === k); if (i) { i.value = text; i.setAttribute('aria-invalid', 'true'); } } undoB.disabled = !S.undo.length; redoB.disabled = !S.redo.length;
      const want = S.focus || had?.id, sent = !!S.focus; S.focus = null; const f = want ? [...body.querySelectorAll('input,select,button,summary')].find((x) => x.id === want) : had && Object.keys(had.data).length ? [...body.querySelectorAll('button')].find((b) => Object.entries(had.data).every(([k, v]) => b.dataset[k] === v)) : null; f?.focus({ preventScroll: !sent }); if (sent) f?.scrollIntoView?.({ block: 'nearest' });
    }
    async function leave() { if (json(S.d) !== start) { const a = await ctx.ask({ title: tr('own.ed.leave'), text: tr('cover.sp.leave'), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.ed.leave.yes'), 'btn-line']] }); if (a !== 'yes') return false; } dlg.close(); return true; }
    // ---- the boxes ----
    const fid = (k) => 'dc-sp-' + k.replace(/\./g, '-'), field = (label, input, hint) => el('div', { className: 'dc-own-row' }, el('label', { for: input.id }, label), el('div', { className: 'dc-own-in' }, input, ...(hint ? [el('p', { className: 'dc-note' }, hint)] : []))), sub = (k) => el('h4', { className: 'dc-sub' }, tr('cover.sp.h.' + k)), note = (k, v) => el('p', { className: 'dc-note' }, tr(k, v));
    const text = (k, value, onSet, max, label, hint) => { const i = el('input', { type: 'text', className: 'dc-input', id: fid(k), placeholder: hint, value: value ?? '', maxLength: max, autocomplete: 'off', 'aria-label': label }); i.addEventListener('change', () => onSet(i.value.trim() || null)); return i; };
    const choose = (k, options, value, onSet) => { const s = el('select', { className: 'dc-select', id: fid(k) }, ...options.map((o) => (o.group ? el('optgroup', { label: o.group }, ...o.items.map(([v, l]) => el('option', { value: v }, l))) : el('option', { value: o[0] }, o[1])))); s.value = String(value); s.addEventListener('change', () => onSet(s.value)); return s; };
    const size = (k, value, onSet, o = {}) => { const label = o.label || tr('cover.f.' + k); return field(U.label(label, o.kind || 'len'), U.box(value, onSet, { ...o, id: fid(k), label, wrong }), o.note); }, one = (k, o) => size(k, S.d[k], (v) => put(k, v), o);
    const tick = (k, label, on, onSet, off = false) => { const i = el('input', { type: 'checkbox', id: fid(k), checked: on, disabled: off }); i.addEventListener('change', () => onSet(i.checked)); return el('label', { className: 'dc-own-tick', for: fid(k) }, i, ' ', label); };

    // ---- another one to begin from, and a drawing ----
    const begin = (d, text2) => { S.dxf = null; S.file = null; S.mark = null; set(d); say(text2); };
    function startFrom(v) {
      S.from = v; S.fromName = ''; if (!v) { begin({ ...newDraft(), name: S.d.name }, ''); return; } const [kind, k] = [v.slice(0, 1), v.slice(2)], s = kind === 'm' ? readMine(ctx.storage()).list[Number(k)] : kind === 'f' ? S.file?.list[Number(k)] : shapeOf(k, own()); if (!s) return; const file = S.file; S.fromName = s.name;
      begin({ ...fromShape(kind === 'm' || kind === 'f' ? { ...s, key: '' } : s), name: S.named && S.d.name ? S.d.name : free(s.name) }, tr('cover.sp.from.done', { name: s.name }) + (kind === 'p' && Object.hasOwn(SHAPES, k) ? ' ' + tr('cover.sp.from.source') : '')); S.file = file;
    }
    async function openShapes() {
      try { const f = await pickFile(tr('cover.sp.file.kind'), '.json'); if (!f) return; if (f.size > FILE_BYTES) { say(tr('cover.file.big'), true); return; } const r = fromFile(await textOf(f)); if (r.error) { say(tr('cover.file.' + r.error), true); return; } S.file = r; S.dxf = null; startFrom('f:0'); if (r.dropped.length) say(tr('cover.sp.file.dropped', { n: r.dropped.length }), true); } catch (e) { say(tr('file.open.failed', { error: e.message || String(e) }), true); }
    }
    async function openDxf() {
      try { const f = await pickFile('DXF', '.dxf'); if (!f) return; if (f.size > DXF.bytes) { say(readWhy({ why: 'read', vars: { key: 'big', fills: { max: DXF.bytes / 1e6 } } }), true); return; } S.dxf = { name: f.name || 'DXF', bytes: await bytesOf(f), unit: 0, pick: 0, lines: null }; readDxf(); } catch (e) { say(tr('file.open.failed', { error: e.message || String(e) }), true); }   // i18n-ignore: DXF is a name
    }
    function readDxf() {
      const X = S.dxf, r = linesIn(X.bytes, { unitMm: X.unit || null }); X.lines = r.lines || null; X.why = r.why ? r : null; X.unitMm = r.unitMm; if (r.why) { say(readWhy(r), r.why !== 'units'); later(); return; }
      const i = r.lines.findIndex((l) => !l.closed && !l.branch); takeLine(i < 0 ? 0 : i);
    }
    function takeLine(i) {
      const X = S.dxf, q = legsIn(X.bytes, { unitMm: X.unit || null, pick: i }); X.pick = i; if (q.why) { say(U.run(() => readWhy(q)), true); later(); return; } const { sideLap: _s, ...d } = S.d, draft = { ...d, form: 'free', legs: q.legs, lapped: 1 }; if (measuresOf({ form: 'free', legs: q.legs, lapped: 1 }).cover === null) { delete draft.lapped; if (!isEmpty(S.d.sideLap)) draft.sideLap = S.d.sideLap; } S.mark = null; set(draft);
      say(tr('cover.sp.dxf.done', { n: q.legs.length }) + (q.t ? ' ' + tr('cover.sp.dxf.t', { t: q.t }) : ''));
    }
    function dxfBlock() {
      const X = S.dxf, list = X.lines || []; return el('fieldset', { className: 'dc-own-places', dataset: { spDxf: '' } }, el('legend', {}, X.name), field(tr('cover.sp.dxf.units'), choose('dxf-unit', [...(X.unitMm && !X.unit ? [['0', tr('cover.sp.dxf.said', { mm: X.unitMm })]] : [['0', tr('bg.unit.choose')]]), ...DXF_UNITS.map(([u, v]) => [String(v), tr('bg.unit.' + u)])], X.unit, (v) => { X.unit = Number(v); readDxf(); })),
        ...(list.length ? [note('cover.sp.dxf.pick'), ...list.map((l, i) => { const r = el('input', { type: 'radio', name: 'dc-sp-line', id: fid('line' + i), checked: X.pick === i }); r.addEventListener('change', () => takeLine(i)); return el('label', { className: 'dc-own-tick', for: r.id }, r, ' ', tr('cover.sp.dxf.line', { w: U.len(l.wide), h: U.len(l.high), layer: l.layer || '0' }) + (l.closed || l.branch ? ' ' + tr('cover.sp.dxf.not') : '')); })] : []), el('div', { className: 'dc-actions' }, btn(tr('own.ed.close'), () => { S.dxf = null; later(); })));
    }
    const rowsOf = (k, blank) => (S.d[k]?.length ? S.d[k] : [blank]), cellBox = (k, i, q, blank, box) => box(rowsOf(k, blank)[i][q], (v) => { const l = rowsOf(k, blank).map((r) => ({ ...r })); l[i][q] = v; put(k, l); }), cell = (...a) => el('td', {}, cellBox(...a));
    const rowOff = (k, L, i) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: L.length < 2 && !S.d[k]?.length, 'aria-label': tr('cover.sp.row.remove', { n: i + 1 }), title: tr('cover.sp.row.remove', { n: i + 1 }), dataset: { spRowOff: k + i }, onclick: () => { const l = L.filter((_q, j) => j !== i); put(k, l.length ? l : null); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
    const table = (k, blank, most, heads, cells) => { const L = rowsOf(k, blank); return el('div', {}, el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-points', dataset: { spTable: k } }, el('thead', {}, el('tr', {}, ...heads.map((t) => el('th', {}, t)), el('th', {}))), el('tbody', {}, ...L.map((_, i) => el('tr', { dataset: { spRow: String(i + 1) } }, ...cells(i), el('td', { className: 'dc-points-acts' }, rowOff(k, L, i))))))),
      acts(btn(tr('cover.sp.row.add'), () => { put(k, [...L, { ...blank }]); S.focus = fid(k + '-' + L.length + '-0'); }, { off: L.length >= most, data: { spRowAdd: k } }))); };
    /** One of a few, side by side. */
    const choice = (k, label, options, now, onSet) => el('div', { className: 'dc-sp-seg', role: 'group', 'aria-label': label, dataset: { spSeg: k } }, ...options.map(([v, l]) => el('button', { type: 'button', 'aria-pressed': String(v === now), dataset: { spPick: k + '-' + v }, onclick: () => { if (v !== now) onSet(v); } }, l))), row = (label, ...what) => el('div', { className: 'dc-own-row' }, el('span', { className: 'dc-own-lab' }, label), el('div', { className: 'dc-own-in' }, ...what));
    const act = (key, data, onclick, off = false) => btn(tr(key), onclick, { off, data: { [data]: '' } }), acts = (...b) => el('div', { className: 'dc-actions' }, ...b), GAUGE = { label: '', t: null, kg: null }, gauges = () => (S.d.gauges || []).map((g, i) => [g, i]).filter(([g]) => !isEmpty(g.label) || !isEmpty(g.t) || !isEmpty(g.kg)), gname = (g, i) => g.label || String(i + 1);
    const toForm = (f) => { S.mark = null; if (f === 'free') S.open.add('sizes'); set(withForm(S.d, f)); };

    // ---- always in view ----
    function always() {
      const d = S.d, { form } = d, isFree = form === 'free', seam = form === 'seam', per = waves(form), out = [];
      out.push(el('div', { className: 'dc-sp-forms', role: 'group', 'aria-label': tr('cover.f.form') }, ...FORMS.filter((f) => f !== 'free' || isFree).map((f) => el('button', { type: 'button', className: 'dc-sp-form', 'aria-pressed': String(form === f), title: tr('cover.sp.form.' + f), dataset: { spForm: f }, onclick: () => toForm(f) }, tr('cover.v.form.' + f)))));
      out.push(field(tr('app.f.name'), text('name', d.name, (v) => { S.named = !!v; put('name', v || ''); }, OWN.name)));
      if (!isFree) out.push(size('cover', d.cover, (v) => set(withCover(d, v)), { label: fieldName('cover'), min: OWN.coverMin, max: OWN.coverMax }));
      if (!isFree && !seam) out.push(size('count', ribsIn(d), (v) => set(withCount(d, v)), { kind: 'num', label: fieldName('pitch', form), min: 1, max: OWN.coverMax / 10, note: tr('cover.sp.count') }), ...nearest());
      if (!isFree) out.push(size('depth', d.depth, (v) => put('depth', v), { label: fieldName('depth', form), min: 1, max: OWN.depthMax }));
      if (seam) out.push(row(tr('cover.f.seam'), choice('seam', tr('cover.f.seam'), SEAMS.map((v) => [v, tr('cover.v.seam.' + v)]), d.seam, (v) => put('seam', v))), note('cover.sp.seam'));
      else {
        const Q = sideOf(d), ribs = isFree ? !isEmpty(d.lapped) : Q.by === 'ribs' && !(form === 'wave' && isEmpty(d.lapped)), open = !isFree && !ribs && d.lapped === undefined && d.total === undefined, label = tr('cover.f.sideLap'), rough = S.guessed.length > 0 || measuresOf(drawable(d).shape).rough;
        const pick = (v) => { if (v !== 'mm') { set(isFree ? withLap(d, v) : withSide(d, { ribs: v })); return; } if (isFree) { const { lapped: _l, ...q } = d, m = measuresOf(drawable(d).shape); S.focus = fid('sideLap'); set({ ...q, sideLap: !made().length && m.lap ? Math.round(m.lap * 10) / 10 : null }); } else { S.focus = fid('total'); set(withSide(d, { total: rough ? null : Q.total })); } };
        out.push(row(label, choice('side', label, [...lapsOf(d).map((n) => [n, n ? tr('cover.sp.side.' + per, { n }) : tr('cover.sp.side.none')]), ['mm', tr(isFree ? 'cover.sp.side.mm' : 'cover.sp.side.total')]], open ? null : ribs ? (isFree ? d.lapped : Q.n) : 'mm', pick)));
        if (isFree && !ribs) out.push(one('sideLap', { min: 0, max: OWN.coverMax })); if (!isFree && !ribs && !open) out.push(size('total', Q.total, (v) => set(withSide(d, { total: v })), { label: fieldName('total'), min: OWN.coverMin, max: OWN.coverMax * 2 }));
      }
      const L = rowsOf('gauges', GAUGE); out.push(el('div', { className: 'dc-own-row' }, el('label', { for: fid('gauges-0-0') }, tr('cover.sp.gauge', { t: U.unit.len, kg: U.unit.kg })), el('div', { className: 'dc-own-in' }, ...L.map((g, i) => el('div', { className: 'dc-sp-gauge', dataset: { spGauge: String(i + 1) } }, cellBox('gauges', i, 'label', GAUGE, (v, f) => text('gauges-' + i + '-0', v, (x) => f(x || ''), OWN.label, tr('cover.f.gauge') + ' ' + (i + 1), tr('cover.f.gauge'))), cellBox('gauges', i, 't', GAUGE, (v, f) => U.box(v, f, { min: OWN.tMin, max: OWN.tMax, id: fid('gauges-' + i + '-1'), label: tr('cover.f.t') + ' ' + (i + 1), hint: tr('cover.f.t'), wrong })), cellBox('gauges', i, 'kg', GAUGE, (v, f) => U.box(v, f, { kind: 'kg', min: 0.001, max: OWN.kgMax, id: fid('gauges-' + i + '-2'), label: tr('cover.sp.col.kg') + ' ' + (i + 1), hint: tr('cover.sp.col.kg'), wrong })), ...(L.length > 1 ? [rowOff('gauges', L, i)] : []))),
        btn(tr('cover.sp.gauge.add'), () => { put('gauges', [...L, { ...GAUGE }]); S.focus = fid('gauges-' + L.length + '-0'); }, { off: L.length >= OWN.gauges, data: { spRowAdd: 'gauges' } }), el('p', { className: 'dc-note' }, tr('cover.sp.gauges')))));
      out.push(field(tr('cover.f.source'), text('source', d.source, (v) => put('source', v || ''), OWN.source), tr('cover.sp.source'))); return out;
    }
    /** For a number that is not whole: the whole ones next to it. With the cover as it is, or, of one that was kept with its spacing, with that. */
    function nearest() {
      const d = S.d, L = wholesOf(d), kept = !isEmpty(d.pitch), per = waves(d.form); if (!L.length) return [];
      const put2 = (keep, label, text2) => [el('p', { className: 'dc-note' }, label), acts(...L.map((q) => btn(text2(q), () => set(mended(d, q.n, keep)), { data: { spMend: keep + '-' + q.n } })))];
      return [el('div', { className: 'dc-sp-near', dataset: { spNear: '' } }, ...put2('cover', tr('cover.sp.near.cover', { v: long(d.cover) }), (q) => tr('cover.sp.near.' + per + '.pitch', { n: q.n, v: long(q.pitch) })), ...(kept ? put2('pitch', tr('cover.sp.near.pitch', { v: long(d.pitch) }), (q) => tr('cover.sp.near.' + per + '.cover', { n: q.n, v: long(q.cover) })) : []))];
    }

    // ---- the folds: what is in each, in one line, and its boxes ----
    const none = (k) => tr('cover.sp.fold.' + k + '.none'), lines = (k, list) => list.filter(Boolean).join(' · ') || none(k), at = (k, v) => (isEmpty(v) ? '' : tr('cover.sp.in.' + k, { v: typeof v === 'number' && !['ends', 'field', 'slope'].includes(k) ? long(v) : v }));
    const name = { start: () => 'start', sizes: () => 'sizes.' + (S.d.form === 'deck' ? 'rib' : S.d.form), laps: () => (S.d.form === 'seam' ? 'slope' : 'laps'), fix: () => (S.d.form === 'seam' ? 'clips' : 'fix'), limits: () => 'limits', keep: () => 'keep' };
    const inOne = {
      start: () => S.fromName || tr(was ? 'cover.sp.from.keep' : 'cover.sp.from.none'),
      sizes: () => { const d = S.d, ribs = ['rib', 'deck'].includes(d.form); return [ribs || d.form === 'wave' ? at(gapOf(d)?.by === 'pitch' ? 'ruled' : 'said', d.pitchSaid) : '', d.form === 'free' && d.legs?.length ? tr('cover.legs.n', { n: d.legs.length }) : '', ribs ? at('top', d.top) : '', ribs ? at('base', d.base) : '', at('coil', d.coil)].filter(Boolean).join(' · ') || none(name.sizes()); },
      laps: () => { const d = S.d, L = (d.laps || []).filter((q) => !isEmpty(q.lap)), alone = d.form === 'seam' ? '.alone' : '', slope = isEmpty(d.minSlope) ? tr('cover.sp.in.slope.none' + alone) : tr('cover.sp.in.slope' + alone, { v: asks.nf(d.minSlope, 2) }); return [d.form === 'seam' ? '' : !L.length ? tr('cover.sp.in.lap.none') : L.length === 1 && !L[0].from ? long(L[0].lap) : L.map((q) => tr('cover.lap.row', { p: isEmpty(q.from) ? '?' : asks.nf(q.from, 2), d: long(q.lap) })).join(', '), slope].filter(Boolean).join(' · '); },
      fix: () => { const { fix: F = {}, clips: C, form } = S.d; return form === 'seam' && S.d.noClips ? tr('cover.sp.in.theirs') : form === 'seam' ? lines('clips', [C && !isEmpty(C.n) ? tr('cover.sp.in.clips', { n: C.n, kind: tr('cover.v.clips.kind.' + C.kind) }) : '', C && !isEmpty(C.n) && !isEmpty(C.screws) ? tr('cover.sp.in.clipscrews', { n: C.screws }) : '', F.screw]) : [isEmpty(F.ends) && isEmpty(F.field) ? none('fix') : '', at('ends', F.ends), at('field', F.field), at('stitch', F.stitch), F.screw].filter(Boolean).join(' · '); },
      limits: () => lines('limits', [at('span', S.d.maxSpan), gauges().some(([g]) => !isEmpty(g.span)) ? tr('cover.sp.in.spans') : '', at('long', S.d.maxLen)]),
      keep: () => [(S.d.use || []).filter((u) => u !== 'deck' || S.d.form !== 'seam').map((u) => tr('cover.v.kind.' + u)).join(', '), S.project ? tr('cover.sp.keep.project') : '', S.mine ? tr('cover.sp.keep.mine') : ''].filter(Boolean).join(' · '),
    };
    function fold(k, inside) {
      const d = el('details', { className: 'dc-sp-fold' + (S.trouble?.has(k) ? ' is-bad' : ''), open: S.open.has(k), dataset: { spFold: k } }, el('summary', { id: fid('fold-' + k) }, el('strong', {}, tr('cover.sp.fold.' + name[k]())), ' ', el('span', { dataset: { spLine: k } }, inOne[k]())), el('div', { className: 'dc-sp-in' }, ...inside));
      d.addEventListener('toggle', () => { if (!d.isConnected || d.open === S.open.has(k)) return; if (d.open) { S.open.add(k); S.at = k; } else S.open.delete(k); picture(); }); return d;
    }
    function startIn() {
      const M = readMine(ctx.storage()).list, mineOf = (l, p) => l.map((q, i) => [p + ':' + i, q.name]), groups = [['', tr(was ? 'cover.sp.from.keep' : 'cover.sp.from.none')], { group: tr('cover.sp.from.program'), items: Object.values(SHAPES).map((q) => ['p:' + q.key, q.name]) }, ...(own().some((q) => q.id !== id) ? [{ group: tr('own.list.project'), items: own().filter((q) => q.id !== id).map((q) => ['p:' + q.id, q.name]) }] : []), ...(M.length ? [{ group: tr('own.list.computer'), items: mineOf(M, 'm') }] : []), ...(S.file ? [{ group: tr('cover.sp.from.file'), items: mineOf(S.file.list, 'f') }] : [])];
      return [field(tr('cover.sp.from'), choose('from', groups, S.from, (v) => { if (!v && was) { S.from = ''; S.fromName = ''; begin(first, ''); return; } startFrom(v); })), acts(act('cover.sp.file.open', 'spFile', () => void openShapes()))];
    }
    /** The pitch that is printed. When so many of it are not the cover, both widths are shown and the person says which one governs. */
    function printedIn() {
      const d = S.d, G = gapOf(d), v = (x) => ({ v: long(x) }), label = tr('cover.sp.rules'); return [size('pitchSaid', d.pitchSaid, (x) => set(withPrinted(d, x)), { label: tr('cover.f.said.pitch'), min: 10, max: OWN.coverMax, note: tr('cover.sp.said') }),
        ...(G && (G.differs || G.by === 'pitch') ? [el('div', { className: 'dc-sp-near', dataset: { spGap: '' } }, note('cover.sp.gap', { n: G.n, p: long(G.pitch), m: long(G.made), c: long(G.cover), d: long(Math.abs(G.off)) }), row(label, choice('rules', label, [['cover', tr('cover.sp.rules.cover', v(G.cover))], ['pitch', tr('cover.sp.rules.pitch', v(G.made))]], G.by, (by) => set(withRule(d, by)))))] : [])];
    }
    function sizesIn() {
      const d = S.d, isFree = d.form === 'free', ribs = d.form === 'rib' || d.form === 'deck', m = made().length ? null : measuresOf(drawable(d).shape), P = d.printed || {}, out = [];
      if (isFree) out.push(legsTable({ legs: d.legs || [], U, id: 'dc-sp-leg', picked: S.mark, many: true, wrong, set: (l) => { const more = l.length > (d.legs || []).length; set({ ...d, legs: l }); if (more) { const at2 = l.findIndex((q) => q[0] === null); if (at2 >= 0) S.focus = 'dc-sp-leg-l' + (at2 + 1); } }, pick: (n) => { if (S.mark === n) return; S.mark = n; picture(); for (const r of body.querySelectorAll('tr[data-leg]')) r.classList.toggle('is-on', r.dataset.leg === String(n)); } }));
      if (ribs || d.form === 'wave') out.push(...printedIn());
      if (ribs) out.push(one('top', { min: 0.1, max: OWN.coverMax }), one('base', { min: 0.1, max: OWN.coverMax }), note('cover.sp.ribs'));
      out.push(acts(...(isFree ? [] : [act('cover.sp.legs', 'spLegs', () => toForm('free'))]), act('cover.sp.dxf.open', 'spDxfOpen', () => void openDxf()))); if (S.dxf) out.push(dxfBlock());
      if (d.form !== 'seam') {   // to compare: what the boxes above say already is not asked for twice
        const L = [...(isFree || !isEmpty(P.cover) ? [size('printed.cover', P.cover, (v) => into('printed', 'cover', v), { label: tr('cover.f.printed.cover'), min: OWN.coverMin, max: OWN.coilMax })] : []), ...(isFree || ribs || !isEmpty(P.wide) ? [size('printed.wide', P.wide, (v) => into('printed', 'wide', v), { label: tr('cover.f.printed.wide'), min: OWN.coverMin, max: OWN.coilMax })] : [])]; if (L.length) out.push(...L, note('cover.sp.printed'));
      }
      out.push(sub('weight'), one('coil', { label: tr('cover.sp.coil'), min: OWN.coverMin, max: OWN.coilMax, hint: m && !m.rough ? U.len(m.coil) : undefined })); if (isEmpty(d.coil) && d.form !== 'seam') out.push(tick('drawn', tr('cover.sp.drawn'), !!d.drawn && !m?.rough, (on) => put('drawn', on || null), !!m?.rough));
      if (d.form !== 'seam') out.push(note('cover.sp.bends')); const G = gauges(), coil = !isEmpty(d.coil) ? d.coil : m && !m.rough ? m.coil : null, kilos = weightsOf(d, coil);
      if (G.length) out.push(el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-points', dataset: { spTable: 'weights' } }, el('thead', {}, el('tr', {}, ...[tr('cover.f.gauge'), U.label(tr('cover.sp.col.kg'), 'kg'), U.label(tr('cover.sp.col.calc'), 'kg')].map((t) => el('th', {}, t)))), el('tbody', {}, ...G.map(([g, i]) => el('tr', {}, el('th', { scope: 'row' }, gname(g, i)), el('td', {}, isEmpty(g.kg) ? tr('cover.none') : U.ft ? U.kg(g.kg) : asks.nf(g.kg, 3)), el('td', { className: 'dc-own-is', dataset: { spCalc: String(i + 1) } }, isEmpty(kilos[i]) ? (isEmpty(g.t) ? tr('cover.sp.no-t') : '') : U.ft ? U.kg(kilos[i]) : asks.nf(kilos[i], 2))))))), note('cover.sp.weights')); return out;
    }
    function lapsIn() {
      const d = S.d, L = d.laps || [], blank = { from: null, lap: null }, out = [];
      if (d.form !== 'seam') { if (L.length < 2 && !L[0]?.from) out.push(size('lap', L[0]?.lap, (v) => put('laps', v === null ? null : [{ from: 0, lap: v }]), { label: tr('cover.f.lap'), min: 0, max: OWN.lapMax }), acts(btn(tr('cover.sp.laps.more'), () => { put('laps', [...(L.length ? L : [{ from: 0, lap: null }]), { ...blank }]); S.focus = fid('laps-1-0'); }, { data: { spLapsMore: '' } })));
        else out.push(table('laps', blank, OWN.laps, [tr('cover.sp.col.from'), U.label(tr('cover.f.lap'))], (i) => [cell('laps', i, 'from', blank, (v, f) => U.box(v, f, { kind: 'num', min: 0, max: OWN.slopeMax, id: fid('laps-' + i + '-0'), label: tr('cover.sp.col.from') + ' ' + (i + 1), wrong })), cell('laps', i, 'lap', blank, (v, f) => U.box(v, f, { min: 0, max: OWN.lapMax, id: fid('laps-' + i + '-1'), label: tr('cover.f.lap') + ' ' + (i + 1), wrong }))]), note('cover.sp.ends')); }
      out.push(one('minSlope', { kind: 'num', min: 0, max: 100 }), note('cover.sp.slope')); return out;
    }
    function fixIn() {
      const d = S.d, F = d.fix || {}, C = d.clips || {}, words2 = (k) => field(tr('cover.f.' + k), text('fix-' + k, F[k], (v) => into('fix', k, v), OWN.screw)), how = (k, f) => size('fix.' + k, f[k], (v) => into('fix', k, v), { kind: 'num', min: 0, max: OWN.count });
      if (d.form !== 'seam') return [...WHOLE.map((k) => how(k, F)), size('stitch', F.stitch, (v) => into('fix', 'stitch', v), { min: OWN.stitchMin, max: OWN.stitchMax }), words2('screw'), words2('stitchScrew'), note('cover.sp.fix')];
      const held = tr('cover.sp.held'), how2 = row(held, choice('held', held, ['clips', 'none'].map((k) => [k, tr('cover.sp.held.' + k)]), d.noClips ? 'none' : 'clips', (k) => set(withHeld(d, k === 'clips')))); if (d.noClips) return [how2, note('cover.sp.theirs')];
      const off = isEmpty(C.n), kind = choose('clips-kind', CLIPS.map((k) => [k, tr('cover.v.clips.kind.' + k)]), C.kind || CLIPS[0], (v) => into('clips', 'kind', v)); kind.disabled = off; const screws = size('clips.screws', off ? null : C.screws, (v) => into('clips', 'screws', v), { kind: 'num', min: 1, max: OWN.clipScrews }); if (off) screws.querySelector('input').disabled = true;
      return [how2, size('clips.n', C.n, (v) => put('clips', v === null ? null : { kind: CLIPS[0], screws: 2, ...C, n: v }), { kind: 'num', min: 1, max: OWN.clips }), field(tr('cover.f.clips.kind'), kind), screws, words2('screw'), note('cover.sp.clips')];
    }
    function limitsIn() {
      const G = gauges(), span = { min: OWN.spanMin, max: OWN.spanMax }; return [one('maxSpan', span), ...(G.length > 1 || G.some(([g]) => !isEmpty(g.span)) ? [note('cover.sp.spans'), ...G.map(([g, i]) => cellBox('gauges', i, 'span', GAUGE, (v, f) => size('gauges-' + i + '-3', v, f, { ...span, label: tr('cover.sp.span.of', { label: gname(g, i) }) })))] : []), one('maxLen', { min: OWN.longMin, max: OWN.longMax }), note('cover.sp.limits')];
    }
    function keepIn() {
      const M = readMine(ctx.storage()), uses = (u) => tick('use-' + u, tr('cover.v.kind.' + u), !!S.d.use?.includes(u), (on) => put('use', ['roof', 'wall', 'deck'].filter((q) => (q === u ? on : S.d.use?.includes(q)))));
      return [sub('use'), uses('roof'), uses('wall'), ...(S.d.form === 'seam' ? [] : [uses('deck')]), ...(S.d.use?.includes('deck') && S.d.form !== 'seam' ? [note('cover.sp.deck')] : []), sub('keep'), tick('to-project', tr('cover.sp.keep.project'), S.project, (on) => { S.project = on; later(); }, !!was), tick('to-mine', tr('cover.sp.keep.mine'), S.mine, (on) => { S.mine = on; later(); }, M.locked), ...(M.locked ? [note('cover.sp.mine.locked')] : []),
        acts(act('cover.sp.file.save', 'spSaveFile', () => void saveFile()), act('cover.sp.list', 'spList', async () => { if (await leave()) list(); }))];
    }
    const page = () => [fold('start', startIn()), ...always(), el('h3', { className: 'dc-sub' }, tr('cover.sp.optional')), fold('sizes', sizesIn()), fold('laps', lapsIn()), fold('fix', fixIn()), fold('limits', limitsIn()), fold('keep', keepIn())];
    body.addEventListener('focusin', (e) => { const k = e.target.closest?.('[data-sp-fold]')?.dataset.spFold || null; if (k !== S.at) { S.at = k; picture(); } });

    // ---- the end ----
    /** The profile when it can be kept; else the box where something is wrong or missing, and why. */
    const BOX = { pitch: 'count', use: 'use-roof', half: 'count', ribs: 'count', rib: 'base', said: 'pitchSaid', sidelap: 'sideLap', gauge: 'gauges-0-0', 'gauge-twice': 'gauges-0-0', slope: 'minSlope', screws: 'fix-ends', maxlen: 'maxLen', span: 'maxSpan', clips: 'clips-n', lap: 'lap' }, goTo = (k, foldAt) => { if (foldAt && foldAt !== 'main') S.open.add(foldAt); S.focus = fid(k === 'lap' && (S.d.laps?.length > 1 || S.d.laps?.[0]?.from) ? 'laps-0-0' : BOX[k] || k); render(); };
    function whole() {
      if (S.bad.size) { const [k, [, text2, foldAt]] = [...S.bad][0]; if (foldAt) S.open.add(foldAt); S.focus = k; render(); say(text2, true); return null; } const L = lookAt(S.d); if (L.ready) return L.shape; const no = L.wrong || L.lacks[0]; goTo(L.wrong ? L.wrong.why : no.k, no.fold); say(L.wrong ? U.run(() => shapeWhy(L.wrong)) : says.querySelector('[data-sp-say="lacks"]')?.textContent || tr('cover.sp.guess.legs'), true); return null;
    }
    async function saveFile() { const s = whole(); if (!s) return; if (await ctx.download(fileNameOf(s.name) + '.json', toFile([s]), 'application/json')) say(tr('cover.sp.file.saved', { n: 1 })); }
    async function save() {
      if (S.saving) return; const s = whole(); if (!s) return; if (!S.project && !S.mine) { goTo('to-project', 'keep'); say(tr('cover.sp.keep.none'), true); return; } S.saving = true;
      try {
        let into2 = id, out = null; const store = ctx.storage(), M = readMine(store);
        if (S.project) {
          const clash = () => taken(into2).some((q) => q.name.toLowerCase() === s.name.toLowerCase()); if (clash()) { const name = free(s.name, into2); S.focus = fid('name'); set({ ...S.d, name }); say(tr('cover.sp.name-taken', { name: s.name, free: name }), true); return; }
          if (into2) {
            const now = own().find((q) => q.id === into2); if (ST.model !== model || !now) { into2 = null; } else {
              if (!sameShape(now, was)) { const a = await ctx.ask({ title: tr('cover.sp.title.change', { name: was.name }), text: tr('cover.sp.other-changed'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.sp.change.go'), 'btn-plot']] }); if (a !== 'go') return; }
              for (;;) { const v = ST.model.version, a = await asks.change(into2, s, now.name); if (a === 'cancel') return; if (a === 'new') { into2 = null; break; } if (ST.model !== model) return; if (a === 'same' || ST.model.version === v) break; }   // somebody else changed the project meanwhile: counted again
            }
          }
        }
        const kept = S.mine && wouldReplace(M.list, s); if (kept) { const a = await ctx.ask({ title: tr('cover.sp.keep.mine'), text: tr('cover.sp.mine.replace', { name: s.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.sp.mine.replace.go'), 'btn-plot']] }); if (a !== 'go') return; }
        if (S.project) {
          const name = into2 ? s.name : free(s.name), r = checkShape({ ...rawOf(S.d), name }); if (!r.ok) { say(shapeWhy(r), true); return; }
          if (into2 && sameShape(own().find((q) => q.id === into2), r.s)) out = into2; else { const e = ctx.edit(into2 ? tr('cover.sp.undo.change', { name }) : tr('cover.undo.shape'), (tx) => { if (into2) { tx.putCoverShape(into2, r.s); return into2; } return tx.addCoverShape(r.s); }); if (e === null) { say(tr('cover.sp.not-saved'), true); return; } out = into2 || e; } s.name = name;
        }
        let more = ''; if (S.mine) more = ' ' + tr(writeMine(store, withShape(M.list, s)) ? 'cover.sp.mine.kept' : 'cover.sp.mine.failed'); S.d = first; dlg.close(); print((out ? tr(into2 ? 'cover.sp.changed' : 'cover.shape.kept', { name: s.name }) : s.name + '.') + more); if (out) done?.(out);
      } finally { S.saving = false; }
    }

    dlg.addEventListener('cancel', (e) => { e.preventDefault(); void leave(); });
    dlg.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key) && !/^(text|)$/.test(e.target.type || '')) { e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) redoB.click(); else undoB.click(); } });
    dlg.addEventListener('close', () => { window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); dlg.remove(); ctx.restoreFocus(); });
    ST.lastFocus = document.activeElement; root.append(dlg); picture(); verdict(); render(); dlg.showModal(); [...body.querySelectorAll('input')].find((x) => x.id === fid('name'))?.focus(); return dlg;
  }
  const copy = (key, done) => { const s = shapeOf(key, own()); return s ? open({ from: s, done }) : null; }, { list } = mountShapeList({ ...ctx, asks, open, copy, free: (name, more) => free(name, null, more), pickFile, textOf, fileNameOf });
  return { open, copy, list, remove: asks.remove };
}
