/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-ui.js — the Point clouds tab: laser scans shown beside the steel; what can be done with each, and the clicks that place them, measure to them and pick a place on them.
 *
 *   mountPcUi(ctx) → { panel(), pick(), open(files), opened(), waiting() → text, toolStarted(tool), back() → bool, say(), asking() → { plane, not } | null, ready() → { yes: [{ r, flat }], no: [{ name, why }] }, store, layer }
 *     ctx: { ST, root, print, edit, ask, restoreFocus, fileHost(), setTool, setView, renderReport, renderProps, download, safeName, numIn, selected(), planesUi }
 * One tool ('cloud') does every kind of click: what it waits for is `job`. What is taken from a picked place is in pc-fit-ui.js, steel as built in pc-dev-ui.js, the background of the sheets in pc-sheet.js.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { CloudLayer } from './pc-view.js';
import { createCloudStore } from './pc-store.js';
import { createKeep } from './pc-keep.js';
import { loadCloud, peekCloud, pcWords } from './pc-load.js';
import { openCloudDialog, noteOf, num, keptText, sizeText, unitWord, UNITS_PC } from './pc-open-ui.js';
import { addCloud, setCloud, removeCloud } from './pc-state.js';
import { bandOf, sizeOf, viewKey, shownIn, cloudKey, cleanCloud } from './pc-rec.js';
import { MOST } from './pc-flat.js';
import { byPoints, movedTo, turnedZ, angleZ, place3 } from './rmod-rec.js';
import { laidCloud } from './pc-geo.js';
import { leastOf, boxLimit } from './pc-check.js';
import { ourPieces } from './clash-mesh.js';
import { surfaceNear } from './clash-dist.js';
import { mountFit } from './pc-fit-ui.js';
import { mountAsBuilt } from './pc-dev-ui.js';
import { sheetTicks, useOnSheets } from './pc-sheet-ui.js';
import { planeAt, levelPlane } from './work-plane.js';

/** What Open and a file dropped on the window take as a scan. A .txt or .csv may be other things: those are opened from this tab. */
export const CLOUD_EXT = /\.(las|laz|ply|e57|xyz|pts|ptx|asc)$/i;
const TYPES = () => [{ description: tr('pc.types'), extensions: ['.las', '.laz', '.e57', '.ply', '.xyz', '.pts', '.ptx', '.asc', '.txt', '.csv'] }], KEEP = 'detailcraft.pc.keep';
const STEPS = { one: ['own', 'any'], two: ['own', 'any', 'own', 'any'], three: ['own', 'any', 'own', 'any', 'own', 'any'], points: ['any', 'any'], steel: ['piece'], fit: ['own'] };
const r1 = (v) => (Math.round(v * 10) / 10 + 0).toFixed(1);

