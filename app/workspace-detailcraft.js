/* SPDX-License-Identifier: Apache-2.0 */
/**
 * workspace-detailcraft.js — DetailCraft's adapter for the shell's workspace layout engine (assets/js/app-workspace.js; 0.7 WS.13,
 * session ws-detailcraft; maps docs/apps/app-workspace.md and docs/apps/detailcraft.md § Workspace layouts). The engine builds the
 * blocks a layout file names; this file fills them with DetailCraft's own things. Every tool runs through the menu-style registry
 * (input-detailcraft.js: the app's own button is clicked), so a layout never has a second code path.
 *
 *   ribbon     the person's menu style when it is a ribbon (Drafting classic or Steel ribbon, or their own copy of one), else the
 *              Steel ribbon (tabs named for the work: Home, Modeling, Assistants, Detailing, Modify, Drawings, Review, Fabrication, View).
 *              A button for two tools (a column of steel or of concrete) shows the last one used and keeps it on this computer, or the material chosen in Settings
 *   toolbox    Place · Assistants · Connect · Reinforcement · Edit · Output (the placing tools, every connection, the edits that move parts, the outputs)
 *   views      3D, a plan per level and an elevation per lettered grid line ('open' tabs or 'all' tabs); the view bar of classic
 *              (3D / Plan / Elevation, level, grid line, Fit) is the view tabs' and slots' job in a layout
 *   slots      level (the view: 3D / Plan / Elevation with the plan level and elevation grid pickers), document (the model's name),
 *              layout and fit (Fit)
 *   palettes   properties (the right panel's Properties: tool options or the selection), browser (views, members, connections and
 *              drawings of the model: a click opens the view, selects the piece or opens the sheet), panel (the left panel's own sections)
 *
 *   mountDetailcraftWorkspace({ root, dc }) → { refresh }   dc = window.detailcraft (model, selected, tool, setTool, setSelection,
 *   act, drawings, print, viewMode); detailcraft.js calls refresh() after every redraw of its bar and view.
 */
import { mountWorkspaces } from 'cc-workspace';
import { fromInput } from '/assets/js/app-workspace-input.js';
import { panelLayout } from '/assets/js/app-input.js';
import { t as tr } from './i18n.js';
import { createViewports } from './viewports-detailcraft.js';   // 0.12 FX.306
import { connKind, kindTypes, connectOrder } from './conn-kinds.js';
import './conn-all.js';
import { mainKey } from './stair-model.js';
import { TAB_IDS, groupId } from './input-detailcraft.js';
import { order } from './command-order.js';
import { nameOf } from './gwall.js';
import { masName } from './mas/mas-words.js';
import { coverName } from './cover/cover-words.js';
import { faceOf as faceFor, settled } from './material-first.js';

