/* SPDX-License-Identifier: Apache-2.0 */
/**
 * input-detailcraft.js — DetailCraft's command registry for the shell's input engine (0.5 track IP.3; engine
 * assets/js/app-input.js + app-input-ui.js, map docs/apps/app-input.md; manifest "input": "input-detailcraft.js").
 * DOM-free data, plus hooks() which runs only on the page.
 *
 * COMMANDS: every toolbar command (ui.inc $__tools, the Connect / Edit / Output "More" menus) and the stage's view bar
 * (3D / Plan / Elevation, Fit).
 *   id       stable id (people's own styles and .ccinput.json files name it — never rename one)
 *   sel      the app's own button the shell clicks (one code path for every style); the Edit menu repeats Copy and Paste,
 *            so the toolbar's own buttons are found as direct children of their row
 *   defKeys  DetailCraft's own keys (detailcraft.js's keydown handler): the DetailCraft style
 * Labels are text keys `input.cmd.<id>` in lang/en.json.
 *
 * STYLES: DetailCraft (today's toolbar), Drafting classic (a small ribbon and a command line of typed words: DetailCraft has
 * no command line of its own), Steel ribbon (tabs the way steel detailing programs arrange them: Home, Modeling, Assistants, Detailing, Edit,
 * Drawings, Fabrication, View). Named for a way of working, never for a product.
 */

import { setMouse } from './input-mouse.js';
import { offeredKinds, connectOrder } from './conn-kinds.js';
import './conn-all.js';

const C = (id, group, icon, sel, more = {}) => ({ id, group, icon, sel, label: 'input.cmd.' + id, defKeys: [], ...more });
const T = (act) => `.dc-tool-row > [data-act="${act}"]`;   // a toolbar button (not its menu's copy)
const M = (menu, act) => `[${menu}] [data-act="${act}"]`;    // an item of a toolbar "More" menu

