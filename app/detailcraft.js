/* SPDX-License-Identifier: Apache-2.0 */
/**
 * detailcraft.js — the DetailCraft page: toolbar, panels, the 3D view, reports and exports.
 * Every model edit goes through model.change() (one undo step). The model is rebuilt into parts
 * (build.js), marked (marks.js) and scheduled (rebar.js) after every change; the view and panels
 * redraw from that. Model text reaches the page only through el() (text nodes) — files are untrusted.
 * Nothing is uploaded: open reads a local file, save and exports download.
 * Edit: several things can be selected (Shift/Ctrl+click adds or takes away, Ctrl+A selects all); Copy/Cut put the
 * members and footings (with their connections, holes and copes) on a clipboard kept in memory and in localStorage
 * "detailcraft.clipboard" (another tab can paste; read back through clipboard.js readClip, as untrusted as a file);
 * Paste follows the pointer and lands on the grid intersection clicked (or a typed offset / grid in Properties),
 * Paste in place keeps the coordinates, Duplicate pastes at the Settings offset. Each is one undo step.
 * Settings › DetailCraft (settings.inc; localStorage "detailcraft.settings"): steel for new members (US / EN),
 * the duplicate/paste offset, copy connections with members, show bolts in 3D; the office's name, address lines and drawn by,
 * kept as { key, label, value } fields (office.js) and printed in the title block of drawings and shop drawings, and its logo (logo.js).
 * Select and change (0.4 D1): a drag in Plan / Elevation (Shift+drag in 3D) draws a selection window (winsel.js: to the
 * right = wholly inside, to the left = touching; Shift adds); Properties of a selection has "Change on all of them" (one
 * property on many members, transform.js applyToMany) and "Move, rotate, mirror" (transform.js; by offset, by picking two
 * grid intersections with the Move tool (M), rotate about the selection's middle or a node, mirror in a grid line; optionally
 * keeping the original). Each is one undo step. New strings since 0.4 go through t() (lang/en.json).
 * Phases (0.4 D13): the Phases panel lists the model's phases (show / hide in the view and window selection, names, part
 * counts, add, remove an empty one), which phase new parts go in, and "Number marks per phase" (marks.js perPhase).
 * Properties set a part's phase; several selected: one phase for all.
 * Files (0.4 W2.19, 1.4): open, drop, save, exports, files the desktop app starts with and the start screen's recent list
 * all go through the shell's host.js — the browser's picker and downloads, or the desktop's dialogs and saving in place.
 * Autosave (0.4 1.2, the shell's app-autosave.js): the open model is one document; a copy is kept while it has unsaved
 * changes and offered back by the shell's "Recover your work?" after a crash.
 * Reference pictures (0.8 D8.15, picture.js): a copied area of a sheet (MarkupCraft's Copy area: the PNG on the system
 * clipboard, the clip in localStorage "cadcraft.areaclip", areaclip.js) pastes as a picture lying on a level at its true size.
 * Ctrl+V / Edit › Paste take the copied area when it was copied after DetailCraft's own clipboard; else the parts as before.
 * On Ctrl+V the browser's paste event shows what the system clipboard holds: a picture of another size there (copied later,
 * from somewhere else) stops the area paste. A picture pasted another way (the browser's menu) whose size is the clip's
 * (areaclip.js sameImage) uses the clip's size too. Selected alone, moved by dragging, deleted, one undo step each.
 * window.detailcraft exposes the model and actions for the browser check.
 */
import { order, REPORTS } from './command-order.js';   // first: it looks at what earlier visits left before anything here writes
import { mountCommandOrder } from './command-order-ui.js';
import { byName } from './conn-names.js';
import { el, fillDl, afterTyping } from './ui-util.js';
import { Model, modelFromImport, importLossText, olderCopy, starterState, gridsFromSpacings, spacingsOf, nodeName, pointAt, MATERIALS, defaultsFor, refPhases, connPhases, recoverText, overFile } from './model.js';
import { followJournal } from './history/index.js';   // 0.10 PERF.24
import { getProfile, catalogGroups, plateName, CUSTOM_KINDS, describe, holeFaces, cleanCustom, cleanLibrary, DIM_BOX } from './profiles.js';
import { build } from './build.js';
import { markParts, bomTables, markFootings } from './marks.js';
import { pocketForms } from './base-footing.js';
import { keptFrom } from './kept-marks.js';
import { recognizeJoints, applyJoints } from './recognize.js';
import { paramsFor } from './dim-adjust.js';
import { membersOf, connKind, connectOrder, offeredKinds, kindOfType, DEFAULTS_OF } from './conn-kinds.js';
import { paramLabel, PARAM_HELP, PARAM_CHOICES } from './connections.js';
import { STAIR_DEFAULTS, stairGeometry } from './stair.js';
import { barLabel, bendingSchedule, scheduleTable, FOOTING_DEFAULTS, shapeCode, scheduleDims } from './rebar.js';
import { nestBars, piecesFromMarks, cutListTables, plateCutTable, plateSheetTable, readStockBy } from './nest.js';
import { installAgents } from './agents.js';
import { mountDetailShell } from './shell-mount.js';   // 0.8 round 3: the shell's seven modules (calc, reasons, totals, lessons, Suggest, activity, Ask)
import { writeIfc, guidFor, guidSeed } from './ifc.js';
import { mountIds } from './ids-ui.js';   // 0.7.1 71.25: Output › Check against IDS… (cc-ids in ./ids/)
import { shopRefusal } from './shop.js';
import { cleanFields, officeTyped, officeFill, OFFICE_BOXES } from './office.js';   // the office's name, address lines and drawn by (title blocks)
import { cleanLabels } from './title-fields.js';   // the model's own title block fields
import { LOGO_KEY, logoField } from './logo.js';   // and its logo
import { mountLogo } from './logo-ui.js';
import { mountTitleFields } from './title-fields-ui.js';
import { officeFor } from './drawings.js';
import { mountProfileEdit } from './profile-edit-ui.js';
import { sameProfile } from './profiles.js';
import { toPdf } from './pdf.js';
import { sampleModel } from './sample.js';
import { sampleTank } from './sample-tank.js';
import { PAPER_KEYS, paperLabel, DEFAULT_PAPER, isPaperKey, customKey, paperOf } from './paper.js';
import { CURVE_DEFAULTS, DIM_DEFAULTS, cleanDims, withUnits } from './dim-style.js';   // how the drawings are dimensioned
import { builtinTemplate, cleanTemplate, settingsWith, setupWith, templateOf } from './project-template.js';
import { SETUP_KEYS, browserDims, cleanNest, hasSetup, patchFor } from './draw-setup.js';
import { drawOptions } from './sheet-state.js';
import { rehome } from './sheet-anchor.js';
import { makeChange } from './dim-rules.js';
import { markOpts, cleanRules, badRules } from './mark-rules.js';
import { planNumbering, applyPlan } from './mark-plan.js';
import { mountMarkRules } from './mark-rules-ui.js';
import { mountMarkState } from './mark-state-ui.js';   // provisional, fixed, issued, in the shop
import { mountBoltLengths } from './bolt-change-ui.js';
import { openTieRod } from './conn-tierod-ui.js';
import { newSetup } from './sheet-says.js';
import { barWays } from './bars2.js';
import { mountBarSent } from './bar-sent-ui.js';
import { mountBarTables } from './bar-cutting-ui.js';
import { cleanScheme } from './numbering.js';   // Settings › Project template
import { mountSheetSetup } from './sheet-setup-ui.js';   // the settings about sheets as a file
import { phaseReport, reportTables } from './report.js';
import { NO_BARS } from './rc-phases.js';
import { phaseCount, phasedRefs, countKinds } from './phase-use.js';
import { getHost } from "./host.js";
import { Autosave } from "./app-autosave.js";
import { handoffParam, takeHandoff } from "./handoff.js";
import { removeRefs, clipSegments, CLIP_KEY } from './clipboard.js';
import { pictureSizeMm, pictureCorners, areaClipNewer, OPACITY_MIN, cleanPicture, srcHash } from './picture.js';
import { mountMyObjects } from './myobjects/my-objects.js';   // 0.12 PO.3: My objects (lib/myobjects, synced)
import { objectPicture } from './object-picture.js';   // 0.12 PO.3: a Library object's plan as a reference picture
import { mountViewCube, mountAxisIcon } from './viewcube.js';
import { t as tr, has as hasKey } from './i18n.js';   // t() of the language files, named tr here: t is a common local name in this file
import { lazyStrings as langStrings } from './i18n.js';
let langStringsOnce = null;   // one proxy, so the problem templates are built once (problems-detailcraft.js caches on identity)
import { dcProblems, anchorOf } from './problems-detailcraft.js';   // 0.7.1 → 0.8: the shell's Problems (docs/0.8-PROBLEMS-SPEC.md)
import { mountSnaps } from './snap-ui.js';   // what the pointer catches, typed points
import { mountWorkPlanes } from './work-plane-ui.js';
import { mountGrids } from './grids-ui.js';   // turned, skewed and radial grids
import { straightLines } from './grids.js';
import { mergeRows, gridForm } from './form-merge.js';   // a form filled before somebody else's edit
import { elevDepthOf } from './elevdepth.js';   // DC.132: the depth of an elevation
import { readNum } from './numtext.js';   // 0.6 DF.3: arithmetic in number boxes
import { localDay } from './local-date.js';
import { mountBarUi } from './bar-ui.js';   // MW.1513
import { rcPoints } from './rc-move.js';
import { handPoints, moveXf, transformRefs, plantMoves, ghostLines, manyPatchable, applyToMany } from './transform.js';
import { selectionItems, windowSelect } from './winsel.js';
import { similarRefs, sameRefs } from './select-like.js';
import { threeCubeOptions } from './viewcube-three.js';
import { constructSteps } from './constructability.js';   // 0.8 EG.43: constructability checks in Problems
import { lateProblems } from './late-problems.js';
import { afterFrame } from './late-checks.js';
import { busy } from './app-busy.js';
import { mountBcf } from './bcf-ui.js';   // issues exchanged with other trades
import { mountDetailIssues } from './issues-detail.js';   // 0.10 BK.48 (bk-r3-stages-10): the shared issue history: DetailCraft's sheet issues, records against them
import { mountSupply } from './supply-ui.js';   // 0.8 round 3, EG.51: the Supply tab (supplier stock and lead times against the cut list's bars)
import { mountRefUi } from './ref-ui.js';   // the drawings laid under the model
import { modelKind } from './rmod-read.js';
import { mountPcUi, CLOUD_EXT } from './pc-ui.js';
import { mountRmodUi } from './rmod-ui.js';   // other trades' 3D models beside the steel
import { mountCompare } from './cmp-ui.js';   // versions kept with a name, comparison of two versions, merge of two copies
import { mountClashFollow } from './clash-follow-ui.js';   // the clash rules, and what is kept of the clashes
import { notHere } from './ref-state.js';
import { mountFraming } from './framing-ui.js';   // 0.8 EG.6: the Framing tab (timber / light-gauge panels, cut lists, shop drawings)
import { mountCorbel } from './corbel-ui.js';   // MW.1055: the Corbels tab
import { mountDapped } from './dapped-ui.js';   // MW.1413: the Dapped ends tab
import { mountFoundation } from './foundation-ui.js';   // 0.8 EG.5: the Foundation tab (footing design checks)
import { mountCongestion } from './congestion-ui.js';   // 0.8 EG.74: the Congestion tab (rebar heat map per footing)
import { lapPlace } from './rc/laps.js';
import { nibsOver } from './placed-rc.js';   // MW.1506
import { beamFrame, columnFrame } from './rc/elements.js';
import { rcBuild, mergeSchedule, rcProblems, rcAnchor, barOf as rcBarOf } from './rc-detail.js';
import { dcInterfaces } from './interfaces-detailcraft.js';   // 0.10 BK.20 (bk-r3-checks-10): LOD 350 interface rules on walls with openings (lib/modelaudit)   // 0.9 RC.1: reinforced concrete detailing (cc-rc in ./rc/)
import { mountRc } from './rc-ui.js';   // 0.9 RC.1: the Concrete tab, an element's properties, reinforcement shop drawings
import { genDefaults } from './stair-ui.js';   // 0.10 SU.1814c: the steel stair generator's fields and results
import { mountAutopilot } from './autopilot-ui.js';   // 0.8 EG.73: the Autopilot tab (connections for the open joints)
import { mountNesting } from './pnest-ui.js';   // the Plate nesting tab: plates on sheets for cutting
import { mountProduction } from './prod-ui.js';   // the Production tab: stages, lots, truck loads, the shop's table and labels
import { usesProduction } from './prod-rec.js';
import { live, saySending } from './send-rec.js';   // what was sent to production
import { listSheets } from './lists-xlsx.js';
import { mountErection } from './erection-ui.js';   // 0.8 EG.72: the Erection tab (crane chart, picks, the movie file)
import { mountAnalysis } from './analysis-ui.js';   // 0.6 LC.4: the Analysis tab (frame analysis, an aid, not a code check)
import { numBox } from './num-box.js';
import { writeModel, saved, leaveSession } from './save-file.js';
import { mountUndoHook } from './undo-hook.js';   // 0.9 EG.77: tells Studio each finished step
import { mountExports, hasSolid } from './export-ui.js';
import { mountMitre } from './mitre-ui.js';
import { mountXf, askDetach, canMove } from './xf-ui.js';
import { mountEdit, takesProfile } from './edit-ui.js';
import { focusRefs, cornersOf } from './show-refs.js';
import { Hidden } from './view-hidden.js';
import { cleanLook } from './view-look.js';
import { mountTakeOut } from './scope-ui.js';
import { mountFollow } from './follow-lines-ui.js';
import { levelShifts, gridShifts } from './follow-lines.js';
import { mountGroups } from './groups-ui.js';   // named groups: a click takes all of one
import { mountFindBox } from './find-box-ui.js';   // the selection box over the drawing
import { mountClipboard } from './clipboard-ui.js';
import { mountDrawings } from './drawings-ui.js';
import { mountTitleBlocks } from './title-block-ui.js';
import { mountSiteBolts } from './site-bolts-ui.js';   // the bolts put in on site, by place
import { mountReports } from './orep-ui.js';   // lists in the shop's own format
import { memberSplices } from './splice-nc.js';
// 0.15 PERF.51: ifc-import-ui.js (and ifc-import.js, 47 KB) is read on the first IFC file opened, not at start
import { mountFootingStair } from './footing-stair-ui.js';
import { mountStairDlg } from './stair-dlg-ui.js';   // stairs with turns, landings and storeys
import { mainKey, riseOf, stairName } from './stair-model.js';
import { mountClash } from './clash-ui.js';
import { mountReportPanel } from './report-panel-ui.js';
import { mountConnProps } from './conn-props-ui.js';
import { usesReact } from './end-force.js';
import { usesTrims } from './cover/trims.js';
import { FORMS as GUTTERS } from './cover/drains.js';
import { solvedNow } from './conn-rules-force.js';
import { mountConnRules } from './conn-rules-ui.js';
import { mountPrepUi } from './prep-ui.js';   // FX.1153 / FX.1154: weld edge preparation and cone holes
import { mountWelds } from './weld-ui.js';   // MW.659: the Welds tab, class and treatment, spot welds
import { mountMemberProps } from './member-props-ui.js';
import { mountManyProps } from './many-props-ui.js';
import { mountToolOptions } from './tool-options-ui.js';
import { mountConnAdd } from './conn-add-ui.js';
import { mountConnNodes } from './conn-nodes-ui.js';   // the connections of each node, one by one
import { mountOwnUi } from './own-ui.js';   // the user's own connections
import { isOwn } from './conn-own.js';
import { olderModel } from './older-copy.js';
import { mountViewMenu } from './view-menu-ui.js';
import { mountPlace } from './place-ui.js';
import { mountRcPlace } from './rc-place-ui.js';
import { mountGwall } from './gwall-ui.js';   // walls that only stand for something not detailed
import { nameOf as gwallName } from './gwall.js';
import { mountMasonry } from './mas/mas-ui.js';   // walls laid by pieces, of block or brick
import { masName } from './mas/mas-words.js';
import { mountCodes } from './codes/codes-ui.js';
import { mountStudRibs } from './cover/stud-ribs-ui.js';   // shear studs in the ribs of a steel deck
import { mountCover } from './cover/cover-ui.js';   // sheets of roofs and walls
import { coverName } from './cover/cover-words.js';
import { coversMade } from './cover/cover-build.js';
import { coverKeys } from './cover/cover-ifc.js';
import { mountHandWeldUi } from './hand-weld-ui.js';   // welds put in by hand on two parts
import { mountFreeUi } from './free-ui.js';   // FX.852: single bolts and single welds placed freely
import { mountPlateUi } from './plate-ui.js';   // FX.852: plates by their outline, the tapered beam, welded assemblies
import { mountReportsSplitter } from './reports-splitter.js';   // 0.15 FX.1115
import { mountGen } from './gen-ui.js';   // Place > From a form: trusses, portal frames, spiral stairs
import { isGenTag } from './gen-kinds.js';
import { mountPlant } from './plant-ui.js';   // 0.13 FX.745: Place > Plant steel

const root = document.querySelector('[data-detailcraft]');
if (root) start(root);

const r1 = (v) => String(Math.round(v * 10) / 10);
const mm = (v) => String(Math.round(v));
const kg = (v) => v.toFixed(1);