const MAP = { open: 'file.open', save: 'file.save', undo: 'edit.undo', redo: 'edit.redo', select: 'place.select', clear: 'edit.select-none', fit: 'view.fit' };
const TOOLBOX = { work: [   // ORS4 menu (owner 2026-11-27): File, Edit and View first, then the tools
  ['file', ['file.new', 'file.open', 'file.import', 'file.save']],
  ['edit', ['edit.undo', 'edit.redo', 'edit.move', 'edit.duplicate', 'edit.copy', 'edit.paste', 'edit.trim', 'edit.split', 'edit.profile', 'edit.delete']],
  ['view', ['view.fit', 'view.selection', 'view.3d', 'view.plan', 'view.elevation']],
  ['place', ['place.select', 'place.column', 'place.beam', 'place.brace', 'place.plate', 'place.bolt', 'place.footing', 'place.wall', 'place.slab', 'place.opening', 'place.gwall', 'place.mwall', 'place.mtie', 'place.grids', 'place.rccolumn', 'place.rcbeam', 'place.shape', 'place.taper', 'place.weld', 'place.handweld']],
  ['assist', ['assist.portal', 'place.stair', 'assist.truss', 'assist.purlins', 'assist.sheets', 'assist.deck', 'assist.studribs', 'assist.pourstop', 'assist.gutter', 'assist.profile', 'assist.platform', 'assist.spiral', 'assist.rack', 'assist.tank', 'assist.shell', 'place.gen', 'place.plant']],
  ['connect', ['connect.node', ...connectOrder().map((k) => 'connect.' + k), 'connect.similar', 'connect.autopilot', 'connect.boltlengths', 'connect.ownlist', 'connect.ownsave', 'connect.ownapart']],
  ['rebar', ['rebar.bar', 'place.concrete', 'rebar.dapped', 'rebar.corbel', 'rebar.congestion']],
  ['output',['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules', 'output.takeout', 'review.problems', 'review.clashes', 'review.measure', 'review.bom', 'review.sheets', 'review.masonry', 'output.bom', 'output.report', 'output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts', 'output.cutdxf']],
], classic: [   // the toolbox as it was (command-order.js); what came later is under More of its group
  ['file', ['file.new', 'file.open', 'file.import', 'file.save']],
  ['edit', ['edit.undo', 'edit.redo', 'edit.move', 'edit.duplicate', 'edit.copy', 'edit.paste', 'edit.delete']],
  ['view', ['view.fit', 'view.3d', 'view.plan', 'view.elevation']],
  ['place', ['place.select', 'place.beam', 'place.column', 'place.brace', 'place.plate', 'place.shape', 'place.taper', 'place.bolt', 'place.weld', 'place.handweld', 'place.footing', 'place.stair', 'place.plant', 'place.gen', 'place.concrete']],
  ['connect', [...connectOrder().map((k) => 'connect.' + k), 'connect.similar', 'connect.boltlengths', 'connect.ownlist', 'connect.ownsave', 'connect.ownapart']],
  ['output', ['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules', 'output.bom', 'output.report', 'output.production', 'output.send', 'output.loads', 'output.cutdxf']],
] };
const MEMBER_KINDS = ['beam', 'column', 'brace', 'plate'];
const CONN_KINDS = kindTypes();
const VIEW_ICON = { '3d': 'bi-box', plan: 'bi-dc-plan', elevation: 'bi-dc-elevation' };

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') e.className = v; else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : String(c));   // text nodes only: model names are untrusted
  return e;
}
const noStop = (s) => String(s).replace(/[.。]\s*$/, '');

