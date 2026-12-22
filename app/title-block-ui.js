/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-block-ui.js — the Title blocks window: choose, make, change, import and save title block templates (title-block.js), load the logo and
 * type the project's data. Templates, logo and data stay in this browser (localStorage "detailcraft.titleblocks") or in files the user saves:
 * never put in a project template. The model has them only as printed, in the copies of the sheets issued (issue-copies.js), which go where the model goes.
 *
 * mountTitleBlocks(ctx) → { office(block?), open(), options(), refresh() }
 *   ctx: { settings, setSetting, modelName(), print, download, fileHost, drawList(canvas, list), changed() }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { BUILTIN_BLOCKS, builtinBlock, cleanBlock, cleanOffice, cleanLogo, newOffice, typedFields, fieldLabel, AUTO_FIELDS, PROJECT_FIELDS, drawBlock, listsRevs, isSide } from './title-block.js';
import { readTitleDxf, cropBlock, resizeBlock, snapBox, ownField } from './title-dxf.js';

const KEY = 'detailcraft.titleblocks';

export function mountTitleBlocks(ctx) {
  const { print } = ctx;
  let kept = { own: [], office: newOffice() };
  function read() {
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || 'null');
      kept = { own: (Array.isArray(j?.own) ? j.own.slice(0, 40).map(cleanBlock) : []).filter((b) => b && b.id), office: cleanOffice(j?.office) || newOffice() };
    } catch { kept = { own: [], office: newOffice() }; }
  }
  read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); return true; } catch { print(tr('tb.nosave')); return false; } };
  const current = (block = ctx.settings.block) => (/^tpl:/.test(block) ? block.slice(4) : null);
  /** The template of an id; one this browser does not have falls back to the generic block. */
  const blockOf = (id) => kept.own.find((b) => b.id === id) || builtinBlock(id) || builtinBlock('generic');
  const fieldsNow = () => (Object.hasOwn(kept.office.projects, ctx.modelName()) ? kept.office.projects[ctx.modelName()] : {});
  /** What the sheets are drawn with; block: the one chosen, when the project says its own (sheet-state.js drawOptions). */
  const office = (block) => { const id = current(block); return id === null ? null : { block: blockOf(id), company: kept.office.company, logo: kept.office.logo, fields: fieldsNow() }; };
  const options = () => [...BUILTIN_BLOCKS.map((id) => ['tpl:' + id, tr('tb.name.' + id)]), ...kept.own.map((b) => ['tpl:' + b.id, b.name || b.id])];
  const newId = () => { for (;;) { const id = 'b' + Math.random().toString(36).slice(2, 10); if (!kept.own.some((b) => b.id === id)) return id; } };
  const freeName = (name) => { const has = (n) => kept.own.some((b) => b.name === n); if (!has(name)) return name; for (let i = 2; ; i++) if (!has(name + ' ' + i)) return name + ' ' + i; };

  const btn = (key, onclick, o = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + (o.danger ? ' btn-danger' : ''), disabled: !!o.disabled, dataset: { tb: key }, onclick }, tr('tb.b.' + key));
  const row = (id, label, input) => { input.id = id; return el('div', { className: 'dc-tb-row' }, el('label', { for: id }, label), input); };
  const pick = async (types) => { try { return (await ctx.fileHost.openFile({ types }))?.[0] || null; } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return null; } };
  const listOf = (tpl, values, off, o) => { const items = [], S = { items, P: (pts, st) => items.push({ k: 'path', pts, ...st }), T: (s, x, y, h, q = {}) => items.push({ k: 'text', s, x, y, h, ...q }) }; drawBlock(S, tpl, 2, 2, 1, values, off, o); return { w: tpl.w + 4, h: tpl.h + 4, items }; };

  // ---- the window ----
  let dlg = null, body = null, say = null, mode = null, wasFocus = null;
  function shell() {
    if (dlg) return;
    say = el('p', { className: 'dc-note', role: 'status' });
    body = el('div', { className: 'dc-tb-body' });
    dlg = el('dialog', { className: 'dc-dialog dc-tb', 'aria-labelledby': 'dc-tb-h', dataset: { titleBlocks: '' } }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-tb-h' }, tr('tb.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body, say));
    dlg.addEventListener('close', () => { mode = null; ctx.changed(); wasFocus?.focus?.(); });
    document.body.append(dlg);
  }
  const tell = (s) => { say.textContent = s; };
  function open() { shell(); read(); wasFocus = document.activeElement; if (current() === null) ctx.setSetting('block', 'tpl:generic'); tell(''); mode = null; show(); if (!dlg.open) dlg.showModal(); requestAnimationFrame(paint); }
  let paint = () => {};
  function preview(get) {
    const c = el('canvas', { className: 'dc-tb-canvas', 'aria-label': tr('tb.preview') });
    paint = () => { if (c.isConnected) { const l = get(), r = c.parentElement.clientWidth; c.style.height = Math.round(Math.min(380, Math.max(110, r * l.h / l.w))) + 'px'; ctx.drawList(c, l); } };
    return c;
  }

  // ---- choosing, the logo and the project's data ----
  function show() {
    const id = current() || 'generic', tpl = blockOf(id), own = kept.own.some((b) => b.id === id), off = kept.office, name = ctx.modelName();
    const sel = el('select', { className: 'dc-select', dataset: { tbPick: '' }, onchange: () => { ctx.setSetting('block', sel.value); show(); } }, ...options().map(([v, s]) => el('option', { value: v }, s)));
    sel.value = 'tpl:' + tpl.id;
    const sample = { title: tr('tb.s.title'), subtitle: tr('tb.s.subtitle'), drawing: 'A-C-01', scale: '1:10', sheet: tr('sheet.tb.sheet-of', { n: 1, total: 12 }), paper: 'A1', date: '2026-01-31', rev: 'A', status: tr('issue.st.new'), model: name, ref: '1A2B3C4D', 'rev1.rev': 'A', 'rev1.date': '2026-01-31', 'rev1.note': tr('tb.s.subtitle') };
    const canvas = preview(() => listOf(tpl, { ...sample, project: name, ...fieldsNow() }, off));
    const setField = (f, v) => { const p = { ...fieldsNow() }; if (v.trim()) p[f] = v.trim().slice(0, 200); else delete p[f]; if (Object.keys(p).length) off.projects[name] = p; else delete off.projects[name]; save(); paint(); };
    const typed = typedFields(tpl).filter((f) => f !== 'company'), company = el('input', { className: 'dc-input', type: 'text', maxLength: 100, value: off.company, oninput: () => { off.company = company.value.trim(); save(); paint(); } });
    body.replaceChildren(
      row('dc-tb-pick', tr('tb.choose'), sel),
      el('div', { className: 'dc-tb-view' }, canvas),
      el('div', { className: 'dc-actions' },
        btn('new', () => edit({ ...structuredClone(tpl), id: newId(), name: freeName(tr('tb.copy-of', { name: tpl.name })) }, null)),
        btn('edit', () => edit(structuredClone(tpl), null), { disabled: !own }),
        btn('delete', () => { if (!confirm(tr('tb.delete.ask', { name: tpl.name }))) return; kept.own = kept.own.filter((b) => b.id !== id); save(); ctx.setSetting('block', 'tpl:generic'); show(); tell(tr('tb.deleted', { name: tpl.name })); }, { danger: true, disabled: !own }),
        btn('import', importBlock),
        btn('export', async () => { if (await ctx.download((tpl.name || 'title block').replace(/[\\/:*?"<>|]+/g, '-') + '.json', JSON.stringify(tpl, null, 1) + '\n', 'application/json')) tell(tr('tb.exported')); })),
      el('p', { className: 'dc-note' }, tr('tb.import.hint')),
      el('h3', { className: 'dc-sub' }, tr('tb.office')),
      row('dc-tb-company', fieldLabel('company'), company),
      el('div', { className: 'dc-actions' }, btn('logo', loadLogo), btn('logo-off', () => { off.logo = null; save(); show(); }, { disabled: !off.logo })),
      el('h3', { className: 'dc-sub' }, tr('tb.project', { name })),
      ...(typed.length ? typed.map((f, i) => { const q = el('input', { className: 'dc-input', type: 'text', maxLength: 200, value: fieldsNow()[f] || '', dataset: { tbField: f }, placeholder: f === 'project' ? name : '', oninput: () => setField(f, q.value) }); return row('dc-tb-f' + i, fieldLabel(f, tpl), q); }) : [el('p', { className: 'dc-note' }, tr('tb.nofields'))]),
      el('div', { className: 'dc-actions' },
        btn('data-save', async () => { if (await ctx.download(tr('tb.data.file') + '.json', JSON.stringify(off, null, 1) + '\n', 'application/json')) tell(tr('tb.data.saved')); }),
        btn('data-load', async () => {
          const f = await pick([{ description: 'DetailCraft office data', extensions: ['.json'] }]);   // i18n-ignore: a file type label
          if (!f) return;
          let o = null; try { o = cleanOffice(JSON.parse(await f.text())); } catch { o = null; }
          if (!o) { tell(tr('tb.data.bad', { file: f.name })); return; }
          kept.office = { ...o, company: o.company || off.company, logo: o.logo || off.logo, projects: { ...off.projects, ...o.projects } };   // the projects the file does not name stay
          save(); show(); tell(tr('tb.data.loaded', { n: Object.keys(o.projects).length }));
        })),
      el('p', { className: 'dc-note' }, tr('tb.private')));
    requestAnimationFrame(() => paint());
  }
  async function loadLogo() {
    const f = await pick([{ description: 'PNG, JPEG, SVG, WebP', extensions: ['.png', '.jpg', '.jpeg', '.svg', '.webp'] }]);
    if (!f) return;
    const logo = await pictureOf(f).catch(() => null);
    if (!logo) { tell(tr('tb.logo.bad', { file: f.name })); return; }
    kept.office.logo = logo;
    if (save()) tell(tr('tb.logo.done'));
    show();
  }
  /** A picture file as a JPEG on white, small enough to keep: read and drawn here, never sent. */
  async function pictureOf(file) {
    const ext = /\.(\w+)$/.exec(file.name)?.[1].toLowerCase(), type = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }[ext];
    if (!type) return null;
    const url = URL.createObjectURL(new Blob([await file.bytes()], { type }));
    try {
      const img = new Image(); img.src = url; await img.decode();
      const w0 = img.naturalWidth || 600, h0 = img.naturalHeight || 200;
      for (const most of [1400, 1000, 700, 400]) {
        const k = type === 'image/svg+xml' ? most / Math.max(w0, h0) : Math.min(1, most / Math.max(w0, h0)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
        const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        const q = cleanLogo(c.toDataURL('image/jpeg', 0.95)); if (q) return q;
      }
      return null;
    } finally { URL.revokeObjectURL(url); }
  }
  async function importBlock() {
    const f = await pick([{ description: 'DXF, DetailCraft title block', extensions: ['.dxf', '.json'] }]);
    if (!f) return;
    if (/\.json$/i.test(f.name)) {
      let b = null; try { b = cleanBlock(JSON.parse(await f.text())); } catch { b = null; }
      if (!b) { tell(tr('tb.import.bad', { file: f.name })); return; }
      b = { ...b, id: newId(), name: freeName(b.name || f.name.replace(/\.json$/i, '')) }; kept.own.push(b);
      if (save()) { ctx.setSetting('block', 'tpl:' + b.id); show(); tell(tr('tb.imported.done', { name: b.name })); }
      return;
    }
    let r;
    try { r = readTitleDxf(await f.bytes(), f.name.replace(/\.dxf$/i, '').slice(0, 60)); } catch (err) { tell(tr(['binary', 'not-dxf', 'empty'].includes(err.message) ? 'tb.dxf.' + err.message : 'tb.dxf.not-dxf', { file: f.name })); return; }
    edit({ ...r.block, id: newId(), name: freeName(r.block.name) }, r);
    tell([tr('tb.dxf.read', { n: r.was.size }), r.size === 'sheet' ? tr('tb.dxf.sheet') : '', r.skipped ? tr('tb.dxf.skipped', { n: r.skipped }) : ''].filter(Boolean).join(' '));
  }

  // ---- the editor: a new block, one of the user's, or one just read from a DXF (each text beside the field it was taken for) ----
  function edit(tpl, from) {
    let sel = null, area = null, drag = null;
    const was = from?.was || new Map();
    const texts = () => tpl.items.filter((q) => q.k === 'text');
    const canvas = preview(() => {
      const l = listOf(tpl, {}, kept.office, { names: true }), mark = (b, w) => l.items.push({ k: 'path', pts: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => [x + 2, y + 2]), closed: true, w, dash: [1.5, 1] });
      if (sel) mark(boxOf(sel), 0.5);
      if (area) mark(area, 0.7);
      return l;
    });
    const boxOf = (q) => (q.k === 'line' ? { x0: Math.min(...q.pts.map((p) => p[0])) - 0.5, x1: Math.max(...q.pts.map((p) => p[0])) + 0.5, y0: Math.min(...q.pts.map((p) => p[1])) - 0.5, y1: Math.max(...q.pts.map((p) => p[1])) + 0.5 }
      : q.k === 'logo' ? { x0: q.x, x1: q.x + q.w, y0: q.y, y1: q.y + q.h } : (() => { const w = Math.min(q.room || 60, Math.max(6, q.s.length * q.h * 0.55)), x = q.align === 'center' ? q.x - w / 2 : q.align === 'right' ? q.x - w : q.x; return { x0: x, x1: x + w, y0: q.y - q.h * 0.3, y1: q.y + q.h }; })());
    const at = (e) => { const r = canvas.getBoundingClientRect(), m = canvas._map; return [((e.clientX - r.left) * m.dpr - m.ox) / m.k - 2, (m.oy - (e.clientY - r.top) * m.dpr) / m.k - 2]; };
    canvas.addEventListener('pointerdown', (e) => { if (!canvas._map) return; drag = at(e); area = null; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const p = at(e); if (Math.hypot(p[0] - drag[0], p[1] - drag[1]) < tpl.w * 0.01) return; area = { x0: Math.max(0, Math.min(p[0], drag[0])), x1: Math.min(tpl.w, Math.max(p[0], drag[0])), y0: Math.max(0, Math.min(p[1], drag[1])), y1: Math.min(tpl.h, Math.max(p[1], drag[1])) }; paint(); });
    canvas.addEventListener('pointerup', () => {
      if (!drag) return;
      const [x, y] = drag; drag = null;
      if (!area) { const hit = tpl.items.filter((q) => { const b = boxOf(q); return x >= b.x0 - 0.7 && x <= b.x1 + 0.7 && y >= b.y0 - 0.7 && y <= b.y1 + 0.7; }).sort((a, b) => size(a) - size(b))[0]; sel = hit || null; } else area = snapBox(tpl, area, tpl.w * 0.015);
      rows();
    });
    const size = (q) => { const b = boxOf(q); return (q.k === 'line' ? 1e6 : 0) + (b.x1 - b.x0) * (b.y1 - b.y0); };
    const name = el('input', { className: 'dc-input', type: 'text', maxLength: 60, value: tpl.name, oninput: () => { tpl.name = name.value; } });
    const numIn = (v, on, o = {}) => { const q = el('input', { className: 'dc-input dc-tb-num', type: 'number', step: '0.5', value: String(Math.round(v * 100) / 100), 'aria-label': o.label, title: o.label || '', onchange: () => { const x = Number(q.value); if (q.value !== '' && Number.isFinite(x)) on(x); rows(); } }); return q; };
    const width = el('span', { className: 'dc-tb-size' }), cut = btn('crop', () => { tpl = cropped(area); area = null; sel = null; rows(); tell(tr('tb.cropped')); });
    function cropped(b) { const c = cropBlock(tpl, b), kept2 = texts().filter((q) => q.x >= b.x0 && q.x <= b.x1 && q.y >= b.y0 && q.y <= b.y1); c.items.filter((q) => q.k === 'text').forEach((q, i) => { if (was.has(kept2[i])) was.set(q, was.get(kept2[i])); }); return c; }
    const table = el('div', { className: 'dc-tb-items' });
    const add = (it) => { tpl.items.push(it); sel = it; rows(); };
    const fieldNames = () => [...new Set([...PROJECT_FIELDS, ...AUTO_FIELDS, ...typedFields(tpl)])];
    function setField(q, f) {
      if (f === '+') { const s = prompt(tr('tb.field.ask')); if (!s?.trim()) { rows(); return; } const id = ownField(s); tpl.labels = { ...tpl.labels, [id]: s.trim().slice(0, 40) }; f = id; }
      const old = was.get(q), label = /^([^:{]{1,40}:)/.exec(q.s)?.[1];
      q.s = f === '' ? (old || q.s.replace(/\{([^}]*)\}/g, (_, x) => fieldLabel(x, tpl))) : label ? label + ' {' + f + '}' : '{' + f + '}';
      if (f !== '' && old === undefined) was.set(q, null);
      rows();
    }
    function rows() {
      width.replaceChildren(numIn(tpl.w, (x) => { if (x >= 20 && x <= 1200) { const old = texts(), c = resizeBlock(tpl, x); c.items.filter((q) => q.k === 'text').forEach((q, i) => { if (was.has(old[i])) was.set(q, was.get(old[i])); }); tpl = c; sel = null; area = null; } }, { label: tr('tb.width') }), ' × ' + Math.round(tpl.h * 10) / 10 + ' mm' + (isSide(tpl) ? ' — ' + tr('tb.side') : ''));
      cut.disabled = !(area && area.x1 - area.x0 >= 20 && area.y1 - area.y0 >= 8);
      const line = (q) => {
        const only = /^(?:[^:{]{1,40}:\s*)?\{([\w.-]+)\}$/.exec(q.s)?.[1] || '', old = was.get(q);
        const s = el('input', { className: 'dc-input', type: 'text', maxLength: 200, value: q.s, 'aria-label': tr('tb.text'), onfocus: () => { if (sel !== q) { sel = q; mark(); paint(); } }, oninput: () => { if (s.value.trim()) { q.s = s.value; paint(); } } });
        const f = el('select', { className: 'dc-select', 'aria-label': tr('tb.field'), dataset: { tbItem: '' }, onchange: () => setField(q, f.value) }, el('option', { value: '' }, tr('tb.fixed')), ...fieldNames().map((x) => el('option', { value: x }, fieldLabel(x, tpl))), el('option', { value: '+' }, tr('tb.field.new')));
        f.value = only;
        const tr1 = el('div', { className: 'dc-tb-item' }, s, f, el('span', { className: 'dc-note' }, old ? tr('tb.was', { text: old }) : ''));
        tr1._item = q;
        return tr1;
      };
      table.replaceChildren(...texts().map(line)); mark(); tools(); paint();
    }
    const mark = () => { for (const r of table.children) { const on = r._item === sel; r.classList.toggle('is-on', on); if (on) r.scrollIntoView({ block: 'nearest' }); } tools(); };
    const bar = el('div', { className: 'dc-actions dc-tb-tools' });
    function tools() {
      if (!sel) { bar.replaceChildren(el('span', { className: 'dc-note' }, tr('tb.pick-hint'))); return; }
      const q = sel, set = (k) => (x) => { q[k] = x; }, n = (k, o) => numIn(q[k] ?? 0, o || set(k), { label: tr('tb.p.' + k) }), named = (k, o) => el('label', {}, tr('tb.p.' + k) + ' ', n(k, o));
      const move = (dx, dy) => { if (q.k === 'line') q.pts = q.pts.map(([x, y]) => [x + dx, y + dy]); else { q.x += dx; q.y += dy; } };
      const parts = q.k === 'line' ? [el('label', {}, tr('tb.p.x') + ' ', numIn(q.pts[0][0], (x) => move(x - q.pts[0][0], 0), { label: tr('tb.p.x') })), el('label', {}, tr('tb.p.y') + ' ', numIn(q.pts[0][1], (y) => move(0, y - q.pts[0][1]), { label: tr('tb.p.y') })),
        ...(q.pts.length === 2 ? [el('label', {}, tr('tb.p.x2') + ' ', numIn(q.pts[1][0], (x) => { q.pts[1][0] = x; }, { label: tr('tb.p.x2') })), el('label', {}, tr('tb.p.y2') + ' ', numIn(q.pts[1][1], (y) => { q.pts[1][1] = y; }, { label: tr('tb.p.y2') }))] : [])]
        : q.k === 'logo' ? [named('x'), named('y'), named('w'), named('h')] : [named('x'), named('y'), named('h', (x) => { if (x > 0) q.h = x; }), named('room', (x) => { if (x > 0) q.room = x; else delete q.room; }),
          el('label', {}, (() => { const c = el('input', { type: 'checkbox', checked: !!q.bold, onchange: () => { q.bold = c.checked; paint(); } }); return c; })(), ' ' + tr('tb.p.bold')),
          (() => { const a = el('select', { className: 'dc-select', 'aria-label': tr('tb.p.align'), onchange: () => { q.align = a.value; paint(); } }, ...['left', 'center', 'right'].map((x) => el('option', { value: x }, tr('tb.al.' + x)))); a.value = q.align || 'left'; return a; })()];
      bar.replaceChildren(...parts, btn('remove', () => { tpl.items = tpl.items.filter((x) => x !== q); sel = null; rows(); }, { danger: true }));
    }
    const mid = () => [Math.round(tpl.w * 0.4), Math.round(tpl.h * 0.5)];
    body.replaceChildren(
      row('dc-tb-name', tr('tb.name'), name), el('div', { className: 'dc-tb-row' }, el('span', {}, tr('tb.size')), width),
      el('div', { className: 'dc-tb-view' }, canvas), bar,
      el('div', { className: 'dc-actions' }, btn('add-text', () => add({ k: 'text', x: mid()[0], y: mid()[1], h: 2.8, s: tr('tb.text') })), btn('add-line', () => add({ k: 'line', pts: [[0, mid()[1]], [tpl.w, mid()[1]]], w: 0.25 })), btn('add-logo', () => { const q = tpl.items.find((x) => x.k === 'logo'); if (q) { sel = q; rows(); } else add({ k: 'logo', x: 3, y: 3, w: Math.min(50, tpl.w / 3), h: Math.min(20, tpl.h / 2) }); }), cut),
      el('p', { className: 'dc-note' }, tr('tb.edit.hint')), table,
      el('div', { className: 'dc-actions' },
        el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { tb: 'keep' }, onclick: () => {
          const b = cleanBlock({ ...tpl, name: tpl.name.trim() || tr('tb.imported') });
          if (!b || !b.items.length) { tell(tr('tb.keep.bad')); return; }
          const used = new Set(typedFields(b)); b.labels = Object.fromEntries(Object.entries(b.labels).filter(([k]) => used.has(k)));
          const i = kept.own.findIndex((x) => x.id === b.id), before = kept.own.slice(); if (i >= 0) kept.own[i] = b; else kept.own.push(b);
          if (!save()) { kept.own = before; tell(tr('tb.nosave')); return; }
          ctx.setSetting('block', 'tpl:' + b.id); show(); tell(tr('tb.kept', { name: b.name }) + (listsRevs(b) ? '' : ' ' + tr('tb.norevs')));
        } }, tr('tb.b.keep')), btn('cancel', () => { show(); tell(''); })));
    rows(); requestAnimationFrame(() => paint());
  }
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { read(); if (dlg?.open && !body.querySelector('.dc-tb-items')) show(); } });
  window.addEventListener('resize', () => { if (dlg?.open) paint(); });
  return { office, open, options };
}
