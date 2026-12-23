/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-ui.js — the Backgrounds tab: the drawings laid under the model, each with what can be done with it, and the tools that place them by points of the view.
 *
 *   mountRefUi(ctx) → { panel(), open(files), pick(), opened(), waiting() → text, toolStarted(tool), back() → bool, say(), count() }
 *     ctx: { ST, root, print, edit, ask, restoreFocus, bytesOf, fileHost(), setTool, setView, renderReport, setSelection, download, safeName, numIn, name(member id) }
 * One tool ('background') does every kind of click: what it is waiting for is `job`.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { RefLayer } from './ref-view.js';
import { createRefStore } from './ref-store.js';
import { loadDrawing, refWords } from './ref-load.js';
import { MAX_BYTES } from './ref-read.js';
import { openRefDialog, noteText, sizeText, placesOf } from './ref-open-ui.js';
import { mountRefMake } from './ref-make-ui.js';
import { mountRefDiff } from './ref-diff-ui.js';
import { addBackground, setBackground, removeBackground } from './ref-state.js';
import { place, lieOn, layerShown, movedBy, turnedAbout, scaledAbout, linedUp, planeOf3, refMark, packFile, planeOfLevel, MAX_KEPT, MAX_KEPT_ALL } from './ref-rec.js';
import { keptSize } from './ref-state.js';
import { readNum } from './numtext.js';