export async function mountDetailcraftWorkspace({ root, dc }) {
  const $ = (s) => root.querySelector(s);
  const stage = $('[data-stage]'), left = $('.dc-left'), right = $('.dc-right');
  const base = await fromInput({ app: 'detailcraft', root, stage, panels: { left, right }, status: $('.dc-status'), map: MAP, more: true, say: (text) => dc.print(text || '') });
  if (!base) { document.documentElement.removeAttribute('data-cc-ws-boot'); return { refresh() {} }; }
  const I = window.ccInput;
  let engine = null, ctx = null, frame = 0;
  const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; engine?.refresh(); }); };
  const viewtabs = () => ctx?.block('viewtabs')?.mode || null;

  // ---- the ribbon: from DetailCraft's ribbon styles ----
  const byId = new Map(I.commands.map((c) => [c.id, c]));
  const tx = (k) => (k && window.ccShellT?.has?.(k) ? window.ccShellT(k) : tr(k));
  function ribbonStyle() {
    const now = I.current?.();
    return now && now.layout === 'ribbon' && Array.isArray(now.tabs) && now.tabs.length ? now : I.styles.steel || Object.values(I.styles).find((p) => p?.layout === 'ribbon');
  }
  // a button for a few tools that are one thing in two materials: the last one used is its face
  const FACES = 'detailcraft.ribbon.faces', SMALL = 4; let faces = {}; try { const f = JSON.parse(localStorage.getItem(FACES) || '{}'); if (f && typeof f === 'object' && !Array.isArray(f)) faces = f; } catch { /* this page only */ }
  const pairs = () => (ribbonStyle()?.tabs || []).flatMap((t) => (t.panels || []).flatMap((p) => (p.items || []).filter((x) => Array.isArray(x?.split) && x.split.length <= SMALL).map((x) => x.split)));
  const prefer = () => dc.settings?.prefer || 'both', faceOf = (ids) => faceFor(ids, faces, prefer());
  function used(id) { const p = pairs().find((x) => x.includes(id)); if (!p || settled(p, prefer()) || faceOf(p) === id) return; faces = { ...faces, [p[0]]: id }; try { localStorage.setItem(FACES, JSON.stringify(faces)); } catch { /* this page only */ } soon(); }
  function ribbon() {
    const style = ribbonStyle(); if (!style) return [];
    const own = TAB_IDS[style.id];
    const tabId = (tab, i) => (own ? own[String(tab.label).slice(8)] ?? String(tab.label).slice(8) : i);
    const sid = String(style.id || 'ribbon').replace(/[^a-z0-9-]/gi, '');
    return (style.tabs || []).map((tab, ti) => ({
      tab: sid + '-' + tabId(tab, ti), label: tx(tab.label),
      groups: (tab.panels || []).map((pn, pi) => {
        const large = [], stacks = [], rest = [], splits = {}; let stack = null;
        for (const it of panelLayout(pn)) {
          const few = it.kind === 'split' && it.ids.length <= SMALL ? it.ids.filter((x) => byId.has(x)) : null, id = it.kind === 'cmd' ? it.id : few ? faceOf(few) : it.kind === 'split' ? it.ids[0] : null;
          if (few) for (const x of few) splits[x] = few;   // under each: a layout a person changed names the one that was the face then
          else if (it.kind === 'split') rest.push(...it.ids.slice(1));
          if (!id || !byId.has(id)) continue;
          if (it.size === 'sm') { if (!stack || stack.length === 3) { stack = []; stacks.push(stack); } stack.push(id); }
          else { large.push(id); stack = null; }
        }
        // FX.750: the rest of a split and the panel's own `more` list sit under the group's arrow, so the ribbon carries every command
        const shown = new Set([...large, ...stacks.flat()]);
        const more = [...new Set([...rest, ...(pn.more || []).flatMap((x) => (typeof x === 'string' ? [x] : Array.isArray(x?.split) ? x.split : x?.id ? [x.id] : []))])].filter((id) => byId.has(id) && !shown.has(id));
        return { id: sid + '-' + tabId(tab, ti) + '-' + groupId(style.id, tab, pn, pi), label: tx(pn.label), large, stacks, ...(more.length ? { more } : {}), ...(Object.keys(splits).length ? { splits } : {}) };
      }).filter((g) => g.large.length || g.stacks.length || g.more?.length),
    })).filter((t) => t.groups.length);
  }
  const label = (id) => { const s = ribbonStyle(); return tx(s?.labels?.[id] || byId.get(id)?.label || id); };
  // a new menu style (Settings › Menus) brings its ribbon along
  new MutationObserver(() => soon()).observe(root, { attributes: true, attributeFilter: ['data-input-style'] });

  // ---- the views ----
  const S = () => dc.model.state;
  function listViews() {
    const s = S();
    return [{ id: '3d', kind: '3d', name: tr('page.view.3d'), icon: VIEW_ICON['3d'] },
      ...s.levels.map((l) => ({ id: 'plan:' + l.name, kind: 'plan', key: l.name, name: tr('ws.view.plan', { name: l.name }), icon: VIEW_ICON.plan })),
      ...dc.planesUi.lines().flatMap((g) => g.items.map(([v, label]) => ({ id: 'elev:' + v, kind: 'elevation', key: v, name: tr('ws.view.elev', { name: label }), icon: VIEW_ICON.elevation })))];
  }
  const vlevel = $('[data-vlevel]'), vgrid = $('[data-vgrid]');
  function currentView() {
    const mode = dc.viewMode;
    if (mode === 'plan') return 'plan:' + vlevel.value;
    if (mode === 'elevation') return 'elev:' + vgrid.value;
    return '3d';
  }
  function showView(id) {
    const v = listViews().find((x) => x.id === id); if (!v) return;
    if (v.kind === '3d') { $('[data-view="3d"]').click(); return; }
    const sel = v.kind === 'plan' ? vlevel : vgrid;
    if (![...sel.options].some((o) => o.value === v.key)) return;
    sel.value = v.key; sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  /** The view command of the ribbon or toolbox in a layout with view tabs: the view opens as a tab. */
  function viewFor(kind) {
    const s = S();
    if (kind === '3d') return '3d';
    if (kind === 'plan') { const l = s.levels.find((x) => x.name === vlevel.value) || s.levels[s.levels.length - 1]; return l ? 'plan:' + l.name : null; }
    const all = dc.planesUi.lines().flatMap((g) => g.items.map(([v]) => v)), v = all.includes(vgrid.value) ? vgrid.value : all[0]; return v !== undefined ? 'elev:' + v : null;
  }

  // ---- the browser: views, members, connections, drawings ----
  const browser = el('nav', { className: 'dc-ws-browser', 'data-ws-dc-browser': '', 'aria-label': tr('ws.browser') });
  const groups = {
    views: el('details', { className: 'dc-ws-br', open: true, 'data-br': 'views' }, el('summary', {}), el('div', { className: 'dc-ws-br-body' })),
    members: el('details', { className: 'dc-ws-br', open: true, 'data-br': 'members' }, el('summary', {}), el('div', { className: 'dc-ws-br-body' })),
    connections: el('details', { className: 'dc-ws-br', open: true, 'data-br': 'connections' }, el('summary', {}), el('div', { className: 'dc-ws-br-body' })),
    drawings: el('details', { className: 'dc-ws-br', 'data-br': 'drawings' }, el('summary', {}), el('div', { className: 'dc-ws-br-body' })),
  };
  const named = el('details', { className: 'dc-ws-br', open: true, hidden: true, 'data-br': 'groups' }, el('summary', {}), el('div', { className: 'dc-ws-br-body' }));   // the named groups of the model (groups.js)
  browser.append(groups.views, groups.members, named, groups.connections, groups.drawings);
  groups.drawings.addEventListener('toggle', () => { if (groups.drawings.open) renderDrawings(true); });
  let browserSig = '', drawingSig = '', viewSig = '', sheets = null;
  const item = (attrs, text, current) => el('li', {}, el('button', { type: 'button', className: 'dc-ws-br-item', 'aria-current': current ? 'true' : 'false', ...attrs }, text));
  const sub = (title, items) => (items.length ? el('div', { className: 'dc-ws-br-sub' }, el('h3', {}, title + ' (' + items.length + ')'), el('ul', {}, items)) : null);
  /** The views the model has: 3D, a plan of each level, an elevation of each grid line. On its own, so that going from one to another does not list the pieces again. */
  function renderViews() {
    const L = listViews(), now = viewtabs() === 'open' ? ctx?.view?.()?.id : currentView(), sig = JSON.stringify([L.map((v) => [v.id, v.name]), now, document.documentElement.lang]); if (sig === viewSig) return; viewSig = sig;
    const one = (v, text) => item({ 'data-br-view': v.id, title: v.name }, text, v.id === now), at = new Map(L.map((v) => [v.id, v])), body = groups.views.lastChild, held = body.contains(document.activeElement) ? document.activeElement.dataset.brView : null;
    groups.views.querySelector('summary').textContent = tr('ws.br.views', { n: L.length });
    body.replaceChildren(el('ul', {}, L.filter((v) => v.kind === '3d').map((v) => one(v, v.name))), ...[sub(tr('ws.br.plans'), L.filter((v) => v.kind === 'plan').map((v) => one(v, v.key))),
      ...dc.planesUi.lines().map((g) => sub(tr('ws.br.elevs', { name: g.group }), g.items.filter(([v]) => at.has('elev:' + v)).map(([v, text]) => one(at.get('elev:' + v), text))))].filter(Boolean));
    if (held) [...body.querySelectorAll('[data-br-view]')].find((b) => b.dataset.brView === held)?.focus({ preventScroll: true });
  }
  function renderBrowser() {
    const s = S(), m = dc.marks, picked = new Set(dc.selected.map((r) => r.kind + ':' + r.id));
    const sig = JSON.stringify([dc.model.version, s.members.length, s.connections.length, [...picked], prefer(), document.documentElement.lang]);
    if (sig === browserSig) return;
    browserSig = sig;
    const asm = (id) => m?.asmMark?.get(id) || '';
    const mem = MEMBER_KINDS.map((k) => sub(tr('ws.br.' + k), s.members.filter((x) => x.type === k).map((x) =>
      item({ 'data-br-ref': 'member:' + x.id }, [asm(x.id) ? asm(x.id) + '  ' : '', x.profile].join(''), picked.has('member:' + x.id)))));
    mem.push(sub(tr('ws.br.footing'), s.footings.map((f) => item({ 'data-br-ref': 'footing:' + f.id }, (m?.footingMark?.get(f.id) || f.id) + '  ' + Math.round(f.L) + ' × ' + Math.round(f.B), picked.has('footing:' + f.id)))));   // i18n-ignore: a size
    mem.push(sub(tr('ws.br.stair'), (s.stairs || []).map((x) => item({ 'data-br-ref': 'stair:' + x.id }, asm(x.id + '.' + mainKey(x)) || x.id, picked.has('stair:' + x.id)))));
    const rc = s.rc?.elements || [], made = sub(tr('input.m.concrete'), rc.map((e) => item({ 'data-br-ref': 'rc:' + e.id }, dc.rcLabels.get(e.id) || tr('rc.kind.' + e.kind), picked.has('rc:' + e.id))));
    if (prefer() === 'concrete') mem.unshift(made, mem.splice(MEMBER_KINDS.length, 1)[0]); else mem.push(made);   // with the footings, which are concrete too
    if (s.genericWalls) mem.push(sub(tr('gwall.names'), s.genericWalls.map((w) => item({ 'data-br-ref': 'gwall:' + w.id }, nameOf(w, tr, s.genericWalls), picked.has('gwall:' + w.id)))));   // gwall.js: listed to be picked, not counted
    if (s.masonry) mem.push(sub(tr('mas.names'), s.masonry.map((w) => item({ 'data-br-ref': 'masonry:' + w.id }, masName(w, s.masonry), picked.has('masonry:' + w.id)))));
    if (s.covers) mem.push(sub(tr('cover.names'), s.covers.map((w) => item({ 'data-br-ref': 'cover:' + w.id }, coverName(w, s.covers), picked.has('cover:' + w.id)))));
    const nMem = s.members.length + s.footings.length + (s.stairs || []).length + rc.length;
    groups.members.querySelector('summary').textContent = tr('ws.br.members', { n: nMem });
    groups.members.lastChild.replaceChildren(...(nMem || s.genericWalls || s.masonry || s.covers ? mem.filter(Boolean) : [el('p', { className: 'dc-note' }, tr('ws.br.members.none'))]));
    { const L = dc.groupsUi.rows(); named.hidden = !L.length; named.querySelector('summary').textContent = tr('ws.br.groups', { n: L.length });
      named.lastChild.replaceChildren(el('ul', {}, L.map((g) => item({ 'data-br-group': g.id, title: tr('grp.row.select', { name: g.name }) }, g.name + '  ' + tr('grp.count', { n: g.n }), g.on)))); }
    const con = CONN_KINDS.map((k) => sub(tr('ws.br.conn.' + k), s.connections.filter((c) => c.type === k).map((c) =>
      item({ 'data-br-ref': 'conn:' + c.id }, noStop(tr('app.ref.' + connKind(c), { id: c.id })), picked.has('conn:' + c.id)))));
    groups.connections.querySelector('summary').textContent = tr('ws.br.connections', { n: s.connections.length });
    groups.connections.lastChild.replaceChildren(...(s.connections.length ? con.filter(Boolean) : [el('p', { className: 'dc-note' }, tr('ws.br.connections.none'))]));
    renderDrawings(false);
  }
  /** The drawing set is made from the model: only while its list is open, and again only after the model changed. */
  function renderDrawings(force) {
    const sig = dc.model.version + ':' + S().members.length + ':' + document.documentElement.lang;
    const body = groups.drawings.lastChild, summary = groups.drawings.querySelector('summary');
    if (!groups.drawings.open) { if (sig !== drawingSig) { sheets = null; summary.textContent = tr('ws.br.drawings.closed'); } return; }
    if (!force && sig === drawingSig && sheets) return;
    drawingSig = sig;
    try { sheets = dc.built?.parts?.length ? dc.drawings().sheets : []; } catch (e) { sheets = []; }
    summary.textContent = tr('ws.br.drawings', { n: sheets.length });
    body.replaceChildren(...(sheets.length ? [el('ul', {}, sheets.map((sh, i) => item({ 'data-br-sheet': i, 'data-br-id': sh.id }, sh.number + '  ' + sh.title, false)))]
      : [el('p', { className: 'dc-note' }, tr('ws.br.drawings.none'))]));
  }
  browser.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.brView) { if (viewtabs() === 'open') ctx.open(b.dataset.brView); else showView(b.dataset.brView); soon(); }
    else if (b.dataset.brRef) {
      const [kind, ...rest] = b.dataset.brRef.split(':');
      if (dc.tool !== 'select') dc.setTool('select');
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        const ref = { kind, id: rest.join(':') }, cur = dc.selected, k = (r) => r.kind + ':' + r.id;
        dc.setSelection(cur.some((r) => k(r) === k(ref)) ? cur.filter((r) => k(r) !== k(ref)) : [...cur, ref]);
      } else if (!window.ccState?.select([{ kind, id: rest.join(':') }])) dc.select({ kind, id: rest.join(':') });   // 0.11 UI.25: the row goes through the one state
      dc.print(dc.groupsUi.told(dc.selected));
      soon();
    } else if (b.dataset.brGroup) { dc.groupsUi.pick(b.dataset.brGroup); soon();
    } else if (b.dataset.brSheet !== undefined) {
      dc.act('drawings');
      const pick = $('[data-dwg-sheet]'), i = (dc.openDrawingSet?.sheets || []).findIndex((sh) => sh.id === b.dataset.brId);   // the set is made again: the same sheet, wherever it is now
      if (pick && root.querySelector('[data-dwg]')?.open) { pick.value = i < 0 ? b.dataset.brSheet : String(i); pick.dispatchEvent(new Event('change', { bubbles: true })); }
    }
  });

  // ---- Properties (the right panel's section) ----
  const propsH = $('[data-props-h]'), propsBody = $('[data-props]');
  const propTitle = el('span', {}, propsH.textContent);

  // ---- the view bar's and info box's controls ----
  const fitSlot = (c) => [c.tool('fit', c.has('viewbar') ? 'viewbar' : 'quickbar', true)];
  const empty3d = el('button', { type: 'button', className: 'ws-tool', 'data-ws-dc-open3d': '' }, el('i', { className: 'bi bi-box ws-icon-bi', 'aria-hidden': 'true' }), el('span', {}, tr('ws.view.open3d')));
  empty3d.addEventListener('click', () => ctx?.open('3d'));

  // 0.11 UI.25: a member's kind is its type (beam, column, brace, plate); a connection's its type (endplate, gusset …); footings and stairs as they are
  const kindOf = (r) => (r.kind === 'member' ? S().members.find((x) => String(x.id) === String(r.id))?.type || 'member'
    : r.kind === 'conn' ? S().connections.find((x) => String(x.id) === String(r.id))?.type || 'conn' : r.kind);
  function pickRefs(ids) {
    const P = window.ccPickers?.detailcraft, r = window.ccState?.refs(ids) || []; if (!P || !r.length) return false;
    const got = P.apply(r.map((x) => ({ id: !x.kind || x.kind === 'member' ? x.id : x.kind + ':' + x.id })));
    if (got) soon();
    return !!got;
  }
  const toolLabel = (t) => (t === 'select' ? '' : t !== 'refmodel' && byId.has('place.' + t) ? label('place.' + t) : t === 'move' || t === 'split' ? label('edit.' + t) : t === 'cover' ? label('assist.sheets') : t === 'coverdeck' ? label('assist.deck') : t === 'coverdrain' ? label('assist.gutter') : t === 'coveropen' ? label('place.opening') : t === 'wallcut' || t === 'gwallcut' || t === 'covercut' ? label('edit.split') : t === 'walltrim' ? label('edit.trim') : t === 'paste' ? label('edit.paste') : t === 'refmodel' ? dc.clicking?.title || label('place.refmodel') : t);
  const vp3 = createViewports({ stage, getView: () => dc.view, getCanvas: () => stage.querySelector('.dc-canvas'), t: tr });
  window.detailcraftViewports = vp3;   // tests: layout, views (1 or 4), active
  // 0.14 FX.993 (as CivilCraft's FX.971): with Properties in the left panel's palette the right panel holds nothing and steps aside, but an add-on's panel
  // (api.ui.panelTab / panelSection draw in the right panel) is something to hold: the panel stays on screen while an add-on section is in it and is named Add-ons.
  let propsAside = false;
  const addonSections = () => right.querySelectorAll(':scope > .shell-addon-section');
  function rightSync() {
    const aside = propsAside && !addonSections().length;
    root.classList.toggle('dc-ws-noright', aside); right.classList.toggle('ws-hide', aside);
  }
  new MutationObserver(() => { if (propsAside) { rightSync(); soon(); } }).observe(right, { childList: true });
  const adapter = {
    ...base,
    panelNames: { rest: { el: right, name: tr('shell.ws.addons') } },
    viewports: vp3,   // 0.12 FX.306: the Multi-view style's four views of the 3D model (viewports-detailcraft.js)
    t: (k, v) => tr(k, v),
    actions: Object.keys(MAP),
    hide: ['.dc-viewbar'],
    fill: '.dc-canvas',
    ribbon,
    ribbonKey: () => JSON.stringify([ribbonStyle()?.id, order(), faces, prefer()]),
    rowsMore: true,   // FX.750
    // FX.750: the registry's other commands of a group are the group's More list (Edit › Paste in place, Connect › Gusset …)
    toolbox: () => {
      const box = TOOLBOX[order()], listed = new Set(box.flatMap(([, tools]) => tools));
      return box.map(([g, tools]) => ({ id: g, label: tr('page.group.' + g), tools: tools.filter((id) => byId.has(id)),
        more: I.commands.filter((c) => c.group === g && !listed.has(c.id)).map((c) => c.id) }));
    },
    tool(id, block) { const t = base.tool(id, block); return { ...t, label: label(MAP[id] || id) }; },
    run(id, block, button) {
      const cid = MAP[id] || id; used(cid);
      // a view command in a layout with view tabs opens that view's tab (classic and 'all' tabs: the app's own button)
      if (viewtabs() === 'open' && /^view\.(3d|plan|elevation)$/.test(cid)) { const v = viewFor(cid.slice(5)); if (v) { ctx.open(v); return; } }
      return base.run(id, block, button);
    },
    pressed: (id, block) => base.pressed(id, block),
    state() {
      const tool = dc.tool || 'select';
      return { document: dc.model, name: S().name, dirty: dc.model.dirty, busy: !!window.ccInputHooks?.busy?.(), selection: dc.selected, tool, toolLabel: toolLabel(tool),
        kinds: dc.selected.map(kindOf), mode: dc.viewMode === 'plan' || dc.viewMode === 'elevation' ? dc.viewMode : '3d' };   // 0.11 UI.25: into ccState
    },
    // 0.11 UI.25: ccState.select / reveal / highlight through the same pick SuperCad's panels use (window.ccPickers.detailcraft). Refs: { kind: 'member' | 'conn' |
    // 'footing' | 'stair', id }, a bare member id, 'conn:<id>' …, or an IFC GlobalId of the built model
    select: (ids) => pickRefs(ids), reveal: (ids) => pickRefs(ids), highlight: (ids) => pickRefs(ids),
    endTool() { if (dc.tool && dc.tool !== 'select') dc.setTool('select'); },
    options(s) {
      const running = s.tool && s.tool !== 'select';
      const how = ['refmodel', 'slab', 'walltrim', 'gwall', 'mwall', 'mtie', 'cover', 'coverdeck', 'coveropen', 'covercut', 'coverdrain'].includes(s.tool) && dc.clicking?.text || (running ? tr('app.tool.how.' + s.tool) : '');
      return { title: running ? s.toolLabel : tr('ws.opt.title'),
        text: running ? (how && how !== 'app.tool.how.' + s.tool ? how : tr('ws.opt.tool')) : s.selection.length ? tr('ws.opt.sel', { n: s.selection.length }) : tr('tool.select.how') };
    },
    showProperties() { if (ctx?.has('palettes')) return; window.ccShellPanels?.show?.('right'); propsH.scrollIntoView({ block: 'nearest' }); },
    slots: {
      level: { label: tr('page.view.label'), nodes: () => [$('.dc-viewbar .dc-seg'), vlevel, vgrid, $('[data-vdepth-box]')].filter(Boolean) },   // DC.132: the depth box
      document: { label: tr('page.left.model'), nodes: () => [$('[data-model-name]')?.closest('.dc-props')].filter(Boolean) },
      // 0.11 UI.17: no 'layout' slot (DetailCraft has no sheet layouts here); it drew the fit button a second time in every layout that asks
      // for both 'fit' and 'layout' (toolbox, vector, pro-cad1/2/3)
      fit: { label: tr('page.view.fit'), nodes: fitSlot },
    },
    palettes: {
      properties: { label: tr('page.right.props'), title: propTitle, body: () => propsBody },
      browser: { label: tr('ws.browser'), hint: tr('ws.browser.hint'), body: () => browser },
      panel: { label: tr('page.left.model') },
    },
    views: {
      list: listViews, token: () => dc.model, initial: () => '3d',
      current: currentView,
      go: (id) => { showView(id); soon(); },
      empty: () => empty3d,
    },
    entered(c) {
      ctx = c;
      // Properties moved into the left panel's palette: the right panel steps aside. In the right panel (the toolbox layout's navigator) it stays.
      propsAside = c.block('palettes')?.place === 'left-panel';
      rightSync();   // 0.14 FX.993: steps aside only while no add-on section is in it
      browserSig = viewSig = ''; soon();
    },
    leaving() { propsAside = false; rightSync(); },
    left() { ctx = null; propsAside = false; rightSync(); },
    resized() { dc.view?.resize?.(); },
    refresh(c) {
      if (c.has('palettes')) {
        if (propTitle.textContent !== propsH.textContent) propTitle.textContent = propsH.textContent;
        renderViews(); renderBrowser();
      }
    },
  };
  engine = mountWorkspaces(window.ccState?.adapt ? window.ccState.adapt(adapter) : adapter);   // 0.11 UI.25: kinds, mode, view, problems into ccState
  window.detailcraftWorkspace = Object.freeze({ engine, inspect: () => engine.inspect() });   // for tests and the console
  engine.refresh();
  /** The left panel's own sections in front: in a layout with palettes they are behind one of its tabs. */
  const showModelPanel = () => {
    window.ccShellPanels?.show?.('left'); if (!ctx?.has('palettes')) return;
    const name = tr('page.left.model'); [...document.querySelectorAll('.dc-left [role="tab"], .dc-right [role="tab"]')].find((b) => b.textContent.trim() === name)?.click();
  };
  return { refresh: soon, showModelPanel };
}
