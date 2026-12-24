/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-ui.js — the window "Check the NC files": every part mark with its file or the reason it has none, the file read back as a picture and a list of what
 * it has, the choices of each machine, and files from elsewhere to look at. What is drawn comes from the file's text alone (nc-view.js).
 *
 *   mountNc({ built, marks, settings (getters), set(opt) → nc-set.js ncSet's, zipped(set) → what was saved, print, download, fileHost, storage() }) → { open(mark?) }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { withUnits, lenText } from './dim-style.js';
import { NC_DEFAULTS, NC_FULL, PLACEHOLDERS, MAX_MACHINES, cleanOptions, namePatternError, readMachines, writeMachines } from './nc-machine.js';
import { viewOf, against, VIEW_LIMITS } from './nc-view.js';
import { flatDxf } from './nc-file.js';

const NS = 'http://www.w3.org/2000/svg', COLOR = { steel: '#dbe4ea', edge: '#1f2d36', hole: '#b3261e', mark: '#1b5e9b', bevel: '#a45a00', bend: '#6a1b9a', text: '#37474f' };
const svg = (tag, a = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); n.append(...kids); return n; };
const r2 = (v) => Math.round(v * 100) / 100;

/** How high its faces and its section are together. */
const heightOf = (view) => view.faces.reduce((n, F) => n + F.w, 0) + (view.section.length ? 2 * Math.max(0, ...view.section.flat().map((p) => p[1])) : 0);

/** The file as a picture: its faces one under the other, x to the right from the same line, [from, to] of the length. */
export function picture(view, from, to) {
  const span = Math.max(1, to - from), gap = Math.max(span * 0.035, 12), size = Math.max(span / 62, heightOf(view) / 24), tall = view.faces.reduce((n, F) => n + F.w + gap + size * 1.6, 0), sec = view.section.length ? Math.max(1, ...view.section.flat().map((p) => p[1])) : 0, secH = sec ? Math.min(span * 0.2, sec * 2) : 0;
  const root = svg('svg', { viewBox: [r2(from - span * 0.02), 0, r2(span * 1.04), r2(tall + (sec ? secH + size * 1.6 + gap : 0))].join(' '), role: 'img', 'aria-label': tr('ncui.picture'), class: 'dc-nc-pic' }), thin = { 'vector-effect': 'non-scaling-stroke' };
  const seen = (x) => x > from - span * 0.1 && x < to + span * 0.1, words = (x, y, s, o = {}) => { const n = svg('text', { x: r2(x), y: r2(y), 'font-size': r2(o.h || size), fill: o.fill || COLOR.text }); n.textContent = s; return n; };
  let top = 0;
  for (const F of view.faces) {
    top += size * 1.6;
    root.append(words(from, top - size * 0.4, tr(/^RO/.test(view.header.code || '') && F.w > (view.header.height || 0) * 2 ? 'ncui.face.round' : 'ncui.face.' + F.face) + ' (' + F.face + ')'));
    const Y = (y) => top + F.w - y, path = (l, closed = true) => l.map(([x, y], i) => (i ? 'L' : 'M') + r2(x) + ' ' + r2(Y(y))).join('') + (closed ? 'Z' : '');
    root.append(svg('path', { d: [...F.outer, ...F.inner].map((l) => path(l)).join(''), fill: COLOR.steel, stroke: COLOR.edge, 'stroke-width': 1.2, 'fill-rule': 'evenodd', ...(F.plain ? { 'stroke-dasharray': '5 3' } : {}), ...thin }));
    if (F.face === 'v') for (const b of view.bends) root.append(svg('line', { x1: r2(b.a[0]), y1: r2(Y(b.a[1])), x2: r2(b.b[0]), y2: r2(Y(b.b[1])), stroke: COLOR.bend, 'stroke-width': 1.5, 'stroke-dasharray': '8 4', ...thin }), words(b.a[0] + size * 0.3, Y(b.a[1]) - size * 0.4, r2(b.angle) + '° R' + r2(b.r), { fill: COLOR.bend }));
    for (const m of F.marks) root.append(svg('path', { d: path(m.pts, m.closed), fill: 'none', stroke: COLOR.mark, 'stroke-width': 1.4, 'stroke-dasharray': m.ink === 'PU' ? '2 3' : '6 3', ...thin }));
    for (const b of F.bevels) root.append(svg('line', { x1: r2(b.a[0]), y1: r2(Y(b.a[1])), x2: r2(b.b[0]), y2: r2(Y(b.b[1])), stroke: COLOR.bevel, 'stroke-width': 3, ...thin }), words(Math.min(Math.max((b.a[0] + b.b[0]) / 2 + size * 0.4, from), to - size * 7), Y((b.a[1] + b.b[1]) / 2) - size * 0.3, b.values.map(r2).join(' / '), { fill: COLOR.bevel }));
    for (const h of F.holes) if (seen(h.x)) {
      const to2 = h.to || [h.x, h.y], small = h.d < span / 90;
      root.append(svg('line', { x1: r2(h.x), y1: r2(Y(h.y)), x2: r2(to2[0] + 1e-3), y2: r2(Y(to2[1])), stroke: COLOR.hole, 'stroke-width': r2(h.d), 'stroke-linecap': 'round' }), svg('line', { x1: r2(h.x), y1: r2(Y(h.y)), x2: r2(to2[0] + 1e-3), y2: r2(Y(to2[1])), stroke: small ? COLOR.hole : '#fff', 'stroke-width': r2(h.d * 0.8), 'stroke-linecap': 'round' }));
    }
    for (const s of F.sign) if (seen(s.x)) root.append(words(s.x, Y(s.y), s.text, { h: Math.max(s.h, size * 0.8), fill: COLOR.mark }));
    top += F.w + gap;
  }
  if (sec) {   // the section, under the faces, larger than they are
    const k = secH / sec, y0 = top + size * 1.6;
    root.append(words(from, y0 - size * 0.4, tr('ncui.face.section')), svg('path', { d: view.section.map((l) => l.map(([z, y], i) => (i ? 'L' : 'M') + r2(from + z * k) + ' ' + r2(y0 + (sec - y) * k)).join('') + 'Z').join(''), fill: COLOR.steel, stroke: COLOR.edge, 'stroke-width': 1.2, 'fill-rule': 'evenodd', ...thin }));
  }
  return root;
}

/** What the file has, line by line: [[text, 'ok' | 'look' | '']]. */
export function checkList(view, row = null, say = (v) => String(r2(v))) {
  const c = view.counts, out = [], add = (key, more, how = '') => out.push([tr('ncui.has.' + key, more), how]), has = row?.has || {}, bad = [...view.problems, ...(row ? against(view, row.part, has) : [])];
  bad.forEach((p) => out.push([p, 'look']));
  if (!bad.length) add(row ? 'same' : 'sound', {}, 'ok');
  add('length', { length: say(view.length) });
  if (view.section.length) add('section'); else { const n = view.faces.filter((F) => !F.plain).length; add(n ? 'faces' : 'plain', { n }); }
  add(c.slotted ? 'holes-slotted' : 'holes', { n: c.holes, slotted: c.slotted });
  if (c.inner) add('openings', { n: c.inner });
  if (has.unrolled) add('unrolled', { deg: has.seam });
  if (has.slots) add('slots', { n: has.slots });
  if (has.access) add('access', { n: has.access });
  if (has.rbs) add('rbs', { n: has.rbs });
  if (has.shorter) add('shorter', { d: say(has.shorter) });
  if (view.cuts.length) add('cuts', { n: view.cuts.length });
  if (c.bevels) add('bevels', { n: c.bevels });
  if (c.bends) add('bends', { n: c.bends });
  if (c.marks) add('marks', { n: c.marks });
  add(c.sign ? 'sign' : 'nosign', {}, !c.sign && row?.unsigned ? 'look' : '');
  if (row?.unmarked) add('differ', {}, 'look');
  for (const k of has.left || []) add('left-' + k, {}, 'look');
  view.notes.forEach((n) => out.push([n, '']));
  return out;
}

export function mountNc(ctx) {
  const { print } = ctx;
  let dlg = null, body = null, was = null, opt = null, now = '', set = null, pick = 0, only = 'all', part = 'all', other = null, status = null;
  const say = (v) => withUnits(ctx.settings.dims, () => lenText(v)), list = () => readMachines(ctx.storage()).list;
  const button = (id, text, onclick, o = {}) => el('button', { type: 'button', className: (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: !!o.off, dataset: { nc: id }, onclick }, text);
  const tell = (text) => { status.textContent = text; };
  const look = (r) => !r.text || r.unmarked || r.unsigned || r.has.left.length || r.bad;
  const dirty = () => JSON.stringify(opt) !== JSON.stringify(list().find((m) => m.name === now)?.opt || cleanOptions({}));

  function make() {
    set = ctx.set(opt);
    for (const r of set.rows) if (r.text) { r.view = viewOf(r.text); r.bad = r.view.problems.length + against(r.view, r.part, r.has).length; }
    pick = Math.min(pick, Math.max(0, set.rows.length - 1));
  }
  function change(patch) { opt = cleanOptions({ ...opt, ...patch }); make(); show(); }
  function choose(name) {
    const m = readMachines(ctx.storage()), got = m.list.find((q) => q.name === name);
    if (!writeMachines(ctx.storage(), { list: m.list, now: got ? name : '' })) tell(tr('ncui.no-store'));
    now = got ? name : ''; opt = cleanOptions(got?.opt || {}); make(); show();
  }
  function keep(name) {
    const m = readMachines(ctx.storage()), clean = cleanOptions({ name }).name.slice(0, 40), rest = m.list.filter((q) => q.name !== clean);
    if (!String(name).trim()) { tell(tr('ncui.machine.noname')); return; }
    if (rest.length >= MAX_MACHINES) { tell(tr('ncui.machine.many', { n: MAX_MACHINES })); return; }
    if (!writeMachines(ctx.storage(), { list: [...rest, { name: clean, opt }], now: clean })) { tell(tr('ncui.no-store')); return; }
    now = clean; show(); tell(tr('ncui.machine.kept', { name: clean }));
  }
  function drop() {
    if (!window.confirm(tr('ncui.machine.drop-ask', { name: now }))) return;
    const m = readMachines(ctx.storage()); writeMachines(ctx.storage(), { list: m.list.filter((q) => q.name !== now), now: '' }); choose('');
  }

  // ---- the machine's choices ----
  function choices() {
    const row = (id, label, input, note) => { input.id = 'dc-nc-' + id; return el('div', { className: 'dc-tb-row' }, el('label', { for: input.id }, label), input, ...(note ? [el('span', { className: 'dc-note' }, note)] : [])); };
    const select = (k, vals) => el('select', { className: 'dc-select', dataset: { ncSet: k }, onchange: (e) => change({ [k]: e.target.value }) }, ...vals.map((v) => el('option', { value: v, selected: v === opt[k] }, tr('ncui.opt.' + k + '.' + v))));
    const check = (k) => el('label', { className: 'dc-nc-check' }, el('input', { type: 'checkbox', checked: opt[k], dataset: { ncSet: k }, onchange: (e) => change({ [k]: e.target.checked }) }), ' ' + tr('ncui.opt.' + k));
    const text = (k, w) => el('input', { type: 'text', className: 'dc-input', maxLength: w, value: opt[k], dataset: { ncSet: k }, onchange: (e) => {
      const why = k === 'name' ? namePatternError(e.target.value) : null;
      if (why) { tell(tr('ncui.name.bad-' + why, { words: PLACEHOLDERS.map((p) => '{' + p + '}').join(' ') })); e.target.value = opt[k]; return; }
      tell(''); change({ [k]: e.target.value });
    } });
    const name = el('input', { type: 'text', id: 'dc-nc-mname', className: 'dc-input', maxLength: 40, value: now, dataset: { nc: 'mname' } });
    return el('details', { className: 'dc-nc-opt', open: !!body.querySelector('.dc-nc-opt')?.open }, el('summary', {}, tr('ncui.choices')),
      el('div', { className: 'dc-actions' }, button('plain', tr('ncui.preset.plain'), () => change({ ...NC_DEFAULTS })), button('full', tr('ncui.preset.full'), () => change({ ...NC_FULL, each: opt.each, name: opt.name, ext: opt.ext }))),
      row('marks', tr('ncui.opt.marks'), select('marks', ['none', 'plates', 'all'])), row('ink', tr('ncui.opt.ink'), select('ink', ['KO', 'PU'])),
      el('div', { className: 'dc-nc-checks' }, ...['sign', 'cuts', 'sections', 'bends', 'bevels', 'round'].map(check)),
      row('each', tr('ncui.opt.each'), select('each', ['mark', 'piece'])), row('name', tr('ncui.opt.name'), text('name', 60), tr('ncui.name.words', { words: PLACEHOLDERS.map((p) => '{' + p + '}').join(' ') })), row('ext', tr('ncui.opt.ext'), text('ext', 5)),
      el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-nc-mname' }, tr('ncui.machine.name')), name, button('keep', tr('ncui.machine.keep'), () => keep(name.value)), ...(now ? [button('drop', tr('ncui.machine.drop'), drop)] : [])));
  }

  // ---- one file ----
  function sheet(row, foreign) {
    const v = foreign ? foreign.view : row.view, box = el('div', { className: 'dc-nc-one' }), title = foreign ? foreign.name : row.mark + ' · ' + (row.part?.profileName || '') + ' · ' + tr('ncui.pieces', { n: row.count });
    box.append(el('h3', { className: 'dc-h' }, title));
    const flat = !foreign && row.part && ['PL', 'CHS'].includes(row.part.profile.kind) ? flatDxf(row.part, row.mark) : null;
    const dxf = flat ? [button('dxf', tr('ncui.dxf.' + flat.kind), async () => { const name = String(row.mark).replace(/[^\w.+-]+/g, '-') + (flat.kind === 'tube' ? ' unrolled' : '') + '.dxf'; if (await ctx.download(name, flat.data, 'application/dxf')) tell(tr('ncui.saved', { file: name })); })] : [];
    if (!v) { box.append(el('p', { className: 'dc-nc-why', dataset: { nc: 'why' } }, row.why || tr('ncui.gone')), el('div', { className: 'dc-actions' }, ...dxf)); return box; }
    const L = Math.max(1, v.length), near = Math.min(L, Math.max(3 * heightOf(v), 300)), long = L > near * 1.4, range = { all: [0, L], start: [0, near], end: [L - near, L] }[long ? part : 'all'];
    if (long) box.append(el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr('ncui.part') }, ...['all', 'start', 'end'].map((k) => { const b = button('part-' + k, tr('ncui.part.' + k), () => { part = k; show(); }); b.setAttribute('aria-pressed', String(part === k)); return b; })));
    box.append(el('div', { className: 'dc-nc-view' }, picture(v, ...range)));
    box.append(el('ul', { className: 'dc-nc-list', dataset: { nc: 'list' } }, ...checkList(v, foreign ? null : row, say).map(([text, how]) => el('li', { className: how ? 'is-' + how : '' }, text))));
    if (!foreign) box.append(el('div', { className: 'dc-actions' }, button('one', tr('ncui.save-one', { file: row.files[0] }), async () => { if (await ctx.download(row.files[0], row.text, 'text/plain')) tell(tr('ncui.saved', { file: row.files[0] })); }), ...dxf));
    box.append(el('details', {}, el('summary', {}, tr('ncui.text')), el('pre', { className: 'dc-nc-text' }, (foreign ? foreign.text : row.text).slice(0, 60000))));
    return box;
  }
  async function openOther() {
    let files;
    try { files = await ctx.fileHost.openFile({ types: [{ description: 'DSTV NC', extensions: ['.nc1', '.nc', '.dstv'] }] }); } catch (err) { tell(tr('file.open.failed', { error: err.message || String(err) })); return; }   // i18n-ignore: a file type label
    const f = files?.[0];
    if (!f) return;
    try { if (f.size > VIEW_LIMITS.bytes) throw new Error(tr('nc.read.too-big')); const text = await f.text(); other = { name: String(f.name || '').slice(0, 80), text, view: viewOf(text) }; tell(''); show(); } catch (err) { tell(err.message || String(err)); }
  }

  function show() {
    const keepScroll = body.querySelector('.dc-nc-marks')?.scrollTop || 0, focus = document.activeElement?.dataset, rows = set.rows.map((r, i) => [r, i]).filter(([r]) => only === 'all' || (only === 'none' ? !r.text : look(r))), ready = set.rows.filter((r) => r.text).length;
    const m = el('select', { className: 'dc-select', id: 'dc-nc-machine', dataset: { nc: 'machine' }, onchange: () => choose(m.value) }, el('option', { value: '', selected: !now }, tr('ncui.machine.plain')), ...list().map((q) => el('option', { value: q.name, selected: q.name === now }, q.name)));
    const filter = el('select', { className: 'dc-select', 'aria-label': tr('ncui.filter'), dataset: { nc: 'filter' }, onchange: () => { only = filter.value; other = null; show(); } }, ...['all', 'look', 'none'].map((k) => el('option', { value: k, selected: k === only }, tr('ncui.filter.' + k))));
    if (!other && rows.length && !rows.some(([, i]) => i === pick)) pick = rows[0][1];
    const items = rows.map(([r, i]) => el('button', { type: 'button', className: 'dc-nc-mark' + (i === pick && !other ? ' is-on' : ''), 'aria-pressed': String(i === pick && !other), dataset: { ncMark: r.mark }, onclick: () => { pick = i; other = null; tell(''); show(); } },
      el('span', { className: 'dc-nc-dot ' + (!r.text ? 'is-none' : r.bad ? 'is-bad' : look(r) ? 'is-look' : 'is-ok'), 'aria-hidden': 'true' }), el('span', {}, r.mark), el('span', { className: 'dc-note' }, r.part?.profileName || ''), el('span', { className: 'visually-hidden' }, tr(!r.text ? 'ncui.state.none' : look(r) ? 'ncui.state.look' : 'ncui.state.ok'))));
    body.replaceChildren(
      el('p', { className: 'dc-nc-try' }, tr('ncui.try')),
      el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-nc-machine' }, tr('ncui.machine')), m, ...(dirty() ? [el('span', { className: 'dc-note', dataset: { nc: 'dirty' } }, tr('ncui.machine.dirty'))] : [])),
      choices(),
      el('div', { className: 'dc-actions' }, button('all', tr('ncui.save-all', { n: set.files.length }), () => ctx.zipped(set).then((s) => { if (s) tell(s); }), { main: true, off: !set.files.length }), button('open', tr('ncui.open'), openOther)),
      el('p', { className: 'dc-note', dataset: { nc: 'count' } }, tr('ncui.count', { ready, none: set.rows.length - ready })),
      el('div', { className: 'dc-nc' }, el('div', { className: 'dc-nc-side' }, filter, el('div', { className: 'dc-nc-marks' }, ...(items.length ? items : [el('p', { className: 'dc-note' }, tr('ncui.filter.empty'))]))),
        other ? sheet(null, other) : rows.length ? sheet(set.rows[pick]) : el('div', {})));
    body.querySelector('.dc-nc-marks').scrollTop = keepScroll;
    for (const k of ['nc', 'ncSet', 'ncMark']) if (focus?.[k]) [...body.querySelectorAll('[data-' + k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ']')].find((n) => n.dataset[k] === focus[k])?.focus();
  }
  function open(mark) {
    if (!dlg) {
      status = el('p', { className: 'dc-note', role: 'status', dataset: { nc: 'status' } }); body = el('div', { className: 'dc-tb-body' });
      dlg = el('dialog', { className: 'dc-dialog dc-tb dc-nc-win', 'aria-labelledby': 'dc-nc-h', dataset: { ncWin: '' } }, el('div', { className: 'dc-dlg' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-nc-h' }, tr('ncui.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body, status));
      dlg.addEventListener('close', () => { set = null; other = null; was?.focus?.(); });
      document.body.append(dlg);
    }
    if (!ctx.marks.parts.length) { print(tr('app.export.nothing')); return; }
    const m = readMachines(ctx.storage()); now = m.now; opt = cleanOptions(m.list.find((q) => q.name === now)?.opt || {}); was = document.activeElement; part = 'all'; only = 'all'; pick = 0; tell('');
    make(); const at = mark ? set.rows.findIndex((r) => r.mark === mark) : -1; if (at >= 0) pick = at;
    show(); if (!dlg.open) dlg.showModal();
    body.querySelector('.dc-nc-mark.is-on')?.scrollIntoView({ block: 'nearest' });
  }
  return { open };
}