export function mountPcUi(ctx) {
  const { ST, print } = ctx, keep = globalThis.indexedDB ? createKeep() : null; let layer = null, job = null, openId = '', serial = 0, told = '', keeping = true, kept = null, wait = 0; try { keeping = localStorage.getItem(KEEP) !== '0'; } catch { /* as usual */ }
  const again = () => { if (ST.reportTab === 'clouds') ctx.renderReport(); }, busyText = (p) => tr('pc.reading.part', { p: Math.floor(100 * (p || 0)) });
  const store = createCloudStore({ model: () => ST.model, load: loadCloud, words: pcWords, keep, keeping: () => keeping, changed: (what) => { if (what === 'part') { if (Date.now() - wait < 250) return; wait = Date.now(); for (const r of list()) { const n = ctx.root.querySelector(`[data-pc-part="${r.id}"]`); if (n) n.textContent = busyText(store.look(r).part); } return; } layer?.sync(); kept = null; again(); } });
  useOnSheets(store); if (ST.view) layer = ST.view.cloudLayer = new CloudLayer(ST.view, store);
  const list = () => ST.model.state.pointClouds || [], rec = (id) => list().find((r) => r.id === id) || null, name = (r) => r?.name || tr('pc.unnamed'), nowView = () => layer?.where() || { key: '3d', P: null };
  const btn = (label, onclick, o = {}) => el('button', { type: 'button', className: o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc' + (o.danger ? ' btn-danger' : ''), disabled: !!o.off, title: o.title, 'aria-pressed': o.on === undefined ? undefined : String(!!o.on), dataset: o.data || {}, onclick }, label);
  const change = (label, r, patch) => ctx.edit(tr(label, { name: name(r) }), (tx) => { setCloud(tx, r.id, patch); return true; });
  const show = (id) => { openId = id; ST.reportTab = 'clouds'; ctx.renderReport(); };
  const K = { ctx, ST, print, btn, change, again, rec, name, list, store, get layer() { return layer; }, begin, geoOf, tell, r1, row, sel, check, ready };
  const fitUi = mountFit(K), built = mountAsBuilt(K);
  function geoOf(r) { const f = store.look(r).flat; return f ? laidCloud(r, f) : null; }
  function tell(s) { told = s; print(s); again(); }

  // ---- opening ----
  async function choose() { let f; try { f = await ctx.fileHost().openFile({ types: TYPES(), multiple: false }); } catch (e) { print(tr('file.open.failed', { error: e.message || String(e) })); return null; } return f?.[0] || null; }
  /** The file itself, not its bytes: it may be larger than the memory. */
  async function fileOf(f) { try { return typeof f.file === 'function' ? await f.file() : f; } catch (e) { print(tr('app.file.open.error', { file: f.name, error: e.message })); return null; } }
  async function markOfFile(f, n) { const j = peekCloud(f, n); return (await j.done).mark; }
  async function open(files) {
    for (const h of files) {
      const f = await fileOf(h), n = h.name || f?.name || ''; if (!f) continue; const waits = list().filter((r) => ['none', 'bad'].includes(store.look(r).state) && sizeOf(r) === f.size); if (waits.length) { const mark = await markOfFile(f, n).catch(() => ''), r = waits.find((q) => q.mark === mark); if (r) { store.give(f, mark); layer?.sync(); show(r.id); print(tr('pc.given', { name: n })); continue; } }
      const got = await openCloudDialog({ ST, root: ctx.root, restoreFocus: ctx.restoreFocus }, f, n); if (!got) continue; store.give(f, got.rec.mark, cloudKey(cleanCloud(got.rec)), got.flat, n);
      const id = ctx.edit(tr('pc.undo.add', { name: n }), (tx) => addCloud(tx, got.rec)); if (!id) continue; layer?.sync(); show(id); layer?.focus(id); print(tr('pc.added', { name: n, n: num(got.flat.n) })); if (got.after) { begin(got.after, id); return; }
    }
  }
  const pick = async () => { const f = await choose(); if (f) await open([f]); };
  /** The file of a cloud, given again: true when it is the right one. */
  async function giveFile(r) {
    const h = await choose(); if (!h) return false; const f = await fileOf(h); if (!f) return false; print(tr('pc.looking')); let mark = ''; try { mark = await markOfFile(f, h.name); } catch (e) { print(pcWords(e)); return false; }
    if (mark !== r.mark) { print(tr('pc.other', { file: h.name, name: name(r) })); return false; } store.give(f, mark); layer?.sync(); again(); print(tr('pc.given', { name: h.name })); return true;
  }
  /** Read again with another limit or only a part: the file is needed. */
  async function reread(r, patch) { if (!store.fileOf(r.mark) && !(await giveFile(r))) return; const now = rec(r.id); if (now && change('pc.undo.read', now, patch)) { layer?.sync(); again(); } }
  function cropOf(r) { const P = place3(r), B = r.box, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let c = 0; c < 8; c++) P.back([B[c & 1 ? 3 : 0], B[c & 2 ? 4 : 1], B[c & 4 ? 5 : 2]]).forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }); return [...lo, ...hi]; }

  // ---- the tool ----
  function begin(kind, id = '', more = {}) { const r = rec(id); if (!ST.view || (id && !r)) return; if (['one', 'two', 'three'].includes(kind) && r.locked) { print(tr('pc.err.locked', { name: name(r) })); return; } if (r && !shownIn(r, nowView().key)) { const off = (r.off || []).filter((x) => x !== nowView().key); if (!change('pc.undo.show', r, { hidden: undefined, off: off.length ? off : undefined })) return; } layer.show(null); ctx.setTool('cloud'); job = { kind, id, pts: [], ...more }; ctx.renderProps(); print(say()); }
  function toolStarted(t) { job = null; if (ST.view && t === 'cloud') ST.view.partPick = { click, move }; else if (ST.view?.partPick?.click === click) ST.view.partPick = null; if (t !== 'cloud') layer?.show(null); }
  const say = () => (job ? tr('pc.say.' + (job.kind === 'points' ? 'point' : job.kind === 'steel' || job.kind === 'fit' ? job.kind : STEPS[job.kind][job.pts.length]), { name: name(rec(job.id)), i: Math.floor(job.pts.length / 2) + 1, n: STEPS[job.kind].length / 2 }) + (job.kind === 'points' ? ' ' + tr('rm.say.measure.' + (job.pts.length + 1)) : '') : '');
  function back() { if (!job) return false; if (job.pts.length) { job.pts.pop(); cursor(); ctx.renderProps(); print(say()); return true; } ctx.setTool('select'); layer?.show(null); print(tr('rm.say.cancel')); return true; }
  const cursor = (p = null) => { const l = [...(job?.pts || []), ...(p ? [p] : [])]; layer.show(l.length ? { link: l } : null); };
  const asking = () => (job ? { plane: null, not: STEPS[job.kind][job.pts.length] === 'any' && job.id ? job.id : null } : null);
  function pointAt(l, how, hit) { if (how === 'own') return layer.point(l, { only: job.id, tol: 7 })?.p || null; const n = ST.view.nearestNode(l.x, l.y); return n ? n.p : hit ? hit.point : ST.view.pickRef(l).point || null; }
  let last = 0; function move(l) { if (!job) return; if (!l) { cursor(); return; } const now = performance.now(); if (now - last < 40) return; last = now; const how = STEPS[job.kind][job.pts.length]; if (how !== 'piece') cursor(pointAt(l, how)); }
  function click(hit, l) {
    if (!job) return; const how = STEPS[job.kind][job.pts.length]; if (how === 'piece') { const p = pieceAt(hit); if (!p) { print(tr('pc.say.miss')); return; } ctx.setTool('select'); least(p); return; }
    const p = pointAt(l, how, hit); if (!p) { print(tr(how === 'own' ? 'pc.say.miss.own' : 'pc.say.miss')); return; } if (job.kind === 'fit') { const j = job; ctx.setTool('select'); fitUi.at(rec(j.id), p); return; }
    job.pts.push(p); if (job.pts.length < STEPS[job.kind].length) { cursor(); ctx.renderProps(); print(say()); return; } const { kind, id, pts } = job; ctx.setTool('select'); if (kind === 'points') { between(pts[0], pts[1], 'rm.dist.points'); return; }
    const r = rec(id), pairs = []; for (let i = 0; i < pts.length; i += 2) pairs.push([pts[i], pts[i + 1]]); const n = byPoints(r, pairs); layer.show(null); if (!n) { print(tr('rm.err.points')); return; } if (Math.max(...n.p.map(Math.abs)) > 1e7) { print(tr('rm.err.far')); return; }
    if (change('pc.undo.place', r, { p: n.p, q: n.q })) tell(tr('pc.placed', { name: name(r) }) + (n.off.some((d) => d > 1) ? ' ' + tr('rm.placed.off', { d: n.off.map((d) => d.toFixed(1)).join(' / ') }) : ''));
  }
  function between(a, b, key, more = {}) { layer.show({ link: [a, b] }); tell(tr(key, { d: r1(Math.hypot(...a.map((v, i) => v - b[i]))), x: r1(Math.abs(b[0] - a[0])), y: r1(Math.abs(b[1] - a[1])), z: r1(Math.abs(b[2] - a[2])), ...more })); }
  function pieceAt(hit) { if (!hit?.ref) return null; let best = null, d = Infinity; for (const p of ourPieces(ST.model.state, ST.built, { marks: ST.marks }).list) { if (p.ref.kind !== hit.ref.kind || p.ref.id !== hit.ref.id || p.group === 'rebar' || !hit.point.every((v, k) => v > p.box.lo[k] - 5 && v < p.box.hi[k] + 5)) continue; const s = surfaceNear(p.solid(), hit.point); if (s && s.d < d) { d = s.d; best = p; } } return best; }
  function least(p) { let best = null; for (const { r, flat } of ready().yes) { const x = leastOf(p, laidCloud(r, flat), best ? Math.max(1, Math.abs(best.d)) : 20000, boxLimit(r)); if (x && (!best || x.d < best.d)) best = { ...x, r }; } const a = [p.mark, p.name].filter(Boolean).join(' · '); if (!best) { tell(tr(ready().yes.length ? 'pc.least.none' : 'pc.none.shown', { a })); return; } between(best.pa, best.pb, best.d <= 0 ? 'pc.least.in' : 'pc.least', { a, name: name(best.r), d: r1(Math.abs(best.d)) }); }

  // ---- the tab ----
  function row(label, ...n) { n[0].id ||= 'dc-pcp-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n[0].id }, label), el('div', {}, ...n)); }
  function check(label, on, f, data, off = false) { const i = el('input', { type: 'checkbox', checked: !!on, disabled: off, dataset: data }); i.id = 'dc-pcp-' + (++serial); i.addEventListener('change', () => f(i.checked)); return el('span', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, label)); }
  function sel(opts, v, f, data, off = false) { const s = el('select', { className: 'dc-select', disabled: off, dataset: data }, ...opts.map((o) => (o.group ? el('optgroup', { label: o.group }, ...o.items.map(([a, b]) => el('option', { value: String(a) }, b))) : el('option', { value: String(o[0]) }, o[1])))); s.value = String(v); s.addEventListener('change', () => f(s.value)); return s; }
  const more = (key, title, ...n) => el('details', { className: 'dc-bg-more', open: !!(ST.pcOpen ||= {})[key], ontoggle: (e) => { ST.pcOpen[key] = e.target.open; }, dataset: { pcFold: key } }, el('summary', {}, title), ...n);
  /** The box around the steel that is selected, or around all of it. */
  function steelBox(margin) { const pick = new Set(ctx.selected().map((r) => r.kind + ':' + r.id)), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const p of ourPieces(ST.model.state, ST.built, { marks: ST.marks }).list) if (!pick.size || pick.has(p.ref.kind + ':' + p.ref.id)) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p.box.lo[a] - margin); hi[a] = Math.max(hi[a], p.box.hi[a] + margin); } return lo[0] < hi[0] ? [...lo, ...hi].map(Math.round) : null; }
  function look(r, f) {
    const view = nowView(), off = new Set(r.off || []), S = ST.model.state, put = (set) => change('pc.undo.look', r, { off: set.size ? [...set] : undefined }), plans = S.levels.map((l) => viewKey('plan', l.name)), elevs = ctx.planesUi.lines().flatMap((g) => g.items.map(([v]) => viewKey('elevation', '', ctx.planesUi.keyOf(v)))), all = (L) => (on) => put(new Set(on ? [...off].filter((x) => !L.includes(x)) : [...off, ...L]));
    const color = el('input', { type: 'color', value: r.color || '#c9752d', disabled: r.show !== 'one', 'aria-label': tr('rm.color.one'), dataset: { pcColor: '' } }); color.addEventListener('change', () => change('pc.undo.look', r, { color: color.value })); const px = sel([1, 2, 3, 4, 6, 8].map((v) => [v, tr('pc.px', { n: v })]), r.px, (v) => change('pc.undo.look', r, { px: Number(v) }), { pcPx: '' });
    return el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('pc.show'), sel([['rgb', tr('pc.show.rgb') + (f.rgb ? '' : ' ' + tr('pc.show.not'))], ['int', tr('pc.show.int') + (f.inten ? '' : ' ' + tr('pc.show.not'))], ['height', tr('pc.show.height')], ['one', tr('pc.show.one')]], r.show, (v) => { if ((v === 'rgb' && !f.rgb) || (v === 'int' && !f.inten)) { print(tr('pc.show.none')); again(); return; } change('pc.undo.look', r, { show: v }); }, { pcShow: '' }), color), row(tr('pc.size'), px)),
      el('div', { role: 'group', 'aria-label': tr('pc.views') }, el('p', { className: 'dc-sub' }, tr('pc.views')), check(tr('pc.view.now'), !off.has(view.key), all([view.key]), { pcViewNow: '' }), check(tr('pc.view.3d'), !off.has('3d'), all(['3d']), { pcView3d: '' }), check(tr('pc.view.plans'), !plans.some((k) => off.has(k)), all(plans), { pcViewPlans: '' }), check(tr('pc.view.elevs'), !elevs.some((k) => off.has(k)), all(elevs), { pcViewElevs: '' }), row(tr('pc.band'), ctx.numIn(bandOf(r), (v) => change('pc.undo.look', r, { band: v }), { min: 1, max: 1e6 }))));
  }
  function limits(r, f) {
    const S = ST.model.state, s = r.slice, put = (P, nm) => change('pc.undo.limit', r, { slice: P ? { o: P.o.map((v) => v + 0), u: P.u, n: P.n, t: s?.t || 300, name: nm } : undefined }), keys = [['', tr('pc.slice.none')], ...(s ? [['now', s.name || tr('pc.slice.now')]] : []), { group: tr('pc.slice.levels'), items: S.levels.map((l, i) => ['z:' + i, l.name]) }, ...ctx.planesUi.lines().map((g) => ({ group: g.group, items: g.items.map(([v, l]) => [ctx.planesUi.keyOf(v), l]) }))];
    const take = (k) => { if (k === 'now') return; if (!k) { put(null); return; } const lv = /^z:(\d+)$/.exec(k), P = lv ? levelPlane(S.levels[lv[1]]) : k === 'own' ? ST.workPlane?.P : planeAt(S, k); if (P) put(P, lv ? S.levels[lv[1]].name : ctx.planesUi.lines().flatMap((g) => g.items).find(([v]) => ctx.planesUi.keyOf(v) === k)?.[1] || ''); };
    const at = s ? ctx.numIn(Math.round(s.n[0] * s.o[0] + s.n[1] * s.o[1] + s.n[2] * s.o[2]), (v) => { const d = v - (s.n[0] * s.o[0] + s.n[1] * s.o[1] + s.n[2] * s.o[2]); change('pc.undo.limit', r, { slice: { ...s, o: s.o.map((c, i) => c + s.n[i] * d) } }); }, { min: -1e7, max: 1e7 }) : null;
    const B = r.box, edge = (i) => ctx.numIn(Math.round(B[i]), (v) => { const b = [...B]; b[i] = v; if (b[0] >= b[3] || b[1] >= b[4] || b[2] >= b[5]) { print(tr('pc.box.bad')); again(); return; } change('pc.undo.limit', r, { box: b }); }, { min: -1e8, max: 1e8 });
    return more('limit', tr('pc.limit') + (B && !r.boxOff ? ' · ' + tr('pc.limit.box') : '') + (s ? ' · ' + tr('pc.limit.slice', { name: s.name, t: s.t }) : ''), el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('pc.slice'), sel(keys, s ? 'now' : '', take, { pcSlice: '' })), ...(s ? [row(tr('pc.slice.t'), ctx.numIn(s.t, (v) => change('pc.undo.limit', r, { slice: { ...s, t: v } }), { min: 1, max: 1e6 })), row(tr('pc.slice.at'), at)] : [])),
      el('div', {}, el('div', { className: 'dc-bg-acts' }, btn(tr('pc.box.steel'), () => { const b = steelBox(500); if (b) change('pc.undo.limit', r, { box: b, boxOff: undefined }); else print(tr('pc.box.none')); }, { title: tr('pc.box.steel.title'), data: { pcBox: '' } }), ...(B ? [check(tr('pc.box.on'), !r.boxOff, (on) => change('pc.undo.limit', r, { boxOff: on ? undefined : true }), { pcBoxOn: '' }), btn(tr('pc.box.drop'), () => change('pc.undo.limit', r, { box: undefined, boxOff: undefined }), { link: true, data: { pcBoxDrop: '' } })] : [])), ...(B ? ['x', 'y', 'z'].map((c, a) => el('div', { className: 'dc-bg-row' }, el('span', {}, tr('pc.box.' + c)), el('div', { className: 'dc-pc-two' }, ...[edge(a), edge(a + 3)].map((i, j) => { i.setAttribute('aria-label', tr('pc.box.' + c) + ' ' + (j ? '2' : '1')); return i; })))) : []))),
      ...(B && !r.boxOff && f ? [el('p', { className: 'dc-note' }, btn(tr('pc.read.box'), () => void reread(r, { crop: cropOf(r) }), { data: { pcReadBox: '' } }), ' ', tr('pc.read.box.note'))] : []));
  }
  function place(r, f) {
    const tools = !!r.locked || !f || !layer, n3 = (v, g) => ctx.numIn(Math.round(v * 100) / 100, g, { min: -1e7, max: 1e7 }), turn = angleZ(r); if (r.locked) return el('p', { className: 'dc-note' }, tr('pc.locked.note'));
    return more('place', tr('pc.place'), el('div', { className: 'dc-bg-acts' }, ...['one', 'two', 'three'].map((k) => btn(tr('rm.move.' + k), () => begin(k, r.id), { off: tools, title: tr('pc.move.title'), data: { pcMove: k } }))), el('p', { className: 'dc-note' }, tr('pc.place.level')), el('div', { className: 'dc-bg-grid', dataset: { pcNumbers: '' } }, el('div', {}, el('p', { className: 'dc-note' }, tr('pc.place.base', { x: r.b[0].toFixed(3), y: r.b[1].toFixed(3), z: r.b[2].toFixed(3) })), ...['x', 'y', 'z'].map((c, a) => row(tr('pc.goes.' + c), n3(r.p[a], (v) => { const d = [0, 0, 0]; d[a] = v - r.p[a]; change('pc.undo.place', r, movedTo(r, d)); }))), ...(turn === null ? [el('p', { className: 'dc-note' }, tr('pc.tilted'))] : [row(tr('rm.turn'), n3(turn, (v) => change('pc.undo.place', r, turnedZ(r, r.p, v - turn))))])),
      el('div', {}, row(tr('rm.open.unit'), sel([...UNITS_PC.map(([u, v]) => [v, unitWord(u)]), ...(UNITS_PC.some((u) => u[1] === r.k) ? [] : [[r.k, tr('bg.unit.other', { n: String(r.k) })]])], r.k, (v) => change('pc.undo.place', r, { k: Number(v) }), { pcUnitNow: '' })), row(tr('rm.open.up'), sel([['z', tr('rm.up.z')], ['y', tr('rm.up.y')]], r.up, (v) => change('pc.undo.place', r, { up: v }), { pcUpNow: '' })))));
  }
  function card(r) {
    const e = store.look(r), f = e.flat, on = openId === r.id, lock = !!r.locked, head = el('div', { className: 'dc-bg-head' }, btn(name(r), () => { openId = on ? '' : r.id; again(); }, { link: true, on, data: { pcOpen: r.id } }), el('span', { className: 'dc-note' }, f ? [f.version || r.name.replace(/^.*\./, '').toUpperCase(), sizeText(f, r.k, r.up)].join(' · ') : ''), btn(tr(r.hidden ? 'bg.show' : 'bg.hide'), () => change(r.hidden ? 'pc.undo.show' : 'pc.undo.hide', r, { hidden: r.hidden ? undefined : true }), { link: true, data: { pcHide: r.id } }), btn(tr(lock ? 'bg.unlock' : 'bg.lock'), () => change(lock ? 'pc.undo.unlock' : 'pc.undo.lock', r, { locked: lock ? undefined : true }), { link: true, data: { pcLock: r.id } }), btn(tr('bg.go'), () => layer?.focus(r.id), { link: true, off: !f || !layer || r.hidden, data: { pcGo: r.id } }));
    const box = el('li', { className: 'dc-bg-item' + (on ? ' is-open' : ''), dataset: { pcItem: r.id, pcState: e.state } }, head);
    if (e.state === 'none') box.append(el('p', { className: 'dc-bg-warn' }, tr('pc.none', { name: name(r) }), ' ', btn(tr('bg.give'), () => void giveFile(r), { data: { pcGive: r.id } }))); if (e.state === 'wait') box.append(el('p', { className: 'dc-note' }, el('span', { dataset: { pcPart: r.id } }, busyText(e.part)), ' ', btn(tr('pc.stop'), () => store.stop(r), { link: true, data: { pcStopNow: r.id } }))); if (e.state === 'bad') box.append(el('p', { className: 'dc-bg-warn' }, e.why, ' ', btn(tr('bg.give'), () => void giveFile(r), { data: { pcGive: r.id } })));
    if (f) box.append(el('p', { className: 'dc-note', dataset: { pcKeptNow: '' } }, keptText(f, r.k) + (r.crop ? ' ' + tr('pc.cropped') : ''))); if (!on) return box;
    box.append(el('div', { className: 'dc-bg-acts' }, ...(f ? [row(tr('pc.open.most'), sel(MOST.map((v) => [v, num(v)]), MOST.includes(r.most) ? r.most : MOST[2], (v) => void reread(r, { most: Number(v) }), { pcMostNow: '' }))] : []), ...(r.crop ? [btn(tr('pc.read.all'), () => void reread(r, { crop: undefined }), { data: { pcReadAll: '' } })] : []), btn(tr('bg.delete'), () => { if (ctx.edit(tr('pc.undo.delete', { name: name(r) }), (tx) => { removeCloud(tx, r.id); return true; })) { layer?.show(null); print(tr('pc.deleted', { name: name(r) })); } }, { off: lock, danger: true, data: { pcDelete: '' } })));
    if (f) box.append(look(r, f), limits(r, f), place(r, f), fitUi.panel(r)); else box.append(place(r, f)); box.append(more('sheets', tr('pc.sheets') + (r.sheets ? ' (' + r.sheets.length + ')' : ''), ...sheetTicks(K, r))); if (f?.notes.length) box.append(more('notes', tr('rm.open.notes'), el('ul', { className: 'dc-bg-notes' }, ...f.notes.map((n) => el('li', {}, noteOf(n)))))); return box;
  }
  /** What is kept in this browser. */
  function keepBox() { if (!keep) return []; if (!kept) { kept = { n: 0, bytes: 0 }; void keep.size().then((s) => { kept = s; const n = ctx.root.querySelector('[data-pc-kept-size]'); if (n) n.textContent = tr('pc.keep.size', { n: s.n, mb: num(Math.round(s.bytes / 1e6)) }); }); } return [el('p', { className: 'dc-note' }, check(tr('pc.keep'), keeping, (on) => { keeping = on; try { localStorage.setItem(KEEP, on ? '1' : '0'); } catch { /* only now */ } if (on) for (const r of list()) { const f = store.look(r).flat; if (f) void keep.put(cloudKey(r), f, r.name); } }, { pcKeep: '' }), el('span', { dataset: { pcKeptSize: '' } }, tr('pc.keep.size', { n: kept.n, mb: num(Math.round(kept.bytes / 1e6)) })), ' ', btn(tr('pc.keep.clear'), () => void keep.clear().then(() => { kept = null; again(); print(tr('pc.keep.cleared')); }), { link: true, data: { pcKeepClear: '' } }))]; }
  function panel() {
    serial = 0; const L = list(); if (L.length === 1 && !openId && !ST.pcSeen) { openId = L[0].id; ST.pcSeen = true; } const any = ready().yes.length > 0;
    return [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('pc.title', { n: L.length })), btn(tr('pc.add'), () => void pick(), { main: true, data: { pcAdd: '' } }), ...(ST.view && L.length ? [btn(tr('rm.measure.points'), () => begin('points'), { data: { pcMeasure: 'points' } }), btn(tr('pc.measure.steel'), () => begin('steel'), { off: !any, data: { pcMeasure: 'steel' } })] : [])), el('p', { className: 'dc-note' }, tr(L.length ? 'pc.note' : 'pc.intro')), ...(told ? [el('p', { className: 'dc-bg-size', dataset: { pcTold: '' } }, told)] : []), ...(L.length ? [el('ul', { className: 'dc-bg-list' }, ...L.map(card)), built.panel(), ...keepBox()] : [])];
  }
  function opened() { store.forget(); openId = ''; ST.pcSeen = false; job = null; told = ''; fitUi.forget(); built.forget(); layer?.show(null); }
  const waiting = () => (list().length ? ' ' + tr('pc.wait', { n: list().length }) : '');
  /** For the clash check and what is measured: the clouds that are read and shown, and the others. */
  function ready() { const yes = [], no = []; for (const r of list()) { const e = store.look(r); if (!r.hidden && e.state === 'ok') yes.push({ r, flat: e.flat }); else no.push({ name: name(r), why: r.hidden ? 'hidden' : e.state }); } return { yes, no }; }
  return { panel, open, pick, opened, waiting, toolStarted, back, say, asking, ready, store, get layer() { return layer; } };
}
