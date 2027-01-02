/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-follow-ui.js — the second view of the Clashes tab: the rules (clash-rules.js), the check by them (clash-run.js), its results with their state (clash-book.js), going to each, a
 * picture of it, the workbook and the report.
 *
 *   mountClashFollow(ctx) → { panel(), run(), last() → the last check | null, forget(), issues(all) → makes issues of the clashes marked or shown (all: of every one), bcf-ui.js }
 *     ctx: { ST, root, print, edit, renderReport, setTool, setSelection, exists, hiddenPhases, download, safeName, numIn, restoreFocus, author() → name }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { clashRun } from './clash-run.js';
import { rulesOf, setRules, newRuleId, sayRule, sayGroup, sayKind, RULE_KINDS, GROUPS, COVER_GROUPS, firstRules, isCloud, GENERIC_RULES, COVER_RULES, STOP_RULES, usesCoverRules, MASONRY_GROUPS, MASONRY_RULES, namesSheets, hasStops, namesStops } from './clash-rules.js';
import { judge, setBook, setState, STATES } from './clash-book.js';
import { sayPiece, sayWhat, nearOf, spanOf, cameraAt, clashItems, pairOf } from './clash-items.js';
import { clashSheets, clashPages, notChecked, ruleRows, sayState } from './clash-out.js';
import { noteOf as pipeIn } from './mas/confined-clash.js';   // a pipe in a castillo
import { writeXlsx } from './xlsx.js';
import { toPdf } from './pdf.js';
import { localDay } from './numtext.js';

