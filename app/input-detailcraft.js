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
 * Icons are the app's own drawings (tool-icons.js, bi-dc-…): one for each command, no two alike.
 *
 * Two orders of the same commands (command-order.js): "work", in the tables below, and "classic", the tabs these ribbons had before (CLASSIC). setOrder() puts one in STYLES and
 * COMMANDS, which the shell reads live. Keys, typed words, the mouse and the quick buttons are the same in both.
 *
 * STYLES: DetailCraft (today's toolbar), Drafting classic (a small ribbon and a command line of typed words: DetailCraft has
 * no command line of its own), Steel ribbon (tabs the way steel detailing programs arrange them: Home, Modeling, Assistants, Detailing, Modify,
 * Drawings, Review, Fabrication, View). Named for a way of working, never for a product.
 */

import { setMouse } from './input-mouse.js';
import { offeredKinds, connectOrder } from './conn-kinds.js';
import './conn-all.js';
import { installIcons } from './tool-icons.js';
import { order } from './command-order.js';

const C = (id, group, icon, sel, more = {}) => ({ id, group, icon, sel, label: 'input.cmd.' + id, defKeys: [], ...more });
const T = (act) => `.dc-tool-row > [data-act="${act}"]`;   // a toolbar button (not its menu's copy)
const M = (menu, act) => `[${menu}] [data-act="${act}"]`;    // an item of a toolbar "More" menu
const A = (act) => `.dc-tools [data-act="${act}"]`;   // one that is a button in one order and in a menu, or in another menu, in the other

