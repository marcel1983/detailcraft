/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/shape-ui.js — the assistant "New sheet profile": four steps beside a drawing that is made again after each change, with the same scale across and up. What is typed is a draft (shape-form.js); nothing of the project
 * changes until Save, and that is one step of undo. The window has an undo of its own.
 *
 *   mountShapeUi(ctx) → { open({ id, from, mine, done }), list(), remove(id) → promise, copy(key) }
 *     id       a profile of the project that is changed        from   a shape to begin a new one from (shapes.js shapeOf)        done(id)   it is in the project now
 *   ctx: { ST, print, edit, ask, root, restoreFocus, storage() → localStorage or a stand-in, download(name, text, type) → promise, fileHost() → host.js, dims() → the dimension style in force }
 *
 * Steps: the shape · its sizes · its laps · gauges, screws and where the data comes from. It says at all times that no strength and no span is given.
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { SHAPES, OWN, shapeOf, checkShape, measuresOf, compareFigures, turnsOver } from './shapes.js';
import { STEPS, FORMS, newDraft, fromShape, rawOf, lookAt, drawable, withForm, withLap, lapsOf, lapNow, weightsOf, isEmpty } from './shape-form.js';
import { sectionScene, lapsScene, thumbScene } from './shape-draw.js';
import { legsTable } from './legs-ui.js';
import { linesIn, legsIn, DXF } from './from-dxf.js';
import { toFile, fromFile, readMine, writeMine, withShape, wouldReplace, sameShape, FILE_BYTES } from './shape-list.js';
import { shapeWhy, readWhy, figureWhy } from './cover-words.js';
import { mountShapeAsks, sceneOn, newSvg } from './shape-ask.js';
import { mountShapeList } from './shape-list-ui.js';
import { freeName } from '../own-carry.js';