export const COMMANDS = [
  C('file.new', 'file', 'bi-file-earmark-plus', T('new')),
  C('file.open', 'file', 'bi-folder2-open', T('open'), { defKeys: ['Ctrl+O'] }),
  C('file.import', 'file', 'bi-box-arrow-in-down', T('import')),
  C('file.save', 'file', 'bi-download', T('save'), { defKeys: ['Ctrl+S'] }),
  C('file.close', 'file', 'bi-x-square', T('close')),   // 0.12 FX.666 (m-1711): close the open model
  C('file.save-older', 'file', 'bi-clock-history', T('save-older')),   // 0.11 DC.27
  C('file.sample', 'file', 'bi-buildings', T('sample')),
  C('file.sample-tank', 'file', 'bi-database', T('sample-tank')),

  C('place.select', 'place', 'bi-cursor', T('tool:select'), { defKeys: ['V'] }),
  C('place.beam', 'place', 'bi-dash-lg', T('tool:beam'), { defKeys: ['B'] }),
  C('place.column', 'place', 'bi-grip-vertical', T('tool:column'), { defKeys: ['C'] }),
  C('place.brace', 'place', 'bi-slash-lg', T('tool:brace'), { defKeys: ['R'] }),
  C('place.plate', 'place', 'bi-square', T('tool:plate'), { defKeys: ['P'] }),
  C('place.shape', 'place', 'bi-pentagon', M('data-place-menu', 'tool:shape')),   // FX.852: a plate by its outline
  C('place.taper', 'place', 'bi-triangle-half', M('data-place-menu', 'tool:taper')),   // FX.852: tapered welded I-beam
  C('place.bolt', 'place', 'bi-record-circle', T('tool:bolt')),   // FX.852: one bolt placed freely
  C('place.weld', 'place', 'bi-lightning-charge', M('data-place-menu', 'tool:weld')),   // FX.852: one spot weld placed freely
  C('place.handweld', 'place', 'bi-fire', M('data-place-menu', 'tool:handweld')),   // a weld along an edge of two parts (hand-weld-ui.js)
  C('place.background', 'place', 'bi-layers', M('data-place-menu', 'background')),   // a drawing under the model (ref-ui.js)
  C('place.cloud', 'place', 'bi-cloud-haze2', M('data-place-menu', 'cloud')),   // a laser scan beside it (pc-ui.js)
  C('place.refmodel', 'place', 'bi-boxes', M('data-place-menu', 'refmodel')),   // another trade's 3D model beside it (rmod-ui.js)
  C('place.footing', 'place', 'bi-align-bottom', T('tool:footing'), { defKeys: ['F'] }),
  C('place.wall', 'place', 'bi-bricks', M('data-place-menu', 'rc:wall'), { label: 'rc.kind.wall' }),   // the Concrete tab, ready to add one by the grid lines (rc-ui.js startAdd)
  C('place.slab', 'place', 'bi-layers-half', M('data-place-menu', 'rc:slab'), { label: 'rc.kind.slab' }),
  C('place.rccolumn', 'place', 'bi-grip-vertical', M('data-place-menu', 'rc:column'), { label: 'rc.kind.column' }),
  C('place.rcbeam', 'place', 'bi-dash-lg', M('data-place-menu', 'rc:beam'), { label: 'rc.kind.beam' }),
  C('place.grids', 'place', 'bi-grid-3x3', M('data-place-menu', 'grids'), { label: 'page.left.grids.title' }),
  C('place.stair', 'assist', 'bi-bar-chart-steps', T('tool:stair'), { defKeys: ['S'] }),
  C('place.plant', 'assist', 'bi-diagram-3', T('plant')),   // 0.13 FX.745: Plant steel (pipe racks, platforms, guard rails, ladders)
  C('place.gen', 'assist', 'bi-grid-3x3-gap', T('gen')),   // trusses, portal frames and spiral stairs from a form (gen-ui.js)
  // the assistants one by one: each opens the form of what it makes (gen-ui.js, plant-ui.js)
  C('assist.portal', 'assist', 'bi-house', T('gen:portal'), { label: 'gen.kind.portal' }),
  C('assist.truss', 'assist', 'bi-triangle', M('data-assist-menu', 'gen:truss'), { label: 'gen.kind.truss' }),
  C('assist.purlins', 'assist', 'bi-hdd-stack', M('data-assist-menu', 'gen:purlins'), { label: 'gen.kind.purlins' }),
  C('assist.platform', 'assist', 'bi-table', M('data-assist-menu', 'plant:platform'), { label: 'plant.kind.platform' }),
  C('assist.rack', 'assist', 'bi-ladder', M('data-assist-menu', 'plant:rack'), { label: 'plant.kind.rack' }),
  C('assist.spiral', 'assist', 'bi-tornado', M('data-assist-menu', 'gen:spiral'), { label: 'gen.kind.spiral' }),
  C('assist.tank', 'assist', 'bi-database', M('data-assist-menu', 'gen:tank'), { label: 'gen.kind.tank' }),
  C('assist.shell', 'assist', 'bi-arrow-repeat', M('data-assist-menu', 'gen:shell'), { label: 'gen.kind.shell' }),

  // reinforcement of concrete: a bar by hand and the tabs of the bottom panel
  C('rebar.bar', 'rebar', 'bi-bezier2', T('tool:bar'), { label: 'rc.hand.tool' }),
  C('rebar.dapped', 'rebar', 'bi-box-arrow-in-down-right', '[data-tab="dapped"]', { label: 'dapped.tab' }),
  C('rebar.corbel', 'rebar', 'bi-bookshelf', '[data-tab="corbel"]', { label: 'corbel.tab' }),
  C('rebar.congestion', 'rebar', 'bi-grid-3x3-gap', '[data-tab="congestion"]', { label: 'cong.tab' }),
  C('place.concrete', 'rebar', 'bi-grid-1x2', '[data-tab="rc"]'),   // 0.9 RC.1: the Concrete tab (beams, columns, slabs, walls and their bars)

  C('connect.node', 'connect', 'bi-diagram-2', T('connect-node'), { label: 'page.tool.connnode' }),   // the nodes of what is selected, one by one (conn-nodes-ui.js)
  C('connect.endplates', 'connect', 'bi-layout-sidebar-inset', T('endplates')),
  C('connect.baseplate', 'connect', 'bi-border-bottom', T('baseplate')),
  C('connect.sheartabs', 'connect', 'bi-layout-three-columns', M('data-connect-menu', 'sheartabs')),
  C('connect.clipangles', 'connect', 'bi-textarea', M('data-connect-menu', 'clipangles')),
  C('connect.moments', 'connect', 'bi-distribute-vertical', M('data-connect-menu', 'moments')),
  C('connect.weldflanges', 'connect', 'bi-align-start', M('data-connect-menu', 'weldflanges')),   // the beam's own flanges to the column (conn-moment.js)
  C('connect.purlins', 'connect', 'bi-hdd-stack', M('data-connect-menu', 'purlins')),
  C('connect.splice', 'connect', 'bi-distribute-horizontal', M('data-connect-menu', 'splice')),
  C('connect.gusset', 'connect', 'bi-triangle', M('data-connect-menu', 'gusset')),
  C('connect.tiefootings', 'connect', 'bi-box-arrow-in-down', M('data-connect-menu', 'tiefootings')),   // base plates and the footings under them (base-footing.js)
  C('connect.tierod', 'connect', 'bi-slash-lg', M('data-connect-menu', 'tierod')),   // conn-tierod-ui.js
  C('connect.slots', 'connect', 'bi-layout-split', M('data-connect-menu', 'slots')),   // the slot of a tube's plate, cut
  C('connect.boltlengths', 'connect', 'bi-rulers', M('data-connect-menu', 'boltlengths')),   // bolt-change-ui.js
  C('connect.thruplates', 'connect', 'bi-distribute-horizontal', M('data-connect-menu', 'thruplates')),   // one plate through a tube column for two beams
  C('connect.mitre', 'connect', 'bi-chevron-bar-right', M('data-connect-menu', 'mitre')),   // 0.7.1 71.20
  ...offeredKinds().map((k) => C('connect.' + k.type, 'connect', k.offer.icon, M('data-connect-menu', 'conn:' + k.type))),
  C('connect.similar', 'connect', 'bi-files', M('data-connect-menu', 'similar')),
  C('connect.autopilot', 'connect', 'bi-magic', '[data-tab="autopilot"]', { label: 'auto.tab' }),
  C('connect.ownlist', 'connect', 'bi-collection', M('data-connect-menu', 'ownlist')),   // the user's own connections (own-ui.js)
  C('connect.ownsave', 'connect', 'bi-node-plus', M('data-connect-menu', 'ownsave')),
  C('connect.ownapart', 'connect', 'bi-boxes', M('data-connect-menu', 'ownapart')),

  C('edit.undo', 'edit', 'bi-arrow-counterclockwise', T('undo'), { defKeys: ['Ctrl+Z'] }),
  C('edit.redo', 'edit', 'bi-arrow-clockwise', T('redo'), { defKeys: ['Ctrl+Y', 'Ctrl+Shift+Z'] }),
  C('edit.copy', 'edit', 'bi-copy', T('copy'), { defKeys: ['Ctrl+C'] }),
  C('edit.paste', 'edit', 'bi-clipboard-plus', T('paste'), { defKeys: ['Ctrl+V'] }),
  C('edit.cut', 'edit', 'bi-scissors', M('data-edit-menu', 'cut'), { defKeys: ['Ctrl+X'] }),
  C('edit.paste-in-place', 'edit', 'bi-clipboard-check', M('data-edit-menu', 'paste-in-place'), { defKeys: ['Ctrl+Shift+V'] }),
  C('edit.duplicate', 'edit', 'bi-files', M('data-edit-menu', 'duplicate'), { defKeys: ['Ctrl+D'] }),
  C('edit.move', 'edit', 'bi-arrows-move', M('data-edit-menu', 'move'), { defKeys: ['M'] }),   // the M key (0.5 final sweep: Edit › More › Move)
  C('edit.delete', 'edit', 'bi-trash', M('data-edit-menu', 'delete'), { defKeys: ['Delete'], fixed: true }),
  C('edit.trim', 'edit', 'bi-align-end', M('data-edit-menu', 'trim')),   // edit-ui.js
  C('edit.split', 'edit', 'bi-scissors', M('data-edit-menu', 'split')),
  C('edit.join', 'edit', 'bi-union', M('data-edit-menu', 'join')),
  C('edit.holes-array', 'edit', 'bi-grid-3x3-gap', M('data-edit-menu', 'holes-array')),
  C('edit.my-objects', 'edit', 'bi-box-seam', M('data-edit-menu', 'my-objects'), { label: 'myobj.title' }),   // 0.12 PO.3: My objects
  C('edit.select-all', 'edit', 'bi-check2-all', M('data-edit-menu', 'select-all'), { defKeys: ['Ctrl+A'] }),
  C('edit.select-similar', 'edit', 'bi-ui-checks', M('data-edit-menu', 'select-similar')),
  C('edit.select-material', 'edit', 'bi-funnel', M('data-edit-menu', 'select-material')),
  C('edit.select-phase', 'edit', 'bi-funnel', M('data-edit-menu', 'select-phase')),
  C('edit.select-mark', 'edit', 'bi-funnel', M('data-edit-menu', 'select-mark')),
  C('edit.select-filter', 'edit', 'bi-funnel-fill', M('data-edit-menu', 'select-filter')),
  C('edit.lock', 'edit', 'bi-lock', M('data-edit-menu', 'lock')),
  C('edit.unlock', 'edit', 'bi-unlock', M('data-edit-menu', 'unlock')),
  C('edit.select-none', 'edit', 'bi-x-square', M('data-edit-menu', 'select-none'), { defKeys: ['Escape'], fixed: true }),

  C('output.ifc', 'output', 'bi-box', T('ifc')),
  C('output.ids', 'output', 'bi-clipboard2-check', M('data-output-menu', 'ids')),   // 0.7.1 71.25: Check against IDS… (ids-ui.js)
  C('output.usd', 'output', 'bi-box-arrow-up-right', T('usd')),   // 0.7 XF.8 (session usd)
  C('output.nc', 'output', 'bi-gear-wide-connected', T('nc')),
  C('output.nc-send', 'output', 'bi-send', T('nc-send')),   // 0.8 round 3 (EG.40)
  C('output.markrules', 'output', 'bi-tags', M('data-output-menu', 'markrules')),   // mark-rules-ui.js
  C('output.production', 'output', 'bi-list-check', M('data-output-menu', 'production')),   // prod-ui.js
  C('output.send', 'output', 'bi-send-check', M('data-output-menu', 'send')),   // send-ui.js
  C('output.loads', 'output', 'bi-truck', M('data-output-menu', 'loads')),   // loads-ui.js
  C('output.pnest', 'output', 'bi-bounding-box', M('data-output-menu', 'pnest'), { label: 'pnest.menu' }),   // pnest-ui.js
  C('output.sitebolts', 'output', 'bi-nut', M('data-output-menu', 'sitebolts'), { label: 'sbolt.menu' }),   // site-bolts-ui.js
  C('output.bom', 'output', 'bi-list-columns', T('bom')),
  C('output.shop', 'output', 'bi-file-earmark-ruled', T('shop')),
  C('output.drawings', 'output', 'bi-files', T('drawings')),
  C('output.bending', 'output', 'bi-bezier2', M('data-output-menu', 'bending')),
  C('output.rc-sheets', 'output', 'bi-file-earmark-break', M('data-output-menu', 'rc-sheets')),   // 0.9 RC.1
  C('output.rc-mesh', 'output', 'bi-grid-3x3', M('data-output-menu', 'rc-mesh')),   // MW.407
  C('output.weldlist', 'output', 'bi-lightning-charge', M('data-output-menu', 'weldlist')),   // MW.659: the Welds tab (weld-ui.js)
  C('output.weldreport', 'output', 'bi-file-earmark-text', M('data-output-menu', 'weldreport')),   // weld-report-ui.js
  C('output.report', 'output', 'bi-clipboard-data', M('data-output-menu', 'report')),
  C('output.xlsx', 'output', 'bi-file-earmark-spreadsheet', M('data-output-menu', 'xlsx')),
  C('output.ownreports', 'output', 'bi-table', M('data-output-menu', 'ownreports'), { label: 'orep.menu' }),   // orep-ui.js
  C('output.kiss', 'output', 'bi-file-earmark-arrow-down', M('data-output-menu', 'kiss')),
  C('output.exchange', 'output', 'bi-box-arrow-up-right', M('data-output-menu', 'exchange'), { label: 'xch.menu' }),   // xch-ui.js
  C('output.bcf', 'output', 'bi-chat-square-text', M('data-output-menu', 'bcf'), { label: 'bcf.menu' }),   // bcf-ui.js
  C('output.nc-check', 'output', 'bi-ui-checks', M('data-output-menu', 'nc-check')),   // nc-ui.js
  C('output.cutdxf', 'output', 'bi-scissors', M('data-output-menu', 'cutdxf')),   // FX.852

  // the stage's view bar
  C('view.3d', 'view', 'bi-box', '[data-view="3d"]'),
  C('view.plan', 'view', 'bi-grid-3x3', '[data-view="plan"]'),
  C('view.elevation', 'view', 'bi-building', '[data-view="elevation"]'),
  C('view.fit', 'view', 'bi-arrows-fullscreen', '.dc-viewbar [data-act="fit"]'),
  C('view.connboxes', 'view', 'bi-bounding-box-circles', '.dc-viewbar [data-act="connboxes"]', { label: 'page.view.connboxes' }),   // conn-boxes.js
  C('view.problems', 'view', 'bi-exclamation-triangle', '[data-problems-open]', { defKeys: ['Ctrl+Shift+M'], keyOnly: true, optional: true }),   // 0.7.1: the shell's Problems panel (rebindable; docs/0.8-PROBLEMS-SPEC.md)

  C('app.settings', 'app', 'bi-gear', '[data-settings-open]', { defKeys: ['Ctrl+,'], keyOnly: true }),
  C('app.palette', 'app', 'bi-search', '[data-palette-open]', { defKeys: ['Ctrl+K'], keyOnly: true }),
  C('app.help', 'app', 'bi-question-circle', '[data-help-open]', { defKeys: ['F1'], keyOnly: true }),
  C('app.about', 'app', 'bi-info-circle', '[data-about-open]', { keyOnly: true }),   // ABT.1: opens the shell's About dialog
];
export const GROUPS = ['file', 'place', 'assist', 'connect', 'rebar', 'edit', 'output', 'view', 'app'];

