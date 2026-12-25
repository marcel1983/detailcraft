/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-ui.js — the window "DWG or DXF for an office" of the drawings and part drawings windows: the sheets as layouts with the model at true size, or the plans and
 * elevations as a background, with the layers the user names (cad-sheet.js, cad-back.js, cad-set.js). The formats of the drawings window stay as they are (dwgout.js).
 *
 * mountCad({ root, print, download, safeName, projectName, sources, writer }) → { open(kind) }
 *   sources: { dwg, shop }, each { sheets(): those of the window, at(): the index of the one shown, remake(): the same made anew, fresh(): is the model as it was when they were made }
 *   writer() → dwg/write.js, or null when it does not load
 * What is chosen is kept in this browser (KEY), not in the model; a settings file takes it to a colleague.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { zip } from './zip.js';
import { distinctNames } from './file-names.js';
import { atOneScale } from './sheet-context.js';
import { pictures, scansBehind } from './dwgout.js';
import { KINDS, LINETYPES, WEIGHTS, CAD_VERSIONS, freshSet, cleanSet, sameNames, setFile, readSetFile } from './cad-set.js';
import { cadModel, scalesOf } from './cad-sheet.js';
import { backModel } from './cad-back.js';
import { cadDxf, dxfBytes } from './cad-dxf.js';

const KEY = 'detailcraft.cad', YEAR = { AC1032: '2018', AC1027: '2013', AC1024: '2010', AC1021: '2007', AC1018: '2004' }, NAMED = 8;
const COLORS = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff', 6: '#ff00ff', 7: '#ffffff', 8: '#808080', 9: '#c0c0c0', 30: '#ff7f00', 140: '#00bfff' };
/** The sheets with a view at one scale along it and another across it. */
export const twoScales = (sheets) => sheets.filter((s) => [...scalesOf(s).values()].some((q) => q.why === 'two'));
/** The sheets with those drawn anew at one scale: made(): the set made anew, all of it at one scale. */
export function oneScaled(sheets, made) {
  const ids = new Set(twoScales(sheets).map((s) => s.id)); if (!ids.size) return { sheets, redrawn: [] };
  const by = new Map(atOneScale(made).map((s) => [s.id, s])), redrawn = [], out = sheets.map((s) => { const q = ids.has(s.id) && by.get(s.id); if (q) redrawn.push(s.number); return q || s; });
  return { sheets: out, redrawn };
}

/** The sheets that go in the file: { sheets, redrawn: [numbers], changed, gone }. src: one of mountCad's sources. fix: draw at one scale those that have two. When the model has changed since the
 *  window drew its sheets (a colleague works in it), those drawn anew would be of another model than the rest: then all of them are made anew (changed). gone: the one asked for is no more. */
export function sheetsFor(src, { one = false, fix = false } = {}) {
  const all = src.sheets(), shown = all[src.at()], pick = (l) => (one ? l.filter((s) => s.id === shown.id).slice(0, 1) : l), sheets = pick(all);
  if (!fix || !twoScales(sheets).length) return { sheets, redrawn: [], changed: false, gone: false };
  const changed = !src.fresh(), now = changed ? pick(src.remake()) : sheets;
  return now.length ? { ...oneScaled(now, src.remake), changed, gone: false } : { sheets: [], redrawn: [], changed, gone: true };
}

