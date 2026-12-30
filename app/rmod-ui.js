/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-ui.js — the Reference models tab: other trades' 3D models shown beside the steel, their pieces, what can be done with each, and the clicks that place them and measure to them.
 *
 *   mountRmodUi(ctx) → { panel(), byGuid(ids), markPieces([{ id, i }]), open(files), pick(), opened(), waiting() → text, toolStarted(tool), back() → bool, say(), asking() → { plane, not } | null, picked(hit | null) → bool, store, layer }
 *     ctx: { ST, root, print, edit, ask, restoreFocus, bytesOf, fileHost(), setTool, setView, renderReport, renderProps, download, safeName, numIn, exists }
 * One tool ('refmodel') does every kind of click: what it is waiting for is `job`.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { ModelLayer, tintOf, CMP } from './rmod-view.js';
import { createModelStore } from './rmod-store.js';
import { loadRefModel, rmWords } from './rmod-load.js';
import { LIMITS } from './rmod-flat.js';
import { openModelDialog, noteText, sizeOf, kindText } from './rmod-open-ui.js';
import { addRefModel, setRefModel, removeRefModel } from './rmod-state.js';
import { byPoints, movedTo, turnedZ, angleZ, place3, wasOf, UNITS, BY } from './rmod-rec.js';
import { laid, boxOfPiece } from './rmod-geo.js';
import { refMark, packFile, MAX_KEPT, MAX_KEPT_ALL } from './ref-rec.js';
import { keptSize } from './ref-state.js';
import { ourPieces, refPieces } from './clash-mesh.js';
import { between, surfaceNear } from './clash-dist.js';
import { writeXlsx } from './xlsx.js';