const DEFAULT_KEYS = Object.fromEntries(COMMANDS.filter((c) => c.defKeys.length && !c.fixed).map((c) => [c.id, c.defKeys.slice()]));
const CTRL_KEYS = Object.fromEntries(Object.entries(DEFAULT_KEYS).filter(([, k]) => k.every((x) => /^(Ctrl|F\d)/.test(x))));

const m = (label, items) => ({ label: 'input.m.' + label, items });
// A panel is [name, items, more?]: items are ids or { id, size: 'lg' | 'sm' } / { split: [ids] } (0.7 RIBBON-COMPACT, docs/apps/app-input.md); `more` = the group's extra tools (its arrow).
const tab = (label, panels) => ({ label: 'input.m.' + label, panels: panels.map(([l, items, more]) => ({ label: 'input.m.' + l, items, ...(more ? { more } : {}) })) });
const sm = (id) => ({ id, size: 'sm' }), lg = (id) => ({ id, size: 'lg' });

// The first tools of a group are the ones a person who models or edits by hand reaches for most: column, beam, plate, bolt, footing, wall, slab, grids. What a form makes stands apart, in Assistants.
const ASSIST = [['structures', ['assist.portal', 'assist.truss', 'assist.purlins']], ['access', ['place.stair', 'assist.platform', 'assist.spiral', 'assist.rack']], ['tanks', ['assist.tank', 'assist.shell']], ['forms', ['place.gen', 'place.plant']]];
const REBAR = ['rebar.bar', 'place.concrete', 'rebar.dapped', 'rebar.corbel', 'rebar.congestion'];
const APPLY = ['connect.similar', 'connect.autopilot', 'connect.boltlengths'];
// Home: what a day's work asks for most, from modeling to drawings, so nobody has to change tabs. Each is in the tab of its own kind too. A person changes it on the screen: the right button on a tool (app-workspace-edit.js).
const HOME = [['select', [lg('place.select')]], ['modeling', [lg('place.column'), lg('place.beam'), lg('place.plate'), lg('place.bolt'), sm('place.footing'), sm('place.wall'), sm('place.slab'), sm('place.brace'), sm('place.grids')]],
  ['detailing', [lg('connect.node'), sm('connect.endplates'), sm('connect.baseplate'), sm('connect.sheartabs'), sm('connect.splice'), lg('rebar.bar')]],
  ['edit', [lg('edit.move'), lg('edit.duplicate'), sm('edit.trim'), sm('edit.split'), sm('edit.delete')]], ['drawings', [lg('output.drawings'), sm('output.shop'), sm('output.rc-sheets'), sm('output.bom')]]];