const fieldName = (k) => tr({ name: 'app.f.name', use: 'cover.sp.h.use', cover: 'cover.f.wide' }[k] || 'cover.f.' + k);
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
    const U = asks.units(), first = was ? fromShape(shapeOf(id, own())) : from ? { ...fromShape(from), name: free(from.name) } : newDraft(), S = { d: first, step: 0, undo: [], redo: [], mark: null, down: false, wait: false, focus: null, dxf: null, file: null, project: !mine, mine, bad: new Map(), saving: false, from: '', named: !!was };
    if (was) first.name = was.name; const model = ST.model, start = json(first), look = () => (S.look ||= lookAt(S.d));

    // ---- the window: the same one as for the connections of one's own (own-edit-ui.js) ----
    const svg = newSvg('dc-sp-svg', tr('cover.sp.picture')), facts = el('dl', { className: 'dc-props dc-sp-facts', dataset: { spFacts: '' } }), says = el('ul', { className: 'dc-msgs dc-own-says', 'aria-live': 'polite', dataset: { spSays: '' } });
    const tabs = STEPS.map((s, i) => el('button', { type: 'button', role: 'tab', className: 'dc-own-tab', id: 'dc-sp-tab-' + s, 'aria-controls': 'dc-sp-body', dataset: { spStep: s }, onclick: () => go(i) }, el('span', { className: 'dc-own-tabn', 'aria-hidden': 'true' }, String(i + 1)), el('span', {}, tr('cover.sp.step.' + s))));
    const tablist = el('div', { className: 'dc-own-tabs', role: 'tablist', 'aria-label': tr('own.ed.steps'), onkeydown: (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); go((S.step + (e.key === 'ArrowRight' ? 1 : 3)) % 4); tabs[S.step].focus(); } }, ...tabs);
    const body = el('div', { className: 'dc-own-page', id: 'dc-sp-body', role: 'tabpanel', dataset: { spBody: '' } }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { spMsg: '' } }), h = el('h2', { className: 'dc-h', id: 'dc-sp-h' });
    const undoB = btn(tr('own.ed.undo'), () => step(S.undo, S.redo, 'own.ed.undone'), { data: { spUndo: '' } }), redoB = btn(tr('own.ed.redo'), () => step(S.redo, S.undo, 'own.ed.redone'), { data: { spRedo: '' } }), back = btn(tr('own.ed.back'), () => go(S.step - 1), { data: { spBack: '' } }), next = btn('', () => (S.step < 3 ? go(S.step + 1) : void save()), { cls: 'btn-plot', data: { spNext: '' } });
    const dlg = el('dialog', { className: 'dc-dialog dc-own dc-sp', 'aria-labelledby': 'dc-sp-h', dataset: { spEditor: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, h, el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('own.ed.close'), dataset: { spClose: '' }, onclick: () => void leave() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), tablist,
      el('div', { className: 'dc-own-cols dlg-body-cc' }, el('div', { className: 'dc-own-left' }, svg, el('p', { className: 'dc-note', dataset: { spNoStrength: '' } }, tr('cover.sp.no-strength')), facts, says), body), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, undoB, redoB, el('span', { className: 'dc-own-gap' }), back, next)));

    // ---- what happens ----
    const say = (text, bad = false) => { msg.textContent = text || ''; msg.classList.toggle('is-bad', !!bad); }, wrong = (text, i) => { if (i?.id) S.bad.set(i.id, [i.value, text]); say(text, true); };
    function set(to) { S.bad.clear(); if (json(to) === json(S.d)) { say(''); later(); return; } S.undo.push(S.d); if (S.undo.length > 200) S.undo.shift(); S.redo = []; S.d = to; say(''); again(); }
    const put = (k, v) => { const { [k]: _, ...d } = S.d; set(v === null || v === undefined ? d : { ...d, [k]: v }); }, into = (k, q, v) => put(k, { ...(S.d[k] || {}), [q]: v });
    function step(a, b, key) { if (!a.length) return; b.push(S.d); S.d = a.pop(); S.bad.clear(); S.mark = null; again(); say(tr(key)); }
    function again() { S.look = null; if (S.mark && !(S.d.legs?.length >= S.mark)) S.mark = null; picture(); verdict(); later(); }
    const words = (k, v) => tr('cover.sp.d.' + k, v);
    function picture() {
      const { shape, guessed } = drawable(S.d), o = { len: U.len, say: words, guessed, mark: S.d.form === 'free' && !guessed.includes('legs') ? S.mark : null, laps: S.d.laps || [] }; let scene = null;
      try { scene = (S.step === 2 ? lapsScene : sectionScene)(shape, o); } catch (e) { console.warn('DetailCraft: no drawing of the profile', e); } svg.classList.toggle('is-guess', guessed.length > 0 && !(guessed.length === 1 && guessed[0] === 'sideLap')); if (scene) sceneOn(svg, scene); S.guessed = guessed;
    }
    function verdict() {
      const L = look(), { shape } = drawable(S.d), only = S.guessed.filter((k) => k !== 'sideLap'), m = only.length ? null : measuresOf(shape), row = (k, v) => [el('dt', { className: 'k' }, tr('cover.sp.k.' + k)), el('dd', { className: 'v', dataset: { spFact: k } }, v)], none = tr('cover.sp.later'), long = (v) => (v === null || v === undefined ? none : U.ft ? U.len(v) : tr('cover.mm', { v: asks.nf(v, 1) }));
      const lap = m && !S.guessed.includes('sideLap'); facts.replaceChildren(...row('wide', m ? (m.rough ? tr('cover.sp.about', { v: long(m.wide) }) : long(m.wide)) : none), ...row('lap', lap ? (m.rough ? tr('cover.sp.about', { v: long(m.lap) }) : long(m.lap)) : none), ...row('cover', lap ? long(m.cover) : none), ...row('coil', m && !m.rough ? long(m.coil) : none), ...row('ribs', m ? asks.nf(m.ribs, 1) : none));
      const out = [], add = (t, c, k) => out.push(el('li', { className: c, dataset: { spSay: k } }, t)); if (only.length) add(tr(S.d.form === 'free' ? 'cover.sp.guess.legs' : 'cover.sp.guess', { list: only.map(fieldName).join(', ') }), '', 'guess');
      if (L.wrong) add(U.run(() => shapeWhy(L.wrong)), 'is-hard', 'wrong'); if (L.shape && !only.length) for (const f of compareFigures(L.shape)) add(U.run(() => figureWhy(f)), 'is-hard', 'figure-' + f.k); if (m?.rough) add(tr('cover.sp.rough'), '', 'rough');
      const lacks = L.lacks.filter((q) => q.k !== 'legs' || !only.includes('legs')); if (lacks.length) add(tr('cover.sp.lacks', { list: lacks.map((q) => fieldName(q.k)).join(', ') }), '', 'lacks'); if (L.ready && !out.some((n) => n.className === 'is-hard')) add(tr('cover.sp.ready'), 'is-ok', 'ready'); says.replaceChildren(...out);
    }
    /** The page is drawn again when the pointer is up, so that a press on a button is not lost under it. */
    function later() { if (S.down) S.wait = true; else setTimeout(render, 0); }
    const up = () => { S.down = false; if (S.wait) { S.wait = false; setTimeout(render, 0); } }; dlg.addEventListener('pointerdown', () => { S.down = true; }, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    function render() {
      if (!dlg.isConnected) return; const a = document.activeElement, had = a && body.contains(a) ? { id: a.id, data: { ...a.dataset } } : null, top = body.scrollTop, L = look();
      body.replaceChildren(...pages[STEPS[S.step]]()); body.scrollTop = top; body.setAttribute('aria-labelledby', 'dc-sp-tab-' + STEPS[S.step]); for (const [k, [text]] of S.bad) { const i = [...body.querySelectorAll('input')].find((x) => x.id === k); if (i) { i.value = text; i.setAttribute('aria-invalid', 'true'); } }
      tabs.forEach((b, i) => { b.setAttribute('aria-selected', String(i === S.step)); b.tabIndex = i === S.step ? 0 : -1; b.classList.toggle('is-bad', L.wrong?.step === i); });
      h.textContent = was ? tr('cover.sp.title.change', { name: was.name }) : tr('cover.sp.title'); undoB.disabled = !S.undo.length; redoB.disabled = !S.redo.length; back.disabled = !S.step; next.textContent = S.step < 3 ? tr('own.ed.next', { step: tr('cover.sp.step.' + STEPS[S.step + 1]) }) : tr('cover.sp.save');
      const want = S.focus || had?.id; S.focus = null; const f = want ? [...body.querySelectorAll('input,select,button')].find((x) => x.id === want) : had && Object.keys(had.data).length ? [...body.querySelectorAll('button')].find((b) => Object.entries(had.data).every(([k, v]) => b.dataset[k] === v)) : null; f?.focus({ preventScroll: true });
    }
    function go(i) { S.step = Math.max(0, Math.min(3, i)); picture(); render(); body.scrollTop = 0; tabs[S.step].scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
    async function leave() { if (json(S.d) !== start) { const a = await ctx.ask({ title: tr('own.ed.leave'), text: tr('cover.sp.leave'), buttons: [['cancel', tr('own.ed.leave.no'), 'btn-plot'], ['yes', tr('own.ed.leave.yes'), 'btn-line']] }); if (a !== 'yes') return false; } dlg.close(); return true; }

    // ---- the boxes ----
    const fid = (k) => 'dc-sp-' + k.replace(/\./g, '-'), field = (label, input, hint) => el('div', { className: 'dc-own-row' }, el('label', { for: input.id }, label), el('div', { className: 'dc-own-in' }, input, ...(hint ? [el('p', { className: 'dc-note' }, hint)] : []))), sub = (k) => el('h3', { className: 'dc-sub' }, tr('cover.sp.h.' + k)), note = (k, v) => el('p', { className: 'dc-note' }, tr(k, v));
    const text = (k, value, onSet, max, label) => { const i = el('input', { type: 'text', className: 'dc-input', id: fid(k), value: value ?? '', maxLength: max, autocomplete: 'off', 'aria-label': label }); i.addEventListener('change', () => onSet(i.value.trim() || null)); return i; };
    const choose = (k, options, value, onSet) => { const s = el('select', { className: 'dc-select', id: fid(k) }, ...options.map((o) => (o.group ? el('optgroup', { label: o.group }, ...o.items.map(([v, l]) => el('option', { value: v }, l))) : el('option', { value: o[0] }, o[1])))); s.value = String(value); s.addEventListener('change', () => onSet(s.value)); return s; };
    const size = (k, value, onSet, o = {}) => { const label = o.label || tr('cover.f.' + k); return field(U.label(label, o.kind || 'len'), U.box(value, onSet, { ...o, id: fid(k), label, wrong }), o.note); }, one = (k, o) => size(k, S.d[k], (v) => put(k, v), o);
    const tick = (k, label, on, onSet, off = false) => { const i = el('input', { type: 'checkbox', id: fid(k), checked: on, disabled: off }); i.addEventListener('change', () => onSet(i.checked)); return el('label', { className: 'dc-own-tick', for: fid(k) }, i, ' ', label); };

    // ---- 1: the shape ----
    const begin = (d, text2) => { S.dxf = null; S.file = null; S.mark = null; set(d); say(text2); };
    function startFrom(v) {
      S.from = v; if (!v) { begin({ ...newDraft(), name: S.d.name }, ''); return; } const [kind, k] = [v.slice(0, 1), v.slice(2)], s = kind === 'm' ? readMine(ctx.storage()).list[Number(k)] : kind === 'f' ? S.file?.list[Number(k)] : shapeOf(k, own()); if (!s) return; const file = S.file;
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
    function shapePage() {
      const M = readMine(ctx.storage()).list, mineOf = (l, p) => l.map((q, i) => [p + ':' + i, q.name]), groups = [['', tr(was ? 'cover.sp.from.keep' : 'cover.sp.from.none')], { group: tr('cover.sp.from.program'), items: Object.values(SHAPES).map((q) => ['p:' + q.key, q.name]) }, ...(own().some((q) => q.id !== id) ? [{ group: tr('own.list.project'), items: own().filter((q) => q.id !== id).map((q) => ['p:' + q.id, q.name]) }] : []), ...(M.length ? [{ group: tr('own.list.computer'), items: mineOf(M, 'm') }] : []), ...(S.file ? [{ group: tr('cover.sp.from.file'), items: mineOf(S.file.list, 'f') }] : [])];
      const uses = (u) => tick('use-' + u, tr('cover.v.kind.' + u), !!S.d.use?.includes(u), (on) => put('use', ['roof', 'wall', 'deck'].filter((q) => (q === u ? on : S.d.use?.includes(q)))));
      return [field(tr('app.f.name'), text('name', S.d.name, (v) => { S.named = !!v; put('name', v || ''); }, OWN.name)), field(tr('cover.sp.from'), choose('from', groups, S.from, (v) => { if (!v && was) { S.from = ''; begin(first, ''); return; } startFrom(v); })), el('div', { className: 'dc-actions' }, btn(tr('cover.sp.file.open'), () => void openShapes(), { data: { spFile: '' } }), btn(tr('cover.sp.dxf.open'), () => void openDxf(), { data: { spDxfOpen: '' } })), ...(S.dxf ? [dxfBlock()] : []),
        sub('form'), el('div', { className: 'dc-sp-forms', role: 'group', 'aria-label': tr('cover.f.form') }, ...FORMS.map((f) => el('button', { type: 'button', className: 'dc-sp-form', 'aria-pressed': String(S.d.form === f), dataset: { spForm: f }, onclick: () => { S.mark = null; set(withForm(S.d, f)); } }, sceneOn(newSvg('dc-sp-thumb'), thumbScene(drawable({ form: f, ...(f === 'free' ? { legs: [[14, 90], [30, 0], [14, -90], [70, 0], [30, 45], [30, -45], [40, 0]], sideLap: 10 } : {}), ...(f === 'rib' || f === 'deck' ? { top: 40, base: 75 } : {}) }).shape)), el('strong', {}, tr('cover.v.form.' + f)), el('span', { className: 'dc-note' }, tr('cover.sp.form.' + f))))),
        sub('use'), uses('roof'), uses('wall'), uses('deck'), ...(S.d.use?.includes('deck') ? [note('cover.sp.deck')] : [])];
    }

    // ---- 2: its sizes ----
    function sizesPage() {
      const d = S.d, isFree = d.form === 'free', m = S.guessed?.some((k) => k !== 'sideLap') ? null : measuresOf(drawable(d).shape), P = d.printed || {}, out = [];
      if (isFree) out.push(sub('legs'), legsTable({ legs: d.legs || [], U, id: 'dc-sp-leg', picked: S.mark, many: true, wrong, set: (l) => { const more = l.length > (d.legs || []).length; set({ ...d, legs: l }); if (more) { const at = l.findIndex((q) => q[0] === null); if (at >= 0) S.focus = 'dc-sp-leg-l' + (at + 1); } }, pick: (n) => { if (S.mark === n) return; S.mark = n; picture(); for (const r of body.querySelectorAll('tr[data-leg]')) r.classList.toggle('is-on', r.dataset.leg === String(n)); } }));
      else out.push(sub('sizes'), one('cover', { label: tr('cover.f.wide'), min: OWN.coverMin, max: OWN.coverMax }), one('pitch', { min: 10, max: OWN.coverMax }), one('depth', { min: 1, max: OWN.depthMax }), ...(d.form === 'wave' ? [] : [one('top', { min: 0.1, max: OWN.coverMax }), one('base', { min: 0.1, max: OWN.coverMax }), note('cover.sp.ribs')]));
      out.push(sub('printed'), note('cover.sp.printed'), size('printed.wide', P.wide, (v) => into('printed', 'wide', v), { label: tr('cover.f.printed.wide'), min: OWN.coverMin, max: OWN.coilMax }), size('printed.cover', P.cover, (v) => into('printed', 'cover', v), { label: tr('cover.f.printed.cover'), min: OWN.coverMin, max: OWN.coilMax }), one('coil', { label: tr('cover.sp.coil'), min: OWN.coverMin, max: OWN.coilMax, hint: m && !m.rough ? U.len(m.coil) : undefined }));
      if (isEmpty(d.coil)) out.push(tick('drawn', tr('cover.sp.drawn'), !!d.drawn && !m?.rough, (on) => put('drawn', on || null), !!m?.rough)); out.push(note('cover.sp.bends')); return out;
    }

    // ---- 3: its laps ----
    const rowsOf = (k, blank) => (S.d[k]?.length ? S.d[k] : [blank]), cell = (k, i, q, blank, box) => el('td', {}, box(rowsOf(k, blank)[i][q], (v) => { const l = rowsOf(k, blank).map((r) => ({ ...r })); l[i][q] = v; put(k, l); }));
    const table = (k, blank, most, heads, cells, more = () => []) => { const L = rowsOf(k, blank); return el('div', {}, el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-points', dataset: { spTable: k } }, el('thead', {}, el('tr', {}, ...heads.map((t) => el('th', {}, t)), el('th', {}))), el('tbody', {}, ...L.map((_, i) => el('tr', { dataset: { spRow: String(i + 1) } }, ...cells(i), ...more(i), el('td', { className: 'dc-points-acts' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: L.length < 2 && !S.d[k]?.length, 'aria-label': tr('cover.sp.row.remove', { n: i + 1 }), title: tr('cover.sp.row.remove', { n: i + 1 }), dataset: { spRowOff: k + i }, onclick: () => { const l = L.filter((_q, j) => j !== i); put(k, l.length ? l : null); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })))))))),
      el('div', { className: 'dc-actions' }, btn(tr('cover.sp.row.add'), () => { put(k, [...L, { ...blank }]); S.focus = fid(k + '-' + L.length + '-0'); }, { off: L.length >= most, data: { spRowAdd: k } }))); };
    function lapsPage() {
      const d = S.d, isFree = d.form === 'free', byRib = !isEmpty(d.lapped) || !isFree, m = measuresOf(drawable(d).shape), known = !S.guessed.some((k) => k !== 'sideLap'), all = lapsOf(d), now = lapNow(d), out = [sub('side')];
      if (isFree) out.push(field(tr('cover.sp.lap.by'), choose('lap-by', [['ribs', tr('cover.sp.lap.ribs')], ['mm', tr('cover.sp.lap.mm')]], byRib ? 'ribs' : 'mm', (v) => { if (v === 'ribs') { set(withLap(d, 1)); return; } const { lapped: _l, ...q } = d; set({ ...q, sideLap: known && m.lap ? Math.round(m.lap * 10) / 10 : null }); }), tr('cover.sp.lap.by.note')));
      if (byRib) out.push(field(tr(d.form === 'wave' ? 'cover.sp.lap.waves' : 'cover.f.lapped'), choose('lapped', (all.includes(now) ? all : [now, ...all].sort((a, b) => a - b)).map((n) => [String(n), asks.nf(n, 1)]), now, (v) => set(withLap(d, Number(v)))))); else out.push(one('sideLap', { min: 0, max: OWN.coverMax }));
      if (known && m.cover && !S.guessed.includes('sideLap')) out.push(el('p', { className: 'dc-sp-sum', dataset: { spCover: '' } }, tr(m.rough ? 'cover.sp.lap.sum.about' : 'cover.sp.lap.sum', { wide: U.len(m.wide), lap: U.len(m.lap), cover: U.len(m.cover), unit: U.ft ? '' : 'mm' }).trim())); if (known && turnsOver(drawable(d).shape)) out.push(note('cdwg.s.turned'));
      out.push(sub('ends'), note('cover.sp.ends'), table('laps', { from: null, lap: null }, OWN.laps, [tr('cover.sp.col.from'), U.label(tr('cover.sp.col.lap'))], (i) => [cell('laps', i, 'from', { from: null, lap: null }, (v, f) => U.box(v, f, { kind: 'num', min: 0, max: OWN.slopeMax, id: fid('laps-' + i + '-0'), label: tr('cover.sp.col.from') + ' ' + (i + 1), wrong })), cell('laps', i, 'lap', { from: null, lap: null }, (v, f) => U.box(v, f, { min: 0, max: OWN.lapMax, id: fid('laps-' + i + '-1'), label: tr('cover.sp.col.lap') + ' ' + (i + 1), wrong }))]),
        sub('limits'), one('minSlope', { kind: 'num', min: 0, max: 100 }), one('maxLen', { min: OWN.longMin, max: OWN.longMax }), note('cover.sp.limits')); return out;
    }

    // ---- 4: gauges, screws, source, and where it is kept ----
    function gaugesPage() {
      const d = S.d, seen = drawable(d), m = S.guessed.some((k) => k !== 'sideLap') ? null : measuresOf(seen.shape), coil = !isEmpty(d.coil) ? d.coil : m && !m.rough ? m.coil : null, kilos = weightsOf({ gauges: rowsOf('gauges', { label: '', t: null, kg: null }) }, coil), blank = { label: '', t: null, kg: null }, F = d.fix || {}, M = readMine(ctx.storage());
      const thick = (v, f, i) => U.box(v, f, { min: OWN.tMin, max: OWN.tMax, id: fid('gauges-' + i + '-1'), label: tr('cover.f.t') + ' ' + (i + 1), wrong });
      return [sub('gauges'), note('cover.sp.gauges'), table('gauges', blank, OWN.gauges, [tr('cover.sp.col.gauge'), U.label(tr('cover.sp.col.t')), U.label(tr('cover.sp.col.kg'), 'kg'), U.label(tr('cover.sp.col.calc'), 'kg')], (i) => [cell('gauges', i, 'label', blank, (v, f) => text('gauges-' + i + '-0', v, (x) => f(x || ''), OWN.label, tr('cover.sp.col.gauge') + ' ' + (i + 1))), cell('gauges', i, 't', blank, (v, f) => thick(v, f, i)), cell('gauges', i, 'kg', blank, (v, f) => U.box(v, f, { kind: 'kg', min: 0.001, max: OWN.kgMax, id: fid('gauges-' + i + '-2'), label: tr('cover.sp.col.kg') + ' ' + (i + 1), wrong }))], (i) => [el('td', { className: 'dc-own-is', dataset: { spCalc: String(i + 1) } }, kilos[i] === null || kilos[i] === undefined ? '' : U.ft ? U.kg(kilos[i]) : asks.nf(kilos[i], 2))]),
        sub('fix'), note('cover.sp.fix'), ...WHOLE.map((k) => size('fix.' + k, F[k], (v) => into('fix', k, v), { kind: 'num', min: 0, max: OWN.count })), size('stitch', F.stitch, (v) => into('fix', 'stitch', v), { min: OWN.stitchMin, max: OWN.stitchMax }), ...['screw', 'stitchScrew'].map((k) => field(tr('cover.f.' + k), text('fix-' + k, F[k], (v) => into('fix', k, v), OWN.screw))),
        sub('source'), field(tr('cover.f.source'), text('source', d.source, (v) => put('source', v || ''), OWN.source), tr('cover.sp.source')), sub('keep'), tick('to-project', tr('cover.sp.keep.project'), S.project, (on) => { S.project = on; }, !!was), tick('to-mine', tr('cover.sp.keep.mine'), S.mine, (on) => { S.mine = on; }, M.locked), ...(M.locked ? [note('cover.sp.mine.locked')] : []), el('div', { className: 'dc-actions' }, btn(tr('cover.sp.file.save'), () => void saveFile(), { data: { spSaveFile: '' } }), btn(tr('cover.sp.list'), async () => { if (await leave()) list(); }, { data: { spList: '' } }))];
    }
    const pages = { shape: shapePage, sizes: sizesPage, laps: lapsPage, gauges: gaugesPage };

    // ---- the end ----
    /** The profile when it can be kept; else the step where something is wrong, and why. */
    function whole() {
      if (S.bad.size) { say([...S.bad.values()][0][1], true); return null; } const L = lookAt(S.d); if (L.ready) return L.shape; const at = L.wrong ? L.wrong.step : L.lacks[0].step; go(at); say(L.wrong ? U.run(() => shapeWhy(L.wrong)) : says.querySelector('[data-sp-say="lacks"]')?.textContent || tr('cover.sp.guess.legs'), true); return null;
    }
    async function saveFile() { const s = whole(); if (!s) return; if (await ctx.download(fileNameOf(s.name) + '.json', toFile([s]), 'application/json')) say(tr('cover.sp.file.saved', { n: 1 })); }
    async function save() {
      if (S.saving) return; const s = whole(); if (!s) return; if (!S.project && !S.mine) { say(tr('cover.sp.keep.none'), true); return; } S.saving = true;
      try {
        let into2 = id, out = null; const store = ctx.storage(), M = readMine(store);
        if (S.project) {
          const clash = () => taken(into2).some((q) => q.name.toLowerCase() === s.name.toLowerCase()); if (clash()) { const name = free(s.name, into2); go(0); set({ ...S.d, name }); say(tr('cover.sp.name-taken', { name: s.name, free: name }), true); return; }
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