async function start(root) {
  // PERF.71 round two (perf-finish-11 code): the closure's mutable state in one object (tools/perf/main-state.mjs); was one `let` each
  const ST = { mine: undefined, model: undefined, built: undefined, marks: undefined, schedule: undefined, tool: undefined, sel: undefined, multi: undefined, pickReady: undefined, pickLast: undefined, pickGuids: undefined, shellMount: undefined, pasteClip: undefined, moveRefs: undefined, curPhase: undefined, pending: undefined, viewMode: undefined, reportTab: undefined, idsUi: undefined, frameProblems: undefined, frameProblemsSet: undefined, problemsSync: undefined, breakSet: undefined, breakProblems: undefined, consSet: undefined, consTimer: undefined, consCache: undefined, supply: undefined, supplySet: undefined, framing: undefined, frmSet: undefined, foundation: undefined, fndSet: undefined, corbel: undefined, cbSet: undefined, congestion: undefined, congSet: undefined, rcUi: undefined, rcSet: undefined, ifaceSet: undefined, rcb: undefined, autopilot: undefined, erection: undefined, extraProblems: undefined, extraSet: undefined, autoProblems: undefined, autoSet: undefined, analysis: undefined, workspace: undefined, view: undefined, viewCube: undefined, axisIcon: undefined, cubeOpts: undefined, cornerShown: undefined, settings: undefined, buildVer: undefined, clip: undefined, clipRaw: undefined, fid: undefined, saveTarget: undefined, leaving: undefined, clashRes: undefined, clashTol: undefined, dwgSet: undefined, lastFocus: undefined, copyPending: undefined, guidMap: undefined, guidBuilt: undefined, guidName: undefined,
    /** The settings in force: the browser's, under what the open project keeps of its own (draw-setup.js). `settings` is only the browser's. */
    get inForce() { return drawOptions(this.model?.state, this.settings); } };
  const $ = (s) => root.querySelector(s);
  const ui = {
    tools: $('.dc-tools'), file: $('[data-file]'), name: $('[data-model-name]'),
    gridForm: $('[data-grid-form]'), gx: $('[data-gx]'), gxs: $('[data-gxs]'), gy: $('[data-gy]'), gys: $('[data-gys]'),
    levelForm: $('[data-level-form]'), levels: $('[data-levels]'), levelAdd: $('[data-level-add]'),
    profileForm: $('[data-profile-form]'), pkeep: $('[data-pkeep]'), myList: $('[data-my-list]'), pname: $('[data-pname]'), pkind: $('[data-pkind]'), pdims: $('[data-pdims]'), padd: $('[data-padd]'), customList: $('[data-custom-list]'),
    marks: $('[data-marks]'), phases: $('[data-phases]'), groups: $('[data-groups]'), stage: $('[data-stage]'), canvas: $('[data-canvas]'), hint: $('[data-hint]'), drop: $('[data-drop]'), nogl: $('[data-nogl]'),
    wplane: $('[data-wplane]'), wplaneBox: $('[data-wplane-box]'), wplaneLook: $('[data-wplane-look]'), planes: $('[data-planes]'), moreGrids: $('[data-more-grids]'),
    vlevel: $('[data-vlevel]'), vgrid: $('[data-vgrid]'), vdepth: $('[data-vdepth]'), vdepthBox: $('[data-vdepth-box]'),   // DC.132
    edepthForm: $('[data-edepth-form]'), edepth: $('[data-edepth]'), edepthList: $('[data-edepth-list]'),
    propsH: $('[data-props-h]'), props: $('[data-props]'),
    report: $('[data-report]'),
    shop: $('[data-shop]'), shopH: $('[data-shop-h]'), shopCanvas: $('[data-shop-canvas]'), shopNote: $('[data-shop-note]'), shopPdf: $('[data-shop-pdf]'), shopAll: $('[data-shop-all]'), shopSheet: $('[data-shop-sheet]'), shopClose: $('[data-shop-close]'),
    node: $('[data-node]'), status: $('[data-status]'), counts: $('[data-counts]'),
    dwg: $('[data-dwg]'), dwgSheet: $('[data-dwg-sheet]'), dwgCanvas: $('[data-dwg-canvas]'), dwgNote: $('[data-dwg-note]'),
    dwgOne: $('[data-dwg-one]'), dwgAll: $('[data-dwg-all]'), dwgClose: $('[data-dwg-close]'),
    dwgPaper: $('[data-dwg-paper]'), shopPaper: $('[data-shop-paper]'), dwgFormat: $('[data-dwg-format]'), dwgLayers: $('[data-dwg-layers]'),
    dwgOneLabel: $('[data-dwg-one-label]'), dwgAllLabel: $('[data-dwg-all-label]'),
    issueStatus: $('[data-issue-status]'), issueNote: $('[data-issue-note]'), issueOne: $('[data-issue-one]'), issueAll: $('[data-issue-all]'),
  };
  // the order of the commands (command-order.js), here because the shell reads the toolbar and the ribbons as soon as start() waits for something
  const reportOrder = () => tabs.arrange(order() === 'classic' ? REPORTS : null);
  const cmdOrder = mountCommandOrder({ root, tools: ui.tools, print: (s) => print(s), changed() {
    reportOrder(); syncSettingsForm();   // which draws the layout again
    setTimeout(() => ST.workspace?.refresh?.(), 1700);   // a menu bar is made again at most every 1.5 s (app-workspace-vector.js)
  } });
  // 0.11 PERF.78 (perf-finish-11 r2): the Properties panel section for each kind of selected thing (was an else-if chain in renderProps; same
  // order of work, same nodes). Each entry sets the panel head and pushes its rows into `body`.
  // Declared up here (it only names closure bindings inside the entries) so renderProps can run at any point of the start-up.
  const PROPS_BY_KIND = {
    member: (body) => { const m = ST.model.member(ST.sel.id); ui.propsH.textContent = typeName(m.type) + (ST.marks.partMark.get(m.id) ? ' ' + ST.marks.partMark.get(m.id) : ''); body.push(...memberProps(m), ...stairDlg.beamsBlock([m.id])); },
    conn: (body) => { const c = ST.model.connection(ST.sel.id); ui.propsH.textContent = ST.model.state.ownConns?.find((d) => d.id === c.extra?.own)?.name || tr('app.props.' + connKind(c)); body.push(...connProps(c)); },
    stair: (body) => { const x = ST.model.stair(ST.sel.id); ui.propsH.textContent = tr(x.gen === 3 ? 'stair.rl.own.title.edit' : 'app.props.stair', { id: stairName(ST.model.state, x), mark: x.gen > 1 ? stairName(ST.model.state, x) : ST.marks.asmMark.get(x.id + '.' + mainKey(x)) || '' }); body.push(...stairProps(x), ...(ST.welds?.assemblyBlocks(ST.built.parts.filter((p) => p.stair === x.id).map((p) => p.id)) || [])); },
    picture: (body) => { const p = ST.model.picture(ST.sel.id); ui.propsH.textContent = tr('pic.props'); body.push(...pictureProps(p)); },
    footing: (body) => { const f = ST.model.footing(ST.sel.id); ui.propsH.textContent = tr('app.props.footing', { mark: ST.marks.footingMark.get(f.id) || '' }); body.push(...footingProps(f)); },
    rc: (body) => { const x = ST.model.state.rc.elements.find((q) => q.id === ST.sel.id); ui.propsH.textContent = ST.rcb.labels.get(x.id) || tr('rc.kind.' + x.kind); body.push(...ST.rcUi.props(x), ...xfBlock([ST.sel]), ...editUi.concreteBlock([ST.sel])); },
    gwall: (body) => { const w = ST.model.state.genericWalls.find((q) => q.id === ST.sel.id); ui.propsH.textContent = gwallName(w, tr, ST.model.state.genericWalls); body.push(...gwall.props(w)); },
    masonry: (body) => { const w = ST.model.state.masonry.find((q) => q.id === ST.sel.id); ui.propsH.textContent = masName(w, ST.model.state.masonry); body.push(...masonry.props(w)); },
    cover: (body) => { const w = ST.model.state.covers.find((q) => q.id === ST.sel.id); ui.propsH.textContent = coverName(w, ST.model.state.covers); body.push(...cover.props(w)); },
    weld: (body) => { ui.propsH.textContent = tr('hweld.props', { id: handUi.name(ST.sel.id) }); body.push(...handUi.props(ST.sel.id)); },
    rchand: (body) => { const x = ST.model.state.rc.placed.find((q) => q.id === ST.sel.id); ui.propsH.textContent = tr(x.set ? 'rc.hand.props.set' : 'rc.hand.props.bar'); body.push(...barUi.props(x)); },   // MW.1513
    rcbar: (body) => { ui.propsH.textContent = tr('rc.props.loose'); body.push(el('p', { className: 'dc-note' }, describeRef(ST.sel)), el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMakePlaced: '' }, onclick: () => barUi.fromLoose([ST.sel.id]) }, tr('rc.hand.lap.loose.make')), el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete'))), ...xfBlock([ST.sel])); },
  };
  // My profiles: custom profiles kept in this browser (localStorage), copied into every new model
  const MY_KEY = 'detailcraft.myprofiles';
  const readMine = () => { try { return cleanLibrary(JSON.parse(localStorage.getItem(MY_KEY) || '[]')); } catch { return []; } };
  ST.mine = readMine();
  const writeMine = () => { try { localStorage.setItem(MY_KEY, JSON.stringify(ST.mine)); return true; } catch { print(tr('app.mine.nosave')); return false; } };
  const freshState = () => { const s = starterState(tr('app.model.untitled')); s.profiles = ST.mine.map((p) => ({ ...p })); s.sheetSetup = newSetup(); return s; };
  const isKept = (p) => ST.mine.some((x) => sameProfile(x, p));
  /** Keeps a profile in My profiles, in the place of `was` when the list has that one; false (and a message) when another one already has its name. */
  function keepProfile(p, was = null) {
    const r = cleanCustom(p);
    if (!r.ok) { print(r.error); return false; }
    const rest = was ? ST.mine.filter((x) => !sameProfile(x, was)) : ST.mine, old = rest.find((x) => x.name.toUpperCase() === r.profile.name.toUpperCase());
    if (old) {
      if (JSON.stringify(old) === JSON.stringify(r.profile)) return true;
      print(tr('app.mine.taken', { name: r.profile.name })); return false;
    }
    if (rest.length >= 200) { print(tr('app.mine.full')); return false; }
    ST.mine = [...rest, r.profile];
    return writeMine();
  }

  ST.model = new Model(freshState());
  /** Notes, moves and views stay with the pieces that are as theirs was when an edit deletes or changes it. What the edit makes is built for that, once: recompute takes it from the model. */
  const makeNow = (state) => { ST.buildVer = -1; return ST.model.made = madeOf(state, null); }, follow = (tx, state) => rehome(tx, state, { marks: ST.marks, built: ST.built, after: () => makeNow(state) });   // buildVer: were the edit refused, all is looked at next
  ST.model.follow = follow; ST.model.makeNow = makeNow;   // sheet-anchor.js, send-guard.js
  const undoHook = mountUndoHook({ getModel: () => ST.model });   // 0.9 EG.77 undo across apps (follows the model when a file opens: attach)
  ST.built = null;
  ST.marks = null;
  ST.schedule = null;
  ST.tool = 'select';
  ST.sel = null;                      // { kind: 'member'|'conn'|'footing'|'stair', id } when one thing is selected
  ST.multi = [];                      // two or more refs when several are (sel is then null)
  function selected() { return ST.multi.length ? ST.multi : ST.sel ? [ST.sel] : []; }
  const selListeners = new Set();      // the shell's design reasons listen for the selection (shell-mount.js)
  ST.pickReady = false;
  ST.pickLast = '';
  ST.pickGuids = null;   // SC.5: the pick adapter (announcePick, near the end): on once the page is up
  ST.shellMount = null;               // the shell's seven modules, attached after the assistants below
  ST.pasteClip = null;                // the clipboard being placed by the paste tool
  ST.moveRefs = null;                 // what the Move tool moves (the selection when it started)
  ST.curPhase = 1;                    // new members and footings go in this phase (D13)
  ST.hidden = new Hidden();            // pieces hidden one by one (view-hidden.js; view only)
  const hiddenPhases = new Set();      // phases not drawn, not picked, not selected by Ctrl+A or a window (view only)
  ST.pending = null;                  // first node of a two-point placement
  ST.viewMode = '3d';
  ST.reportTab = 'problems';
  ST.idsUi = null;                    // 0.7.1 71.25: the IDS check of the IFC export (ids-ui.js)
  ST.frameProblems = null;
  ST.frameProblemsSet = null;   // the Analysis tab's concrete / seismic problems (0.8 SU.1056): kept until the shell's Problems is there
  ST.problemsSync = null;             // the shell's Problems (manifest "problems"): hands build.js's problems over after every rebuild
  ST.breakSet = null;
  ST.breakProblems = [];
  ST.consSet = null;
  ST.consCache = new Map();
  ST.supply = null;
  ST.refUi = null; ST.rmUi = null; ST.pcUi = null; ST.clashFollow = null;
  ST.supplySet = null;
  ST.framing = null;
  ST.frmSet = null;
  ST.foundation = null;
  ST.corbel = null;
  ST.cbSet = null;
  ST.dapped = null;
  ST.deSet = null;
  ST.fndSet = null;
  ST.congestion = null;
  ST.congSet = null;
  ST.rcUi = null;
  ST.rcSet = null;
  ST.ifaceSet = null;
  ST.rcb = null;
  ST.autopilot = null;
  ST.erection = null; ST.prodUi = null; ST.nestUi = null;
  ST.extraProblems = [];
  ST.extraSet = null;
  ST.autoProblems = [];
  ST.autoSet = null;   // the Erection tab (0.8 EG.72) and the problems of the round-2 checks, kept until the shell's Problems is there
  ST.analysis = null;                 // the Analysis tab (0.6 LC.4, analysis-ui.js), mounted with the reports below
  ST.workspace = null;                // the workspace layouts (0.7 WS.13, workspace-detailcraft.js): told after every redraw
  const opts = {
    beam: { ...defaultsFor('beam') }, column: { ...defaultsFor('column'), to: '' }, brace: { ...defaultsFor('brace') },
    plate: { t: 20, w: 200, material: 'A36', position: 'middle', rotation: 0 },
    footing: { L: FOOTING_DEFAULTS.L, B: FOOTING_DEFAULTS.B, H: FOOTING_DEFAULTS.H, concrete: FOOTING_DEFAULTS.concrete, mat: { ...FOOTING_DEFAULTS.mat }, starters: { ...FOOTING_DEFAULTS.starters } },
    stair: { ...STAIR_DEFAULTS, tread: { ...STAIR_DEFAULTS.tread }, rise: 0 },      // rise 0 = up to the next level (D23)
    steelStair: { ...genDefaults(), tread: { ...genDefaults().tread }, rise: 0 }, useGen: false, scRec: null,   // 0.10 SU.1814c: the generator's settings, and whether the Stair tool places one
    wall: { t: 250, base: '', to: '', height: 3000, shape: 'line', R: NaN, angle: NaN }, slab: { t: 200, shape: 'rect' }, opening: { kind: 'door', w: 900, h: 2100, sill: 0 }, walltrim: { gap: 0, slopes: '1', plane: '' },   // rc-place-ui.js: base '' = the level clicked, to '' = the next one up
  };

  // ---- the 3D view (WebGL may be missing: everything else still works) ----
  ST.view = null;
  // FX.852: made before the placing code, which hands it the clicks of its two tools (the field helpers below are only read when used)
  const planesUi = mountWorkPlanes({
    ST, ui, print, edit, readNum, setTool,
    get renderProps() { return renderProps; }, get setView() { return setView; }, get syncViews() { return syncViewSelects; },
  });
  const gridsUi = mountGrids({ ST, ui, print, edit, readNum, pickPoint: planesUi.pickPoint, follow: (o) => ST.followUi.run(o), get field() { return field; }, get selectIn() { return selectIn; } });
  const plateUi = mountPlateUi({
    ST, opts, print, edit, ui, planesUi,
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get setView() { return setView; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get materialOptions() { return materialOptions; },
  });
  const freeUi = mountFreeUi({
    ST, opts, print, edit, plateUi,
    get renderProps() { return renderProps; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; },
  });
  const handUi = mountHandWeldUi({
    ST, opts, print, edit, hiddenPhases,
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get setTool() { return setTool; }, get deleteSelection() { return deleteSelection; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get textIn() { return textIn; },
  });
  // MW.1513: bars placed by hand and sets along a path (bar-ui.js)
  const barUi = mountBarUi({
    ST, opts, print, edit, plateUi,
    get renderProps() { return renderProps; }, get setTool() { return setTool; }, get setSelection() { return setSelection; }, get deleteSelection() { return deleteSelection; },
    get field() { return field; }, get numIn() { return numIn; }, get textIn() { return textIn; }, get selectIn() { return selectIn; }, get phaseField() { return phaseField; },
    get xfBlock() { return xfBlock; },
  });
  // concrete walls, slabs and openings by clicks, and dividing a wall (rc-place-ui.js)
  const rcPlace = mountRcPlace({
    ST, opts, print: (msg) => { print(msg); told(); }, edit: (...a) => { const r = edit(...a); if (r === null) told(); return r; }, setTool, rcMake: (kind, g) => ST.rcUi.make(kind, g),
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get gridTurn() { return gridTurn; }, get mm() { return mm; },
    get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get generic() { return lightWalls; },
  });
  // generic walls (gwall-ui.js)
  const gwall = mountGwall({
    ST, opts, print: (msg) => { print(msg); told(); }, edit: (...a) => { const r = edit(...a); if (r === null) told(); return r; }, setTool, act, setSetting, renderBar, deleteSelection, selected: () => selected(), box: () => ui.props,
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get mm() { return mm; }, get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get textIn() { return textIn; }, get phaseField() { return phaseField; }, get xfBlock() { return xfBlock; }, detail: (w) => masonry.detail(w),
  });
  // walls of block and brick (mas/mas-ui.js)
  const masonry = ST.masonryUi = mountMasonry({
    ST, opts, print: (msg) => { print(msg); told(); }, edit: (...a) => { const r = edit(...a); if (r === null) told(); return r; }, setTool, act, deleteSelection,
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get textIn() { return textIn; }, get phaseField() { return phaseField; }, get xfBlock() { return xfBlock; },
  });
  /** Both, for the tool of openings (rc-place-ui.js): the nearer one that is under the pointer. */
  const lightWalls = { over(l, at) { const g = gwall.over(l, at); return masonry.over(l, g ? { p: g.p, gw: true } : at) || g; }, openShown: (g) => (g.mas ? masonry : gwall).openShown(g), openDo: (g) => (g.mas ? masonry : gwall).openDo(g), inHole: (l) => gwall.inHole(l) || masonry.inHole(l) };
  // sheets of roofs and walls (cover/cover-ui.js)
  const cover = ST.coverUi = mountCover({
    ST, opts, print: (msg) => { print(msg); told(); }, edit: (...a) => { const r = edit(...a); if (r === null) told(); return r; }, setTool, deleteSelection, ask, root, restoreFocus, download: (...a) => download(...a), fileHost: () => fileHost, dims: () => ST.inForce.dims, storage: () => { try { return window.localStorage; } catch { return null; } },   // the last ones are for the window of a sheet profile
    get renderProps() { return renderProps; }, get setSelection() { return setSelection; }, get field() { return field; }, get numIn() { return numIn; }, get selectIn() { return selectIn; }, get textIn() { return textIn; }, get phaseField() { return phaseField; }, get xfBlock() { return xfBlock; },
  });
  ST.studUi = mountStudRibs({ ST, print: (msg) => { print(msg); told(); }, edit: (...a) => { const r = edit(...a); if (r === null) told(); return r; }, setTool, field: (...a) => field(...a), numIn: (...a) => numIn(...a), selectIn: (...a) => selectIn(...a), renderProps: () => renderProps(), dims: () => ST.inForce.dims, kg: (v) => kg(v) });
  /** What is not seen: hidden piece by piece, or a generic wall while they are switched off. → off(key) or null */
  ST.offNow = () => (ST.settings.genericWalls ? ST.hidden.off : (key) => key.startsWith('gwall:') || !!ST.hidden.off?.(key));
  const { placeAt, placeLine } = mountPlace({
    ST, opts, print, edit, setTool, plateUi, freeUi, barUi, planesUi, rcPlace, gwall, masonry, cover,
    get runXf() { return runXf; }, get splitAt() { return editUi.splitAt; },
    get pasteClipAt() { return pasteClipAt; },
    get mm() { return mm; },
    get r1() { return r1; },
  });
  const snapUi = mountSnaps({ ST, ui, print, placeAt, endChain: () => rcPlace.endChain() || gwall.endChain() || masonry.endChain() || cover.endChain(), typed: () => cover.typed(), thirdPlane: () => gwall.thirdPlane() || rcPlace.thirdPlane() || cover.free(), thirdOff: (p) => gwall.thirdOff(p) || rcPlace.thirdOff(p), get renderProps() { return renderProps; }, get field() { return field; }, get numIn() { return numIn; } });
  try {
    const { View3D } = await import('./view3d.js');
    ST.view = new View3D(ui.canvas, {
      onPick: (ref, e, hit) => { if (ST.tool === 'select' && !ref && hit?.model && !(e && (e.shiftKey || e.ctrlKey || e.metaKey))) { setSelection([]); ST.rmUi?.picked(hit.model); return; } if (ST.tool === 'select') ST.rmUi?.picked(null); pick(ref, e); if (ref?.kind === 'cover') cover.picked(ref, hit?.key); },
      onNode: (n) => (ST.tool === 'bar' ? placeAt(n) : snapUi.take(n)),   // the bar tool finds its own points (bar-ui.js)
      onHoverNode: (n) => { if (ST.tool !== 'bar') { snapUi.hovered(n); rcPlace.hover(n); gwall.hover(n); masonry.hover(n); cover.hover(n); return; } ui.node.value = n ? nodeName(ST.model.state, n.p) : ''; barUi.hover(n); },
      onWindow: windowPicked,
      onOpenConn: (id) => { if (ST.tool === 'select') openConn(id, null); },
    });
  } catch (err) {
    ui.nogl.hidden = false;
    ui.canvas.hidden = true;
    console.warn('DetailCraft: no 3D view —', err?.message || err);
  }

  /** all: a result with something to check: none of it is cut off, and a phone shows it. shown: a phone shows it, over an open panel too. What does not fit of a line is in its tooltip. */
  function print(msg, all = false, shown = all) { ui.status.textContent = msg; ui.status.title = msg || ''; ui.status.classList.toggle('is-all', all); ui.status.parentElement?.classList.toggle('is-told', shown && !!msg); }
  const told = () => ui.status.parentElement?.classList.toggle('is-told', !!ui.status.textContent);   // the line shows on a phone too, where it is put away (detailcraft.css)
  if (ST.view) ST.view.weldAt = handUi.weldAt;
  if (ST.view) ST.view.dragSpots = () => { const own = new Set(selected().map((r) => r.id)); return ST.model.state.members.length > 4000 ? [] : ST.model.state.members.filter((m) => !own.has(m.id) && !hiddenPhases.has(m.phase || 1) && !ST.hidden.off?.('member:' + m.id)).flatMap((m) => [m.start, m.end]); };
  if (ST.view) ST.view.pictureSrc = (h) => ST.model.pictureSrcs.get(h);   // D8.15: the PNGs are the Model's, not the state's

  // ---- corner indicator (Settings › DetailCraft): the view cube (viewcube.js through viewcube-three.js) | the X/Y/Z axis
  // icon | none — in the 3D view only (plan and elevation are fixed square views)
  ST.viewCube = null;
  ST.axisIcon = null;
  ST.cubeOpts = null;
  ST.cornerShown = '';
  if (ST.view) {
    ST.cubeOpts = threeCubeOptions({ camera: () => ST.view.camera, controls: () => ST.view.controls, render: () => ST.view.render(), home: () => ST.view.fit() });
    ST.viewCube = mountViewCube(ui.stage, { ...ST.cubeOpts, i18n: { t: tr, has: hasKey } });   // the view cube's words from our language file
    ST.axisIcon = mountAxisIcon(ui.stage, { getView: ST.cubeOpts.getView, i18n: { t: tr, has: hasKey } });
    ST.view.onRender = () => { syncCorner(); ST.viewCube.update(); ST.axisIcon.update(); };
    ui.canvas.addEventListener('pointerdown', () => ST.cubeOpts.stop(), true);
    // touch (S.8): a long press adds the part to the selection or takes it out — a tablet has no Shift
    ST.view.onLongPress = (ref) => {
      if (ST.tool !== 'select') return;
      pick(ref, { shiftKey: true });
      navigator.vibrate?.(15);
    };
    // D2: press on a selected part and drag moves the selection (snapping the held part onto grid intersections)
    let dragRefs = null;
    ST.view.dragParts = {
      can: (ref) => ST.tool === 'select' && ref.kind !== 'conn' && selected().some((r) => refKey(r) === refKey(ref)),
      start: (ref) => {
        dragRefs = selected().filter((r) => r.kind !== 'conn');
        if (!dragRefs.length) return null;
        const m = ref.kind === 'member' ? ST.model.member(ref.id) : null, f = ref.kind === 'footing' ? ST.model.footing(ref.id) : null, st = ref.kind === 'stair' ? ST.model.stair(ref.id) : null;
        const pic = ref.kind === 'picture' ? ST.model.picture(ref.id) : null;   // D8.15: its middle and corners snap onto grid intersections
        const hb = ref.kind === 'rchand' ? ST.model.state.rc?.placed?.find((q) => q.id === ref.id) : null;   // MW.1513
        const rc = ST.model.state.rc, ce = ref.kind === 'rc' ? rc?.elements.find((q) => q.id === ref.id) : null, lb = ref.kind === 'rcbar' ? rc?.loose.find((q) => q.id === ref.id) : null;
        const gw = ref.kind === 'gwall' ? ST.model.state.genericWalls?.find((q) => q.id === ref.id) : ref.kind === 'masonry' ? ST.model.state.masonry?.find((q) => q.id === ref.id) : null;
        const points = gw ? [[...gw.a, gw.z0], [...gw.b, gw.z0]] : hb ? handPoints(hb) : ce ? rcPoints(ce) : lb ? [lb.pts[0], lb.pts[lb.pts.length - 1]] : m ? [m.start, m.end] : f ? [[f.x, f.y, f.top]] : st ? [[st.x, st.y, st.z]] : pic ? [[pic.x, pic.y, pic.z], ...pictureCorners(pic)] : [];
        return { points, ghost: [...ghostLines(ST.model.state, dragRefs, [0, 0, 0]), ...pictureGhost(dragRefs)] };
      },
      move: (off, node) => print(tr(node ? 'drag.snap' : 'drag.free', { x: mm(off[0]), y: mm(off[1]), z: mm(off[2]), node: node ? nodeName(ST.model.state, node) : '' })),
      end: (off) => {
        const refs = dragRefs; dragRefs = null;
        const pics = refs.filter((r) => r.kind === 'picture').map((r) => r.id), parts = refs.filter((r) => r.kind !== 'picture');
        if (!pics.length) { runXf(refs, moveXf(...off), false, { kind: 'move', d: off }); return; }
        if (!askDetach(plantMoves(ST.model.state, parts, moveXf(...off)).loose.length)) return;
        const left = staysText(parts);
        // pictures (and any parts with them) move in one undo step
        const r = edit(tr('xf.undo.move'), (tx) => { const x = parts.length ? transformRefs(tx, tx.s, parts, moveXf(...off)) : { members: 0, footings: 0, hand: 0, notes: [] }; tx.movePictures(pics, off); return x; });
        if (!r) return;
        setSelection(refs);
        print(tr('pic.moved', { n: pics.length, x: mm(off[0]), y: mm(off[1]), z: mm(off[2]) }) + (whatText(r) ? ' ' + tr('xf.done.move', { what: whatText(r), x: mm(off[0]), y: mm(off[1]), z: mm(off[2]) }) : '') + notesText(r.notes) + left + ' ' + tr('xf.undo.hint'));
      },
      cancel: () => { dragRefs = null; print(tr('drag.cancel')); },
    };
    // FX.1358: drag a selected plate's corners; MW.1513: and a selected bar's place and turn, or a set's path points; and the openings of a concrete wall or slab
    const gripsOf = (g) => (g.cv ? cover.grips : g.gw ? gwall.grips : g.mw ? masonry.grips : g.rc ? rcPlace.grips : g.hand ? barUi.grips : plateUi.cornerGrips);
    ST.view.cornerGrips = {
      list: () => [...plateUi.cornerGrips.list(), ...barUi.grips.list(), ...rcPlace.grips.list(), ...gwall.grips.list(), ...masonry.grips.list(), ...cover.grips.list()],
      begin: (g) => gripsOf(g).begin?.(g), move: (g, p) => gripsOf(g).move(g, p), end: (g) => gripsOf(g).end(g),
      cancel: () => { plateUi.cornerGrips.cancel?.(); barUi.grips.cancel(); rcPlace.grips.cancel(); gwall.grips.cancel(); masonry.grips.cancel(); cover.grips.cancel(); },
    };
    // a grip on each end of the one selected member: drag it to stretch the member (the other end stays put)
    const gripMember = () => { const r = ST.tool === 'select' && !ST.multi.length ? ST.sel : null; const m = r && r.kind === 'member' ? ST.model.member(r.id) : null; return m && m.start && m.end && !m.attach && !m.locked ? m : null; };
    ST.view.endGrips = {
      list: () => { const m = gripMember(); return m ? [{ key: m.id + ':start', id: m.id, which: 'start', p: m.start }, { key: m.id + ':end', id: m.id, which: 'end', p: m.end }] : []; },
      start: (g) => {
        const m = ST.model.member(g.id);
        if (!m) return null;
        const fixed = g.which === 'start' ? m.end : m.start, len = (off) => Math.hypot(...[0, 1, 2].map((i) => g.p[i] + off[i] - fixed[i]));
        print(tr('drag.end.grip', { end: tr('drag.end.' + g.which) }));
        return {
          points: [g.p], ghost: [[fixed, g.p]],
          move: (off, node) => print(tr(node ? 'drag.end.snap' : 'drag.end.free', { len: mm(len(off)), node: node ? nodeName(ST.model.state, node) : '' })),
          end: (off) => {
            const p = g.p.map((v, i) => Math.round((v + off[i]) * 1000) / 1000);
            if (len(off) < 1) { print(tr('drag.end.short')); return; }
            const made = ST.model.member(g.id)?.gen;
            if (!askDetach(made ? 1 : 0)) return;
            const r = edit(tr('app.undo.stretch'), (tx) => { if (made) tx.detachMember(g.id); tx.updateMember(g.id, { [g.which]: p }); return true; });
            if (r) print(tr('drag.end.done', { len: mm(len(off)) }) + ' ' + tr('xf.undo.hint'));
          },
          cancel: (click) => { if (!click) print(tr('drag.cancel')); },
        };
      },
    };
    ST.view.placing = ST.tool !== 'select'; ST.view.boxSelect = ST.tool === 'select';   // the tool chosen before the view was made (a fresh page: Select)
    // MW.631: a grip on each lap of the selected beam: drag along the bar (length kept; stops at a zone free of laps and at the bar's ends)
    let lapNow = null;
    const lapPoint = (I, ex, bar, at) => [0, 1, 2].map((k) => I.o[k] + ex[k] * at + I.across[k] * I.ys[bar]);   // MW.1410
    const lapItem = () => { const r = ST.tool === 'select' && !ST.multi.length ? ST.sel : null; const it = r && r.kind === 'rc' ? ST.rcb?.byId.get(r.id) : null; return it && it.el.kind === 'beam' && it.res.info ? it : null; };
    const beamLapGrips = {
      list: () => {
        const it = lapItem(), out = [];
        if (!it) return out;
        // MW.1410: one grip for each lap of each bar, on that bar's own line
        const ex = it.res.info.ex;
        for (const role of ['bot', 'top']) {
          const I = it.res.info[role];
          if (!I || !I.o) continue;
          const r = Math.max(20, Math.min(120, I.lapL / 6, I.spacing ? I.spacing * 0.45 : 120));
          I.centres.forEach((list, bar) => list.forEach((at, j) => out.push({ key: it.el.id + ':' + role + ':' + bar + ':' + j, id: it.el.id, role, bar, j, at, p: lapPoint(I, ex, bar, at), a: [ex[0], ex[1], ex[2]], r })));
        }
        return out;
      },
      begin: (g) => { lapNow = { at: g.at, stop: null }; print(tr('rc.lapdrag.bar.grip', { layer: tr('rc.role.' + g.role), n: g.bar + 1 })); },
      move: (g, delta) => {
        const it = lapItem(); if (!it) return null;
        const I = it.res.info[g.role], ex = it.res.info.ex;
        const q = lapPlace({ x0: I.x0, x1: I.x1, lapL: I.lapL, role: g.role, from: g.at, want: g.at + delta, others: I.centres[g.bar].filter((_, j) => j !== g.j), free: (it.el.lapPlan?.free) || [] });
        lapNow = q;
        print(q.stop === 'zone' ? tr('rc.lapdrag.hint.zone') : q.stop === 'end' ? tr('rc.lapdrag.hint.end') : q.stop === 'lap' ? tr('rc.lapdrag.hint.lap') : tr('rc.lapdrag.at', { at: Math.round(q.at) }));
        return { p: lapPoint(I, ex, g.bar, q.at) };
      },
      end: (g, all) => {
        const it = lapItem(), q = lapNow; lapNow = null;
        if (!it || !q || Math.abs(q.at - g.at) < 0.05) return;
        const at = it.res.info[g.role].centres[g.bar].map((c, j) => (j === g.j ? q.at : Math.round(c * 10) / 10));
        const layer = g.role === 'bot' ? 'bottom' : 'top';   // Shift: every bar of the layer; else this bar alone
        edit(tr('rc.undo.lapdrag'), (tx) => tx.updateRc(g.id, { lapPlan: { by: { [layer]: all ? { at, bars: null, gone: null } : { bars: { [g.bar]: at }, gone: null } } } }));
        print(tr(all ? 'rc.lapdrag.layer.done' : 'rc.lapdrag.bar.done', { layer: tr('rc.role.' + g.role), n: g.bar + 1, at: Math.round(q.at) }));
      },
      cancel: () => { lapNow = null; },
    };
    // MW.1514: and on each lap of a selected placed bar or set
    const lapsOf = (g) => (g.hand ? barUi.lapGrips : beamLapGrips);
    ST.view.lapGrips = {
      list: () => [...beamLapGrips.list(), ...barUi.lapGrips.list()],
      begin: (g) => lapsOf(g).begin(g), move: (g, d, all) => lapsOf(g).move(g, d, all), end: (g, all) => lapsOf(g).end(g, all),
      cancel: (g) => { beamLapGrips.cancel(); barUi.lapGrips.cancel(); },
    };
    // 0.8 Track ID: hand the view to the input-device layer (assets/js/app-devices-ui.js) — one canvas for 3D, Plan and Elevation
    // (kind follows view.mode; Plan / Elevation don't orbit, their controls have rotate off). Moves go through the view's OrbitControls
    // as its own drag and wheel do (_pan × panSpeed, _rotateLeft/_rotateUp at 2π·px/height × rotateSpeed, _dollyIn(1 / f), then
    // update(), whose change event renders); a view cube turn in progress stops first, as a press does; fit = Fit
    const oc = () => ST.view.controls;
    (window.ccViews ||= []).push({ el: ui.canvas, get kind() { return ST.view.mode === '3d' ? '3d' : '2d'; },
      pan(dx, dy) { ST.cubeOpts.stop(); const c = oc(); if (!c.enablePan) return; c._pan(dx * c.panSpeed, dy * c.panSpeed); c.update(); },
      zoom(f, x, y) {
        ST.cubeOpts.stop(); const c = oc(); if (!c.enableZoom || !(f > 0)) return;
        if (x != null && y != null) { const r = ui.canvas.getBoundingClientRect(); c._updateZoomParameters(r.left + x, r.top + y); }   // only acts with zoomToCursor, as the wheel
        c._dollyIn(1 / f); c.update();
      },
      orbit(dx, dy) {
        ST.cubeOpts.stop(); const c = oc(); if (ST.view.mode !== '3d' || !c.enableRotate) return;
        const k = 2 * Math.PI * c.rotateSpeed / Math.max(1, ui.canvas.clientHeight);
        c._rotateLeft(dx * k); c._rotateUp(dy * k); c.update();
      },
      fit: () => ST.view.fit() });
  }
  function syncCorner() {
    if (!ST.viewCube) return;
    const want = ST.view.mode === '3d' ? ST.settings.corner : 'none';
    if (want !== ST.cornerShown) { ST.cornerShown = want; ST.viewCube.setVisible(want === 'cube'); ST.axisIcon.setVisible(want === 'axes'); }
  }

  // ---- settings (Settings › DetailCraft, settings.inc; conveniences for this viewer, kept in this browser) ----
  const SET_KEY = 'detailcraft.settings';
  const DIM_BOXES = new Map([['dcDimGroup', 'group'], ['dcDimHoles', 'holes'], ['dcDimEdges', 'edges'], ['dcDimHeights', 'heights'], ['dcDimOverall', 'overall']]);
  const SET_DEFAULTS = { steel: 'us', hss: 'C', offset: [6000, 0, 0], conns: true, bolts: true, cuts3d: true, bars3d: 'show', lookSteel: 'fill', lookConcrete: 'fill', connBoxes: true, genericWalls: true, corner: 'cube', paper: DEFAULT_PAPER, block: 'corner', cadLayers: 'dc', asmDims: 'all', approval: false, places: false, sections: false, below: false, layout: 'standard', dims: { ...DIM_DEFAULTS }, kiss: 'auto', barNames: 'imperial', shapeCodes: 'dc', dragSel: 'rect', prefer: 'both', nest: { stock: [6000, 12000], kerf: 3, trim: 0, keep: 500, sheet: [3000, 1500] }, office: [], titleLabels: null };
  const STEEL = {
    us: { beam: ['W16x26', 'A992'], column: ['W12x50', 'A992'], brace: ['HSS6x6x1/4', 'A500 Gr C'], plate: 'A36' },
    eu: { beam: ['IPE300', 'S355'], column: ['HEB200', 'S355'], brace: ['HEA160', 'S355'], plate: 'S355' },
  };
  const freshSettings = () => ({ ...SET_DEFAULTS, offset: [...SET_DEFAULTS.offset], dims: { ...DIM_DEFAULTS } });
  /** The settings kept in this browser, or `src` (a project template's, settingsWith) checked the same way. */
  function readSettings(src) {
    const out = freshSettings();
    try {
      const v = src ?? JSON.parse(localStorage.getItem(SET_KEY) || '{}');
      if (v && typeof v === 'object') {
        if (v.steel === 'us' || v.steel === 'eu') out.steel = v.steel;
        if (v.hss === 'B' || v.hss === 'C') out.hss = v.hss;   // the A500 grade of new HSS members
        if (Array.isArray(v.offset) && v.offset.length === 3 && v.offset.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 1e6)) out.offset = v.offset.slice();
        if (typeof v.conns === 'boolean') out.conns = v.conns;
        if (typeof v.bolts === 'boolean') out.bolts = v.bolts;
        if (typeof v.cuts3d === 'boolean') out.cuts3d = v.cuts3d;
        if (typeof v.connBoxes === 'boolean') out.connBoxes = v.connBoxes;
        if (typeof v.genericWalls === 'boolean') out.genericWalls = v.genericWalls;   // gwall-ui.js
        out.lookSteel = cleanLook(v.lookSteel); out.lookConcrete = cleanLook(v.lookConcrete);
    if (['show', 'soft', 'hide'].includes(v.bars3d)) out.bars3d = v.bars3d;   // FX.1116
        if (['cube', 'axes', 'none'].includes(v.corner)) out.corner = v.corner;
        if (isPaperKey(v.paper)) out.paper = v.paper;
        if (['all', 'plates', 'locate'].includes(v.asmDims)) out.asmDims = v.asmDims;
        if (typeof v.approval === 'boolean') out.approval = v.approval;
        if (typeof v.places === 'boolean') out.places = v.places;
        if (typeof v.sections === 'boolean') out.sections = v.sections;
        if (typeof v.below === 'boolean') out.below = v.below;
        if (['standard', 'stacked'].includes(v.layout)) out.layout = v.layout;
        out.dims = cleanDims(v.sheetUnits === 'ftin' && !v.dims?.units ? { ...v.dims, units: 'ftin' } : v.dims);   // how the drawings are dimensioned (dim-style.js); version 0.17 kept their units apart, as sheetUnits
        if (['dc', 'ncs'].includes(v.cadLayers)) out.cadLayers = v.cadLayers;
        if (['auto', 'imperial', 'metric'].includes(v.kiss)) out.kiss = v.kiss;
        if (['corner', 'side'].includes(v.block) || /^tpl:[\w-]{1,32}$/.test(v.block)) out.block = v.block;   // tpl: a title block template (title-block-ui.js)
        if (['rect', 'lasso'].includes(v.dragSel)) out.dragSel = v.dragSel;
        if (['steel', 'concrete', 'both'].includes(v.prefer)) out.prefer = v.prefer;   // which of two tools shows on a button, and what the browser lists first
        if (v.nest && typeof v.nest === 'object') out.nest = cleanNest(v.nest);
        if (['imperial', 'metric'].includes(v.barNames)) out.barNames = v.barNames;
        if (['dc', 'aci', 'bs8666'].includes(v.shapeCodes)) out.shapeCodes = v.shapeCodes;
        { const sc = cleanScheme(v.scheme); if (sc) out.scheme = sc; const ru = cleanRules(v.rules); if (ru) out.rules = ru; }   // the numbering of the last project template: models made here start with it
        out.office = cleanFields(v.office);
        out.titleLabels = cleanLabels(v.titleLabels);
      }
    } catch { /* private window or a damaged value: the defaults */ }
    return out;
  }
  ST.settings = readSettings();
  const persistSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(ST.settings)); } catch { /* private window: this visit only */ } };
  const settingsDlg = document.querySelector('[data-app-settings]');
  function applySteel() {
    const st = STEEL[ST.settings.steel];
    for (const t of ['beam', 'column', 'brace']) { opts[t].profile = st[t][0]; opts[t].material = st[t][1].replace(/^A500 Gr C$/, 'A500 Gr ' + ST.settings.hss); }
    opts.plate.material = st.plate;
    // new footings: ASTM bars and psi concrete with US steel; BS 4449 bars and a C-class with European steel (D9)
    const eu = ST.settings.steel === 'eu';
    Object.assign(opts.footing.mat, { barX: eu ? 'H16' : FOOTING_DEFAULTS.mat.barX, barY: eu ? 'H16' : FOOTING_DEFAULTS.mat.barY });
    opts.footing.starters.bar = eu ? 'H20' : FOOTING_DEFAULTS.starters.bar;
    opts.footing.concrete = eu ? 'C30/37' : FOOTING_DEFAULTS.concrete;
  }
  function syncLook() { const v = ST.view, to = { steel: ST.settings.lookSteel, concrete: ST.settings.lookConcrete }; if (v && (v.look.steel !== to.steel || v.look.concrete !== to.concrete)) { v.setLook(to); if (ST.built) renderBar(); } }
  function applyBolts() {
    if (!ST.view) return;
    ST.view.showBolts = ST.settings.bolts;
    if (ST.view.barsMode !== ST.settings.bars3d) { ST.view.barsMode = ST.settings.bars3d; ST.view.styleBars(); }   // FX.1116
    if (ST.built) { ST.view.setModel(ST.model.state, ST.built, ST.marks); ST.view.setSelection(litRefs()); }
  }
  function syncSettingsForm() {
    if (!settingsDlg) return;
    const now = ST.inForce;
    const q = (n) => settingsDlg.querySelector('[name="' + n + '"]');
    settingsDlg.querySelectorAll('input[name="dcSteel"]').forEach((r) => { r.checked = r.value === ST.settings.steel; });
    { const h = settingsDlg.querySelector('[name="dcHss"]'); if (h) { h.value = ST.settings.hss; h.disabled = ST.settings.steel !== 'us'; } }
    ['dcOffX', 'dcOffY', 'dcOffZ'].forEach((n, i) => { const f = q(n); if (f && document.activeElement !== f) { f.value = String(ST.settings.offset[i]); f.removeAttribute('aria-invalid'); } });
    const c = q('dcConns'), b = q('dcBolts');
    if (c) c.checked = ST.settings.conns;
    if (b) b.checked = ST.settings.bolts;
    { const h = q('dcCuts3d'); if (h) h.checked = ST.settings.cuts3d; }
    settingsDlg.querySelectorAll('input[name="dcBars3d"]').forEach((r) => { r.checked = r.value === ST.settings.bars3d; });
    settingsDlg.querySelectorAll('input[name="dcCorner"]').forEach((r) => { r.checked = r.value === ST.settings.corner; });
    settingsDlg.querySelectorAll('input[name="dcKiss"]').forEach((r) => { r.checked = r.value === ST.settings.kiss; });
    settingsDlg.querySelectorAll('input[name="dcDragSel"]').forEach((r) => { r.checked = r.value === ST.settings.dragSel; });
    settingsDlg.querySelectorAll('input[name="dcPrefer"]').forEach((r) => { r.checked = r.value === ST.settings.prefer; }); ST.workspace?.refresh?.();
    settingsDlg.querySelectorAll('input[name="dcOrder"]').forEach((r) => { r.checked = r.value === order(); });
    settingsDlg.querySelectorAll('input[name="dcBarNames"]').forEach((r) => { r.checked = r.value === ST.settings.barNames; });
    settingsDlg.querySelectorAll('input[name="dcShapeCodes"]').forEach((r) => { r.checked = r.value === ST.settings.shapeCodes; });
    if (q('dcAsmDims')) q('dcAsmDims').value = now.asmDims;
    if (q('dcApproval')) q('dcApproval').checked = now.approval;
    if (q('dcPlaces')) q('dcPlaces').checked = now.places;
    if (q('dcSections')) q('dcSections').checked = now.sections;
    if (q('dcBelow')) q('dcBelow').checked = now.below;
    if (q('dcLayout')) q('dcLayout').value = now.layout;
    const dm = now.dims;
    if (q('dcDimStyle')) q('dcDimStyle').value = dm.style;
    if (q('dcDimH')) q('dcDimH').value = String(dm.h);
    if (q('dcDimUnits')) q('dcDimUnits').value = dm.units;
    if (q('dcDimOrd')) q('dcDimOrd').value = dm.ord;
    if (q('dcDimGap')) q('dcDimGap').value = String(dm.minGap);
    { const n = settingsDlg.querySelector('[data-setup-kept]'); if (n) n.hidden = hasSetup(ST.model?.state) === 'none'; }
    if (q('dcWeights')) q('dcWeights').value = dm.weights;
    for (const [n, k] of DIM_BOXES) if (q(n)) q(n).checked = dm[k];
    const pp = q('dcPaper');
    if (q('dcBlock')) fillBlocks(q('dcBlock'));
    if (pp) { fillPaper(pp, true); pp.value = now.paper; }
    const sz = paperOf(now.paper);   // the custom size boxes start from the sheet chosen
    if (q('dcPaperW')) q('dcPaperW').value = String(Math.round(sz.w));
    if (q('dcPaperH')) q('dcPaperH').value = String(Math.round(sz.h));
    officeFill(ST.settings.office, q, document.activeElement);
    ST.logoForm?.refresh();
    ST.sheetSetup?.refresh();
  }
  /** The title blocks: the program's two and the templates (title-block-ui.js). One this browser does not have shows as the generic one. */
  function fillBlocks(sel) {
    const list = [['corner', tr('set.block.corner')], ['side', tr('set.block.side')], ...(ST.titles?.options() || [])];
    sel.replaceChildren(...list.map(([v, s]) => el('option', { value: v }, s)));
    const cur = ST.inForce.block;
    sel.value = list.some(([v]) => v === cur) ? cur : 'tpl:generic';
  }
  /** A sheet-size list (Settings, the Drawings and Shop drawing dialogs): the standard sheets, a custom size when it is the one chosen,
   * and in Settings (pick) an entry that takes the size typed in its boxes. */
  function fillPaper(sel, pick = false, cur = ST.inForce.paper) {
    const keys = [...PAPER_KEYS, ...(PAPER_KEYS.includes(cur) ? [] : [cur])];
    sel.replaceChildren(...keys.map((k) => el('option', { value: k }, paperLabel(k))), ...(pick ? [el('option', { value: 'custom' }, tr('set.paper.custom-pick'))] : []));
    sel.value = cur;
  }
  /** The custom size typed in Settings, as a sheet key. */
  const setEl = (n) => settingsDlg.querySelector('[name="' + n + '"]');
  const typedPaper = () => customKey(setEl('dcPaperW')?.value || 594, setEl('dcPaperH')?.value || 420) || ST.inForce.paper;   // nothing from what is no size
  /** One setting changed: the project's when it keeps it itself (one undo step), else this browser's. */
  function setSetting(k, v, say, change1 = edit) {
    const own = patchFor(ST.model?.state, k, v, ST.inForce.dims);
    if (own) {
      const done = change1(tr('drule.undo.setup'), (tx) => tx.setSheetSetup(own));
      syncSettingsForm();
      if (done && say) print(say);
      return;
    }
    if (k === 'dims') v = browserDims(ST.model?.state, ST.settings.dims, v, ST.inForce.dims);
    ST.settings[k] = v;
    persistSettings();
    if (k === 'steel' || k === 'hss') { applySteel(); if (ST.tool !== 'select') renderProps(); }
    if (k === 'bolts') applyBolts();
    if (k === 'lookSteel' || k === 'lookConcrete') syncLook();
    if (k === 'cuts3d') ST.view?.trueCuts.turn(ST.settings.cuts3d);
    if (k === 'corner') syncCorner();
    syncSettingsForm();
    if (k === 'dims') renderReport();   // the open list is in the drawings' units and weights
    if (say) print(say);
  }
  /** The same, for what the sheets are drawn with: where some are issued, or have dimensions moved by hand, what would become of them is asked first (dim-rules-ui.js). Without any it is done at once. → was it done */
  async function askSetting(k, v, say, change1 = edit) {
    const m = ST.model, at = m.version, s = m.state;
    if (SETUP_KEYS.includes(k) && ST.askChange && (s.issues?.length || s.dimEdits?.length)) {
      const own = patchFor(s, k, v, ST.inForce.dims), change = own ? { setup: own } : {};
      const said = await ST.askChange(change, own ? {} : { nextSettings: { ...ST.settings, [k]: k === 'dims' ? browserDims(s, ST.settings.dims, v, ST.inForce.dims) : v } });
      const moved = ST.model !== m || m.version !== at;
      if (said && moved) print(tr('drule.moved'));
      if (!said || moved || (said.sheets?.length && !change1(tr('drule.undo.setup'), (tx) => makeChange(tx, said)))) { syncSettingsForm(); return false; }
      if (own && said.sheets?.length) { syncSettingsForm(); if (say) print(say); return true; }   // both in the one step
    }
    setSetting(k, v, say, change1);
    return true;
  }
  /** The open list again when what it is written with (units, weights, bar names and shape codes) is not as it was. */
  function listsFollow(prev) { if (['dims', 'barNames', 'shapeCodes'].some((k) => JSON.stringify(prev[k]) !== JSON.stringify(ST.settings[k]))) renderReport(); }
  /** A whole set of settings at once (a sheet set-up file, sheet-setup-ui.js), made from those in force: what the project keeps itself is changed there, in one undo
   *  step, the rest in this browser. Issued sheets that would change are asked about first, as with one setting. → false when nothing was done */
  async function takeSettings(next) {
    const m = ST.model, at = m.version, was = ST.inForce, own = {}, mine = { ...next, dims: { ...ST.settings.dims } }, kept = m.state.sheetSetup || {}, a = cleanDims(was.dims), b = cleanDims(next.dims);
    for (const k of SETUP_KEYS) if (k !== 'dims') { if (JSON.stringify(next[k]) === JSON.stringify(was[k])) mine[k] = ST.settings[k]; else if (kept[k] !== undefined) { own[k] = next[k]; mine[k] = ST.settings[k]; } }
    for (const [k, v] of Object.entries({ ...CURVE_DEFAULTS, ...b })) if (v !== (a[k] ?? CURVE_DEFAULTS[k])) { if (kept.dims && Object.hasOwn(kept.dims, k)) own.dims = { ...(own.dims || kept.dims), [k]: v }; else mine.dims[k] = v; }
    mine.dims = cleanDims(mine.dims);
    const said = await ST.askChange(Object.keys(own).length ? { setup: own } : {}, { nextSettings: mine }), moved = ST.model !== m || m.version !== at;
    if (said && moved) print(tr('drule.moved'));
    if (!said || moved || ((said.setup || said.sheets?.length) && !edit(tr('drule.undo.setup'), (tx) => makeChange(tx, said)))) { syncSettingsForm(); return false; }
    ST.setupIn = said.setup ? m : null;   // the step back is of this model alone
    ST.settings = mine; persistSettings();
    renderProps(); renderReport(); syncSettingsForm();
    return true;
  }
  /** Settings changed elsewhere (another tab, or before the dialog opened): take them, re-applying only what moved. */
  function reloadSettings() {
    const prev = ST.settings;
    ST.settings = readSettings();
    if (ST.settings.steel !== prev.steel || ST.settings.hss !== prev.hss) { applySteel(); if (ST.tool !== 'select') renderProps(); }
    if (ST.settings.bolts !== prev.bolts || ST.settings.bars3d !== prev.bars3d) applyBolts();
    syncLook();
    ST.view?.trueCuts.turn(ST.settings.cuts3d);
    if (ST.settings.corner !== prev.corner) syncCorner();
    if (ST.settings.genericWalls !== prev.genericWalls) { gwall.applyShown(); renderBar(); }
    syncSettingsForm();
    listsFollow(prev);
  }
  if (settingsDlg) {
    settingsDlg.addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'dcHss') setSetting('hss', t.value === 'B' ? 'B' : 'C');
      else if (t.name === 'dcSteel') setSetting('steel', t.value === 'eu' ? 'eu' : 'us', tr(t.value === 'eu' ? 'app.set.steel.eu' : 'app.set.steel.us'));
      else if (/^dcOff[XYZ]$/.test(t.name)) {
        const v = Number(t.value);
        if (t.value === '' || !Number.isFinite(v) || Math.abs(v) > 1e6) { t.setAttribute('aria-invalid', 'true'); print(tr('app.set.offset.bad')); return; }
        t.removeAttribute('aria-invalid');
        const off = ST.settings.offset.slice();
        off['XYZ'.indexOf(t.name.slice(-1))] = v;
        setSetting('offset', off, tr('app.set.offset.done', { x: String(off[0]), y: String(off[1]), z: String(off[2]) }));
      } else if (t.name === 'dcConns') setSetting('conns', t.checked, tr(t.checked ? 'app.set.conns.on' : 'app.set.conns.off'));
      else if (t.name === 'dcCorner') setSetting('corner', ['cube', 'axes', 'none'].includes(t.value) ? t.value : 'cube');
      else if (t.name === 'dcBarNames') { setSetting('barNames', t.value === 'metric' ? 'metric' : 'imperial'); renderProps(); renderReport(); }
      else if (t.name === 'dcShapeCodes') { setSetting('shapeCodes', ['dc', 'aci', 'bs8666'].includes(t.value) ? t.value : 'dc'); renderReport(); }
      else if (t.name === 'dcPrefer') setSetting('prefer', ['steel', 'concrete'].includes(t.value) ? t.value : 'both');
      else if (t.name === 'dcOrder') cmdOrder.set(t.value);
    else if (t.name === 'dcDragSel') { setSetting('dragSel', t.value === 'lasso' ? 'lasso' : 'rect'); if (ST.view) ST.view.lasso = ST.settings.dragSel === 'lasso'; }
      else if (OFFICE_BOXES[t.name]) setSetting('office', officeTyped(ST.settings.office, t.name, t.value, tr));
      else if (t.name === 'dcKiss') setSetting('kiss', ['auto', 'imperial', 'metric'].includes(t.value) ? t.value : 'auto');
      else if (t.name === 'dcBlock') askSetting('block', t.value === 'side' || /^tpl:[\w-]{1,32}$/.test(t.value) ? t.value : 'corner');
      else if (t.name === 'dcPaper' || t.name === 'dcPaperW' || t.name === 'dcPaperH') {
        const key = t.name !== 'dcPaper' || t.value === 'custom' ? typedPaper() : isPaperKey(t.value) ? t.value : DEFAULT_PAPER;
        askSetting('paper', key, tr('dwg.paper.set', { paper: paperLabel(key) }));   // the form then has the size chosen, brought inside the limits (syncSettingsForm)
      }
      else if (t.name === 'dcAsmDims') askSetting('asmDims', ['plates', 'locate'].includes(t.value) ? t.value : 'all');
      else if (t.name === 'dcApproval') askSetting('approval', t.checked);
      else if (t.name === 'dcPlaces') askSetting('places', t.checked);
      else if (t.name === 'dcSections') askSetting('sections', t.checked);
      else if (t.name === 'dcBelow') askSetting('below', t.checked);
      else if (t.name === 'dcLayout') askSetting('layout', t.value === 'stacked' ? 'stacked' : 'standard');
      else if (t.name === 'dcDimStyle') askSetting('dims', cleanDims({ ...ST.inForce.dims, style: t.value }));
      else if (t.name === 'dcDimH') askSetting('dims', cleanDims({ ...ST.inForce.dims, h: Number(t.value) }));
      else if (t.name === 'dcWeights') askSetting('dims', cleanDims({ ...ST.inForce.dims, weights: t.value }));
      else if (t.name === 'dcDimOrd') askSetting('dims', cleanDims({ ...ST.inForce.dims, ord: t.value }));
      else if (t.name === 'dcDimGap') askSetting('dims', cleanDims({ ...ST.inForce.dims, minGap: Number(t.value) }));
      else if (t.name === 'dcDimUnits') askSetting('dims', cleanDims({ ...ST.inForce.dims, units: t.value }));
      else if (DIM_BOXES.has(t.name)) askSetting('dims', cleanDims({ ...ST.inForce.dims, [DIM_BOXES.get(t.name)]: t.checked }));
      else if (t.name === 'dcBars3d') { setSetting('bars3d', ['show', 'soft', 'hide'].includes(t.value) ? t.value : 'show', tr('app.set.bars3d.' + t.value)); applyBolts(); }
      else if (t.name === 'dcCuts3d') setSetting('cuts3d', t.checked, tr(t.checked ? 'app.set.cuts3d.on' : 'app.set.cuts3d.off'));
      else if (t.name === 'dcBolts') setSetting('bolts', t.checked, tr(t.checked ? 'app.set.bolts.on' : 'app.set.bolts.off'));
    });
    // project templates (project-template.js): settings for this browser and the numbering of the open model, in one go
    const applyTemplate = async (tpl, name) => {
      const prev = ST.settings, next = readSettings({ ...settingsWith(ST.settings, tpl), scheme: tpl.numbering?.scheme || null, rules: tpl.numbering?.rules || null }), m = ST.model, at = m.version;
      const own = await ST.askChange({ setup: setupWith(m.state, tpl, next) }, { nextSettings: next });   // issued sheets that would change: all, or only the others
      if (!own) return;
      if (ST.model !== m || m.version !== at) { print(tr('drule.moved')); return; }   // a colleague's edit came in while it was asked
      ST.settings = next; persistSettings(); applySteel(); applyBolts(); syncCorner();
      if (ST.tool !== 'select') renderProps();
      syncSettingsForm();
      listsFollow(prev);
      const plan = planNumbering(m.state, ST.built, ST.marks, tpl.numbering?.rules ? { rules: tpl.numbering.rules } : { scheme: tpl.numbering?.scheme || null });   // kept marks stay as they are (mark-plan.js)
      edit(tr('ptpl.undo', { name }), (tx) => { applyPlan(tx, plan); makeChange(tx, own); });
      syncSettingsForm();
      print(tr('ptpl.applied', { name }) + (plan.stay ? ' ' + tr('mrule.stay', { n: plan.stay }) : ''));
    };
    settingsDlg.addEventListener('click', async (e) => {
      const b = e.target.closest?.('[data-ptpl-apply], [data-ptpl-import], [data-ptpl-export]');
      if (!b) return;
      if (b.hasAttribute('data-ptpl-apply')) { const id = setEl('dcPtpl')?.value || 'default', tpl = builtinTemplate(id); if (tpl) applyTemplate(tpl, tr('ptpl.name.' + id)); return; }
      if (b.hasAttribute('data-ptpl-export')) { if (await download(tr('ptpl.file') + '.json', JSON.stringify(templateOf(ST.inForce, ST.model.state.numbering, tr('ptpl.file'), ST.model.state.sheetSetup), null, 2) + '\n', 'application/json')) print(tr('ptpl.exported')); return; }
      let files;
      try { files = await fileHost.openFile({ types: [{ description: 'DetailCraft project templates', extensions: ['.json'] }] }); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }   // i18n-ignore: a file type label
      if (!files?.[0]) return;
      let tpl = null;
      try { const j = JSON.parse(await files[0].text()); if (badRules(j?.numbering?.rules)) { print(tr('mrule.bad.template', { file: files[0].name })); return; } tpl = cleanTemplate(j); } catch { tpl = null; }
      if (!tpl) { print(tr('ptpl.bad', { file: files[0].name })); return; }
      applyTemplate(tpl, tpl.name || files[0].name);
    });
    settingsDlg.addEventListener('cc-settings-reset', () => { const prev = ST.settings; ST.settings = freshSettings(); persistSettings(); applySteel(); applyBolts(); syncLook(); syncCorner(); if (!prev.genericWalls) { gwall.applyShown(); renderBar(); } if (ST.tool !== 'select') renderProps(); syncSettingsForm(); listsFollow(prev); ST.titleForm?.render(); });
    // the shared dialog has no "open" event of its own: watch its open attribute and fill the fields each time
    new MutationObserver(() => { if (settingsDlg.open) reloadSettings(); }).observe(settingsDlg, { attributes: true, attributeFilter: ['open'] });
    ST.logoForm = mountLogo({ dlg: settingsDlg, print: (s) => print(s) });
    ST.sheetSetup = mountSheetSetup({ dlg: settingsDlg, settings: () => ST.inForce, take: takeSettings, mine: () => !ST.setupIn || ST.setupIn === ST.model, blocks: () => ST.titles?.options() || [], download: (...a) => download(...a), print: (s) => print(s) });
  }
  window.addEventListener('storage', (e) => {
    if (e.key === SET_KEY || e.key === LOGO_KEY) reloadSettings();
    if (e.key === CLIP_KEY || e.key === null) renderBar();
  });
  applySteel();
  if (ST.view) { ST.view.showBolts = ST.settings.bolts; ST.view.connBoxes.on = ST.settings.connBoxes; ST.view.genericOn = ST.settings.genericWalls; ST.view.trueCuts.on = ST.settings.cuts3d; ST.view.lasso = ST.settings.dragSel === 'lasso'; syncLook(); }
  syncSettingsForm();

  // ---- model → parts → marks; then redraw ----
  const buildCache = {}, coverCache = new Map();
  ST.buildVer = -1;
  function madeOf(state, dirty) {
    const built = build(state, { cache: buildCache, dirty });
    return { built, marks: markParts(built, markOpts(state)) };
  }
  function recompute() {
    // 0.11 PERF.36: an edit runs only the connections it touched; the model says which chunks changed since the last build
    const m = ST.model, made = m.made && m.made.v === m.version ? m.made : madeOf(m.state, m.dirtySince?.(ST.buildVer) ?? null);
    m.made = null;
    ST.built = made.built; ST.marks = made.marks;
    ST.built.covers = coversMade(ST.model.state, ST.built, { cache: coverCache });   // the sheets on this steel (cover/cover-build.js)
    ST.buildVer = ST.model.version;
    ST.marks.footingPits = pocketForms(ST.built.footings);
    ST.marks.footingMark = markFootings(ST.model.state.footings, { ...markOpts(ST.model.state), pits: ST.marks.footingPits });
    ST.rcb = rcBuild(ST.model.state);   // 0.9 RC.1: concrete elements, their bars and checks; loose bars read from a file
    ST.built.rc = ST.rcb;
    ST.schedule = mergeSchedule(bendingSchedule(ST.model.state.footings, barWays(ST.model.state)), ST.rcb);   // one bending schedule over the whole structure
  }
  ST.late = lateProblems({ ST, renderReport: () => renderReport(), rcProblems, dcInterfaces, constructSteps, onState: (on) => { for (const n of root.querySelectorAll('[data-late-note]')) n.hidden = !on; window.ccProblems?.checking?.(on ? tr('problems.checking') : ''); } });
  function refresh() {
    for (const n of [...hiddenPhases]) if (!ST.model.state.phases.some((p) => p.n === n)) hiddenPhases.delete(n);
    if (!ST.model.state.phases.some((p) => p.n === ST.curPhase)) ST.curPhase = ST.model.state.phases[0]?.n || 1;
    ST.hidden.prune(ST.model.state);
    if (ST.view) { ST.view.hiddenPhases = hiddenPhases; ST.view.off = ST.hidden.off; }
    if (ST.sel && !exists(ST.sel)) ST.sel = null;
    ST.multi = ST.multi.filter(exists);
    if (ST.multi.length === 1) { ST.sel = ST.multi[0]; ST.multi = []; }
    recompute();
    rcPlace.refreshed();   // a chain of walls whose last one was undone ends
    gwall.refreshed(); masonry.refreshed(); cover.refreshed();
    ST.prodUi?.paint();
    if (ST.view) { ST.view.setModel(ST.model.state, ST.built, ST.marks); ST.view.setSelection(litRefs()); ST.view.cornerMarks = plateUi.cornerMarks(); ST.view.cranes = ST.erection?.cranesForView() || []; ST.view.drawOverlay(); }   // FX.1098: the Erection tab's cranes in 3D
    announcePick();   // SC.5: a selection set without setSelection (a connection just added) and one that lost its object end here
    renderLeft();
    // while someone is typing or tabbing in the properties panel, redraw it once focus has settled
    if (ui.props.contains(ui.props.ownerDocument.activeElement)) setTimeout(renderProps, 0); else renderProps();   // ownerDocument: the panel may be in the panels window
    syncSpots();
    ST.analysis?.modelChanged();
    ST.late.start();   // the open tab and the Problems lists follow, once the edit is seen (late-problems.js)
    ST.takeOut?.changed(); ST.findBox?.later();   // what is typed in the selection box, against the model as it is now
    ST.idsUi?.changed();   // 0.7.1 71.25: re-check the IFC export against the IDS
    renderBar();
    ui.hint.hidden = ST.model.state.members.length > 0 || !!ST.model.state.backgrounds?.length || !!ST.model.state.refModels?.length || !!ST.model.state.pointClouds?.length || ST.model.state.footings.length > 0 || !!ST.model.state.genericWalls || !!ST.model.state.masonry || !!ST.model.state.covers || !!ST.model.state.rc?.elements.length || !!ST.model.state.rc?.loose.length || !!ST.model.state.rc?.placed?.length;
  }
  ST.model.on(refresh);
  ST.model.on(() => refreshAutosave());
  // The add-on host (add-on API 1.4, addons.js): the open model, for the Building regulations add-on. `model` is replaced when a file is opened.
  window.ccAddonModel = { current: () => ({ name: ST.model.state.name || '' }), read: (fn) => fn(ST.model) };
  const addonModelChanged = () => window.dispatchEvent(new CustomEvent('cc-addon-model-changed'));
  ST.model.on(addonModelChanged);
  ST.model.on(sessionLoaded);
  const exists = (r) => (r.kind === 'member' ? !!ST.model.member(r.id) : r.kind === 'conn' ? !!ST.model.connection(r.id) : r.kind === 'stair' ? !!ST.model.stair(r.id) : r.kind === 'picture' ? !!ST.model.picture(r.id) : r.kind === 'weld' ? !!handUi.record(r.id)
    : r.kind === 'gwall' ? !!ST.model.state.genericWalls?.some((x) => x.id === r.id) : r.kind === 'masonry' ? !!ST.model.state.masonry?.some((x) => x.id === r.id) : r.kind === 'cover' ? !!ST.model.state.covers?.some((x) => x.id === r.id) : r.kind === 'rc' ? !!ST.model.state.rc?.elements.some((x) => x.id === r.id) : r.kind === 'rcbar' ? !!ST.model.state.rc?.loose.some((x) => x.id === r.id) : r.kind === 'rchand' ? !!ST.model.state.rc?.placed?.some((x) => x.id === r.id) : !!ST.model.footing(r.id));

  /** One undo step; a refused edit is said in the status bar and nothing changes. */
  function edit(label, fn) {
    try { const r = ST.model.change(label, fn); return r === undefined ? true : r; }
    catch (err) { print(err.message || String(err)); renderProps(); return null; }
  }

  /** A model made in this browser (new, the sample, an import) starts with its sheets written the newer way (sheet-gen.js) and with the numbering of the last project template. */
  function withTemplateNumbering(m) {
    if (!m.state.issues?.length) m.state = { ...m.state, sheetSetup: newSetup(m.state.sheetSetup) };
    const sc = ST.settings.scheme, rules = ST.settings.rules, n = m.state.numbering;
    if ((sc || rules) && !n?.scheme && !n?.rules) m.state = { ...m.state, numbering: { ...(n || { perPhase: true }), ...(rules ? { rules } : { scheme: sc }) } };
    return m;
  }
  function setModel(m) {
    leaveSession(liveNow());   // confirmDiscard asked; one that began since ends too, while the model it is on is still here
    ST.model = m;
    undoHook.attach();
    ST.model.follow = follow; ST.model.makeNow = makeNow;   // sheet-anchor.js, send-guard.js
    ST.model.on(refresh);
    ST.model.on(() => refreshAutosave());
    ST.model.on(addonModelChanged); addonModelChanged();
    ST.model.on(sessionLoaded);
    ST.sel = null; ST.multi = []; ST.pending = null; ST.clashRes = null; ST.analysis?.fileOpened(); ST.refUi?.opened(); ST.rmUi?.opened(); ST.pcUi?.opened(); ST.clashFollow?.forget(); ST.prodUi?.opened(); ST.nestUi?.opened(); ST.compareUi?.forget(); ST.markRules?.opened(); ST.takeOut?.opened(); ST.followUi?.opened();
    ST.shellMount?.modelChanged();
    hiddenPhases.clear(); ST.hidden.clear(); ST.curPhase = ST.model.state.phases?.[0]?.n || 1; planesUi.reset(); gridsUi.reset(); snapUi.reset();
    ST.saveTarget = null;
    ST.docFile = null;
    if (ST.view) ST.view.fitted = false;
    syncViewSelects();
    ST.late.fresh();
    refresh();
    if (ST.view) setView(ST.viewMode);
  }

  // ---- toolbar ----
  for (const k of offeredKinds()) {   // the kinds of connection with a command of their own go in the Connect menu, in the order of every list (connectOrder)
    const order = connectOrder(), next = [...order.slice(order.indexOf(k.type) + 1), 'similar'].map((q) => ui.tools.querySelector(`[data-connect-menu] [data-act="${q}"], [data-connect-menu] [data-act="conn:${q}"]`)).find(Boolean);
    next?.before(el('button', { type: 'button', role: 'menuitem', dataset: { act: 'conn:' + k.type }, title: tr('app.btn.conn.' + k.type + '.title') }, tr('app.btn.conn.' + k.type)));
  }
  ui.tools.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const menu = b.closest('details.dc-menu');
    if (menu) menu.open = false;
    act(b.dataset.act);
  });
  // the More menu closes on a click anywhere else
  document.addEventListener('click', (e) => { for (const d of root.querySelectorAll('details.dc-menu[open]')) if (!d.contains(e.target)) d.open = false; });
  // on the controls themselves, not the bar: a workspace layout moves the 3D / Plan / Elevation picker into its info box (0.7 WS.13)
  root.querySelector('.dc-viewbar .dc-seg').addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) setView(v.dataset.view); });
  root.querySelector('.dc-viewbar [data-act="fit"]').addEventListener('click', () => ST.view?.fit());
  root.querySelector('.dc-sec [data-act="codes"]')?.addEventListener('click', () => act('codes'));
  root.querySelector('.dc-viewbar [data-act="connboxes"]')?.addEventListener('click', () => act('connboxes'));
  root.querySelector('.dc-viewbar [data-look-menu]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; e.currentTarget.open = false; act(b.dataset.act); });
  function act(a) {
    if (a.startsWith('tool:')) return setTool(a.slice(5));
    if (a.startsWith('conn:')) return addOffered(kindOfType(a.slice(5)));
    if (a.startsWith('gen:')) return openGen({ kind: a.slice(4) });   // one of the assistants, at its own form
    if (a.startsWith('look:')) { const [, what, look] = a.split(':'); setSetting(what === 'steel' ? 'lookSteel' : 'lookConcrete', cleanLook(look), tr('page.view.' + what + '-' + look)); renderBar(); return; }
    if (a.startsWith('plant:')) return openPlant({ kind: a.slice(6) });
    if (a === 'rc:wall' || a === 'rc:slab') return setTool(a.slice(3));   // drawn by clicking; by grid lines from the Concrete tab
    if (a.startsWith('rc:')) { setTool('select'); ST.reportTab = 'rc'; ST.rcUi.startAdd(a.slice(3)); renderReport(); (ui.report.querySelector('#dc-rc-add-x1') || ui.report).focus(); print(tr('rc.add.how', { kind: tr('rc.kind.' + a.slice(3)) })); return; }
    switch (a) {
      case 'new': return newModel();
      case 'close': return newModel(true);   // 0.12 FX.666 (m-1711): close = back to an empty model (asks about unsaved changes)
      case 'open': return pickAndOpen(openTypes());
      case 'import': return pickAndOpen(IFC_TYPES);
      case 'save': return saveModel();
      case 'save-older': return saveOlder();   // 0.11 DC.27
      case 'sample': return openSample();
      case 'sample-tank': return openSample('app.file.sample-tank', sampleTank);
      case 'connect-node': return nodeUi.start();
      case 'connboxes': { const on = !ST.settings.connBoxes; setSetting('connBoxes', on, tr(on ? 'conn.boxes.on' : 'conn.boxes.off')); ST.view?.connBoxes.show(on); renderBar(); return; }
      case 'cover:sheets': setTool('cover'); return;   // cover/cover-ui.js
      case 'cover:deck': cover.deck(); return;   // cover/deck-ui.js
      case 'cover:studs': ST.studUi.command(); return;   // cover/stud-ribs-ui.js
      case 'cover:stops': cover.decks.stops.command(); return;   // cover/stop-ui.js
      case 'cover:drain': cover.drain(); return;   // cover/drain-ui.js
      case 'cover:profile': cover.newProfile(); return;   // cover/shape-ui.js
      case 'codes': codesUi.open(); return;   // codes/codes-ui.js
      case 'gwall-show': gwall.setShown(!ST.settings.genericWalls); print(tr(ST.settings.genericWalls ? 'gwall.view.on' : 'gwall.view.off')); return;
      case 'endplates': return addEndPlates();
      case 'baseplate': return addBasePlate();
      case 'sheartabs': return addShearTabs();
      case 'clipangles': return addClipAngles();
      case 'splice': return addSplices();
      case 'moments': return addMoments();
      case 'weldflanges': return weldFlanges();
      case 'purlins': return addPurlins();
      case 'gusset': return addGussets();
      case 'tierod': return openTieRod({ ST, root, print, edit, refresh, selected, numIn });
      case 'slots': return cutSlots();
      case 'thruplates': return addThroughPlates();
      case 'tiefootings': return tieFootings();
      case 'boltlengths': return ST.boltLengths.open();   // bolt-change-ui.js
      case 'mitre': return addMitres();
      case 'similar': return applySimilar();
      case 'ownlist': return ownUi.list();   // the user's own connections (own-ui.js)
      case 'ownsave': return ownUi.save();
      case 'ownapart': return void ownUi.apart();
      case 'plant': { const g = ST.sel?.kind === 'member' ? ST.model.member(ST.sel.id)?.gen : null; return openPlant(g && !isGenTag(g) ? { id: g.slice(0, g.indexOf(':')) } : {}); }   // 0.13 FX.745: a rack member selected opens its rack
      case 'gen': { const g = ST.sel?.kind === 'member' ? ST.model.member(ST.sel.id)?.gen : null; return openGen(g && isGenTag(g) ? { id: g.slice(0, g.indexOf(':')) } : {}); }   // trusses, portal frames, spiral stairs: a member of one selected opens its form
      case 'undo': { const had = live(ST.model.state), l = ST.model.undo(), gone = l && had.find((x) => !live(ST.model.state).some((q) => q.id === x.id)); if (l || !ST.model.stepSaid) print(l ? tr('app.undo.done', { label: l }) + (gone ? ' ' + tr('send.undone', { send: saySending(gone) }) : '') : tr('app.undo.nothing')); return; }
      case 'redo': { const l = ST.model.redo(); if (l || !ST.model.stepSaid) print(l ? tr('app.redo.done', { label: l }) : tr('app.redo.nothing')); return; }
      case 'delete': return deleteSelection();
      case 'copy': return void copySelection();
      case 'cut': return cutSelection();
      case 'paste': return pasteNewest();   // D8.15: the copied area when it is newer than DetailCraft's clipboard
      case 'paste-in-place': return startPaste(true);
      case 'duplicate': return duplicate();
      case 'background': return void ST.refUi?.pick();   // a drawing laid under the model (ref-ui.js)
      case 'cloud': return void ST.pcUi?.pick();   // a laser scan beside the steel (pc-ui.js)
      case 'refmodel': return void ST.rmUi?.pick();   // another trade's 3D model beside the steel (rmod-ui.js)
      case 'my-objects': return ST.myObjects?.open();   // 0.12 PO.3
      case 'move': return setTool('move');   // the M key's command (Edit › More), so menu styles can place and remap it
      case 'select-all': return selectAll();
      case 'select-similar': return selectSimilar();
      case 'select-material': return selectSame('material');
      case 'select-phase': return selectSame('phase');
      case 'select-mark': return selectSame('mark');
      case 'lock': return lockSelection(true);   // lock.js
      case 'unlock': return lockSelection(false);
      case 'select-filter': return editUi.openFilter();   // edit-ui.js: trim, split, join, an array of holes, Select by properties
      case 'group': case 'ungroup': case 'group-add': case 'group-take': return groupsUi.act(a);
      case 'split': if (selected().some((r) => r.kind === 'masonry') && !selected().some((r) => r.kind === 'member')) return print(tr('mas.err.split')); if (oneGeneric()) return gwall.startCut(oneGeneric()); if (oneWall()) return rcPlace.startCut(oneWall()); if (rcPicked('beam') && !rcPicked('column') && !selected().some((r) => r.kind === 'member')) return print(tr('edit.err.split-rc-beam')); return editUi.focusForm(a);
      case 'trim': if (oneWall()) return rcPlace.startTrim(oneWall()); return editUi.focusForm(a);
      case 'profile': case 'rotate': case 'mirror': case 'array': return editUi.focusForm(a);
      case 'measure': return ST.rmUi.measure();
      case 'holes-array': return editUi.focusForm('holes');
      case 'join': return editUi.join();
      case 'show-selection': if (!focusRefs(ST.view, ST.model.state, selected(), { built: ST.built, extra: (r) => (r.kind === 'weld' ? handUi.anchor(r.id) : null) })) print(tr('app.show.none')); return;
      case 'isolate': case 'hide-selection': case 'show-all': case 'invert-shown': return hidePieces(a);
    case 'select-none': { const had = selected().length; setSelection([]); print(tr(had ? 'app.sel.none.done' : 'app.sel.none.already')); return; }
      case 'ifc': return exportIfc();
      case 'ids': return ST.idsUi?.open();   // 0.7.1 71.25
      case 'usd': return exportUsd();   // 0.7 XF.8 (session usd)
      case 'nc': return exportNc();
      case 'nc-check': return checkNc(ST.marks.partMark.get(selectedPart()?.id));   // nc-ui.js
      case 'cutdxf': return exportCutDxf();   // FX.852
      case 'nc-send': return sendNc();
      case 'markrules': return ST.markRules.open();   // mark-rules-ui.js
      case 'takeout': return ST.takeOut.open();   // scope-ui.js
      case 'bom': return exportBom();
      case 'xlsx': return exportXlsx();
      case 'weldreport': return ST.welds.openReport();   // weld-report-ui.js
      case 'sitebolts': return ST.siteBolts.open();   // site-bolts-ui.js
      case 'ownreports': return ST.ownReports.open();   // orep-ui.js
      case 'bending': return exportBending();
      case 'rc-mesh': return ST.rcUi.meshCsv();   // MW.407: the mesh list as CSV
      case 'rc-sheets': return ST.rcUi.openSheets(null);   // 0.9 RC.1: reinforcement shop drawings and bending sheets
      case 'grids': { const f = root.querySelector('[data-grid-form]'); f.closest('details').open = true; ST.workspace?.showModelPanel?.(); f.scrollIntoView({ block: 'nearest' }); f.querySelector('[data-gx]').focus(); return; }   // the grid lines, in the left panel
      case 'rc-tab': ST.reportTab = 'rc'; renderReport(); ui.report.focus(); print(tr('rc.tab.opened')); return;
      case 'shop': return openShop();
      case 'drawings': return openDrawings();
      case 'kiss': return exportKiss();
      case 'exchange': return void exchange('out');   // xch-ui.js: solids, SDNF and CIS/2 for other programs
      case 'bcf': ST.bcfUi.show(); ui.report.focus(); return;
      case 'production': ST.prodUi.show('status'); ui.report.focus(); print(tr('prod.opened')); return;
      case 'send': ST.prodUi.show('sent'); ST.prodUi.send(); return;   // send-ui.js
      case 'pnest': ST.nestUi.show(); ui.report.focus(); print(tr('pnest.opened')); return;
      case 'loads': ST.prodUi.show('loads'); ui.report.focus(); print(tr('prod.opened')); return;
      case 'weldlist': ST.reportTab = 'welds'; renderReport(); ui.report.focus(); print(tr('weld.tab.opened')); return;   // MW.659
      case 'report': ST.reportTab = 'phases'; renderReport(); ui.report.focus(); print(tr('rep.opened')); return;
      case 'fit': return ST.view?.fit();
    }
  }
  const NODE_ACTS = new Set(['endplates', 'sheartabs', 'clipangles', 'moments', 'weldflanges', 'splice', 'gusset', 'purlins', 'baseplate']);   // the page's own commands of Connect that conn-nodes.js answers for
  function renderBar() {
    const btn = (a) => ui.tools.querySelector('[data-act="' + a + '"]');
    // the Edit buttons and their twins in the More menu: disabled with the reason in the title
    const setEdit = (a, on, title, why) => { for (const b of ui.tools.querySelectorAll('[data-act="' + a + '"]')) { b.disabled = !on; b.title = on ? title : tr('app.bar.why', { title, why }); } };
    const lastLabel = (stack) => stack[stack.length - 1]?.label || '';
    setEdit('undo', ST.model.canUndo, ST.model.canUndo ? tr('app.bar.undo.label', { label: lastLabel(ST.model.undoStack) }) : tr('app.bar.undo'), tr('app.bar.undo.why'));
    setEdit('redo', ST.model.canRedo, ST.model.canRedo ? tr('app.bar.redo.label', { label: lastLabel(ST.model.redoStack) }) : tr('app.bar.redo'), tr('app.bar.redo.why'));
    const picked = selected(), copyable = picked.some((r) => r.kind !== 'conn' && r.kind !== 'picture');
    const needCopy = tr(picked.length ? 'app.bar.copy.why.conn' : 'app.bar.copy.why.none');
    setEdit('copy', copyable, tr('app.bar.copy'), needCopy);
    setEdit('cut', copyable, tr('app.bar.cut'), needCopy);
    setEdit('duplicate', copyable, tr('app.bar.duplicate'), needCopy);
    const movable = canMove(picked);
    setEdit('move', movable, tr('app.bar.move'), needCopy);
    setEdit('delete', picked.length > 0, tr('app.bar.delete'), tr('app.bar.delete.why'));
    const canPaste = !!ST.clip || clipStored();
    setEdit('paste', canPaste || !!storedArea(), tr('app.bar.paste'), tr('app.bar.paste.why'));
    setEdit('paste-in-place', canPaste, tr('app.bar.paste-in-place'), tr('app.bar.paste.why'));
    const any = ST.model.state.members.length + ST.model.state.footings.length > 0;
    setEdit('select-similar', picked.some((r) => r.kind === 'member' || r.kind === 'conn'), tr('app.bar.select-similar'), tr('app.bar.select-similar.why'));
    setEdit('select-filter', ST.model.state.members.length > 0, tr('app.bar.select-filter'), tr('app.bar.select-filter.why'));
    for (const w of ['material', 'phase', 'mark']) setEdit('select-' + w, picked.some((r) => r.kind === 'member'), tr('app.bar.select-' + w), tr('app.bar.select-same.why'));
    const st = ST.model.state, content = any || st.stairs.length + st.connections.length > 0 || !!st.rc?.elements.length || !!st.rc?.loose.length || !!st.rc?.placed?.length || !!st.genericWalls || !!st.masonry || !!st.covers;
    setEdit('select-all', content || !!st.pictures?.length, tr('app.bar.select-all'), tr('app.bar.select-all.why'));
    for (const b of ui.tools.querySelectorAll('[data-act]')) {
      const a = b.dataset.act;
      if (a === 'new' || a === 'close') b.disabled = !content && !ST.model.dirty;
      else if (['save', 'ifc', 'nc', 'nc-check', 'cutdxf', 'bom', 'xlsx', 'bending', 'drawings', 'kiss', 'fit'].includes(a)) b.disabled = !content;
      else if (a === 'nc-send') { b.hidden = !machinesReady(); b.disabled = !content; }
    }
    const lk = picked.filter((r) => r.kind === 'member').map((r) => ST.model.member(r.id)).filter(Boolean);
    for (const a of ['trim', 'split', 'holes-array']) setEdit(a, lk.length > 0 || (a !== 'holes-array' && !!oneWall()) || (a === 'split' && (rcPicked('column') || rcPicked('beam') || !!oneGeneric())), a === 'trim' && oneWall() ? tr('rc.draw.trim.go') : tr('app.bar.' + a), tr('app.bar.members.why'));
    setEdit('profile', picked.length > 1 ? lk.some(takesProfile) : lk.some((m) => m.type !== 'plate'), tr('page.edit.profile.title'), tr('app.bar.members.why'));
    for (const a of ['rotate', 'mirror', 'array']) setEdit(a, movable, tr('page.edit.' + a + '.title'), needCopy);
    setEdit('join', lk.length > 1, tr('app.bar.join'), tr('app.bar.join.why'));
    setEdit('lock', lk.some((m) => !m.locked), tr('app.bar.lock'), tr('app.bar.lock.why'));
    setEdit('unlock', lk.some((m) => m.locked || ST.model.member(m.attach)?.locked), tr('app.bar.unlock'), tr('app.bar.unlock.why'));
    setEdit('show-selection', picked.length > 0 && !!ST.view, tr('app.bar.show-selection'), tr('app.bar.delete.why'));
    setEdit('select-none', picked.length > 0, tr('app.bar.select-none'), tr('app.bar.select-none.why'));
    groupsUi.bar(setEdit); groupsUi.list();
    btn('endplates').disabled = !(ST.sel?.kind === 'member' && ST.model.member(ST.sel.id)?.type === 'beam');
    btn('baseplate').disabled = !(ST.sel?.kind === 'member' && ST.model.member(ST.sel.id)?.type === 'column');
    btn('sheartabs').disabled = btn('endplates').disabled;
    btn('clipangles').disabled = btn('moments').disabled = btn('endplates').disabled;
    btn('purlins').disabled = !picked.some((r) => r.kind === 'member' && ST.model.member(r.id)?.type === 'beam');
    btn('gusset').disabled = !picked.some((r) => r.kind === 'member' && ST.model.member(r.id)?.type === 'brace');
    btn('splice').disabled = !picked.some((r) => r.kind === 'member' && ['beam', 'column'].includes(ST.model.member(r.id)?.type));
    btn('mitre').disabled = picked.filter((r) => r.kind === 'member').length < 2 && !(ST.sel?.kind === 'conn' && ST.model.connection(ST.sel.id)?.type === 'mitre');
    btn('similar').disabled = !(ST.sel?.kind === 'conn');
    // what does not go with the selected members is off: told by the joints they have (conn-nodes.js)
    { const can = nodeUi.can(), told = nodeUi.tells(), plate = lk.some((m) => m.type === 'plate');
      for (const b of ui.tools.querySelectorAll('[data-act]')) {
        const a = b.dataset.act, cmd = a.startsWith('conn:') ? a.slice(5) : a; if (!(a.startsWith('conn:') || NODE_ACTS.has(a))) continue;
        b.dataset.title ??= b.title; const why = can && !plate && !can.has(cmd) && !told.has(cmd);
        if (can && !why && ST.multi.length && NODE_ACTS.has(a) && a !== 'baseplate') b.disabled = false;
        if (a.startsWith('conn:')) b.disabled = !!why; else if (why) b.disabled = true;
        b.title = why ? tr('app.bar.why', { title: b.dataset.title, why: tr('conn.nodes.why') }) : b.dataset.title;
      }
      const box = root.querySelector('[data-act="connboxes"]'); if (box) box.setAttribute('aria-pressed', String(ST.settings.connBoxes)); }
    for (const b of root.querySelectorAll('.dc-viewbar [data-look-menu] [data-act]')) {
      const a = b.dataset.act; if (a.startsWith('look:')) { const [, what, look] = a.split(':'); b.setAttribute('aria-pressed', String(ST.settings[what === 'steel' ? 'lookSteel' : 'lookConcrete'] === look)); continue; }
      if (a === 'gwall-show') { b.setAttribute('aria-pressed', String(ST.settings.genericWalls)); continue; }
      const some = a === 'isolate' || a === 'hide-selection', on = !!ST.view && (some ? picked.length > 0 : ST.hidden.size > 0); b.dataset.title ??= b.title; b.disabled = !on; b.title = on ? b.dataset.title : tr('app.bar.why', { title: b.dataset.title, why: tr(some ? 'app.bar.delete.why' : 'app.hide.why.none') });
    }
    { const own = ownUi.can(); btn('ownsave').disabled = !own.save; btn('ownapart').disabled = !own.apart; }
    const part = selectedPart();
    btn('shop').disabled = !ST.built.parts.length;   // no selection needed: the dialog holds every part mark
    for (const b of ui.tools.querySelectorAll('[data-act^="tool:"]')) b.setAttribute('aria-pressed', String(b.dataset.act === 'tool:' + ST.tool));
    for (const k of ['wall', 'slab']) btn('rc:' + k)?.setAttribute('aria-pressed', String(ST.tool === k));
    const steel = ST.built.parts.reduce((s, p) => s + p.weight, 0), bars = ST.schedule.rows.reduce((s, r) => s + r.totalWeight, 0);
    ui.counts.textContent = tr('app.bar.counts', { parts: tr('app.count.parts', { n: ST.built.parts.length }), bolts: tr('app.count.bolts', { n: ST.built.bolts.length }), steel: kg(steel) }) + (bars ? ' ' + tr('app.bar.counts.rebar', { rebar: kg(bars) }) : '');
    if (ST.hidden.size) { const s = picked.filter((r) => ST.hidden.has(refKey(r))).length; ui.counts.textContent += ' · ' + tr(s ? 'app.hide.count.sel' : 'app.hide.count', { n: ST.hidden.count, s }); }   // a list can still select what is not seen
    window.ccSetDocTitle ? window.ccSetDocTitle(ST.model.state.name, ST.model.dirty) : (document.title = (ST.model.dirty ? '• ' : '') + ST.model.state.name + ' — DetailCraft | CadCraft');   // 2026-11-09: the shell's one title pattern
    ST.workspace?.refresh();
  }

  /** What the view shows as selected: the wall being divided or trimmed too, which is not selected while that tool is in hand. */
  function litRefs() { return rcPlace.inHand() || gwall.inHand() || cover.inHand() || selected(); }

  /** The id of the concrete wall selected, when it is the only thing selected. */
  function rcPicked(kind) { return selected().some((r) => r.kind === 'rc' && ST.model.state.rc?.elements.find((x) => x.id === r.id)?.kind === kind); }
  function oneWall() { const p = selected(), e = p.length === 1 && p[0].kind === 'rc' && ST.model.state.rc?.elements.find((x) => x.id === p[0].id); return e && e.kind === 'wall' ? e.id : null; }

  function oneGeneric() { const p = selected(); return p.length === 1 && p[0].kind === 'gwall' ? p[0].id : null; }

  function setTool(t) {
    ST.pickMember = null;   // edit-ui.js: no longer waiting for a click on a member
    if (t === 'move' || t === 'split') {
      ST.moveRefs = selected().filter((r) => (t === 'split' ? r.kind === 'member' : r.kind !== 'conn'));
      if (!ST.moveRefs.length) { print(tr('xf.none')); return; }
    } else ST.moveRefs = null;
    const was = selected();
    if (t === 'stair') ST.railOn = was.filter((r) => r.kind === 'member').map((r) => r.id);   // rail-dlg-ui.js: beams a railing may stand on
    if (t !== 'move') ST.moveCopy = false;
    ST.tool = t;
    ST.pending = null;
    ST.pasteClip = t === 'paste' ? currentClip(true) : null;
    if (t === 'paste' && !ST.pasteClip) ST.tool = t = 'select';
    if (ST.view) { ST.view.placing = t !== 'select'; ST.view.boxSelect = t === 'select'; ST.view.rubberFrom = null; ST.view.ghost = ST.pasteClip ? clipSegments(ST.pasteClip) : null; ST.view.updateHover(); }
    ui.stage.classList.toggle('is-placing', t !== 'select');
    plateUi.toolStarted(t);
    barUi.toolStarted(t);   // MW.1513
    if (t !== 'select') ST.sel = null, ST.multi = [], ST.view?.setSelection(ST.moveRefs || []);
    handUi.toolStarted(t, was);
    rcPlace.toolStarted(t); gwall.toolStarted(t); masonry.toolStarted(t); cover.toolStarted(t);   // after it: it lets go of what picks parts
    planesUi.toolStarted(t); snapUi.toolStarted(t); if (ST.view) ST.view.updateHover();
    ST.refUi?.toolStarted(t); ST.rmUi?.toolStarted(t); ST.pcUi?.toolStarted(t);
    renderBar();
    renderProps();
    if (t === 'move') { print(tr('xf.move.from')); return; }
    if (t === 'split') { print(tr('edit.pick.point')); return; }
    if (t === 'select') { print(tr('tool.select.how')); return; }
    if (t === 'handweld') { print(handUi.say()); return; }
    if (t === 'wpick' || t === 'wface') return;   // work-plane-ui.js says it
    if (t === 'background' || t === 'refmodel' || t === 'cloud') return;   // ref-ui.js, rmod-ui.js say what they wait for
    if (t === 'bar') return;   // MW.1513: bar-ui.js says how
    if (t === 'gwall') { gwall.started(); return; }
    if (t === 'mwall' || t === 'mtie') { masonry.started(); return; }
    if (t === 'cover' || t === 'coverdeck' || t === 'coveropen' || t === 'covercut' || t === 'coverdrain') { cover.started(); return; }
    const how = ['beam', 'brace', 'plate', 'column', 'footing', 'stair', 'select', 'paste', 'shape', 'taper', 'bolt', 'weld', 'wall', 'slab', 'opening', 'wallcut', 'walltrim', 'gwallcut'].includes(t) ? (t === 'wall' && rcPlace.how()) || tr(t === 'slab' && opts.slab.shape === 'points' ? 'rc.draw.how.points' : 'app.tool.how.' + t) : '';
    print(how || ''); if (t === 'walltrim' || t === 'slab') told();
  }

  // ---- views ----
  function syncViewSelects() {
    const s = ST.model.state;
    const lv = ui.vlevel.value, gv = ui.vgrid.value;
    ui.vlevel.replaceChildren(...s.levels.map((l) => el('option', { value: l.name }, l.name)));
    ui.vgrid.replaceChildren(...planesUi.lines().map((g) => el('optgroup', { label: g.group }, ...g.items.map(([value, label]) => el('option', { value }, label)))));
    { const l = s.levels.find((q) => q.name === lv) || (ST.view && ST.viewMode === 'plan' && s.levels.find((q) => q.z === ST.view.modeOpts.level?.z)); if (l) ui.vlevel.value = l.name; }   // one named anew is known by its height
    const there = [...ui.vgrid.options].some((o) => o.value === gv); if (there) ui.vgrid.value = gv;
    syncDepth();
    { const n = -(s.sheetSetup?.north || 0) * Math.PI / 180; if (ST.viewCube && ST.northShown !== n) ST.viewCube.setNorth(ST.northShown = n); }   // true north, after any change of the model: an edit, an undo, a colleague's, another file
    if (ST.view && ST.viewMode === 'elevation') { const E = planesUi.elevationOf(ui.vgrid.value); if (!there || (E && (E.grid ? ST.view.modeOpts.grid && ST.view.modeOpts.grid.at !== E.grid.at : JSON.stringify(E.plane) !== JSON.stringify(ST.view.modeOpts.plane)))) setView('elevation'); }   // its line was moved, or is gone
    if (ST.view && ST.viewMode === 'plan' && ST.view.modeOpts.level) { const l = s.levels.find((q) => q.name === ui.vlevel.value); if (l && l.z !== ST.view.modeOpts.level.z) setView('plan'); }   // its level was
  }
  /** DC.132: the depth box of the elevation shown, and the cut of the 3D elevation when the depth changed (an edit, an undo, a file). */
  function syncDepth() {
    const s = ST.model.state, E = planesUi.elevationOf(ui.vgrid.value), d = E ? E.depth : elevDepthOf(s, null);
    if (ui.vdepth.ownerDocument.activeElement !== ui.vdepth) { ui.vdepth.value = E?.own ? String(E.own) : ''; ui.vdepth.placeholder = String(elevDepthOf(s, null)); }
    if (ST.view && ST.viewMode === 'elevation' && E && ST.view.modeOpts.depth !== d) ST.view.setDepth(d);
  }
  function setView(mode) {
    ST.viewMode = mode;
    for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-checked', String(b.dataset.view === mode));
    ui.vlevel.hidden = mode !== 'plan';
    ui.vgrid.hidden = mode !== 'elevation';
    ui.vdepthBox.hidden = mode !== 'elevation';   // DC.132
    const level = ST.model.state.levels.find((l) => l.name === ui.vlevel.value) || ST.model.state.levels[ST.model.state.levels.length - 1];
    if (mode === 'elevation' && !ui.vgrid.value && ui.vgrid.options.length) ui.vgrid.selectedIndex = 0;
    const E = planesUi.elevationOf(ui.vgrid.value);   // a lettered line, or any other plane (work-plane-ui.js)
    if (mode === 'plan' && level) ui.vlevel.value = level.name;
    ST.view?.setMode(mode, { level, grid: E?.grid || null, plane: E?.plane || null, depth: E ? E.depth : elevDepthOf(ST.model.state, null), key: mode === 'elevation' ? planesUi.keyOf(ui.vgrid.value) : '' });   // DC.132: the elevation's own depth
    ST.workspace?.refresh();
  }
  ui.vlevel.addEventListener('change', () => setView('plan'));
  /** A depth box's text as a number: '' = none (null), a calculation allowed, anything unreadable = NaN (the edit then says so). */
  const depthIn = (txt) => { const x = String(txt).trim(); if (x === '') return null; const r = readNum(x); return r.ok ? r.value : NaN; };
  ui.vgrid.addEventListener('change', () => { ui.vdepth.value = ''; syncDepth(); setView('elevation'); });
  // DC.132: this elevation's depth, typed in the view bar (empty = the project default); one undo step
  ui.vdepth.addEventListener('change', () => {
    const E = planesUi.elevationOf(ui.vgrid.value), txt = ui.vdepth.value.trim(); if (!E) return;
    if (!E.setDepth) { try { planesUi.setOwnDepth(depthIn(txt)); } catch (err) { print(err.message); } setView('elevation'); return; }
    if (edit(tr('app.undo.elevdepth'), (tx) => { E.setDepth(tx, depthIn(txt)); })) print(tr('app.elevdepth.done'));
    else syncDepth();
  });

  // ---- selection ----
  function select(ref) {
    if (ST.tool !== 'select') return;
    setSelection(ref && exists(ref) ? [ref] : []);
    if (ST.sel) print(describeRef(ST.sel));
  }
  /** Any number of refs (missing ones and repeats dropped): one → sel, several → multi. */
  function setSelection(refs) {
    ST.pickMember = null;
    const seen = new Set(), list = [];
    for (const r of refs) { if (!r || !exists(r) || seen.has(refKey(r))) continue; seen.add(refKey(r)); list.push(r); }
    if (list.length <= 1) { ST.sel = list[0] || null; ST.multi = []; } else { ST.sel = null; ST.multi = list; }
    ST.view?.setSelection(selected());
    if (ST.view) { ST.view.cornerMarks = plateUi.cornerMarks(); handUi.redraw(); }   // FX.852: a shaped plate's corner numbers
    renderProps();
    renderBar();
    for (const fn of selListeners) { try { fn(); } catch (e) { /* a listener must not stop the selection */ } }
    if (ST.reportTab === 'analysis') renderReport();   // 0.6 LC.4: the Analysis tab loads the selected members
  }
  /** A click in the view: plain = select that; Shift/Ctrl/Cmd = add it or take it away. */
  function pick(ref, e) {
    if (ST.tool !== 'select' || editUi.picked(ref)) return;
    if (!(e && (e.shiftKey || e.ctrlKey || e.metaKey))) { const take = groupsUi.click(ref, !!e?.altKey); if (take.length > 1) { setSelection(take); print(groupsUi.say(take) || tr('app.sel.many', { n: take.length })); } else select(ref); if (ref?.tab) openPlaced(ref.tab, ref.rec); return; }   // MW.1506: a click on a notch or a bracket opens its record
    if (!ref) return;
    const next = groupsUi.toggle(ref, !!e.altKey);   // a piece of a group brings all of it (groups-ui.js)
    setSelection(next);
    print(next.length === 1 ? describeRef(next[0]) : groupsUi.say(next) || tr('app.sel.many', { n: next.length }));
  }
  const refKey = (r) => r.kind + ':' + r.id;
  /** The boxes a window is tried on, kept until the next build or until other phases are shown. */
  let windowItems = null;
  function itemsNow() {
    const key = [...hiddenPhases].sort().join() + '|' + ST.hidden.version + '|' + ST.settings.genericWalls;
    if (windowItems?.built !== ST.built || windowItems.key !== key) windowItems = { built: ST.built, key, list: selectionItems(ST.model.state, ST.built, hiddenPhases, ST.offNow()) };
    return windowItems.list;
  }
  /** MW.1506: the tab of a placed detail, at its record. */
  function openPlaced(tab, id) {
    ST.reportTab = tab; renderReport();
    ui.report.querySelector(`[data-${tab === 'dapped' ? 'dapped-on' : 'corbel-on'}="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' });
  }
  /** A selection window let go in the view: what it takes (winsel.js), added with Shift. */
  function windowPicked(w) {
    if (ST.tool !== 'select' || !ST.view || !ST.built) return;
    const got = groupsUi.whole(windowSelect(itemsNow(), (p) => ST.view.project(p), w.path, w.mode, ST.view.cutPlanes()));
    const kind = w.mode === 'fence' ? 'fence' : w.mode === 'crossing' ? 'crossing' : 'window';
    if (!got.length) { if (!w.add) setSelection([]); print(tr('sel.' + kind + '.none')); return; }
    const next = w.add ? [...selected(), ...got] : got;
    setSelection(next);
    print(tr('sel.' + kind + '.got', { n: got.length }) + (w.add ? ' ' + tr('sel.total', { n: selected().length }) : ''));
  }
  function selectAll() {
    if (ST.tool !== 'select') setTool('select');
    const s = ST.model.state;
    const off = ST.offNow(), inPhase = (x) => !hiddenPhases.has(x.phase || 1), vis = (kind) => (x) => inPhase(x) && !off?.(kind + ':' + x.id);
    const mem = s.members.filter(vis('member')), foot = s.footings.filter(vis('footing')), phaseOf = hiddenPhases.size ? connPhases(s) : null, conns = s.connections.filter((c) => (!phaseOf || !hiddenPhases.has(phaseOf(c))) && !off?.('conn:' + c.id)), sts = (s.stairs || []).filter(vis('stair'));
    const rcs = (s.rc?.elements || []).filter(vis('rc')), bars = (s.rc?.loose || []).filter((x) => !off?.('rcbar:' + x.id)), hand = (s.rc?.placed || []).filter(vis('rchand')), pics = s.pictures || [], walls = (s.genericWalls || []).filter(vis('gwall')), blocks = (s.masonry || []).filter(vis('masonry')), sheets = (s.covers || []).filter(vis('cover'));   // loose bars and pictures are in no phase: always shown
    const refs = [...mem.map((m) => ({ kind: 'member', id: m.id })), ...conns.map((c) => ({ kind: 'conn', id: c.id })), ...foot.map((f) => ({ kind: 'footing', id: f.id })), ...sts.map((x) => ({ kind: 'stair', id: x.id })),
      ...rcs.map((x) => ({ kind: 'rc', id: x.id })), ...bars.map((x) => ({ kind: 'rcbar', id: x.id })), ...hand.map((x) => ({ kind: 'rchand', id: x.id })), ...pics.map((x) => ({ kind: 'picture', id: x.id })), ...walls.map((x) => ({ kind: 'gwall', id: x.id })), ...blocks.map((x) => ({ kind: 'masonry', id: x.id })), ...sheets.map((x) => ({ kind: 'cover', id: x.id }))];
    if (!refs.length) { print(ST.hidden.size ? tr('app.hide.allhidden') : hiddenPhases.size ? tr('phase.all.hidden') : tr('app.sel.all.empty')); return; }
    setSelection(refs);
    print(tr('app.sel.all.done', { what: countText({ members: mem.length, connections: conns.length, footings: foot.length, stairs: sts.length, rc: rcs.length, rcbars: bars.length, hand: hand.length, pictures: pics.length, generic: walls.length, masonry: blocks.length, covers: sheets.length }) }) + hiddenNote());
  }
  /** lock.js: locks the selected members (and what is welded to them), or unlocks them and the assemblies they are welded into. */
  function lockSelection(on) {
    const ms = selected().filter((r) => r.kind === 'member').map((r) => ST.model.member(r.id)).filter(Boolean);
    const ids = [...new Set(ms.flatMap((m) => (on ? [m.id] : [m.id, ...(m.attach && ST.model.member(m.attach)?.locked ? [m.attach] : [])])))];
    if (!ids.length) return print(tr('app.lock.none'));
    const n = edit(tr(on ? 'app.undo.lock' : 'app.undo.unlock'), (tx) => tx.setLocked(ids, on));
    if (n !== null) print(tr(on ? 'app.lock.done' : 'app.unlock.done', { n }));
  }
  /** What a Select similar or Select same command found: selects it and says what it was. Nothing in the phases shown: the selection stays. */
  function takeLike(got, none, done) {
    if (!got) { print(tr(none)); return; }
    const refs = [...got.members.map((m) => ({ kind: 'member', id: m.id })), ...(got.connections || []).map((c) => ({ kind: 'conn', id: c.id }))];
    if (!refs.length) { print(tr('app.sel.like.hidden')); return; }
    setSelection(refs);
    print(done(countText({ members: got.members.length, connections: got.connections?.length || 0 })));
  }
  const hiddenNote = () => (hiddenPhases.size ? ' ' + tr('phase.all.note') : '') + (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '');
  function selectSimilar() {
    if (ST.tool !== 'select') setTool('select');
    takeLike(similarRefs(ST.model.state, selected(), hiddenPhases, ST.hidden.off), 'app.sel.similar.none', (what) => tr('app.sel.similar.done', { what }) + hiddenNote());
  }
  /** what = 'material', 'phase' (the whole phase, shown or not, but not what is hidden piece by piece) or 'mark' (the assembly mark). */
  function selectSame(what) {
    if (ST.tool !== 'select') setTool('select');
    const got = sameRefs(ST.model.state, selected(), what, ST.marks, hiddenPhases, ST.hidden.off);
    const none = selected().some((r) => r.kind === 'member') ? 'app.sel.like.unmarked' : 'app.sel.same.none';   // a member that could not be built has no mark
    takeLike(got, none, (n) => tr('app.sel.same.done', { what: n, by: got.by.map((v) => (what === 'phase' ? phaseName(v) : v)).join(', ') }) + (what === 'phase' ? (ST.hidden.size ? ' ' + tr('app.hide.leftout') : '') : hiddenNote()));
  }
  function describeRef(r) {
    if (r.kind === 'member') { const m = ST.model.member(r.id); const mk = ST.marks.partMark.get(r.id); return mk ? tr('app.ref.member.marked', { type: typeName(m.type), profile: m.profile, part: mk, asm: ST.marks.asmMark.get(ST.marks.asmOf.get(r.id) || r.id) || '' }) : tr('app.ref.member', { type: typeName(m.type), profile: m.profile }); }
    if (r.kind === 'conn') { const c = ST.model.connection(r.id); return tr('app.ref.' + connKind(c), { id: c.id }); }
    if (r.kind === 'stair') { const x = ST.model.stair(r.id); if (x.gen === 3) return tr('stair.rl.own.ref', { mark: stairName(ST.model.state, x), len: mm(Math.round(x.pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - x.pts[i][0], p[1] - x.pts[i][1]), 0))) }); return tr('app.ref.stair', { mark: x.gen > 1 ? stairName(ST.model.state, x) : ST.marks.asmMark.get(r.id + '.' + mainKey(x)) || '', rise: mm(riseOf(x)), width: mm(x.width) }); }
    if (r.kind === 'picture') { const p = ST.model.picture(r.id), [w, h] = pictureSizeMm(p); return tr('pic.ref', { name: p.name || tr('pic.unnamed'), w: mm(w), h: mm(h) }); }
    if (r.kind === 'rc') { const x = ST.model.state.rc.elements.find((q) => q.id === r.id), it = ST.rcb?.byId.get(r.id); return tr('rc.ref', { name: ST.rcb?.labels.get(r.id) || r.id, bars: it ? it.res.groups.reduce((a, g) => a + g.count, 0) : 0, n: it ? it.checks.filter((c) => c.status === 'fail').length : 0, kind: tr('rc.kind.' + x.kind) }); }
    if (r.kind === 'rchand') return barUi.describe(r.id);   // MW.1513
    if (r.kind === 'rcbar') { const b = ST.model.state.rc.loose.find((q) => q.id === r.id); return tr('rc.ref.loose', { bar: barLabel(b.bar, ST.settings.barNames), mark: b.mark || '—', host: b.host?.name || b.host?.cls || tr('rc.loose.nohost') }); }
    if (r.kind === 'weld') return handUi.describe(r.id);
    if (r.kind === 'gwall') return gwall.describe(r.id);
    if (r.kind === 'masonry') return masonry.describe(r.id);
    if (r.kind === 'cover') return cover.describe(r.id);
    const f = ST.model.footing(r.id); return tr('app.ref.footing', { mark: ST.marks.footingMark.get(f.id) || '', l: mm(f.L), b: mm(f.B), h: mm(f.H) });
  }
  function selectedPart() {
    if (!ST.sel) return null;
    if (ST.sel.kind === 'member') return ST.built.byId.get(ST.sel.id) || null;
    if (ST.sel.kind === 'conn') return ST.built.byId.get(ST.sel.id + '.plate') || null;
    return null;
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  /** A member type's name (beam, column, brace, plate), capitalized. */
  const typeName = (t) => (hasKey('app.type.' + t) ? tr('app.type.' + t) : cap(t));

  function deleteRefs(refs, label, whole = false) {
    const ok = edit(label, (tx) => removeRefs(tx, refs, whole));   // clipboard.js
    setSelection([]);
    return ok;
  }
  function deleteSelection() {
    const refs = selected();
    if (!refs.length) { print(tr('app.delete.none')); return; }
    const sheets = ST.model.state.covers ? cover.standOn(refs) : [], m = ST.model, v = m.version;   // sheets that would lose all they stand on
    if (!sheets.length) { deletePicked(refs); return; }
    cover.askGone(sheets).then((say) => { if (say !== 'cancel' && ST.model === m && m.version === v) deletePicked(say === 'delete' ? [...refs, ...sheets.map((id) => ({ kind: 'cover', id }))] : refs); });
  }
  function deletePicked(refs) {
    const r = refs[0];
    const label = refs.length > 1 ? tr('app.undo.delete.many', { n: refs.length }) : r.kind === 'member' ? tr('app.undo.delete.' + ST.model.member(r.id).type) : tr(r.kind === 'weld' ? 'hweld.undo.delete' : r.kind === 'conn' ? 'app.undo.delete.conn' : r.kind === 'picture' ? 'pic.undo.delete' : r.kind === 'rc' ? 'rc.undo.delete' : r.kind === 'rcbar' ? 'rc.undo.delete-bar' : r.kind === 'rchand' ? 'rc.hand.undo.delete' : r.kind === 'gwall' ? 'gwall.undo.delete' : r.kind === 'masonry' ? 'mas.undo.delete' : r.kind === 'cover' ? 'cover.undo.delete' : 'app.undo.delete.footing');
    const hostedOn = [...(ST.model.state.dappedEnds || []), ...(ST.model.state.corbels || [])].filter((x) => refs.some((q) => q.kind === 'rc' && q.id === x.host?.el)).length;   // MW.1506
    if (deleteRefs(refs, label)) print((refs.length > 1 ? tr('app.delete.done.many', { n: refs.length }) : tr('app.delete.done.one')) + (hostedOn ? ' ' + tr('rc.place.kept', { n: hostedOn }) : ''));
  }

  // ---- clipboard: this tab's copy in memory, and in localStorage so another tab can paste it ----
  ST.clip = null;
  ST.clipRaw = null;     // the last copy (checked by readClip) and the stored text it came from
  const { clipStored, currentClip, countText, copySelection, cutSelection, startPaste, storedArea, pasteNewest, pictureGhost, keyPasteArea, duplicate, pasteClipAt } = mountClipboard({
    ui, selected, print, edit, renderBar, setTool, setSelection, deleteRefs, mm,
    get clipRaw() { return ST.clipRaw; }, set clipRaw(v) { ST.clipRaw = v; },
    get clip() { return ST.clip; }, set clip(v) { ST.clip = v; },
    get model() { return ST.model; },
    get built() { return ST.built; },
    get settings() { return ST.settings; },
    get tool() { return ST.tool; },
    get viewMode() { return ST.viewMode; },
  });

  // 0.12 PO.3: My objects. "Place as a picture" puts the object's plan drawing on a level as a reference picture at the object's own size (one undo step).
  ST.myObjects = mountMyObjects({ app: 'detailcraft', t: tr, status: print, uses: [{ id: 'picture', label: tr('myobj.use.picture'), title: tr('myobj.use.picture.title'), run: async (card, io) => {
    const item = await io.item();
    const r = objectPicture(item);
    if (!r) throw new Error(tr('myobj.use.noplan'));
    const s = ST.model.state, lv = (ST.viewMode === 'plan' && s.levels.find((l) => l.name === ui.vlevel.value)) || s.levels[0] || { name: '', z: 0 };
    const mid = (g) => (g.length ? (g[0].at + g[g.length - 1].at) / 2 : 0);
    const pic = cleanPicture({ name: card.name, px: r.px, mmPerPx: r.mmPerPx, x: mid(s.grids.x), y: mid(s.grids.y), z: lv.z, opacity: 1, size: 'real', hash: srcHash(r.src) });
    if (!pic) throw new Error(tr('myobj.use.noplan'));
    const hash = ST.model.pictureSrcs.put(r.src);
    const id = edit(tr('myobj.use.undo'), (tx) => tx.addPicture({ ...pic, hash }));
    if (!id) return '';
    io.close(); setSelection([{ kind: 'picture', id }]);
    return tr('myobj.use.done', { name: card.name, w: mm(r.widthMm), h: mm(r.heightMm), level: lv.name });
  } }] });
  const { finish, addThroughPlates, tieFootings, weldFlanges, cutSlots, addEndPlates, addShearTabs, addClipAngles, addMoments, addPurlins, addSplices, addGussets, addMitres, addBasePlate, addOffered, applySimilar } = mountConnAdd({
    ST, selected, print, refresh, edit,
    get openMitre() { return openMitre; },
  });
  const { openMitre } = mountMitre({
    print, refresh, edit, numIn, textIn, restoreFocus, root, r1,
    get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    get model() { return ST.model; },
    get marks() { return ST.marks; },
    get sel() { return ST.sel; }, set sel(v) { ST.sel = v; },
    get multi() { return ST.multi; }, set multi(v) { ST.multi = v; },
  });

  const nodeUi = mountConnNodes({ solved, ST, print, edit, selected, finish, openMitre, openConn: (id) => openConn(id, null), typeName: (k) => typeName(k), panel: () => ui.props });

  // ---- left panel ----
  /** MW.659: the spot weld marks of the 3D view follow the model and the shown phases. */
  function syncSpots() { ST.welds?.changed(); ST.siteBolts?.changed(); if (ST.view && ST.welds) { ST.view.spotWelds = ST.welds.marksFor(hiddenPhases, ST.hidden.off); ST.view.edgeWelds = ST.welds.linesFor(hiddenPhases, ST.hidden.off); handUi.redraw(); } }
  let gridsShown = null, levelsShown = [];   // what the two forms were filled with: others may change the model while someone writes in them
  function fillGrids(s) {
    gridsShown = structuredClone(s.grids);
    ui.gx.value = s.grids.x.map((g) => g.label).join(' '); ui.gxs.value = spacingsOf(s.grids.x);
    ui.gy.value = s.grids.y.map((g) => g.label).join(' '); ui.gys.value = spacingsOf(s.grids.y);
  }
  /** What is said after a form was applied that others had changed meanwhile. */
  const formSaid = (key, r) => [tr(key), ...['kept', 'over'].filter((k) => r[k].length).map((k) => tr('app.form.' + k, { list: r[k].join(', ') }))].join(' ');
  function renderLeft() {
    const s = ST.model.state;
    const focused = ui.name.ownerDocument.activeElement;   // the panel's own document: it may be in the panels window
    if (focused !== ui.name) ui.name.value = s.name;
    ST.titleForm?.render();
    const inGrid = ui.gridForm.contains(focused);
    if (!inGrid) fillGrids(s);
    if (!ui.edepthForm.contains(focused)) renderDepths(s);   // DC.132
    if (!ui.levelForm.contains(focused)) renderLevels(s.levels);
    if (!ui.phases.contains(focused)) renderPhases();
    planesUi.refresh(); gridsUi.render();
    syncViewSelects();
    ST.profileEdit?.render();
    ui.customList.replaceChildren(...s.profiles.map((p) => el('li', {}, el('span', { className: 'dc-ellip' }, p.name + ' · ' + kindName(p.kind)),
      isKept(p) ? el('span', { className: 'dc-muted' }, tr('app.mine.kept'))
        : el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { if (keepProfile(p)) { print(tr('app.mine.added', { name: p.name })); refresh(); } } }, tr('app.mine.keep')), ST.profileEdit?.row(p))));
    ui.myList.replaceChildren(...ST.mine.map((p) => el('li', {}, el('span', { className: 'dc-ellip' }, p.name + ' · ' + kindName(p.kind)),
      el('span', { className: 'dc-row' },
        s.profiles.some((x) => x.name.toUpperCase() === p.name.toUpperCase()) ? '' : el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { if (edit(tr('app.undo.add-profile', { name: p.name }), (tx) => tx.addProfile(p))) print(tr('app.mine.used', { name: p.name })); } }, tr('app.mine.use')),
        el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => { ST.mine = ST.mine.filter((x) => x !== p); if (writeMine()) { print(tr('app.mine.removed', { name: p.name })); refresh(); } } }, tr('app.mine.remove'))))));
    if (!ST.mine.length) ui.myList.append(el('li', { className: 'dc-muted' }, tr('app.mine.none')));
    ui.marks.replaceChildren(...ST.marks.parts.map((p) => el('li', {},
      el('button', { type: 'button', onclick: () => { setTool('select'); select(refForPart(p.ids[0])); }, title: tr('app.marks.select-first', { mark: p.mark }) },
        el('span', { className: 'dc-mk' }, p.mark), el('span', { className: 'dc-ellip' }, p.profile + ' x ' + mm(p.length))),
      el('span', { className: 'dc-muted' }, '× ' + p.count))));
    if (!ST.marks.parts.length) ui.marks.append(el('li', { className: 'dc-muted' }, tr('app.marks.none')));
  }
  const kindName = (k) => { const key = ({ I: 'app.kind.i', C: 'app.kind.c', L: 'app.kind.l', RHS: 'app.kind.rhs', CHS: 'app.kind.chs', FLAT: 'app.kind.flat', PL: 'app.kind.pl', T: 'app.kind.t', LC: 'app.kind.lc', Z: 'app.kind.z' })[k]; return key ? tr(key) : k; };
  const refForPart = (pid) => { const p = ST.built.byId.get(pid); return p?.member ? { kind: 'member', id: p.member } : p?.conn ? { kind: 'conn', id: p.conn } : null; };

  // ---- phases (D13) ----
  const phaseName = (n) => ST.model.state.phases.find((p) => p.n === n)?.name || tr('phase.default', { n });
  const phaseOptions = () => ST.model.state.phases.map((p) => [String(p.n), phaseName(p.n)]);
  function renderPhases() {
    const s = ST.model.state;
    const list = el('ul', { className: 'dc-phases' }, ...s.phases.map((p) => {
      const show = el('input', { type: 'checkbox', checked: !hiddenPhases.has(p.n), 'aria-label': tr('phase.show', { phase: phaseName(p.n) }), dataset: { phaseShow: String(p.n) } });
      show.addEventListener('change', () => setPhaseShown(p.n, show.checked));
      const name = el('input', { type: 'text', className: 'dc-input', value: p.name, placeholder: tr('phase.default', { n: p.n }), maxLength: 40, 'aria-label': tr('phase.name', { n: p.n }), dataset: { phaseName: String(p.n) } });
      name.addEventListener('change', () => edit(tr('phase.undo.rename'), (tx) => tx.renamePhase(p.n, name.value)));
      const del = el('button', { type: 'button', className: 'shell-x', 'aria-label': tr('phase.remove', { phase: phaseName(p.n) }), title: tr('phase.remove', { phase: phaseName(p.n) }), dataset: { phaseRemove: String(p.n) }, onclick: () => { if (edit(tr('phase.undo.remove'), (tx) => tx.removePhase(p.n))) print(tr('phase.removed', { phase: phaseName(p.n) })); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }));
      return el('li', { className: hiddenPhases.has(p.n) ? 'is-hidden' : '' }, show, el('span', { className: 'dc-mk' }, String(p.n)), name, el('span', { className: 'dc-muted' }, tr('phase.count', { n: phaseCount(s, p.n) })), del);
    }));
    const add = el('button', { type: 'button', className: 'dc-linkbtn', dataset: { phaseAdd: '' }, onclick: () => { const n = edit(tr('phase.undo.add'), (tx) => tx.addPhase()); if (n) { ST.curPhase = n; renderPhases(); print(tr('phase.added', { phase: phaseName(n) })); } } }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' }), ' ', tr('phase.add'));
    const cur = selectIn(phaseOptions(), String(ST.curPhase), (v) => { ST.curPhase = Number(v); print(tr('phase.current.set', { phase: phaseName(ST.curPhase) })); }, { id: 'dc-phase-cur' });
    cur.dataset.phaseCurrent = '';
    const per = el('input', { type: 'checkbox', id: 'dc-phase-per', checked: s.numbering?.perPhase !== false, dataset: { phasePer: '' } });
    per.addEventListener('change', () => { if (edit(tr('phase.undo.numbering'), (tx) => tx.setNumbering({ perPhase: per.checked }))) print(tr(per.checked ? 'phase.per.on' : 'phase.per.off')); });
    ui.phases.replaceChildren(list, el('div', { className: 'dc-row' }, add),
      el('div', { className: 'dc-props' }, ...field(tr('phase.current'), cur), ...field(tr('phase.per'), per)),
      el('p', { className: 'dc-note' }, tr('phase.per.hint')));
  }
  function setPhaseShown(n, on) {
    if (on) hiddenPhases.delete(n); else hiddenPhases.add(n);
    if (ST.view) { ST.view.setModel(ST.model.state, ST.built, ST.marks); }
    // what is hidden cannot stay selected
    const phaseOf = refPhases(ST.model.state); setSelection(selected().filter((r) => !hiddenPhases.has(phaseOf(r))));
    ST.findBox?.refresh();
    renderPhases();
    syncSpots();
    print(tr(on ? 'phase.shown' : 'phase.hidden', { phase: phaseName(n) }));
  }
  /** These pieces are shown or put out of sight, with what goes with them (groups-ui.js); shown, the phases they are in are shown too. */
  function showPieces(refs, on) {
    if (!ST.view) return; const H = ST.hidden, s = ST.model.state;
    if (on) { const phaseOf = refPhases(s); for (const r of refs) hiddenPhases.delete(phaseOf(r)); if (H.size) H.show(s, refs); } else H.hide(s, refs);
    ST.view.off = H.off; ST.view.setModel(s, ST.built, ST.marks);
    const cur = selected(), left = cur.filter((r) => !H.has(refKey(r))); if (left.length < cur.length) setSelection(left); else renderBar();
    renderPhases(); ST.findBox?.refresh(); syncSpots();
  }
  /** Isolate, hide, show all, invert (view-hidden.js). Only how the model is looked at changes: no undo step. */
  function hidePieces(a) {
    if (!ST.view) return; const H = ST.hidden, s = ST.model.state, picked = selected(), phases = hiddenPhases.size ? ' ' + tr('app.hide.phases') : '';
    if ((a === 'isolate' || a === 'hide-selection') && !picked.length) { print(tr('app.show.none')); return; }
    if ((a === 'show-all' || a === 'invert-shown') && !H.size) { print(tr('app.hide.all') + phases); return; }
    let say; if (a === 'show-all') { H.clear(); say = tr('app.hide.all') + phases; } else {
      const n = a === 'isolate' ? H.isolate(s, picked) : a === 'invert-shown' ? H.invert(s) : H.hide(s, picked); if (n === null) { print(tr('app.hide.nothing')); return; }
      const lost = a === 'isolate' && phases && picked.some((r) => hiddenPhases.has(refPhases(s)(r)));
      say = (a === 'isolate' && !n ? tr('app.hide.whole') : tr(a === 'isolate' ? 'app.hide.isolated' : a === 'invert-shown' ? 'app.hide.inverted' : 'app.hide.hidden', { n })) + (lost ? phases : '');
    }
    ST.view.off = H.off; ST.view.setModel(s, ST.built, ST.marks);
    const left = picked.filter((r) => !H.has(refKey(r))); if (left.length < picked.length) setSelection(left);   // what is hidden cannot stay selected
    if (ST.moveRefs?.some((r) => H.has(refKey(r)))) setTool('select');   // nothing is moved or split unseen
    ST.findBox?.refresh(); syncSpots(); renderBar(); print(say);
  }
  /** Phase select for the properties panel: puts refs (members, footings, stairs, concrete elements) in a phase, one undo step. */
  function phaseField(refs, value) {
    const own = phasedRefs(refs);
    const s2 = selectIn(phaseOptions(), value ? String(value) : '', (v) => {
      if (!v) return;
      const n = Number(v);
      if (edit(tr('phase.undo.set'), (tx) => tx.setPhaseOf(own, n))) print(tr('phase.set', { what: whatText(countKinds(own)), phase: phaseName(n) }));
    }, { id: 'dc-phase-of' });
    if (!value) { s2.prepend(el('option', { value: '', className: 'dc-varies' }, tr('many.varies'))); s2.value = ''; s2.classList.add('dc-varies'); }
    s2.dataset.phaseOf = '';
    return field(tr('phase.prop'), s2);
  }

  /** DC.132: the default elevation depth and one box per grid line (its own elevation's depth; empty = the default). */
  function renderDepths(s) {
    ui.edepth.value = ui.edepth.dataset.was = s.elevDepth ? String(s.elevDepth) : '';
    ui.edepth.placeholder = String(elevDepthOf(null, null));
    const row = (axis, g, label = g.label, grid = '') => el('li', {},
      el('label', { for: 'dc-ed-' + grid + axis + g.label }, tr('app.view.grid', { label })),
      el('input', { type: 'text', inputMode: 'decimal', id: 'dc-ed-' + grid + axis + g.label, className: 'dc-input', value: g.depth ? String(g.depth) : '', placeholder: String(elevDepthOf(s, null)), autocomplete: 'off', dataset: { was: g.depth ? String(g.depth) : '', edAxis: axis, edLabel: g.label, ...(grid ? { edGrid: grid } : {}) } }));
    ui.edepthList.replaceChildren(...s.grids.y.map((g) => row('y', g)), ...s.grids.x.map((g) => row('x', g)), ...straightLines(s).filter((l) => l.grid).map((l) => row(l.axis, l, l.say, l.grid)));
  }
  ui.edepthForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rows = [...ui.edepthList.querySelectorAll('[data-ed-axis]')].filter((i) => i.value !== i.dataset.was).map((i) => ({ axis: i.dataset.edAxis, label: i.dataset.edLabel, grid: i.dataset.edGrid || '', v: depthIn(i.value) }));
    const def = depthIn(ui.edepth.value), own = ui.edepth.value !== ui.edepth.dataset.was;   // only what was changed in the form: others may have set the rest meanwhile
    if (edit(tr('app.undo.elevdepth'), (tx) => { if (own) tx.setElevDepth(def); for (const r of rows) tx.setGridDepth(r.axis, r.label, r.v, r.grid); })) print(tr('app.elevdepth.done'));
    renderDepths(ST.model.state);
  });
  function renderLevels(levels) {
    levelsShown = levels.map((l) => ({ key: l.name, val: l.z }));
    ui.levels.replaceChildren(...levels.map((l, i) => { const li = levelRow(l.name, l.z, i); li.dataset.was = l.name; return li; }));
  }
  function levelRow(name, z, i) {
    const li = el('li', {},
      el('input', { type: 'text', className: 'dc-input', value: name, 'aria-label': tr('app.levels.name'), maxLength: 40, dataset: { lname: '' } }),
      el('input', { type: 'number', className: 'dc-input', value: String(z), step: 'any', 'aria-label': tr('app.levels.z'), dataset: { lz: '' } }),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.levels.remove', { n: i + 1 }), 'aria-label': tr('app.levels.remove', { n: i + 1 }), onclick: () => { li.remove(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
    return li;
  }
  ui.levelAdd.addEventListener('click', () => {
    const zs = [...ui.levels.querySelectorAll('[data-lz]')].map((i) => Number(i.value) || 0);
    const z = zs.length ? Math.max(...zs) + 4000 : 0;
    const row = levelRow(tr('app.levels.default', { n: zs.length + 1 }), z, zs.length);
    ui.levels.append(row);
    row.querySelector('input').focus();
  });
  // a level or a line with steel on it: is the steel to go with it? (follow-lines-ui.js)
  ui.levelForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const typed = [...ui.levels.children].map((li) => ({ key: li.querySelector('[data-lname]').value.trim(), val: li.querySelector('[data-lz]').value, was: li.dataset.was })), shown = levelsShown; let said;
    const make = () => {
      const now = ST.model.state.levels.map((l) => ({ key: l.name, val: l.z })), wasOf = new Map(typed.map((r) => [r.key, r.was])); said = { kept: [], over: [] };
      let rows = typed.map((r) => ({ name: r.key, z: r.val, was: r.was }));
      if (JSON.stringify(now) !== JSON.stringify(shown)) { said = mergeRows(shown, typed.map((r) => ({ ...r, val: Number(r.val) })), now); rows = said.rows.map((r) => ({ name: r.key, z: r.val, was: wasOf.has(r.key) ? wasOf.get(r.key) : r.key })); }
      return { change: (tx) => tx.setLevels(rows), shifts: levelShifts(ST.model.state, rows) };
    };
    const res = await ST.followUi.run({ undo: tr('app.undo.levels'), what: 'levels', make }); if (!res) return;   // cancelled or refused: what was typed stays
    print([formSaid('app.levels.done', said), res.said].filter(Boolean).join(' ')); renderLevels(ST.model.state.levels);
  });
  ui.gridForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    let g, said; const shown = gridsShown;
    try { g = gridsFromSpacings(ui.gx.value, ui.gxs.value, ui.gy.value, ui.gys.value); }
    catch (err) { print(err.message); return; }
    // the form counts from the first line, which need not be at 0 in the model
    const make = () => {
      const now = ST.model.state.grids, { x, y, ...rest } = gridForm(shown || now, g, now), two = [[x, 'model.grids.numbered'], [y, 'model.grids.lettered']].find(([l]) => new Set(l.map((q) => q.label)).size < l.length); if (two) throw new Error(tr('model.err.grid-labels', { which: tr(two[1]) })); said = rest;
      return { ...gridShifts(ST.model.state, '', { x, y }), get shifts() { return this.list; }, change: (tx) => tx.setGrids({ x, y }) };
    };
    try { make(); } catch (err) { print(err.message); return; }
    const res = await ST.followUi.run({ undo: tr('app.undo.grids'), what: 'grid', make }); if (!res) return;
    if (said.kept.length || said.over.length) fillGrids(ST.model.state); else gridsShown = structuredClone(ST.model.state.grids);
    print([formSaid('app.grids.done', said), res.said].filter(Boolean).join(' ')); if (ST.view) { ST.view.fitted = false; ST.view.fit(); }
  });
  ui.name.addEventListener('change', () => edit(tr('app.undo.rename-model'), (tx) => tx.setName(ui.name.value)));
  ST.titleForm = mountTitleFields({ after: ui.name.closest('section'), model: () => ST.model, edit, labels: () => ST.settings.titleLabels, setLabels: (v) => setSetting('titleLabels', v) });

  // custom profiles
  function renderProfileDims() {
    const kind = ui.pkind.value;
    ui.pdims.replaceChildren(...CUSTOM_KINDS[kind].flatMap((k) => {
      const id = 'dc-pd-' + k;
      return [el('label', { for: id }, tr(DIM_BOX[k])), el('input', { type: 'number', id, className: 'dc-input', min: '0', step: 'any', dataset: { pdim: k }, ...(k === 'lipA' ? { value: '90' } : {}) })];
    }));
  }
  ui.pkind.addEventListener('change', renderProfileDims);
  renderProfileDims();
  ui.profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = { name: ui.pname.value, kind: ui.pkind.value };
    for (const i of ui.pdims.querySelectorAll('[data-pdim]')) p[i.dataset.pdim] = i.value === '' ? NaN : Number(i.value);
    if (ST.profileEdit.save(p)) return;
    if (edit(tr('app.undo.add-profile', { name: p.name }), (tx) => tx.addProfile(p))) {
      const name = p.name.trim();
      print(tr('app.profile.added', { name }) + (ui.pkeep.checked && keepProfile(p) ? ' ' + tr('app.mine.added', { name }) : ''));
      ui.pname.value = ''; refresh();
    }
  });
  ST.profileEdit = mountProfileEdit({ ui, model: () => ST.model, edit, print, renderDims: renderProfileDims, redraw: () => renderLeft(), kept: isKept, keep: keepProfile, select: (refs) => { setTool('select'); setSelection(refs); },
    tools: () => [...['beam', 'column', 'brace'].map((k) => [opts[k], { profile: STEEL[ST.settings.steel][k][0] }]), [opts.stair, STAIR_DEFAULTS], [opts.steelStair, genDefaults()]] });

  // ---- properties panel ----

  function renderProps() { (ST.drawProps ||= afterTyping(ui.props, drawProps))(); }
  function drawProps() {
    ST.fid = 0;
    const body = [];
    if (ST.tool === 'paste') { ui.propsH.textContent = tr('app.props.paste'); body.push(...pasteOptions(), ...snapUi.block()); }
    else if (ST.tool === 'move') { ui.propsH.textContent = tr('xf.move.title'); body.push(el('p', { className: 'dc-note' }, tr('xf.move.help')), el('label', { className: 'dc-tick' }, el('input', { type: 'checkbox', id: 'dc-move-copy', checked: !!ST.moveCopy, onchange: (e) => { ST.moveCopy = e.target.checked; } }), ' ' + tr('xf.copy')), ...snapUi.block()); }
    else if (ST.tool === 'split') { ui.propsH.textContent = tr('edit.split.sub'); body.push(el('p', { className: 'dc-note' }, tr('edit.pick.point')), ...snapUi.block()); }
    else if (ST.tool !== 'select') { ui.propsH.textContent = tr('app.props.place.' + ST.tool); const o = toolOptions(), at = ['beam', 'column', 'brace', 'plate', 'taper', 'wall', 'slab', 'gwall', 'mwall', 'cover', 'coverdeck'].includes(ST.tool) ? 1 : o.length; body.push(...o.slice(0, at), ...snapUi.block(), ...o.slice(at)); }
    else if (ST.multi.length) { ui.propsH.textContent = tr('app.props.selected', { n: ST.multi.length }); const [sums, ...more] = multiProps(); body.push(sums, ...nodeUi.block(ST.multi.filter((r) => r.kind === 'member').map((r) => r.id)), ...more, ...(ST.multi.every((r) => r.kind === 'member') ? stairDlg.beamsBlock(ST.multi.map((r) => r.id)) : [])); }
    else if (ST.sel && Object.hasOwn(PROPS_BY_KIND, ST.sel.kind)) PROPS_BY_KIND[ST.sel.kind](body);   // 0.11 PERF.78: one entry per kind of selection, below
    else { ui.propsH.textContent = tr('app.props.model'); body.push(...modelSummary()); }
    if (ST.tool === 'select') ST.central?.reserveProps?.(selected(), body);   // reserve-ui.js
    if (ST.tool === 'select') body.unshift(...groupsUi.block(selected()));
    if (ST.tool === 'select' && ST.reportTab === 'autopilot') body.unshift(...(ST.autopilot?.views.card() || []));   // the node chosen in "Connect all"
    const pdoc = ui.props.ownerDocument;   // the panel may be in the panels window
    const focusedId = pdoc.activeElement && ui.props.contains(pdoc.activeElement) ? pdoc.activeElement.id : null;
    const focusedRow = pdoc.activeElement && ui.props.contains(pdoc.activeElement) ? pdoc.activeElement.getAttribute('data-pg-row') : null;   // a property grid row (0.8)
    ui.props.replaceChildren(...body);   // field ids are numbered in order (fid reset below), so focus comes back to the same field
    if (focusedRow) [...ui.props.querySelectorAll('[data-pg-row]')].find((e) => e.getAttribute('data-pg-row') === focusedRow)?.focus();
    else if (focusedId) pdoc.getElementById(focusedId)?.focus();
  }

  ST.fid = 0;
  /** A labeled field row pair for a .dc-props grid. */
  function field(label, input) { if (!input.id) input.id = 'dc-f' + (++ST.fid); return [el('label', { for: input.id }, label), input]; }
  // a number box reads arithmetic too (0.6 DF.3, numtext.js: 2*450, 4500/3) and keeps to o.min and o.max, o.count: a whole number (num-box.js): a text box, refusals say where they went wrong
  function numIn(value, onSet, o = {}) { return numBox(print, value, onSet, o); }
  function textIn(value, onSet, o = {}) {
    const i = el('input', { type: 'text', className: 'dc-input', value: value ?? '', maxLength: o.max || 40, id: o.id, autocomplete: 'off' });
    i.addEventListener('change', () => onSet(i.value));
    return i;
  }
  function selectIn(options, value, onSet, o = {}) {
    const s = el('select', { className: 'dc-select', id: o.id });
    for (const opt of options) {
      if (opt.group) s.append(el('optgroup', { label: opt.group }, ...opt.items.map(([v, l]) => el('option', { value: v }, l))));
      else s.append(el('option', { value: opt[0] }, opt[1]));
    }
    s.value = value;
    if (s.value !== value && value) { s.prepend(el('option', { value }, value)); s.value = value; }
    s.addEventListener('change', () => onSet(s.value));
    return s;
  }
  const { profileOptions, materialOptions, positionOptions, toolOptions, addByGridForm, pasteOptions, multiProps, gridTurn } = mountToolOptions({
    rcPlace, gwall, masonry, cover, plateUi, freeUi, barUi, handUi, planesUi, ST, opts, print, act, placeAt, placeLine, deleteSelection, pasteClipAt, phaseField, renderProps, field, numIn, selectIn, deepAssign,
    get footingForm() { return footingForm; },
    get stairForm() { return stairForm; },
    get ROW_START() { return ROW_START; },
    get manyEditor() { return manyEditor; }, get ownBlock() { return ownUi.props.block; },
    get templateBlock() { return templateBlock; },
    get xfBlock() { return xfBlock; }, get concreteBlock() { return editUi.concreteBlock; },
    get mm() { return mm; },
    get kg() { return kg; },
  });

  const { ROW_START, manyEditor } = mountManyProps({
    ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, positionOptions, renderProps: () => renderProps(),
  });

  const { xfBlock, runXf, whatText, staysText, notesText } = mountXf({
    print: (msg, all) => print(msg, all, true), edit: (...x) => { const r = edit(...x); if (r === null) told(); return r; }, setTool, setSelection, field, numIn, selectIn, ROW_START, mm, editBlock: (refs) => editUi.editBlock(refs), awaitMember: (ids, fn) => editUi.awaitMember(ids, fn), marks: () => ST.marks, startMove: (copy) => { ST.moveCopy = copy; setTool('move'); },
    get model() { return ST.model; },
    get built() { return ST.built; },
    get settings() { return ST.settings; },
  });

  function solved() { return solvedNow(ST.analysis?.result, ST.model); }   // the forces of the analysis, while they are those of the model
  const connRules = mountConnRules({ solved, ST, print, edit, root, renderProps: () => renderProps(), setSelection: (refs) => setSelection(refs), makeRule: (id) => ST.autopilot.views.fromConn(id), editRule: (id) => ST.autopilot.views.editRule(id) });   // another profile, and the rules for the connections
  const codesUi = mountCodes({ ST, root, edit, print, ask: (o) => ask(o), restoreFocus: () => restoreFocus(), mayEdit: () => { const C = ST.central; return !C?.active || (!!C.rights?.includes('detail') && !C.phases && !C.kinds && !C.zones); }, problems: (s) => build(s).problems.length });
  const editUi = mountEdit({ connRules, ST, print, edit, setTool, setSelection, selected, field, numIn, selectIn, ROW_START, mm, root, restoreFocus, hiddenPhases, typeName, phaseName, profileOptions });
  const groupsUi = mountGroups({ ST, root, box: ui.groups, print, edit, act, selected, setSelection, setTool, hiddenPhases, showPieces, field, describe: describeRef });
  const findBox = ST.findBox = mountFindBox({ ST, stage: root.querySelector('[data-stage]'), selected, setSelection, setTool, print, hiddenPhases });
  selListeners.add(() => findBox.picked());

  const { openGen } = mountGen({ ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, root, restoreFocus, download, safeName, selected });
  const { openPlant } = mountPlant({ ST, print, edit, field, numIn, textIn, selectIn, profileOptions, materialOptions, root, restoreFocus });   // 0.13 FX.745
  const { memberProps } = mountMemberProps({
    connRules,
    plateUi, get openPlant() { return openPlant; }, get openGen() { return openGen; }, renderProps,
    nodesBlock: (ids) => nodeUi.block(ids), nodeCan: () => nodeUi.can(),
    ST, print, edit, deleteSelection, addEndPlates, addShearTabs, addClipAngles, addBasePlate, phaseField, field, numIn, textIn, selectIn, profileOptions, materialOptions, positionOptions, ROW_START, xfBlock,
    get openShop() { return openShop; },
    get r1() { return r1; },
    get kg() { return kg; },
  });

  const ownUi = mountOwnUi({ ST, print, edit, ask: (o) => ask(o), root, restoreFocus: () => restoreFocus(), selected, setSelection, field, selectIn, materialOptions, profileOptions, download: (...a) => download(...a), fileHost: () => fileHost });
  if (ST.view) mountViewMenu({
    canvas: ui.canvas, root,
    pickAt: (e) => { if (ST.tool !== 'select') return; const r = ui.canvas.getBoundingClientRect(), hit = ST.view.pickRef({ x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height })?.ref; if (hit && !selected().some((x) => refKey(x) === refKey(hit))) pick(hit, null); },
    items: () => {
      if (ST.tool !== 'select') return [];
      const own = ownUi.can(), some = selected().length > 0, on = (a) => !ui.tools.querySelector('[data-act="' + a + '"]')?.disabled, item = (id, key, run, off) => ({ id, label: tr(key), run, off });
      return [item('ownlist', 'page.tool.ownlist', () => ownUi.list()), ...(own.from ? [item('ownfrom', own.apart ? 'own.menu.change' : 'own.from', () => ownUi.from())] : [item('ownsave', 'page.tool.ownsave', () => ownUi.save(), !own.save)]), ...(own.apart ? [item('ownapart', 'page.tool.ownapart', () => void ownUi.apart())] : []), ...(own.from ? [item('similar', 'page.tool.similar', () => act('similar'))] : []), null,
        ...['copy', 'paste', 'duplicate', 'move'].map((a) => item(a, 'page.edit.' + a, () => act(a), !on(a))), null, item('show-selection', 'page.edit.show-selection', () => act('show-selection'), !some), item('isolate', 'page.view.isolate', () => act('isolate'), !some), item('hide-selection', 'page.view.hide', () => act('hide-selection'), !some), ...(ST.hidden.size ? [item('invert-shown', 'page.view.invert', () => act('invert-shown')), item('show-all', 'page.view.showall', () => act('show-all'))] : []), item('select-similar', 'page.edit.select-similar', () => act('select-similar'), !on('select-similar')), item('delete', 'page.edit.delete', () => act('delete'), !some), ...(on('group') || on('ungroup') || on('group-add') || on('group-take') ? [null, ...[['group', 'grp.create'], ['ungroup', 'grp.dissolve'], ['group-add', 'grp.add'], ['group-take', 'grp.take']].filter(([a]) => on(a)).map(([a, k]) => item(a, k, () => act(a)))] : []), ...(ST.central?.reserveMenu?.(selected()) || [])];
    },
  });

  const { connProps, pictureProps, templateBlock } = mountConnProps({
    connRules,
    ownUi,
    ST, print, edit, ask: (o) => ask(o), deleteSelection, openMitre, applySimilar, renderProps, field, numIn, textIn, selectIn, awaitMember: (ids, fn) => editUi.awaitMember(ids, fn),
    get fileHost() { return fileHost; }, download: (...a) => download(...a), safeName: () => safeName(),
    get openShop() { return openShop; },
    get r1() { return r1; },
    get mm() { return mm; }, get refresh() { return refresh; },
  });

  const stairDlg = mountStairDlg({ ST, opts, print, edit, field, numIn, textIn, selectIn, materialOptions, root, restoreFocus, setTool, setSelection: (refs) => setSelection(refs), renderProps: () => renderProps(), download: (...a) => download(...a), safeName: () => safeName() });
  const { footingProps, footingForm, stairForm, stairProps } = mountFootingStair({
    stairDlg,
    opts, print, edit, deleteSelection, phaseField, renderProps, field, numIn, textIn, selectIn, materialOptions, addByGridForm, xfBlock, check, deepAssign, download, mm, r1,
    get built() { return ST.built; },
    get schedule() { return ST.schedule; },
    get settings() { return ST.settings; },
    get model() { return ST.model; },
    get safeName() { return safeName; },
    openFootingSheet: (id) => ST.rcUi.openSheets({ footing: id }),
  });
  function check(value, onSet) {
    const i = el('input', { type: 'checkbox', checked: !!value });
    i.addEventListener('change', () => onSet(i.checked));
    return i;
  }
  function deepAssign(o, patch) { for (const [k, v] of Object.entries(patch)) { if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(o[k], v); else o[k] = v; } }

  function modelSummary() {
    const s = ST.model.state;
    const steel = ST.built.parts.reduce((t, p) => t + p.weight, 0), bars = ST.schedule.rows.reduce((t, r) => t + r.totalWeight, 0);
    const dl = el('dl', { className: 'dc-props' });
    fillDl(dl, [[tr('app.k.members'), s.members.length], [tr('app.k.connections'), s.connections.length], [tr('app.k.footings'), s.footings.length], [tr('app.k.parts'), ST.built.parts.length], [tr('app.k.part-marks'), ST.marks.parts.length], [tr('app.k.assemblies'), ST.marks.assemblies.length], [tr('app.k.bolts-rods'), ST.built.bolts.length], [tr('app.k.steel'), tr('app.unit.kg', { v: kg(steel) })], [tr('app.k.rebar'), tr('app.unit.kg', { v: kg(bars) })], [tr('app.k.grids'), s.grids.x.length + ' × ' + s.grids.y.length + (s.moreGrids ? ' + ' + s.moreGrids.map((g) => g.name).join(', ') : '')], [tr('app.k.levels'), s.levels.length]]);
    for (const n of dl.querySelectorAll('dt')) n.className = 'k';
    for (const n of dl.querySelectorAll('dd')) n.className = 'v';
    const out = [dl, el('p', { className: 'dc-note' }, tr('app.model.note'))];
    // loose bolts from an IFC import (D11): they stay where they are; one click takes them all out
    const inForm = new Set((s.gens || []).flatMap((g) => Object.values(g.made.b).map((v) => v[0]))), loose = (s.bolts || []).filter((b) => !inForm.has(b.id)).map((b) => b.id), nb = loose.length;   // those of a form are its own
    if (nb) out.push(el('div', { className: 'dc-block' }, el('p', { className: 'dc-note' }, tr('app.bolts.loose', { n: nb })), ...(ST.jointsLeft?.model === ST.model ? [el('p', { className: 'dc-note', dataset: { jointsLeft: '' } }, tr('rec.left', { list: ST.jointsLeft.left.map((l) => tr('rec.why.' + l.why, { n: l.count })).join('; ') }))] : []),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { makeJoints: '' }, title: tr('rec.btn.title'), onclick: makeJoints }, tr('rec.btn')), el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', dataset: { removeBolts: '' }, onclick: () => { if (edit(tr('app.undo.bolts-remove'), (tx) => tx.removeBolts(loose))) print(tr('app.bolts.removed', { n: nb })); } }, tr('app.btn.bolts-remove')))));
    return out;
  }

  /** Loose plates, holes and bolts that are exactly what a connection would make become that connection (recognize.js): one undo step. */
  function makeJoints() {
    const own = new Set((ST.model.state.gens || []).flatMap((g) => Object.values(g.made.b).map((v) => v[0]))), r = recognizeJoints(own.size ? { ...ST.model.state, bolts: ST.model.state.bolts.filter((b) => !own.has(b.id)) } : ST.model.state, ST.built, ST.marks), n = r.found.length;
    ST.jointsLeft = r.left.length ? { model: ST.model, left: r.left } : null;
    if (!n) { print(tr('rec.none')); renderLeft(); return; }
    const by = new Map();
    for (const s of r.found) by.set(s.conn.type, (by.get(s.conn.type) || 0) + 1);
    if (edit(tr('rec.undo'), (tx) => applyJoints(tx, r))) print(tr('rec.done', { n, list: [...by].map(([k, c]) => c + ' × ' + tr('app.props.' + k).toLowerCase()).join(', ') }));
  }
  const { renderReport, table, tabs } = mountReportPanel({
    ST, ui, setTool, select, refForPart, nestPanel, root,
    get exportBom() { return exportBom; }, get exportMasonry() { return exportMasonry; },
    get clashPanel() { return clashPanel; },
    get exportReport() { return exportReport; },
    get exportXlsx() { return exportXlsx; },
    get exportCovers() { return exportCovers; },
    get exportReportPdf() { return exportReportPdf; },
    get exportBending() { return exportBending; },
    get kg() { return kg; },
    /** Keeps every mark as it is now (true), or lets all go and numbers afresh (false): one undo step. */
    keepMarks(on) { if (edit(tr(on ? 'marks.kept.undo.keep' : 'marks.kept.undo.release'), (tx) => (on ? tx.keepMarks(keptFrom(ST.marks, ST.model.state.footings)) : tx.releaseMarks()))) print(tr(on ? 'marks.kept.done.keep' : 'marks.kept.done.release')); },
  });
  const { exportSheets, exportCutDxf, exportIfc, exportUsd, machinesReady, sendNc, exportNc, checkNc, exportBom, exportCovers, exportMasonry, exportXlsx, exportNest, exportReport, exportReportPdf, exportKiss, exportBending, ncOf } = mountExports({
    print: (s, ...o) => { print(s, ...o); ST.takeOut?.heard(s); }, safeName, download, nestResult, ask, drawings: () => makeDrawings().sheets, shopDrawings: () => makeShop().sheets, fileHost: { openFile: (o) => fileHost.openFile(o) },
    get built() { return ST.built; },
    get model() { return ST.model; },
    get rcb() { return ST.rcb; },
    get marks() { return ST.marks; },
    get selection() { return selected(); },   // for an add-on's exporter (export-ui.js exportInput)
    get schedule() { return ST.schedule; },
    get settings() { return ST.inForce; },
  });
  // ---- reports ----
  ST.pickedRefs = litRefs; ST.markState = mountMarkState({ ST, edit, print });
  ST.followUi = mountFollow({ ST, root, edit, refForPart, restoreFocus });
  ST.markRules = mountMarkRules({ ST, root, edit, print, ask, restoreFocus, refForPart });
  ST.boltLengths = mountBoltLengths({ ST, root, edit, print, restoreFocus });
  ST.welds = mountWelds({ ST, handUi, exportXlsx: () => exportXlsx(), print, edit, selectIn, field, download, safeName, fileHost: { openFile: (o) => fileHost.openFile(o) }, rerender: () => renderReport(), renderProps: () => renderProps(), selected, describe: (r) => describeRef(r) });   // MW.659, MW.705
  ST.siteBolts = mountSiteBolts({ ST, print, edit, download, safeName });
  ST.prep = mountPrepUi({ ST, print, edit, field, numIn, selectIn, download, safeName, renderProps: () => renderProps() });   // FX.1153 / FX.1154
  ST.erection = mountErection({ getModel: () => ST.model, view: () => ST.view, built: () => ST.built, marks: () => ST.marks, edit, print, download, safeName, rerender: renderReport, setProblems: (list) => { ST.extraProblems = list; ST.extraSet?.(list); } });
  window.detailcraftIssues = mountDetailIssues({ root, t: tr, model: () => ST.model, download: (data, name, type) => download(name, data, type) });   // 0.10 BK.48; tests
  ST.supply = mountSupply({ getModel: () => ST.model, edit, print, nest: nestResult, built: () => ST.built, rerender: renderReport, setProblems: (list) => ST.supplySet?.(list) });
  ST.refUi = mountRefUi({ ST, planesUi, root, print, edit, ask, restoreFocus, bytesOf: (f) => bytesOf(f), fileHost: () => fileHost, setTool, setView, renderReport, renderProps: () => renderProps(), setSelection, download, safeName, numIn, name: (id) => ST.marks?.partMark.get(id) || id, selects: { level: ui.vlevel, grid: ui.vgrid } });
  ST.pcUi = mountPcUi({ ST, root, print, edit, ask, restoreFocus, fileHost: () => fileHost, setTool, setView, renderReport, renderProps: () => renderProps(), download, safeName, numIn, selected, planesUi });
  ST.rmUi = mountRmodUi({ ST, root, print, edit, ask, restoreFocus, bytesOf: (f) => bytesOf(f), fileHost: () => fileHost, setTool, setView, renderReport, renderProps: () => renderProps(), download, safeName, numIn });
  ST.bcfUi = mountBcf({ ST, root, print, edit, ask, restoreFocus, bytesOf: (f) => bytesOf(f), fileHost: () => fileHost, setTool, setView, setSelection, selected, refForPart, renderReport, download, safeName });   // the Coordination tab
  ST.framing = mountFraming({ getModel: () => ST.model, edit, print, download, safeName, rerender: renderReport, setProblems: (list) => ST.frmSet?.(list) });
  // MW.1506: what the two tabs need of the model to place a record on a member
  const onMember = { labels: () => ST.rcb?.labels, selection: () => ST.sel, seats: () => ST.rcb?.seats || [], nibs: (col, cb) => nibsOver(ST.model.state, ST.rcb?.placed || new Map(), col, cb, { beamFrame, columnFrame }) };
  ST.corbel = mountCorbel({ getModel: () => ST.model, edit, print, rerender: renderReport, setProblems: (list) => ST.cbSet?.(list), ...onMember });   // MW.1055
  ST.dapped = mountDapped({ getModel: () => ST.model, edit, print, rerender: renderReport, setProblems: (list) => ST.deSet?.(list), ...onMember });   // MW.1413
  ST.foundation = mountFoundation({ getModel: () => ST.model, edit, print, rerender: renderReport, select, label: (id) => ST.marks?.footingMark?.get(id) || id, analysisResult: () => ST.analysis?.result || null, profileSize: (name) => { const p = getProfile(name, ST.model.state.profiles); return p ? [Math.round(p.width), Math.round(p.depth)] : null; }, setProblems: (list) => ST.fndSet?.(list) });
  // 0.9 RC.1: the Concrete tab, a concrete element's properties and the reinforcement shop drawings (rc-ui.js)
  ST.rcUi = mountRc({ placeBar: () => setTool('bar'), cutWall: (id) => rcPlace.startCut(id), deckUnder: (id) => cover.deckUnder(id), deckOf: (id) => cover.decks.has(id), trimWall: (id) => rcPlace.startTrim(id), getModel: () => ST.model, built: () => ST.built, marks: () => ST.marks, cadLayers: () => ST.settings.cadLayers, rb: () => ST.rcb, schedule: () => ST.schedule, edit, print, select: (ref) => { setTool('select'); select(ref); }, rerender: renderReport, renderProps: () => renderProps(),
    barLabel: (b) => (rcBarOf(b)?.set === 'other' ? b : barLabel(b, ST.settings.barNames)), paper: () => ST.inForce.paper, numIn, textIn, selectIn, field, phaseField, deleteSelection,
    download, safeName, root, sheetGen: () => sheetGen, drawList: (c, l) => drawList(c, l), toPdf, remember: () => { ST.lastFocus = document.activeElement; }, restoreFocus,
    shapeCode: (sh) => shapeCode(sh, ST.settings.shapeCodes) || sh, scheduleDims: (sh, d) => scheduleDims(sh, d, ST.settings.shapeCodes), phase: () => ST.curPhase });
  ST.congestion = mountCongestion({ getModel: () => ST.model, rerender: renderReport, print, select, label: (id) => { const m = ST.marks?.footingMark?.get(id); return m || id; }, setProblems: (list) => ST.congSet?.(list) });
  ST.autopilot = mountAutopilot({ solved, getModel: () => ST.model, edit, print, selected, rerender: renderReport, label: (id) => ST.marks?.partMark.get(id) || ST.model.member(id)?.name || id, setProblems: (list) => { ST.autoProblems = list; ST.autoSet?.(list); },
    root, view: () => ST.view, setSelection: (refs) => { if (ST.tool !== 'select') setTool('select'); setSelection(refs); }, renderProps: () => renderProps(), openConn: (id) => openConn(id, null), connect: () => nodeUi.start(), built: () => ST.built, report: () => ui.report, download: (...a) => download(...a), fileHost: () => fileHost, openSets: () => ST.autopilot.openSets(), author: () => whoAmI(), withUnits: (fn) => withUnits(ST.inForce?.dims, fn), storage: () => { try { return window.localStorage; } catch { return null; } } });
  ST.analysis = mountAnalysis({ getModel: () => ST.model, getMarks: () => ST.marks, getDims: () => ST.inForce?.dims, getView: () => ST.view, edit, selected, select, selectMany: setSelection, print, download, safeName, rerender: () => { renderReport(); if (ST.autopilot.views.forcesSeen()) ST.late.start(); }, setFrameProblems: (list) => { ST.frameProblems = list; ST.frameProblemsSet?.(list); }, setBreakProblems: (list) => { ST.breakProblems = list; ST.breakSet?.(list); } });
  mountReportsSplitter(root.querySelector('.dc-reports'), { label: tr('page.rep.resize') });

  // ---- files ----
  function safeName() { return (ST.model.state.name || 'model').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 80) || 'model'; }
  // the shell's host adapter: the browser's picker and downloads, or the desktop's dialogs (saving in place there)
  const fileHost = getHost({ app: 'detailcraft' });
  const MODEL_TYPES = [{ description: 'DetailCraft', extensions: ['.detailcraft'] }];   // i18n-ignore: a file type label the OS shows   // DC.130: Save writes .detailcraft (the same JSON inside)
  const STEEL_IN = ['.sdn', '.sdnf', '.sdf', '.stp', '.step', '.p21'];   // xch-in-ui.js
  const IFC_TYPES = [{ description: 'IFC, SDNF, CIS/2, BCF', extensions: ['.ifc', ...STEEL_IN, '.bcf', '.bcfzip'] }];             // i18n-ignore
  /** Open's file types, plus what add-on importers read (window.ccAddons.importers()). */
  const openTypes = () => { const ext = [...new Set((window.ccAddons?.importers?.() || []).flatMap((i) => i.extensions || []))]; return ext.length ? [...OPEN_TYPES, { description: 'Add-on files', extensions: ext }] : OPEN_TYPES; };   // i18n-ignore
  const OPEN_TYPES = [{ description: 'DetailCraft, IFC, project bundle', extensions: ['.detailcraft', '.json', '.ifc', '.ccbundle', '.zip', ...STEEL_IN, '.obj', '.stl', '.las', '.laz', '.ply', '.e57', '.xyz', '.pts', '.bcf', '.bcfzip'] }];   // i18n-ignore   // DC.130: Open takes the new name and an older .json
  ST.saveTarget = null;               // the HostFile the open model came from, when it can be written in place
  /** Every export and download: a copy (the browser downloads it; the desktop asks where). Resolves true when it was saved: only then say so. */
  let downloads = 0;   // how many were saved: an assistant's export is told so only then
  async function download(name, data, type) { const ok = saved(await fileHost.download(data, name, type), print); if (ok) downloads++; return ok; }
  // ---- AI assistants and scripts (0.4 X.12; agents.js on host.js's control channel): off until Settings › Assistants ----
  window.detailcraftControl = installAgents({
    model: () => ST.model, built: () => ST.built, marks: () => ST.marks, selected, analysis: () => ST.analysis, hidden: () => hiddenPhases, hiddenPieces: () => ST.hidden.off,
    select: (refs) => { setTool('select'); setSelection(refs); return selected().length; },
    busy: () => (ST.pending ? 'placing a member' : ST.moveRefs ? 'moving parts' : ST.pickMember ? 'choosing a member to trim or split at' : ST.tool === 'paste' ? 'pasting' : null),   // i18n-ignore: read by the assistant
    save: saveModel,
    hasFile: () => !!ST.saveTarget,   // headless (AGENTS-SPEC § 9f): model_save without a path needs a file the model already has
    usd: async (format) => {   // 0.7 AS.6: as Output › USD (exportUsd) makes it
      const { steelUsd } = await import('./usd-detailcraft.js');
      const r = steelUsd(ST.built, ST.marks, { format, name: safeName(), masonry: !!ST.model.state.masonry?.length });
      return { data: r.data, report: r.report, name: safeName(), type: format === 'usda' ? 'model/vnd.usda' : format === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream' };
    },
    download, downloads: () => downloads,
    exports: { ifc: exportIfc, nc: exportNc, bom: exportBom, bending: exportBending, kiss: exportKiss, cutlist: exportNest, lists: exportXlsx },
  });
  // ---- the shell's modules (0.8 round 3; docs/apps/shell-modules.md § Mounting): calc sheets, design reasons, running totals, lessons, Suggest, activity, Ask ----
  ST.shellMount = mountDetailShell({
    model: () => ST.model, built: () => ST.built, schedule: () => ST.schedule, selected, setSelection: (refs) => { setTool('select'); setSelection(refs); },
    describe: describeRef, control: window.detailcraftControl, name: () => ST.model.state.name, path: () => ST.saveTarget?.path || ST.saveTarget?.name || '',
    onSelection: (fn) => { selListeners.add(fn); return () => selListeners.delete(fn); },
  });
  // ---- drafting without sight (0.8 round 3, EG.52; assets/js/app-access.js): the model's members, connections, stairs and footings in order, each said with its mark ----
  {
    const refKey2 = (r) => r.kind + ':' + r.id;
    const rows = () => { const m = ST.model.state; return [...m.members.map((x) => ({ kind: 'member', id: x.id })), ...m.connections.map((x) => ({ kind: 'conn', id: x.id })), ...(m.stairs || []).map((x) => ({ kind: 'stair', id: x.id })), ...m.footings.map((x) => ({ kind: 'footing', id: x.id }))].filter(exists); };
    const goAccess = () => window.ccAccess.mount({
      stage: ui.canvas, label: () => tr('app.access.stage'),
      walk: () => rows().map((r) => ({ id: refKey2(r), ref: r, label: describeRef(r) })),
      describe: () => { const m = ST.model.state, n = m.members.length + m.connections.length + m.footings.length + (m.stairs || []).length; return n ? tr('app.access.model', { name: m.name || '', what: countText({ members: m.members.length, connections: m.connections.length, footings: m.footings.length, stairs: (m.stairs || []).length }) }) : tr('app.access.empty'); },
      selection: () => { const l = selected(); return l.length ? tr('app.access.selected', { n: l.length, what: l.slice(0, 5).map(describeRef).join(' ') }) : tr('app.access.nosel'); },
      pick: (p, item) => { if (item) { setTool('select'); setSelection([item.ref]); window.ccAccess.say(tr('app.access.selected', { n: 1, what: item.label })); } else window.ccAccess.say(tr('app.access.nosel')); },
    });
    const goStatus = () => window.ccAccess.follow(ui.status, { max: 240 });
    for (const f of [goAccess, goStatus]) { if (window.ccAccess) f(); else document.addEventListener('cc-access-ready', f, { once: true }); }
  }
  // MW.1212 (lab): the open model for About > Report a problem's "Attach a copy of the open file": what Save writes now, built only at Send
  window.ccAboutFile = { name: () => safeName() + '.detailcraft', size: () => null, bytes: () => new Blob([ST.model.toJSON()], { type: 'application/json' }) };   // i18n-ignore: a file name
  /** The teacher looks in on a student's file (live-classroom.js): it is on screen in place of the own one and is not saved from here. */
  const lookingIn = () => { if (!globalThis.ccClassLookIn) return false; print(tr('live.cr.nosave')); return true; };
  async function saveModel() {
    if (lookingIn()) return false;   // it must not go over the teacher's file
    if (ST.central?.active) return ST.central.save();   // a project on the shop's server: every edit is saved there (central.js)
    ST.shellMount?.beforeSave();
    const name = safeName() + '.detailcraft';   // DC.130: was .detailcraft.json
    const was = ST.saveTarget, m = ST.model;
    const r = await writeModel(fileHost, m, { target: was, name, types: MODEL_TYPES });
    if (!r.ok) { if (!r.cancelled) print(tr('file.save.failed', { error: String(r.error?.message || r.error || '') })); return false; }
    const lost = (m.state.pictures || []).filter((p) => !m.pictureSrcs.has(p.hash)).length;   // too large for a live session: this window never got them
    const lostRefs = notHere(m).length;   // the same with the files of the backgrounds
    const over = overFile(m.state);   // it is in the file, but would not come back from it
    const told = () => { print((r.how === 'written' ? tr('file.save.written', { file: r.path || r.name || name }) : tr('app.file.saved', { file: name })) + (lost ? ' ' + tr('pic.warn.not-saved', { n: lost }) : '') + (lostRefs ? ' ' + tr('bg.warn.not-saved', { n: lostRefs }) : '') + (over ? ' ' + tr('file.save.over', { n: over }) : '')); return true; };
    if (ST.model !== m) return told();   // another model was opened while this one was written: the file is not that one's
    if (r.target?.writable) ST.saveTarget = r.target;
    // 2026-12-09: a NEW file the person named in the Save dialog (Studio, or a browser that saves in place) names the model: the title bar and the tab follow it.
    // A plain Save over the same file, and a download, change nothing. The file is written once more with its new name inside, so opening it shows the same name.
    const fileKey = (f) => (f && (f.path || f.name)) || '';
    if (r.how === 'written' && fileKey(r.target) && fileKey(r.target) !== fileKey(was)) {
      const stem = String(r.name || r.target?.name || '').replace(/^.*[\\/]/, '').replace(/\.(detailcraft|json)$/i, '').trim();
      if (stem && stem !== safeName() && edit(tr('app.undo.rename-model'), (tx) => tx.setName(stem))) {
        await writeModel(fileHost, m, { target: ST.saveTarget, name: safeName() + '.detailcraft', types: MODEL_TYPES });   // if this write fails the model stays marked unsaved, so the next Save writes it
        if (ST.model !== m) return told();
      }
    }
    renderBar();
    refreshAutosave();
    // MW.670: the start screen's picture of this file is the view as it is at this save (a browser save writes a new file)
    if (r.target?.handle || r.path) ST.docFile = r.target;
    if (ST.docFile && ST.view) { ST.view.renderNow(); fileHost.recentPicture(ST.docFile, ui.canvas); }
    return told();
  }
  /** 0.11 DC.27: Save for 0.10: a copy whose new ids are numbered again into the range 0.10 and older read (model.js olderCopy).
   *  Only when someone picks it; Save (Ctrl+S) always writes the model as it is. The copy is not this model's file. */
  async function saveOlder() {
    if (lookingIn()) return false;
    ST.shellMount?.beforeSave();
    let data;
    const old = olderModel(ST.model, { built: ST.built, marks: ST.marks }), { own, bare } = old, title = tr('input.cmd.file.save-older');   // what 0.10 does not know is taken out, or no copy is saved
    if (old.why) { print(old.why); void ask({ title, text: old.why, buttons: [['cancel', tr('own.ok'), 'btn-plot']] }); return false; }
    if (old.marks && await ask({ title, text: old.marks.n ? tr('mrule.older', { n: old.marks.n }) : tr('mrule.older.same'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('mrule.older.yes'), 'btn-plot']] }) !== 'yes') return false;   // said first, as marks will differ in the copy
    try { data = olderCopy(old.model.toJSON({ refs: false })); } catch { print(tr('file.older.full')); return false; }
    const name = safeName() + ' (0.10).detailcraft';   // i18n-ignore: a file name   // DC.130
    const r = await fileHost.save({ target: null, data, name, types: MODEL_TYPES });
    if (!r.ok) { if (!r.cancelled) print(tr('file.save.failed', { error: String(r.error?.message || r.error || '') })); return false; }
    print(tr('file.older.saved', { file: r.path || r.name || name }) + (ST.model.state.groups?.length ? ' ' + tr('grp.older') : '') + (ST.model.state.connRules ? ' ' + tr('rules.older') : '') + (usesReact(ST.model.state) ? ' ' + tr('react.older') : '') + (ST.model.state.genericWalls ? ' ' + tr('gwall.older') : '') + (ST.model.state.masonry ? ' ' + tr('mas.older') : '') + (ST.model.state.codes ? ' ' + tr('mas.older.conf') : '') + (old.code ? ' ' + tr('codes.older', { code: old.code, used: tr('rc.code.aci') }) : '') + (ST.model.state.covers ? ' ' + tr('cover.older', { n: ST.model.state.covers.length }) : '') + (old.decks ? ' ' + tr('deck.older', { n: old.decks }) : '') + (old.ribs ? ' ' + tr('studs.ribs.older', { n: old.ribs }) : '') + (old.edged ? ' ' + tr('stop.older', { n: old.edged }) : '') + (ST.model.state.coverShapes ? ' ' + tr('cover.older.shapes', { n: ST.model.state.coverShapes.length }) : '') + (usesTrims(ST.model.state) ? ' ' + tr('trim.older', { n: (ST.model.state.covers || []).reduce((n, w) => n + (w.trims?.length || 0), 0) + (ST.model.state.trimShapes?.length || 0) }) : '') + ((n) => (n ? ' ' + tr('drain.older', { n }) : ''))((ST.model.state.covers || []).reduce((n, w) => n + (w.drains || []).filter((q) => GUTTERS.includes(q.form)).length, 0)) + (ST.model.state.titleFields ? ' ' + tr('page.left.tf.older') : '') + (own ? ' ' + tr(own.n ? 'own.older.done' : 'own.older.defs', { n: own.n }) : '') + (old.rolls ? ' ' + tr('roll.older') : '') + (old.curved ? ' ' + tr('curve.chk.older') : '') + (old.frame ? ' ' + tr('frame.older') : '') + (old.bolts ? ' ' + tr('bolt.older', { n: old.bolts }) : '') + (old.written ? ' ' + tr('sgen.older') : '') + (old.said ? ' ' + tr('says.older') : '') + (old.filler ? ' ' + tr('wfill.older') : '') + (old.rods ? ' ' + tr('gen.tank.older.rods', { n: old.rods }) : '') + (old.barsLeft.length ? ' ' + tr('bar2.older', { what: old.barsLeft.join(', ') }) : '') + (old.anchors ? ' ' + tr('anc.older', { n: old.anchors }) : '') + (bare ? ' ' + tr('grids.older', { what: ['grids', 'planes', 'notes'].filter((k) => bare[k]).map((k) => tr('grids.older.' + k, { n: bare[k] })).join(', ') }) : '') + (old.forms ? ' ' + tr('gen.older', { n: old.forms }) : '') + (old.seismic ? ' ' + tr('seis.older', { n: old.seismic }) : '') + (ST.model.state.backgrounds?.length ? ' ' + tr('bg.older.left', { n: ST.model.state.backgrounds.length }) : '') + (ST.model.state.refModels?.length ? ' ' + tr('rm.older.left', { n: ST.model.state.refModels.length }) : '') + (ST.model.state.pointClouds?.length ? ' ' + tr('pc.older.left', { n: ST.model.state.pointClouds.length }) : '') + (ST.model.state.clashRules || ST.model.state.clashBook ? ' ' + tr('clash.older.left') : '') + (usesProduction(ST.model.state) ? ' ' + tr('prod.older.left') : '') + (ST.model.state.sendings?.length ? ' ' + tr('send.older.left') : '') + (ST.model.state.plateNests?.length ? ' ' + tr('pnest.older.left', { n: ST.model.state.plateNests.length }) : '') + (ST.model.state.reportFormats?.length ? ' ' + tr('orep.older.left', { n: ST.model.state.reportFormats.length }) : '') + (ST.model.state.topics?.length ? ' ' + tr('bcf.older.left', { n: ST.model.state.topics.length }) : '') + (ST.model.state.versions?.length ? ' ' + tr('ver.older.left', { n: ST.model.state.versions.length }) : ''));
    return true;
  }
  async function pickAndOpen(types) {
    let files;
    try { files = await fileHost.openFile({ types }); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }
    if (files?.[0]) await openFile(files[0]);
  }
  fileHost.onOpenFiles(async (files) => { if (files?.[0]) await openFile(files[0]); });
  /** The session this window is in, or null. */
  function liveNow() { const c = fileHost.live?.client; return c && !c.final ? c : null; }
  /** Someone else's file came in with the session in place of the one open here: Save must not go over that one. */
  function sessionLoaded(why) { const c = why === 'load' && !globalThis.ccClassLookIn ? liveNow() : null; if (c && c.role !== 'host') { ST.saveTarget = null; ST.docFile = null; } }
  /** Asked before another model takes this one's place (every way to open one comes through here). */
  async function confirmDiscard() {
    if (globalThis.ccClassLookIn) { print(tr('live.cr.noopen')); return false; }   // the teacher's own file waits behind the student's: it would come back over the new one
    const session = liveNow();
    if (session) {
      const host = session.role === 'host';
      if (await ask({ title: tr('live.open.title'), text: tr(host ? 'live.open.host' : ST.central?.active ? 'central.leave' : 'live.open.guest'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['leave', tr(host ? 'live.open.end' : 'live.open.leave'), 'btn-plot']] }) !== 'leave') return false;
      leaveSession(session);
      if (globalThis.ccClassLookIn) return false;
    }
    if (!ST.model.dirty) return true;
    const c = await ask({ title: tr('app.ask.unsaved.title'), text: tr('app.ask.unsaved.text', { name: ST.model.state.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['discard', tr('app.ask.unsaved.discard'), 'btn-line btn-danger'], ['save', tr('app.ask.unsaved.save'), 'btn-plot']] });
    if (c === 'save') return (await saveModel()) && confirmDiscard();   // an edit made while it was written is asked about again
    return c === 'discard';
  }
  async function newModel(closing = false) {
    if (!(await confirmDiscard())) return;
    setModel(withTemplateNumbering(new Model(freshState())));
    setTool('select');
    print(tr(closing ? 'app.file.closed' : 'app.file.new'));
    window.dispatchEvent(new CustomEvent('cc-doc-new'));   // DI.1: the shell starts the model's details today (created = today, author = the signed-in name)
  }
  async function openSample(said = 'app.file.sample', make = sampleModel) {
    if (!(await confirmDiscard())) return;
    setModel(withTemplateNumbering(make()));
    setTool('select');
    print(tr(said));
  }
  root.querySelectorAll('[data-sample-open]').forEach((b) => b.addEventListener('click', () => (b.dataset.sampleOpen === 'tank' ? openSample('app.file.sample-tank', sampleTank) : openSample())));
  // i18n-ignore: CSS, selector, class name or search keywords: no words a person reads (words-11)
  { const regSample = () => window.ccPalette?.register?.([{ id: 'detail-sample', label: tr('ui.hint.trysample'), group: 'file', keywords: 'sample example demo try frame', run: () => openSample() }, { id: 'detail-sample-tank', label: tr('ui.hint.trytank'), group: 'file', keywords: 'sample example demo try tank anchor chair', run: () => openSample('app.file.sample-tank', sampleTank) }]); if (window.ccPalette) regSample(); else window.addEventListener('load', regSample); }
  ui.file.addEventListener('change', () => { const f = ui.file.files[0]; ui.file.value = ''; if (f) openFile(f); });
  /** A File or a host.js HostFile (both have name, size, text(); bytes from either). */
  const bytesOf = async (f) => (f.bytes ? f.bytes() : new Uint8Array(await f.arrayBuffer()));
  /** 0.8 BIM-BUNDLE-OPEN: a project bundle (.ccbundle.zip) opens as its model (shared reader and plan, ./bundle/plan.js). */
  // Owner 2026-11-28: a file this app could not open leaves Recent files (host.recent.refused)
  const refuseFile = async (f) => { try { await fileHost.recent.refused(f); } catch { /* the list stays */ } };
  async function openBundleModel(file) {
    const r = await (await import('./bundle/plan.js')).expandBundles([file], 'detailcraft', { prefer: ['model'], limit: 1 });
    const n = r.notes[0];
    if (!n || n.code === 'failed') { print(tr('bundle.failed', { file: file.name, why: n ? n.why : '' })); await refuseFile(file); return; }
    if (n.code === 'empty' || !r.files.length) { print(tr('bundle.nomodel', { file: file.name })); await refuseFile(file); return; }
    print(tr('bundle.model', { file: file.name }));
    return openIfc(r.files[0]);
  }
  /** 0.12: a file an add-on importer reads (e.g. Steel shop files: .nc1). The importer returns { detailcraft: { name, members, notes } } (model.js modelFromImport). */
  async function openFromAddon(file, imp) {
    if (!(await confirmDiscard())) return;
    try {
      const got = await imp.read(file);
      if (!got || !got.detailcraft) throw new Error(tr('app.file.wrong-type.native'));
      const { model, notes, losses } = modelFromImport(got.detailcraft);
      setModel(withTemplateNumbering(model)); setTool('select');
      print([tr('app.file.opened', { file: file.name }), ...notes, importLossText(losses)].filter(Boolean).join(' '));
    } catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); }
  }
  /** Whether a STEP file is steel as members (CIS/2) and not solids: its first lines say so. */
  async function steelStep(file) { try { const b = typeof file.slice === 'function' ? new Uint8Array(await file.slice(0, 65536).arrayBuffer()) : await bytesOf(file); return modelKind(b) === 'cis2'; } catch { return false; } }   // one that cannot be read is told by who opens it
  /** A file with more than this app opens: what would be left out, asked before anything of the open model is touched. */
  async function openCut(file, left) {
    const what = left.map((x) => tr('file.over.' + x.what, { n: x.n, max: x.max?.toLocaleString(document.documentElement.lang || undefined) })).join(' ');
    const go = await ask({ title: tr('file.over.title'), text: tr('file.over.text', { file: file.name, what }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-plot'], ['open', tr('file.over.open'), 'btn-line']] }) === 'open';
    if (!go) print(tr('file.over.not', { file: file.name }));
    return go;
  }
  async function openFile(file) {
    if (/\.ccbundle$|ccbundle\.zip$/i.test(file.name)) return openBundleModel(file);
    if (/\.ifc$/i.test(file.name)) return openIfc(file);
    { const imp = window.ccAddons?.importerFor?.(file.name); if (imp) return openFromAddon(file, imp); }   // 0.12: an add-on that reads this kind of file (api.files.importer) is asked before the app refuses it, as BimCraft does
    if (/\.(sdn|sdnf|sdf)$/i.test(file.name) || (/\.(stp|step|p21)$/i.test(file.name) && await steelStep(file))) return exchange('in', file);
    if (CLOUD_EXT.test(file.name) && ST.pcUi) return ST.pcUi.open([file]);   // a laser scan goes beside the steel
    if (/\.(step|stp|p21|obj|stl)$/i.test(file.name) && ST.rmUi) return ST.rmUi.open([file]);   // solids of another trade go beside the steel; the model stays
    if (/\.(bcf|bcfzip)$/i.test(file.name)) return ST.bcfUi.read(file);
    if (/\.(dxf|dwg|pdf)$/i.test(file.name) && ST.refUi) return ST.refUi.open([file]);   // a drawing goes under the model; the model stays
    if (!/\.(detailcraft|json)$/i.test(file.name)) { print(tr('app.file.wrong-type.native')); await refuseFile(file); return; }   // DC.130: the new name or an older .json (m.load checks the content)
    if (file.size > 400 * 1024 * 1024) { print(tr('app.file.too-big')); await refuseFile(file); return; }   // PERF.20 (scale-11): one string still fits at 400 MB; the model keeps its first 20,000 members and says so in a warning
    if (!(await confirmDiscard())) return;
    let text;
    try { text = await file.text(); } catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); return; }
    const m = new Model();
    // a large one takes seconds: the working card is on the screen before each part of them (it moves by itself, off the page's thread)
    const held = (f) => (text.length > 3e6 ? busy({ title: tr('app.ifc.reading', { file: file.name }), delayMs: 0, stop: false }, () => new Promise((ok, no) => afterFrame(() => { try { ok(f()); } catch (e) { no(e); } }, true))) : f());
    try { const { warnings, cut, left } = await held(() => m.load(text)); if (left.length && !(await openCut(file, left))) return; await held(() => { m.takeIdBlock(); setModel(m); }); ST.saveTarget = file.writable && !cut ? file : null; ST.docFile = !cut && (file.handle || file.path) ? file : null;   // cut: Save must not write a shortened model over the file
      setTool('select'); print(tr('app.file.opened', { file: file.name }) + (warnings.length ? ' ' + warnings.join(' ') : '') + (ST.refUi?.waiting() || '') + (ST.rmUi?.waiting() || '') + (ST.pcUi?.waiting() || '')); }
    catch (err) { print(tr('app.file.open.error', { file: file.name, error: err.message })); await refuseFile(file); }
  }
  root.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); ui.drop.hidden = false; } });
  root.addEventListener('dragleave', (e) => { if (e.target === ui.drop || !root.contains(e.relatedTarget)) ui.drop.hidden = true; });
  root.addEventListener('drop', async (e) => {
    e.preventDefault(); ui.drop.hidden = true;
    let files = [];
    try { files = await fileHost.fromDrop(e.dataTransfer); } catch { files = [...(e.dataTransfer?.files || [])]; }
    const drawn = files.filter((f) => /\.(dxf|dwg|pdf)$/i.test(f.name) && !window.ccAddons?.importerFor?.(f.name)); if (drawn.length > 1 && drawn.length === files.length && ST.refUi) return void ST.refUi.open(drawn);   // several drawings dropped at once
    if (files[0]) openFile(files[0]);
  });
  // Leaving by a link on the page asks in the page; the browser's own "Leave site?" is left for what no page can
  // catch (closing the tab, reloading, typing an address). After "save first", wait for the download to start.
  ST.leaving = false;
  window.addEventListener('beforeunload', (e) => { if (ST.model.dirty && !ST.leaving) { e.preventDefault(); e.returnValue = ''; } });
  document.addEventListener('click', async (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || !ST.model.dirty || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    const url = new URL(a.href, location.href);
    if (!/^https?:$/.test(url.protocol) || (url.hash && url.href.split('#')[0] === location.href.split('#')[0])) return;
    e.preventDefault();
    if (!(await confirmDiscard())) return;
    ST.leaving = true;
    setTimeout(() => location.assign(url.href), ST.model.dirty ? 0 : 800);
  });

  // ---- clash check (D15): on demand, visible phases only; the result is kept until the model changes ----
  ST.clashRes = null;
  ST.clashTol = 1;
  const { clashPanel } = mountClash({
    hiddenPhases, print, exists, setTool, setSelection, numIn, renderReport, edit, makeIssues: (clashes) => ST.bcfUi.addClashes(clashes),
    follow: () => ST.clashFollow,
    get model() { return ST.model; },
    get clashRes() { return ST.clashRes; }, set clashRes(v) { ST.clashRes = v; },
    get built() { return ST.built; },
    get clashTol() { return ST.clashTol; }, set clashTol(v) { ST.clashTol = v; },
    get reportTab() { return ST.reportTab; }, set reportTab(v) { ST.reportTab = v; },
    get marks() { return ST.marks; },
    get tool() { return ST.tool; },
    get view() { return ST.view; },
  });

  /** Who works here, for what is signed with a name: on the shop's server the name one signed in with (central.js), else that of the account. */
  const whoAmI = () => { try { return String((ST.central?.active && ST.central.shown) || fileHost?.account?.()?.name || ''); } catch { return ''; } };
  ST.compareUi = mountCompare({ ST, root, print, edit, ask, renderReport, setTool, setView, setSelection, exists, download, safeName, fileHost: () => fileHost, restoreFocus, author: whoAmI, confirmDiscard, setModel, live: () => !!liveNow(), central: () => !!ST.central?.active });   // the Compare tab: versions kept with a name, comparison, merge

  ST.clashFollow = mountClashFollow({ ST, root, print, edit, renderReport, setTool, setView, setSelection, exists, hiddenPhases, download, safeName, numIn, restoreFocus, author: whoAmI });
  ST.barSent = mountBarSent({ ST, root, print, edit, ask, download, safeName, author: whoAmI, restoreFocus, toPdf });
  ST.barTables = mountBarTables({ ST, root, print, edit, download, safeName, restoreFocus, toPdf });
  ST.prodUi = mountProduction({
    ST, root, stage: ui.stage, print, edit, ask, renderReport, setTool, setSelection, selected, refForPart, download, safeName, restoreFocus, author: whoAmI,
    redraw: () => { if (ST.view) { ST.view.setModel(ST.model.state, ST.built, ST.marks); ST.view.setSelection(litRefs()); ST.view.drawOverlay(); } }, dims: () => ST.inForce.dims,
    pickFile: async (types) => { const f = (await fileHost.openFile({ types }))?.[0]; return f ? { name: f.name, bytes: await bytesOf(f) } : null; },
    sheetInfo: () => { const o = ST.inForce; return { paper: o.paper, block: o.block, office: officeFor(officeOf(o.block), ST.model.state.titleFields), dims: o.dims, date: localDay(), model: ST.model.state.name }; },
    drawings: () => makeDrawings().sheets, shopDrawings: () => makeShop().sheets,
    listSheets: (part) => listSheets({ ...part, schedule: NO_BARS, nest: nestResult(ST.inForce.nest, part), dims: ST.inForce.dims, plates: ST.inForce.nest }),
    saveSheets: exportSheets, nc: (part) => ncOf(part), sendMake: { drawings: (s, m) => makeDrawings(undefined, null, s, m), shop: (s, m) => makeShop(s, m) },
  });
  ST.nestUi = mountNesting({ ST, root, print, edit, ask, renderReport, download, safeName, kit: ST.prodUi.kit, pickFile: ST.prodUi.kit.pickFile, sheetInfo: ST.prodUi.kit.sheetInfo });
  ST.takeOut = mountTakeOut({ ST, root, kit: ST.prodUi.kit, selected, refForPart, setTool, setSelection, restoreFocus, exports: { exportXlsx, exportReportPdf, exportBom, exportCovers, exportNest, exportBending, exportSheets, exportNc, exportCutDxf, exportKiss, exportIfc } });
  ST.reportTab = tabs.restore() || ST.reportTab;   // the tab open the last time, now that every tab has its panel
  if (order() === 'classic') reportOrder();

  /** Cut list (D24): the linear parts nested into stock lengths; the stock, kerf, trim and keep length are settings. */
  function nestResult(o = ST.inForce.nest, { built, marks } = ST) {
    return nestBars(o.splice ? piecesFromMarks(marks, built, { keep: o.spliceNot || '' }) : piecesFromMarks(marks), { stock: { ...readStockBy(o.stockBy).by, '*': o.stock }, kerf: o.kerf, trim: o.trim, keep: o.keep, splice: o.splice ? { min: o.spliceMin || 1000, gap: o.spliceGap || 0 } : null });
  }
  function nestPanel() {
    const o = ST.inForce.nest;
    const setN = async (patch) => { await askSetting('nest', { ...ST.inForce.nest, ...patch }); renderReport(); };
    const stock = el('input', { type: 'text', className: 'dc-input', value: o.stock.join(' '), dataset: { nestStock: '' }, size: 18 });
    stock.addEventListener('change', () => { const v = stock.value.split(/[\s,;]+/).map(Number).filter((x) => x >= 100 && x <= 30000).slice(0, 8); if (v.length) setN({ stock: v }); else { stock.value = o.stock.join(' '); print(tr('nest.err.stock')); } });
    const by = el('input', { type: 'text', className: 'dc-input', value: o.stockBy || '', dataset: { nestStockBy: '' }, size: 18, placeholder: 'W*: 12000; HSS*: 6000 9000' });
    by.addEventListener('change', () => { const { bad } = readStockBy(by.value); if (bad.length) { by.setAttribute('aria-invalid', 'true'); print(tr('nest.err.stock-by', { rule: bad[0] })); } else setN({ stockBy: by.value.trim().slice(0, 300) }); });
    const form = el('div', { className: 'dc-props dc-nest-form' }, ...field(tr('nest.stock'), stock), ...field(tr('nest.stock-by'), by),
      ...field(tr('nest.kerf'), numIn(o.kerf, (v) => setN({ kerf: v }), { min: 0, max: 20 })), ...field(tr('nest.trim'), numIn(o.trim, (v) => setN({ trim: v }), { min: 0, max: 500 })),
      ...field(tr('nest.keep-from'), numIn(o.keep, (v) => setN({ keep: v }), { min: 0, max: 30000 })));
    // shop splices: off to start; its two settings show when it is on
    const splice = el('input', { type: 'checkbox', checked: !!o.splice, dataset: { nestSplice: '' }, onchange: () => setN({ splice: splice.checked }) });
    form.append(...field(tr('nest.splice'), splice));
    if (o.splice) {
      const not = el('input', { type: 'text', className: 'dc-input', value: o.spliceNot || '', dataset: { nestSpliceNot: '' }, size: 18, placeholder: 'L* HSS6x6x1/4 br3', onchange: () => setN({ spliceNot: not.value.slice(0, 200) }) });
      form.append(...field(tr('nest.splice.min'), numIn(o.spliceMin || 1000, (v) => setN({ spliceMin: v }), { min: 100, max: 10000 })), ...field(tr('nest.splice.gap'), numIn(o.spliceGap || 0, (v) => setN({ spliceGap: v }), { min: 0, max: 20 })), ...field(tr('nest.splice.not'), not));
    }
    const res = nestResult(), T = cutListTables(res, ST.inForce.dims);
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.title', { bars: res.totals.bars, waste: (res.totals.waste * 100).toFixed(1) })),
      el('button', { type: 'button', className: 'dc-linkbtn', dataset: { nestCsv: '' }, onclick: exportNest }, tr('app.rep.csv')), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { listsXlsx: '' }, title: tr('xlsx.hint'), onclick: exportXlsx }, tr('xlsx.link')), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { ownReportsOpen: '' }, title: tr('orep.menu.title'), onclick: () => ST.ownReports.open() }, tr('orep.link'))), form];
    const plates = plateCutTable(ST.built, ST.marks, ST.inForce.dims);   // FX.852
    const plateBlock = plates.length ? [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.plates'))), table(plates, [1, 3, 4, 6, 7, 8, 9]), el('p', { className: 'dc-note' }, tr('nest.plates.note'))] : [];
    if (plates.length) {   // FX.1358: the blanks laid out on sheets
      const sheet = o.sheet || [3000, 1500];
      const size = el('input', { type: 'text', className: 'dc-input', value: sheet.join(' x '), dataset: { nestSheet: '' }, size: 14 });
      size.addEventListener('change', () => { const v = size.value.split(/[^\d.]+/).filter(Boolean).map(Number); if (v.length === 2 && v.every((x) => x >= 100 && x <= 30000)) setN({ sheet: v }); else { size.value = sheet.join(' x '); print(tr('nest.sheet.err')); } });
      const S = withUnits(ST.inForce.dims, () => plateSheetTable(ST.built, ST.marks, { sheet, kerf: o.kerf, trim: o.trim }));
      plateBlock.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.sheet.title', { n: S.count }))), el('div', { className: 'dc-props dc-nest-form' }, ...field(tr('nest.sheet.f.size'), size)),
        ...(S.table.length ? [table(S.table, [1, 4, 5])] : []), el('p', { className: 'dc-note' }, tr('nest.sheet.note')),
        ...(S.tooBig.length ? [el('p', { className: 'dc-note', dataset: { nestTooBig: '' } }, tr('nest.sheet.too-big', { marks: S.tooBig.join(', ') }))] : []));
    }
    if (!res.groups.length) { out.push(el('p', { className: 'dc-note' }, tr('nest.none')), ...plateBlock); return out; }
    out.push(table(T.summary, [2, 4, 5, 6]), el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.bars'))), table(T.bars, [1, 2, 4]), el('p', { className: 'dc-note' }, tr('nest.note')),
      ...(T.splices.length ? [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('nest.splices', { n: res.totals.splices }))), table(T.splices, [1, 3]), el('p', { className: 'dc-note' }, tr('nest.splices.note'))] : []), ...plateBlock);
    return out;
  }

  const xchUi = {};   // steel to and from other programs: read in on first use
  async function exchange(way, file) {
    if (way === 'out') { xchUi.out ||= (await import('./xch-ui.js')).mountXchOut({ ST, root, print, restoreFocus, download, safeName, selected }); return xchUi.out.open(); }
    xchUi.in ||= (await import('./xch-in-ui.js')).mountXchIn({ ST, root, print, edit, restoreFocus, bytesOf, setTool, setSelection, refuse: refuseFile }); return xchUi.in.read(file);
  }
  let ifcImp = null;   // 0.15 PERF.51: mounted on the first IFC file (the module is read then), once
  const openIfc = async (file) => {
    ifcImp ||= (await import('./ifc-import-ui.js')).mountIfcImport({
      print, setModel: (m) => setModel(withTemplateNumbering(m)), setTool, table, confirmDiscard, bytesOf, restoreFocus, root,
      get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    });
    return ifcImp.openIfc(file);
  };

  // ---- title block templates, the office's logo and the project's data: kept in this browser only ----
  ST.titles = mountTitleBlocks({ get settings() { return ST.inForce; }, setSetting, modelName: () => ST.model.state.name, print, download, fileHost: { openFile: (o) => fileHost.openFile(o) }, drawList: (c, l) => drawList(c, l), changed: () => { syncSettingsForm(); refreshDrawings(); } });
  /** What the sheets print of the office: its own title block when `block` is one, else its words for the program's (Settings). */
  const officeOf = (block) => ST.titles.office(block) || (ST.settings.office || []).concat(logoField());   // and the logo; officeFor (drawings.js) adds the model's own fields
  for (const b of document.querySelectorAll('[data-title-blocks-open]')) b.addEventListener('click', () => ST.titles.open());
  // ---- drawings dialog: GA plans and elevations + assembly drawings, made from the model on every open ----
  ST.dwgSet = null;
  ST.ownReports = mountReports({ ST, print, edit, ask, download, safeName, toPdf, fileHost: () => fileHost, drawList: (c, l) => drawList(c, l), nest: () => nestResult() });
  const { sheetGen, refreshDrawings, makeDrawings, makeShop, exportSet, openDrawings, openShop, drawList, askChange } = mountDrawings({ markState: () => ST.markState, issuedNow: (list) => ST.compareUi?.issued(list),
    ui, print, fillPaper, setSetting, askSetting, edit, selectedPart, safeName, download, exportNc, exportIfc, restoreFocus, mm,
    office: officeOf,
    splices: (state, set) => { const o = state || set ? drawOptions(state || ST.model.state, set || ST.settings).nest : ST.inForce.nest; return o.splice ? memberSplices(nestResult(o), ST.marks, o.spliceGap || 0) : null; },
    get settings() { return ST.settings; },
    get model() { return ST.model; },
    get built() { return ST.built; },
    get rcb() { return ST.rcb; },
    get marks() { return ST.marks; },
    get lastFocus() { return ST.lastFocus; }, set lastFocus(v) { ST.lastFocus = v; },
    get dwgSet() { return ST.dwgSet; }, set dwgSet(v) { ST.dwgSet = v; },
    // how the 3D view looks at the model now, for a saved view (user-views-ui.js): across, up and toward the eye
    eye: () => { const e = ST.view?.camera?.matrixWorld?.elements; return e ? { R: [e[0], e[1], e[2]], U: [e[4], e[5], e[6]], N: [e[8], e[9], e[10]] } : null; },
    // from a dimension to the connection it measures (dim-adjust.js): its name, the parameters its figures match, and opening it
    connName: (id) => { const c = ST.model.connection(id); return c ? [tr('app.props.' + connKind(c)), membersOf(c).map((m) => ST.marks.partMark.get(m) || '').filter(Boolean).join('–'), c.end && hasKey('app.word.' + c.end) ? '(' + tr('app.word.' + c.end) + ')' : ''].filter(Boolean).join(' ') : ''; },
    connParams: (id, figs) => { const c = ST.model.connection(id); if (!c) return []; const p = { ...DEFAULTS_OF[c.type], ...c.params }; return paramsFor(p, figs, new Set(Object.keys(p).filter(notLength))); },
    paramLabel: (k, id) => paramLabel(ST.model.connection(id)?.type, k),
    openConn,
  });
  ST.askChange = askChange;
  /** A parameter that is not a length on the steel (a count, a choice, a size of hole, bolt or weld): never what a dimension shows. */
  function notLength(k) { return !!PARAM_CHOICES[k] || /hole|rows|cols|count|grade|weld|bolt|rod|slope|angle|^n$|^hp(n[xy]|dir)$/i.test(k); }
  /** Selects the connection and marks the fields of `keys` in its properties (the first gets the focus); the caller has closed its window. keys null: opened to be changed, at its first setting. */
  function openConn(id, keys = []) {
    if (ST.tool !== 'select') setTool('select');
    select({ kind: 'conn', id });
    const names = new Set((keys || []).map((k) => paramLabel(ST.model.connection(id)?.type, k)));
    setTimeout(() => {   // after the dialog's close, which gives the focus back
      const side = ui.props.closest('[data-sheet-side]')?.getAttribute('data-sheet-side');   // on a phone the properties are a sheet: open it
      if (side && window.ccShellPhone?.on?.()) window.ccShellPhone.open(side);
      const marked = [...ui.props.querySelectorAll('label')].filter((l) => names.has(l.textContent));
      for (const l of marked) { l.classList.add('dc-param-hit'); l.ownerDocument.getElementById(l.htmlFor)?.classList.add('dc-param-hit'); }
      const first = keys ? marked[0] && ui.props.ownerDocument.getElementById(marked[0].htmlFor) : ui.props.querySelector('.dc-props.dc-block input, .dc-props.dc-block select');
      if (first) { first.scrollIntoView({ block: 'center' }); first.focus(); }
    }, 50);
    if (!keys) print(tr('conn.boxes.opened', { what: describeRef({ kind: 'conn', id }) })); else print(keys.length ? tr('dwg.adj.conn.opened', { list: [...names].join(', ') }) : tr('dwg.adj.conn.opened-none'));
  }

  // ---- in-page question dialog (never window.confirm) ----
  ST.lastFocus = null;
  function restoreFocus() {
    const t = ST.lastFocus && document.contains(ST.lastFocus) && !ST.lastFocus.disabled ? ST.lastFocus : ui.tools.querySelector('[data-act="tool:select"]');
    ST.lastFocus = null;
    if (!t) return;
    if (document.activeElement === t) t.blur();
    t.focus({ preventScroll: true });
  }
  function ask({ title, text, buttons }) {
    return new Promise((done) => {
      ST.lastFocus = document.activeElement;
      const dlg = el('dialog', { className: 'dc-dialog dc-ask', 'aria-labelledby': 'dc-ask-h' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-ask-h' }, title)),
        el('p', { className: 'dc-ask-text dlg-body-cc' }, text),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, ...buttons.map(([key, label, cls]) => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: { key } }, label))));
      let result = 'cancel';
      dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-key]'); if (b) { result = b.dataset.key; dlg.close(); } });
      dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); done(result); });
      root.append(dlg);
      dlg.showModal();
      dlg.querySelector('button[data-key="cancel"]')?.focus();
    });
  }

  // ---- keys ----
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const menu = root.querySelector('details.dc-menu[open]');
    if (menu && e.key === 'Escape') { e.preventDefault(); menu.open = false; menu.querySelector('summary').focus(); return; }
    const t = e.target;
    const typing = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName));
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (e.altKey) return;
      if (e.shiftKey) {
        if (typing) return;
        if (k === 'z') { e.preventDefault(); act('redo'); }
        else if (k === 'v') { e.preventDefault(); act('paste-in-place'); }
        else if (k === 'g') { e.preventDefault(); act('ungroup'); }
        return;
      }
      if (k === 's') { e.preventDefault(); void saveModel(); return; }
      if (k === 'o') { e.preventDefault(); act('open'); return; }
      if (k === 'f') { e.preventDefault(); findBox.focus(); return; }   // find-box-ui.js
      if (typing) return;
      if (k === 'z') { e.preventDefault(); act('undo'); }
      else if (k === 'y') { e.preventDefault(); act('redo'); }
      else if (k === 'c' || k === 'x') {
        if (!selected().length && String(window.getSelection?.() || '')) return;   // copying text from a panel or the status bar
        e.preventDefault(); act(k === 'c' ? 'copy' : 'cut');
      }
      else if (k === 'v') {
        const area = storedArea();
        if (area && ST.tool !== 'paste' && areaClipNewer(area, currentClip(false))) { keyPasteArea(area); return; }   // D8.15: no preventDefault — the paste event decides
        e.preventDefault(); act('paste');
      }
      else if (k === 'd') { e.preventDefault(); act('duplicate'); }
      else if (k === 'a') { e.preventDefault(); act('select-all'); }
      else if (k === 'g') { e.preventDefault(); act('group'); }
      return;
    }
    if (typing || e.altKey) return;
    if (barUi.key(e)) { e.preventDefault(); return; }   // MW.1513: Enter and Backspace while bars are being placed
    if (gwall.key(e) || masonry.key(e) || cover.key(e)) return;
    if (rcPlace.key(e)) return;   // Enter ends a chain of walls and finishes a slab by points; Backspace takes its last corner off
    // FX.852: while an outline is being drawn, Enter makes the plate and Backspace takes the last point off
    if (ST.tool === 'shape' && plateUi.sketching()) {
      if (e.key === 'Enter' && !(t instanceof HTMLElement && t.closest('button, summary, a'))) { e.preventDefault(); plateUi.finishShape(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); plateUi.dropPoint(); return; }
    }
    if (e.key === 'Escape') {
      if (ST.view?.cancelWindow()) { print(tr('sel.window.cancel')); return; }
      if (ST.view?.cancelCorner()) return;
      if (ST.view?.cancelDrag()) return;
      if (editUi.cancelPick()) return;
      if (ST.tool === 'move' || ST.tool === 'split') { const refs = ST.moveRefs, was = ST.tool; setTool('select'); setSelection(refs || []); print(tr(was === 'move' ? 'xf.move.cancel' : 'edit.pick.cancel')); return; }
      if (ST.tool === 'handweld' && handUi.back()) return;
      if (ST.tool === 'background' && ST.refUi?.back()) return;
      if (ST.tool === 'refmodel' && ST.rmUi?.back()) return;
      if (ST.tool === 'cloud' && ST.pcUi?.back()) return;
      if (rcPlace.back() || gwall.back() || masonry.back() || cover.back()) return;
      if (ST.pending) { ST.pending = null; if (ST.view) { ST.view.rubberFrom = null; ST.view.drawOverlay(); } print(tr('app.place.cancelled')); }
      else if (ST.tool === 'paste') { setTool('select'); print(tr('app.paste.cancelled')); }
      else if (ST.tool !== 'select') setTool('select');
      else if (selected().length) act('select-none');
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (selected().length) { e.preventDefault(); deleteSelection(); } return; }
    const tools = { v: 'select', b: 'beam', c: 'column', r: 'brace', p: 'plate', f: 'footing', s: 'stair', m: 'move' };
    if (tools[k]) { e.preventDefault(); setTool(tools[k]); }
  });

  window.detailcraft = {
    get myObjects() { return ST.myObjects; },
    get exportSet() { return exportSet; },   // Finalize and export in SuperCad Studio (SC.7): the outputs with options, no dialogs
    planesUi, snapUi, gridsUi, groupsUi, coverUi: cover, get hidden() { return ST.hidden; },
    get model() { return ST.model; }, get built() { return ST.built; }, get marks() { return ST.marks; }, get schedule() { return ST.schedule; },
    get view() { return ST.view; }, get viewMode() { return ST.viewMode; }, get selection() { return ST.sel; }, get selected() { return selected(); }, get tool() { return ST.tool; },
    get settings() { return ST.settings; }, get toolOptions() { return opts; }, get rcLabels() { return ST.rcb?.labels || new Map(); }, get clicking() { return { title: ST.rmUi?.title() || '', text: (ST.tool === 'refmodel' ? ST.rmUi?.say() : rcPlace.how() || gwall.how() || masonry.how() || cover.how()) || '' }; }, clipboard: () => currentClip(),
    get viewCube() { return ST.viewCube; }, get axisIcon() { return ST.axisIcon; }, cubeView: () => ST.cubeOpts?.getView(),
    setTool, select, setSelection, setView, act, nodeScreen: (p) => ST.view?.toScreen(p),
    drawings: () => makeDrawings(), get openDrawingSet() { return ST.dwgSet; },
    print,   // Studio Live (0.5 LV.22, live.js): its messages
    get analysis() { return ST.analysis; },
    get erection() { return ST.erection; },
    get autopilot() { return ST.autopilot; },
    get congestion() { return ST.congestion; },
    get foundation() { return ST.foundation; },
    get corbel() { return ST.corbel; },
    get dapped() { return ST.dapped; },
    get framing() { return ST.framing; },
    get rc() { return ST.rcUi; }, get rcBuild() { return ST.rcb; },   // 0.9 RC.1 (tests)   // 0.8 EG.6 (tests)   // 0.8 EG.5 (tests)   // 0.8 EG.74 (tests)   // 0.8 EG.73 (tests)
  };
  // the menu styles (0.5 IP.3, input-detailcraft.js + the shell's app-input-ui.js): their messages go to the status line, and
  // letters stay DetailCraft's while a placement or a paste is under way
  window.ccInputHooks = { status: (text) => print(text || ''), busy: () => !!ST.pending || ST.tool === 'paste' || ST.tool === 'move' || ST.tool === 'split' || ST.tool === 'wallcut' || ST.tool === 'walltrim' || ST.tool === 'gwallcut' || ST.tool === 'coveropen' || ST.tool === 'covercut' || ST.tool === 'coverdrain' || !!ST.pickMember };

  // ---- autosave and crash recovery (0.4 1.2): the open model is the document ----
  const autosave = new Autosave({ app: 'detailcraft' });
  // 0.10 PERF.24: the first copy is the whole model, then only what each edit changed (lib/history; the open model is followed when a file opens)
  // while a teacher looks in on a student's file (live-classroom.js) nothing is written: the copy kept is of the own file
  const openJournal = followJournal(() => ST.model.autosaveJournal());
  let lastEpoch = null;
  const ownJournal = {
    base: () => (globalThis.ccClassLookIn ? null : openJournal.base()), delta: () => (globalThis.ccClassLookIn ? null : openJournal.delta()),
    epoch: () => (globalThis.ccClassLookIn ? lastEpoch : (lastEpoch = openJournal.epoch())),
  };
  const adoc = autosave.doc({ id: 'open', name: ST.model.state.name, journal: ownJournal });
  ST.copyPending = false;
  const onCentral = !!document.querySelector('meta[name="dc-central"]');   // central.js keeps what the server has not got
  function refreshAutosave() {
    if (globalThis.ccClassLookIn || (onCentral && (!ST.central || ST.central.active))) return;
    if (ST.model.dirty) { adoc.rename(ST.model.state.name); adoc.changed(); ST.copyPending = true; }
    else if (ST.copyPending) { adoc.clean(); ST.copyPending = false; }
  }
  window.detailcraftAutosave = autosave;
  // automated browsers (tests, which leave edits open mid-run) see "Recover your work?" only when they ask: ?autosave=offer
  if (!onCentral && (!navigator.webdriver || new URLSearchParams(location.search).get('autosave') === 'offer')) autosave.offer({
    onRecover: async (rec) => {
      const text = rec.data?.kind === 'chunks' ? recoverText(rec) : rec.data?.text;
      if (typeof text !== 'string') throw new Error('This copy is empty.');   // i18n-ignore: shown by the shell's dialog for a damaged copy
      if (!(await confirmDiscard())) throw new Error('Kept the open model.');  // i18n-ignore: the copy stays, the shell says why
      const m = new Model();
      const { warnings, left } = m.load(text);
      if (left.length && !(await openCut({ name: m.state.name }, left))) throw new Error('Kept the open model.');  // i18n-ignore: the copy stays, whole
      m.takeIdBlock();                      // 0.11 DC.27
      m.savedVersion = -1;                  // recovered work is not saved to a file yet
      setModel(m);
      setTool('select');
      print(tr('file.recovered', { name: m.state.name }) + (warnings.length ? ' ' + warnings.join(' ') : ''));
      refreshAutosave();
      return adoc.save();                   // false = no new copy could be written: the old one is kept
    },
  });

  refresh();
  setView('3d');
  print(tr('app.status.ready'));
  /** The model object an exported IFC element came from (0.7.1 71.25): ifc.js names parts 'part' + id and footings 'footing' + id. */
  ST.guidMap = null;
  ST.guidBuilt = null;
  ST.guidName = null;
  function refOfGuid(g) {
    if (ST.guidBuilt !== ST.built || ST.guidName !== ST.model.state.name) {
      ST.guidBuilt = ST.built; ST.guidName = ST.model.state.name; ST.guidMap = new Map();
      const seed = (k) => guidFor(guidSeed(ST.model.state) + k);
      for (const p of ST.built.parts) { const r = p.member ? { kind: 'member', id: p.member } : p.conn ? { kind: 'conn', id: p.conn } : p.stair ? { kind: 'stair', id: p.stair } : null; if (r) ST.guidMap.set(seed('part' + p.id), r); }
      for (const f of ST.model.state.footings) ST.guidMap.set(seed('footing' + f.id), { kind: 'footing', id: f.id });
      for (const w of ST.model.state.masonry || []) ST.guidMap.set(seed('masonry' + w.id), { kind: 'masonry', id: w.id });
      for (const [key, id] of coverKeys(ST.model.state, ST.built, true)) ST.guidMap.set(seed(key), { kind: 'cover', id });
    }
    return ST.guidMap.get(g) || null;
  }
  // ---- SC.5 (sc-r5-select): the pick is announced to the page (SuperCad Studio hears `cc-pick` and keeps one selection across its panels) and a pick from another
  // panel comes back through window.ccPickers.detailcraft. Both are inert outside Super. Ids are the project's object registry's: a member by its id, `conn:<id>`,
  // `footing:<id>`, `stair:<id>`. Each ref also carries the GlobalIds its parts get in the IFC export (ifc.js: stable), so the same steel in the building model is
  // found; a ref that is a GlobalId is taken back to the member, connection, stair or footing it came from (refOfGuid).
  const PICK_PREFIX = { member: '', conn: 'conn:', footing: 'footing:', stair: 'stair:' };
  const pickRefKey = (r) => r.kind + '\u0001' + r.id;
  function guidsOfRef(r) {
    if (!ST.built) return [];
    refOfGuid('');   // (re)builds the map for the model as built now
    if (ST.pickGuids?.map !== ST.guidMap) { ST.pickGuids = { map: ST.guidMap, by: new Map() }; for (const [g, x] of ST.guidMap) { const k = pickRefKey(x); if (!ST.pickGuids.by.has(k)) ST.pickGuids.by.set(k, []); ST.pickGuids.by.get(k).push(g); } }
    return ST.pickGuids.by.get(pickRefKey(r)) || [];
  }
  function pickRefs() {
    const list = selected().filter((r) => Object.hasOwn(PICK_PREFIX, r.kind)).slice(0, 2000);
    return list.map((r) => { const g = guidsOfRef(r); return { id: PICK_PREFIX[r.kind] + r.id, ...(g.length ? { guid: g[0] } : {}), ...(g.length > 1 ? { aka: g.slice(1, 9) } : {}) }; });
  }
  function announcePick() {
    if (!ST.pickReady) return;
    const refs = pickRefs();
    const key = refs.map((r) => r.id).join(',');
    if (key === ST.pickLast) return;
    ST.pickLast = key;
    try { window.dispatchEvent(new CustomEvent('cc-pick', { detail: { app: 'detailcraft', ids: refs.map((r) => r.id), refs } })); } catch { /* no window */ }
  }
  selListeners.add(announcePick);
  ST.pickReady = true;
  const pickRefOf = (raw) => {
    const id = String(raw ?? '');
    for (const [kind, pre] of Object.entries(PICK_PREFIX)) {
      if (pre ? !id.startsWith(pre) : id.includes(':')) continue;
      const own = id.slice(pre.length), list = kind === 'member' ? ST.model.state.members : kind === 'conn' ? ST.model.state.connections : kind === 'footing' ? ST.model.state.footings : ST.model.state.stairs;
      const o = (list || []).find((x) => String(x.id) === own);
      if (o) return { kind, id: o.id };
    }
    return ST.built && /^[0-9A-Za-z_$]{22}$/.test(id) ? refOfGuid(id) : null;
  };
  /** Show a pick from another panel. → the ids shown, or false */
  function pickApply(refs) {
    const list = (refs || []).slice(0, 5000).map((r) => (r ? pickRefOf(r.id) : null)).filter(Boolean);
    if (!list.length) return false;
    if (ST.tool !== 'select') setTool('select');
    setSelection(list);
    return selected().filter((r) => Object.hasOwn(PICK_PREFIX, r.kind)).map((r) => PICK_PREFIX[r.kind] + r.id);
  }
  (window.ccPickers = window.ccPickers || {}).detailcraft = { apply: pickApply, get: () => { const refs = pickRefs(); return { ids: refs.map((r) => r.id), refs }; }, clear: () => { if (selected().length) setSelection([]); return true; },
    has: (id) => !!pickRefOf(id) };   // has: is this id (or GlobalId) something of the open model? (the same steel in the building model, with no link needed)
  // ---- Problems (0.7.1 → 0.8; docs/0.8-PROBLEMS-SPEC.md): build.js's problems in the shell's ⚠ panel, ⚠ markers in the 3D view and in
  // plan / elevation, accepted problems saved in the file (model.state.problems, one undo step). Only with the shell's module (manifest
  // "problems"); the Problems tab below the view keeps working either way.
  if (document.getElementById('cc-problems')) {
    const go = () => {
      const P = window.ccProblems;
      if (!P) return;
      const src = P.source({ id: 'detailcraft.build', kind: 'check', label: tr('problems.src.build') });
      const label = (r) => { try { return exists(r) ? describeRef(r).replace(/\.$/, '') : ''; } catch (e) { return ''; } };
      ST.problemsSync = () => {
        const named = (v) => (typeof v === 'string' ? byName(v, ST.model.state, ST.marks) : v);   // marks and places instead of the model's own numbers
        src.set(dcProblems(ST.built, ST.model.state, { strings: (langStringsOnce ||= langStrings()), labelOf: label }).map((p) => ({ ...p, text: named(p.text), ...(p.msg ? { msg: { ...p.msg, vars: Object.fromEntries(Object.entries(p.msg.vars).map(([k, v]) => [k, named(v)])) } } : {}) })));
        P.store.loadAccepted(ST.model.state.problems?.accepted || []);
      };
      // an IDS problem (0.7.1 71.25) names the exported element by GlobalId: back to the member, connection, stair or footing it came from
      const refs = (p) => p.about.map((r) => (r.kind === 'element' ? refOfGuid(r.id) : r)).filter((r) => r && ['member', 'conn', 'footing', 'stair', 'rc', 'rcbar', 'rchand', 'weld', 'gwall', 'masonry', 'cover'].includes(r.kind) && exists(r));
      P.adapter({
        t: tr,
        file: () => ST.model.state.name,
        select: (p) => { if (/^cover\./.test(p.code || '') && cover.showProblem(p)) return; if (/^rc\.(dap|corbel)-check$/.test(p.code || '')) { openPlaced(p.code === 'rc.dap-check' ? 'dapped' : 'corbel', p.id.split(':').pop()); return; } if (/^dapped\./.test(p.code || '')) { const id = p.id.split(':').pop(); ST.reportTab = 'dapped'; renderReport(); ui.report.querySelector(`[data-dapped-head="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }); return; } const r = refs(p); if (!r.length) return; if (ST.tool !== 'select') setTool('select'); setSelection(r); if (r.length === 1) print(describeRef(r[0])); },
        focus: (p) => { const at = refs(p).map((r) => (r.kind === 'weld' ? handUi.anchor(r.id) : anchorOf(ST.model.state, r) || rcAnchor(ST.model.state, r))).find(Boolean); if (at) ST.view?.focusPoint(at, 2500); },
        checking: () => ST.late.busy(), settle: () => ST.late.settle(), whenDone: () => ST.late.whenDone(), working: (title, wait) => busy({ title, delayMs: 200, stop: false }, wait),   // the lists are whole when nothing is left to check (late-checks.js)
        saveAccepted: (list) => { edit(tr('problems.undo.accept'), (tx) => tx.setAcceptedProblems(list)); },
      });
      // a concrete element that an elevation cuts away whole: its sign would stand in an empty place
      const cutAway = (r) => { if (r.kind !== 'rc' || ST.view.mode !== 'elevation') return false; const e = ST.model.state.rc?.elements.find((x) => x.id === r.id), c = e ? cornersOf(e) : []; return c.length > 0 && ST.view.cutPlanes().some((q) => c.every((v) => v[0] * q.n[0] + v[1] * q.n[1] + v[2] * q.n[2] + q.d < 0)); };
      if (ST.view) P.markers({
        stage: ui.stage,
        anchor: (p) => refs(p).filter((r) => (r.kind === 'weld' ? !handUi.away(r.id) : !ST.hidden.off?.(refKey(r)) && !cutAway(r))).map((r) => (r.kind === 'weld' ? handUi.anchor(r.id) : rcPlace.signAt(r) || anchorOf(ST.model.state, r, ST.model) || rcAnchor(ST.model.state, r))).find(Boolean) || null,
        version: () => ST.model.version + ':' + ST.hidden.version + ':' + rcPlace.signsNow() + (ST.view.mode === 'elevation' ? JSON.stringify(ST.view.cutPlanes()) : ''),   // where they are is worked out again only when the model, what is hidden, the elevation, or a wall whose middle has to be free changed
        frame: () => {   // toScreen for thousands at once: the rectangles are read one time
          const to = ST.view.screenFn(), c = ST.view.canvas?.getBoundingClientRect?.(), st = ui.stage.getBoundingClientRect(), dx = c ? c.left - st.left - ui.stage.clientLeft : 0, dy = c ? c.top - st.top - ui.stage.clientTop : 0;
          return (pt) => { const s = to(pt); s.x += dx; s.y += dy; return s; };
        },
        // 0.11 UI.17: view.toScreen is canvas-relative and the markers layer sits on the stage; in a layout that puts a region left of or above the
        // canvas (Toolbox, Vector, Pro) the ⚠ marks landed over the toolbox. Add the canvas's offset inside the stage (0 in the classic page).
        toScreen: (pt) => {
          const s = ST.view.toScreen(pt); if (!s) return s;
          const c = ST.view.canvas?.getBoundingClientRect?.(), st = ui.stage.getBoundingClientRect();
          return c ? { ...s, x: s.x + c.left - st.left - ui.stage.clientLeft, y: s.y + c.top - st.top - ui.stage.clientTop } : s;
        },
        onView: (fn) => { const prev = ST.view.onRender; ST.view.onRender = () => { prev?.(); fn(); }; return () => { ST.view.onRender = prev; }; },
      });
      const frameSrc = P.source({ id: 'detailcraft.frame', kind: 'engine', label: tr('problems.src.frame') });
      const extraSrc = P.source({ id: 'detailcraft.erection', kind: 'engine', label: tr('problems.src.erection') });
      const prodSrc = P.source({ id: 'detailcraft.production', kind: 'engine', label: tr('prod.tab') });
      ST.prodSet = (list, how) => prodSrc.set(list, how);
      ST.extraSet = (list, how) => extraSrc.set(list, how);
      const autoSrc = P.source({ id: 'detailcraft.autopilot', kind: 'engine', label: tr('problems.src.autopilot') });
      ST.autoSet = (list, how) => autoSrc.set(list, how);
      const congSrc = P.source({ id: 'detailcraft.congestion', kind: 'engine', label: tr('problems.src.congestion') });
      ST.congSet = (list, how) => congSrc.set(list, how);
      const boltSrc = P.source({ id: 'detailcraft.bolts', kind: 'engine', label: tr('problems.src.bolts') });   // bolts easily mixed up (bolt-warn.js)
      ST.boltSet = (list, how) => boltSrc.set(list, how);
      const coverSrc = P.source({ id: 'detailcraft.cover', kind: 'check', label: tr('cover.check') });   // sheets of roofs and walls (cover/cover-ui.js)
      ST.coverSet = (list, how) => coverSrc.set(list, how);
      const masSrc = P.source({ id: 'detailcraft.masonry', kind: 'check', label: tr('mas.check') });   // walls of block and brick (mas/mas-ui.js)
      ST.masSet = (list, how) => masSrc.set(list, how);
      const studSrc = P.source({ id: 'detailcraft.studs', kind: 'check', label: tr('studs.check') });   // shear studs under a slab on steel deck (cover/stud-ribs-ui.js)
      ST.studSet = (list, how) => studSrc.set(list, how);
      const rcSrc = P.source({ id: 'detailcraft.rebar', kind: 'check', label: tr('problems.src.rebar') });   // 0.9 RC.1: laps, anchorage, cover, spacing, steel
      ST.rcSet = (list, how) => rcSrc.set(list, how);
      // 0.10 BK.20: the shared LOD 350 interface rules, read on DetailCraft's walls with openings (framed panels, concrete walls): advisory
      const ifaceSrc = P.source({ id: 'detailcraft.interfaces', kind: 'check', label: tr('problems.src.interfaces') });
      ST.ifaceSet = (list, how) => ifaceSrc.set(list, how);
      const fndSrc = P.source({ id: 'detailcraft.foundation', kind: 'engine', label: tr('problems.src.foundation') });
      ST.fndSet = (list, how) => fndSrc.set(list, how);
      const cbSrc = P.source({ id: 'detailcraft.corbel', kind: 'engine', label: tr('problems.src.corbel') });   // MW.1055
      ST.cbSet = (list, how) => cbSrc.set(list, how);
      const deSrc = P.source({ id: 'detailcraft.dapped', kind: 'engine', label: tr('problems.src.dapped') });   // MW.1413
      ST.deSet = (list, how) => deSrc.set(list, how);
      const brkSrc = P.source({ id: 'detailcraft.breakit', kind: 'engine', label: tr('problems.src.breakit') });
      ST.breakSet = (list) => brkSrc.set(list);
      ST.breakSet(ST.breakProblems);
      const supSrc = P.source({ id: 'detailcraft.supply', kind: 'engine', label: tr('problems.src.supply') });
      ST.supplySet = (list) => supSrc.set(list);
      ST.supplySet(ST.supply ? ST.supply.problems() : []);
      const frmSrc = P.source({ id: 'detailcraft.framing', kind: 'engine', label: tr('problems.src.framing') });
      ST.frmSet = (list, how) => frmSrc.set(list, how);
      const consSrc = P.source({ id: 'detailcraft.constructability', kind: 'engine', label: tr('problems.src.constructability') });
      ST.consSet = (list, how) => consSrc.set(list, how);
      const failSrc = P.source({ id: 'detailcraft.late', kind: 'check', label: tr('problems.src.build') });
      ST.failSet = (list) => failSrc.set(list);
      ST.frameProblemsSet = (list) => frameSrc.set(list);
      if (ST.frameProblems) ST.frameProblemsSet(ST.frameProblems);
      ST.late.start();
    };
    if (window.ccProblems) go(); else document.addEventListener('cc-problems-ready', go, { once: true });
  }
  // ---- Check against IDS (0.7.1 71.25; ids-ui.js, cc-ids in ./ids/): the IFC this model exports (writeIfc, read back by cc-ifc) against the
  // client's IDS, remembered in the file (state.ids, one undo step); failures in the shell's Problems, named by the export's GlobalIds
  // (guidFor(model name | part id): stable, so refOfGuid finds the member, connection, stair or footing a click should select)
  ST.idsUi = mountIds({
    root, el, t: tr, print,
    ifc: async () => {
      if (!hasSolid({ built: ST.built, model: ST.model, rcb: ST.rcb })) throw new Error(tr('app.export.nothing'));
      const { IfcFile } = await import('./ifc/model.js');
      return IfcFile.open(new TextEncoder().encode(writeIfc(ST.model.state, ST.built, ST.marks, ST.schedule, {})));
    },
    readRecord: () => (ST.model.state.ids ? { ...ST.model.state.ids, text: ST.model.idsText() } : null),
    // the text once in model.idsTexts, the undo step holds only { name, hash } (lead 2026-10-26: no IDS text in the snapshots)
    writeRecord: (rec) => edit(tr(rec ? 'ids.undo.set' : 'ids.undo.clear'), (tx) => tx.setIds(rec ? { name: rec.name, hash: ST.model.idsTexts.put(rec.text) } : null)),
  });
  window.detailcraftIds = ST.idsUi;   // for tests (tools/ids/browser-detailcraft.mjs)
  // workspace layouts (Settings › Global › Layout; 0.7 WS.13): the shell's engine builds the chosen layout, workspace-detailcraft.js fills it
  import('./workspace-detailcraft.js').then((m) => m.mountDetailcraftWorkspace({ root, dc: window.detailcraft })).then((w) => { ST.workspace = w; })
    .catch((err) => { console.warn('DetailCraft: no workspace layouts —', err?.message || err); document.documentElement.removeAttribute('data-cc-ws-boot'); });   // i18n-ignore: a console note
  // desktop: the file the app was started with (double-click, "Open with")
  fileHost.launchFiles().then((files) => { if (files?.[0]) openFile(files[0]); }).catch(() => {});
  // Studio Live from a link (#live=<code> on a host's LAN page, ?live=<ROOM>#<secret> from an invite): join; the model comes from the host
  if (/[#&]live=|[?&]live=/.test(location.hash + location.search)) import('./live.js').then((m) => m.joinFromPage(window.detailcraft, fileHost), (err) => print(err.message));
  if (onCentral) Promise.all([import('./central.js'), import('./central-ui.js')]).then(async ([c, u]) => {
    window.detailcraft.central = { saved: renderBar };
    const meta = JSON.parse(document.querySelector('meta[name="dc-central"]').content), cover = u.coverUp(root, meta.name);
    try { ST.central = await c.startCentral(window.detailcraft, fileHost, meta); } catch (e) { cover.say(tr('central.err.start')); throw e; }
    u.mountCentral(window.detailcraft, ST.central, { root, fileHost, print, cover, again: () => renderProps() });
    const q = /^#compare=(\d{1,12})$/.exec(location.hash)?.[1];   // "Compare" on the project's page of the server
    if (q !== undefined) { history.replaceState(null, '', location.pathname); let off = null; const go = () => { if (ST.central.status !== 'on' || off === true) return; off?.(); off = true; ST.reportTab = 'compare'; renderReport(); void ST.compareUi.server.open(Number(q)); }; off = ST.central.on(go); go(); }
  }).catch((err) => { console.error(err); print(tr('central.err.start')); });
  // another app handed a file over ("Open in DetailCraft" in BimCraft: ?handoff=<id>, 0.4 1.5 / handoff.js): open it as if dropped
  const hid = handoffParam(location.search);
  if (hid) {
    history.replaceState(null, '', location.pathname);
    print(tr('handoff.wait'));
    takeHandoff(hid).then((got) => {
      if (got?.file) { openFile(got.file); return; }
      print(tr('handoff.gone'));
    }).catch(() => print(tr('handoff.gone')));
  }
}