const FILE_MENU = ['file.new', 'file.open', 'file.import', 'place.background', 'place.refmodel', 'place.cloud', 'file.sample', 'file.sample-tank', '-', 'file.save', 'file.save-older', 'file.close', '-', 'app.settings', 'app.palette', 'app.help', 'app.about'];

export const STYLES = {
  detailcraft: {
    format: 'cadcraft-input', version: 1, id: 'detailcraft', name: 'input.style.detailcraft', builtin: true, layout: 'toolbar',
    keys: DEFAULT_KEYS,
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle', 'right'], orbit3d: null },   // null: the 3D view's own buttons
  },
  drafting: {
    format: 'cadcraft-input', version: 1, id: 'drafting', name: 'input.style.drafting', builtin: true, layout: 'ribbon', commandLine: true,
    menus: [m('file', FILE_MENU)],
    quick: ['file.new', 'file.open', 'file.save', 'output.drawings', 'edit.undo', 'edit.redo'],
    tabs: [
      tab('home', [
        ['draw', ['place.column', 'place.beam', 'place.brace', 'place.plate', 'place.bolt', 'place.footing', 'place.wall', 'place.slab', 'place.grids', 'place.rccolumn', 'place.rcbeam', 'place.shape', 'place.taper', 'place.weld', 'place.handweld', 'place.background', 'place.refmodel', 'place.cloud']],
        ['modify', ['place.select', 'edit.move', 'edit.copy', 'edit.paste', 'edit.duplicate', 'edit.trim', 'edit.split', 'edit.join', 'edit.holes-array', 'edit.delete']],
        ['connections', ['connect.node', ...connectOrder().map((k) => 'connect.' + k), ...APPLY, 'connect.ownlist', 'connect.ownsave', 'connect.ownapart']],
        ['rebar', REBAR],
        ['clipboard', ['edit.cut', 'edit.paste-in-place', 'edit.my-objects', 'edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.lock', 'edit.unlock']],
      ]),
      tab('assist', ASSIST),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation', 'view.fit', 'view.connboxes']]]),
      tab('output', [['plot', ['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules']], ['production', ['output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts']], ['export', ['output.ifc', 'output.ids', 'output.usd', 'output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss', 'output.exchange', 'output.bcf']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.weldreport', 'output.report', 'output.xlsx', 'output.ownreports']]]),
    ],
    labels: { 'output.drawings': 'input.lbl.drafting.drawings' },
    keys: { ...CTRL_KEYS },
    typed: {
      'place.select': ['SELECT'], 'place.beam': ['BEAM', 'BM'], 'place.column': ['COLUMN', 'COL'], 'place.brace': ['BRACE', 'BR'],
      'place.plate': ['PLATE', 'PL'], 'place.shape': ['PLATEOUTLINE', 'PO'], 'place.taper': ['TAPERBEAM', 'TB'], 'place.bolt': ['BOLT', 'FREEBOLT'], 'place.weld': ['SPOTWELD', 'FREEWELD'], 'place.handweld': ['WELD', 'WELDPARTS'], 'place.background': ['BACKGROUND', 'BG', 'ATTACH'], 'place.refmodel': ['REFMODEL', 'RM'], 'place.cloud': ['POINTCLOUD', 'PCLOUD'], 'place.footing': ['FOOTING', 'FTG'], 'place.wall': ['WALL'], 'place.slab': ['SLAB'], 'place.grids': ['GRID', 'GRIDS'], 'rebar.bar': ['REBAR'], 'assist.portal': ['PORTALFRAME'], 'assist.truss': ['TRUSS'], 'assist.platform': ['PLATFORM'], 'connect.autopilot': ['AUTOPILOT'], 'place.stair': ['STAIR'], 'place.concrete': ['CONCRETE', 'RCDETAIL'], 'output.rc-sheets': ['RCSHEETS', 'BBS'],
      'connect.node': ['CONNECT', 'CONN'], 'connect.endplates': ['ENDPLATE', 'EP'], 'connect.baseplate': ['BASEPLATE', 'BP'], 'connect.sheartabs': ['SHEARTAB', 'ST'], 'connect.clipangles': ['CLIPANGLE', 'CA'], 'connect.purlins': ['PURLINCLEAT', 'PC'], 'connect.moments': ['FLANGEPLATES', 'FP'],
      'connect.splice': ['SPLICE'], 'connect.gusset': ['GUSSET'], 'connect.slots': ['TUBESLOTS'], 'connect.tierod': ['TIEROD', 'CLEVIS'], 'connect.thruplates': ['THROUGHPLATE'], 'connect.tiefootings': ['TIEFOOTINGS'], 'connect.boltlengths': ['BOLTLENGTHS'], 'connect.weldflanges': ['WELDFLANGES'], 'connect.mitre': ['MITRE', 'MITER'], 'connect.similar': ['SIMILAR', 'MATCH'], 'connect.ownlist': ['MYCONN'], 'connect.ownsave': ['SAVECONN'], 'connect.ownapart': ['TAKEAPART'], ...Object.fromEntries(offeredKinds().map((k) => ['connect.' + k.type, k.offer.words || []])),
      'edit.undo': ['U', 'UNDO'], 'edit.redo': ['REDO'], 'edit.copy': ['COPYCLIP', 'CP'], 'edit.paste': ['PASTECLIP'], 'edit.cut': ['CUTCLIP'],
      'edit.paste-in-place': ['PASTEORIG'], 'edit.duplicate': ['DUPLICATE', 'DUP'], 'edit.move': ['MOVE', 'M'], 'edit.delete': ['ERASE', 'E'], 'edit.select-all': ['SELECTALL', 'AI_SELALL'], 'edit.select-similar': ['SELECTSIMILAR'],
      'edit.trim': ['TRIM', 'TR', 'EXTEND', 'EX'], 'edit.split': ['BREAK', 'BRK', 'SPLIT'], 'edit.join': ['JOIN', 'J'], 'edit.holes-array': ['HOLEARRAY', 'HA'], 'edit.select-filter': ['FILTER', 'FI', 'QSELECT'],
      'output.ifc': ['IFCOUT', 'IFC'], 'output.ids': ['IDS', 'IDSCHECK'], 'output.usd': ['USDOUT', 'USD'], 'output.nc': ['NC', 'DSTV'], 'output.bom': ['BOM'], 'output.shop': ['SHOP', 'SHOPDRAWING'],
      'output.drawings': ['DRAWINGS', 'PLOT'], 'output.bending': ['BENDING'], 'output.report': ['REPORT'], 'output.xlsx': ['XLSX'], 'output.weldlist': ['WELDLIST'], 'output.kiss': ['KISS'], 'output.exchange': ['EXCHANGE'], 'output.bcf': ['BCF'], 'output.cutdxf': ['CUTDXF'], 'output.nc-check': ['NCCHECK'],
      'view.3d': ['3D'], 'view.plan': ['PLAN'], 'view.elevation': ['ELEVATION', 'ELEV'], 'view.fit': ['ZOOM', 'Z', 'ZE'], 'view.connboxes': ['CONNBOXES'],
      'file.new': ['NEW'], 'file.open': ['OPEN'], 'file.import': ['IMPORT', 'IFCIN'], 'file.save': ['SAVE', 'QSAVE'], 'file.sample': ['SAMPLE'], 'file.sample-tank': ['SAMPLETANK'],
      'app.settings': ['OPTIONS', 'SETTINGS'], 'app.help': ['HELP'],
    },
    // the classic program: the middle button pans the plan and elevations; in 3D the middle button pans, Shift + middle orbits
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'none', middle: 'pan', right: 'none' } },
  },
  steel: {
    format: 'cadcraft-input', version: 1, id: 'steel', name: 'input.style.steel', builtin: true, layout: 'ribbon',
    menus: [m('file', FILE_MENU)],
    quick: ['file.open', 'file.save', 'edit.undo', 'edit.redo'],
    tabs: [
      tab('home', HOME),
      tab('modeling', [['select', ['place.select']], ['members', [lg('place.column'), lg('place.beam'), sm('place.brace'), sm('place.taper')]], ['plates', [lg('place.plate'), lg('place.bolt'), sm('place.shape'), sm('place.weld'), sm('place.handweld')]], ['concrete', [lg('place.footing'), lg('place.wall'), lg('place.slab'), sm('place.rccolumn'), sm('place.rcbeam')]], ['grids', [lg('place.grids')]], ['background', [sm('place.background'), sm('place.refmodel'), sm('place.cloud')]]]),
      tab('assist', ASSIST),
      tab('detailing', [['connections', [lg('connect.node'), 'connect.endplates', sm('connect.baseplate'), sm('connect.sheartabs'), { split: connectOrder().filter((k) => !['endplates', 'baseplate', 'sheartabs'].includes(k)).map((k) => 'connect.' + k), size: 'sm' }]], ['apply', APPLY.map((id, i) => (i ? sm(id) : lg(id)))], ['own', ['connect.ownlist', sm('connect.ownsave'), sm('connect.ownapart')]], ['rebar', REBAR.map((id, i) => (i < 2 ? lg(id) : sm(id)))]]),
      tab('edit', [['transform', [lg('edit.move'), lg('edit.duplicate'), lg('edit.trim'), lg('edit.split'), sm('edit.join'), sm('edit.holes-array'), sm('edit.delete')]], ['clipboard', [lg('edit.copy'), lg('edit.paste'), sm('edit.cut'), sm('edit.paste-in-place')]], ['selection', ['edit.select-similar', 'edit.select-all', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.my-objects', 'edit.lock', 'edit.unlock']]]),
      tab('drawings', [['drawings', ['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.weldreport', 'output.report', 'output.xlsx', 'output.ownreports']]]),
      tab('fabrication', [['production', ['output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts']], ['nc', ['output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss']], ['exchange', ['output.ifc', 'output.ids', 'output.usd', 'output.exchange', 'output.bcf', 'file.import']]]),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation']], ['navigate', ['view.fit', 'view.connboxes']]]),
    ],
    labels: { 'place.select': 'input.lbl.steel.select', 'place.concrete': 'input.lbl.steel.rebar', 'place.gen': 'page.tool.gen' },
    keys: { ...DEFAULT_KEYS },
    // steel detailing programs: the middle button pans everywhere, the right button is left for menus
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'orbit', middle: 'pan', right: 'none' } },
  },
};
export const STYLE_ORDER = ['detailcraft', 'drafting', 'steel'];

/** IP.4: each style's family ("use this style in every app"). No menu-bar style: that family keeps DetailCraft's own. */
export const FAMILY = { detailcraft: 'own', drafting: 'classic', steel: 'ribbon' };
export const STORE = 'detailcraft.input';

/** The page side (app-input-ui.js): the mouse goes to the view (input-mouse.js → view3d.js). detailcraft.js sets
 *  window.ccInputHooks = { status, busy }. */
export function hooks() {
  return {
    mouse: (mm) => setMouse(mm),
    why: (c, b, generic) => (c.id === 'app.about' && !b && document.querySelector('[data-about]') ? '' : generic(c, b)),   // ABT.1: the shell's About button exists only inside the Help panel; the event opens the same dialog
    prepare: (c) => { if (c.id === 'app.about' && !document.querySelector('[data-about-open]')) window.dispatchEvent(new CustomEvent('cc-about-open')); return ''; },
  };
}