const ROWS = 15, MOST_PICTURES = 200, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', COLORS = ['#d0021b', '#1565d8'];
export function mountClashFollow(ctx) {
  const { ST, print } = ctx, open = new Set(), marked = new Set(), show = new Set(['new', 'reviewed', 'accepted']); let res = null, busy = null, rulesOpen = false, sort = 'rule', at = '';
  const again = () => { if (ST.reportTab === 'clashes') ctx.renderReport(); }, S = () => ST.model.state;
  const btn = (label, onclick, o = {}) => el('button', { type: 'button', className: o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: !!o.off, title: o.title, dataset: o.data || {}, onclick }, label);
  const pause = () => new Promise((r) => { setTimeout(r, 0); });

  // ---- checking ----
  async function run() {
    if (busy) return; const model = ST.model, version = model.version, phases = ctx.hiddenPhases.size ? new Set(S().phases.map((p) => p.n).filter((n) => !ctx.hiddenPhases.has(n))) : null, R = ST.rmUi?.ready() || { yes: [], no: [] }, clouds = ST.pcUi?.ready() || { yes: [], no: [] }, me = busy = { stop: false, done: 0 }; marked.clear(); again();
    try {
      const g = clashRun({ state: S(), built: ST.built, marks: ST.marks, phases, rules: rulesOf(S()), models: R.yes, clouds: clouds.yes }); let r;
      for (;;) { r = g.next(); if (r.done) break; const p = Math.round(100 * r.value.done / Math.max(1, r.value.all)); if (p !== me.done) { me.done = p; const b = ctx.root.querySelector('[data-clash-progress]'); if (b) { b.value = p; b.nextElementSibling.textContent = p + ' %'; } } await pause(); if (me.stop || ST.model !== model || model.version !== version) { busy = null; print(tr(me.stop ? 'clash.stopped' : 'clash.run.changed')); again(); return; } }
      busy = null; const v = r.value; for (const x of R.no) v.notes.unshift({ key: x.why === 'hidden' ? 'ref-hidden' : 'ref-away', fills: { name: x.name } }); for (const x of clouds.no) v.notes.unshift({ key: 'cloud-' + x.why, fills: { name: x.name } });
      const j = judge(v.items, S().clashBook, v.ran); res = { ...v, count: j.count, solved: j.solved, book: j.book };
      if (S().clashBook?.length && JSON.stringify(j.book) !== JSON.stringify(S().clashBook)) ctx.edit(tr('clash.undo.update'), (tx) => { setBook(tx, j.book); return true; });
      res.version = ST.model.version; print(tr('clash.ran', { n: v.items.length, new: j.count.new, s: (v.ms / 1000).toFixed(1) })); again();
    } catch (e) { busy = null; print(tr('clash.failed', { error: e.message || String(e) })); again(); }
  }
  const stale = () => !!res && res.version !== ST.model.version;
  /** The person's word on some of them. */
  function put(items, state, more = {}) {
    if (!items.length) return; if (stale()) { print(tr('clash.stale')); return; }
    if (!ctx.edit(tr('clash.undo.state'), (tx) => { setState(tx, items, state, { by: ctx.author(), ...more, book: res.book }); return true; })) return;
    const by = new Map((S().clashBook || []).map((e) => [e.id, e])); for (const x of items) { const e = by.get(x.id); Object.assign(x, { state: e?.state || 'new', again: !!e?.again, note: e?.note || '', by: e?.by || '', when: e?.when || '' }); } res.book = S().clashBook || []; res.version = ST.model.version; count(); marked.clear(); print(tr('clash.put.' + state, { n: items.length })); again();
  }
  /** After an undo or somebody else's edit the states are read again from the model. */
  function refresh() { if (!res) return; const B = S().clashBook || []; if (res.book === B || busy) return; const by = new Map(B.map((e) => [e.id, e])); for (const x of res.items) { const e = by.get(x.id); Object.assign(x, { state: e && e.state !== 'solved' ? e.state : 'new', again: !!e?.again, note: e?.note || '', by: e?.by || '', when: e?.when || '' }); } if (B.length) res.book = B; count(); }
  function count() { const c = { new: 0, reviewed: 0, accepted: 0, solved: res.solved.length, unchecked: res.count.unchecked }; for (const x of res.items) c[x.state]++; res.count = c; }
  function accept(items) {
    if (stale()) { print(tr('clash.stale')); return; } const why = el('textarea', { className: 'dc-input', id: 'dc-cl-why', rows: 3, maxLength: 500, dataset: { clashWhy: '' } }), who = el('input', { type: 'text', className: 'dc-input', id: 'dc-cl-who', maxLength: 100, value: ST.clashWho || ctx.author() || '', dataset: { clashWho: '' } }), no = el('p', { className: 'dc-own-msg is-bad', role: 'status' });
    const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-cl-h' }, el('form', { method: 'dialog' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-cl-h' }, tr('clash.accept.title', { n: items.length }))), el('div', { className: 'dc-ask-text dlg-body-cc' }, el('p', {}, tr('clash.accept.text')), el('label', { for: 'dc-cl-why' }, tr('clash.accept.why')), why, el('label', { for: 'dc-cl-who' }, tr('clash.accept.who')), who, no), el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, btn(tr('app.ask.cancel'), () => dlg.close()), el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', dataset: { clashAcceptOk: '' } }, tr('clash.accept')))));
    dlg.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); if (!why.value.trim() || !who.value.trim()) { no.textContent = tr('clash.book.need'); (why.value.trim() ? who : why).focus(); return; } ST.clashWho = who.value.trim(); dlg.close(); put(items, 'accepted', { note: why.value, by: who.value }); });
    dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); }); ST.lastFocus = document.activeElement; ctx.root.append(dlg); dlg.showModal(); why.focus();
  }

  // ---- seeing one ----
  function go(x, quiet = false) {
    const v = ST.view; if (!v) return; if (!quiet) { if (ST.tool !== 'select') ctx.setTool('select'); if (v.mode !== '3d') ctx.setView('3d'); at = x.id; }
    if (!quiet) ctx.setSelection([x.a, x.b].map((p) => p.ref).filter((r) => r.kind !== 'refmodel' && r.kind !== 'cloud' && ctx.exists(r))); v.modelLayer?.clash([x.a, x.b].map((p, i) => [p, COLORS[i]]).filter(([p]) => p.mesh).map(([p, c]) => [p.mesh(), c])); v.focusPoint(x.at, spanOf(x)); if (!quiet) { globalThis.ccShellPhone?.close(); print(sayPiece(x.a) + ' – ' + sayPiece(x.b) + ': ' + sayWhat(x)); again(); }
  }
  /** The view from the camera the exchange gives, as a JPEG; the view is put back by who asked. Pieces hidden one by one are in the check, so they are in its pictures. */
  async function shoot(x, w = 640, h = 432) {
    const v = ST.view, C = cameraAt(x.at, spanOf(x)), m = 0.001; v.modelLayer?.clash([x.a, x.b].map((p, i) => [p, COLORS[i]]).filter(([p]) => p.mesh).map(([p, c]) => [p.mesh(), c])); v.persp.position.set(...C.eye.map((q) => q * m)); v.controls.target.set(...x.at.map((q) => q * m)); v.controls.update(); v.renderNow();
    const src = v.canvas, c = document.createElement('canvas'), k = Math.min(src.width / w, src.height / h), sw = w * k, sh = h * k; c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h); await pause(); return { data: c.toDataURL('image/jpeg', 0.85), pw: w, ph: h };
  }
  async function pictures(items, tell) {
    const out = new Map(), v = ST.view; if (!v || !items.length) return out; const mode = v.mode; if (mode !== '3d') ctx.setView('3d'); const pos = v.persp.position.clone(), aim = v.controls.target.clone(), sel = v.selection, whole = !!v.off, redraw = (off) => { v.off = off; v.setModel(S(), ST.built, ST.marks); }; v.setSelection([]);
    try { if (whole) redraw(null); for (const [i, x] of items.slice(0, MOST_PICTURES).entries()) { out.set(x.id, await shoot(x)); if (i % 5 === 0) tell?.(i); } } finally { if (whole) redraw(ST.hidden.off); v.modelLayer?.clash(null); v.persp.position.copy(pos); v.controls.target.copy(aim); v.controls.update(); v.setSelection(sel); if (mode !== '3d') ctx.setView(mode); v.render(); } return out;
  }
  const chosen = () => { const L = seen(); return marked.size ? L.filter((x) => marked.has(x.id)) : L; }, file = (end) => ctx.safeName() + ' - ' + tr('clash.x.file') + end;
  async function excel() { if (stale()) { print(tr('clash.stale')); return; } const items = chosen(); if (await ctx.download(file('.xlsx'), new Blob([writeXlsx(clashSheets(res, S(), { items }))], { type: XLSX }))) print(tr('clash.x.saved', { n: items.length })); }
  async function pdf() {
    if (stale()) { print(tr('clash.stale')); return; } const items = chosen(), r = res, P = await pictures(items, (i) => print(tr('clash.rep.making', { i: i + 1, n: Math.min(items.length, MOST_PICTURES) }))); if (res !== r) return;
    const { bytes, missing } = await toPdf(clashPages(r, S(), { items, pictures: P, paper: ST.settings?.paper || 'A4', date: localDay() }), { title: tr('clash.rep.title') });
    if (await ctx.download(file('.pdf'), new Blob([bytes], { type: 'application/pdf' }))) print(tr('clash.x.saved', { n: items.length }) + (items.length > MOST_PICTURES ? ' ' + tr('clash.rep.pictures', { max: MOST_PICTURES }) : '') + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  }
  async function picture(x) { const p = (await pictures([x])).get(x.id); if (p) await ctx.download(file(' ' + x.id.slice(-6) + '.jpg'), new Blob([Uint8Array.from(atob(p.data.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })); go(x); }

  // ---- the issues for the other trades (bcf-ui.js) ----
  const plain = (x) => (x.plain ||= clashItems({ items: [x] }, S())[0]), asItem = (x) => ({ ...plain(x), state: x.state, again: !!x.again, note: x.note || '', by: x.by || '', when: x.when || '' });
  async function issues(all = false) {
    if (!res) return; if (stale()) { print(tr('clash.stale')); return; } const items = all ? res.items : chosen(), r = res, I = ST.bcfUi.clashIssues(), states = new Map(); for (const x of res.items) { const id = I.idOf(plain(x)); states.set(id, [...(states.get(id) || []), x.state]); }
    await I.make(items.map(asItem), states, res.solved.map((e) => ({ ...e, pair: pairOf(e.a, e.b) })), async (ids) => { const want = new Set(ids), P = await pictures(items.filter((x) => want.has(x.id)), (i) => print(tr('clash.rep.making', { i: i + 1, n: Math.min(want.size, MOST_PICTURES) }))), out = new Map(); if (res === r) for (const [id, p] of P) out.set(id, Uint8Array.from(atob(p.data.split(',')[1]), (c) => c.charCodeAt(0))); return out; });
  }
  /** The clashes that are new here and whose issue says that somebody reviewed or accepted them, with the pieces as they are. */
  const fromIssues = () => { const I = ST.bcfUi?.clashIssues(); return I?.any && !stale() ? res.items.filter((x) => x.state === 'new' && !x.again).map((x) => [x, I.said(asItem(x))]).filter((q) => q[1]) : []; };
  function takeStates(L) {
    if (!ctx.edit(tr('clash.undo.state'), (tx) => { for (const [x, s] of L) setState(tx, [x], s.state, { note: s.note, by: s.by, day: s.when || undefined, book: tx.s.clashBook?.length ? tx.s.clashBook : res.book }); return true; })) return;
    res.book = null; refresh(); res.version = ST.model.version; print(tr('clash.issue.taken', { n: L.length })); again();
  }

  // ---- the rules ----
  const sel = (opts, v, f, label, data) => { const s = el('select', { className: 'dc-select', 'aria-label': label, dataset: data }, ...opts.map(([a, b]) => el('option', { value: a }, b))); if (!opts.some((o) => o[0] === v)) s.append(el('option', { value: v }, sayGroup(v, S()))); s.value = v; s.addEventListener('change', () => f(s.value)); return s; };
  const walls = () => !!S().genericWalls?.length, named = () => rulesOf(S()).some((r) => r.a === 'generic' || r.b === 'generic');   // the generic walls are offered where there are some, or a rule has them
  const blocks = () => !!S().masonry?.length, namesBlocks = () => rulesOf(S()).some((r) => r.a === 'masonry' || r.b === 'masonry');   // likewise those of block and brick
  const sheets = () => !!S().covers?.length;   // likewise the surfaces of sheets
  function groups() { const out = [...GROUPS, ...(sheets() || usesCoverRules(S()) ? COVER_GROUPS : []), ...(blocks() || namesBlocks() ? MASONRY_GROUPS : []), 'ref'].filter((g) => (g !== 'generic' || walls() || named()) && (g !== 'stops' || hasStops(S()) || namesStops(S()))).map((g) => [g, sayGroup(g, S())]); for (const { r, flat } of ST.rmUi?.ready().yes || []) { out.push(['ref:' + r.id, sayGroup('ref:' + r.id, S())]); for (const by of ['type', 'layer', 'system']) for (const w of flat.groups[by].slice(0, 60)) if (w) { const g = `ref:${r.id}:${by}:${w}`; out.push([g, sayGroup(g, S())]); } } if (S().pointClouds?.length) for (const g of ['cloud', ...S().pointClouds.map((r) => 'cloud:' + r.id)]) out.push([g, sayGroup(g, S())]); return out; }
  const setAll = (list, label = 'clash.undo.rules') => { const own = res; if (ctx.edit(tr(label), (tx) => { setRules(tx, list); return true; })) { if (own) own.version = -1; } again(); };
  const addRules = (more) => { setAll([...rulesOf(S()), ...more.map((r) => ({ ...r }))]); const L = rulesOf(S()); ctx.print(tr('clash.rules', { on: L.filter((r) => !r.off).length, n: L.length })); ctx.root.querySelector('[data-rule-on="' + more[0].id + '"]')?.focus(); };   // the button goes away: on to the first of them
  function rulesBox() {
    const L = rulesOf(S()), G = groups(), edit = (r, p) => setAll(L.map((x) => (x.id === r.id ? { ...x, ...p } : x)));
    const rows = L.map((r) => { const on = el('input', { type: 'checkbox', checked: !r.off, 'aria-label': tr('clash.rule.on', { rule: sayRule(r, S()) }), dataset: { ruleOn: r.id } }); on.addEventListener('change', () => edit(r, { off: on.checked ? undefined : true }));
      return el('tr', { dataset: { rule: r.id } }, el('td', {}, on), el('td', {}, sel(RULE_KINDS.filter((k) => k === r.kind || !(isCloud(r.a) || isCloud(r.b)) || k === 'touch' || k === 'clear').map((k) => [k, sayKind(k)]), r.kind, (k) => edit(r, { kind: k, ...(k === 'wrench' && !['bolts', 'anchors'].includes(r.a) ? { a: 'bolts' } : {}), gap: k === 'clear' ? 50 : k === 'wrench' ? 60 : 1 }), tr('clash.rule.kind'), { ruleKind: r.id })), el('td', {}, sel(r.kind === 'wrench' ? G.filter((g) => ['bolts', 'anchors'].includes(g[0])) : G, r.a, (v) => edit(r, { a: v }), tr('clash.rule.a'), { ruleA: r.id })), el('td', {}, sel(G, r.b, (v) => edit(r, { b: v }), tr('clash.rule.b'), { ruleB: r.id })), el('td', {}, gapIn(r, edit)), el('td', {}, btn('\u00d7', () => setAll(L.filter((x) => x.id !== r.id)), { link: true, off: L.length < 2, title: tr('clash.rule.delete'), data: { ruleDel: r.id } }))); });
    return el('details', { className: 'dc-bg-more', open: rulesOpen, ontoggle: (e) => { rulesOpen = e.target.open; }, dataset: { clashRules: '' } }, el('summary', {}, tr('clash.rules', { on: L.filter((r) => !r.off).length, n: L.length })), el('p', { className: 'dc-note' }, tr('clash.rules.note')),
      el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['on', 'kind', 'a', 'b', 'gap', ''].map((k) => el('th', { scope: 'col' }, k ? tr('clash.rule.' + (k === 'on' ? 'use' : k)) : '')))), el('tbody', {}, ...rows))),
      el('div', { className: 'dc-bg-acts' }, btn(tr('clash.rule.add'), () => setAll([...L, { id: newRuleId(L), kind: 'clear', a: 'steel', b: 'ref', gap: 50 }]), { data: { ruleAdd: '' } }), ...(walls() && !named() ? [btn(tr('clash.rule.add-generic'), () => addRules(GENERIC_RULES), { data: { ruleGeneric: '' } })] : []), ...(S().clashRules && blocks() && !namesBlocks() ? [btn(tr('clash.rule.add-masonry'), () => addRules(MASONRY_RULES), { data: { ruleMasonry: '' } })] : []), ...(S().clashRules && ((sheets() && !namesSheets(S())) || (hasStops(S()) && !namesStops(S()))) ? [btn(tr('clash.rule.add-cover'), () => { const had = new Set(rulesOf(S()).map((r) => r.id)); addRules([...(namesSheets(S()) ? [] : COVER_RULES), ...(hasStops(S()) && !namesStops(S()) ? STOP_RULES : [])].filter((r) => !had.has(r.id))); }, { data: { ruleCover: '' } })] : []), btn(tr('clash.rule.reset'), () => setAll(firstRules(S()).map((r) => ({ ...r }))), { link: true, off: !S().clashRules, data: { ruleReset: '' } })));
  }
  function gapIn(r, edit) { const i = ctx.numIn(r.gap, (v) => edit(r, { gap: v }), { min: r.kind === 'clear' || r.kind === 'wrench' ? 1 : 0, max: 5000 }); i.setAttribute('aria-label', tr('clash.rule.gap')); i.dataset.ruleGap = r.id; return i; }

  // ---- the results ----
  const seen = () => { const L = res.items.filter((x) => show.has(x.state)); const deep = (a, b) => (b.through ? 1 : 0) - (a.through ? 1 : 0) || a.d - b.d; return sort === 'deep' ? [...L].sort(deep) : sort === 'state' ? [...L].sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || deep(a, b)) : L; };   // what goes right through a sheet has no depth, and comes first
  function issueCell(x) { const I = ST.bcfUi?.clashIssues(), r = I?.any ? I.of(plain(x)) : null; return r ? [el('div', {}, btn(tr('clash.issue', { status: I.status(r) }), () => I.open(r.id), { link: true, data: { clashIssue: r.id } }))] : []; }
  function table(L, key) {
    const rows = open.has(key) ? L.slice(0, 500) : L.slice(0, ROWS);
    return [el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table dc-cl-table' }, el('tbody', {}, ...rows.map((x) => { const c = el('input', { type: 'checkbox', checked: marked.has(x.id), 'aria-label': tr('clash.mark', { a: sayPiece(x.a), b: sayPiece(x.b) }), dataset: { clashMark: x.id } }); c.addEventListener('change', () => { if (c.checked) marked.add(x.id); else marked.delete(x.id); again(); });
      return el('tr', { className: at === x.id ? 'is-at' : '', dataset: { clashItem: x.id, clashState: x.state } }, el('td', {}, c), el('td', {}, el('span', { className: 'dc-cl-state is-' + x.state }, sayState(x))), el('td', {}, sayPiece(x.a)), el('td', {}, sayPiece(x.b) + (x.b.model ? ' (' + x.b.model + ')' : '')), el('td', {}, sayWhat(x), ...(pipeIn(x) ? [el('div', { className: 'dc-note', dataset: { clashPipe: '' } }, pipeIn(x))] : [])), el('td', {}, nearOf(S(), x.at)), el('td', {}, x.note ? x.note + (x.by ? ' – ' + x.by : '') : '', ...issueCell(x)), el('td', {}, btn(tr('clash.show'), () => go(x), { link: true, data: { clashGo: x.id } }), ' ', btn(tr('clash.picture'), () => void picture(x), { link: true, off: !ST.view }))); })))),
      ...(L.length > ROWS ? [btn(tr(open.has(key) ? 'clash.less' : 'clash.more', { n: Math.min(500, L.length) }), () => { if (open.has(key)) open.delete(key); else open.add(key); again(); }, { link: true })] : [])];
  }
  function panel() {
    refresh(); const out = [el('div', { className: 'dc-rep-head' }, btn(tr('clash.run'), () => void run(), { main: true, off: !!busy, data: { clashFollowRun: '' } }), ...(busy ? [el('progress', { max: 100, value: busy.done, 'aria-label': tr('clash.running'), dataset: { clashProgress: '' } }), el('span', { className: 'dc-note' }, busy.done + ' %'), btn(tr('clash.stop'), () => { busy.stop = true; }, { link: true, data: { clashStop: '' } })] : [])), rulesBox()];
    if (busy) return out; if (!res) { out.push(el('p', { className: 'dc-note' }, tr('clash.follow.intro'))); const B = S().clashBook; if (B?.length) out.push(el('p', { className: 'dc-note', dataset: { clashKept: '' } }, tr('clash.follow.kept', { n: B.length }))); return out; }
    if (stale()) out.push(el('p', { className: 'dc-warn' }, tr('clash.stale'))); const C = res.count, off = !marked.size || stale(), list = seen(), M = res.items.filter((x) => marked.has(x.id));
    out.push(el('div', { className: 'dc-bg-acts', dataset: { clashCounts: '' } }, ...['new', 'reviewed', 'accepted'].map((k) => { const i = el('input', { type: 'checkbox', checked: show.has(k), dataset: { clashShow: k }, id: 'dc-cl-s-' + k }); i.addEventListener('change', () => { if (i.checked) show.add(k); else show.delete(k); again(); }); return el('span', { className: 'dc-bg-check' }, i, ' ', el('label', { for: i.id }, tr('clash.state.' + k) + ' (' + C[k] + ')')); }), el('span', { className: 'dc-note' }, tr('clash.state.solved') + ' (' + C.solved + ')' + (C.unchecked ? ' · ' + tr('clash.unchecked', { n: C.unchecked }) : '')), sel([['rule', tr('clash.sort.rule')], ['deep', tr('clash.sort.deep')], ['state', tr('clash.sort.state')]], sort, (v) => { sort = v; again(); }, tr('clash.sort'), { clashSort: '' })));
    if (res.items.length) out.push(el('div', { className: 'dc-bg-acts' }, btn(tr('clash.mark.all'), () => { for (const x of list) marked.add(x.id); again(); }, { link: true, data: { clashMarkAll: '' } }), btn(tr('clash.mark.none'), () => { marked.clear(); again(); }, { link: true, off: !marked.size }), el('span', { className: 'dc-note' }, tr('clash.marked', { n: M.length })), btn(tr('clash.do.reviewed'), () => put(M, 'reviewed'), { off, data: { clashPut: 'reviewed' } }), btn(tr('clash.accept.dots'), () => accept(M), { off, data: { clashPut: 'accepted' } }), btn(tr('clash.do.new'), () => put(M, 'new'), { off, link: true, data: { clashPut: 'new' } }), btn('Excel', () => void excel(), { data: { clashExcel: '' } }), btn('PDF', () => void pdf(), { data: { clashPdf: '' } }), btn(tr('bcf.clash.make'), () => void issues(), { off: stale(), title: tr('clash.issue.title'), data: { clashFollowIssues: '' } })));   // i18n-ignore: names of kinds of file
    else out.push(el('p', { className: 'dc-note', dataset: { clashNone: '' } }, tr('clash.follow.none')));
    { const T = fromIssues(); if (T.length) out.push(el('p', { className: 'dc-note' }, tr('clash.issue.said', { n: T.length }), ' ', btn(tr('clash.issue.take'), () => takeStates(T), { data: { clashIssueTake: '' } }))); }
    if (sort !== 'rule') { if (list.length) out.push(...table(list, '*')); } else for (const r of rulesOf(S())) { const L = list.filter((x) => x.rule === r.id); if (L.length) out.push(el('div', { className: 'dc-rep-head', dataset: { clashRule: r.id } }, el('h4', {}, sayRule(r, S()) + ' (' + L.length + ')'), btn(tr('clash.mark.these'), () => { for (const x of L) marked.add(x.id); again(); }, { link: true })), ...table(L, r.id)); }
    if (res.solved.length) out.push(el('details', { className: 'dc-bg-more', dataset: { clashSolved: '' } }, el('summary', {}, tr('clash.state.solved') + ' (' + res.solved.length + ')'), el('ul', { className: 'dc-bg-notes' }, ...res.solved.slice(0, 200).map((e) => el('li', {}, e.an + ' – ' + e.bn + (e.when ? ' (' + e.when + ')' : ''))))));
    out.push(el('details', { className: 'dc-bg-more', open: true, dataset: { clashChecked: '' } }, el('summary', {}, tr('clash.x.checked')), el('ul', { className: 'dc-bg-notes' }, ...ruleRows(res, S()).filter((r) => r[1] !== tr('clash.rule.off')).map(([a, b, c]) => el('li', {}, a + ': ' + b + (c === '' ? '' : ' ' + tr('clash.rule.found', { n: c }))))), el('p', { className: 'dc-sub' }, tr('clash.not.title')), el('ul', { className: 'dc-bg-notes', dataset: { clashNot: '' } }, ...notChecked(res, S()).map((s) => el('li', {}, s)))));
    return out;
  }
  function forget() { res = null; marked.clear(); at = ''; if (busy) busy.stop = true; ST.view?.modelLayer?.clash(null); }
  return { panel, run, last: () => res, forget, issues };
}