const OFFER_ICON = { beamplate: 'bi-dc-beamplate', bracing: 'bi-dc-bracing', capplate: 'bi-dc-capplate', embed: 'bi-dc-embed', hatplate: 'bi-dc-hatplate', joistseat: 'bi-dc-joistseat', tee: 'bi-dc-tee', turnbuckle: 'bi-dc-turnbuckle' };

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
  C('place.beam', 'place', 'bi-dc-beam', T('tool:beam'), { defKeys: ['B'] }),
  C('place.column', 'place', 'bi-dc-column', T('tool:column'), { defKeys: ['C'] }),
  C('place.brace', 'place', 'bi-dc-brace', T('tool:brace'), { defKeys: ['R'] }),
  C('place.plate', 'place', 'bi-dc-plate', T('tool:plate'), { defKeys: ['P'] }),
  C('place.shape', 'place', 'bi-dc-shape', M('data-place-menu', 'tool:shape')),   // FX.852: a plate by its outline
  C('place.taper', 'place', 'bi-dc-taper', M('data-place-menu', 'tool:taper')),   // FX.852: tapered welded I-beam
  C('place.bolt', 'place', 'bi-dc-bolt', A('tool:bolt')),   // FX.852: one bolt placed freely
  C('place.weld', 'place', 'bi-dc-weld', M('data-place-menu', 'tool:weld')),   // FX.852: one spot weld placed freely
  C('place.handweld', 'place', 'bi-dc-handweld', M('data-place-menu', 'tool:handweld')),   // a weld along an edge of two parts (hand-weld-ui.js)
  C('place.background', 'place', 'bi-layers', M('data-place-menu', 'background')),   // a drawing under the model (ref-ui.js)
  C('place.cloud', 'place', 'bi-cloud-haze2', M('data-place-menu', 'cloud')),   // a laser scan beside it (pc-ui.js)
  C('place.refmodel', 'place', 'bi-boxes', M('data-place-menu', 'refmodel')),   // another trade's 3D model beside it (rmod-ui.js)
  C('place.footing', 'place', 'bi-dc-footing', T('tool:footing'), { defKeys: ['F'] }),
  C('place.wall', 'place', 'bi-dc-wall', M('data-place-menu', 'rc:wall'), { label: 'rc.kind.wall' }),   // drawn by clicking its ends (rc-place-ui.js)
  C('place.slab', 'place', 'bi-dc-slab', M('data-place-menu', 'rc:slab'), { label: 'rc.kind.slab' }),
  C('place.opening', 'place', 'bi-dc-opening', M('data-place-menu', 'tool:opening'), { label: 'rc.draw.opening' }),   // a door, a window or a plain opening in a wall or a slab
  C('place.gwall', 'place', 'bi-dc-gwall', M('data-place-menu', 'tool:gwall'), { label: 'gwall.name' }),   // a wall that only stands for something not detailed (gwall-ui.js)
  C('place.mwall', 'place', 'bi-dc-mwall', M('data-place-menu', 'tool:mwall'), { label: 'mas.name' }),   // a wall laid by pieces, of block or brick (mas/mas-ui.js)
  C('place.mtie', 'place', 'bi-dc-mtie', M('data-place-menu', 'tool:mtie'), { label: 'mas.conf.tool' }),   // a castillo or a dala in one of them (mas/confined-ui.js)
  C('place.mdala', 'place', 'bi-dc-mtie', M('data-place-menu', 'tool:mtie'), { label: 'mas.conf.one.d', keyOnly: true }),   // the same tool, for dalas: only a typed word or a key
  C('place.rccolumn', 'place', 'bi-dc-rccolumn', M('data-place-menu', 'rc:column'), { label: 'rc.kind.column' }),   // the Concrete tab, ready to add one by the grid lines (rc-ui.js startAdd)
  C('place.rcbeam', 'place', 'bi-dc-rcbeam', M('data-place-menu', 'rc:beam'), { label: 'rc.kind.beam' }),
  C('place.grids', 'place', 'bi-dc-grids', M('data-place-menu', 'grids'), { label: 'page.left.grids.title' }),
  C('place.stair', 'assist', 'bi-dc-stair', T('tool:stair'), { defKeys: ['S'] }),
  C('place.plant', 'assist', 'bi-diagram-3', T('plant')),   // 0.13 FX.745: Plant steel (pipe racks, platforms, guard rails, ladders)
  C('place.gen', 'assist', 'bi-grid-3x3-gap', T('gen')),   // trusses, portal frames and spiral stairs from a form (gen-ui.js)
  // the assistants one by one: each opens the form of what it makes (gen-ui.js, plant-ui.js)
  C('assist.portal', 'assist', 'bi-dc-portal', A('gen:portal'), { label: 'gen.kind.portal' }),
  C('assist.truss', 'assist', 'bi-dc-truss', A('gen:truss'), { label: 'gen.kind.truss' }),
  C('assist.purlins', 'assist', 'bi-dc-purlins', A('gen:purlins'), { label: 'gen.kind.purlins' }),
  C('assist.sheets', 'assist', 'bi-dc-sheets', A('cover:sheets'), { label: 'cover.menu' }),   // cover/cover-ui.js
  C('assist.deck', 'assist', 'bi-dc-deck', A('cover:deck'), { label: 'deck.menu' }),   // cover/deck-ui.js
  C('assist.studribs', 'assist', 'bi-dc-studribs', A('cover:studs'), { label: 'studs.ribs.add' }),   // cover/stud-ribs-ui.js
  C('assist.pourstop', 'assist', 'bi-dc-pourstop', A('cover:stops'), { label: 'stop.undo' }),   // cover/stop-ui.js
  C('assist.gutter', 'assist', 'bi-dc-gutter', A('cover:drain'), { label: 'drain.menu' }),   // cover/drain-ui.js
  C('assist.profile', 'assist', 'bi-dc-sheetprofile', A('cover:profile'), { label: 'cover.sp.menu' }),   // cover/shape-ui.js
  C('assist.platform', 'assist', 'bi-dc-platform', A('plant:platform'), { label: 'plant.kind.platform' }),
  C('assist.rack', 'assist', 'bi-dc-rack', A('plant:rack'), { label: 'plant.kind.rack' }),
  C('assist.spiral', 'assist', 'bi-dc-spiral', A('gen:spiral'), { label: 'gen.kind.spiral' }),
  C('assist.tank', 'assist', 'bi-dc-tank', A('gen:tank'), { label: 'gen.kind.tank' }),
  C('assist.shell', 'assist', 'bi-dc-shell', A('gen:shell'), { label: 'gen.kind.shell' }),

  // reinforcement of concrete: a bar by hand and the tabs of the bottom panel
  C('rebar.bar', 'rebar', 'bi-dc-bar', A('tool:bar'), { label: 'rc.hand.tool' }),
  C('rebar.dapped', 'rebar', 'bi-dc-dapped', '[data-tab="dapped"]', { label: 'dapped.tab' }),
  C('rebar.corbel', 'rebar', 'bi-dc-corbel', '[data-tab="corbel"]', { label: 'corbel.tab' }),
  C('rebar.congestion', 'rebar', 'bi-dc-congestion', '[data-tab="congestion"]', { label: 'cong.tab' }),
  C('place.concrete', 'rebar', 'bi-dc-concrete', '[data-tab="rc"]'),   // 0.9 RC.1: the Concrete tab (beams, columns, slabs, walls and their bars)

  C('connect.node', 'connect', 'bi-dc-node', A('connect-node'), { label: 'page.tool.connnode' }),   // the nodes of what is selected, one by one (conn-nodes-ui.js)
  C('connect.endplates', 'connect', 'bi-dc-endplate', T('endplates')),
  C('connect.baseplate', 'connect', 'bi-dc-baseplate', T('baseplate')),
  C('connect.sheartabs', 'connect', 'bi-dc-sheartab', M('data-connect-menu', 'sheartabs')),
  C('connect.clipangles', 'connect', 'bi-dc-clipangle', M('data-connect-menu', 'clipangles')),
  C('connect.moments', 'connect', 'bi-dc-flangeplate', M('data-connect-menu', 'moments')),
  C('connect.weldflanges', 'connect', 'bi-dc-weldflange', M('data-connect-menu', 'weldflanges')),   // the beam's own flanges to the column (conn-moment.js)
  C('connect.purlins', 'connect', 'bi-dc-purlincleat', M('data-connect-menu', 'purlins')),
  C('connect.splice', 'connect', 'bi-dc-splice', M('data-connect-menu', 'splice')),
  C('connect.gusset', 'connect', 'bi-dc-gusset', M('data-connect-menu', 'gusset')),
  C('connect.tiefootings', 'connect', 'bi-dc-tiefooting', M('data-connect-menu', 'tiefootings')),   // base plates and the footings under them (base-footing.js)
  C('connect.tierod', 'connect', 'bi-dc-tierod', M('data-connect-menu', 'tierod')),   // conn-tierod-ui.js
  C('connect.slots', 'connect', 'bi-dc-slot', M('data-connect-menu', 'slots')),   // the slot of a tube's plate, cut
  C('connect.boltlengths', 'connect', 'bi-dc-boltlength', M('data-connect-menu', 'boltlengths')),   // bolt-change-ui.js
  C('connect.thruplates', 'connect', 'bi-dc-thruplate', M('data-connect-menu', 'thruplates')),   // one plate through a tube column for two beams
  C('connect.mitre', 'connect', 'bi-dc-mitre', M('data-connect-menu', 'mitre')),   // 0.7.1 71.20
  ...offeredKinds().map((k) => C('connect.' + k.type, 'connect', OFFER_ICON[k.type] || k.offer.icon, M('data-connect-menu', 'conn:' + k.type))),
  C('connect.similar', 'connect', 'bi-dc-similar', M('data-connect-menu', 'similar')),
  C('connect.autopilot', 'connect', 'bi-dc-connectall', '[data-tab="autopilot"]', { label: 'auto.tab' }),
  C('connect.ownlist', 'connect', 'bi-bookmark-star', M('data-connect-menu', 'ownlist')),   // the user's own connections (own-ui.js)
  C('connect.ownsave', 'connect', 'bi-node-plus', M('data-connect-menu', 'ownsave')),
  C('connect.ownapart', 'connect', 'bi-puzzle', M('data-connect-menu', 'ownapart')),

  C('edit.undo', 'edit', 'bi-arrow-counterclockwise', T('undo'), { defKeys: ['Ctrl+Z'] }),
  C('edit.redo', 'edit', 'bi-arrow-clockwise', T('redo'), { defKeys: ['Ctrl+Y', 'Ctrl+Shift+Z'] }),
  C('edit.copy', 'edit', 'bi-copy', T('copy'), { defKeys: ['Ctrl+C'] }),
  C('edit.paste', 'edit', 'bi-clipboard-plus', T('paste'), { defKeys: ['Ctrl+V'] }),
  C('edit.cut', 'edit', 'bi-scissors', M('data-edit-menu', 'cut'), { defKeys: ['Ctrl+X'] }),
  C('edit.paste-in-place', 'edit', 'bi-clipboard-check', M('data-edit-menu', 'paste-in-place'), { defKeys: ['Ctrl+Shift+V'] }),
  C('edit.duplicate', 'edit', 'bi-dc-duplicate', M('data-edit-menu', 'duplicate'), { defKeys: ['Ctrl+D'] }),
  C('edit.move', 'edit', 'bi-dc-move', M('data-edit-menu', 'move'), { defKeys: ['M'] }),   // the M key (0.5 final sweep: Edit › More › Move)
  C('edit.delete', 'edit', 'bi-trash', M('data-edit-menu', 'delete'), { defKeys: ['Delete'], fixed: true }),
  C('edit.trim', 'edit', 'bi-dc-trim', M('data-edit-menu', 'trim')),   // edit-ui.js
  C('edit.split', 'edit', 'bi-dc-split', M('data-edit-menu', 'split')),
  C('edit.join', 'edit', 'bi-dc-join', M('data-edit-menu', 'join')),
  C('edit.holes-array', 'edit', 'bi-dc-holes', M('data-edit-menu', 'holes-array')),
  C('edit.profile', 'edit', 'bi-dc-profile', M('data-edit-menu', 'profile'), { label: 'page.edit.profile' }),   // another profile for what is selected (edit-ui.js)
  C('edit.rotate', 'edit', 'bi-dc-rotate', M('data-edit-menu', 'rotate'), { label: 'page.edit.rotate' }),   // the forms of xf-ui.js
  C('edit.mirror', 'edit', 'bi-dc-mirror', M('data-edit-menu', 'mirror'), { label: 'page.edit.mirror' }),
  C('edit.array', 'edit', 'bi-dc-array', M('data-edit-menu', 'array'), { label: 'page.edit.array' }),
  C('edit.my-objects', 'edit', 'bi-box-seam', M('data-edit-menu', 'my-objects'), { label: 'myobj.title' }),   // 0.12 PO.3: My objects
  C('edit.select-all', 'edit', 'bi-check2-all', M('data-edit-menu', 'select-all'), { defKeys: ['Ctrl+A'] }),
  C('edit.select-similar', 'edit', 'bi-ui-checks', M('data-edit-menu', 'select-similar')),
  C('edit.select-material', 'edit', 'bi-dc-samematerial', M('data-edit-menu', 'select-material')),
  C('edit.select-phase', 'edit', 'bi-dc-samephase', M('data-edit-menu', 'select-phase')),
  C('edit.select-mark', 'edit', 'bi-dc-samemark', M('data-edit-menu', 'select-mark')),
  C('edit.select-filter', 'edit', 'bi-funnel-fill', M('data-edit-menu', 'select-filter')),
  C('edit.find', 'edit', 'bi-search', '[data-find-focus]', { label: 'find.label', defKeys: ['Ctrl+F'], keyOnly: true }),   // the selection box, always over the drawing (find-box-ui.js)
  C('edit.group', 'edit', 'bi-collection', M('data-edit-menu', 'group'), { label: 'grp.create', defKeys: ['Ctrl+G'] }),   // named groups (groups-ui.js)
  C('edit.ungroup', 'edit', 'bi-subtract', M('data-edit-menu', 'ungroup'), { label: 'grp.dissolve', defKeys: ['Ctrl+Shift+G'] }),
  C('edit.group-add', 'edit', 'bi-plus-square', M('data-edit-menu', 'group-add'), { label: 'grp.add' }),
  C('edit.group-take', 'edit', 'bi-dash-square-dotted', M('data-edit-menu', 'group-take'), { label: 'grp.take' }),
  C('edit.lock', 'edit', 'bi-lock', M('data-edit-menu', 'lock')),
  C('edit.unlock', 'edit', 'bi-unlock', M('data-edit-menu', 'unlock')),
  C('edit.select-none', 'edit', 'bi-dash-square', M('data-edit-menu', 'select-none'), { defKeys: ['Escape'], fixed: true }),

  C('output.ifc', 'output', 'bi-building-down', T('ifc')),
  C('output.ids', 'output', 'bi-clipboard2-check', M('data-output-menu', 'ids')),   // 0.7.1 71.25: Check against IDS… (ids-ui.js)
  C('output.usd', 'output', 'bi-box-arrow-up-right', T('usd')),   // 0.7 XF.8 (session usd)
  C('output.nc', 'output', 'bi-gear-wide-connected', T('nc')),
  C('output.nc-send', 'output', 'bi-send', T('nc-send')),   // 0.8 round 3 (EG.40)
  C('output.takeout', 'output', 'bi-dc-takeout', M('data-output-menu', 'takeout')),   // scope-ui.js
  C('output.markrules', 'output', 'bi-dc-numbering', M('data-output-menu', 'markrules')),   // mark-rules-ui.js
  C('output.production', 'output', 'bi-list-check', M('data-output-menu', 'production')),   // prod-ui.js
  C('output.send', 'output', 'bi-send-check', M('data-output-menu', 'send')),   // send-ui.js
  C('output.loads', 'output', 'bi-truck', M('data-output-menu', 'loads')),   // loads-ui.js
  C('output.pnest', 'output', 'bi-bounding-box', M('data-output-menu', 'pnest'), { label: 'pnest.menu' }),   // pnest-ui.js
  C('output.sitebolts', 'output', 'bi-nut', M('data-output-menu', 'sitebolts'), { label: 'sbolt.menu' }),   // site-bolts-ui.js
  C('output.bom', 'output', 'bi-dc-bomcsv', T('bom')),
  C('output.shop', 'output', 'bi-dc-shop', T('shop')),
  C('output.drawings', 'output', 'bi-dc-ga', T('drawings')),
  C('output.bending', 'output', 'bi-dc-bending', M('data-output-menu', 'bending')),
  C('output.rc-sheets', 'output', 'bi-dc-rcsheet', M('data-output-menu', 'rc-sheets')),   // 0.9 RC.1
  C('output.rc-mesh', 'output', 'bi-dc-mesh', M('data-output-menu', 'rc-mesh')),   // MW.407
  C('output.weldlist', 'output', 'bi-dc-weldlist', M('data-output-menu', 'weldlist')),   // MW.659: the Welds tab (weld-ui.js)
  C('output.weldreport', 'output', 'bi-file-earmark-text', M('data-output-menu', 'weldreport')),   // weld-report-ui.js
  C('output.report', 'output', 'bi-clipboard-data', M('data-output-menu', 'report')),
  C('output.xlsx', 'output', 'bi-file-earmark-spreadsheet', M('data-output-menu', 'xlsx')),
  C('output.ownreports', 'output', 'bi-table', M('data-output-menu', 'ownreports'), { label: 'orep.menu' }),   // orep-ui.js
  C('output.kiss', 'output', 'bi-file-earmark-arrow-down', M('data-output-menu', 'kiss')),
  C('output.exchange', 'output', 'bi-arrow-left-right', M('data-output-menu', 'exchange'), { label: 'xch.menu' }),   // xch-ui.js
  C('output.bcf', 'output', 'bi-chat-square-text', M('data-output-menu', 'bcf'), { label: 'bcf.menu' }),   // bcf-ui.js
  C('output.nc-check', 'output', 'bi-dc-nccheck', M('data-output-menu', 'nc-check')),   // nc-ui.js
  C('output.cutdxf', 'output', 'bi-dc-cutfile', M('data-output-menu', 'cutdxf')),   // FX.852

  // looking over what is modeled: the tabs of the bottom panel, and measuring
  C('review.problems', 'output', 'bi-exclamation-triangle', '[data-tab="problems"]', { label: 'page.rep.problems' }),
  C('review.clashes', 'output', 'bi-dc-clash', '[data-tab="clashes"]', { label: 'clash.tab' }),
  C('review.bom', 'output', 'bi-dc-bom', '[data-tab="bom"]', { label: 'page.rep.bom' }),
  C('review.sheets', 'output', 'bi-dc-sheetlist', '[data-tab="sheets"]', { label: 'clist.tab' }),   // cover/cover-list.js
  C('review.masonry', 'output', 'bi-bricks', '[data-tab="masonry"]', { label: 'mas.names' }),   // mas/mas-list.js
  C('review.measure', 'output', 'bi-dc-measure', M('data-output-menu', 'measure'), { label: 'page.tool.measure' }),   // rmod-ui.js

  // the stage's view bar
  C('view.3d', 'view', 'bi-box', '[data-view="3d"]'),
  C('view.plan', 'view', 'bi-dc-plan', '[data-view="plan"]'),
  C('view.elevation', 'view', 'bi-dc-elevation', '[data-view="elevation"]'),
  C('view.fit', 'view', 'bi-arrows-fullscreen', '.dc-viewbar [data-act="fit"]'),
  C('view.selection', 'view', 'bi-crosshair', M('data-edit-menu', 'show-selection')),   // show-refs.js
  C('view.connboxes', 'view', 'bi-bounding-box-circles', '.dc-viewbar [data-act="connboxes"]', { label: 'page.view.connboxes' }),   // conn-boxes.js
  C('view.isolate', 'view', 'bi-bullseye', '.dc-viewbar [data-act="isolate"]', { label: 'page.view.isolate' }),   // view-hidden.js
  C('view.hide', 'view', 'bi-eye-slash', '.dc-viewbar [data-act="hide-selection"]', { label: 'page.view.hide' }),
  C('view.showall', 'view', 'bi-eye', '.dc-viewbar [data-act="show-all"]', { label: 'page.view.showall' }),
  C('view.invert', 'view', 'bi-circle-half', '.dc-viewbar [data-act="invert-shown"]', { label: 'page.view.invert' }),
  C('view.steel-fill', 'view', 'bi-dc-steelfill', '.dc-viewbar [data-act="look:steel:fill"]', { label: 'page.view.steel-fill' }),   // view-look.js
  C('view.steel-xray', 'view', 'bi-dc-steelxray', '.dc-viewbar [data-act="look:steel:xray"]', { label: 'page.view.steel-xray' }),
  C('view.steel-wire', 'view', 'bi-dc-steelwire', '.dc-viewbar [data-act="look:steel:wire"]', { label: 'page.view.steel-wire' }),
  C('view.concrete-fill', 'view', 'bi-dc-concretefill', '.dc-viewbar [data-act="look:concrete:fill"]', { label: 'page.view.concrete-fill' }),
  C('view.concrete-xray', 'view', 'bi-dc-concretexray', '.dc-viewbar [data-act="look:concrete:xray"]', { label: 'page.view.concrete-xray' }),
  C('view.concrete-wire', 'view', 'bi-dc-concretewire', '.dc-viewbar [data-act="look:concrete:wire"]', { label: 'page.view.concrete-wire' }),
  C('view.generic', 'view', 'bi-dc-gwallsee', '.dc-viewbar [data-act="gwall-show"]', { label: 'page.view.gwalls' }),
  C('view.problems', 'view', 'bi-exclamation-triangle', '[data-problems-open]', { defKeys: ['Ctrl+Shift+M'], keyOnly: true, optional: true }),   // 0.7.1: the shell's Problems panel (rebindable; docs/0.8-PROBLEMS-SPEC.md)

  C('app.settings', 'app', 'bi-gear', '[data-settings-open]', { defKeys: ['Ctrl+,'], keyOnly: true }),
  C('app.codes', 'app', 'bi-journal-check', '[data-act="codes"]', { label: 'codes.title' }),   // codes/codes-ui.js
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
const ASSIST = [['structures', ['assist.portal', 'assist.truss', 'assist.purlins', 'assist.sheets', 'assist.deck', 'assist.studribs', 'assist.pourstop', 'assist.gutter', 'assist.profile']], ['access', ['place.stair', 'assist.platform', 'assist.spiral', 'assist.rack']], ['tanks', ['assist.tank', 'assist.shell']], ['forms', ['place.gen', 'place.plant']]];
const REBAR = ['rebar.bar', 'place.concrete', 'rebar.dapped', 'rebar.corbel', 'rebar.congestion'];
const APPLY = ['connect.similar', 'connect.autopilot', 'connect.boltlengths'];
// Home: the uses of the program in the order of the work: model, detail, modify, review. What is used most is in sight and the rest of each is under its arrow, so nobody has to change tabs.
// Steel and concrete have their fixed places side by side; a column and a beam are one button for both materials, which keeps the last one used. Each tool is in the tab of its own kind too.
// A person changes Home on the screen: the right button on a tool (app-workspace-edit.js).
const both = (a, b) => ({ split: [a, b], size: 'lg' });
const HOME_CONN = ['endplates', 'baseplate', 'sheartabs', 'splice', 'gusset', 'clipangles'];
const HOME = [
  ['do-model', [both('place.column', 'place.rccolumn'), both('place.beam', 'place.rcbeam'), lg('place.plate'), lg('place.bolt'), sm('place.footing'), sm('place.wall'), sm('place.slab'), lg('place.grids')],
    ['place.brace', 'place.opening', 'place.gwall', 'place.mwall', 'place.mtie', 'place.shape', 'place.taper', 'place.weld', 'place.handweld', 'place.stair', 'place.background', 'place.refmodel', 'place.cloud']],
  ['do-detail', [lg('connect.node'), ...HOME_CONN.map((k) => sm('connect.' + k)), lg('rebar.bar')],
    ['connect.autopilot', 'connect.similar', ...connectOrder().filter((k) => !HOME_CONN.includes(k)).map((k) => 'connect.' + k), 'connect.ownlist', ...REBAR.slice(1)]],
  ['modify', [lg('place.select'), lg('edit.move'), lg('edit.duplicate'), sm('edit.trim'), sm('edit.split'), sm('edit.profile')],
    ['edit.join', 'edit.holes-array', 'edit.rotate', 'edit.mirror', 'edit.array', 'edit.cut', 'edit.copy', 'edit.paste', 'edit.select-similar', 'edit.select-filter', 'edit.group', 'edit.ungroup', 'edit.group-add', 'edit.group-take', 'edit.lock', 'edit.unlock', 'edit.delete']],
  ['review', [lg('review.problems'), lg('output.drawings'), lg('output.markrules'), lg('output.takeout'), sm('output.shop'), sm('review.bom'), sm('review.clashes')],
    ['review.measure', 'review.sheets', 'review.masonry', 'output.rc-sheets', 'output.bending', 'output.weldlist', 'output.report', 'output.xlsx', 'output.nc', 'output.ifc']],
];
const FILE_MENU = ['file.new', 'file.open', 'file.import', 'place.background', 'place.refmodel', 'place.cloud', 'file.sample', 'file.sample-tank', '-', 'file.save', 'file.save-older', 'file.close', '-', 'app.settings', 'app.codes', 'app.palette', 'app.help', 'app.about'];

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
        ['draw', ['place.column', 'place.beam', 'place.brace', 'place.plate', 'place.bolt', 'place.footing', 'place.wall', 'place.slab', 'place.opening', 'place.gwall', 'place.mwall', 'place.mtie', 'place.grids', 'place.rccolumn', 'place.rcbeam', 'place.shape', 'place.taper', 'place.weld', 'place.handweld', 'place.background', 'place.refmodel', 'place.cloud']],
        ['modify', ['place.select', 'edit.move', 'edit.copy', 'edit.paste', 'edit.duplicate', 'edit.trim', 'edit.split', 'edit.join', 'edit.profile', 'edit.rotate', 'edit.mirror', 'edit.array', 'edit.holes-array', 'edit.delete']],
        ['connections', ['connect.node', ...connectOrder().map((k) => 'connect.' + k), ...APPLY, 'connect.ownlist', 'connect.ownsave', 'connect.ownapart']],
        ['rebar', REBAR],
        ['clipboard', ['edit.cut', 'edit.paste-in-place', 'edit.my-objects', 'edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.group', 'edit.ungroup', 'edit.group-add', 'edit.group-take', 'edit.lock', 'edit.unlock']],
      ]),
      tab('assist', ASSIST),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation', 'view.fit', 'view.selection', 'view.connboxes']], ['visible', ['view.isolate', 'view.hide', 'view.showall', 'view.invert', 'view.generic']], ['steel-look', ['view.steel-fill', 'view.steel-xray', 'view.steel-wire']], ['concrete-look', ['view.concrete-fill', 'view.concrete-xray', 'view.concrete-wire']]]),
      tab('review', [['check', ['review.problems', 'review.clashes', 'review.measure']]]),
      tab('output', [['plot', ['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules']], ['production', ['output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts']], ['export', ['output.ifc', 'output.ids', 'output.usd', 'output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss', 'output.exchange', 'output.bcf']], ['reports', ['output.takeout', 'review.bom', 'review.sheets', 'review.masonry', 'output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.weldreport', 'output.report', 'output.xlsx', 'output.ownreports']]]),
    ],
    labels: { 'output.drawings': 'input.lbl.drafting.drawings' },
    keys: { ...CTRL_KEYS },
    typed: {
      'place.select': ['SELECT'], 'place.beam': ['BEAM', 'BM'], 'place.column': ['COLUMN', 'COL'], 'place.brace': ['BRACE', 'BR'],
      'place.plate': ['PLATE', 'PL'], 'place.shape': ['PLATEOUTLINE', 'PO'], 'place.taper': ['TAPERBEAM', 'TB'], 'place.bolt': ['BOLT', 'FREEBOLT'], 'place.weld': ['SPOTWELD', 'FREEWELD'], 'place.handweld': ['WELD', 'WELDPARTS'], 'place.background': ['BACKGROUND', 'BG', 'ATTACH'], 'place.refmodel': ['REFMODEL', 'RM'], 'place.cloud': ['POINTCLOUD', 'PCLOUD'], 'place.footing': ['FOOTING', 'FTG'], 'place.wall': ['WALL'], 'place.slab': ['SLAB'], 'place.opening': ['OPENING', 'DOOR', 'WINDOW'], 'place.gwall': ['GENERICWALL', 'GWALL', 'MUROGENERICO'], 'place.mwall': ['BLOCKWALL', 'BRICKWALL', 'MURODEBLOCK'], 'place.mtie': ['TIECOLUMN', 'CASTILLO'], 'place.mdala': ['BONDBEAM', 'DALA'], 'place.grids': ['GRID', 'GRIDS'], 'rebar.bar': ['REBAR'], 'assist.portal': ['PORTALFRAME'], 'assist.truss': ['TRUSS'], 'assist.sheets': ['SHEETING', 'LAMINAS', 'TRIMS', 'REMATES', 'CUMBRERA'], 'assist.deck': ['STEELDECK', 'LOSACERO'], 'assist.studribs': ['STUDRIBS', 'PERNOSVALLES', 'CONECTORES'], 'assist.pourstop': ['POURSTOP', 'FRONTERA'], 'assist.gutter': ['GUTTER', 'DOWNSPOUT', 'CANALON', 'BAJADA', 'BAJANTE'], 'assist.profile': ['SHEETPROFILE', 'PERFILLAMINA'], 'assist.platform': ['PLATFORM'], 'connect.autopilot': ['AUTOPILOT'], 'place.stair': ['STAIR'], 'place.concrete': ['CONCRETE', 'RCDETAIL'], 'output.rc-sheets': ['RCSHEETS', 'BBS'],
      'connect.node': ['CONNECT', 'CONN'], 'connect.endplates': ['ENDPLATE', 'EP'], 'connect.baseplate': ['BASEPLATE', 'BP'], 'connect.sheartabs': ['SHEARTAB', 'ST'], 'connect.clipangles': ['CLIPANGLE', 'CA'], 'connect.purlins': ['PURLINCLEAT', 'PC'], 'connect.moments': ['FLANGEPLATES', 'FP'],
      'connect.splice': ['SPLICE'], 'connect.gusset': ['GUSSET'], 'connect.slots': ['TUBESLOTS'], 'connect.tierod': ['TIEROD', 'CLEVIS'], 'connect.thruplates': ['THROUGHPLATE'], 'connect.tiefootings': ['TIEFOOTINGS'], 'connect.boltlengths': ['BOLTLENGTHS'], 'connect.weldflanges': ['WELDFLANGES'], 'connect.mitre': ['MITRE', 'MITER'], 'connect.similar': ['SIMILAR', 'MATCH'], 'connect.ownlist': ['MYCONN'], 'connect.ownsave': ['SAVECONN'], 'connect.ownapart': ['TAKEAPART'], ...Object.fromEntries(offeredKinds().map((k) => ['connect.' + k.type, k.offer.words || []])),
      'edit.undo': ['U', 'UNDO'], 'edit.redo': ['REDO'], 'edit.copy': ['COPYCLIP', 'CP'], 'edit.paste': ['PASTECLIP'], 'edit.cut': ['CUTCLIP'],
      'edit.paste-in-place': ['PASTEORIG'], 'edit.duplicate': ['DUPLICATE', 'DUP'], 'edit.move': ['MOVE', 'M'], 'edit.delete': ['ERASE', 'E'], 'edit.select-all': ['SELECTALL', 'AI_SELALL'], 'edit.select-similar': ['SELECTSIMILAR'],
      'edit.trim': ['TRIM', 'TR', 'EXTEND', 'EX'], 'edit.split': ['BREAK', 'BRK', 'SPLIT'], 'edit.join': ['JOIN', 'J'], 'edit.holes-array': ['HOLEARRAY', 'HA'], 'edit.profile': ['PROFILE'], 'edit.rotate': ['ROTATE', 'RO'], 'edit.mirror': ['MIRROR', 'MI'], 'edit.array': ['ARRAY', 'AR'], 'edit.select-filter': ['FILTER', 'FI', 'QSELECT'], 'edit.group': ['GROUP', 'G', 'GRUPO'], 'edit.ungroup': ['UNGROUP', 'DESAGRUPAR'],
      'output.ifc': ['IFCOUT', 'IFC'], 'output.ids': ['IDS', 'IDSCHECK'], 'output.usd': ['USDOUT', 'USD'], 'output.nc': ['NC', 'DSTV'], 'output.bom': ['BOM'], 'output.shop': ['SHOP', 'SHOPDRAWING'],
      'output.drawings': ['DRAWINGS', 'PLOT'], 'output.bending': ['BENDING'], 'output.takeout': ['TAKEOUT', 'SACAR'], 'output.report': ['REPORT'], 'output.xlsx': ['XLSX'], 'output.weldlist': ['WELDLIST'], 'output.kiss': ['KISS'], 'output.exchange': ['EXCHANGE'], 'output.bcf': ['BCF'], 'output.cutdxf': ['CUTDXF'], 'output.nc-check': ['NCCHECK'],
      'review.problems': ['PROBLEMS'], 'review.clashes': ['CLASH'], 'review.measure': ['DIST', 'MEASURE'], 'review.bom': ['PARTSLIST'], 'review.sheets': ['SHEETLIST', 'LISTALAMINAS'], 'review.masonry': ['BLOCKLIST', 'LISTABLOCKS'],
      'view.3d': ['3D'], 'view.plan': ['PLAN'], 'view.elevation': ['ELEVATION', 'ELEV'], 'view.fit': ['ZOOM', 'Z', 'ZE'], 'view.selection': ['ZOOMSEL', 'ZS'], 'view.connboxes': ['CONNBOXES'], 'view.isolate': ['ISOLATE'], 'view.hide': ['HIDE'], 'view.showall': ['SHOWALL'], 'view.invert': ['INVERT'], 'view.steel-fill': ['STEELFILL'], 'view.steel-xray': ['STEELXRAY'], 'view.steel-wire': ['STEELWIRE'], 'view.concrete-fill': ['CONCFILL'], 'view.concrete-xray': ['CONCXRAY'], 'view.concrete-wire': ['CONCWIRE'], 'view.generic': ['GENERICWALLS'],
      'file.new': ['NEW'], 'file.open': ['OPEN'], 'file.import': ['IMPORT', 'IFCIN'], 'file.save': ['SAVE', 'QSAVE'], 'file.sample': ['SAMPLE'], 'file.sample-tank': ['SAMPLETANK'],
      'app.settings': ['OPTIONS', 'SETTINGS'], 'app.codes': ['CODES', 'CODIGOS'], 'app.help': ['HELP'],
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
      tab('modeling', [['select', ['place.select']], ['members', [lg('place.column'), lg('place.beam'), sm('place.brace'), sm('place.taper')]], ['plates', [lg('place.plate'), lg('place.bolt'), sm('place.shape'), sm('place.weld'), sm('place.handweld')]], ['concrete', [lg('place.footing'), lg('place.wall'), lg('place.slab'), sm('place.opening'), sm('place.rccolumn'), sm('place.rcbeam'), sm('place.gwall'), sm('place.mwall'), sm('place.mtie')]], ['grids', [lg('place.grids')]], ['background', [sm('place.background'), sm('place.refmodel'), sm('place.cloud')]]]),
      tab('assist', ASSIST),
      tab('detailing', [['connections', [lg('connect.node'), 'connect.endplates', sm('connect.baseplate'), sm('connect.sheartabs'), { split: connectOrder().filter((k) => !['endplates', 'baseplate', 'sheartabs'].includes(k)).map((k) => 'connect.' + k), size: 'sm' }]], ['apply', [lg('connect.autopilot'), sm('connect.similar'), sm('connect.boltlengths')]], ['own', ['connect.ownlist', sm('connect.ownsave'), sm('connect.ownapart')]], ['rebar', REBAR.map((id, i) => (i < 2 ? lg(id) : sm(id)))]]),
      tab('modify', [['transform', [lg('edit.move'), lg('edit.duplicate'), lg('edit.trim'), lg('edit.split'), sm('edit.profile'), sm('edit.join'), sm('edit.delete'), sm('edit.rotate'), sm('edit.mirror'), sm('edit.array'), sm('edit.holes-array')]], ['clipboard', [lg('edit.copy'), lg('edit.paste'), sm('edit.cut'), sm('edit.paste-in-place')]], ['selection', ['edit.select-similar', 'edit.select-all', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.my-objects', 'edit.lock', 'edit.unlock']], ['groups', [lg('edit.group'), sm('edit.ungroup'), sm('edit.group-add'), sm('edit.group-take')]]]),
      tab('drawings', [['drawings', ['output.drawings', 'output.shop', 'output.rc-sheets', 'output.markrules']]]),
      tab('review', [['check', [lg('review.problems'), lg('review.clashes'), lg('review.measure')]], ['reports', [lg('output.takeout'), lg('review.bom'), sm('review.sheets'), sm('review.masonry'), lg('output.report'), lg('output.xlsx'), sm('output.bending'), sm('output.rc-mesh'), sm('output.weldlist'), sm('output.weldreport'), sm('output.ownreports'), sm('output.bom')]]]),
      tab('fabrication', [['production', ['output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts']], ['nc', ['output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss']], ['exchange', ['output.ifc', 'output.ids', 'output.usd', 'output.exchange', 'output.bcf', 'file.import']]]),
      tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation']], ['navigate', ['view.fit', 'view.selection', 'view.connboxes']], ['visible', [lg('view.isolate'), lg('view.hide'), sm('view.showall'), sm('view.invert'), sm('view.generic')]], ['steel-look', ['view.steel-fill', 'view.steel-xray', 'view.steel-wire']], ['concrete-look', ['view.concrete-fill', 'view.concrete-xray', 'view.concrete-wire']]]),
    ],
    labels: { 'place.select': 'input.lbl.steel.select', 'place.bolt': 'input.lbl.steel.bolt', 'place.opening': 'input.lbl.steel.opening', 'connect.node': 'input.lbl.steel.node', 'rebar.bar': 'input.lbl.steel.bar', 'edit.trim': 'input.lbl.steel.trim', 'edit.split': 'input.lbl.steel.split', 'edit.profile': 'input.lbl.steel.profile', 'output.drawings': 'input.lbl.steel.drawings', 'place.concrete': 'input.lbl.steel.rebar', 'place.gen': 'page.tool.gen' },
    keys: { ...DEFAULT_KEYS },
    // steel detailing programs: the middle button pans everywhere, the right button is left for menus
    mouse: { wheel: 1, zoomSpeed: 1, pan2d: ['middle'], orbit3d: { left: 'orbit', middle: 'pan', right: 'none' } },
  },
};

/** The tabs of classic, as these ribbons had them. What came later stands under the arrow of its old group (`more`), or in a group after the old ones: no button of before moves. */
const LATER_VIEW = [['visible', ['view.isolate', 'view.hide', 'view.showall', 'view.invert', 'view.generic']], ['steel-look', ['view.steel-fill', 'view.steel-xray', 'view.steel-wire']], ['concrete-look', ['view.concrete-fill', 'view.concrete-xray', 'view.concrete-wire']]];
const LATER_ASSIST = [...ASSIST.flatMap(([, list]) => list).filter((id) => id.startsWith('assist.') && !['assist.sheets', 'assist.gutter', 'assist.profile', 'assist.deck', 'assist.studribs', 'assist.pourstop'].includes(id)), 'assist.sheets', 'assist.gutter', 'assist.profile', 'assist.deck', 'assist.studribs', 'assist.pourstop'], LATER_REBAR = REBAR.filter((id) => id !== 'place.concrete');
const LATER_CONCRETE = ['place.wall', 'place.slab', 'place.opening', 'place.gwall', 'place.mwall', 'place.mtie', 'place.rccolumn', 'place.rcbeam'], LATER_EDIT = ['edit.profile', 'edit.rotate', 'edit.mirror', 'edit.array'], LATER_GROUPS = ['edit.group', 'edit.ungroup', 'edit.group-add', 'edit.group-take'];
const LATER_LISTS = ['output.takeout', 'output.ownreports', 'review.problems', 'review.clashes', 'review.bom', 'review.sheets', 'review.masonry'], LATER_MAKE = ['output.production', 'output.send', 'output.loads', 'output.pnest', 'output.sitebolts'], LATER_SEE = ['view.selection', 'view.connboxes', 'review.measure'];
const CLASSIC = {
  drafting: [
    tab('home', [
      ['draw', ['place.beam', 'place.column', 'place.brace', 'place.plate', 'place.shape', 'place.taper', 'place.bolt', 'place.weld', 'place.handweld', 'place.footing', 'place.stair', 'place.concrete', 'place.plant', 'place.gen', 'place.background', 'place.refmodel', 'place.cloud'], [...LATER_CONCRETE, ...LATER_REBAR, 'place.grids', ...LATER_ASSIST]],
      ['modify', ['place.select', 'edit.move', 'edit.copy', 'edit.paste', 'edit.duplicate', 'edit.trim', 'edit.split', 'edit.join', 'edit.holes-array', 'edit.delete'], LATER_EDIT],
      ['connections', [...connectOrder().map((k) => 'connect.' + k), 'connect.similar', 'connect.ownlist', 'connect.ownsave', 'connect.ownapart'], ['connect.node', 'connect.autopilot', 'connect.boltlengths']],
      ['clipboard', ['edit.cut', 'edit.paste-in-place', 'edit.my-objects', 'edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.lock', 'edit.unlock'], LATER_GROUPS],
    ]),
    tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation', 'view.fit'], LATER_SEE], ...LATER_VIEW]),
    tab('output', [['plot', ['output.drawings', 'output.shop', 'output.rc-sheets'], ['output.markrules']], ['export', ['output.ifc', 'output.ids', 'output.usd', 'output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss', 'output.exchange', 'output.bcf']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.weldreport', 'output.report', 'output.xlsx'], LATER_LISTS], ['production', LATER_MAKE]]),
  ],
  steel: [
    tab('modeling', [['select', ['place.select']], ['members', ['place.beam', sm('place.column'), sm('place.brace'), sm('place.plate')], ['place.grids']], ['plates', ['place.shape', 'place.taper', 'place.bolt', 'place.weld', 'place.handweld']], ['background', ['place.background', 'place.refmodel', 'place.cloud']], ['concrete', ['place.footing', 'place.concrete'], [...LATER_CONCRETE, ...LATER_REBAR]], ['stairs', ['place.stair', 'place.plant', 'place.gen'], LATER_ASSIST]]),
    tab('detailing', [['connections', ['connect.endplates', sm('connect.baseplate'), sm('connect.sheartabs'), { split: connectOrder().filter((k) => !['endplates', 'baseplate', 'sheartabs'].includes(k)).map((k) => 'connect.' + k), size: 'sm' }], ['connect.node']], ['apply', ['connect.similar'], ['connect.autopilot', 'connect.boltlengths']], ['own', ['connect.ownlist', sm('connect.ownsave'), sm('connect.ownapart')]]]),
    tab('edit', [['clipboard', ['edit.paste', sm('edit.cut'), sm('edit.copy'), sm('edit.delete')], ['edit.paste-in-place', 'edit.duplicate']], ['transform', ['edit.move', 'edit.trim', 'edit.split', 'edit.join', 'edit.holes-array'], LATER_EDIT], ['selection', ['edit.select-all', 'edit.select-similar', 'edit.select-material', 'edit.select-phase', 'edit.select-mark', 'edit.select-filter', 'edit.select-none', 'edit.my-objects', 'edit.lock', 'edit.unlock'], LATER_GROUPS]]),
    tab('drawings', [['drawings', ['output.drawings', 'output.shop', 'output.rc-sheets'], ['output.markrules']], ['reports', ['output.bom', 'output.bending', 'output.rc-mesh', 'output.weldlist', 'output.weldreport', 'output.report', 'output.xlsx'], LATER_LISTS]]),
    tab('fabrication', [['nc', ['output.nc', 'output.nc-check', 'output.nc-send', 'output.cutdxf', 'output.kiss']], ['exchange', ['output.ifc', 'output.ids', 'output.usd', 'output.exchange', 'output.bcf', 'file.import']], ['production', LATER_MAKE]]),
    tab('view', [['views', ['view.3d', 'view.plan', 'view.elevation']], ['navigate', ['view.fit'], LATER_SEE], ...LATER_VIEW]),
  ],
};
const TABS = { work: { drafting: STYLES.drafting.tabs, steel: STYLES.steel.tabs }, classic: CLASSIC };
// the short names of the large buttons of "work"; classic says what it said
const LABELS = { work: STYLES.steel.labels, classic: { 'place.select': 'input.lbl.steel.select' } };
const GROUP_OF = new Map(COMMANDS.map((c) => [c.id, c.group])), CLASSIC_GROUP = { assist: 'place', rebar: 'place' };   // the groups classic does not have
/** Puts an order in force: in this file's tables, or in the ones the page holds (window.ccInput). A style of a person's own is a copy and stays as it is. */
export function setOrder(which, styles = STYLES, commands = COMMANDS) {
  for (const s of ['drafting', 'steel']) styles[s].tabs = TABS[which][s];
  styles.steel.labels = LABELS[which];
  for (const c of commands) { const g = GROUP_OF.get(c.id); if (g) c.group = (which === 'classic' && CLASSIC_GROUP[g]) || g; }
}
setOrder(order());

/** What a tab of a built-in ribbon is called in a layout a person has made their own. The tabs the first ribbons had keep their numbers, so a new tab between them changes none of those layouts.
 *  Edit of classic is Modify of the other order: no order has both. */
export const TAB_IDS = { steel: { modeling: '0', detailing: '1', edit: '2', modify: '2', drawings: '3', fabrication: '4', view: '5' }, drafting: { home: '0', view: '1', output: '2' } };
/** What a group of a built-in ribbon is called there: the place it has in classic, in both orders, and its own name when classic has no such group in that tab. So what a person
 *  hid or moved in a group stays with that group and never lands on another one. `tab` and `panel` are of STYLES; `i` is the place, for the tabs classic does not have. */
export function groupId(style, tab, panel, i) {
  const id = (t) => TAB_IDS[style]?.[t.label.slice(8)], was = id(tab) && CLASSIC[style]?.find((t) => id(t) === id(tab)); if (!was) return String(i);
  const at = was.panels.findIndex((p) => p.label === panel.label);
  return at < 0 ? panel.label.slice(8) : String(at);
}
export const STYLE_ORDER = ['detailcraft', 'drafting', 'steel'];

/** IP.4: each style's family ("use this style in every app"). No menu-bar style: that family keeps DetailCraft's own. */
export const FAMILY = { detailcraft: 'own', drafting: 'classic', steel: 'ribbon' };
export const STORE = 'detailcraft.input';

/** The page side (app-input-ui.js): the mouse goes to the view (input-mouse.js → view3d.js). detailcraft.js sets
 *  window.ccInputHooks = { status, busy }. */
export function hooks() {
  installIcons(document);
  return {
    mouse: (mm) => setMouse(mm),
    why: (c, b, generic) => (c.id === 'app.about' && !b && document.querySelector('[data-about]') ? '' : generic(c, b)),   // ABT.1: the shell's About button exists only inside the Help panel; the event opens the same dialog
    prepare: (c) => { if (c.id === 'app.about' && !document.querySelector('[data-about-open]')) window.dispatchEvent(new CustomEvent('cc-about-open')); return ''; },
  };
}