export const MODEL_TYPES_3D = () => [{ description: tr('rm.types'), extensions: ['.ifc', '.step', '.stp', '.p21', '.obj', '.stl'] }];
const STEPS = { one: ['own', 'any'], two: ['own', 'any', 'own', 'any'], three: ['own', 'any', 'own', 'any', 'own', 'any'], points: ['any', 'any'], pieces: ['piece', 'piece'] };
const FEW = 200;
export function mountRmodUi(ctx) {
  const { ST, print } = ctx, again = () => { if (ST.reportTab === 'refmodels') ctx.renderReport(); }, store = createModelStore({ model: () => ST.model, changed: () => { layer?.sync(); again(); }, load: loadRefModel, words: rmWords });
  let layer = null, job = null, openId = '', serial = 0, by = 'type', find = '', chosen = null, told = '';
  if (ST.view) layer = ST.view.modelLayer = new ModelLayer(ST.view, store);
  const list = () => ST.model.state.refModels || [], rec = (id) => list().find((r) => r.id === id) || null, name = (r) => r.name || tr('rm.unnamed');
  const btn = (label, onclick, o = {}) => el('button', { type: 'button', className: o.link ? 'dc-linkbtn' : 'btn-line btn-sm-dc' + (o.danger ? ' btn-danger' : ''), disabled: !!o.off, title: o.title, 'aria-pressed': o.on === undefined ? undefined : String(!!o.on), dataset: o.data || {}, onclick }, label);
  const change = (label, r, patch) => ctx.edit(tr(label, { name: name(r) }), (tx) => { setRefModel(tx, r.id, patch); return true; });
  const show = (id) => { openId = id; ST.reportTab = 'refmodels'; ctx.renderReport(); };

  // ---- opening ----
  async function choose(multiple = false) { let f; try { f = await ctx.fileHost().openFile({ types: MODEL_TYPES_3D(), multiple }); } catch (e) { print(tr('file.open.failed', { error: e.message || String(e) })); return null; } return f?.length ? [...f] : null; }
  async function bytesOf(f) { if (f.size > LIMITS.bytes) { print(tr('rm.err.big', { max: LIMITS.bytes / 1e6 })); return null; } try { const b = await ctx.bytesOf(f); return b instanceof Uint8Array ? b : new Uint8Array(b); } catch (e) { print(tr('app.file.open.error', { file: f.name, error: e.message })); return null; } }
  const D = () => ({ ST, root: ctx.root, restoreFocus: ctx.restoreFocus, load: loadRefModel, words: rmWords });
  async function open(files) {
    for (const f of files) {
      const b = await bytesOf(f); if (!b) continue; const mark = refMark(b), waits = list().filter((r) => [r, r.was].some((q) => q?.mark === mark && store.look(q).state === 'none'));
      if (waits.length) { store.give(b); layer?.sync(); show(waits[0].id); print(tr('rm.given', { name: f.name })); continue; }
      const got = await openModelDialog(D(), b, f.name); if (!got) continue; store.give(b, got.flat);
      const id = ctx.edit(tr('rm.undo.add', { name: f.name }), (tx) => addRefModel(tx, got.rec)); if (!id) continue; layer?.sync(); show(id); layer?.focus(id); print(tr('rm.added', { name: f.name, n: got.flat.n })); if (got.after) { begin(got.after, id); return; }
    }
  }
  const pick = async () => { const f = await choose(true); if (f) await open(f); };
  async function giveFile(r) { const f = await choose(); if (!f) return; const b = await bytesOf(f[0]); if (!b) return; if (refMark(b) === r.mark) { store.give(b); layer?.sync(); again(); print(tr('rm.given', { name: f[0].name })); return; }
    if (await ctx.ask({ title: tr('bg.other.title'), text: tr('rm.other.text', { file: f[0].name, name: name(r) }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('rm.replace'), 'btn-plot']] }) === 'yes') await replace(r, b, f[0].name); }
  async function replace(r0, bytes = null, file = '') {
    if (r0.locked) { print(tr('rm.err.locked', { name: name(r0) })); return; } if (!bytes) { const f = await choose(); if (!f) return; bytes = await bytesOf(f[0]); file = f[0].name; if (!bytes) return; }
    if (refMark(bytes) === r0.mark) { store.give(bytes); print(tr('rm.same-file', { name: name(r0) })); return; }
    const got = await openModelDialog(D(), bytes, file, { was: r0 }); if (!got) return; store.give(bytes, got.flat); const r = rec(r0.id); if (!r || !change('rm.undo.replace', r, got.rec)) return; chosen = null; if (layer) { layer.mark([]); layer.compare = r.id; layer.sync(); } show(r.id); print(tr('rm.replaced', { name: file }));
  }

  // ---- the tool ----
  function begin(kind, id = '') { const r = rec(id); if (!ST.view || (STEPS[kind][0] === 'own' && (!r || r.locked))) { if (r) print(tr('rm.err.locked', { name: name(r) })); return; } if (r?.hidden) change('rm.undo.show', r, { hidden: undefined }); ctx.setTool('refmodel'); job = { kind, id, pts: [] }; ask(); }
  /** What it waits for now: in Properties, in the status bar and in the strip of a layout. */
  const ask = () => { ctx.renderProps(); print(say()); ST.workspace?.refresh?.(); };
  const title = () => (job ? tr(job.kind === 'points' || job.kind === 'pieces' ? 'rm.measure.' + job.kind : 'rm.move.' + job.kind) : '');
  function toolStarted(t) { job = null; layer?.cursor(); if (ST.view && t === 'refmodel') ST.view.partPick = { click, move }; else if (ST.view?.partPick?.click === click) ST.view.partPick = null; }
  const say = () => (job ? tr('rm.say.' + (job.kind === 'points' ? 'point' : STEPS[job.kind][job.pts.length]), { name: name(rec(job.id) || {}), i: Math.floor(job.pts.length / 2) + 1, n: STEPS[job.kind].length / 2 }) + (job.kind === 'points' || job.kind === 'pieces' ? ' ' + tr('rm.say.measure.' + (job.pts.length + 1)) : '') : '');
  function back() { if (!job) return false; if (job.pts.length) { job.pts.pop(); cursor(); ask(); return true; } ctx.setTool('select'); print(tr('rm.say.cancel')); return true; }
  const cursor = (p = null) => { const l = [...job.pts, ...(p ? [p] : [])].map((q) => q.p || q); layer.cursor(l, l.length > 1 && (job.kind === 'points' ? true : 'pairs')); };
  const asking = () => (job ? { plane: null, not: STEPS[job.kind][job.pts.length] === 'any' && job.id ? job.id : null } : null);
  function pointAt(l, how, hit) { if (how === 'own') { const s = layer.snap(l.x, l.y, 16, { only: job.id }); if (s) return s.p; const h = layer.pick(l); return h?.id === job.id ? h.p : null; } const n = ST.view.nearestNode(l.x, l.y); return n ? n.p : hit ? hit.point : (ST.view.pickRef(l).point || null); }
  let last = 0; function move(l) { if (!job) return; if (!l) { cursor(); return; } const now = performance.now(); if (now - last < 30) return; last = now; const how = STEPS[job.kind][job.pts.length]; if (how === 'piece') { const h = ST.view.pickRef(l); layer.mark(h.model ? [{ id: h.model.id, i: h.model.i }] : []); return; } cursor(pointAt(l, how)); }
  function click(hit, l) {
    if (!job) return; const how = STEPS[job.kind][job.pts.length];
    if (how === 'piece') { const p = pieceAt(hit); if (!p) { print(tr('rm.say.miss')); return; } job.pts.push({ p: hit.point, piece: p }); if (job.pts.length < 2) { ask(); return; } const [a, b] = job.pts; ctx.setTool('select'); least(a.piece, b.piece); return; }
    const p = pointAt(l, how, hit); if (!p) { print(tr('rm.say.miss')); return; } job.pts.push(p); if (job.pts.length < STEPS[job.kind].length) { cursor(); ask(); return; }
    const { kind, id, pts } = job; ctx.setTool('select'); if (kind === 'points') { result(pts[0], pts[1], 'rm.dist.points'); return; }
    const r = rec(id), pairs = []; for (let i = 0; i < pts.length; i += 2) pairs.push([pts[i], pts[i + 1]]); const n = byPoints(r, pairs); if (!n) { print(tr('rm.err.points')); return; }
    if (Math.max(...n.p.map(Math.abs)) > 1e7) { print(tr('rm.err.far')); return; } if (change('rm.undo.place', r, { p: n.p, q: n.q })) print(tr('rm.placed', { name: name(r) }) + (n.off.some((d) => d > 1) ? ' ' + tr('rm.placed.off', { d: n.off.map((d) => d.toFixed(1)).join(' / ') }) : ''));
  }
  /** The piece clicked: of a reference model or ours, as the clash check sees it. */
  function pieceAt(hit) {
    if (hit?.model) { const r = rec(hit.model.id), flat = r && store.look(r).flat; if (!flat) return null; const S = refPieces({ ...r, off: undefined, gone: undefined }, flat); return S.get(hit.model.i); }
    if (!hit?.ref) return null; const near = ourPieces(ST.model.state, ST.built, { marks: ST.marks }).list.filter((p) => p.ref.kind === hit.ref.kind && p.ref.id === hit.ref.id && p.group !== 'rebar' && hit.point.every((v, k) => v > p.box.lo[k] - 5 && v < p.box.hi[k] + 5)); let best = null, d = Infinity; for (const p of near) { const s = surfaceNear(p.solid(), hit.point); if (s && s.d < d) { d = s.d; best = p; } } return best;
  }
  function result(a, b, key, more = {}) { const d = Math.hypot(...a.map((v, i) => v - b[i])); layer.cursor([a, b], true); told = tr(key, { d: d.toFixed(1), x: Math.abs(b[0] - a[0]).toFixed(1), y: Math.abs(b[1] - a[1]).toFixed(1), z: Math.abs(b[2] - a[2]).toFixed(1), ...more }); print(told); again(); }
  const nm = (p) => [p.mark, p.name || p.sort].filter(Boolean).join(' · ') || p.key;
  function least(a, b) { layer.mark([]); if (a.key === b.key) { print(tr('rm.dist.same')); return; } const x = between(a.solid(), b.solid(), { near: 1e9 }); if (!x) { print(tr('rm.say.miss')); return; } if (x.d <= 0) { layer.cursor([x.at]); told = tr(x.d < -0.05 ? 'rm.dist.in' : 'rm.dist.touch', { a: nm(a), b: nm(b), d: (-x.d).toFixed(1) }); print(told); again(); return; } result(x.pa, x.pb, 'rm.dist.pieces', { a: nm(a), b: nm(b) }); }

  // ---- what is clicked ----
  /** A click in the view with nothing being placed. → true when it was a piece of a reference model. */
  function picked(h) { if (!layer) return false; layer.clash(null); if (!h) { if (chosen) { chosen = null; layer.mark([]); again(); } return false; } const r = rec(h.id), f = r && store.look(r).flat; if (!f) return false; chosen = { id: h.id, i: h.i, mark: r.mark }; layer.mark([chosen]); show(h.id); print(tr('rm.picked', { piece: f.names[h.i] || f.keys[h.i], type: f.groups.type[f.of.type[h.i]] || '–', name: name(r) })); return true; }
  const alive = (r, f) => (chosen && chosen.id === r.id && chosen.mark === r.mark && chosen.i < f.n ? chosen.i : -1);

  // ---- the tab ----
  const row = (label, ...n) => { n[0].id ||= 'dc-rmp-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n[0].id }, label), el('div', {}, ...n)); };
  const check = (label, on, f, data, mixed = false) => { const i = el('input', { type: 'checkbox', checked: !!on, dataset: data }); i.indeterminate = mixed; i.id = 'dc-rmp-' + (++serial); i.addEventListener('change', () => f(i.checked)); return el('span', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, label)); };
  const sel = (opts, v, f, data, off = false) => { const s = el('select', { className: 'dc-select', disabled: off, dataset: data }, ...opts.map(([a, b]) => el('option', { value: String(a) }, b))); s.value = String(v); s.addEventListener('change', () => f(s.value)); return s; };
  const saveFile = (r) => void ctx.download(r.name || 'model.' + r.kind, store.bytes(r), 'application/octet-stream');
  async function setKeep(r, inside) { if (!inside) { change('rm.undo.link', r, { hash: '' }); return; } const b = store.bytes(r); if (!b) return; const text = await packFile(b); if (text.length > MAX_KEPT || keptSize(ST.model) + text.length > MAX_KEPT_ALL) { print(tr('rm.err.keep', { mb: Math.round((text.length > MAX_KEPT ? MAX_KEPT : MAX_KEPT_ALL) * 0.75 / 1e6) })); return; } const hash = ST.model.refFiles.put(text); change('rm.undo.keep', r, { hash }); }
  function groupsOf(r, f) {
    const off = new Set(r.off?.[by] || []), n = new Uint32Array(f.groups[by].length); for (const i of f.of[by]) n[i]++; const all = f.groups[by].map((w, i) => ({ w, i, n: n[i] })).sort((a, b) => a.w.localeCompare(b.w, undefined, { numeric: true }));
    const put = (names) => { const o = { ...r.off, [by]: names }; if (!names.length) delete o[by]; change('rm.undo.shown', r, { off: Object.keys(o).length ? o : undefined }); };
    const color = (g) => { const i = el('input', { type: 'color', value: r.tint === by || r.tints?.some((t) => t[0] === by && t[1] === g.w) ? tintOf(r, by, g.w, g.i) : r.color || hexOf(f, by, g.i), 'aria-label': tr('rm.color.of', { name: g.w || tr('rm.nothing') }), dataset: { rmTint: g.w } }); i.addEventListener('change', () => change('rm.undo.look', r, { tints: [...(r.tints || []).filter((t) => t[0] !== by || t[1] !== g.w), [by, g.w, i.value]] })); return i; };
    return el('details', { className: 'dc-bg-more', open: ST.rmTree !== false, ontoggle: (e) => { ST.rmTree = e.target.open; } }, el('summary', {}, tr('rm.pieces', { on: layer?.items.get(r.id)?.shown?.reduce((a, v) => a + v, 0) ?? f.n, n: f.n })),
      el('div', { className: 'dc-bg-acts' }, row(tr('rm.by'), sel(BY.filter((g) => f.groups[g].length > 1 || f.groups[g][0]).map((g) => [g, tr('rm.by.' + g)]).concat(BY.every((g) => f.groups[g].length === 1 && !f.groups[g][0]) ? [['type', tr('rm.by.type')]] : []), by, (v) => { by = v; again(); }, { rmBy: '' })), btn(tr('bg.layers.all'), () => change('rm.undo.shown', r, { off: undefined, gone: undefined }), { link: true, data: { rmAll: '' } }), btn(tr('bg.layers.none'), () => put(f.groups[by]), { link: true, data: { rmNone: '' } })),
      el('ul', { className: 'dc-bg-layers', dataset: { rmGroups: '' } }, ...all.slice(0, 500).map((g) => el('li', {}, check(g.w || tr('rm.nothing'), !off.has(g.w), (on) => put(on ? [...off].filter((x) => x !== g.w) : [...off, g.w]), { rmGroup: g.w }), el('span', { className: 'dc-rm-side' }, el('span', { className: 'dc-note' }, String(g.n)), color(g))))), ...(all.length > 500 ? [el('p', { className: 'dc-note' }, tr('bg.layers.more', { n: all.length - 500 }))] : []), search(r, f));
  }
  const hexOf = (f, g, i) => { const j = f.of[g].indexOf(i), v = j < 0 ? 0 : 3 * f.vs[j]; return '#' + [0, 1, 2].map((k) => (f.rgb[v + k] ?? 150).toString(16).padStart(2, '0')).join(''); };
  function search(r, f) {
    const q = el('input', { type: 'search', className: 'dc-input', value: find, placeholder: tr('rm.find'), 'aria-label': tr('rm.find'), dataset: { rmFind: '' } }), ul = el('ul', { className: 'dc-bg-notes dc-rm-found', dataset: { rmFound: '' } });
    const fill = () => { const w = find.trim().toLowerCase(), hit = []; let n = 0; if (w) for (let i = 0; i < f.n; i++) if (f.names[i].toLowerCase().includes(w) || f.keys[i].toLowerCase().includes(w)) { if (hit.length < FEW) hit.push(i); n++; } ul.replaceChildren(...hit.map((i) => el('li', {}, btn((f.names[i] || f.keys[i]) + ' · ' + (f.groups.type[f.of.type[i]] || '–') + (f.groups.level[f.of.level[i]] ? ' · ' + f.groups.level[f.of.level[i]] : ''), () => { picked({ id: r.id, i }); layer?.focus(r.id, [i]); }, { link: true, data: { rmPiece: String(i) } }))), ...(w ? [el('li', { className: 'dc-note' }, tr('rm.found', { n }))] : [])); };
    let wait = 0; q.addEventListener('input', () => { find = q.value; clearTimeout(wait); wait = setTimeout(fill, 150); }); fill(); return el('div', {}, q, ul);
  }
  function piecePanel(r, f, i) {
    const L = laid(r, f), b = boxOfPiece(f, L, i), T = (g) => f.groups[g][f.of[g][i]], rows = [[tr('rm.f.name'), f.names[i]], ...BY.map((g) => [tr('rm.by.' + g), T(g)]), [tr('rm.f.id'), f.keys[i]], [tr('rm.f.size'), b.hi.map((v, k) => Math.round(v - b.lo[k])).join(' × ') + ' mm'], ...(f.closed[i] ? [[tr('rm.f.volume'), (f.vol[i] * r.k ** 3 / 1e9).toFixed(4) + ' m³']] : [])].filter((x) => x[1]), table = (rs) => el('table', { className: 'dc-table' }, el('tbody', {}, ...rs.map(([k, v]) => el('tr', {}, el('th', { scope: 'row' }, k), el('td', {}, v)))));   // i18n-ignore: units
    return el('div', { className: 'dc-rm-piece', dataset: { rmPicked: '' } }, el('p', { className: 'dc-sub' }, tr('rm.piece')), el('div', { className: 'dc-bg-acts' }, btn(tr('rm.zoom'), () => layer?.focus(r.id, [i]), { data: { rmZoom: '' } }), btn(tr('rm.hide.piece'), () => { if (change('rm.undo.shown', r, { gone: [...(r.gone || []), f.keys[i]] })) { chosen = null; layer?.mark([]); again(); } }, { data: { rmHidePiece: '' } }), btn(tr('rm.hide.type'), () => { const o = { ...r.off, type: [...(r.off?.type || []), T('type')] }; if (change('rm.undo.shown', r, { off: o })) { chosen = null; layer?.mark([]); again(); } }, { off: f.groups.type.length < 2 })), table(rows), ...(f.closed[i] ? [] : [el('p', { className: 'dc-note' }, tr('rm.open.piece'))]), ...(f.bad[i] ? [el('p', { className: 'dc-bg-warn' }, tr('rm.bad.piece'))] : []),
      ...f.setsOf[i].map((s) => f.sets[s]).map((s) => el('details', { className: 'dc-bg-more', open: f.setsOf[i].length < 5 }, el('summary', {}, s.name || tr('rm.f.own')), table(s.rows))));
  }
  function diffPanel(r) {
    const on = layer?.compare === r.id, was = r.was.name || '?', out = [el('div', { className: 'dc-bg-acts' }, btn(tr(on ? 'rm.cmp.off' : 'rm.cmp.on', { was }), () => { layer.compare = on ? '' : r.id; layer.sync(); again(); }, { on, off: !layer, data: { rmCompare: '' } }), btn(tr('bg.cmp.forget', { was }), () => { if (layer) layer.compare = ''; if (change('rm.undo.forget', r, { was: undefined })) print(tr('bg.cmp.forgot')); }, { link: true, off: !!r.locked, data: { rmForget: '' } }))]; if (!on) return out;
    const d = store.compare(r); if (!d) return [...out, el('p', { className: 'dc-note' }, tr('rm.reading'))]; if (d.state !== 'ok') return [...out, el('p', { className: 'dc-bg-warn' }, d.state === 'none' ? tr('rm.cmp.none', { was }) : d.why)];
    const F = store.look(r).flat, W = store.look(r.was).flat, chip = (k, n) => el('span', { className: 'dc-rm-chip' }, el('i', { style: 'background:' + CMP[k] }), tr('rm.cmp.' + k, { n }));
    out.push(el('p', { className: 'dc-rm-chips', dataset: { rmCounts: '' } }, chip('news', d.news.size), chip('gone', d.gone.size), chip('moved', d.moved.size), chip('shape', d.shape.size), tr('rm.cmp.words', { n: d.words.size }) + ' · ' + tr('rm.cmp.same', { n: d.same }))); out.push(el('p', { className: 'dc-note' }, tr('rm.cmp.by.' + d.by)));
    if (d.off) out.push(el('p', { className: 'dc-bg-warn', dataset: { rmShift: '' } }, tr('rm.cmp.shift', { d: Math.round(Math.hypot(...d.off)) }), ' ', btn(tr('bg.cmp.shift.do'), () => { const P = place3({ ...r, k: 1, up: 'z', b: [0, 0, 0], p: [0, 0, 0] }); if (change('rm.undo.place', r, movedTo(r, P.at(d.off).map((v) => -v)))) print(tr('bg.cmp.shift.done')); }, { off: !!r.locked, data: { rmShiftDo: '' } })));
    const rows = [...[...d.news].map((i) => ['news', i, F]), ...[...d.gone].map((i) => ['gone', i, W]), ...[...d.moved].map(([i, m]) => ['moved', i, F, m]), ...[...d.shape].map((i) => ['shape', i, F]), ...[...d.words].filter((i) => !d.moved.has(i) && !d.shape.has(i)).map((i) => ['said', i, F])], says = ([k, , , m]) => tr('rm.cmp.is.' + k) + (m ? ' ' + Math.round(m) + ' mm' : '');   // i18n-ignore: a unit
    const go = ([k, i]) => { if (k !== 'gone') { layer.mark([{ id: r.id, i }]); layer.focus(r.id, [i]); return; } const b = boxOfPiece(W, laid(wasOf(r), W), i); layer.mark([]); ST.view.focusPoint(b.lo.map((v, a) => (v + b.hi[a]) / 2), Math.max(1500, 2 * Math.hypot(...b.hi.map((v, a) => v - b.lo[a])))); };
    if (rows.length) out.push(el('table', { className: 'dc-table' }, el('tbody', {}, ...rows.slice(0, FEW).map((x, n) => el('tr', {}, el('td', {}, says(x)), el('td', {}, x[2].names[x[1]] || x[2].keys[x[1]]), el('td', {}, x[2].groups.type[x[2].of.type[x[1]]]), el('td', {}, btn(tr('rm.zoom'), () => go(x), { link: true, data: { rmGoDiff: String(n) } })))))), ...(rows.length > FEW ? [el('p', { className: 'dc-note' }, tr('bg.layers.more', { n: rows.length - FEW }))] : []),
      el('p', {}, btn(tr('rm.cmp.list'), () => { const T = [[tr('rm.cmp.col'), tr('rm.f.name'), tr('rm.by.type'), tr('rm.by.level'), tr('rm.f.id'), 'x', 'y', 'z']]; for (const x of rows) { const [k, i, f] = x, b = boxOfPiece(f, laid(k === 'gone' ? wasOf(r) : r, f), i); T.push([says(x), f.names[i], f.groups.type[f.of.type[i]], f.groups.level[f.of.level[i]], f.keys[i], ...b.lo.map((v, a) => Math.round((v + b.hi[a]) / 2))]); } void ctx.download(ctx.safeName() + ' - ' + name(r).replace(/[\\/:*?"<>|]+/g, '-') + '.xlsx', new Blob([writeXlsx([{ name: tr('rm.cmp.sheet'), rows: T, head: 1 }])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); }, { link: true, data: { rmDiffList: '' } }))); else out.push(el('p', { className: 'dc-note' }, tr('bg.cmp.nothing')));
    return out;
  }
  function card(r) {
    const e = store.look(r), f = e.flat, on = openId === r.id, lock = !!r.locked, bits = f ? [kindText(f), tr('rm.n', { n: f.n }), sizeOf(f, r.k, r.up)] : [];
    const head = el('div', { className: 'dc-bg-head' }, btn(name(r), () => { openId = on ? '' : r.id; again(); }, { link: true, on, data: { rmOpen: r.id } }), el('span', { className: 'dc-note' }, bits.join(' · ')), btn(tr(r.hidden ? 'bg.show' : 'bg.hide'), () => change(r.hidden ? 'rm.undo.show' : 'rm.undo.hide', r, { hidden: r.hidden ? undefined : true }), { link: true, data: { rmHide: r.id } }), btn(tr(lock ? 'bg.unlock' : 'bg.lock'), () => change(lock ? 'rm.undo.unlock' : 'rm.undo.lock', r, { locked: lock ? undefined : true }), { link: true, data: { rmLock: r.id } }), btn(tr('bg.go'), () => layer?.focus(r.id), { link: true, off: !f || !layer || r.hidden, data: { rmGo: r.id } }));
    const box = el('li', { className: 'dc-bg-item' + (on ? ' is-open' : ''), dataset: { rmItem: r.id, rmState: e.state } }, head);
    if (e.state === 'none') box.append(el('p', { className: 'dc-bg-warn' }, tr(r.hash ? 'rm.none.live' : 'rm.none', { name: name(r) }), ' ', btn(tr('bg.give'), () => void giveFile(r), { data: { rmGive: r.id } }))); if (e.state === 'wait') box.append(el('p', { className: 'dc-note' }, tr('rm.reading'))); if (e.state === 'bad') box.append(el('p', { className: 'dc-bg-warn' }, e.why));
    if (!on) return box; const tools = lock || !f || !layer, num = (v, g) => ctx.numIn(Math.round(v * 1000) / 1000, g, { min: -1e7, max: 1e7 });
    box.append(el('div', { className: 'dc-bg-acts' }, ...['one', 'two', 'three'].map((k) => btn(tr('rm.move.' + k), () => begin(k, r.id), { off: tools, title: tr('rm.move.' + k + '.title'), data: { rmMove: k } })), btn(tr('rm.replace'), () => void replace(r), { off: lock, title: tr('rm.replace.title'), data: { rmReplace: '' } }), btn(tr('bg.delete'), () => { if (ctx.edit(tr('rm.undo.delete', { name: name(r) }), (tx) => { removeRefModel(tx, r.id); return true; })) { chosen = null; layer?.mark([]); print(tr('rm.deleted', { name: name(r) })); } }, { off: lock, danger: true, data: { rmDelete: '' } })));
    if (lock) box.append(el('p', { className: 'dc-note' }, tr('rm.locked.note'))); if (r.was) box.append(...diffPanel(r)); const i = f ? alive(r, f) : -1; if (i >= 0) box.append(piecePanel(r, f, i));
    const fade = el('input', { type: 'range', min: 5, max: 100, step: 5, value: String(Math.round(r.opacity * 100)), dataset: { rmFade: '' } }); fade.addEventListener('change', () => change('rm.undo.look', r, { opacity: Number(fade.value) / 100 }));
    const how = r.tint || (r.color ? 'one' : 'own'), color = el('input', { type: 'color', value: r.color || '#9aa3ad', disabled: how !== 'one', 'aria-label': tr('rm.color.one'), dataset: { rmColor: '' } }); color.addEventListener('change', () => change('rm.undo.look', r, { color: color.value }));
    const paint = sel([['own', tr('rm.color.own')], ['one', tr('rm.color.one')], ...BY.map((g) => [g, tr('rm.color.by', { by: tr('rm.by.' + g).toLowerCase() })])], how, (v) => change('rm.undo.look', r, { tint: BY.includes(v) ? v : undefined, color: v === 'one' ? r.color || '#9aa3ad' : undefined, tints: v === 'own' ? undefined : r.tints }), { rmPaint: '' });
    const turn = angleZ(r), about = () => (f && layer?.boxOf(r.id) ? (({ lo, hi }) => lo.map((v, a) => (v + hi[a]) / 2))(layer.boxOf(r.id)) : r.p), z0 = place3(r).at([0, 0, 0]), zero = (a) => (v) => { const d = [0, 0, 0]; d[a] = v - z0[a]; change('rm.undo.place', r, movedTo(r, d)); };
    box.append(el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('bg.fade'), fade), row(tr('rm.color'), paint, color), ...(['obj', 'stl'].includes(r.kind) ? [row(tr('rm.open.unit'), sel([...UNITS.map(([u, v]) => [v, tr('bg.unit.' + u)]), ...(UNITS.some((u) => u[1] === r.k) ? [] : [[r.k, tr('bg.unit.other', { n: String(r.k) })]])], r.k, (v) => change('rm.undo.place', r, { k: Number(v) }), { rmUnitNow: '' }, lock))] : [])),
      ...(lock ? [] : [el('div', { dataset: { rmNumbers: '' } }, ...['x', 'y', 'z'].map((c, a) => row(tr('rm.zero.' + c), num(z0[a], zero(a)))), ...(turn === null ? [el('p', { className: 'dc-note' }, tr('rm.tilted'))] : [row(tr('rm.turn'), num(turn, (v) => change('rm.undo.place', r, turnedZ(r, about(), v - turn))))]))])));
    if (f) { box.append(groupsOf(r, f)); if (f.notes.length) box.append(el('details', { className: 'dc-bg-more' }, el('summary', {}, tr('rm.open.notes')), el('ul', { className: 'dc-bg-notes' }, ...f.notes.map((n) => el('li', {}, noteText(n)))))); }
    box.append(el('p', { className: 'dc-note' }, tr(r.hash ? 'bg.is.in' : 'bg.is.link'), ' ', btn(tr(r.hash ? 'bg.to.link' : 'bg.to.in'), () => void setKeep(r, !r.hash), { link: true, off: !f, data: { rmKeepNow: '' } }), ...(r.hash && store.bytes(r) ? [' ', btn(tr('bg.save-file'), () => saveFile(r), { link: true, data: { rmSave: '' } })] : [])));
    return box;
  }
  function panel() {
    serial = 0; const L = list(); if (L.length === 1 && !openId && !ST.rmSeen) { openId = L[0].id; ST.rmSeen = true; }
    return [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('rm.title', { n: L.length })), el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { rmAdd: '' }, onclick: () => void pick() }, tr('rm.add')), ...(ST.view ? [btn(tr('rm.measure.points'), () => begin('points'), { data: { rmMeasure: 'points' } }), btn(tr('rm.measure.pieces'), () => begin('pieces'), { data: { rmMeasure: 'pieces' } })] : [])), el('p', { className: 'dc-note' }, tr(L.length ? 'rm.note' : 'rm.intro')), ...(told ? [el('p', { className: 'dc-bg-size', dataset: { rmTold: '' } }, told)] : []), ...(L.length ? [el('ul', { className: 'dc-bg-list' }, ...L.map(card))] : [])];
  }
  function opened() { store.forget(); openId = ''; ST.rmSeen = false; job = chosen = null; told = ''; if (layer) { layer.compare = ''; layer.mark([]); layer.clash(null); layer.cursor(); } }
  const waiting = () => { const n = list().filter((r) => store.look(r).state === 'none').length; return n ? ' ' + tr('rm.wait', { n }) : ''; };
  /** For the clash check: the models that are read and shown, and those that are not. */
  const ready = () => { const yes = [], no = []; for (const r of list()) { const e = store.look(r); if (!r.hidden && e.state === 'ok') yes.push({ r, flat: e.flat }); else no.push({ name: name(r), why: r.hidden ? 'hidden' : e.state }); } return { yes, no }; };
  /** The pieces of the models that are read whose IFC GlobalId is in `ids`: Map(id → { id: the model's, i, at: its middle }). */
  function byGuid(ids) { const out = new Map(); if (ids.size) for (const { r, flat } of ready().yes) { let L = null; for (let i = 0; i < flat.n; i++) { const g = flat.keys[i]; if (!ids.has(g) || out.has(g)) continue; L ||= laid(r, flat); const b = boxOfPiece(flat, L, i); out.set(g, { id: r.id, i, at: b.lo.map((v, k) => (v + b.hi[k]) / 2) }); } } return out; }
  /** Marks pieces of the reference models; up to 20 with these parts of ours are also shown through what lies in front of them, as in the clash check. */
  function markPieces(l, parts = new Set()) {
    layer?.clash(null); layer?.mark(l); if (!layer || !l.length || l.length + parts.size > 20) return; const out = [], P = parts.size ? ourPieces(ST.model.state, ST.built) : null;
    for (const p of P?.list || []) if (parts.has(p.part)) out.push([p.mesh(), '#d0021b']); for (const { r, flat } of ready().yes) { const its = new Set(l.filter((q) => q.id === r.id).map((q) => q.i)); if (its.size) { const R = refPieces(r, flat); for (let j = 0; j < R.n; j++) { const p = R.get(j); if (its.has(p.ref.i)) out.push([p.mesh(), '#1565d8']); } } }
    layer.clash(out);
  }
  return { measure: () => begin('points'), panel, open, pick, opened, waiting, toolStarted, back, say, title, asking, picked, ready, byGuid, markPieces, store, get layer() { return layer; } };
}