export const REF_TYPES = () => [{ description: tr('bg.types'), extensions: ['.dxf', '.dwg', '.pdf'] }];
export function mountRefUi(ctx) {
  const { ST, print } = ctx, store = createRefStore({ model: () => ST.model, changed: () => { layer?.sync(); if (ST.reportTab === 'backgrounds') ctx.renderReport(); } });
  let layer = null, job = null, openId = '', serial = 0, filter = '';
  if (ST.view) { layer = ST.view.refLayer = new RefLayer(ST.view, store); }
  const list = () => ST.model.state.backgrounds || [], rec = (id) => list().find((r) => r.id === id) || null, name = (r) => r.name || tr('bg.unnamed');
  const btn = (label, onclick, o = {}) => el('button', { type: 'button', className: (o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc') + (o.danger ? ' btn-danger' : ''), disabled: !!o.off, title: o.title, 'aria-pressed': o.on === undefined ? undefined : String(!!o.on), dataset: o.data || {}, onclick }, label);
  const change = (label, r, patch) => ctx.edit(tr(label, { name: name(r) }), (tx) => { setBackground(tx, r.id, patch); return true; });
  const again = () => { if (ST.reportTab === 'backgrounds') ctx.renderReport(); };
  const show = (id) => { openId = id; ST.reportTab = 'backgrounds'; ctx.renderReport(); };
  const make = mountRefMake({ ...ctx, store, layer: () => layer, rec, btn, again, setJob: (j) => begin(j), jobOf: () => job, see }), diff = mountRefDiff({ ...ctx, member: ctx.name, see, store, layer: () => layer, btn, again, change, name });

  // ---- opening ----
  async function choose() { let files; try { files = await ctx.fileHost().openFile({ types: REF_TYPES(), multiple: true }); } catch (e) { print(tr('file.open.failed', { error: e.message || String(e) })); return null; } return files?.length ? [...files] : null; }
  async function bytesOf(f) { if (f.size > MAX_BYTES) { print(tr('bg.err.big', { max: MAX_BYTES / 1e6 })); return null; } try { const b = await ctx.bytesOf(f); return b instanceof Uint8Array ? b : new Uint8Array(b); } catch (e) { print(tr('app.file.open.error', { file: f.name, error: e.message })); return null; } }
  const D = () => ({ ST, root: ctx.root, restoreFocus: ctx.restoreFocus, load: loadDrawing, words: refWords });
  /** Several files, one window after the other. A file a linked background waits for is given to it without asking. */
  async function open(files) {
    for (const f of files) {
      const b = await bytesOf(f); if (!b) continue;
      const mark = refMark(b), waits = list().filter((r) => (r.mark === mark || r.was?.mark === mark) && !store.bytes(r.mark === mark ? r : r.was) && store.look(r.mark === mark ? r : r.was).state === 'none');
      if (waits.length) { store.give(b); layer?.sync(); show(waits[0].id); print(tr('bg.given', { name: f.name, n: waits.length })); continue; }
      const got = await openRefDialog(D(), b, f.name); if (!got) continue; store.give(b, got.flat, got.rec);
      const id = ctx.edit(tr('bg.undo.add', { name: f.name }), (tx) => addBackground(tx, got.rec)); if (!id) continue;
      show(id); const r = rec(id); see(r); if (layer && !got.after) { layer.sync(); const e = store.look(r); if (e.flat?.main) layer.focus(r, e.flat.main); }
      print(tr('bg.added', { name: f.name })); if (got.after) { begin({ kind: got.after, id, later: got.later }); if (files.length > 1) { print(tr('bg.one-by-one')); return; } }
    }
  }
  const pick = async () => { const f = await choose(); if (f) await open(f); };
  async function giveFile(r) {
    const f = await choose(); if (!f) return; const b = await bytesOf(f[0]); if (!b) return;
    if (refMark(b) === r.mark) { store.give(b); layer?.sync(); again(); print(tr('bg.given', { name: f[0].name, n: 1 })); return; }
    const a = await ctx.ask({ title: tr('bg.other.title'), text: tr('bg.other.text', { file: f[0].name, name: name(r) }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('bg.replace'), 'btn-plot']] }); if (a === 'yes') await replace(r, b, f[0].name);
  }
  async function replace(r0, bytes = null, file = '') {
    if (r0.locked) { print(tr('bg.err.locked', { name: name(r0) })); return; }
    if (!bytes) { const f = await choose(); if (!f) return; bytes = await bytesOf(f[0]); file = f[0].name; if (!bytes) return; }
    if (refMark(bytes) === r0.mark && !(store.look(r0).flat?.pages > 1)) { store.give(bytes); print(tr('bg.same-file', { name: name(r0) })); return; }
    const got = await openRefDialog(D(), bytes, file, { was: { ...r0, _unitMm: store.look(r0).flat?.unitMm || null } }); if (!got) return; store.give(bytes, got.flat, got.rec);
    const r = rec(r0.id); if (!r || !change('bg.undo.replace', r, got.rec)) return; if (layer) { layer.compare = r.id; layer.sync(); } show(r.id); print(tr('bg.replaced', { name: file }));
  }
  /** Shows the view a background is seen in, when it is not in this one. */
  function see(r) {
    const v = ST.view; if (!v || !r) return; if (r.hidden) change('bg.undo.show', r, { hidden: undefined }); const L = lieOn(r), s = ST.model.state;
    if (layer.seen({ ...r, hidden: false }) && v.mode !== '3d') return; const lv = L.kind === 'level' && s.levels.find((l) => Math.abs(l.z - L.z) < 0.5), g = L.kind === 'grid' && L.axis === 'y' && s.grids.y.find((q) => Math.abs(q.at - L.at) < 0.5);
    if (lv) { ctx.selects.level.value = lv.name; ctx.setView('plan'); } else if (g) { ctx.selects.grid.value = g.label; ctx.setView('elevation'); } else if (v.mode !== '3d') ctx.setView('3d');
  }

  // ---- the tool ----
  const STEPS = { move: ['own', 'any'], line: ['own', 'any', 'own', 'any'], scale: ['own', 'own'], plane: ['any', 'any', 'any'], lines: ['line'], box: ['plane', 'plane'] };
  function begin(j) { const r = rec(j.id); if (!r || !ST.view) return; if (r.locked && !['lines', 'box'].includes(j.kind)) { print(tr('bg.err.locked', { name: name(r) })); return; } if (j.kind === 'plane') { if (ST.view.mode !== '3d') ctx.setView('3d'); } else see(r); if (j.kind === 'scale' && j.later) { layer.sync(); const f = store.look(rec(j.id)).flat; if (f?.main) layer.focus(rec(j.id), f.main); } ctx.setTool('background'); job = { ...j, pts: [] }; ctx.renderProps(); print(say()); again(); }
  function toolStarted(t) { job = null; layer?.cursor(); if (ST.view && t === 'background') ST.view.partPick = { click, move }; else if (ST.view?.partPick?.click === click) ST.view.partPick = null; if (t !== 'background') again(); }
  const say = () => (job ? tr('bg.say.' + job.kind + '.' + (job.pts.length + 1), { name: name(rec(job.id) || {}) }) : '');
  function back() { if (!job) return false; if (job.pts.length) { job.pts.pop(); layer.cursor(job.pts, job.pts.length > 1); ctx.renderProps(); print(say()); return true; } const was = job; ctx.setTool('select'); print(tr(was.kind === 'lines' || was.kind === 'box' ? 'bg.say.stop' : 'bg.say.cancel')); return true; }
  /** The point meant: on the drawing itself, or anywhere there is something to snap to (a grid crossing, the end of a member, another background). */
  function pointAt(l, how) {
    const r = rec(job.id), v = ST.view; if (!r) return null;
    if (how === 'own') { const s = layer.snap(l.x, l.y, 16, r.id); return s ? s.p : layer.onPlane(r, l); }
    if (how === 'plane') return layer.onPlane(r, l);
    let best = v.nearestNode(l.x, l.y), d = best ? Math.hypot(v.toScreen(best.p).x - l.x, v.toScreen(best.p).y - l.y) : 18; if (best?.ref === r.id) { best = null; d = 18; }
    const S = v.screenFn(); for (const m of ST.model.state.members) for (const p of [m.start, m.end]) { const q = S(p), e = q.behind ? 99 : Math.hypot(q.x - l.x, q.y - l.y); if (e < d - 1) { d = e; best = { p }; } }
    return best ? best.p : job.kind === 'plane' ? null : layer.onPlane(r, l);
  }
  function move(l) {
    if (!job || !layer) return; const how = STEPS[job.kind][job.pts.length]; if (!l) { layer.cursor(job.pts, job.pts.length > 1); return; }
    if (how === 'line') { const h = layer.lineAt(l, job.id, make.which), f = h && store.look(h.r).flat; layer.cursor(h ? [0, 2].map((q) => place(h.r).at([f.xy[4 * h.i + q], f.xy[4 * h.i + q + 1]])) : [], !!h); return; }
    const p = pointAt(l, how); if (!p) { layer.cursor(job.pts, false); return; }
    if (job.kind === 'box' && job.pts.length) { const r = rec(job.id), P = place(r), a = P.back(job.pts[0]), b = P.back(p); layer.cursor([a, [b[0], a[1]], b, [a[0], b[1]]].map(P.at), 'box'); return; }
    layer.cursor([...job.pts, p], job.pts.length % 2 === 1 || job.kind === 'plane');
  }
  function click(hit, l) {
    if (!job) return; const r = rec(job.id); if (!r) { ctx.setTool('select'); return; } const how = STEPS[job.kind][job.pts.length];
    if (how === 'line') { const h = layer.lineAt(l, r.id, make.which); if (!h) { print(tr('bg.say.miss')); return; } make.toggle(h.i); return; }
    const p = pointAt(l, how); if (!p) { print(tr('bg.say.miss')); return; }
    if (job.pts.length && Math.hypot(...p.map((v, i) => v - job.pts.at(-1)[i])) < 1e-6 && how !== 'any') { print(tr('app.place.same')); return; }
    job.pts.push(p); if (job.pts.length < STEPS[job.kind].length) { ctx.renderProps(); print(say()); return; } void finish(r, job);
  }
  async function finish(r, j) {
    const P = place(r), q = j.pts.map((p) => P.flat(p));
    if (j.kind === 'box') { const a = P.back(j.pts[0]), b = P.back(j.pts[1]); make.box([...a, ...b]); return; }
    ctx.setTool('select');
    if (j.kind === 'move') { if (change('bg.undo.move', r, movedBy(r, [q[1][0] - q[0][0], q[1][1] - q[0][1]]))) print(tr('bg.done.move', { d: String(Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]))) })); }
    else if (j.kind === 'line') { const n = linedUp(r, q[0], q[1], q[2], q[3]); if (!n) { print(tr('bg.err.two-points')); return; } const a = Math.hypot(q[2][0] - q[0][0], q[2][1] - q[0][1]), b = Math.hypot(q[3][0] - q[1][0], q[3][1] - q[1][1]); if (change('bg.undo.line', r, n)) print(tr('bg.done.line') + (Math.abs(a - b) > 1 ? ' ' + tr('bg.done.line.off', { d: Math.abs(b - a).toFixed(1) }) : '')); }
    else if (j.kind === 'plane') { const n = planeOf3(...j.pts); if (!n) { print(tr('bg.err.three-points')); return; } const f = store.look(r).flat, B = f?.main || f?.box || [r.bx, r.by, r.bx, r.by]; if (change('bg.undo.plane', r, { plane: n, bx: B[0], by: B[1], x: 0, y: 0, rot: 0 })) { print(tr('bg.done.plane')); if (j.later) begin({ kind: 'scale', id: r.id }); } }
    else if (j.kind === 'scale') {
      const d = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (d < 1e-6) { print(tr('bg.err.two-points')); return; }
      const real = await askLength(d); if (!real) { print(tr('bg.say.cancel')); return; } const s = scaledAbout(r, q[0], real / d); if (change('bg.undo.scale', r, s)) { print(tr('bg.done.scale', { f: (real / d).toFixed(5), k: kText(rec(r.id)) })); const e = store.look(r).flat; if (e?.main) layer.focus(rec(r.id), e.main); }
    }
  }
  function askLength(now) {
    return new Promise((done) => {
      let v = 0; const i = el('input', { type: 'text', className: 'dc-input', id: 'dc-bg-len', autocomplete: 'off', dataset: { bgLength: '' } }), no = el('p', { className: 'dc-own-msg is-bad', role: 'status' }), dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-bg-len-h' }, el('form', { method: 'dialog' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-bg-len-h' }, tr('bg.scale.title'))), el('div', { className: 'dc-ask-text dlg-body-cc' }, el('p', {}, tr('bg.scale.now', { d: now.toFixed(1) })), el('label', { for: 'dc-bg-len' }, tr('bg.scale.real')), i, no),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, btn(tr('app.ask.cancel'), () => dlg.close()), el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { bgLengthOk: '' } }, tr('bg.scale.ok')))));
      dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const r = readNum(i.value); if (!r.ok || !(r.value > 0) || r.value > 1e7) { no.textContent = tr('app.num.bad'); i.focus(); return; } v = r.value; dlg.close(); });
      dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); done(v); }); ST.lastFocus = document.activeElement; ctx.root.append(dlg); dlg.showModal(); i.focus();
    });
  }

  // ---- the tab ----
  const kText = (r) => (r.kind === 'pdf' ? '1 : ' + +r.k.toPrecision(7) : tr('bg.k', { k: +r.k.toPrecision(7) }));
  function whereText(r) { const L = lieOn(r), s = ST.model.state; if (L.kind === 'level') { const l = s.levels.find((q) => Math.abs(q.z - L.z) < 0.5); return l ? tr('bg.on.level', { name: l.name, z: String(Math.round(l.z)) }) : tr('bg.on.nolevel', { z: String(Math.round(L.z)) }); } if (L.kind === 'grid') { const g = s.grids[L.axis].find((q) => Math.abs(q.at - L.at) < 0.5); return g ? tr('bg.on.' + L.axis + L.side, { label: g.label }) : tr('bg.on.nogrid', { at: String(Math.round(L.at)) }); } return tr('bg.on.plane'); }
  const row = (label, ...n) => { if (!n[0].id) n[0].id = 'dc-bgp-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n[0].id }, label), el('div', {}, ...n)); };
  const check = (label, on, f, data) => { const i = el('input', { type: 'checkbox', checked: !!on, dataset: data }); i.id = 'dc-bgp-' + (++serial); i.addEventListener('change', () => f(i.checked)); return el('span', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, label)); };
  const num = (v, f, o = {}) => ctx.numIn(v, f, o);
  function layersOf(r, flat) {
    const n = new Uint32Array(flat.layers.length); for (let i = 0; i < flat.n; i++) n[flat.lay[i]]++; for (const t of flat.texts) n[t.lay]++;
    const all = flat.layers.map((l, i) => ({ ...l, n: n[i], i })).filter((l) => l.name && l.n).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); if (!all.length) return null;
    const set = (names, on) => { const S = new Set(names), sw = flat.layers.filter((l) => l.name).map((l) => ({ l, on: S.has(l.name) ? on : layerShown(r, l) })); change('bg.undo.layers', r, { on: sw.filter((x) => x.on && x.l.off).map((x) => x.l.name), off: sw.filter((x) => !x.on && !x.l.off).map((x) => x.l.name) }); };
    const q = el('input', { type: 'search', className: 'dc-input', value: filter, placeholder: tr('bg.layers.find'), 'aria-label': tr('bg.layers.find'), dataset: { bgLayerFind: '' } }), ul = el('ul', { className: 'dc-bg-layers', dataset: { bgLayers: '' } }), some = () => all.filter((l) => l.name.toLowerCase().includes(filter.toLowerCase()));
    const fill = () => { const L = some(); ul.replaceChildren(...L.slice(0, 400).map((l) => el('li', {}, check(l.name, layerShown(r, l), (on) => set([l.name], on), { bgLayer: l.name }), el('span', { className: 'dc-note' }, String(l.n)))), ...(L.length > 400 ? [el('li', { className: 'dc-note' }, tr('bg.layers.more', { n: L.length - 400 }))] : [])); }; q.addEventListener('input', () => { filter = q.value; fill(); }); fill();
    return el('details', { className: 'dc-bg-more', open: ST.bgLayersOpen === r.id, ontoggle: (e) => { ST.bgLayersOpen = e.target.open ? r.id : ''; } }, el('summary', {}, tr('bg.layers', { on: all.filter((l) => layerShown(r, l)).length, n: all.length })), el('div', { className: 'dc-bg-acts' }, q, btn(tr('bg.layers.all'), () => set(some().map((l) => l.name), true), { link: true, data: { bgLayersAll: '' } }), btn(tr('bg.layers.none'), () => set(some().map((l) => l.name), false), { link: true, data: { bgLayersNone: '' } })), ul);
  }
  async function setKeep(r, inside) {
    if (!inside) { change('bg.undo.link', r, { hash: '' }); return; }
    const b = store.bytes(r); if (!b) { print(tr('bg.missing')); return; } const text = await packFile(b); if (text.length > MAX_KEPT || keptSize(ST.model) + text.length > MAX_KEPT_ALL) { print(tr('bg.err.keep', { mb: Math.round((text.length > MAX_KEPT ? MAX_KEPT : MAX_KEPT_ALL) * 0.75 / 1e6) })); return; }
    const hash = ST.model.refFiles.put(text); change('bg.undo.keep', r, { hash });
  }
  function card(r) {
    const e = store.look(r), flat = e.flat, on = openId === r.id, L = lieOn(r), s = ST.model.state, bits = [whereText(r), kText(r)]; if (flat && (flat.main || flat.box)) bits.push(sizeText(flat.kind === 'pdf' ? flat.box : flat.main || flat.box, r.k));
    const head = el('div', { className: 'dc-bg-head' }, btn(name(r), () => { openId = on ? '' : r.id; ctx.renderReport(); }, { link: true, on, data: { bgOpen: r.id } }), el('span', { className: 'dc-note' }, bits.join(' · ')),
      btn(tr(r.hidden ? 'bg.show' : 'bg.hide'), () => change(r.hidden ? 'bg.undo.show' : 'bg.undo.hide', r, { hidden: r.hidden ? undefined : true }), { link: true, data: { bgHide: r.id } }), btn(tr(r.locked ? 'bg.unlock' : 'bg.lock'), () => change(r.locked ? 'bg.undo.unlock' : 'bg.undo.lock', r, { locked: r.locked ? undefined : true }), { link: true, data: { bgLock: r.id } }),
      btn(tr('bg.go'), () => { see(r); const f = store.look(r).flat; if (f?.main) layer?.focus(r, f.main); }, { link: true, off: !flat || !layer, data: { bgGo: r.id } }));
    const box = el('li', { className: 'dc-bg-item' + (on ? ' is-open' : ''), dataset: { bgItem: r.id, bgState: e.state } }, head);
    if (e.state === 'none') box.append(el('p', { className: 'dc-bg-warn' }, tr(r.hash ? 'bg.none.live' : 'bg.none', { name: name(r) }), ' ', btn(tr('bg.give'), () => void giveFile(r), { data: { bgGive: r.id } })));
    if (e.state === 'wait') box.append(el('p', { className: 'dc-note' }, tr('bg.open.reading')));
    if (e.state === 'bad') box.append(el('p', { className: 'dc-bg-warn' }, e.why));
    if (!on) return box; const lock = !!r.locked, tools = lock || !flat || !layer;
    if (make.active(r)) { box.append(...make.panel(r, flat)); return box; }
    const fade = el('input', { type: 'range', min: 5, max: 100, step: 5, value: String(Math.round(r.opacity * 100)), dataset: { bgFade: '' } }); fade.addEventListener('change', () => change('bg.undo.look', r, { opacity: Number(fade.value) / 100 }));
    const put = el('select', { className: 'dc-select', disabled: lock, dataset: { bgWhere: '' } }), P = placesOf(s), cur = P.find((p) => JSON.stringify(lieOn({ plane: p[2] })) === JSON.stringify(L)); if (!cur) put.append(el('option', { value: '' }, whereText(r))); for (const p of P) put.append(el('option', { value: p[0] }, p[1])); put.value = cur?.[0] || ''; put.addEventListener('change', () => { const p = P.find((x) => x[0] === put.value); if (p && change('bg.undo.plane', r, { plane: p[2] })) see(rec(r.id)); });
    const copyTo = el('select', { className: 'dc-select', dataset: { bgCopy: '' } }, el('option', { value: '' }, tr('bg.copy.choose')), ...s.levels.filter((l) => L.kind !== 'level' || Math.abs(l.z - L.z) > 0.5).map((l) => el('option', { value: l.name }, l.name))); copyTo.addEventListener('change', () => { const l = s.levels.find((q) => q.name === copyTo.value); if (!l) return; const { id, locked, was, ...c } = r, n = ctx.edit(tr('bg.undo.copy', { name: name(r) }), (tx) => addBackground(tx, { ...c, plane: planeOfLevel(l.z) })); if (n) { show(n); see(rec(n)); print(tr('bg.copied', { name: name(r), level: l.name })); } });
    const numbers = lock ? [] : [row(tr('bg.x'), num(r.x, (v) => change('bg.undo.move', r, { x: v }), { min: -1e7, max: 1e7 })), row(tr('bg.y'), num(r.y, (v) => change('bg.undo.move', r, { y: v }), { min: -1e7, max: 1e7 })), row(tr('bg.rot'), num(r.rot, (v) => { const f = store.look(r).flat?.main, c = f ? place(r).on([(f[0] + f[2]) / 2, (f[1] + f[3]) / 2]) : [r.x, r.y]; change('bg.undo.turn', r, turnedAbout(r, c, v - r.rot)); }, {})), row(tr(r.kind === 'pdf' ? 'bg.scale.pdf' : 'bg.scale.unit'), num(r.k, (v) => change('bg.undo.scale', r, { k: v }), { min: 1e-6, max: 1e8 }))];
    box.append(el('div', { className: 'dc-bg-acts' }, btn(tr('bg.move'), () => begin({ kind: 'move', id: r.id }), { off: tools, data: { bgMove: '' }, title: tr('bg.move.title') }), btn(tr('bg.line'), () => begin({ kind: 'line', id: r.id }), { off: tools, data: { bgLine: '' }, title: tr('bg.line.title') }), btn(tr('bg.scale'), () => begin({ kind: 'scale', id: r.id }), { off: tools, data: { bgScale: '' }, title: tr('bg.scale.how') }),
      btn(tr('bg.grids'), () => make.start(r, 'grids'), { off: !flat || !layer, data: { bgGrids: '' }, title: tr('bg.grids.title') }), btn(tr('bg.members'), () => make.start(r, 'members'), { off: !flat || !layer, data: { bgMembers: '' }, title: tr('bg.members.title') }), btn(tr('bg.replace'), () => void replace(r), { off: lock, data: { bgReplace: '' }, title: tr('bg.replace.title') }), btn(tr('bg.delete'), () => { if (ctx.edit(tr('bg.undo.delete', { name: name(r) }), (tx) => { removeBackground(tx, r.id); return true; })) print(tr('bg.deleted', { name: name(r) })); }, { off: lock, danger: true, data: { bgDelete: '' } })));
    if (lock) box.append(el('p', { className: 'dc-note' }, tr('bg.locked.note')));
    if (r.was) box.append(...diff.panel(r));
    box.append(el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('bg.fade'), fade), check(tr('bg.gray'), r.gray, (v) => change('bg.undo.look', r, { gray: v || undefined }), { bgGray: '' }), check(tr('bg.over'), r.over, (v) => change('bg.undo.look', r, { over: v || undefined }), { bgOver: '' })), el('div', {}, row(tr('bg.open.where'), put), row(tr('bg.copy'), copyTo)), ...(numbers.length ? [el('div', {}, ...numbers)] : [])));
    if (flat) { const l = layersOf(r, flat); if (l) box.append(l); if (flat.notes.length) box.append(el('details', { className: 'dc-bg-more' }, el('summary', {}, tr('bg.open.notes')), el('ul', { className: 'dc-bg-notes' }, ...flat.notes.map((n) => el('li', {}, noteText(n)))))); if (layer?.left.get(r.id)) box.append(el('p', { className: 'dc-bg-warn' }, tr('bg.letters', { n: layer.left.get(r.id) }))); }
    const kept = r.hash && ST.model.refFiles.has(r.hash); box.append(el('p', { className: 'dc-note' }, tr(r.hash ? 'bg.is.in' : 'bg.is.link'), ' ', btn(tr(r.hash ? 'bg.to.link' : 'bg.to.in'), () => void setKeep(r, !r.hash), { link: true, off: !flat, data: { bgKeepNow: '' } }), ' ', ...(kept && store.bytes(r) ? [btn(tr('bg.save-file'), () => void ctx.download(r.name || 'drawing.' + r.kind, store.bytes(r), 'application/octet-stream'), { link: true, data: { bgSave: '' } })] : [])));
    return box;
  }
  function panel() {
    serial = 0; const L = list(); if (L.length === 1 && openId === '' && !ST.bgSeen) { openId = L[0].id; ST.bgSeen = true; }
    return [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('bg.title', { n: L.length })), btn(tr('bg.add'), () => void pick(), { main: true, data: { bgAdd: '' } })), el('p', { className: 'dc-note' }, tr(L.length ? 'bg.note' : 'bg.intro')), ...(L.length ? [el('ul', { className: 'dc-bg-list' }, ...L.map(card))] : [])];
  }
  /** Another model was opened. */
  function opened() { store.forget(); openId = ''; ST.bgSeen = false; job = null; if (layer) layer.compare = ''; make.stop(); }
  /** What to say then: how many linked drawings wait for their file. */
  const waiting = () => { const n = missing(); return n ? ' ' + tr('bg.wait', { n }) : ''; };
  const missing = () => list().filter((r) => store.look(r).state === 'none').length;
  return { panel, open, pick, opened, waiting, toolStarted, back, say, missing, store, get layer() { return layer; }, get job() { return job; } };
}