export function mountCad({ root, print, download, safeName, projectName, sources, writer }) {
  let dlg = null, set = freshSet(), src = null, what = 'sheets', which = 'all', busy = false; const ui = {};
  const read = () => { try { return cleanSet(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return freshSet(); } };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { say(tr('cad.err.keep')); } };
  const say = (s) => { ui.say.textContent = s; }, list = (l) => l.slice(0, NAMED).join(', ') + (l.length > NAMED ? ' ' + tr('cad.more', { n: l.length - NAMED }) : '');
  const row = (label, input, id) => { input.id = 'dc-cad-' + id; input.dataset.cad = id; return el('div', { className: 'dc-tb-row' }, el('label', { htmlFor: input.id }, label), input); };
  const pick = (id, label, options, get, put) => { const s = el('select', { className: 'dc-select', onchange: () => { put(s.value); say(''); keep(); sync(); } }, ...options.map(([v, w]) => el('option', { value: v }, w))); ui[id] = { box: row(label, s, id), get, s }; return ui[id].box; };
  const button = (id, onclick, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { cad: id }, onclick }, tr('cad.' + id));

  function build() {
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, dataset: { cad: 'file' }, onchange: () => void openFile(file) });
    const fix = el('input', { type: 'checkbox', id: 'dc-cad-fix', dataset: { cad: 'fix' }, onchange: () => { set.fix = fix.checked; say(''); keep(); sync(); } });
    ui.fix = fix; ui.two = el('p', { className: 'dc-note', dataset: { cad: 'two' } }); ui.fixBox = el('label', { className: 'dc-cad-check' }, fix, ' ' + tr('cad.fix'));
    ui.layers = el('tbody', {}); ui.same = el('p', { className: 'dc-note', dataset: { cad: 'same' } }); ui.about = el('p', { className: 'dc-note', dataset: { cad: 'about' } });
    ui.say = el('p', { className: 'dc-note dc-note-say', role: 'status', dataset: { cad: 'say' } }); ui.save = button('save', () => void save(), true); ui.styleHead = el('th', { scope: 'col' }, tr('cad.col.style'));
    const plot = el('input', { type: 'text', className: 'dc-input', maxLength: 84, onchange: () => { set = cleanSet({ ...set, [set.ps === 'named' ? 'stb' : 'ctb']: plot.value }); say(''); keep(); sync(); } }); ui.plot = plot; ui.plotBox = row(tr('cad.plotfile'), plot, 'plotfile');
    dlg = el('dialog', { className: 'dc-dialog dc-drule dc-cad', 'aria-labelledby': 'dc-cad-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-cad-h' }, tr('cad.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-drule-body' },
        pick('what', tr('cad.what'), [['sheets', tr('cad.what.sheets')], ['back', tr('cad.what.back')]], () => what, (v) => { what = v; }), ui.about,
        pick('which', tr('cad.which'), [['all', ''], ['one', '']], () => which, (v) => { which = v; }),
        pick('files', tr('cad.files'), [['set', tr('cad.files.set')], ['each', tr('cad.files.each')]], () => set.files, (v) => { set.files = v; }),
        pick('elev', tr('cad.elev'), [['stand', tr('cad.elev.stand')], ['flat', tr('cad.elev.flat')]], () => set.elev, (v) => { set.elev = v; }),
        pick('format', tr('dwg.format.label'), [...CAD_VERSIONS.map((v) => [v, tr('dwg.format.dwg', { year: YEAR[v] })]), ['dxf', tr('cad.format.dxf')]], () => set.format, (v) => { set.format = v; }),
        pick('units', tr('cad.units'), [['mm', tr('cad.units.mm')], ['in', tr('cad.units.in')]], () => set.units, (v) => { set.units = v; }),
        ui.two, ui.fixBox,
        pick('ps', tr('cad.ps'), [['color', tr('cad.ps.color')], ['named', tr('cad.ps.named')]], () => set.ps, (v) => { set.ps = v; }), ui.plotBox,
        ui.fold = el('details', { className: 'dc-cad-layers' }, el('summary', {}, tr('cad.layers')),
          el('p', { className: 'dc-note' }, tr('cad.layers.note')),
          el('div', { className: 'dc-row start' }, button('start.ncs', () => start('ncs')), button('start.dc', () => start('dc')), button('keep', () => void saveSet()), button('open', () => file.click()), file),
          ui.same, el('div', { className: 'dc-cad-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['kind', 'name', 'color', 'lt', 'w', 'plot'].map((k) => el('th', { scope: 'col' }, tr('cad.col.' + k))), ui.styleHead)), ui.layers)))),
      ui.say, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('span', { className: 'dc-note' }, tr('cad.foot')), ui.save)));
    dlg.dataset.cadDlg = ''; root.append(dlg);
  }
  const start = (s) => { const f = freshSet(s); set = { ...set, start: f.start, layers: f.layers }; keep(); sync(); say(tr('cad.started')); };
  /** The table of layers anew. */
  function fillLayers() {
    const change = (id, k, v) => { set = cleanSet({ ...set, layers: { ...set.layers, [id]: { ...set.layers[id], [k]: v } } }); say(''); keep(); sync(); };
    const cell = (id, k, input) => { input.setAttribute('aria-label', tr('cad.kind.' + id) + ': ' + tr('cad.col.' + k)); input.dataset.cadCell = id + '.' + k; return el('td', {}, input); };
    const choose = (id, k, options, v, read) => { const s = el('select', { className: 'dc-select', onchange: () => change(id, k, read(s.value)) }, ...options.map(([o, w]) => el('option', { value: String(o) }, w))); s.value = String(v); return cell(id, k, s); };
    ui.layers.replaceChildren(...KINDS.map((k) => {
      const l = set.layers[k.id], name = el('input', { type: 'text', className: 'dc-input', maxLength: 120, value: l.name, onchange: () => { const v = name.value; change(k.id, 'name', v); if (set.layers[k.id].name !== v.trim()) say(tr('cad.err.name', { name: set.layers[k.id].name })); } });
      const color = el('input', { type: 'number', className: 'dc-input dc-cad-num', min: 1, max: 255, step: 1, value: l.color, onchange: () => { const v = Number(color.value); change(k.id, 'color', v); if (set.layers[k.id].color !== v) say(tr('cad.err.color', { color: set.layers[k.id].color })); } }), plot = el('input', { type: 'checkbox', checked: l.plot, onchange: () => change(k.id, 'plot', plot.checked) });
      const dot = el('span', { className: 'dc-cad-dot', 'aria-hidden': 'true' }); if (COLORS[l.color]) dot.style.background = COLORS[l.color]; else dot.classList.add('is-none');
      const style = el('input', { type: 'text', className: 'dc-input', maxLength: 80, value: l.style, onchange: () => change(k.id, 'style', style.value) }), colorCell = cell(k.id, 'color', color); colorCell.prepend(dot);
      return el('tr', {}, el('th', { scope: 'row' }, tr('cad.kind.' + k.id)), cell(k.id, 'name', name), colorCell, choose(k.id, 'lt', Object.keys(LINETYPES).map((n) => [n, n ? tr('cad.lt.' + n) : tr('cad.lt.solid')]), l.lt, (v) => v), choose(k.id, 'w', WEIGHTS.map((w) => [w, (w / 100).toFixed(2)]), l.w, Number), cell(k.id, 'plot', plot), ...(set.ps === 'named' ? [cell(k.id, 'style', style)] : []));
    }));
  }
  function sync() {
    const all = src.sheets(), one = all[src.at()], sheets = which === 'one' ? [one] : all, two = what === 'sheets' ? twoScales(sheets).map((s) => s.number) : [], back = what === 'back';
    for (const p of Object.values(ui)) if (p.get) p.s.value = p.get();
    ui.what.box.hidden = src.kind !== 'dwg'; ui.which.box.hidden = back; ui.files.box.hidden = back || which === 'one'; ui.elev.box.hidden = !back;
    ui.which.s.options[0].textContent = tr('cad.which.all', { n: all.length }); ui.which.s.options[1].textContent = tr('cad.which.one', { number: one.number });
    ui.about.textContent = tr(back ? 'cad.about.back' : 'cad.about.sheets');
    ui.two.hidden = !two.length; ui.two.textContent = two.length ? tr(set.fix ? 'cad.two.fixed' : 'cad.two', { n: two.length, list: list(two) }) : ''; ui.fixBox.hidden = !two.length; ui.fix.checked = set.fix;
    ui.plot.value = set.ps === 'named' ? set.stb : set.ctb; ui.styleHead.hidden = set.ps !== 'named';
    const same = sameNames(set); ui.same.hidden = !same.length; ui.same.textContent = same.length ? tr('cad.same', { list: same.join(', ') }) : '';
    setTimeout(() => { const on = document.activeElement?.dataset?.cadCell; fillLayers(); if (on) { const c = ui.layers.querySelector(`[data-cad-cell="${on}"]`); c?.focus(); c?.select?.(); } });   // once the Tab key has gone to the next box: it stays there
  }
  async function saveSet() { if (await download(tr('cad.keep.file') + '.json', new Blob([setFile(set, projectName())], { type: 'application/json' }))) say(tr('cad.kept')); }
  async function openFile(input) {
    const f = input.files?.[0]; input.value = ''; if (!f) return;
    const got = f.size > 1e5 ? null : readSetFile(await f.text().catch(() => '')); if (!got) { say(tr('cad.err.file', { file: f.name })); return; }
    set = got; keep(); sync(); say(tr('cad.opened', { file: f.name }));
  }

  /** The drawing files: [{ name, data }] with what there is to say of them. */
  function make(write) {
    const ext = set.format === 'dxf' ? '.dxf' : '.dwg', notes = [], title = projectName(), bytes = (model) => { if (set.format === 'dxf') return dxfBytes(cadDxf(model)); const r = write.writeDwg(model, { version: set.format }); notes.push(...r.report.notes); return r.bytes; };
    if (what === 'back') {
      const r = backModel(src.sheets(), set, { title }); if (!r.views.length) return { none: tr('cad.err.back') };
      if (r.skipped.length) notes.push(tr('cad.note.skipped', { list: list(r.skipped) }));
      return { files: [{ name: safeName() + ' ' + tr('cad.back.file') + ext, data: bytes(r.model) }], notes, done: tr('cad.done.back', { n: r.views.length }) };
    }
    const { sheets, redrawn, changed, gone } = sheetsFor(src, { one: which === 'one', fix: set.fix }); if (gone) return { none: tr('cad.err.gone') };
    if (changed) notes.push(tr('cad.note.changed'));
    const lots = set.files === 'each' && sheets.length > 1 ? sheets.map((s) => [s]) : [sheets], files = [], logos = new Map(), two = new Set(); let views = 0;
    for (const lot of lots) {
      const r = cadModel(lot, set, { title }); views += r.placed.length; for (const q of r.left) if (q.why === 'two') two.add(q.sheet); for (const q of r.logos.values()) logos.set(q.name, q);
      files.push({ name: safeName() + ' ' + (lot.length === 1 ? lot[0].number : tr(src.kind === 'shop' ? 'app.shop.file' : 'app.dwg.file')) + ext, data: bytes(r.model) });
    }
    if (redrawn.length) notes.push(tr('cad.note.redrawn', { list: list(redrawn) })); if (two.size) notes.push(tr('cad.note.two', { list: list([...two]) }));
    const bare = sheets.reduce((a, s) => a + pictures(s), 0), scans = sheets.reduce((a, s) => a + scansBehind(s), 0); if (bare) notes.push(tr('dxf.note.images', { n: bare })); if (scans) notes.push(tr('pc.sheet.cad', { n: scans }));
    if (logos.size) notes.push(tr('tb.dwg.logo', { file: [...logos.keys()].join(', ') }));
    return { files: [...distinctNames(files).files, ...logos.values()], notes, done: tr('cad.done.sheets', { n: sheets.length, views }) };
  }
  async function save() {
    if (busy) return; busy = true; ui.save.disabled = true; say(tr('cad.busy'));
    try {
      const write = set.format === 'dxf' ? null : await writer(); if (set.format !== 'dxf' && !write) { say(tr('dwg.nowriter')); return; }
      await new Promise((r) => setTimeout(r, 20));   // the words above are shown before the work
      if (!dlg.open) return;
      const r = make(write); if (r.none) { say(r.none); return; }
      const ok = await (r.files.length === 1 ? download(r.files[0].name, new Blob([r.files[0].data], { type: 'application/octet-stream' })) : download(safeName() + ' ' + tr('app.dwg.file') + ' ' + (set.format === 'dxf' ? 'DXF' : 'DWG') + '.zip', new Blob([zip(r.files)], { type: 'application/zip' })));
      if (!ok) { say(''); return; }
      const words = [r.done, ...new Set(r.notes)].join(' '); say(words); print(words);
    } catch (e) { console.error(e); say(tr('cad.err.write', { why: String(e?.message || e).slice(0, 200) })); } finally { busy = false; ui.save.disabled = false; }
  }
  return {
    open(kind) {
      src = { kind, ...sources[kind] }; if (!src.sheets()?.length) return;
      if (!dlg) build(); set = read(); if (kind !== 'dwg') what = 'sheets'; which = 'all'; say(''); sync(); dlg.showModal();
    },
  };
}
