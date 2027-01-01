/* SPDX-License-Identifier: Apache-2.0 */
/**
 * model.js — the DetailCraft model and its one edit path. No DOM.
 *
 * state = {
 *   format: 'detailcraft', version: 1, name,
 *   grids: { x: [{label, at}], y: [{label, at}] }   x-grids are lines x = at (labels 1, 2, 3 …),
 *                                                     y-grids are lines y = at (labels A, B, C …)
 *                                                     a grid may carry `depth` (mm): its elevation's own depth (0.12 DC.132)
 *   moreGrids, gridLevels, workPlanes   optional: turned, skewed and radial grids beside this one, the levels it stands on (grids.js), planes kept with a name (work-plane.js)
 *   titleFields: [{ label, value }]   optional: the model's own title block fields, in the order they are printed (title-fields.js); absent = none
 *   elevDepth: mm   optional (0.12 DC.132): the default depth of an elevation, each side of its grid line; absent = 1000 (elevdepth.js)
 *   levels: [{ name, z }]                              sorted by z
 *   members: [{ id, type: beam|column|brace|plate, profile, material, start:[x,y,z], end:[x,y,z],
 *               rotation (deg), position: top|middle|bottom, name,
 *               cuts:  [{ id, kind: 'cope', end: start|end, side: top|bottom, length, depth, depthIn? (depth at the inside corner, when the cut runs at an angle), r? (inside corner radius) } | { id, kind: 'plumb', end, back } | { id, kind: 'skew', end, web, flange, back }],   an end cut at an angle (geom.js cutFace)
 *                       | { id, kind: 'saddle', end, d, angle, turn, offset, shift, gap }   a round tube's end on another round tube (saddle.js)
 *               holes: [{ id, face: web|top|bottom|plate, x, y, d, slot?, wall?, cone? }] }]   x from the part's cut start, y across
 *                       slot { run, a }: a slotted hole (slot.js) · wall 1|-1: through one wall of a tube only, the one at +u or at -u ·
 *                       cone { D, angle, side }: a countersink (prep.js)
 *               preps: [{ id, edge, type, angle, land, gap, side }], optional, on a plate: its edges prepared for welding (prep.js)
 *               locked: true, optional: may not be changed until it is unlocked (lock.js)
 *               curve { rise, axis: strong|weak }, optional: rolled to an arc over its line (curve.js; the file is then written as
 *               version 8, so an older build refuses it rather than drawing it straight) · or { kind: 'runs', runs } | { kind: 'helix', R, turn, H, axis, side }: several
 *               straight and curved runs, or a helix, from start to end (curve-line.js; version 14)
 *               camber mm, optional, on a beam that is not rolled: bent up at mid-length before it is loaded; a shop note, the model stays straight ·
 *               studs { d, length, rows, gage, mode, … }, optional, on a beam: shear studs on its top flange (both: studs.js; the file is then version 6, so an older build refuses it rather than leave them out)
 *               react { start?, end?, asd? }, optional, on a beam, column or brace: the forces the engineer gives at its ends (end-force.js); file version 65
 *               finish text, optional: how the surface is finished (galvanized, primed …); two pieces with other finishes have other marks (version 10)
 *               bends [{ at, angle, r? }], optional, on a rectangular plate: bent on a press brake across its width (bend.js; version 8 too)
 *               shell { kind, … }, optional, on a plate: rolled, conical or twisted (shell.js); its section follows from its pattern, it has no holes, cuts or outline of its own; written as version 13
 *               FX.852, all optional: outline { pts, inner? } (a plate of any shape, plate.js; the file is then written as version 3,
 *               so an older build refuses it rather than cutting a rectangle) · attach (the id of the member this one is welded to: one
 *               assembly) · weld (that fillet's size, mm) · asmAs beam|column (the assembly mark family of a built-up main part) ·
 *               builtup { d0, d1, bf, tf, tw } on the web of a tapered welded I-beam, and role web|top|bottom on its three plates
 *   connections: [{ id, type: 'endplate', beam, end: start|end, column, params }
 *                 { id, type: 'baseplate', column, params }
 *                 { id, type: 'splice', a, aEnd: start|end, b, params }   (0.4 D21)
 *                 { id, type: 'purlin', purlin, support, params }   a purlin over a beam (purlin.js)
 *                 { id, type: 'gusset', brace, end: start|end, support, params }   (0.4 D22)
 *                 { id, type: 'mitre', a, aEnd: start|end, b, bEnd: start|end, params }]   (0.7.1 71.20; same file version: an
 *                 older build drops it as an unknown connection type, with a warning)
 *   footings: [{ id, x, y, top, L, B, H, rotation, concrete, mat:{…}, starters:{…}, phase }]
 *   bolts: [{ id, d, length, grade, kind: BOLT|ANCHORBOLT, head, axis, phase }]   loose bolts, from an IFC import (0.4 D11):
 *           they stay where they are (connections make their own bolts)
 *   stairs: [{ id, x, y, z, dir, rise, going, width, maxRiser, stringer, tread:{ t, nosing }, material, phase }]   (0.4 D23,
 *           stair.js; built into stringers and treads by build.js; an older file without it opens with none)
 *   gens: [{ id 'z<n>', kind: truss|portal|purlins|spiral|shell|tank, rec, phase, made, detached?: [keys] }]   (gen-kinds.js) the forms whole pieces of structure were made with. Their members carry
 *         gen '<id>:<key>' as a rack's do. The key is there only while there is a form
 *   plant: [{ id 'w<n>', kind: rack|platform|guard|ladder, rec, phase, detached?: [keys] }]   (0.13 FX.745, plantsteel/plantsteel.js) plant steel records. A rack
 *           or platform makes REAL members, each tagged `gen: '<plant id>:<key>'` (a member's own id stays m<n>: a file reload renumbers any other
 *           form of id, which would orphan its connections); a guard, a ladder and a platform's deck are parts build.js makes from the record.
 *           Optional: an older build drops the key and the `gen` tags (same file version)
 *   profiles: [custom parametric profiles]   (profiles.js cleanCustom; rev: how often one was changed here, see sizesSaid there)
 *   uid: 16 hex digits, the model's own number: the IFC ids start from it; a file from before it has none (its name is used)
 *   phases: [{ n, name }]            (0.4 D13, format version 2) phase numbers 1–999; name '' = "Phase n"
 *   issues: [{ sheet, number, rev, date, note, hash, parts?, covers?, qty?, tbHash?, copy?, lang?, plain?, id }]   drawing issue log (0.4 D17, issues.js; parts 0.4 D19); id = sheet|rev, worked out when read.
 *           The sheet as it was issued is in model.issueCopies under `copy` (issue-copies.js), outside undo, and in the file as issueCopies: [text]
 *   genericWalls: [{ id 'c<n>', phase, no, type, a, b, z0, z1, t, … }]   walls that only stand for something that is not detailed (gwall.js): no marks, no quantities; optional, file version 63
 *   masonry: [{ id 'i<n>', phase, no, a, b, z0, z1, piece, joint, head, bond, start, … }]   walls laid by pieces, of block or brick (mas/mas-rec.js): their courses and cuts are worked out, not stored; optional, file version 76, and 78 when one is confined (way, conf: mas/confined-rec.js): its castillos, dalas and bars are worked out too
 *   codes: { masonry }   the masonry code of the project as its file writes it (codes/codes.js); optional, file version 78. That of the steel is in analysis, that of the concrete in rc.settings
 *   covers: [{ id 'l<n>', phase, no, kind, on?, … }], coverShapes: [{ id 'l<n>', … }]   surfaces of ribbed sheets, one record each, and the shapes somebody typed for them (cover/cover-rec.js, cover/shapes.js); optional, file version 66, and 67 when a shape has legs, laps by slope, a table of gauges or what else came with the assistant, and 68 when one is a standing seam, says how far apart its supports may be, has its side lap by the total width, or has a printed pitch beside its cover, or a gauge with a weight and no thickness
 *   trimShapes: [{ id 'l<n>', name, legs, … }]   trims of this project (cover/trims.js); those of the edges of a surface are in its `trims`; optional, file version 69 when there is one of the two. Its gutters are in its `drains` (cover/drains.js): file version 72, as is a trim in a valley. A steel deck, and a slab without bottom bars, which is made for one: file version 73 (cover/deck.js). Its pour stops (cover/stop-rec.js), and the studs of a beam in its ribs: file version 74
 *   keptMarks: [{ id, m, p, s, ids }]   marks that stay as issued (kept-marks.js); optional (absent = none; an older build drops the key, same file version)
 *   dimEdits: [{ id, sheet, own?, key, hide?, shift? }]   dimensions moved or hidden on a drawing (dim-adjust.js); optional, as keptMarks
 *   annots, sheetEdits, sheetOpts, userViews, partSheets, sheetSetup   what a person adds to or changes on the drawings, and the project's own
 *           drawing settings (shapes and cleaners: sheet-state.js); each optional. A file with any of the first five is version 7
 *   numbering: { perPhase, scheme? } marks counted per phase ("2-b1") when more than one phase is used; scheme: prefixes and
 *                                    zero padding of the marks (numbering.js), e.g. from a project template; shopBolts: true: pieces with other
 *                                    shop bolts have marks of their own also where they were issued with one (bolt-alike.js; file version 20)
 *                                    rules: the project's own mark rules (mark-rules.js) in place of a scheme; with them, or a kept mark or a finish
 *                                    an older build does not know, the file is version 10
 *   problems: { accepted: [{ id, by, reason, date, fp }] }   (0.7.1 → 0.8, docs/0.8-PROBLEMS-SPEC.md) the problems accepted as intended;
 *           optional (absent = none; an older build drops the key, same file version)
 *   ids: { name, hash }              (0.7.1 71.25) the client's IDS this model's IFC export is checked against (ids-ui.js); optional,
 *           an older build drops the key. The text is kept once in model.idsTexts (outside the undo snapshots; lead 2026-10-26) and
 *           written into the file as ids.text by toJSON()
 *   pictures: [{ id, name, hash, px, mmPerPx, x, y, z, opacity, size }]   (0.8 D8.15, picture.js) reference pictures (a copied
 *           area of a sheet) lying on a level; optional, an older build drops the key (same file version). The PNG is kept once
 *           in model.pictureSrcs by hash (outside the undo snapshots, as the IDS text) and written into the file as src by toJSON()
 *   backgrounds: [{ id 'u<n>', name, kind, mark, hash, plane, … }]   (ref-rec.js) drawings somebody else made, laid under the model; optional, file version 10. A file kept in
 *           the model is once in model.refFiles by hash (outside the undo snapshots) and in the file as refFiles: [text] by toJSON()
 *   pointClouds: [{ id 'pc-<n>', name, kind, mark, count, most, k, up, b, p, q, show, … }]   (pc-rec.js) laser scans beside the steel: only what they are and where they lie, never their points
 *   refModels: [{ id 'rm-<n>', name, kind, mark, hash, k, up, b, p, q, … }]   (rmod-rec.js) other trades' 3D models beside the steel; clashRules: [{ id, kind, a, b, gap }] (clash-rules.js);
 *           clashBook: [{ id, rule, a, b, state, … }] (clash-book.js); each optional, file version 11. A model's file is in refFiles like a background's
 *   prodStages, prodLog, lots, bundles, loads: what was done of each piece, the shop's lots and the truck loads (prod-rec.js); optional, file version 12
 *   versions: [{ id, name, note, by, date, hash, n }]   (ver-rec.js) versions of the model kept with a name; optional, file version 12; what each holds is in refFiles too
 *   plateNests: [{ id, name, set, shapes, sheets, out }]   (pnest-rec.js) plates laid on sheets for cutting; optional, file version 13
 *   reportFormats: [{ id 'rf-<n>', name, list, cols, … }]   (orep-rec.js) the project's own report formats; optional, file version 17
 *   barLists: [{ id 'bl-<n>', no, at, rows, … }]   (bar-list-rec.js) the lists of bars that were sent; optional, file version 21, as whatever else bars2.js names
 *   sendings: [{ id 'sn-<n>', no, name, at, asm, part, sheets, file, … }]   (send-rec.js) what was sent to production; optional, file version 27; the lists and NC files of each are in refFiles too
 *   topics: [{ id, title, status, comments, views, … }]   (bcf-rec.js) issues exchanged with other programs; optional, file version 11; their files are in refFiles too
 *   rc: { settings, elements: [{ id 'r<n>', kind beam|column|slab|wall, phase, … }], loose: [{ id 'x<n>', bar, db, pts, rc, mark, host? }] }
 *           (0.9 RC.1, rc-detail.js over cc-rc in ./rc/) reinforced concrete elements with their bars, and bars read from an IFC file;
 *           optional, an older build drops the key (same file version)
 *   weldQc: { cls, conn: {id:{cls,treatment}}, asm: {main part id:{…}}, treatments }   (MW.659, weld-list.js) what a person says about the derived welds;
 *   welds: [{ id 'y<n>', no, on: [part, part], at, type, … }]   welds put in one by one (hand-welds.js); absent when there are none; written as version 8
 *   spotWelds: [{ id 'q<n>', p, on, d?, name? }]   (MW.659) spot welds read from a CSV file. Both optional, an older build drops them (same file version)
 *   copyOf: { project, q, w }   w: its own clock (copy-clock.js); only in a copy taken from the shop's server (server/): which project and which moment, so it can be brought back. An older build drops it
 *   edgeWelds: [{ id, on, edge, from, length, size, side }]   (FX.1358, edge-weld.js) fillet welds along plate edges; optional; written as version 55
 *   A loose bolt may carry `on` (a plate member's id), as a spot weld does: it then moves with that plate.
 *   connRules: { v, rules, after?, from? }   (conn-rules.js) which connection goes at each place; optional, file version 65; a connection one of them made has `by` (conn-by.js)
 *   groups: [{ id 'o<n>', name, of: [{ p: the id of a piece }] }]   (groups.js) named groups of pieces, for selecting them; optional, file version 62
 *   seq: next id number
 * }
 * Members and footings carry `phase` (a number in phases; 1 when a version 1 file is opened). A connection is in the
 * phase of its main member (the beam of an end plate, the column of a base plate). A phase a member names that the
 * list lacks is added (a pasted part from another model brings its phase along).
 * Every edit goes through `change(label, fn)` — one undo step (JSON snapshots, 200 deep).
 * `load(json)` checks an untrusted file field by field.
 */
import { usesNewerAnalysis, usesSaid, usesHeld } from './analysis-newer.js';
import { cleanReact, usesReact } from './end-force.js';   // the forces given at the ends of a member
import { usesConnRules, cleanRules as cleanConnRules, RULES_MAX as CONN_RULES_MAX } from './conn-rules.js';   // which connection goes where
import { cleanBy, ruleIdOk, stamp } from './conn-by.js';   // what a connection remembers of its rule
import { usesGroups, readGroups, tidyGroups, joinGroupOf } from './groups.js';
import { MATERIALS } from './materials.js';
import { boltsWith } from './bolt-holes.js';
import { phaseCount } from './phase-use.js';
import { getProfile, cleanCustom, plateName, holeFaces, newSection, badPlateSizes } from './profiles.js';
import { cleanKept } from './kept-marks.js';
import { isCoverMark } from './cover/marks.js';
import { cleanScheme, RULE_MARK_RE } from './numbering.js';
import { cleanRules, badRules, usesRules as usesMarkRules, FINISH_LEN } from './mark-rules.js';
import { copeRMax } from './cope.js';
import { cleanDimEdit } from './dim-adjust.js';
import { readCopies, copyPictures } from './issue-copies.js';   // the sheets as they were issued
import { SHEET_LISTS, SHEET_KEYS, usesSheets, cleanSetup as cleanSheetSetup, recId, recordId } from './sheet-state.js';
import { SIGNED_KEYS, paramLabel, zeroSizes, plateSizeError, renamedParams, slotsUp, COUNT_KEYS, COUNT_OR_NONE_KEYS, settingError } from './connections.js';
import { DEFAULTS_OF, membersOf, mainOf, kindOfType, kindAsk, laterParams, newParams, cleanFields, mapExtra, needsConnVersion, usesJoined, usesHat } from './conn-kinds.js';
import './conn-all.js';   // every kind of connection there is
import { lockGuard } from './lock.js';
import { cleanSaddle } from './saddle.js';
import { cleanPartCut, isPartCut, isEndCut } from './part-cuts.js';   // slots in tubes
import { BARS, FOOTING_DEFAULTS, cleanFooting } from './rebar.js';
import { STAIR_DEFAULTS, cleanStair, stairError } from './stair.js';
import { dropPicked, stairRods, stairPatch, numbered } from './stair-model.js';   // stairs with turns, landings and storeys
import { cleanGen, tagOf, MAX_GENS, usesPurlins, usesEndWalls, usesTrussFrames, usesLongFrames, usesJoists, usesWindows } from './gen-kinds.js';   // trusses, portal frames and spiral stairs made from a form
import { clean as plantClean, build as plantBuild } from './plantsteel/plantsteel.js';   // 0.13 FX.745: the plant steel generator (lib/plantsteel)
import { cleanAnalysis } from './analysis.js';
import { readSupply } from './lib-supply/supply.js';   // 0.8 round 3 (EG.51): the supplier stock rows kept in the file
import { cleanFraming } from './framing.js';   // 0.8 EG.6: timber and light-gauge framing panels
import { cleanCorbels, cleanCorbelHost } from './corbel.js';   // MW.1055: corbels checked to ACI 318-19 16.5
import { cleanDappedList, cleanDapHost } from './dapped.js';   // MW.1413: dapped beam ends
import { cleanFoundation } from './foundation.js';   // 0.8 EG.5: soil settings and column loads of the footing checks
import { usesRollSet } from './roll-set.js';
import { cleanSetup as cleanErection } from './erection.js';   // 0.8 EG.72: the crane setup of the erection movie
import { cleanAcceptedDc } from './problems-detailcraft.js';
import { cleanIdsRecord, cleanIdsRef, idsHash, idsTextStore } from './ids/record.js';   // 0.7.1 71.25 (cc-ids, lib/ids synced)
import { cleanPicture, readPictures, MAX_PICTURES } from './picture.js';   // 0.8 D8.15: reference pictures (a copied area of a sheet)
import { columnPieces } from './rc-cut.js';   // a concrete column divided in height
import { cleanRc, cleanOne, errText, shapeClash, mergeInto, cleanSettingsRc, MAX_ELEMENTS, ctxOf, barOf } from './rc-detail.js';
import { cleanSheetType } from './rc/mesh.js';   // 0.9 RC.1: reinforced concrete detailing
import { cleanSlot } from './slot.js';
import { t } from './i18n.js';
import { cleanTemplate, withTemplate, MAX_TEMPLATES } from './conn-templates.js';   // 0.14 MW.502: connection templates kept in the project
import { cleanOutline, fitOutline, isRectangle, rectOutline } from './plate.js';   // FX.852: plates with any outline
import { usesFiller, cleanFiller, MAX_FILLERS } from './weld-filler.js';   // the filler metal of the welds
import { cleanEdgeWeld, MAX_EDGE_WELDS } from './edge-weld.js';   // FX.1358
import { sameProfile, sameSizes } from './profiles.js';
import { keepPrints } from './gen-make.js';
import { profileKey, profileUsers, usersText, eachSection, eachText, NAMED } from './profile-edit.js';
import { cleanWeldQc, cleanSpot, cleanTreatments, CLASSES, MAX_SPOTS } from './weld-list.js';   // MW.659: execution class, treatment, spot welds
import { cleanPrep, cleanCone, prepProblem, coneProblem, coneWall, MAX_PREPS } from './prep.js';   // FX.1153/FX.1154: weld edge preparation and cone holes
import { followPreps } from './prep-follow.js';
import { cleanHandWeld, ownerOf, followWeld, nextNo, cleanNo, MAX_HAND_WELDS } from './hand-welds.js';   // welds put in by hand
import { cleanBuiltup } from './builtup.js';   // FX.852: the tapered welded I-beam
import { frame, add, mul, voffFor, toWorld, toLocal } from './geom.js';
import { cleanElevDepth, ELEV_DEPTH_MIN, ELEV_DEPTH_MAX } from './elevdepth.js';   // DC.132: how deep an elevation looks
import { putGrid, dropGrid, setGridLevels, followLevels, readGrids, usesGrids, moreNodes, moreNodeAt } from './grids.js';   // further grids beside the first
import { putPlane, dropPlane, readPlanes } from './work-plane.js';   // planes kept with a name
import { cleanTitleFields, TITLE_FIELDS } from './title-fields.js';
import { ChunkHistory, chunkJournal, recoverState, recoverExtras, join } from './history/index.js';
import { openBlock, nextNumber, savedCounter, dropBlocks, idNumbers, narrowIds, maxOf, OLD_LIMIT, FILE_IDS } from './history/ids.js';   // 0.11 DC.27: each session's ids from its own random tag   // 0.10 PERF.21 / PERF.24: undo by change records, autosave that writes what changed
import { cleanPlaced, placedGroups, MAX_PLACED } from './rc/handbars.js';   // MW.1513: bars placed by hand
import { elementBars } from './rc/elements.js';
import { usesShapes, topsMost } from './rc/outline.js';   // walls with a sloped top, slabs by points
import { splitWall, crossesCut, placeOn, CUT_WORD } from './rc-place.js';
import { usesGeneric, checkGeneric, patchGeneric, cleanGeneric, splitGeneric, numberedGeneric, LIMITS as GWALL } from './gwall.js';   // generic walls
import { sayWhy } from './gwall-edit.js';
import { usesMasonry, mostOf, roomFor, checkMasonry, patchMasonry, numberedMasonry, fromGeneric, LIMITS as MASONRY } from './mas/mas-rec.js';   // walls of block or brick
import { sayWhy as masonryWhy } from './mas/mas-words.js';
import { usesUnknownCode, cleanCode, cleanCodes, codesOf } from './codes/codes.js';
import { usesConfined } from './mas/confined-rec.js';   // with castillos and dalas
import { usesCovers, usesSkylights, checkCover, cleanCover, patchCover, numberedCover, settleCovers, placeOf as placeOfCover, LIMITS as COVER } from './cover/cover-rec.js';   // surfaces of sheets
import { shapeOf as sheetShape, checkShape, cleanShape, usesProfiles, usesSeams, OWN as OWN_SHAPES } from './cover/shapes.js';
import { usesTrims, checkTrimShape, cleanTrimShape, lostTrims, TRIM } from './cover/trims.js';
import { usesDrains, lostDrains } from './cover/drains.js';   // gutters and downspouts of roofs
import { usesDecks, badDeck, tidyTreats } from './cover/deck.js';   // steel deck
import { usesStops } from './cover/stop-rec.js';   // … and the pour stops at its edges
import { usesMeshPoints } from './rc/mesh-ring.js';
import { usesArc } from './rc/wall-arc.js';
import { usesCoverRules } from './clash-rules.js';
import { refitDeck } from './cover/deck-refit.js';
import { coverWhy, shapeWhy, trimWhy } from './cover/cover-words.js';
import { tessellate } from './rc/bars.js';
import { splitRec } from './rc/barops.js';   // MW.1656
import { cleanJoist } from './joist-shape.js';
import { cleanCurve, riseFits } from './curve.js';   // a member rolled to an arc
import { shapeFault } from './curve-shape.js';   // … to several runs, or a helix
import { cleanBends, check as checkBends, MAX_BENDS } from './bend.js';   // a plate bent on a press brake
import { shellMember, MAX_SHELLS } from './shell-part.js';   // a plate rolled, conical or twisted
import { cleanCamber, cleanStuds, usesRibStuds, CAMBER_MAX } from './studs.js';   // a beam's camber and its shear studs

import { readBackgrounds, namedFiles } from './ref-state.js';   // drawings laid under the model
import { readClouds } from './pc-state.js';
import { readRefModels } from './rmod-state.js';   // other trades' 3D models beside the steel
import { cleanRules as cleanClashRules, isCloud } from './clash-rules.js';
import { cleanBook } from './clash-book.js';
import { PROD_KEYS, readProduction, usesProduction } from './prod-rec.js';   // the production: stages, lots, truck loads
import { readRefFiles, fileHash } from './ref-rec.js';
import { readFormats, usesFormats, usesSiteFields, usesSheetFormats, usesDrainFormats, usesStopFormats } from './orep-rec.js';   // the project's own report formats
import { readNests, usesNests } from './pnest-rec.js';   // plates laid on sheets
import { readVersions } from './ver-rec.js';   // versions kept with a name
import { readTopics } from './bcf-rec.js';   // issues exchanged with other programs
import { newWindow, clockNow } from './copy-clock.js';
import { cleanCopyOf } from './central-rights.js';   // a copy taken from the shop's server
import { usesSeismic } from './conn-seismic.js';
import { cleanSlots, slotMost } from './conn-slots.js';
import { usesSheetGen, barListOn } from './sheet-gen.js';
import { usesSays, usesFace, saysFiller } from './sheet-says.js';
import { usesBars2, usesBars3, usesBars4, usesBars5, usesBars6, usesBars7, usesBars8 } from './bars2.js';
import { readBarLists } from './bar-list-rec.js';
import { sendGuard } from './send-guard.js';
import { readSendings, sendingCopies } from './send-rec.js';   // what was sent to production
import { cleanBarSettings, steelNamed, NAME_MOST } from './rc/bar-settings.js';
import { usesTank, usesTankParts, usesTank13 } from './tank-rec.js';
import { usesTankWind } from './tank-wind.js';
import { usesTankQuake } from './tank-quake.js';
import { usesTankAnchor } from './tank-anchor.js';
import { usesDisc } from './shell-disc.js';
import { usesTankOpen } from './tank-open.js';
import { usesTankRoof } from './tank-roof.js';
import { usesSixteen } from './sixteen.js';   // what only the newest file version can say
import { usesOwn, readOwns, putOwn, dropOwn, agree, ownRow } from './own-state.js';   // connections of the user's
import { usesFootings, usesAbove } from './foot-rec.js';

export const FORMAT = 'detailcraft';
export const VERSION = 2;              // 2: phases (0.4 D13)
export const VERSION_SHAPED = 3;       // FX.852: written only when the model holds a plate with an outline
export const VERSION_RULES = 4;        // MW.586: written only when a concrete element sets its bars out by a rule; an older build says it cannot read the file
// 5 to 9 were given twice: builds of this line wrote 5 a rolled member or a bent plate, 6 camber and studs, 7 what is on the drawings, 8 further kinds of connection, 9 connections of the
// user's; DetailCraft 0.17 wrote 5 bars placed by hand, 6 curved bars, 7 their ends, 8 a rolled member or a bent plate, 9 cuts at an angle. readModel takes every one of them by what it holds
// and never by its number. What 0.17 does not know is written as 10 at least: it reads up to 9 and would drop it without a word.
export const VERSION_FORMED = 8;       // written only when a member is rolled to an arc (curve.js) or a plate is bent (bend.js): an older build would draw it straight or flat, so it says it cannot read the file
export const VERSION_CUT = 9;          // written only when a cope's long cut runs at an angle, a tube end is saddle cut or an end is cut plumb or at an angle: an older build would cut it level or square, or drop it
export const VERSION_BEAMS = 10;       // written only when a beam has camber or shear studs (studs.js), or something is of a section an older build does not have (profiles.js newSection): it would leave the camber and the studs out and drop those members, so it says it cannot read the file
export const VERSION_SHEETS = 10;      // written only when the drawings have notes, moved marks or views, settings of one sheet, views asked for or packed parts (sheet-state.js usesSheets): an older build would lose them when it saves; or when a stair's treads are bolted at the spacing AISC allows (steelstair.js boltRow): it would move their holes. It says it cannot read the file
export const VERSION_CONN = 10;        // written only when a connection or a template is of a kind, or has a setting, an `extra` or a `design`, that an older build does not know (conn-kinds.js needsConnVersion), when a member is a double angle (double-angle.js), or when welds were put in by hand (hand-welds.js): it would leave them out. It says it cannot read the file
export const VERSION_OWN = 10;         // written only when the model has a connection of the user's (own-state.js usesOwn), or a joint made with one: an older build would leave them out. It says it cannot read the file
export const VERSION_LARGE = 10;       // written only when the model has something of these: a further grid, a grid that does not stand on every level, a named work plane, or a note held on one (grids.js usesGrids); mark rules, a kept mark as only they give it, or a member with a finish (mark-rules.js usesRules); a drawing under the model as a background (ref-rec.js). An older build would lose them. It says it cannot read the file
export const VERSION_TRADES = 11;      // written only when the model has another trade's 3D model beside it (rmod-rec.js), clash rules of its own (clash-rules.js), clashes that were reviewed (clash-book.js), an issue exchanged with others (bcf-rec.js) or a generator's form (gen-kinds.js): an older build would lose them. It says it cannot read the file
export const VERSION_JOB = 12;         // written only when the model has something of its production: stages, what was marked done, lots, bundles or truck loads (prod-rec.js), or versions kept with a name (ver-rec.js): an older build would lose them. It says it cannot read the file
export const VERSION_SCOPE = 13;       // written only when the model has something of these: a setting of the prequalified moment connections or a radius cut (conn-seismic.js usesSeismic), plates laid on sheets (pnest-rec.js), a point cloud beside it or a clash rule about one (pc-rec.js), or a rolled, conical or twisted plate or a form that makes them (shell.js). An older build would lose them. It says it cannot read the file
export const VERSION_CURVED = 14;      // written only when a member is rolled to several runs or to a helix (curve-shape.js), the project says how rolled pieces are drawn (roll-set.js), or something is said for the check of rolled members (curve-check/settings.js): an older build would draw it straight or lose that, so it says it cannot read the file
export const VERSION_STAIR = 15;       // written only when a stair has turns, landings and storeys (steelstair/stair-rec.js, gen: 2): an older build would leave it out. It says it cannot read the file
export const VERSION_JOINTS = 16;      // written only when a model has something newer than the stairs above (sixteen.js): slotted holes and bolt tightening, newer end plates and splices, concrete round anchors or an embedded plate, welded miters, flanges on a tube, turned haunches, cuts of any shape. An older build would lose it or make another piece. It says it cannot read the file
export const VERSION_REPORTS = 17;     // written only when the model has report formats of its own (orep-rec.js): an older build would lose them. It says it cannot read the file
export const VERSION_MANY = 18;        // written only when the model holds more connections than builds before it read of a file (OLD_FILE_MAX): they would leave the rest out. They say they cannot read the file
export const VERSION_FOOT = 19;        // written only when a footing has pedestals, a top mat, laps or starters of further columns (foot-rec.js usesFootings): an older build would leave them out. It says it cannot read the file
export const VERSION_WRITTEN = 20;    // written only when the sheets are written the newer way, or pieces with other shop bolts got marks of their own after they were issued (sheet-gen.js): an older build would draw and mark them the old way without a word. It says it cannot read the file
export const VERSION_BARS = 21;        // written only when the project says something of its concrete that builds before it do not know (bars2.js): lists of bars written the newer way or already sent, ties between the corners, how bars are bought, the concrete on the plans. An older build would leave it out. It says it cannot read the file
export const VERSION_TANK = 22;        // written only when a tank is among the forms (tank-rec.js usesTank): an older build would keep its plates and lose the form. It says it cannot read the file.
export const VERSION_SAYS = 23;       // written only when the project says what else its sheets have to say (sheet-says.js): an older build would draw them without it and drop it. It says it cannot read the file
export const VERSION_TANK2 = 24;       // written only when a tank has a bottom, annular plates, a top angle, stiffening rings or a roof named (tank-rec.js usesTankParts): an older build would not take its form. It says it cannot read the file.
export const VERSION_ABOVE = 26;      // written only when a pedestal has its lowest tie over the bends of its bars (foot-rec.js usesAbove): an older build would draw and cut it where it was. It says it cannot read the file
export const VERSION_TANK13 = 28;       // written only when a tank is calculated with the 13th edition of API 650 (tank-rec.js usesTank13): an older build would not take its form. It says it cannot read the file.
export const VERSION_FACE = 29;       // written only when the sheets letter the faces of the columns (sheet-says.js usesFace), a word a build before it does not know: it would drop it without a word. It says it cannot read the file
export const VERSION_SENT = 30;       // written only when something was sent to production (send-rec.js): an older build would let its pieces change and give its marks away. It says it cannot read the file
export const VERSION_BARS3 = 31;      // written only when a column or a pedestal has further closed ties between its corners, or a strength was given for the footings whose text says none (bars2.js usesBars3): a build before it would list the bars without those ties, and take 28 MPa. It says it cannot read the file
export const VERSION_WIND = 34;       // written only when a wind was given to a tank (tank-wind.js usesTankWind): an older build would not take its form. It says it cannot read the file
export const VERSION_BARS4 = 35;      // written only when the project says how the sheets of its columns are laid out or how its beams meet columns, or a beam says that it goes below or above (bars2.js usesBars4): a build before it would drop it without a word, and make other bars. It says it cannot read the file
export const VERSION_FILLER = 38;     // written only when something is said of the filler metal of the welds or of its efficiency (weld-filler.js): an older build would drop it without a word. It says it cannot read the file. (32, 33, 36 and 37 are of other work)
export const VERSION_QUAKE = 40;      // written only when an earthquake was given to a tank (tank-quake.js usesTankQuake): an older build would not take its form. It says it cannot read the file
export const VERSION_BARS5 = 41;      // written only when the sheets of the beams are laid out clear of the bars or their bars are set beside those of the columns (bars2.js usesBars5): a build before it would drop it, and make other bars. It says it cannot read the file
export const VERSION_FRAME = 42;      // written only when the analysis says how fine the frequencies are, which edition the round tubes are of, or which combinations were made and what the typed ones are for (analysis-newer.js): an older build would drop it without a word, and check other combinations. It says it cannot read the file.
export const VERSION_ANCHOR = 43;     // written only when a tank has anchor rods and chairs, or a rod keeps its nuts (tank-anchor.js usesTankAnchor): an older build would not take its form. It says it cannot read the file
export const VERSION_BARS6 = 45;      // written only when the bars of the columns bend into the lap of a narrower one above, or their ties are set out by their joints with beams (bars2.js usesBars6): a build before it would drop it, and make other bars. It says it cannot read the file. (44 is of other work)
export const VERSION_SAID = 46;       // written only when somebody said that the frame of the analysis is braced against sway, or loads of a footing were taken from the analysis (analysis-newer.js usesSaid): an older build would drop it without a word and tell the columns as not fully checked
export const VERSION_SITE = 47;       // written only when a report format has a field of the site bolts (orep-rec.js usesSiteFields): an older build would take the column, the filter or the group out of it without a word. It says it cannot read the file
export const VERSION_OPEN = 48;      // written only when the model has a round plate rolled to a cylinder (shell-disc.js usesDisc) or a tank with openings (tank-open.js usesTankOpen): an older build would make the plate four-sided and not take the form. It says it cannot read the file.
export const VERSION_BARS7 = 49;      // written only when somebody chose the moment frame of the columns, gave a force for its checks, or a column begins its bars over its foot or lets them go on further (bars2.js usesBars7): an older build would drop it without a word, and make other bars. It says it cannot read the file.
export const VERSION_ROOF = 50;      // written only when a tank has a roof, or a rolled plate laps of constant width (tank-roof.js usesTankRoof): an older build would not take the form, and make the plate narrower. It says it cannot read the file.
export const VERSION_BARS8 = 51;      // written only when somebody said of one beam which moment frame it is of, or gave its axial force (bars2.js usesBars8): an older build would drop it without a word. It says it cannot read the file.
export const VERSION_HELD = 52;      // written only when the analysis has a support in the middle of a member or members left out of it (analysis-newer.js usesHeld): an older build would leave the support out and put the members back without a word. It says it cannot read the file
export const VERSION_PURLINS = 53;   // written only when purlins or girts stand on steel of the model by a form (gen-kinds.js usesPurlins): an older build would keep them and lose the form. It says it cannot read the file
export const VERSION_HAND = 55;      // written only when the model holds what came with 0.17 and an older build of this line drops: bars placed by hand, bars with radii of their own, dapped ends, a corbel on a column, edge welds of plates, a loose bolt that goes with a plate, slots that run up and down. It says it cannot read the file.
export const VERSION_JOINED = 56;   // written only when a beam goes over a column on a cap plate, a joist has a seat, or a round bar a clevis or a turnbuckle (conn-kinds.js usesJoined): an older build would leave the connection out with a warning, and weld the bar to its gusset. It says it cannot read the file (54 was never sent out)
export const VERSION_ENDWALLS = 57;   // written only when portal frames of a form have end walls (gen-kinds.js usesEndWalls): an older build would keep their steel and lose what the form says of them. It says it cannot read the file
export const VERSION_TRUSSES = 58;   // written only when a building of a form has trusses on its columns (gen-kinds.js usesTrussFrames): an older build would make rafters of them. It says it cannot read the file
export const VERSION_LONG = 59;   // written only when a building of a form has roof struts, bars through its webs, moment frames along its walls or canopies (gen-kinds.js usesLongFrames). An older build says it cannot read the file
export const VERSION_JOISTS = 60;   // written only when a building of a form has joists on beams that run over its columns, or a member is a bought joist (gen-kinds.js usesJoists). An older build says it cannot read the file
export const VERSION_SLOPED = 61;   // written only when a concrete wall has a sloped top or a slab was drawn by points (rc/outline.js usesShapes): an older build would make a level wall and a rectangle of them without a word. It says it cannot read the file
export const VERSION_GROUPS = 62;   // written only when the project has named groups (groups.js): an older build would drop them without a word. It says it cannot read the file
export const VERSION_GENERIC = 63;   // written only when the project has generic walls, says that its sheets are without them or has a clash rule for them (gwall.js usesGeneric): an older build would drop them without a word. It says it cannot read the file
export const VERSION_HAT = 64;   // written only when a column has a cap plate with nothing over it (conn-kinds.js usesHat): an older build would leave the plate out with a warning, and the column would be longer. It says it cannot read the file
export const VERSION_RULED = 65;   // written only when the project has rules for its connections, or a connection remembers the one that made it (conn-rules.js usesConnRules), or forces are given at the ends of a member (end-force.js usesReact): an older build would drop them without a word. It says it cannot read the file
export const VERSION_COVER = 66;   // written only when the project has surfaces of sheets or a shape typed for them (cover/cover-rec.js usesCovers), or a report format that lists them (orep-rec.js usesSheetFormats): an older build would drop them without a word. It says it cannot read the file
export const VERSION_PROFILE = 67;   // written only when a shape of sheets has what the assistant gives it: legs, laps by slope, a table of gauges, screws (cover/shapes.js usesProfiles). An older build would drop the shape, or its data, without a word. It says it cannot read the file
export const VERSION_SEAM = 68;   // written only when a shape of sheets is a standing seam with its clips, says how far apart its supports may be, has its side lap by the total width, or has a printed pitch beside its cover, or a gauge with a weight and no thickness (cover/shapes.js usesSeams), the same
export const VERSION_TRIM = 69;   // written only when a surface of sheets has trims on its edges, or the project has trims of its own (cover/trims.js usesTrims): an older build would drop them without a word. It says it cannot read the file
export const VERSION_WINDOW = 70;   // written only when a form of a building has a window in a wall, or more doors than a build before it holds (gen-kinds.js usesWindows): an older build would refuse the form, or cut its text. It says it cannot read the file
export const VERSION_SKY = 71;   // written only when a surface of sheets has skylight sheets, or says what they are of (cover/cover-rec.js usesSkylights): an older build would leave a hole there and drop their material without a word. It says it cannot read the file
export const VERSION_DRAIN = 72;   // written only when a roof of sheets has gutters or says that it has none, or a trim in a valley (cover/drains.js usesDrains), or a report format lists them (orep-rec.js usesDrainFormats): an older build would drop them without a word. It says it cannot read the file
export const VERSION_DECK = 73;   // written only when a surface of sheets is a steel deck, or a slab has no bottom bars (cover/deck.js usesDecks): an older build would leave the deck where it was while its slab grows, count the slab solid and bring the bars back. It says it cannot read the file
export const VERSION_EDGE = 74;   // written only when a beam has studs in the ribs of a deck (studs.js usesRibStuds), a deck has pour stops (cover/stop-rec.js usesStops), or a report format lists those (orep-rec.js usesStopFormats): an older build would drop such studs, and make a stop of an edge that says it has none. It says it cannot read the file
export const VERSION_LAY = 75;   // written only when the mesh of a slab by points is laid (rc/mesh-ring.js usesMeshPoints), or a rule of the clash check that is written names the sheets (clash-rules.js usesCoverRules): an older build would draw bars in place of the mesh, and drop the rule without a word. It says it cannot read the file
export const VERSION_MASONRY = 76;   // written only when the project has walls of block or brick, or a rule of the clash check that is written names them (mas/mas-rec.js usesMasonry), or its concrete code is one that is not known here (codes/codes.js usesUnknownCode): an older build would drop the walls, and put ACI 318-19 in place of that code, without a word. It says it cannot read the file
export const VERSION_ARC = 77;   // written only when a concrete wall is curved, or says how its level bars are bent (rc/wall-arc.js usesArc): an older build would make it straight without a word. It says it cannot read the file
export const VERSION_CONFINED = 78;   // written only when a wall of block or brick is confined, the project has a masonry code, or a list of bars that was sent has ties of 1/4 in. (mas/confined-rec.js usesConfined): an older build would refuse the wall, and drop the other two without a word. It says it cannot read the file
export const VERSION_LAST = VERSION_CONFINED, NOT_HERE = [25, 27, 32, 33, 36, 37, 39, 44];   // the newest this build reads; and versions of files with things that this build does not have: they are refused, for they would be saved without them. Each leaves the list when what writes it joins
const usesHand = (s) => !!(s.rc?.placed?.length || s.rc?.loose?.some((b) => b.radii) || s.edgeWelds?.length || s.dappedEnds?.length || s.corbels?.some((c) => c.host) || s.bolts?.some((b) => b.on) || [...(s.connections || []), ...(s.connTemplates || [])].some(slotsUp));
/** Ids that are not in the model leave the connections' `extra`. */
function dropIds(connections, members, conns, footings, seen = () => {}) {
  for (const c of connections) {
    if (!c.extra) continue;
    const was = JSON.stringify(c.extra), now = mapExtra(c, { member: (id) => (members.has(id) ? id : undefined), conn: (id) => (conns.has(id) ? id : undefined), footing: (id) => (footings.has(id) ? id : undefined) });
    if (JSON.stringify(now) === was) continue;
    const next = cleanFields(c, { extra: now }).extra;
    if (next) c.extra = next; else delete c.extra;
    seen(c);
  }
}
const usesRules = (rc) => /"rule":/.test(JSON.stringify((rc && rc.elements) || []));
export const MAX_PHASE = 999;
/** The most of each thing a file is read with. */
export const FILE_MAX = Object.freeze({ members: 20000, connections: 40000, footings: 5000, bolts: 200000, stairs: 2000, plant: 2000, gens: MAX_GENS, welds: MAX_HAND_WELDS });
/** The most connections a build before file version 18 reads; more of them, in the model or in a version kept with a name (ver-rec.js): usesMany. */
export const OLD_FILE_MAX = Object.freeze({ connections: 20000 });
export const holdsMany = (s) => (s.connections?.length || 0) > OLD_FILE_MAX.connections;
export const usesMany = (s) => holdsMany(s) || !!s.versions?.some((v) => v.n?.conns > OLD_FILE_MAX.connections);
/** How many things more than that the model holds: saved, they would be in the file and not come back from it. */
export const overFile = (s) => Object.entries(FILE_MAX).reduce((n, [k, max]) => n + Math.max(0, (s[k]?.length || 0) - max), 0);
export const HOLE_D_MAX = 200;   // the widest hole that is taken
export const MEMBER_TYPES = ['beam', 'column', 'brace', 'plate'];
export { MATERIALS };
const UNDO_DEPTH = 200;
const UNDO_BYTES = 96e6;
/** How the state is cut into chunks (lib/history): the lists of objects with an id are one chunk per object. */
export const HISTORY_SPEC = Object.freeze({ arrays: { members: 'id', connections: 'id', footings: 'id', stairs: 'id', plant: 'id', gens: 'id', bolts: 'id', profiles: 'id', pictures: 'id', backgrounds: 'id', refModels: 'id', pointClouds: 'id', clashRules: 'id', clashBook: 'id', topics: 'id', versions: 'id', prodLog: 'id', lots: 'id', bundles: 'id', loads: 'id', plateNests: 'id', reportFormats: 'id', barLists: 'id', sendings: 'id', issues: 'id', spotWelds: 'id', edgeWelds: 'id', welds: 'id', keptMarks: 'id', dimEdits: 'id', ownConns: 'id', moreGrids: 'id', workPlanes: 'id', groups: 'id', genericWalls: 'id', masonry: 'id', covers: 'id', coverShapes: 'id', trimShapes: 'id', ...Object.fromEntries(SHEET_KEYS.map((k) => [k, 'id'])) } });

/** A model's own number (16 hex digits), kept in its file: the IFC ids start from it (ifc.js guidSeed). */
const modelUid = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 65536).toString(16).padStart(4, '0')).join('');
export function emptyState(name = t('model.name.untitled')) {
  return {
    format: FORMAT, version: VERSION, name, uid: modelUid(),
    grids: { x: [], y: [] }, levels: [{ name: t('model.level', { n: 1 }), z: 0 }],
    members: [], connections: [], footings: [], stairs: [], bolts: [], profiles: [], seq: 1,
    phases: [{ n: 1, name: '' }], numbering: { perPhase: true }, issues: [],
  };
}
/** A phase number 1–999, or null. */
export function cleanPhase(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= MAX_PHASE ? n : null;
}
/** The phase list with every phase a member or footing names (sorted). */
function withUsedPhases(phases, state) {
  const out = phases.map((p) => ({ ...p }));
  for (const x of [...state.members, ...state.footings, ...(state.stairs || []), ...(state.plant || []), ...(state.gens || []), ...(state.rc?.elements || []), ...(state.rc?.placed || []), ...(state.bolts || []), ...(state.genericWalls || []), ...(state.masonry || []), ...(state.covers || [])]) if (!out.some((p) => p.n === x.phase)) out.push({ n: x.phase, name: '' });
  return out.sort((a, b) => a.n - b.n);
}
/** Which phase a connection is in: its main member's. */
export function connPhase(state, c) {
  const id = mainOf(c), main = state.members.find((m) => m.id === id);
  return main?.phase || 1;
}
/** The same for many connections of one model: (c) => its phase, with the members listed once. */
export function connPhases(state) {
  const by = new Map(state.members.map((m) => [m.id, m.phase || 1]));
  return (c) => by.get(mainOf(c)) || 1;
}
/** The phase a selected thing is shown with ({ kind, id }). A loose bar and a picture are in no phase (0): they are always shown. */
export function refPhase(state, r) {
  if (r.kind === 'conn') return connPhase(state, state.connections.find((c) => c.id === r.id));
  const list = { member: state.members, footing: state.footings, stair: state.stairs, rc: state.rc?.elements, gwall: state.genericWalls, masonry: state.masonry, cover: state.covers }[r.kind];
  return list ? list.find((x) => x.id === r.id)?.phase || 1 : 0;
}
/** The same for many of them: (ref) => its phase, with each list gone through once. */
export function refPhases(state) {
  const ofConn = connPhases(state), conns = new Map(state.connections.map((c) => [c.id, c])), of = (l) => new Map((l || []).map((x) => [x.id, x.phase || 1]));
  const by = { member: of(state.members), footing: of(state.footings), stair: of(state.stairs), rc: of(state.rc?.elements), rchand: of(state.rc?.placed), gwall: of(state.genericWalls), masonry: of(state.masonry), cover: of(state.covers) };
  return (r) => (r.kind === 'conn' ? ofConn(conns.get(r.id)) : by[r.kind] ? by[r.kind].get(r.id) || 1 : 0);
}

/** A starter model: 3 × 2 grid bays at 6 m, two levels. */
export function starterState(name = t('model.name.untitled')) {
  const s = emptyState(name);
  s.grids = gridsFromSpacings('1 2 3', '6000 6000', 'A B', '6000');
  s.levels = [{ name: t('model.level', { n: 1 }), z: 0 }, { name: t('model.level', { n: 2 }), z: 4000 }];
  return s;
}

/** Grid lines from labels + spacings ("A B C", "6000 6000"). Returns { x, y } or throws a plain message. */
export function gridsFromSpacings(xLabels, xSpacings, yLabels, ySpacings) {
  const axis = (labels, spacings, which) => {
    const ls = String(labels).split(/[\s,]+/).filter(Boolean);
    const ss = String(spacings).split(/[\s,]+/).filter(Boolean).flatMap((w) => { const m = /^(\d{1,2})[x*](\d.*)$/i.exec(w); return m ? Array(Number(m[1])).fill(Number(m[2])) : [Number(w)]; });   // 3x6000: three of 6000
    if (ls.length > 60) throw new Error(t('model.err.grid-max', { max: 60 }));
    if (ls.length && ss.length !== ls.length - 1) throw new Error(t('model.err.grid-spacings', { which, n: Math.max(0, ls.length - 1) }));
    if (ss.some((v) => !Number.isFinite(v) || v <= 0 || v > 200000)) throw new Error(t('model.err.grid-positive', { which }));
    if (new Set(ls).size !== ls.length) throw new Error(t('model.err.grid-labels', { which }));
    let at = 0;
    return ls.map((label, i) => { if (i) at += ss[i - 1]; return { label: label.slice(0, 8), at }; });
  };
  return { x: axis(xLabels, xSpacings, t('model.grids.numbered')), y: axis(yLabels, ySpacings, t('model.grids.lettered')) };
}
export function spacingsOf(lines) {
  return lines.slice(1).map((g, i) => +(g.at - lines[i].at).toFixed(3)).join(' ');
}

/** All grid intersections × levels: [{ p:[x,y,z], gx, gy, level }]; those of the further grids have `grid` too (grids.js). */
export function nodes(state) {
  const out = [];
  for (const lv of state.levels) if (!state.gridLevels || state.gridLevels.includes(lv.name)) for (const gx of state.grids.x) for (const gy of state.grids.y) {
    out.push({ p: [gx.at, gy.at, lv.z], gx: gx.label, gy: gy.label, level: lv.name });
  }
  return state.moreGrids ? out.concat(moreNodes(state)) : out;
}
/** "B/2 at Level 1" for a point on a node, else coordinates. */
export function nodeName(state, p) {
  const gx = state.grids.x.find((g) => Math.abs(g.at - p[0]) < 0.5), gy = state.grids.y.find((g) => Math.abs(g.at - p[1]) < 0.5);
  const lv = state.levels.find((l) => Math.abs(l.z - p[2]) < 0.5);
  const xy = gx && gy ? gy.label + '/' + gx.label : (state.moreGrids && moreNodeAt(state, p)) || '(' + Math.round(p[0]) + ', ' + Math.round(p[1]) + ')';
  return lv ? t('model.node.at', { xy, level: lv.name }) : t('model.node.atz', { xy, z: Math.round(p[2]) });
}
/** Point from grid labels + level name ("B", "2", "Level 1"); null if any is unknown. */
export function pointAt(state, gy, gx, level) {
  const X = state.grids.x.find((g) => g.label === gx), Y = state.grids.y.find((g) => g.label === gy), L = state.levels.find((l) => l.name === level);
  return X && Y && L ? [X.at, Y.at, L.z] : (L && state.moreGrids && moreNodes(state).find((n) => n.gx === gx && n.gy === gy && n.level === level)?.p) || null;
}

export function defaultsFor(type) {
  switch (type) {
    case 'column': return { profile: 'W12x50', material: 'A992', position: 'middle', rotation: 0 };
    case 'brace': return { profile: 'HSS6x6x1/4', material: 'A500 Gr C', position: 'middle', rotation: 0 };
    case 'plate': return { profile: 'PL20x200', material: 'A36', position: 'middle', rotation: 0 };
    default: return { profile: 'W16x26', material: 'A992', position: 'top', rotation: 0 };
  }
}

const PLACES = new WeakMap();   // a model's state → { members, connections: { at: id → its place when it was last seen, missed } }
const SEEK = { members: (l, id) => l.findIndex((x) => x.id === id), connections: (l, id) => l.findIndex((x) => x.id === id) };   // one look for each list, on purpose: the engine is slower with one for both
/**
 * The member or connection with that id, or null (no two have one id). Its place is remembered and believed only while it is still the one there; else the list is looked
 * through as ever. At every tenth one found that way the places of all are noted again: many asked for one after the other cost one look each, not one through the list.
 * A number that is not in the list never makes them be noted: it has no place to remember, and noting them costs more than looking.
 */
function byNumber(state, name, id) {
  const list = state[name]; let P = PLACES.get(state); if (!P) PLACES.set(state, P = {});
  const K = P[name] ||= { at: new Map(), missed: 9 }, here = list[K.at.get(id)]; if (here?.id === id) return here;
  const i = SEEK[name](list, id); if (i < 0) return null;
  if (++K.missed >= 10) { K.missed = 0; K.at = new Map(list.map((x, j) => [x.id, j])); } else K.at.set(id, i);
  return list[i];
}

/** Where the next model starts counting its versions: no two models share a number, so a panel that keeps a result by version never shows one model's for another. */
let versionBase = 0;

export class Model {
  static verifyHints = typeof process !== 'undefined' && process.env?.HISTORY_VERIFY === '1';   // tests: check every hinted commit against a full look
  constructor(state = starterState()) {
    this.h = new ChunkHistory({ spec: HISTORY_SPEC, limit: UNDO_DEPTH, maxBytes: UNDO_BYTES });
    this.state = state;
    this.version = this.savedVersion = versionBase += 2 ** 24;
    this.listeners = new Set();
    this.idsTexts = idsTextStore();   // 0.7.1 71.25: IDS texts by hash, once, outside the undo snapshots (state.ids is { name, hash })
    this.pictureSrcs = idsTextStore();   // 0.8 D8.15: the pictures' PNGs (data URLs) by hash, the same way (state.pictures[].hash)
    this.issueCopies = idsTextStore();   // the sheets as they were issued, the same way (state.issues[].copy)
    this.refFiles = idsTextStore();   // the files of the backgrounds kept in the model, packed, the same way (state.backgrounds[].hash)
  }
  /** The document. Putting a whole new one in starts the history again from it. */
  get state() { return this._state; }
  set state(v) { this._state = v; this.h.reset(v); this.window = null; }   // window: { name, from } while a file with a clock is open (copy-clock.js)
  /** The steps (0.10: change records, see lib/history; `label` on each, `before` the state's JSON before the step, newest step only). */
  get undoStack() { return this.h.undoStack; }
  set undoStack(v) { this.h.undoStack.length = 0; if (v && v.length) throw new Error('The undo stack can only be cleared.'); }   // i18n-ignore (developer error)  cmp-integration
  get redoStack() { return this.h.redoStack; }
  set redoStack(v) { this.h.redoStack.length = 0; if (v && v.length) throw new Error('The redo stack can only be cleared.'); }   // i18n-ignore (developer error)  cmp-integration
  get dirty() { return this.version !== this.savedVersion; }
  /** What a file holds now: this version, or the one that was sent to it (an edit made while it was written is still unsaved). */
  markSaved(version = this.version) { this.savedVersion = version; }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(why) { for (const fn of this.listeners) fn(why); }
  /** 0.11 PERF.36: which chunks each version changed (the keys of `lib/history`: `e:members:<id>`, `o:members`, ...; null = unknown, everything). `dirtySince(v)` is what changed after version v,
   *  or null when the log does not reach back to v without a gap (a version bumped from outside, a file opened): the caller then looks at everything. */
  _note(keys) { const log = this._log || (this._log = []); log.push({ v: this.version, keys }); if (log.length > 64) log.shift(); }
  dirtySince(v) {
    if (v === this.version) return new Set();
    const log = this._log || [], need = this.version - v;
    if (!(need > 0) || log.length < need) return null;
    const tail = log.slice(-need), out = new Set();
    for (let i = 0; i < tail.length; i++) { if (tail[i].v !== v + 1 + i || !tail[i].keys) return null; for (const k of tail[i].keys) out.add(k); }
    return out;
  }

  /** One undo step. fn(tx) edits through tx (see Tx). Throws (and changes nothing) if fn throws. */
  change(label, fn) {
    const tx = new Tx(this.state), guard = lockGuard(this.state), sent = sendGuard(this);   // lock.js: what is locked may not change; send-guard.js: nor what was sent to production
    let result;
    this.made = null;   // what `follow` built of the state as this edit leaves it: { built, marks }, and v: the version that has it
    try {
      result = fn(hintedTx(tx));
      this.follow?.(hintedTx(tx), this.state);   // what is put on the sheets goes with its piece when this edit deletes or changes it (sheet-anchor.js rehome), in the same step
      if (this.state.covers && settleCovers(this.state)) tx.full = true;   // a surface whose host went stays where it was (cover/cover-rec.js), in the same step
      if (this.state.groups && tidyGroups(this.state)) tx.full = true;   // a piece that went leaves its group (groups.js), in the same step
      const n = guard ? guard.broken(this.state) : 0;
      if (n) throw new Error(t('model.err.locked', { n }));
      sent?.check(tx);
    }
    catch (e) { this.h.rollback(this.state); throw e; }
    // 0.10: an edit made only through the hinted methods names its chunks; anything else (or a closure that edits the state itself) is looked at in full
    const step = this.h.commit(this.state, label, { keys: tx.full || !tx.keys.size ? null : tx.keys, verify: Model.verifyHints });
    if (!step) return result;
    Object.defineProperty(step, 'before', { configurable: true, get: () => this.beforeText(step) });   // live.js reads the newest step's `before`
    if (this.idsTexts.size > 1) this.pruneIds();
    if (this.pictureSrcs.size > (this.state.pictures?.length || 0) + 4) this.prunePictures();   // a few deleted ones kept for undo without searching the snapshots each edit
    if (this.refFiles.size > namedFiles(this.state).length + 2) this.pruneRefFiles();
    if (!this.editRoom && this.issueCopies.size > 100 && this.issueCopies.size > this.namedCopies().size + 100) this.pruneCopies();
    this.version++;
    if (this.made) this.made.v = this.version;
    this._note([...step.undo.keys()]);
    this.emit('change');
    return result;
  }
  /** The state's JSON as it was before `step` (the newest step: the chunks it changed put back). */
  beforeText(step) {
    const table = new Map(this.h.cur);
    for (const [k, s] of step.undo) { if (s === null) table.delete(k); else table.set(k, s); }
    return JSON.stringify(join(table, HISTORY_SPEC));
  }
  get canUndo() { return this.h.canUndo; }
  get canRedo() { return this.h.canRedo; }
  undo() {
    const top = this.undoStack[this.undoStack.length - 1], keys = top && top.undo ? [...top.undo.keys()] : null;
    const label = this.h.undo(this.state);
    if (label === null) return null;
    this.version++;
    this._note(keys);
    this.emit('undo');
    return label;
  }
  redo() {
    const top = this.redoStack[this.redoStack.length - 1], keys = top && top.redo ? [...top.redo.keys()] : null;
    const label = this.h.redo(this.state);
    if (label === null) return null;
    this.version++;
    this._note(keys);
    this.emit('redo');
    return label;
  }

  /**
   * Autosave that writes what changed (0.10 PERF.24): the journal the shell's Autosave.doc({ journal }) takes. Its base is every chunk of the
   * state (once), then only the chunks each edit changed. The IDS text and the pictures' PNGs live outside the state: they go along as extra chunks.
   */
  autosaveJournal() { return chunkJournal(this.h, { meta: () => ({ name: this.state.name }), prepare: () => this.syncExtras() }); }
  syncExtras() {
    const want = new Map(), ih = this.state.ids?.hash;
    if (ih) { const text = this.idsTexts.get(ih); if (text) want.set('x:ids:' + ih, text); }
    for (const p of this.state.pictures || []) { const src = this.pictureSrcs.get(p.hash); if (src) want.set('x:pic:' + p.hash, src); }
    for (const h of this.namedCopies()) { const c = this.issueCopies.get(h); if (c) want.set('x:cop:' + h, c); }
    for (const h of namedFiles(this.state)) { const c = this.refFiles.get(h); if (c) want.set('x:ref:' + h, c); }
    for (const k of this.h.extraKeys()) if (!want.has(k)) this.h.setExtra(k, null);
    for (const [k, v] of want) this.h.setExtra(k, v);
  }

  /** Every chunk string the steps hold (what an undo or redo could bring back). */
  stepStrings() {
    const out = [];
    for (const st of [...this.undoStack, ...this.redoStack]) { for (const v of st.undo.values()) if (v) out.push(v); for (const v of st.redo.values()) if (v) out.push(v); }
    return out;
  }

  /** IDS texts no state and no undo / redo snapshot refers to any more are let go (0.7.1 71.25). */
  pruneIds() {
    const refs = [JSON.stringify(this.state.ids || null), ...this.stepStrings()];
    this.idsTexts.prune((h) => refs.some((r) => r.includes(h)));
  }
  /** PNGs no state and no snapshot refers to any more are let go (0.8 D8.15); one a redo could bring back stays. */
  prunePictures() {
    const refs = [JSON.stringify(this.state.pictures || null), ...this.stepStrings()];
    this.pictureSrcs.prune((h) => refs.some((r) => r.includes(h)));
  }
  /** The files of backgrounds no state and no snapshot names any more are let go. */
  pruneRefFiles() {
    const refs = [JSON.stringify([this.state.backgrounds || null, this.state.refModels || null, this.state.topics || null, this.state.versions || null, ...(this.state.sendings ? [this.state.sendings] : [])]), ...this.stepStrings()];
    this.refFiles.prune((h) => refs.some((r) => r.includes(h)));
  }
  /** The copies of issued sheets some issue names now, by hash, and after them the pictures those show. */
  namedCopies() { return this._withPictures(new Set([...(this.state.issues || []).map((x) => x.copy).filter(Boolean), ...sendingCopies(this.state)])); }
  _withPictures(named) { for (const h of [...named]) for (const p of copyPictures(this.issueCopies.get(h) || '')) named.add(p); return named; }
  /** Copies no issue of the state or of a snapshot names any more are let go. */
  pruneCopies() {
    const named = this.namedCopies();
    for (const s of this.stepStrings()) for (const h of s.match(/cc53-[0-9a-f]{14}/g) || []) named.add(h);
    this._withPictures(named);
    this.issueCopies.prune((h) => named.has(h));
  }
  /** The text of the IDS the model refers to now, or null. */
  idsText() { return this.state.ids ? this.idsTexts.get(this.state.ids.hash) : null; }

  /** `refs: false`: without the drawings laid under the model, the reference models and what is kept of the clashes (the copy for an older build, which does not know them). */
  toJSON({ refs = true } = {}) {
    const text = this.idsText();   // the file carries the IDS text itself; the snapshots only its { name, hash }
    const out = text ? { ...this.state, ids: { ...this.state.ids, text } } : { ...this.state };
    out.seq = savedCounter(this, this.state.seq);   // 0.11 DC.27: the file's own counter while this session handed out nothing from its block
    out.formatVersion = FILE_IDS;                    // 0.11 DC.27 (b): ids from session blocks; older builds ignore it
    if (this.state.members.some((m) => m.outline)) out.version = VERSION_SHAPED;   // FX.852
    if (usesRules(this.state.rc)) out.version = VERSION_RULES;   // MW.586
    if (this.state.members.some((m) => m.curve || m.bends)) out.version = VERSION_FORMED;
    if (this.state.members.some((m) => m.cuts?.some((c) => c.kind === 'saddle' || c.kind === 'plumb' || c.kind === 'skew' || c.depthIn > 0))) out.version = VERSION_CUT;
    if (this.state.members.some((m) => m.camber || m.studs) || [...usedProfiles(this.state)].some((p) => newSection(p, this.state.profiles))) out.version = VERSION_BEAMS;
    if (usesSheets(this.state) || this.state.stairs?.some((x) => x.boltRow && x.fix !== 'weld')) out.version = VERSION_SHEETS;
    if (this.state.welds?.length || this.state.connections.some(needsConnVersion) || this.state.connTemplates?.some(needsConnVersion) || this.state.members.some((m) => m.cuts?.some(isPartCut)) || [...usedProfiles(this.state)].some((p) => getProfile(p, this.state.profiles)?.kind === '2L')) out.version = VERSION_CONN;
    if (usesOwn(this.state)) out.version = VERSION_OWN;
    if (out.copyOf) { const { w, ...rest } = out.copyOf, now = clockNow(w, this.window, this.version); out.copyOf = now ? { ...rest, w: now } : rest; }   // a state put in otherwise was not counted: no clock
    if (!refs) for (const k of ['backgrounds', 'refModels', 'pointClouds', 'clashRules', 'clashBook', 'topics', 'versions', 'plateNests', 'reportFormats', 'sendings', ...PROD_KEYS]) delete out[k];
    if (out.backgrounds?.length || out.refModels?.length || out.topics?.length || out.versions?.length || out.sendings?.length) { const files = namedFiles(this.state).map((h) => this.refFiles.get(h)).filter(Boolean); if (files.length) out.refFiles = files; }
    if (usesGrids(this.state) || this.state.workPlanes?.length || usesMarkRules(this.state) || out.backgrounds?.length) out.version = VERSION_LARGE;
    if (out.refModels?.length || out.clashRules?.length || out.clashBook?.length || out.topics?.length || this.state.gens?.length) out.version = VERSION_TRADES;
    if (usesProduction(out) || out.versions?.length) out.version = VERSION_JOB;
    if (this.state.connections.some(usesSeismic) || this.state.connTemplates?.some(usesSeismic) || this.state.members.some((m) => m.cuts?.some((c) => c.kind === 'rbs'))) out.version = VERSION_SCOPE;
    if (usesNests(out) || out.pointClouds?.length || out.clashRules?.some((r) => isCloud(r.a) || isCloud(r.b))) out.version = VERSION_SCOPE;
    if (this.state.members.some((m) => m.shell) || this.state.gens?.some((g) => g.kind === 'shell' || g.rec?.sroll) || this.state.welds?.some((w) => w.groove?.vee)) out.version = VERSION_SCOPE;
    if (this.state.members.some((m) => m.curve?.kind) || usesRollSet(this.state) || out.analysis?.curved) out.version = VERSION_CURVED;
    if (this.state.stairs?.some((x) => x.gen > 1)) out.version = VERSION_STAIR;
    if (usesSixteen(this.state)) out.version = VERSION_JOINTS;
    if (usesFormats(out)) out.version = VERSION_REPORTS;
    if (usesMany(out)) out.version = VERSION_MANY;
    if (usesFootings(this.state)) out.version = VERSION_FOOT;
    if (usesSheetGen(this.state)) out.version = VERSION_WRITTEN;
    if (usesBars2(this.state)) out.version = VERSION_BARS;
    if (usesTank(this.state)) out.version = VERSION_TANK;
    if (usesSays(this.state)) out.version = VERSION_SAYS;
    if (usesTankParts(this.state)) out.version = VERSION_TANK2;
    if (usesAbove(this.state)) out.version = VERSION_ABOVE;
    if (usesTank13(this.state)) out.version = VERSION_TANK13;
    if (usesFace(this.state)) out.version = VERSION_FACE;
    if (out.sendings?.length) out.version = VERSION_SENT;
    if (usesBars3(this.state)) out.version = VERSION_BARS3;
    if (usesTankWind(this.state)) out.version = VERSION_WIND;
    if (usesBars4(this.state)) out.version = VERSION_BARS4;
    if (usesFiller(this.state) || saysFiller(this.state)) out.version = VERSION_FILLER;
    if (usesTankQuake(this.state)) out.version = VERSION_QUAKE;
    if (usesBars5(this.state)) out.version = VERSION_BARS5;
    if (usesNewerAnalysis(this.state)) out.version = VERSION_FRAME;
    if (usesTankAnchor(this.state)) out.version = VERSION_ANCHOR;
    if (usesBars6(this.state)) out.version = VERSION_BARS6;
    if (usesSaid(this.state)) out.version = VERSION_SAID;
    if (usesSiteFields(this.state)) out.version = VERSION_SITE;
    if (usesDisc(this.state) || usesTankOpen(this.state)) out.version = VERSION_OPEN;
    if (usesBars7(this.state)) out.version = VERSION_BARS7;
    if (usesTankRoof(this.state)) out.version = VERSION_ROOF;
    if (usesBars8(this.state)) out.version = VERSION_BARS8;
    if (usesHeld(this.state)) out.version = VERSION_HELD;
    if (usesPurlins(this.state)) out.version = VERSION_PURLINS;
    if (usesHand(this.state)) out.version = VERSION_HAND;
    if (usesJoined(this.state)) out.version = VERSION_JOINED;
    if (usesEndWalls(this.state)) out.version = VERSION_ENDWALLS;
    if (usesTrussFrames(this.state)) out.version = VERSION_TRUSSES;
    if (usesLongFrames(this.state)) out.version = VERSION_LONG;
    if (usesJoists(this.state)) out.version = VERSION_JOISTS;
    if (usesShapes(this.state)) out.version = VERSION_SLOPED;
    if (usesGroups(this.state)) out.version = VERSION_GROUPS;
    if (usesGeneric(out)) out.version = VERSION_GENERIC;
    if (usesHat(this.state)) out.version = VERSION_HAT;
    if (usesConnRules(this.state) || usesReact(this.state)) out.version = VERSION_RULED;
    if (usesCovers(this.state) || usesSheetFormats(out)) out.version = VERSION_COVER;
    if (usesProfiles(this.state)) out.version = VERSION_PROFILE;
    if (usesSeams(this.state)) out.version = VERSION_SEAM;
    if (usesTrims(this.state)) out.version = VERSION_TRIM;
    if (usesWindows(this.state)) out.version = VERSION_WINDOW;
    if (usesSkylights(this.state)) out.version = VERSION_SKY;
    if (usesDrains(this.state) || usesDrainFormats(out)) out.version = VERSION_DRAIN;
    if (usesDecks(this.state)) out.version = VERSION_DECK;
    if (usesRibStuds(this.state) || usesStops(this.state) || usesStopFormats(out)) out.version = VERSION_EDGE;
    if (usesMeshPoints(this.state) || usesCoverRules(out)) out.version = VERSION_LAY;
    if (usesMasonry(out) || usesUnknownCode(this.state)) out.version = VERSION_MASONRY;
    if (usesArc(this.state)) out.version = VERSION_ARC;
    if (usesConfined(out)) out.version = VERSION_CONFINED;   // the highest last
    // the pictures carry their PNG in the file (0.8 D8.15); one whose PNG went missing is left out rather than saved blank
    if (this.state.pictures) out.pictures = this.state.pictures.filter((p) => this.pictureSrcs.has(p.hash)).map((p) => ({ ...p, src: this.pictureSrcs.get(p.hash) }));
    if (out.issues?.length) out.issues = out.issues.map(({ id, ...x }) => x);   // an id says nothing the rest does not
    const copies = [...this.namedCopies()].map((h) => this.issueCopies.get(h)).filter(Boolean);
    if (copies.length) out.issueCopies = copies;   // an older build leaves them out when it saves
    return JSON.stringify(out, null, 1);
  }
  picture(id) { return (this.state.pictures || []).find((p) => p.id === id) || null; }

  /** Replaces the model with a file's contents (untrusted). Returns { warnings, cut, left }. Throws a plain message. */
  load(text) {
    const { state, warnings, idsText, pictureSrcs, issueCopies, refFiles, cut, left } = readModel(text);   // cut: the file held more than this app opens; left: [{ what, n, max }], what a list of FILE_MAX or 'other'
    this.state = state; if (!state.connRules) for (const c of state.connections) delete c.by;   // without rules there is nothing to remember
    dropBlocks(this);   // 0.11 DC.27: the opener takes a new block (takeIdBlock)
    this.idsTexts = idsTextStore();
    if (idsText) this.idsTexts.put(idsText);
    this.pictureSrcs = idsTextStore();
    for (const src of pictureSrcs || []) this.pictureSrcs.put(src);
    this.issueCopies = idsTextStore();
    for (const c of issueCopies || []) this.issueCopies.put(c);
    this.refFiles = idsTextStore();
    for (const c of refFiles || []) this.refFiles.put(c);
    this.undoStack = []; this.redoStack = [];
    this.version++; this.savedVersion = this.version;
    if (state.copyOf?.w) this.window = { name: newWindow(), from: this.version };
    this._note(null);
    this.emit('load');
    return { warnings, cut, left };
  }
  /** 0.11 DC.27: a file was opened: this session hands out its new ids from a random tag of its own (history/ids.js), so two people
   *  adding members to the same file do not make the same id. `seq` is the next number; the raise is not an undo step. */
  takeIdBlock() {
    const s = this.state;
    s.seq = openBlock(this, s.seq || 1, idNumbers(s));
    this.h.sync(s, { keys: ['k:seq'] });
    return s.seq;
  }
  reset(state) {
    this.state = state;
    dropBlocks(this);
    this.undoStack = []; this.redoStack = [];
    this.version++; this.savedVersion = this.version;
    this._note(null);
    this.emit('load');
  }

  member(id) { return byNumber(this.state, 'members', id); }
  connection(id) { return byNumber(this.state, 'connections', id); }
  footing(id) { return this.state.footings.find((f) => f.id === id) || null; }
  stair(id) { return (this.state.stairs || []).find((x) => x.id === id) || null; }
  plant(id) { return (this.state.plant || []).find((x) => x.id === id) || null; }   // 0.13 FX.745
  gen(id) { return (this.state.gens || []).find((x) => x.id === id) || null; }
  /** How many of a plant record's members are not as `gens` (what the record as it stands makes) has them, or are gone: what making them again would undo. */
  plantDrift(id, gens) {
    const pre = id + ':', det = new Set(this.plant(id)?.detached || []), have = new Map(this.state.members.filter((m) => m.gen && m.gen.startsWith(pre)).map((m) => [m.gen.slice(pre.length), m]));
    const far = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 0.5), turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) > 0.01;
    return gens.filter((g) => {
      if (det.has(g.key)) return false;
      const m = have.get(g.key);
      return !m || m.profile !== g.profile || m.material !== g.material || (m.position || 'middle') !== (g.position || 'middle') || (turn(m.rotation || 0, g.rotation || 0) && !halfTurned(m, g, this.state.profiles)) || ((far(m.start, g.start) || far(m.end, g.end)) && !(sameRun(m, g) < 0));
    }).length + [...have.keys()].filter((k) => !gens.some((g) => g.key === k)).length;
  }
}

/** Does member m lie where generated member g does: 1, -1 from the other end (a mirrored frame's), 0 no. */
function sameRun(m, g) {
  const at = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 0.5);
  return at(m.start, g.start) && at(m.end, g.end) ? 1 : at(m.start, g.end) && at(m.end, g.start) ? -1 : 0;
}

/** Is column m generated column g turned half round, in a section that is the same steel then (a mirrored frame's)? */
function halfTurned(m, g, profiles) {
  const kind = m.type === 'column' && getProfile(m.profile, profiles)?.kind, by = ((m.rotation || 0) - (g.rotation || 0) + 720) % 360;
  return !!kind && !['C', 'L', 'T', 'LC'].includes(kind) && Math.abs(by - 180) < 0.01;
}

/** The Tx methods that say which chunks they touch (`keys`); a call to any other method, or to `tx.s`, makes the history look at everything. */
const HINTED = new Set(['setLocked', 'nextId', 'ensurePhase', 'addMember', 'updateMember', 'removeMembers', 'addConnection', 'addHole', 'removeHole', 'addPrep', 'removePrep', 'setHoleCone', 'addCut', 'removeCut', 'setAttach', 'dropBuiltup', 'moveTied']);
/** What an edit may use and change only the drawings; `steel` of its Tx says that it used something else. */
const DRAWN = new Set(['steel', 'put', 'setSheetRecord', 'dropSheetRecords', 'setDimEdit', 'clearDimEdits', 'setSheetSetup', 'addIssues', 'keepMarks', 'setKeptMarks']);
function hintedTx(tx) {
  return new Proxy(tx, { get(target, k) {
    const v = target[k];
    if (!DRAWN.has(k)) target.steel = true;
    if (typeof v !== 'function' || HINTED.has(k)) return typeof v === 'function' ? v.bind(target) : v;
    return (...a) => { target.full = true; return v.apply(target, a); };
  } });
}

/** The file text of a model an autosave journal (base + changes) holds: the app opens it with Model.load, like any file, so it is checked the same way. */
export function recoverText(rec) {
  const tmp = new Model(recoverState(rec, HISTORY_SPEC));
  for (const [k, v] of recoverExtras(rec)) { if (k.startsWith('x:ids:')) tmp.idsTexts.put(v); else if (k.startsWith('x:pic:')) tmp.pictureSrcs.put(v); else if (k.startsWith('x:cop:')) tmp.issueCopies.put(v); else if (k.startsWith('x:ref:')) tmp.refFiles.put(v); }
  return tmp.toJSON();
}

/** A count typed or sent with a fraction (starter bars, bars of a concrete element) is refused, never rounded to another count. */
const wholeCount = (v, label) => { if (v !== undefined && !Number.isInteger(Number(v))) throw new Error(t('model.err.count', { name: t(label) })); };
const wholeStarters = (s) => { wholeCount(s?.nx, 'app.foot.nx'); wholeCount(s?.ny, 'app.foot.ny'); };
const BAR_COUNT_LABELS = { 'top.n': 'rc.f.top.n', 'bot.n': 'rc.f.bot.n', 'skin.n': 'rc.f.skin.n', 'long.nw': 'rc.f.long.nw', 'long.nd': 'rc.f.long.nd' };
/** The counts anywhere in a concrete element's patch; the other n's are those of set-out rules. */
function wholeBarCounts(patch, at = '') {
  for (const [k, v] of Object.entries(patch)) {
    const where = at ? at + '.' + k : k;
    if (v && typeof v === 'object') wholeBarCounts(v, where);
    else if (k === 'n' || k === 'nw' || k === 'nd') wholeCount(v, BAR_COUNT_LABELS[where] || 'rc.rule.n');
  }
}

/** The edit vocabulary; each checks its input so a bad edit throws before anything is kept. */
class Tx {
  constructor(state) { this._s = state; this.keys = new Set(); this.full = false; this.steel = false; this.put = new Set(); }   // put: the records of the drawings written, 'annots|n3' (sheet-anchor.js rehome)
  /** 0.11 PERF.36: member and connection lookups by id, and the "is this end / column taken" checks, through tables made once per change instead of a scan of the list per call
   *  (a 10x paste called addHole and addConnection 29,000 times each). A table is rebuilt when the list was replaced or changed length behind its back (tx.s). */
  _mem(id) {
    const a = this._s.members;
    if (this._mi?.a !== a || this._mi.n !== a.length) { const m = new Map(); for (const x of a) m.set(x.id, x); this._mi = { a, n: a.length, m }; }
    return this._mi.m.get(id);
  }
  /** What the connections have taken (conn-kinds.js takes: a beam's end, a column's foot …). */
  _conTable() {
    const a = this._s.connections;
    if (this._ci?.a !== a || this._ci.n !== a.length) this._ci = { a, n: a.length, taken: new Set(a.flatMap((x) => kindAsk(x, 'takes', x) || [])) };
    return this._ci;
  }
  _conPushed(c) {
    const t = this._ci; if (!t) return;
    t.n = this._s.connections.length;
    for (const k of kindAsk(c, 'takes', c)) t.taken.add(k);
  }
  _memPushed(m) { const t = this._mi; if (t) { t.n = this._s.members.length; t.m.set(m.id, m); } }
  /** The raw state, for an edit that is not one of the hinted methods below: the history then looks at everything (0.10 PERF.21). */
  get s() { this.full = true; return this._s; }
  /** The next thing made gets this id: a piece that was cut and comes back is the same piece (clipboard.js). null: a new one, as always. */
  wantId(id) { this._want = id; }
  nextId(prefix) { const q = this._want; this._want = null; if (q && q.startsWith(prefix)) return q; this.keys.add('k:seq'); const n = nextNumber(this._s.seq || 1); this._s.seq = n + 1; return prefix + n; }   // 0.11 DC.27: past its tag's last number, a new tag

  setName(name) { this._s.name = cleanText(name, 80) || t('model.name.untitled'); }
  /** The model's own title block fields, [{ label, value }]; one without a value is left out. */
  setTitleFields(list) { const f = cleanTitleFields(list); if (f.length) this._s.titleFields = f; else delete this._s.titleFields; this.keys.add('k:titleFields'); }
  setGrids(grids) {
    // DC.132: a grid keeps the elevation depth it had when it is made again under the same label
    const had = (axis, g) => (this._s.grids?.[axis] || []).find((o) => o.label === g.label)?.depth;
    const one = (axis) => (g) => { const d = g.depth ?? had(axis, g); return d === undefined ? { ...g } : { ...g, depth: d }; };
    this._s.grids = { x: grids.x.map(one('x')), y: grids.y.map(one('y')) };
  }
  /** DC.132: the project's default elevation depth (mm each side of the grid line; null or '' = back to 1000). */
  setElevDepth(v) {
    const d = cleanElevDepth(v);
    if (d === null && v !== null && v !== undefined && v !== '') throw new Error(t('model.err.elevdepth', { min: ELEV_DEPTH_MIN, max: ELEV_DEPTH_MAX }));
    if (d === null) delete this._s.elevDepth; else this._s.elevDepth = d;
    this.keys.add('k:elevDepth');
  }
  /** DC.132: one elevation's own depth (axis 'x' = numbered line, 'y' = lettered line; null or '' = use the project default). */
  setGridDepth(axis, label, v, grid = '') {
    const g = ((grid ? this._s.moreGrids?.find((x) => x.id === grid) : this._s.grids)?.[axis] || []).find((x) => x.label === label);
    if (!g) throw new Error(t('model.err.elevdepth-grid', { label }));
    const d = cleanElevDepth(v);
    if (d === null && v !== null && v !== undefined && v !== '') throw new Error(t('model.err.elevdepth', { min: ELEV_DEPTH_MIN, max: ELEV_DEPTH_MAX }));
    if (d === null) delete g.depth; else g.depth = d;
    this.keys.add('k:grids'); if (grid) this.full = true;
  }
  // ---- further grids and named work planes (grids.js, work-plane.js): each throws a sentence ----
  putGrid(raw, id = null) { return putGrid(this.s, raw, id, () => this.nextId('a')).id; }
  dropGrid(id) { dropGrid(this.s, id); }
  setGridLevels(names) { setGridLevels(this.s, names); }
  putPlane(raw, id = null) { return putPlane(this.s, raw, id, () => this.nextId('p')).id; }
  dropPlane(id) { dropPlane(this.s, id); }
  setLevels(levels) {
    if (!levels.length) throw new Error(t('model.err.level-keep'));
    const names = new Set();
    const out = levels.map((l) => {
      const name = cleanText(l.name, 40), z = String(l.z ?? '').trim() === '' ? NaN : Number(l.z);   // Number('') is 0: an empty box is refused, not read as 0
      if (!name) throw new Error(t('model.err.level-name'));
      if (names.has(name)) throw new Error(t('model.err.level-twice', { name }));
      if (!Number.isFinite(z) || Math.abs(z) > 1e6) throw new Error(t('model.err.level-z'));
      names.add(name);
      return { name, z };
    });
    const was = this._s.levels;
    this._s.levels = out.sort((a, b) => a.z - b.z);
    if (!this._s.moreGrids && !this._s.gridLevels) return;
    // a grid keeps its levels: one with another name is the same level when the form says so (was), or at the same height
    followLevels(this.s, new Map(was.filter((l) => !names.has(l.name)).map((l) => [l.name, cleanText(levels.find((n) => n.was === l.name)?.name ?? '', 40) || out.find((n) => Math.abs(n.z - l.z) < 0.5 && !was.some((o) => o.name === n.name))?.name || null])));
  }

  // ---- MW.659: weld execution class and treatment, spot welds (weld-list.js) ----
  _weldQc(fn) {
    const q = JSON.parse(JSON.stringify(this._s.weldQc || {}));
    fn(q);
    const c = cleanWeldQc(q);
    if (c) this._s.weldQc = c; else delete this._s.weldQc;
  }
  /** The project's execution class ('' = not said). */
  setWeldClass(cls) { this._weldQc((q) => { if (CLASSES.includes(cls)) q.cls = cls; else delete q.cls; }); }
  /** The project's filler metal: patch { fill?, fsf?, fsg?, fff?, ffg?, eff? }, '' or null = not said (weld-filler.js). */
  setWeldFiller(patch) { this._weldQc((q) => { Object.assign(q, patch); }); }
  /** One filler of the project's list: { own?, eff? }, null = off the list. The welds that name it keep it. */
  setFiller(name, o) { const n = cleanFiller(name); this._weldQc((q) => { const l = q.fillers || [], i = l.findIndex((x) => x.name === n), x = o && { ...l[i], ...o, name: n }; q.fillers = i < 0 ? [...l, ...(x ? [x] : [])] : l.flatMap((y, j) => (j !== i ? [y] : x ? [x] : [])); if (i < 0 && q.fillers.filter((y) => y.own || y.eff).length > MAX_FILLERS) throw new Error(t('wfill.full', { n: MAX_FILLERS, name: n })); }); }
  /** scope 'conn' (a connection id), 'asm' (an assembly's main part id) or 'weld' (a weld put in by hand: its filler alone); patch { cls?, treatment?, fill?… }, '' = as above it. */
  setWeldOverride(scope, id, patch) {
    this._weldQc((q) => {
      const k = scope === 'asm' || scope === 'weld' ? scope : 'conn', all = q[k] || (q[k] = {});
      all[id] = { ...all[id], ...patch };
    });
  }
  /** MW.705: the same patch on many [{ scope, id }] at once (one pass over the record). */
  setWeldOverrides(list, patch) {
    this._weldQc((q) => {
      for (const { scope, id } of list) {
        const k = scope === 'asm' || scope === 'weld' ? scope : 'conn', all = q[k] || (q[k] = {});
        all[id] = { ...all[id], ...patch };
      }
    });
  }
  /** The project's treatment list; null = the usual ones again. */
  setWeldTreatments(list) { this._weldQc((q) => { if (list) q.treatments = cleanTreatments(list); else delete q.treatments; }); }
  addSpotWelds(list) {
    const out = [...(this._s.spotWelds || [])];
    for (const w of list) { const c = cleanSpot(w); if (c && out.length < MAX_SPOTS) out.push({ id: this.nextId('q'), ...c }); }
    if (out.length) this._s.spotWelds = out;
  }
  /** ids = null: all of them. */
  removeSpotWelds(ids) {
    const out = ids ? (this._s.spotWelds || []).filter((w) => !ids.includes(w.id)) : [];
    if (out.length) this._s.spotWelds = out; else delete this._s.spotWelds;
  }

  // ---- welds put in by hand (hand-welds.js) ----
  _setWelds(list) { this.full = true; if (list.length) this._s.welds = list; else delete this._s.welds; }
  /** Is there such a part: a member, or something a connection, a stair or a plant record of this model makes? */
  _hasOwner(id) { const o = ownerOf(id); return !!this._mem(o) || [this._s.connections, this._s.stairs, this._s.plant].some((l) => l?.some((x) => x.id === o)); }
  addWeld(w) {
    const c = cleanHandWeld(w), list = this._s.welds || [];
    if (!c) throw new Error(t('hweld.err.values'));
    if (!c.on.every((id) => this._hasOwner(id))) throw new Error(t('hweld.err.part'));
    if (list.length >= MAX_HAND_WELDS) throw new Error(t('hweld.err.max', { n: MAX_HAND_WELDS }));
    const id = this.nextId('y');
    this._setWelds([...list, { id, no: nextNo(list), ...c }]);
    return id;
  }
  /** patch: the fields to change; one at undefined or null is taken out. */
  updateWeld(id, patch) {
    const list = this._s.welds || [], w = list.find((x) => x.id === id);
    if (!w) throw new Error(t('hweld.err.gone'));
    const c = cleanHandWeld({ ...w, ...patch });
    if (!c || !c.on.every((p) => this._hasOwner(p))) throw new Error(t('hweld.err.values'));
    this._setWelds(list.map((x) => (x === w ? { id, ...(w.no ? { no: w.no } : {}), ...c } : x)));
  }
  removeWelds(ids) { const gone = new Set(ids), list = this._s.welds || []; if (list.some((w) => gone.has(w.id))) this._setWelds(list.filter((w) => !gone.has(w.id))); }
  /** The welds on what is taken out of the model go with it. */
  _dropWelds(ids) { const list = this._s.welds; if (!list?.length) return; const gone = new Set(ids), left = list.filter((w) => w.on.every((id) => !gone.has(ownerOf(id)))); if (left.length < list.length) this._setWelds(left); }
  /** Puts these in place of the ones with their ids: a split, a join, a mirror image (edit-members.js, transform.js). */
  putWelds(list) { const by = new Map(list.map((w) => [w.id, w])), out = (this._s.welds || []).map((w) => { const x = by.get(w.id), c = x && cleanHandWeld(x); return c ? { id: w.id, ...(w.no ? { no: w.no } : {}), ...c } : w; }); if (by.size) this._setWelds(out); }
  /** The welds on a member that changed its length or its outline stay where they are on the steel; one whose edge went is marked, and is a problem (build.js). */
  _followWelds(was, now) {
    const list = this._s.welds;
    if (!list?.length) return;
    let n = 0;
    const out = list.map((w) => { const at = w.at.part === now.id ? followWeld(w.at, was, now, this._s.profiles) : null; if (!at) return w; n++; return { ...w, at }; });
    if (n) this._setWelds(out);
  }

  // ---- phases (D13) ----
  ensurePhase(n) {
    if (!Array.isArray(this._s.phases)) this._s.phases = [{ n: 1, name: '' }];   // a state made before phases (an IFC import, a test)
    if (!this._s.numbering) this._s.numbering = { perPhase: true };
    if (!this._s.phases.some((p) => p.n === n)) { this._s.phases.push({ n, name: '' }); this._s.phases.sort((a, b) => a.n - b.n); }
    this.keys.add('k:phases').add('k:numbering');
  }
  addPhase(name = '') {
    const n = Math.max(0, ...this._s.phases.map((p) => p.n)) + 1;
    if (n > MAX_PHASE) throw new Error(t('phase.err.max', { max: MAX_PHASE }));
    this._s.phases.push({ n, name: cleanText(name, 40) });
    return n;
  }
  renamePhase(n, name) {
    const p = this._s.phases.find((x) => x.n === n);
    if (!p) throw new Error(t('phase.err.gone'));
    p.name = cleanText(name, 40);
  }
  removePhase(n) {
    const used = phaseCount(this._s, n);
    if (used) throw new Error(t('phase.err.used', { n: used, phase: n }));
    if (this._s.phases.length <= 1) throw new Error(t('phase.err.last'));
    this._s.phases = this._s.phases.filter((p) => p.n !== n);
  }
  setNumbering(o) {
    const was = this._s.numbering || {}, rules = cleanRules('rules' in o ? o.rules : 'scheme' in o ? null : was.rules), sc = rules ? null : 'scheme' in o ? cleanScheme(o.scheme) : cleanScheme(was.scheme);   // one or the other
    this._s.numbering = { perPhase: 'perPhase' in o ? !!o.perPhase : was.perPhase !== false, ...(sc ? { scheme: sc } : {}), ...(rules ? { rules } : {}), ...(('shopBolts' in o ? o.shopBolts : was.shopBolts) === true ? { shopBolts: true } : {}) };
  }
  /** The problems accepted as intended (the shell's Problems panel; one undo step like any edit). [] removes the key. */
  setAcceptedProblems(list) { const a = cleanAcceptedDc(list); if (a.length) this._s.problems = { accepted: a }; else delete this._s.problems; }
  /** The IDS the IFC export is checked against (0.7.1 71.25): its { name, hash } (put the text in Model.idsTexts first); null forgets it. */
  setIds(ref) { const r = cleanIdsRef(ref); if (r) this._s.ids = { name: r.name, hash: r.hash }; else delete this._s.ids; }   // the text: Model.idsTexts
  /** Keeps these marks as they are (kept-marks.js keptFrom records); one kept before is kept as it is now. */
  keepMarks(list) {
    const by = new Map((this._s.keptMarks || []).map((k) => [k.id, k]));
    for (const x of list) { const c = cleanKept(x); if (c) by.set(c.id, c); }
    if (by.size) this._s.keptMarks = [...by.values()];
  }
  /** The kept marks as mark-plan.js wrote them, in place of all there were; those of roof and wall sheets follow no rule and stay. */
  setKeptMarks(list) { const l = [...list.map(cleanKept).filter((k) => k && !isCoverMark(k)), ...(this._s.keptMarks || []).filter(isCoverMark)]; if (l.length) this._s.keptMarks = l; else delete this._s.keptMarks; }
  /** Lets every kept mark go: the model is numbered afresh. */
  releaseMarks() { delete this._s.keptMarks; }
  /** Moves or hides one dimension of a drawing ({ sheet, own?, key, hide?, shift? }, dim-adjust.js); neither = back as made. was: the id of the record it
   *  had till now (adjust.groups' `edit`), which another mark of the sheet may have named. */
  setDimEdit(x, was = null) {
    const id = recId(String(x?.sheet), x?.own, x?.key), list = (this._s.dimEdits || []).filter((e) => e.id !== was && e.id !== id && !(!e.own && e.sheet === x?.sheet && e.key === x?.key)), c = cleanDimEdit(x);
    if (c) { list.push(c); this.put.add('dimEdits|' + c.id); }
    if (list.length) this._s.dimEdits = list; else delete this._s.dimEdits;
  }
  /** Puts back as made every dimension of a sheet (null: of every sheet), or only the keys listed. own: the sheet's main part, whose edits are the sheet's whatever its mark was. */
  clearDimEdits(sheet = null, keys = null, own = null) {
    const list = (this._s.dimEdits || []).filter((e) => (sheet !== null && !(e.own && own ? e.own === own && recId(e.sheet, own) === recId(sheet, own) : e.sheet === sheet)) || (keys && !keys.includes(e.key)));
    if (list.length) this._s.dimEdits = list; else delete this._s.dimEdits;
  }
  /**
   * Keeps one record of a drawing list (sheet-state.js SHEET_LISTS: annots, sheetEdits, sheetOpts, userViews, partSheets) and returns its id; one with the same id
   * is replaced. A note, view or part sheet without an id gets a new one, and a bad one throws. In sheetEdits and sheetOpts the id says what the record is
   * about; one with nothing left to say is taken out (null is returned). was: the id of the record it takes the place of, when that differs.
   */
  setSheetRecord(name, x, was = null) {
    const L = Object.hasOwn(SHEET_LISTS, name) ? SHEET_LISTS[name] : null, c = L && L.clean(x), old = L && this._s[name] || [];
    if (!L || (!c && (L.prefix || !x?.sheet))) throw new Error(t('sheet.err.record'));
    let id = c?.id || null;
    if (L.prefix) id = typeof x.id === 'string' && old.some((e) => e.id === x.id) ? x.id : this.nextId(L.prefix);
    const gone = new Set([was, ...(L.prefix ? [] : [recordId(name, x), recordId(name, { ...x, own: '' })])]), at = old.findIndex((e) => e.id === id || gone.has(e.id));
    const list = old.filter((e) => e.id !== id && !gone.has(e.id));
    if (c && list.length >= L.max) throw new Error(t('sheet.err.many', { n: L.max }));
    if (c) this.put.add(name + '|' + id);
    if (c) list.splice(at < 0 ? list.length : at, 0, L.prefix ? { id, ...c } : c);   // in its place: the order they are drawn in
    if (list.length) this._s[name] = list; else delete this._s[name];
    return id;
  }
  /** Takes records out of one of those lists, by id. */
  dropSheetRecords(name, ids) {
    const gone = new Set(ids), list = (this._s[name] || []).filter((e) => !gone.has(e.id));
    if (!Object.hasOwn(SHEET_LISTS, name)) throw new Error(t('sheet.err.record'));
    if (list.length) this._s[name] = list; else delete this._s[name];
  }
  /** The project's own drawing settings (sheet-state.js sheetSetup): the keys of `x` in place of what they were, null or undefined taking one out; null for all of them. */
  setSheetSetup(x) {
    const c = x && cleanSheetSetup({ ...this._s.sheetSetup, ...x });
    if (c) this._s.sheetSetup = c; else delete this._s.sheetSetup;
  }
  /** The masonry code of the project (codes/codes.js); null takes it out. */
  setMasonryCode(id) { const c = cleanCodes({ masonry: id }); if (c) this._s.codes = c; else delete this._s.codes; }
  /** Adds drawing issues (issues.js planIssue records). */
  addIssues(list) {
    if (!Array.isArray(this._s.issues)) this._s.issues = [];
    const id = issueIds(this._s.issues);
    for (const x of list) { const c = cleanIssue(x); if (!c) throw new Error(t('issue.err.bad')); this._s.issues.push(id(c)); }
  }
  /** Lets the kept copies of these issues go (by id): the issues stay. */
  dropIssueCopies(ids) {
    const gone = new Set(ids);
    for (const x of this._s.issues || []) if (gone.has(x.id)) delete x.copy;
  }
  /** Puts members, footings, stairs and concrete elements (refs) in phase n. */
  setPhaseOf(refs, n) {
    const ph = cleanPhase(n);
    if (!ph) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(ph);
    const ids = new Set(refs.map((r) => r.kind + ':' + r.id));
    for (const m of this._s.members) if (ids.has('member:' + m.id)) m.phase = ph;
    for (const f of this._s.footings) if (ids.has('footing:' + f.id)) f.phase = ph;
    for (const x of this._s.rc?.elements || []) if (ids.has('rc:' + x.id)) x.phase = ph;
    for (const x of this._s.stairs || []) if (ids.has('stair:' + x.id)) x.phase = ph;
    for (const x of this._s.rc?.placed || []) if (ids.has('rchand:' + x.id)) x.phase = ph;   // MW.1513
    for (const x of this._s.genericWalls || []) if (ids.has('gwall:' + x.id)) x.phase = ph;
    for (const x of this._s.masonry || []) if (ids.has('masonry:' + x.id)) x.phase = ph;
    for (const x of this._s.covers || []) if (ids.has('cover:' + x.id)) x.phase = ph;
    // a rack or platform goes with the last of its members, so its deck and what it makes later do too; the guard rails and ladders that were in its phase follow
    for (const p of this._s.plant || []) {
      const mine = this._s.members.filter((m) => m.gen && m.gen.startsWith(p.id + ':'));
      if (p.phase === ph || !mine.some((m) => ids.has('member:' + m.id)) || mine.some((m) => m.phase !== ph)) continue;
      for (const h of this._s.plant) if (h.rec.host?.plant === p.id && (h.phase || 1) === (p.phase || 1)) h.phase = ph;
      p.phase = ph;
    }
    for (const g of this._s.gens || []) { const own = this._s.members.filter((m) => m.gen && tagOf(m.gen)[0] === g.id); if (own.length && own.every((m) => m.phase === ph)) g.phase = ph; }   // what a form makes later is in the phase of its steel
  }

  addMember(m) {
    const type = MEMBER_TYPES.includes(m.type) ? m.type : 'beam';
    const d = defaultsFor(type);
    const mem = {
      id: this.nextId('m'), type,
      profile: m.profile || d.profile, material: m.material || d.material,
      start: vec(m.start), end: vec(m.end),
      rotation: Number(m.rotation ?? d.rotation) || 0, position: m.position || d.position,
      name: cleanText(m.name ?? '', 40), cuts: [], holes: [], phase: cleanPhase(m.phase) || 1,
    };
    if (m.panel) mem.panel = cleanText(m.panel, 40);   // 0.8 round 3 (EG.6): a piece of a placed framing panel
    if (m.gen) mem.gen = cleanText(m.gen, 60);   // 0.13 FX.745: '<plant id>:<key>', a member a plant steel record made
    shapeFields(mem, m, this._s.profiles);   // FX.852
    if (mem.attach && !this._mem(mem.attach)) delete mem.attach;
    checkMember(mem, this._s.profiles);
    if (mem.shell && this._s.members.filter((q) => q.shell).length >= MAX_SHELLS) throw new Error(t('shell.err.many', { max: MAX_SHELLS }));
    this.ensurePhase(mem.phase);
    this._s.members.push(mem);
    this._memPushed(mem);
    this.keys.add('o:members').add('e:members:' + mem.id);
    return mem.id;
  }
  /** Returns { lostPreps: n } when a new outline took away edges that had a weld preparation, else nothing. */
  updateMember(id, patch) {
    const m = this._mem(id);
    if (!m) throw new Error(t('model.err.member-gone'));
    const next = { ...m, ...patch };
    delete next.rigid;
    if (next.holes && patch.outline !== undefined) next.holes = next.holes.map((h) => ({ ...h }));
    if (patch.start) next.start = vec(patch.start);
    if (patch.end) next.end = vec(patch.end);
    if (patch.name !== undefined) next.name = cleanText(patch.name, 40);
    if (patch.rotation !== undefined) next.rotation = Number(patch.rotation);
    if (patch.finish !== undefined) next.finish = cleanText(patch.finish ?? '', FINISH_LEN) || undefined;
    if (patch.react !== undefined) next.react = cleanReact(patch.react) || undefined;   // end-force.js
    if (patch.noLift !== undefined) next.noLift = patch.noLift === true ? true : undefined;   // FX.1099
    if (patch.curve !== undefined) { next.curve = cleanCurve(patch.curve) || undefined; if (!next.curve && patch.curve?.kind) throw new Error(t('curve.err.figures')); }   // curve.js
    if (patch.camber !== undefined) {   // studs.js; 0 or nothing: none
      next.camber = cleanCamber(patch.camber) || undefined;
      if (!next.camber && patch.camber !== null && Number(patch.camber) !== 0) throw new Error(t('camber.err.value', { max: CAMBER_MAX }));
    }
    if (patch.studs !== undefined) {
      next.studs = cleanStuds(patch.studs) || undefined;
      if (!next.studs && patch.studs) throw new Error(t('studs.err.values'));
    }
    if (patch.shell !== undefined && !patch.shell) next.shell = undefined;
    if (patch.joist !== undefined) next.joist = cleanJoist(patch.joist) || undefined;
    else if (m.joist && !patch.rigid && (patch.start || patch.end)) next.joist = joistOfLength(m.joist, lineLength(next) - lineLength(m));
    if (patch.bends !== undefined) {   // bend.js
      const b = cleanBends(patch.bends);
      if (b.length !== (patch.bends || []).length) throw new Error(t('bend.err.values', { max: MAX_BENDS }));
      next.bends = b.length ? b : undefined;
    }
    if (patch.phase !== undefined) { next.phase = cleanPhase(patch.phase); if (!next.phase) throw new Error(t('phase.err.number', { max: MAX_PHASE })); this.ensurePhase(next.phase); }
    checkMember(next, this._s.profiles);
    const lostPreps = patch.outline !== undefined && patch.preps === undefined && m.preps?.length ? this._followOutline(m, next, patch.outline) : 0;
    if (patch.outline !== undefined && !patch.rigid && this._s.edgeWelds?.some((w) => w.on === id)) this._followEdgeWelds(m, next, patch.outline);
    // FX.1358: bolts and spot welds tied to a plate keep their place on it when it is moved or turned (a reshape leaves them)
    const moved = !patch.rigid && patch.outline === undefined && m.type === 'plate' && this.hasTied(id)
      && ['start', 'end', 'rotation', 'position', 'profile'].some((k) => patch[k] !== undefined);
    const was = moved ? tiedFrame(m, this._s.profiles) : null;
    // FX.852: a built-up beam stops following its sizes once one of its plates is reshaped or resized by hand (a move keeps them)
    const reshaped = !patch.rigid && (patch.outline !== undefined || (patch.profile !== undefined && patch.profile !== m.profile));
    if (this._s.welds?.length) this._followWelds({ ...m }, next);
    Object.assign(m, next);
    for (const k of ['outline', 'attach', 'weld', 'builtup', 'role', 'asmAs', 'noLift', 'curve', 'bends', 'camber', 'studs', 'finish', 'shell', 'joist', 'react']) if (next[k] === undefined || next[k] === null) delete m[k];
    if (m.preps && !m.preps.length) delete m.preps;
    this.keys.add('e:members:' + id);
    if (was) this.carryTied(id, was, tiedFrame(m, this._s.profiles));
    if (reshaped && m.role) this.dropBuiltup(m.attach || m.id);
    return lostPreps ? { lostPreps } : undefined;
  }
  /** A plate's outer loop before and after a new outline, in the same axes. */
  _outlines(m, next, given) {
    const loop = (p) => p.outline?.pts || rectOutline(Math.hypot(...[0, 1, 2].map((i) => p.end[i] - p.start[i])), getProfile(p.profile, this._s.profiles).b).pts;
    const fit = given ? fitOutline(cleanOutline(given).outline) : { dx: 0, dy: 0 };   // the new points are kept from the new box; the old ones are measured from the old
    return [loop(m), loop(next).map((p) => [p[0] + fit.dx, p[1] + fit.dy, ...p.slice(2)])];
  }
  /** The edge preparations of a plate go with their edges when its outline changes (prep-follow.js). Returns how many had to go. */
  _followOutline(m, next, given) {
    const r = followPreps(m.preps, ...this._outlines(m, next, given));
    next.preps = r.preps.slice(0, MAX_PREPS);
    for (const g of next.preps) if (!g.id) g.id = this.nextId('g');
    return r.lost;
  }
  /** The edge welds of a plate go with their edges in the same way. One whose edge is gone goes; one whose edge got a new corner goes on past it. */
  _followEdgeWelds(m, next, given) {
    const [from, to] = this._outlines(m, next, given), len = (i) => { const a = to[i], b = to[(i + 1) % to.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    this.full = true;
    const out = this._s.edgeWelds.flatMap((w) => {
      if (w.on !== m.id) return [w];
      const edges = followPreps([w], from, to).preps.map((g) => g.edge);
      if (edges.length < 2) return edges.map((edge) => ({ ...w, edge }));
      if (edges[0] === 0 && edges.at(-1) === to.length - 1) edges.unshift(edges.pop());   // round the end of the numbering
      const got = []; let at = 0;
      for (const edge of edges) {
        const L = len(edge), a = Math.max(0, w.from - at), b = w.length > 0 ? Math.min(L, w.from + w.length - at) : L;
        if (b - a > 1) { const c = cleanEdgeWeld({ ...w, edge, from: a, length: b < L - 0.1 ? b - a : 0 }); if (c) got.push({ id: got.length ? this.nextId('e') : w.id, ...c }); }
        at += L;
      }
      return got;
    });
    if (out.length) this._s.edgeWelds = out; else delete this._s.edgeWelds;
  }
  /** FX.1358: is any loose bolt or spot weld tied to this member? */
  hasTied(id) { return !!(this._s.bolts?.some((b) => b.on === id) || this._s.spotWelds?.some((w) => w.on === id)); }
  /** FX.1358: the tied bolts and welds of a plate go from its old frame to its new one; one on a face stays on that face. */
  carryTied(id, a, b) {
    const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
    const across = (p) => {
      const l = toLocal(a.f, p, a.voff);
      const v = Math.abs(Math.abs(l.v) - a.t / 2) < 0.6 ? Math.sign(l.v) * b.t / 2 : l.v;
      return toWorld(b.f, l.x, l.u, v, b.voff).map(r3);
    };
    const turn = (d) => {
      const c = [a.f.x, a.f.u, a.f.v].map((e) => d[0] * e[0] + d[1] * e[1] + d[2] * e[2]);
      return [0, 1, 2].map((i) => Math.round((c[0] * b.f.x[i] + c[1] * b.f.u[i] + c[2] * b.f.v[i]) * 1e6) / 1e6 + 0);
    };
    this.moveTied(new Set([id]), across, turn);
  }
  /** FX.1358: every bolt and spot weld tied to one of these members goes through point(p) and dir(axis). */
  moveTied(ids, point, dir) {
    for (const b of this._s.bolts || []) if (ids.has(b.on)) { b.head = point(b.head); b.axis = dir(b.axis); this.keys.add('e:bolts:' + b.id); }
    for (const w of this._s.spotWelds || []) if (ids.has(w.on)) { w.p = point(w.p); this.keys.add('e:spotWelds:' + w.id); }
  }
  /** FX.1358: fillet welds along plate edges (edge-weld.js). */
  addEdgeWeld(rec) {
    const c = cleanEdgeWeld(rec);
    if (!c || !this._mem(c.on) || (this._s.edgeWelds?.length || 0) >= MAX_EDGE_WELDS) return null;
    const id = this.nextId('e');
    this._s.edgeWelds = [...(this._s.edgeWelds || []), { id, ...c }];
    return id;
  }
  /** Changes some of one weld's numbers (a mirrored plate). */
  updateEdgeWeld(id, patch) {
    this._s.edgeWelds = (this._s.edgeWelds || []).map((w) => { const c = w.id === id ? cleanEdgeWeld({ ...w, ...patch }) : null; return c ? { id, ...c } : w; });
  }
  removeEdgeWelds(ids) {
    const out = (this._s.edgeWelds || []).filter((w) => !ids.includes(w.id));
    if (out.length) this._s.edgeWelds = out; else delete this._s.edgeWelds;
  }
  /** lock.js: locks members (and the parts welded to them) against every change, or unlocks them (on false). Returns how many changed. */
  setLocked(ids, on) {
    let n = 0;
    for (const id of ids) {
      const m = this._mem(id);
      if (!m || (m.locked === true) === !!on) continue;
      if (on) m.locked = true; else delete m.locked;
      this.keys.add('e:members:' + id); n++;
    }
    return n;
  }
  /** FX.852: the sizes a tapered beam was made from are forgotten; the plates and their assembly stay. */
  dropBuiltup(mainId) {
    const main = this._mem(mainId);
    if (main && main.builtup) { delete main.builtup; this.keys.add('e:members:' + mainId); }
  }
  /** FX.852: welds members to a main one (one assembly), or takes them out of theirs (main null). */
  setAttach(ids, mainId, weld = 0) {
    const main = mainId ? this._mem(mainId) : null;
    if (mainId && !main) throw new Error(t('model.err.member-gone'));
    if (main && main.attach) { delete main.attach; delete main.weld; this.keys.add('e:members:' + mainId); }
    for (const id of ids) {
      const m = this._mem(id);
      if (!m || id === mainId) continue;
      if (main) {
        m.attach = mainId;
        if (weld > 0) m.weld = weld; else delete m.weld;
        for (const o of this._s.members) if (o.attach === id) { o.attach = mainId; this.keys.add('e:members:' + o.id); }   // one level: what was on it moves to the main part
      } else { if (m.attach && m.role) this.dropBuiltup(m.attach); delete m.attach; delete m.weld; delete m.role; delete m.builtup; }
      this.keys.add('e:members:' + id);
    }
  }
  removeMembers(ids) {
    const set = new Set(ids), loose = boltsWith(this._s, set).map((b) => b.id); if (loose.length) this.removeBolts(loose);   // a bolt that only went through what goes, goes
    // FX.852: an assembly loses the parts that go; a tapered beam with a part gone is no longer one
    for (const m of this._s.members) {
      if (set.has(m.id) && m.attach && m.role && !set.has(m.attach)) this.dropBuiltup(m.attach);
      if (!set.has(m.id) && m.attach && set.has(m.attach)) { delete m.attach; delete m.weld; delete m.role; this.keys.add('e:members:' + m.id); }
    }
    this._s.members = this._s.members.filter((m) => !set.has(m.id));
    if (dropPicked(this._s, (id) => set.has(id))) this.full = true;
    if (this._s.edgeWelds?.some((w) => set.has(w.on))) this.full = true, this.removeEdgeWelds(this._s.edgeWelds.filter((w) => set.has(w.on)).map((w) => w.id));   // FX.1358
    for (const b of this._s.bolts || []) if (set.has(b.on)) { delete b.on; this.keys.add('e:bolts:' + b.id); }
    // a connection without its parts goes too
    const gone = this._s.connections.filter((c) => membersOf(c).some((id) => set.has(id)));
    this._s.connections = this._s.connections.filter((c) => !membersOf(c).some((id) => set.has(id)));
    this.keys.add('o:members').add('o:connections');
    for (const id of set) this.keys.add('e:members:' + id);
    for (const c of gone) this.keys.add('e:connections:' + c.id);
    this._dropConnIds();
    this._dropWelds([...set, ...gone.map((c) => c.id)]);
  }
  addHole(memberId, h) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    if (m.shell) throw new Error(t('shell.err.own'));
    const hole = cleanHole(h);
    if (!hole) throw new Error(t('model.err.hole'));
    hole.id = this.nextId('h');
    m.holes.push(hole);
    this.keys.add('e:members:' + memberId);
    return hole.id;
  }
  removeHole(memberId, holeId) {
    const m = this._mem(memberId);
    if (m) { m.holes = m.holes.filter((h) => h.id !== holeId); this.keys.add('e:members:' + memberId); }
  }
  /** FX.1153: an edge preparation on a plate (prep.js). Replaces the one already on that edge. Returns its id. */
  addPrep(memberId, g) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    if (m.shell) throw new Error(t('shell.err.own'));
    const prof = getProfile(m.profile, this._s.profiles);
    if (m.type !== 'plate' || prof?.kind !== 'PL') throw new Error(t('prep.err.not-plate'));
    const rec = cleanPrep(g);
    if (!rec) throw new Error(t('prep.err.values'));
    const o = m.outline?.pts?.length || 4;
    const why = prepProblem(rec, prof.t, o);
    if (why) throw new Error(t(why));
    const list = (m.preps || []).filter((x) => x.edge !== rec.edge);
    if (list.length >= MAX_PREPS) throw new Error(t('prep.err.values'));
    rec.id = this.nextId('g');
    m.preps = [...list, rec];
    this.keys.add('e:members:' + memberId);
    return rec.id;
  }
  removePrep(memberId, prepId) {
    const m = this._mem(memberId);
    if (!m || !m.preps) return;
    m.preps = m.preps.filter((g) => g.id !== prepId);
    if (!m.preps.length) delete m.preps;
    this.keys.add('e:members:' + memberId);
  }
  /** FX.1154: a cone on a hole (cone = { D, angle, side }), or none (cone null). */
  setHoleCone(memberId, holeId, cone) {
    const m = this._mem(memberId);
    const h = m && m.holes.find((x) => x.id === holeId);
    if (!h) throw new Error(t('model.err.member-gone'));
    if (!cone) { delete h.cone; this.keys.add('e:members:' + memberId); return; }
    if (h.slot) throw new Error(t('prep.err.cone-slot'));   // cleanHole drops it when the file is read again
    const c = cleanCone(cone);
    if (!c) throw new Error(t('prep.err.values'));
    const prof = getProfile(m.profile, this._s.profiles);
    const why = prof && coneProblem(h.d, c, coneWall(prof, h.face));
    if (why) throw new Error(t(why));
    h.cone = c;
    this.keys.add('e:members:' + memberId);
  }
  addCut(memberId, c) {
    const m = this._mem(memberId);
    if (!m) throw new Error(t('model.err.member-gone'));
    if (m.shell) throw new Error(t('shell.err.own'));
    const cut = cleanCut(c);
    if (!cut) throw new Error(t('model.err.cope'));
    if (isEndCut(cut)) m.cuts = m.cuts.filter((x) => !isEndCut(x) || x.end !== cut.end);   // one to an end
    cut.id = this.nextId('k');
    m.cuts.push(cut);
    this.keys.add('e:members:' + memberId);
    return cut.id;
  }
  removeCut(memberId, cutId) {
    const m = this._mem(memberId);
    if (m) { m.cuts = m.cuts.filter((c) => c.id !== cutId); this.keys.add('e:members:' + memberId); }
  }

  addConnection(c) {
    const id = this.nextId('j'), kind = kindOfType(c.type);
    if (!kind) throw new Error(t('model.err.conn-unknown'));
    const row = { id, type: c.type, ...kind.place(c), params: { ...kind.defaults, ...(renamedParams(c.type, c.params) || {}) } }, fresh = newParams(c.type);
    cleanSlots(c.type, row.params);
    for (const k of Object.keys(fresh)) if (row.params[k] === fresh[k]) delete row.params[k];   // says nothing more than leaving it out does
    if (!kind.fits(row, (m) => this._mem(m))) throw new Error(t('model.err.conn-gone'));
    Object.assign(row, cleanFields(row, c)); ownRow(this._s, row);
    if (c.by && ruleIdOk(c.by.r)) { if (c.by.p === undefined) stamp(row, c.by.r, c.by.q); else { const by = cleanBy(c.by); if (by) row.by = by; } }   // by: { r, q? } of one a rule makes now; with p, of a copy, as it was
    const { taken } = this._conTable();
    if (kind.takes(row).some((k) => taken.has(k))) throw new Error(t(kind.taken));
    this._s.connections.push(row); this._conPushed(row);
    this.keys.add('o:connections').add('e:connections:' + id);
    return id;
  }
  updateConnection(id, params) {
    const c = byNumber(this._s, 'connections', id);
    if (!c) throw new Error(t('model.err.conn-gone'));
    const next = { ...c.params }, later = laterParams(c.type), fresh = newParams(c.type);
    const sent = Object.entries(renamedParams(c.type, params) || {}), asked = { ...next, ...Object.fromEntries(sent.map(([k, v]) => [k, Number(v)])) };   // asked: tells whether a size of 0 is in use
    for (const [k, v] of sent) {
      if (!Object.hasOwn(next, k) && Object.hasOwn(later, k)) next[k] = later[k];   // 0.13 FX.745: an EN check parameter is written only once it is set
      if (!Object.hasOwn(next, k)) continue;   // own names only: 'constructor' or 'toString' from an assistant is not a parameter
      if (typeof next[k] === 'number') {
        const n = Number(v), name = paramLabel(c.type, k), off = n === 0 && !zeroSizes(c.type, asked).includes(k) && !COUNT_KEYS.has(k);   // off: a size of 0 nothing is made with
        // a count that is not whole and 1 or more is refused; the value the joint already holds (an older file, or a template of it) passes
        if (n !== next[k]) {
          if (COUNT_KEYS.has(k) && !(Number.isInteger(n) && n >= 1)) throw new Error(t('model.err.count-1', { name }));
          if (COUNT_OR_NONE_KEYS.has(k) && !Number.isInteger(n)) throw new Error(t('model.err.count', { name }));
          const no = off ? null : settingError(c.type, k, n); if (no) throw new Error(no);
        }
        next[k] = n;
      }
      else next[k] = cleanText(v, 30);
    }
    for (const k of Object.keys(params)) { const most = slotMost(c.type, k); if (most && next[k] > most) throw new Error(t('model.err.param-range', { name: paramLabel(c.type, k), from: 0, to: most })); }
    cleanSlots(c.type, next);
    for (const k of Object.keys(fresh)) if (next[k] === fresh[k]) delete next[k];   // back to what it is without it
    const had = zeroSizes(c.type, c.params), zero = zeroSizes(c.type, next).find((k) => !had.includes(k));   // one that came with a file does not stop the others from being changed
    if (zero) throw new Error(t('model.err.param-zero', { name: paramLabel(c.type, zero) }));
    c.params = next;
  }
  /** What a connection has beside its params, whole: { extra, design } (conn-kinds.js), each only if named; null takes it away. */
  setConnFields(id, fields) {
    const c = byNumber(this._s, 'connections', id);
    if (!c) throw new Error(t('model.err.conn-gone'));
    const next = cleanFields(c, { extra: c.extra, design: c.design, ...fields });
    for (const k of ['extra', 'design']) { delete c[k]; if (next[k]) c[k] = next[k]; }
    this.keys.add('e:connections:' + id);
  }
  /** The connection is as rule by.r made it (conn-by.js); by.q: the print of what it asked for. null: as one put by hand. */
  stampConnection(id, by) {
    const c = byNumber(this._s, 'connections', id); if (!c) throw new Error(t('model.err.conn-gone'));
    if (by && ruleIdOk(by.r)) stamp(c, by.r, by.q); else delete c.by;
    this.keys.add('e:connections:' + id);
  }
  /** The rules for the connections of the project (conn-rules.js), whole; null, or a list with none in it: no rules, and no connection remembers one. A new rule comes without its id. → how many there are */
  setConnRules(raw) {
    const had = new Set(), rec = raw ? cleanConnRules(raw, { uid: (id) => { const v = id && !had.has(id) ? id : this.nextId('l'); had.add(v); return v; } }) : { rec: null, dropped: 0 };
    if (rec.dropped) throw new Error(raw?.rules?.length > CONN_RULES_MAX ? t('rules.err.many', { n: CONN_RULES_MAX }) : t('rules.err.read'));
    if (rec.rec) this.s.connRules = rec.rec; else { delete this.s.connRules; for (const c of this._s.connections) delete c.by; }
    return rec.rec?.rules.length || 0;
  }
  /** What names a member or a connection that is gone leaves the `extra` of the others. */
  _dropConnIds() {
    if (!this._s.connections.some((c) => c.extra)) return;
    const members = new Set(this._s.members.map((m) => m.id)), conns = new Set(this._s.connections.map((c) => c.id));
    dropIds(this._s.connections, members, conns, new Set(this._s.footings.map((f) => f.id)), (c) => this.keys.add('e:connections:' + c.id));
  }
  /** 0.14 MW.502: keeps a connection's settings under a name in the project (same type and name: replaced). Returns the template's id. */
  addTemplate(tpl) {
    const c = cleanTemplate(tpl);
    if (!c) throw new Error(t('model.err.template'));
    const list = this._s.connTemplates || [];
    const had = list.find((x) => x.type === c.type && x.name.toLowerCase() === c.name.toLowerCase());
    if (!had && list.length >= MAX_TEMPLATES) throw new Error(t('model.err.template-max', { max: MAX_TEMPLATES }));
    const id = had ? had.id : this.nextId('t');
    this._s.connTemplates = withTemplate(list, { ...c, id });
    return id;
  }
  /** A connection of the user's (own-state.js): a new one, or another in place of `id`; every joint made with it follows. Returns its id. */
  putOwn(raw, id = null) { const rec = putOwn(this.s, raw, id, () => this.nextId('d')); this._ci = null; return rec.id; }
  removeOwn(id) { dropOwn(this.s, id); }
  removeTemplate(id) { this._s.connTemplates = (this._s.connTemplates || []).filter((x) => x.id !== id); }
  /** A connection that stays on the same steel when member `id` is turned end for end (conn-kinds.js turns). */
  swapConnectionEnd(cid, id) {
    const c = byNumber(this._s, 'connections', cid), was = c && kindAsk(c, 'ends', c)?.find(([m]) => m === id)?.[1];
    if (was) { kindAsk(c, 'setEnd', c, id, was === 'start' ? 'end' : 'start'); this._ci = null; }
  }
  removeConnections(ids) { const set = new Set(ids); this._s.connections = this._s.connections.filter((c) => !set.has(c.id)); this._dropConnIds(); this._dropWelds(ids); }

  addFooting(f) {
    wholeStarters(f.starters);
    const id = this.nextId('f');
    const r = cleanFooting({ ...FOOTING_DEFAULTS, ...f, mat: { ...FOOTING_DEFAULTS.mat, ...(f.mat || {}) }, starters: { ...FOOTING_DEFAULTS.starters, ...(f.starters || {}) } });
    if (!r.ok) throw new Error(r.error);
    const phase = cleanPhase(f.phase) || 1;
    this.ensurePhase(phase);
    this._s.footings.push({ id, ...r.footing, phase });
    return id;
  }
  updateFooting(id, patch) {
    const i = this._s.footings.findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('model.err.footing-gone'));
    wholeStarters(patch.starters);
    const f = this._s.footings[i];
    const r = cleanFooting({ ...f, ...patch, mat: { ...f.mat, ...(patch.mat || {}) }, starters: { ...f.starters, ...(patch.starters || {}) } });
    if (!r.ok) throw new Error(r.error);
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : f.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    this._s.footings[i] = { id, ...r.footing, phase };
  }
  removeFootings(ids) { const set = new Set(ids); this._s.footings = this._s.footings.filter((f) => !set.has(f.id)); this._dropConnIds(); }

  // ---- reinforced concrete (0.9 RC.1, rc-detail.js) ----
  rcState() { if (!this._s.rc) this._s.rc = { settings: cleanSettingsRc(barListOn(this._s) ? { inner: 'rule', hookR: 'auto', hookO: 'auto', fit: 'x', fitGap: 5, crank: 50, jointTies: 'put', sheet: 3 } : {}), elements: [], loose: [] }; return this._s.rc; }
  dropRcIfEmpty() { const r = this._s.rc; if (r && !r.elements.length && !r.loose.length && !r.placed?.length && !r.touched) delete this._s.rc; }
  /** The last concrete was cut: how its bars are made (was: `rc` before) stays with the project when a new one would make them otherwise, so that pasted again they are the same bars. */
  keepRcSettings(was) {
    if (this._s.rc) return;
    const rc = this.rcState();
    if (!was.meshTypes && JSON.stringify(rc.settings) === JSON.stringify(was.settings)) { delete this._s.rc; return; }
    rc.settings = was.settings; if (was.meshTypes) rc.meshTypes = was.meshTypes; rc.touched = true;
  }
  // MW.1513: bars placed by hand, one bar or a set along a path (records: rc/handbars.js)
  addPlaced(rec) {
    const rc = this.rcState();
    if ((rc.placed?.length || 0) >= MAX_PLACED) throw new Error(t('rc.hand.err.too-many', { n: MAX_PLACED }));
    const r = cleanPlaced(rec, BARS);
    if (!r.ok) throw new Error(t('rc.hand.err.' + r.code, r.vars));
    const phase = cleanPhase(rec.phase) || 1;
    this.ensurePhase(phase);
    const id = this.nextId('b');
    rc.placed = [...(rc.placed || []), { id, phase, ...r.rec }];
    return id;
  }
  /** patch: any of the record's fields; dims and frame merge, set: null takes the set away. */
  updatePlaced(id, patch) { this.updatePlacedMany(new Map([[id, patch]])); }
  /** patches: Map(id → patch), in one pass over the list. */
  updatePlacedMany(patches) {
    const made = new Map();
    for (const cur of this._s.rc?.placed || []) {
      const patch = patches.get(cur.id); if (!patch) continue;
      const next = { ...cur, ...patch, dims: { ...cur.dims, ...(patch.dims || {}) } };
      const r = cleanPlaced(next, BARS);
      if (!r.ok) throw new Error(t('rc.hand.err.' + r.code, r.vars));
      const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : cur.phase || 1;
      if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
      this.ensurePhase(phase);
      made.set(cur.id, { id: cur.id, phase, ...r.rec });
    }
    if (made.size < patches.size) throw new Error(t('rc.err.gone'));
    this._s.rc.placed = this._s.rc.placed.map((x) => made.get(x.id) || x);
  }
  /** MW.1656: bars 0 … k-1 of a set stay as record `id`, the rest become a set of their own. → the new record's id */
  splitPlaced(id, k) {
    const cur = this._s.rc?.placed?.find((x) => x.id === id);
    if (!cur) throw new Error(t('rc.err.gone'));
    const res = splitRec(cur, BARS.get(cur.bar), k, this._s.rc.settings);
    if (!res.ok) throw new Error(t('rc.hand.err.' + res.code, res.vars));
    const [a, b] = res.recs;
    this.updatePlaced(id, { ...a, lapPlan: a.lapPlan, set: a.set, frame: a.frame });
    const made = this.addPlaced({ ...b, phase: cur.phase || 1 }); joinGroupOf(this._s, id, [made]); return made;
  }
  removePlaced(ids) {
    if (!this._s.rc?.placed || !ids.length) return;
    const set = new Set(ids);
    this._s.rc.placed = this._s.rc.placed.filter((x) => !set.has(x.id));
    if (!this._s.rc.placed.length) delete this._s.rc.placed;
    this.dropRcIfEmpty();
  }
  addRc(e) {
    const rc = this.rcState();
    if (rc.elements.length >= MAX_ELEMENTS) throw new Error(t('rc.err.too-many', { n: MAX_ELEMENTS }));
    const el = cleanOne(e);
    const phase = cleanPhase(e.phase) || 1;
    this.ensurePhase(phase);
    const id = this.nextId('r');
    rc.elements.push({ id, phase, ...el });
    return id;
  }
  updateRc(id, patch) {
    const rc = this.rcState(), i = rc.elements.findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('rc.err.gone'));
    wholeBarCounts(patch);
    const { innerDropped, ...cur } = rc.elements[i];
    if (innerDropped && patch.ties?.inner === undefined && patch.crossTies === undefined) cur.innerDropped = innerDropped;   // said until somebody chooses those ties again (rc/inner-ties.js)
    const most = cur.kind === 'wall' && patch.tops ? topsMost({ z0: patch.z0 ?? cur.z0 }, patch.tops) : null; if (most !== null) throw new Error(t('rc.draw.err.top-high', { max: most }));
    const el = cleanOne(mergeInto(cur, patch), (r) => {
      if (cur.kind !== 'wall' || r.code !== 'opening-fit' || !patch.tops || patch.open) return errText(r);
      const [a, b, at] = patch.tops, n = r.vars?.n || 1 + (cur.open || []).findIndex((o) => o.sill + o.h > Math.min(a, b) - cur.cover);   // of a level top the opening is not named
      return n ? t('rc.draw.err.' + (at === undefined && Math.abs(a - b) <= 0.5 ? 'top-open' : 'slope-open'), { n }) : errText(r);
    });
    const off = patch.mesh && el.meshDropped?.find((d) => patch.mesh[d.layer]); if (off) throw new Error(errText(off));   // a mesh with a figure that cannot be: the one it had stays
    const no = shapeClash(cur, el) || (patch.tops && cur.kind === 'wall' && el.bars === 'imported' && !cur.tops && !el.tops && Math.abs(el.z1 - el.z0 - cur.z1 + cur.z0) > 0.01 ? 'slope-imported' : null); if (no) throw new Error(t('rc.draw.err.' + no));
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : cur.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    const was = rc.elements[i]; rc.elements[i] = { id, phase, ...el };
    if (el.kind === 'slab' && this._s.covers?.some((w) => w.kind === 'deck' && w.on?.slab === id)) { this.full = true; this._s.covers = this._s.covers.map((x) => { if (x.kind !== 'deck' || x.on?.slab !== id) return x; const { id: own, phase: ph, ...w } = x, r = refitDeck(w, was, rc.elements[i]); return r === w ? x : { id: own, phase: ph, ...this.coverMade(checkCover(r)) }; }); }   // its deck goes along (cover/deck-refit.js)
  }
  /** What a move, a turn or a mirror made of concrete (rc-move.js moveConcrete, each record checked there): put whole in its place. A merge as in updateRc would keep the mesh of the face it was on. */
  putConcrete({ elements, corbels, loose }) {
    const rc = this._s.rc;
    if (elements.size) rc.elements = rc.elements.map((x) => elements.get(x.id) || x);
    if (loose.size) rc.loose = rc.loose.map((x) => loose.get(x.id) || x);
    if (corbels) this._s.corbels = corbels;
  }
  /** A wall divided at s mm from its start: the first part keeps the id and the name, the second goes last, so that walls with no name keep their numbers.
   *  → { ids: [first, second], lost: { mesh, laps, hand, over, sets, filled } }   lost: sheets moved or taken out by hand are back; the lap places are as they were; how many hand-placed bars cross the cut (left whole);
   *  over: how many of the two walls' own bars go through the cut (none since end U-bars that do not fit in a short piece are closed ties); sets: how many hand-placed sets of this wall have bars on both sides of it (each stays whole with
   *  the piece it begins in); filled: fewer than 2 bars of a number at a spacing fell in a piece, which has the usual rule instead (rc-place.js) */
  splitRc(id, s) {
    const rc = this._s.rc, i = rc ? rc.elements.findIndex((x) => x.id === id) : -1;
    if (i < 0) throw new Error(t('rc.err.gone'));
    if (rc.elements.length >= MAX_ELEMENTS) throw new Error(t('rc.err.too-many', { n: MAX_ELEMENTS }));
    const el = rc.elements[i], phase = el.phase || 1;
    // how far its upright bars go on over its top: with their laps this says whether they have places of their own in the lap plan
    let splice = 0;
    if (el.kind === 'wall' && el.top === 'splice' && el.lapPlan) splice = Math.max(0, ...elementBars(el, ctxOf(this._s, rc.settings)).laps.filter((l) => l.above).map((l) => l.provided));
    const r = splitWall(el, s, { stock: rc.settings.stock, splice, db: barOf(el.v?.bar)?.db });
    if (!r.ok) throw new Error(t('rc.draw.err.' + CUT_WORD[r.why], r.vars || {}));
    const a = cleanOne(r.first), b = cleanOne(r.second), next = this.nextId('r');
    rc.elements[i] = { id, phase, ...a };
    rc.elements.push({ id: next, phase, ...b });
    const ctx = ctxOf(this._s, rc.settings), barsIn = (e) => { try { return elementBars(e, ctx).groups; } catch { return []; } };   // bars that cannot be made: its checks say so
    const over = [rc.elements[i], rc.elements[rc.elements.length - 1]].flatMap(barsIn).reduce((n, g) => n + g.polys.filter((pts) => crossesCut(el, s, tessellate(pts, g.rc))).length, 0);
    let hand = 0, sets = 0;
    if (rc.placed) {
      const own = new Set(rc.placed.filter((x) => x.host === id && x.set).map((x) => x.id)), sides = new Map();   // of each set, the sides of the cut its bars stand on
      for (const g of placedGroups(rc.placed, BARS, rc.settings)) for (const pts of g.polys) {
        if (crossesCut(el, s, pts)) hand++;
        else if (own.has(g.recId)) { const u = pts.map((p) => placeOn(el, p).u); sides.set(g.recId, (sides.get(g.recId) || new Set()).add(Math.min(...u) + Math.max(...u) > 2 * s)); }
      }
      sets = [...sides.values()].filter((q) => q.size > 1).length;
      rc.placed = rc.placed.map((x) => (x.host === id && placeOn(el, x.set ? x.set.path[0] : x.frame.o).u > s ? { ...x, host: next } : x));
    }
    joinGroupOf(this._s, id, [next]);
    return { ids: [id, next], lost: { ...r.lost, hand, over, sets } };
  }
  /** A column divided at the heights zs, going up: the first piece keeps the id and the name, the others go last. A corbel goes to the piece it stands on; its height is one of the model, so nothing else of it changes.
   *  Whether it may be cut there is asked before (rc-cut.js columnCuts). → { ids }   from the foot up */
  splitColumn(id, zs) {
    const rc = this._s.rc, i = rc ? rc.elements.findIndex((x) => x.id === id) : -1;
    if (i < 0) throw new Error(t('rc.err.gone'));
    if (rc.elements.length + zs.length > MAX_ELEMENTS) throw new Error(t('rc.err.too-many', { n: MAX_ELEMENTS }));
    const el = rc.elements[i], phase = el.phase || 1, made = columnPieces(el, zs).map((e) => cleanOne(e)), ids = made.map((_, k) => (k ? this.nextId('r') : id));
    rc.elements[i] = { id, phase, ...made[0] };
    for (let k = 1; k < made.length; k++) rc.elements.push({ id: ids[k], phase, ...made[k] });
    if (this._s.corbels?.some((c) => c.host?.el === id)) this._s.corbels = this._s.corbels.map((c) => { if (c.host?.el !== id) return c; const mid = c.host.z - c.h / 2, k = zs.filter((z) => z < mid).length; return k ? { ...c, host: { ...c.host, el: ids[k] } } : c; });
    joinGroupOf(this._s, id, ids);
    return { ids };
  }
  /** whole: their dapped ends and corbels go too (Cut, whose copy has them). */
  removeRc(ids, whole = false) {
    if (!this._s.rc || !ids.length) return;
    const set = new Set(ids);
    this._s.rc.elements = this._s.rc.elements.filter((x) => !set.has(x.id));
    // MW.1506: a deleted member lets go of its dapped ends and corbels; the tabs keep their records
    if (whole) for (const k of ['dappedEnds', 'corbels']) { const left = (this._s[k] || []).filter((r) => !set.has(r.host?.el)); if (left.length) this._s[k] = left; else delete this._s[k]; }
    else for (const k of ['dappedEnds', 'corbels']) if (this._s[k]?.some((r) => set.has(r.host?.el))) this._s[k] = this._s[k].map((r) => { if (!set.has(r.host?.el)) return r; const { host, ...rest } = r; return rest; });
    this.dropRcIfEmpty();
  }
  // ---- generic walls (gwall.js): they stand for what is not detailed, and nothing counts them ----
  addGeneric(x) {
    const r = checkGeneric(x), list = this._s.genericWalls || [];
    if (!r.ok) throw new Error(t(...sayWhy(r)));
    if (list.length >= GWALL.walls) throw new Error(t('gwall.err.many', { n: GWALL.walls }));
    const id = this.nextId('c'), phase = cleanPhase(x.phase) || 1;
    this.ensurePhase(phase);
    this._s.genericWalls = [...list, { id, phase, ...numberedGeneric(r.w, list) }];
    return id;
  }
  /** Other values for one; null takes a field away. Checked as a whole, so an opening that no longer fits stops it. */
  updateGeneric(id, { phase, ...patch }) {
    const list = this._s.genericWalls || [], i = list.findIndex((w) => w.id === id);
    if (i < 0) throw new Error(t('gwall.err.gone'));
    const { id: _, phase: was, ...w } = list[i], r = patchGeneric(w, patch), ph = phase === undefined ? was || 1 : cleanPhase(phase);
    if (!r.ok) throw new Error(t(...sayWhy(r)));
    if (!ph) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(ph);
    this._s.genericWalls = list.map((x, k) => (k === i ? { id, phase: ph, ...r.w } : x));
  }
  /** Divided at s along its middle line. The first piece keeps the id; both have the name, and the second goes into the group of the first. → { ids } */
  splitGeneric(id, s) {
    const list = this._s.genericWalls || [], w = list.find((x) => x.id === id);
    if (!w) throw new Error(t('gwall.err.gone'));
    if (list.length >= GWALL.walls) throw new Error(t('gwall.err.many', { n: GWALL.walls }));
    const r = splitGeneric(w, s);
    if (!r.ok) throw new Error(t(...sayWhy(r, true)));
    const phase = w.phase || 1, next = this.nextId('c');
    this._s.genericWalls = [...list.map((x) => (x.id === id ? { id, phase, ...r.first } : x)), { id: next, phase, ...numberedGeneric(r.second, list) }];
    joinGroupOf(this._s, id, [next]);
    return { ids: [id, next] };
  }
  removeGeneric(ids) {
    const gone = new Set(ids), left = (this._s.genericWalls || []).filter((w) => !gone.has(w.id));
    if (left.length) this._s.genericWalls = left; else delete this._s.genericWalls;
  }
  /** Moved ones (gwall.js moveGeneric): Map id → the wall. */
  putGeneric(map) {
    if (map.size) this._s.genericWalls = (this._s.genericWalls || []).map((w) => {
      const n = map.get(w.id), r = n && checkGeneric(n);
      if (r && !r.ok) throw new Error(t(...sayWhy(r)));
      return r ? { id: w.id, phase: w.phase || 1, ...r.w } : w;
    });
  }
  // ---- walls laid by pieces, of block or brick (mas/mas-rec.js): what is counted of them is worked out (mas/mas-lay.js) ----
  addMasonry(x) {
    const r = checkMasonry(x), list = this._s.masonry || [];
    if (!r.ok) throw new Error(t(...masonryWhy(r)));
    if (list.length >= MASONRY.walls) throw new Error(t('mas.err.many', { n: MASONRY.walls }));
    if (!roomFor(list, r.w)) throw new Error(t('mas.err.total', { n: MASONRY.total }));
    const id = this.nextId('i'), phase = cleanPhase(x.phase) || 1;
    this.ensurePhase(phase);
    this._s.masonry = [...list, { id, phase, ...numberedMasonry(r.w, list) }];
    return id;
  }
  /** Other values for one; null takes a field away. Checked as a whole. */
  updateMasonry(id, { phase, ...patch }) {
    const list = this._s.masonry || [], i = list.findIndex((w) => w.id === id);
    if (i < 0) throw new Error(t('mas.err.gone'));
    const { id: _, phase: was, ...w } = list[i], r = patchMasonry(w, patch), ph = phase === undefined ? was || 1 : cleanPhase(phase);
    if (!r.ok) throw new Error(t(...masonryWhy(r)));
    if (!roomFor(list, r.w, id) && mostOf(r.w) > mostOf(list[i])) throw new Error(t('mas.err.total', { n: MASONRY.total }));
    if (!ph) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(ph);
    this._s.masonry = list.map((x, k) => (k === i ? { id, phase: ph, ...r.w } : x));
  }
  /** One, or many: their ids. */
  removeMasonry(ids) {
    const gone = new Set([ids].flat()), left = (this._s.masonry || []).filter((w) => !gone.has(w.id));
    if (left.length) this._s.masonry = left; else delete this._s.masonry;
  }
  /** Moved ones (mas-rec.js moveMasonry): one wall with its id, or a Map id → the wall. */
  putMasonry(to) {
    const map = to instanceof Map ? to : new Map([[to.id, to]]);
    if (map.size) this._s.masonry = (this._s.masonry || []).map((w) => {
      const n = map.get(w.id), r = n && checkMasonry(n);
      if (r && !r.ok) throw new Error(t(...masonryWhy(r)));
      return r ? { id: w.id, phase: w.phase || 1, ...r.w } : w;
    });
  }
  /** A generic wall laid by pieces: the same line, openings, name, phase and group, as thick as the piece; the generic one goes. o: other fields of the record → the new id */
  detailGeneric(id, piece, o = {}) {
    const g = (this._s.genericWalls || []).find((w) => w.id === id); if (!g) throw new Error(t('gwall.err.gone'));
    const r = fromGeneric(g, piece, o); if (!r.ok) throw new Error(t(...masonryWhy(r)));
    const now = this.addMasonry({ ...r.w, phase: g.phase });
    if (this._s.groups) this._s.groups = this._s.groups.map((q) => (q.of.some((x) => x.p === id) ? { ...q, of: q.of.map((x) => (x.p === id ? { p: now } : x)) } : q));
    this.removeGeneric([id]); return now;
  }
  // ---- surfaces of sheets (cover/cover-rec.js): roofs, walls and decks. No steel: no list or weight of it counts them ----
  /** Checked as one that is typed: its shape has to be there, and what stands on something says where that is. → id */
  addCover(x) {
    const list = this._s.covers || [], own = this._s.coverShapes, bad = badDeck(x, x, own) || (x?.kind === 'deck' && x.on?.slab && list.some((q) => q.kind === 'deck' && q.on?.slab === x.on.slab && !(q.outline && x.outline)) ? { why: 'deck-has', vars: {} } : null), w = this.coverMade(bad || checkCover(x));   // two on one slab are the parts of one that was divided
    if (list.length >= COVER.covers) throw new Error(t('cover.err.many', { n: COVER.covers }));
    const id = this.nextId('l'), phase = cleanPhase(x.phase) || 1;
    this.ensurePhase(phase);
    this._s.covers = [...list, { id, phase, ...numberedCover(w, list) }];
    return id;
  }
  coverMade(r) {
    if (!r.ok) throw new Error(coverWhy(r));
    if (!sheetShape(r.w.shape, this._s.coverShapes)) throw new Error(t('cover.err.shape'));
    if (!placeOfCover(r.w)) throw new Error(t('cover.err.place'));
    return r.w;
  }
  /** Other values for one; null takes a field away, and those of `over`, `fix` and `deck` are changed one by one. */
  editCover(id, { phase, ...patch }) {
    const list = this._s.covers || [], i = list.findIndex((w) => w.id === id);
    if (i < 0) throw new Error(t('cover.err.gone'));
    const { id: _, phase: was, ...w } = list[i], got = this.coverMade(patchCover(w, patch, this._s.coverShapes)), next = got.deck?.treats && got.on?.slab ? tidyTreats(got, this._s.rc?.elements.find((e) => e.id === got.on.slab)) : got, ph = phase === undefined ? was || 1 : cleanPhase(phase);
    if (!ph) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(ph);
    this._s.covers = list.map((x, k) => (k === i ? { id, phase: ph, ...next } : x));
  }
  removeCovers(ids) {
    const gone = new Set(ids), left = (this._s.covers || []).filter((w) => !gone.has(w.id));
    if (left.length) this._s.covers = left; else delete this._s.covers;
  }
  /** Moved ones (cover-rec.js moveCover): Map id → the surface. */
  putCovers(map) {
    if (map.size) this._s.covers = (this._s.covers || []).map((w) => {
      const n = map.get(w.id), r = n && checkCover(n);
      if (r && !r.ok) throw new Error(coverWhy(r));
      return r ? { id: w.id, phase: w.phase || 1, ...r.w } : w;
    });
  }
  /** A shape typed from a supplier's paper (cover/shapes.js). → id */
  addCoverShape(x) {
    const r = checkShape(x), list = this._s.coverShapes || [];
    if (!r.ok) throw new Error(shapeWhy(r));
    if (list.length >= OWN_SHAPES.most) throw new Error(t('cover.shape.err.many', { n: OWN_SHAPES.most }));
    const id = this.nextId('l'); this._s.coverShapes = [...list, { id, ...r.s }];
    return id;
  }
  editCoverShape(id, patch) {
    const list = this._s.coverShapes || [], i = list.findIndex((q) => q.id === id);
    if (i < 0) throw new Error(t('cover.shape.gone'));
    const r = checkShape({ ...list[i], ...patch }); if (!r.ok) throw new Error(shapeWhy(r));
    this._s.coverShapes = list.map((q, k) => (k === i ? { id, ...r.s } : q));
  }
  /** Another one in its place, under its number: nothing of the old one stays. What is made of it follows. */
  putCoverShape(id, x) {
    const list = this._s.coverShapes || [], i = list.findIndex((q) => q.id === id), r = checkShape(x);
    if (i < 0) throw new Error(t('cover.shape.gone'));
    if (!r.ok) throw new Error(shapeWhy(r));
    this._s.coverShapes = list.map((q, k) => (k === i ? { id, ...r.s } : q));
  }
  /** One that a surface is made of stays. */
  removeCoverShape(id) {
    const n = (this._s.covers || []).filter((w) => w.shape === id).length; if (n) throw new Error(t('cover.shape.err.used', { n }));
    const left = (this._s.coverShapes || []).filter((q) => q.id !== id); if (left.length) this._s.coverShapes = left; else delete this._s.coverShapes;
  }
  /** A trim of the project's own (cover/trims.js). → id */
  addTrimShape(x) {
    const r = checkTrimShape(x), list = this._s.trimShapes || [];
    if (!r.ok) throw new Error(trimWhy(r));
    if (list.length >= TRIM.most) throw new Error(t('trim.err.many', { n: TRIM.most }));
    const id = this.nextId('l'); this._s.trimShapes = [...list, { id, ...r.s }];
    return id;
  }
  /** Other values for one; null takes a field away. What is made of it follows. */
  editTrimShape(id, patch) {
    const list = this._s.trimShapes || [], i = list.findIndex((q) => q.id === id);
    if (i < 0) throw new Error(t('trim.k.gone'));
    const r = checkTrimShape({ ...list[i], ...patch }); if (!r.ok) throw new Error(trimWhy(r));
    this._s.trimShapes = list.map((q, k) => (k === i ? { id, ...r.s } : q));
  }
  /** One that an edge has stays. */
  removeTrimShape(id) {
    const n = (this._s.covers || []).reduce((k, w) => k + (w.trims || []).filter((q) => q.trim === id).length, 0); if (n) throw new Error(t('trim.err.used', { n }));
    const left = (this._s.trimShapes || []).filter((q) => q.id !== id); if (left.length) this._s.trimShapes = left; else delete this._s.trimShapes;
  }
  /** MW.1506: a dapped end on a beam end, a corbel on a column face (or, with host null, taken off the model; the tab keeps its record). */
  placeDetail(kind, id, host) {
    const key = kind === 'dap' ? 'dappedEnds' : 'corbels', list = this._s[key] || [], rec = list.find((r) => r.id === id);
    if (!rec) throw new Error(t('rc.place.err.gone'));
    let next = null;
    if (host) {
      next = kind === 'dap' ? cleanDapHost(host) : cleanCorbelHost(host);
      const el = next && this._s.rc?.elements.find((x) => x.id === next.el);
      if (!el || el.kind !== (kind === 'dap' ? 'beam' : 'column')) throw new Error(t(kind === 'dap' ? 'rc.place.err.beam' : 'rc.place.err.column'));
      if (kind === 'dap' && list.some((r) => r.id !== id && r.host?.el === next.el && r.host.end === next.end)) throw new Error(t('rc.place.err.taken', { end: t('rc.end.' + next.end) }));
    }
    this._s[key] = list.map((r) => { if (r.id !== id) return r; const { host: old, ...rest } = r; return next ? { ...rest, host: next } : (kind === 'dap' && rest.dn >= rest.h ? { ...rest, dn: rest.h - 25 } : rest); });
  }
  /** MW.407: a mesh sheet type saved with the structure (same name replaces), or taken away. */
  saveMeshType(type) { const rc = this.rcState(); const r = cleanSheetType(type); if (!r.ok || !r.type.name) throw new Error(t('rc.err.' + (r.code || 'mesh-type'), r.vars || {})); rc.meshTypes = [...(rc.meshTypes || []).filter((x) => x.name !== r.type.name), r.type].slice(0, 100); rc.touched = true; }
  deleteMeshType(name) { const rc = this.rcState(); rc.meshTypes = (rc.meshTypes || []).filter((x) => x.name !== name); if (!rc.meshTypes.length) delete rc.meshTypes; rc.touched = true; }
  setRcSettings(patch) {
    if (typeof patch?.grade === 'string') { patch = { ...patch, grade: steelNamed(patch.grade, cleanSettingsRc({ ...this.rcState().settings, ...patch, grade: null }).fy) }; if (patch.grade && [...patch.grade.name].length > NAME_MOST) throw new Error(t('bar2.err.grade', { n: NAME_MOST })); }
    const bad = cleanBarSettings(patch).bad; if (bad.length) throw new Error(t('bar2.err.setting', { what: bad.map((k) => t('rc.set.' + k)).join(', ') }));
    const rc = this.rcState(); rc.settings = cleanSettingsRc({ ...rc.settings, ...patch }); rc.touched = true;
  }
  /** Bars read from a file (already checked by cleanRc / the importer). */
  addLoose(list) { const rc = this.rcState(); const ids = []; for (const b of list) { const id = this.nextId('x'); rc.loose.push({ id, ...b }); ids.push(id); } return ids; }
  /** Bars read from a file made bars placed by hand: made is [[its id, the record]]. Each takes the place of its own, in its group too. → the new ids */
  placeLoose(made) { const ids = made.map(([old, r]) => { const id = this.addPlaced(r); joinGroupOf(this._s, old, [id]); return id; }); this.removeLoose(made.map(([old]) => old)); return ids; }
  removeLoose(ids = null) { if (!this._s.rc) return; const set = ids && new Set(ids); this._s.rc.loose = set ? this._s.rc.loose.filter((b) => !set.has(b.id)) : []; this.dropRcIfEmpty(); }

  addStair(x) {
    const id = this.nextId('s');
    const r = cleanStair(x.gen > 1 ? x : { ...STAIR_DEFAULTS, ...x, tread: { ...STAIR_DEFAULTS.tread, ...(x.tread || {}) } });
    if (!r.ok) throw new Error(stairError(r));
    const phase = cleanPhase(x.phase) || 1;
    this.ensurePhase(phase);
    if (!Array.isArray(this._s.stairs)) this._s.stairs = [];
    this._s.stairs.push({ id, ...numbered(this._s, r.stair), phase });
    stairRods(this._s, r.stair);
    return id;
  }
  updateStair(id, patch) {
    const i = (this._s.stairs || []).findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('stair.err.gone'));
    const x = this._s.stairs[i];
    const r = cleanStair(x.gen > 1 || patch.gen > 1 ? stairPatch(x, patch) : { ...x, ...patch, tread: { ...x.tread, ...(patch.tread || {}) } });
    if (!r.ok) throw new Error(stairError(r));
    const phase = patch.phase !== undefined ? cleanPhase(patch.phase) : x.phase || 1;
    if (!phase) throw new Error(t('phase.err.number', { max: MAX_PHASE }));
    this.ensurePhase(phase);
    this._s.stairs[i] = { id, ...(r.stair.no ? r.stair : numbered(this._s, r.stair)), phase };
    stairRods(this._s, r.stair);
  }
  // ---- plant steel (0.13 FX.745) ----
  /**
   * Makes the members of plant record `id` from the generator's `gens` ([{ key, type, profile, material, start, end, rotation, position, role }]): a member that
   * carries the tag '<id>:<key>' is changed in place (same id, so its connections stay), a new key adds a member, a key that is gone takes its member and that
   * member's connections away. A key the person detached (plant entry `detached`) is left alone. A member that ran the other way or stood half round on what the
   * record made before (`was`) goes on doing so: its connections are on its ends. -> { added, updated, removed, lostConnections }.
   */
  syncPlant(id, gens, was = []) {
    const before = new Map(was.map((g) => [g.key, g]));
    const entry = (this._s.plant || []).find((x) => x.id === id);
    if (!entry) throw new Error(t('plant.err.gone'));
    const pre = id + ':', det = new Set(entry.detached || []), have = new Map();
    for (const m of this._s.members) if (m.gen && m.gen.startsWith(pre)) have.set(m.gen, m);
    const keep = new Set();
    let added = 0, updated = 0;
    for (const g of gens) {
      const tag = pre + g.key;
      if (det.has(g.key)) continue;
      keep.add(tag);
      const body = { profile: g.profile, material: g.material, start: g.start, end: g.end, rotation: g.rotation, position: g.position };
      const m = have.get(tag), old = before.get(g.key);
      if (m && old && sameRun(m, old) < 0) [body.start, body.end] = [g.end, g.start];
      if (m && old && halfTurned(m, old, this._s.profiles)) body.rotation = (g.rotation + 180) % 360;   // its flanges keep their connections
      if (m) { this.updateMember(m.id, body); updated++; } else { this.addMember({ ...body, type: g.type, name: cleanText(g.role || '', 40), gen: tag, phase: entry.phase }); added++; }   // a name the person typed stays
    }
    const gone = [...have.values()].filter((m) => !keep.has(m.gen)).map((m) => m.id), goneSet = new Set(gone);
    const lostConnections = this._s.connections.filter((c) => membersOf(c).some((mid) => goneSet.has(mid))).length;
    if (gone.length) this.removeMembers(gone);
    return { added, updated, removed: gone.length, lostConnections };
  }
  /** A new plant record (rec: plantsteel clean() shape) and its members. -> { id, ...syncPlant result }. */
  addPlant(p, gens = []) {
    const rec = plantClean(p.rec);
    if (!rec) throw new Error(t('plant.err.record'));
    const id = this.nextId('w'), phase = cleanPhase(p.phase) || 1;
    this.ensurePhase(phase);
    if (!Array.isArray(this._s.plant)) this._s.plant = [];
    this._s.plant.push({ id, kind: rec.kind, rec, phase });
    return { id, ...this.syncPlant(id, gens) };
  }
  /** Replaces a plant record and makes its members again (see syncPlant). */
  updatePlant(id, recIn, gens = []) {
    const i = (this._s.plant || []).findIndex((x) => x.id === id);
    if (i < 0) throw new Error(t('plant.err.gone'));
    const rec = plantClean(recIn);
    if (!rec || rec.kind !== this._s.plant[i].kind) throw new Error(t('plant.err.record'));
    const was = plantBuild(this._s.plant[i].rec).members;
    this._s.plant[i] = { ...this._s.plant[i], rec };
    return this.syncPlant(id, gens, was);
  }
  /** Takes a plant record, its members (and their connections) away. */
  removePlant(id) {
    const pre = id + ':', gone = this._s.members.filter((m) => m.gen && m.gen.startsWith(pre)).map((m) => m.id);
    if (gone.length) this.removeMembers(gone);
    this._s.plant = (this._s.plant || []).filter((x) => x.id !== id);
    this._dropWelds([id]);
  }
  /** Detach one generated member from its record: it stays as an ordinary member the person owns; regeneration no longer touches that key. */
  detachMember(memberId) {
    const m = this._mem(memberId);
    if (!m || !m.gen) return false;
    const [pid, key] = [m.gen.slice(0, m.gen.indexOf(':')), m.gen.slice(m.gen.indexOf(':') + 1)];
    const e = (this._s.plant || []).find((x) => x.id === pid) || (this._s.gens || []).find((x) => x.id === pid);
    if (e) e.detached = [...new Set([...(e.detached || []), key])];
    if (e?.made) e.loose = { ...(e.loose || {}), [key]: memberId };   // a form still knows which piece it was: what it makes round it is held to it
    delete m.gen;
    this.keys.add('e:members:' + memberId);
    if (this._s.gens?.some((g) => g.id === pid)) { if (!this._s.members.some((q) => q.gen && tagOf(q.gen)[0] === pid)) { this._s.gens = this._s.gens.filter((g) => g.id !== pid); if (!this._s.gens.length) delete this._s.gens; } }   // the last of its steel took the form with it
    return true;
  }

  addBolt(b) {
    const c = cleanBolt(b);
    if (!c) throw new Error(t('model.err.bolt'));
    if (!Array.isArray(this._s.bolts)) this._s.bolts = [];
    const id = this.nextId('k');
    this._s.bolts.push({ id, ...c });
    return id;
  }
  /** Removes loose bolts (ids), or all of them (null). */
  removeBolts(ids = null) { const set = ids && new Set(ids); this._s.bolts = set ? (this._s.bolts || []).filter((b) => !set.has(b.id)) : []; }
  removeStairs(ids) { const set = new Set(ids); this._s.stairs = (this._s.stairs || []).filter((x) => !set.has(x.id)); this._dropWelds(ids); }

  // ---- reference pictures (0.8 D8.15, picture.js): put the PNG in Model.pictureSrcs first, then add it by its hash ----
  addPicture(p) {
    const c = cleanPicture(p);
    if (!c || !c.hash) throw new Error(t('pic.err.bad'));
    if (!Array.isArray(this._s.pictures)) this._s.pictures = [];
    if (this._s.pictures.length >= MAX_PICTURES) throw new Error(t('pic.err.max', { max: MAX_PICTURES }));
    const id = this.nextId('g');
    this._s.pictures.push({ id, ...c });
    return id;
  }
  /** Changes x, y, z, opacity or mmPerPx (checked as a whole picture; the PNG stays). */
  updatePicture(id, patch) {
    const i = (this._s.pictures || []).findIndex((p) => p.id === id);
    if (i < 0) throw new Error(t('pic.err.gone'));
    const keep = this._s.pictures[i], next = { ...keep };
    for (const k of ['x', 'y', 'z', 'opacity', 'mmPerPx']) if (patch[k] !== undefined) next[k] = Number(patch[k]);
    const c = cleanPicture(next);
    if (!c) throw new Error(t('pic.err.value'));
    this._s.pictures[i] = { id, ...c, hash: keep.hash };
  }
  movePictures(ids, d) {
    const set = new Set(ids);
    for (const p of this._s.pictures || []) if (set.has(p.id)) this.updatePicture(p.id, { x: p.x + d[0], y: p.y + d[1], z: p.z + d[2] });
  }
  removePictures(ids) {
    const set = new Set(ids);
    if (!this._s.pictures) return;
    this._s.pictures = this._s.pictures.filter((p) => !set.has(p.id));
    if (!this._s.pictures.length) delete this._s.pictures;
  }

  addProfile(p) {
    const r = cleanCustom(p);
    if (!r.ok) throw new Error(r.error);
    if (this._s.profiles.some((x) => x.name.toUpperCase() === r.profile.name.toUpperCase())) throw new Error(t('model.err.profile-taken', { name: r.profile.name }));
    if (this._s.issues?.length || this._s.keptMarks?.length) r.profile.rev = 1;   // the name may have been another section's on a drawing that was issued (profiles.js sizesSaid)
    this._s.profiles.push(r.profile);
  }
  /** A profile that comes along with something placed (a framing panel): added, or the model's own of that name when the sizes are the same. */
  shareProfile(p) {
    const own = this._s.profiles.find((x) => profileKey(x.name) === profileKey(p.name));
    if (!own) this.addProfile(p); else if (!sameSizes(own, p)) throw new Error(t('model.err.profile-other', { name: own.name }));
  }
  _profileAt(name) {
    const i = this._s.profiles.findIndex((x) => profileKey(x.name) === profileKey(name));
    if (i < 0) throw new Error(t('model.err.profile-gone', { name }));
    return i;
  }
  /**
   * Changes a profile of the model's own: its sizes, its name, or both. Every member, stair, plant steel record, connection and form that has it follows; its shape
   * stays as long as anything does. Returns { profile, users } (users: see profileUsers; undefined when nothing has it), or null when nothing changed.
   */
  updateProfile(name, p) {
    const list = this._s.profiles, i = this._profileAt(name), was = list[i], r = cleanCustom({ density: was.density, ...p }, { saved: profileKey(p.name) === profileKey(was.name) });
    if (!r.ok) throw new Error(r.error);
    const next = r.profile, key = profileKey(was.name), users = profileUsers(this._s).get(key);
    if (list.some((x, n) => n !== i && profileKey(x.name) === profileKey(next.name))) throw new Error(t('model.err.profile-taken', { name: next.name }));
    if (users && next.kind !== was.kind) throw new Error(t('model.err.profile-shape', { name: was.name, what: usersText(users) }));
    if (next.name === was.name && sameProfile(next, was)) return null;
    next.rev = (was.rev || 0) + 1;   // the prints of its parts say their sizes from now on (profiles.js sizesSaid)
    const members = (users?.members || []).map((id) => this._mem(id)), tied = new Map(members.filter((m) => m.type === 'plate' && this.hasTied(m.id)).map((m) => [m, tiedFrame(m, list)]));
    const known = users && next.name !== was.name ? keepPrints(this._s) : null;
    list[i] = next;
    const rename = (rec, k) => { if (profileKey(rec[k]) === key) rec[k] = next.name; };
    for (const m of members) {
      if (profileKey(m.profile) === key) m.profile = next.name;
      if (m.joist) eachText(m.joist, rename);
      checkMember({ ...m }, list);   // a bent plate whose bends no longer fit: refused, as when its thickness is typed
      if (tied.has(m)) this.carryTied(m.id, tied.get(m), tiedFrame(m, list));
    }
    for (const x of [...(this._s.stairs || []), ...(this._s.plant || []).map((w) => w.rec)]) eachSection(x, rename);
    for (const x of this._s.stairs || []) if (x.gen > 1) eachText(x, rename);
    for (const k of Object.keys(NAMED)) for (const x of this._s[k] || []) eachText(k === 'gens' ? x.rec || {} : x, rename);
    if (next.name !== was.name) for (const g of this._s.gens || []) if (g.sections?.some((n) => profileKey(n) === key)) { g.sections = g.sections.filter((n) => profileKey(n) !== key); if (!g.sections.length) delete g.sections; }   // under another name it is the person's
    known?.();
    this.full = true;
    return { profile: next, users };
  }
  /** Takes a profile nothing uses out of the model. */
  removeProfile(name) {
    const i = this._profileAt(name), own = this._s.profiles[i], users = profileUsers(this._s).get(profileKey(own.name));
    if (users) throw new Error(t('model.err.profile-used', { name: own.name, what: usersText(users) }));
    this._s.profiles.splice(i, 1);
  }
}

/** The profile names (in capitals) the model uses: its members', and any the stairs, platforms, connections and their templates name. */
export function usedProfiles(state) {
  const out = new Set((state.members || []).map((m) => String(m.profile).trim().toUpperCase()));
  const walk = (x) => { if (typeof x === 'string') out.add(x.trim().toUpperCase()); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  for (const k of ['stairs', 'plant', 'connections', 'connTemplates', 'ownConns']) walk(state[k]);
  return out;
}

function vec(p) {
  if (!Array.isArray(p) || p.length !== 3) throw new Error(t('model.err.point'));
  const v = p.map(Number);
  if (v.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7)) throw new Error(t('model.err.coords'));
  return v;
}
/** FX.1358: the frame a plate's tied bolts and welds are measured in. */
function tiedFrame(m, custom) {
  const prof = getProfile(m.profile, custom);
  return { f: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, prof.depth), t: prof.t };
}
const lineLength = (m) => Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1], m.end[2] - m.start[2]);
/** A bought joist made longer or shorter: what is inside keeps its distance to both ends. */
const joistOfLength = (J, d) => (Math.abs(d) < 0.01 ? J : { ...J, s1: J.s1 + d, b1: J.b1 + d });
/** Why a member cannot have its profile: a plate of a size that is no plate names the size and its range; any other name is unknown. */
function profileError(m) {
  const bad = badPlateSizes(m.profile), keys = Object.keys(bad);
  if (!keys.length) return t('model.err.profile-unknown', { name: m.profile });
  if (m.outline && !('tp' in bad)) return t('plate.err.size');   // a shaped plate's width is its outline's: it has no box
  return keys.map((k) => plateSizeError(k, bad[k])).join(' ');
}
function checkMember(m, custom) {
  if (!getProfile(m.profile, custom)) throw new Error(profileError(m));
  if (!MATERIALS.includes(m.material) && !cleanText(m.material, 30)) throw new Error(t('model.err.material'));
  m.material = cleanText(m.material, 30);
  if (!['top', 'middle', 'bottom'].includes(m.position)) throw new Error(t('model.err.position'));
  if (!Number.isFinite(m.rotation)) throw new Error(t('model.err.rotation'));
  m.rotation = ((m.rotation % 360) + 360) % 360;
  const dx = m.end[0] - m.start[0], dy = m.end[1] - m.start[1], dz = m.end[2] - m.start[2];
  if (Math.hypot(dx, dy, dz) < 1) throw new Error(t('model.err.same-points'));
  if (m.shell) { const pl = getProfile(m.profile, custom); if (m.type !== 'plate' || pl.kind !== 'PL') throw new Error(t('shell.err.plate')); shellMember(m, pl.t); }
  if (m.outline) shapeMember(m, custom);
  if (m.joist && (m.type !== 'beam' || getProfile(m.profile, custom).kind !== '2L')) delete m.joist;
  if (m.joist && !cleanJoist(m.joist, Math.hypot(dx, dy, dz) + 1)) throw new Error(t('model.err.joist'));   // its webs or its bottom chord would go on past its end
  if (m.curve && (m.type === 'plate' || m.outline)) delete m.curve;
  if (m.curve) { const why = curveFault(m, Math.hypot(dx, dy, dz), custom); if (why) throw new Error(why); }
  if (m.react && m.type === 'plate') delete m.react;
  if ((m.camber || m.studs) && m.type !== 'beam') { delete m.camber; delete m.studs; }
  if (m.curve && m.camber) throw new Error(t('camber.err.rolled'));   // a rolled beam has its shape already
  if (m.curve && m.studs) throw new Error(t('studs.err.rolled'));
  if (m.bends) {   // bend.js: across a rectangular plate only
    const pl = getProfile(m.profile, custom);
    if (m.type !== 'plate' || pl.kind !== 'PL') delete m.bends;
    else { const why = m.outline ? 'outline' : checkBends(m.bends, Math.hypot(dx, dy, dz), pl.t); if (why) throw new Error(t('bend.err.' + why)); }
  }
}
/** Why this member cannot have its curve, in words, or null. */
function curveFault(m, chord, custom) {
  if (!m.curve.kind) return riseFits(chord, m.curve.rise) ? null : t('model.err.curve-rise');
  if (m.position !== 'middle') return t('curve.err.position');
  const f = shapeFault(m.curve, chord, getProfile(m.profile, custom));
  return f ? t('curve.err.' + f.key, f.fills) : null;
}
/** FX.852: the optional shaped-plate and assembly fields of an untrusted member. */
function shapeFields(mem, src, custom) {
  if (src.shell && mem.type === 'plate') mem.shell = src.shell;   // shell.js; checked and cleaned in checkMember, where one that cannot be made is refused
  else if (src.outline && mem.type === 'plate') mem.outline = src.outline;
  if (typeof src.attach === 'string' && /^[a-z]\d+$/.test(src.attach) && src.attach !== mem.id) mem.attach = src.attach;
  const js = mem.type === 'beam' && src.joist && cleanJoist(src.joist); if (js) mem.joist = js;   // joist-shape.js: bought
  const w = Number(src.weld);
  if (w > 0 && w <= 100) mem.weld = w;
  if (src.asmAs === 'beam' || src.asmAs === 'column') mem.asmAs = src.asmAs;
  if (['web', 'top', 'bottom'].includes(src.role)) mem.role = src.role;
  const re = mem.type !== 'plate' && src.react && cleanReact(src.react); if (re) mem.react = re;   // end-force.js
  if (src.noLift === true) mem.noLift = true;   // FX.1099: left out of the erection plan
  const fin = typeof src.finish === 'string' && cleanText(src.finish, FINISH_LEN); if (fin) mem.finish = fin;
  const b = src.builtup && cleanBuiltup(src.builtup);
  if (b && b.ok) mem.builtup = b.spec;
  const cv = mem.type !== 'plate' && cleanCurve(src.curve);   // rolled to an arc (curve.js); one that does not fit its chord is let go
  if (cv && (cv.kind || riseFits(Math.hypot(...[0, 1, 2].map((i) => mem.end[i] - mem.start[i])), cv.rise))) mem.curve = cv;   // of the others checkMember says why
  else if (src.curve?.kind && mem.type !== 'plate') throw new Error(t('curve.err.figures'));
  if (mem.type === 'beam' && !mem.curve) {   // studs.js; one that does not read is let go
    const cb = src.camber && cleanCamber(src.camber), st = cleanStuds(src.studs);
    if (cb) mem.camber = cb;
    if (st) mem.studs = st;
  }
  const bends = mem.type === 'plate' && !mem.outline ? cleanBends(src.bends) : [], pl = bends.length && getProfile(mem.profile, custom);   // bend.js; bends that do not fit the plate are let go
  if (pl && pl.kind === 'PL' && !checkBends(bends, Math.hypot(...[0, 1, 2].map((i) => mem.end[i] - mem.start[i])), pl.t)) mem.bends = bends;
}
/**
 * FX.852: a plate with an outline is checked and its line and width are made the outline's box (holes keep their place on the
 * steel). A rectangle that fills the box is stored as an ordinary plate.
 */
function shapeMember(m, custom) {
  if (m.type !== 'plate') { delete m.outline; return; }
  const c = cleanOutline(m.outline);
  if (c.error) throw new Error(t('plate.err.' + c.error));
  const prof = getProfile(m.profile, custom);
  if (!prof || prof.kind !== 'PL') throw new Error(t('plate.err.profile'));
  const fit = fitOutline(c.outline);
  const f = frame(m.start, m.end, m.rotation);
  const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
  const start = add(add(m.start, mul(f.x, fit.dx)), mul(f.u, fit.dy)), end = add(start, mul(f.x, fit.L));
  const name = plateName(prof.t, fit.w);
  if (!(fit.L >= 1) || !getProfile(name, custom)) throw new Error(t('plate.err.size'));
  const moved = Math.abs(fit.dx) > 0 || Math.abs(fit.dy) > 0 || Math.abs(f.len - fit.L) > 0.002;
  if (moved) { m.start = start.map(r3); m.end = end.map(r3); }
  if ((fit.dx || fit.dy) && m.holes) m.holes = m.holes.map((h) => ({ ...h, x: r3(h.x - fit.dx), y: r3(h.y - fit.dy) }));
  m.profile = name;
  m.position = m.position || 'middle';
  if (isRectangle(fit.outline, fit.L, fit.w)) delete m.outline; else m.outline = fit.outline;
}
export function cleanText(s, max) {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
/** What an anchor rod of a tank says of its nuts (gen-tank-anchor.js): how far it stands over what the nut is on, whether that is a plate washer, and whether there is a second nut. */
const rodTop = (b) => (b.kind === 'ANCHORBOLT' && typeof b.proj === 'number' && b.proj >= 1 && b.proj <= 1000 ? { proj: Math.round(b.proj * 1000) / 1000, ...(b.onPlate === true ? { onPlate: true } : {}), ...(b.lock === true ? { lock: true } : {}) } : {});
/** A loose bolt (untrusted): d 3–100, length 5–5000 mm, head anywhere within 10 km, axis any non-zero direction. */
function cleanBolt(b) {
  if (!b || typeof b !== 'object') return null;
  const d = Number(b.d), L = Number(b.length);
  const head = Array.isArray(b.head) ? b.head.map(Number) : [], ax = Array.isArray(b.axis) ? b.axis.map(Number) : [];
  if (!(d >= 3 && d <= 100) || !(L >= 5 && L <= 5000) || head.length !== 3 || ax.length !== 3 || [...head, ...ax].some((v) => !Number.isFinite(v)) || head.some((v) => Math.abs(v) > 1e7)) return null;
  const n = Math.hypot(...ax);
  if (n < 1e-9) return null;
  const r = (v) => Math.round(v * 1000) / 1000;
  return { d: r(d), length: r(L), grade: cleanText(b.grade, 20), kind: b.kind === 'ANCHORBOLT' ? 'ANCHORBOLT' : 'BOLT', head: head.map(r), axis: ax.map((v) => Math.round(v / n * 1e6) / 1e6), phase: cleanPhase(b.phase) || 1, ...rodTop(b),
    ...(/^m\d+$/.test(String(b.on)) ? { on: String(b.on) } : {}) };
}
/** Gives issues their ids, one after the other: sheet|rev, the same in every window; one said twice gets a number. */
function issueIds(had = []) {
  const seen = new Set(had.map((x) => x.id));
  return ({ id, ...x }) => {
    const base = x.sheet + '|' + x.rev;
    let k = base;
    for (let n = 2; seen.has(k); n++) k = base + '~' + n;
    seen.add(k);
    return { ...x, id: k };
  };
}
/** The state as it is once these issues are in it and their marks kept, `state` untouched: what a sheet is drawn from to keep it as issued. */
export function issuedState(state, list, kept) {
  const s = { ...state, issues: [...(state.issues || [])] }, tx = new Tx(s);
  tx.addIssues(list); tx.keepMarks(kept);
  return s;
}
/** What an edit would leave, `state` untouched: fn(tx, its copy). */
export function tried(state, fn) { const s = structuredClone(state); fn(new Tx(s), s); return s; }
/** One issue record (untrusted). */
function cleanIssue(x) {
  if (!x || typeof x !== 'object') return null;
  const sheet = cleanText(x.sheet, 120), number = cleanText(x.number, 30), rev = cleanText(x.rev, 5).toUpperCase();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) ? String(x.date) : '';
  const hash = /^[0-9A-F]{8}$/i.test(String(x.hash)) ? String(x.hash).toUpperCase() : '';
  if (!sheet || !number || !/^[A-Z]{1,5}$/.test(rev) || !hash) return null;
  const out = { sheet, number, rev, date, note: cleanText(x.note, 60), hash };
  // what each part drawn on the sheet looked like at this issue (0.4 D19): { 'part:<id>' | 'footing:<id>': 8-hex print }
  if (x.parts && typeof x.parts === 'object' && !Array.isArray(x.parts)) {
    const parts = {};
    for (const [k, v] of Object.entries(x.parts).slice(0, 5000)) if (/^(part|footing|note):[\w.:-]{1,80}$/.test(k) && /^[0-9A-F]{8}$/i.test(String(v))) parts[k] = String(v).toUpperCase();
    out.parts = parts;
  }
  // a sheet with several parts: their marks (revsByNumber). What its title block said, as a hash. Which kept print is its copy
  const covers = Array.isArray(x.covers) ? [...new Set(x.covers.slice(0, 200).map((v) => cleanText(v, 30)).filter(Boolean))] : [];
  if (covers.length) out.covers = covers;
  if (typeof x.lang === 'string' && /^[A-Za-z][A-Za-z0-9-]{1,19}$/.test(x.lang) && /^[0-9A-F]{8}$/.test(String(x.plain))) Object.assign(out, { lang: x.lang, plain: x.plain });   // sheet-lang.js
  if (x.qty && typeof x.qty === 'object' && !Array.isArray(x.qty)) { const q = Object.entries(x.qty).slice(0, 200).filter(([m, n]) => RULE_MARK_RE.test(m) && Number.isInteger(n) && n >= 0 && n <= 1e6); if (q.length) out.qty = Object.fromEntries(q); }   // how many a part drawing said (issues.js saidQty)
  for (const k of ['tbHash', 'copy']) if (typeof x[k] === 'string' && (k === 'copy' ? /^[\w-]{8,80}$/ : /^[0-9A-F]{8}$/).test(x[k])) out[k] = x[k];
  return out;
}
/**
 * 0.12: a part an add-on importer read (api.files.importer on this app, e.g. Steel shop files; asked from detailcraft.js openFile).
 * got = { name, members: [{ type, profile, fallback?, material, name, length, holes: [{face, x, y, d}], cuts: [cope] }], notes: [text] }.
 * `fallback` is a custom profile (addProfile) for a profile name the catalogue does not know. The members stand end to end along x, 1 m apart.
 * → { model, dropped, losses } with `dropped` = how many holes and cuts the model refused, and `losses` = what was not kept as the file
 * had it, by reason: [{ code, n }] (importLossCode; nothing dropped or changed silently). Throws a plain message when a member cannot be made.
 */
export function modelFromImport(got) {
  const m = new Model(emptyState(cleanText(got && got.name, 60) || undefined));
  let dropped = 0, x0 = 0;
  const drawn = new Set();
  const lost = new Map();
  const lose = (code) => lost.set(code, (lost.get(code) || 0) + 1);
  m.change('import', (tx) => {
    for (const p of (got && got.members) || []) {
      let profile = String(p.profile || '');
      if (!getProfile(profile, m.state.profiles)) {
        if (!p.fallback) throw new Error(t('model.err.profile-unknown', { name: profile }));
        tx.addProfile(p.fallback);
        profile = p.fallback.name;
      }
      // FX.852: a plate with its true contour: the outline's box is the part; holes keep their place on the steel
      let length = Number(p.length), outline = null, off = [0, 0];
      const pr0 = p.type === 'plate' && p.outline ? getProfile(profile, m.state.profiles) : null;
      if (pr0) {
        const c = cleanOutline(p.outline);
        if (!c.error) { const fit = fitOutline(c.outline); outline = fit.outline; length = fit.L; off = [fit.dx, fit.dy]; profile = plateName(pr0.t, fit.w); drawn.add(p); }
      }
      const id = tx.addMember({ type: p.type, profile, material: p.material, name: p.name, start: [x0, 0, 0], end: [x0 + length, 0, 0], ...(outline ? { outline } : {}) });
      const pr = getProfile(profile, m.state.profiles);
      const faces = holeFaces(pr);
      for (const h of p.holes || []) {
        if (h && !faces.includes(h.face)) { dropped++; lose('hole-face'); continue; }   // e.g. a flange (u, o) hole on a plate: kept, it drew nowhere
        try { tx.addHole(id, { ...h, x: Number(h.x) - off[0], y: Number(h.y) - off[1] }); if (h && (h.slot || h.run) && !cleanSlot(h.slot)) lose('hole-slot'); } catch { dropped++; lose(importLossCode('hole', h)); }
      }
      for (const c of p.cuts || []) { try { tx.addCut(id, c); } catch { dropped++; lose(importLossCode('cut', c)); } }
      x0 += length + 1000;
    }
  });
  m.state = m.state;   // the import is the starting point: no undo step back to an empty model
  // FX.852: the notes that said a contour was lost, for the parts whose contour came in
  const kept = new Set([...drawn].map((p) => p.contourNote).filter(Boolean));
  return { model: m, dropped, notes: ((got && got.notes) || []).filter((n) => !kept.has(n)), losses: [...lost].map(([code, n]) => ({ code, n })) };
}
/**
 * Why an imported hole or cut was not kept (cleanHole / cleanCut said no): the code of its message, 'import.loss.<code>' in the language
 * files. A hole with a slot run is kept as a round hole and reported as 'hole-slot' by modelFromImport, unless it is a slot as slot.js has it.
 */
export function importLossCode(what, v) {
  if (what === 'cut') return v && v.kind && v.kind !== 'cope' && !isPartCut(v) ? 'cut-kind' : 'cut-other';
  if (!v || !['web', 'top', 'bottom', 'plate'].includes(v.face)) return 'hole-face';
  const d = Number(v.d);
  if (d === 0) return 'hole-mark';
  return 'hole-size';
}
/** The losses of modelFromImport as one line of text (empty when nothing was lost). */
export function importLossText(losses) {
  return (losses || []).length ? t('import.loss.lead', { list: losses.map((l) => t('import.loss.' + l.code, { n: l.n })).join('; ') }) : '';
}
function cleanHole(h) {
  if (!h || !['web', 'top', 'bottom', 'plate'].includes(h.face)) return null;
  const x = Number(h.x), y = Number(h.y), d = Number(h.d);
  if (![x, y, d].every(Number.isFinite) || d <= 0 || d > HOLE_D_MAX || Math.abs(x) > 1e6 || Math.abs(y) > 1e4) return null;
  const out = { face: h.face, x, y, d };
  const cone = cleanCone(h.cone);   // FX.1154: optional; a cone that does not fit this hole is dropped, never kept
  const slot = cleanSlot(h.slot);
  if (h.face === 'web' && (h.wall === 1 || h.wall === -1)) out.wall = h.wall;
  if (slot) out.slot = slot; else if (cone && cone.D > d) out.cone = cone;   // a slot takes no countersink
  return out;
}
/** FX.1153: a plate's edge preparations from an untrusted file: only on plates, one per edge, ids made unique. */
function cleanMemberPreps(m, uid) {
  if (m.type !== 'plate' || !Array.isArray(m.preps)) return [];
  const seen = new Set(), out = [];
  for (const g of m.preps.slice(0, MAX_PREPS)) { const k = cleanPrep(g); if (k && !seen.has(k.edge)) { seen.add(k.edge); k.id = uid(g.id, 'g'); out.push(k); } }
  return out;
}
function cleanCut(c) {
  if (isPartCut(c)) return cleanPartCut(c);
  if (c && c.kind === 'saddle') return cleanSaddle(c);   // a round tube's end on another round tube (saddle.js)
  if (c && (c.kind === 'plumb' || c.kind === 'skew') && ['start', 'end'].includes(c.end)) {
    const back = Number(c.back ?? 0), web = Number(c.web ?? 0), flange = Number(c.flange ?? 0);
    if (!(back >= 0 && back < 5000)) return null;
    if (c.kind === 'plumb') return { kind: 'plumb', end: c.end, back };
    return Math.abs(web) <= 75 && Math.abs(flange) <= 75 && (web || flange || c.wrap === true) ? { kind: 'skew', end: c.end, web, flange, back, ...(c.wrap === true ? { wrap: true } : {}) } : null;   // wrap: with its template (saddle-fit.js)
  }
  if (!c || c.kind !== 'cope' || !['start', 'end'].includes(c.end) || !['top', 'bottom'].includes(c.side)) return null;
  const length = Number(c.length), depth = Number(c.depth);
  if (!(length > 0 && length < 1e5 && depth > 0 && depth < 5000)) return null;
  const di = Number(c.depthIn), depthIn = di > 0 && di < 5000 && Math.abs(di - depth) > 0.05 ? di : 0;   // its depth at the inside corner (cope.js), when the long cut runs at an angle
  const r = Math.min(Number(c.r) || 0, copeRMax({ length, depth, depthIn }));   // the inside corner's radius (cope.js); 0 = square
  return { kind: 'cope', end: c.end, side: c.side, length, depth, ...(depthIn ? { depthIn } : {}), ...(r > 0 ? { r } : {}) };
}

/**
 * 0.11 DC.27: Save for an older version (0.10 and before): the model file (toJSON text) with every id above 2^31 - 1 numbered again
 * from the lowest free number, every reference rewritten (history/ids.js narrowIds), seq after the highest id, no formatVersion.
 * Throws when the ids do not fit. → the file's text.
 */
export function olderCopy(text) {
  const file = JSON.parse(text);
  const { obj } = narrowIds(file, { limit: OLD_LIMIT });
  delete obj.formatVersion;
  if (obj.copyOf) delete obj.copyOf.w;   // its pieces have other numbers now: it cannot be followed by them (copy-clock.js)
  obj.seq = Math.max(Number.isInteger(file.seq) && file.seq <= OLD_LIMIT ? file.seq : 1, maxOf(idNumbers(obj)) + 1);
  return JSON.stringify(obj, null, 1);
}
/** Reads a saved model (untrusted). { state, warnings } or throws a plain message. */
const NOT_DATA = /"(toString|valueOf)"\s*:/;   // never written by the program; in a value that should be a text or a number they would stop the reading of the whole file
export function readModel(text) {
  let j;
  try { j = typeof text !== 'string' ? text : NOT_DATA.test(text) ? JSON.parse(text, (k, v) => (k === 'toString' || k === 'valueOf' ? undefined : v)) : JSON.parse(text); } catch { throw new Error(t('model.err.not-json')); }
  if (!j || j.format !== FORMAT) throw new Error(t('model.err.not-model'));
  if (!Number.isInteger(j.version) || j.version < 1) throw new Error(t('model.err.no-version'));
  if (j.version > VERSION_LAST || NOT_HERE.includes(j.version)) throw new Error(t('model.err.newer', { version: j.version }));
  const warnings = [];
  let over = 0;   // what the file holds past the limits below: said in a warning, and Save does not go over that file (detailcraft.js openFile)
  const first = (list, max) => { const a = Array.isArray(list) ? list : []; over += Math.max(0, a.length - max); return a.slice(0, max); };
  const s = emptyState(cleanText(j.name, 80) || t('model.name.untitled'));
  if (/^[0-9a-f]{16}$/.test(j.uid)) s.uid = j.uid; else delete s.uid;   // a file from before it: its IFC ids stay the ones its name gives
  const gl = (arr) => first(arr, 60).map((g) => { const o = { label: cleanText(g?.label, 8), at: Number(g?.at) }; const dp = cleanElevDepth(g?.depth); if (dp !== null) o.depth = dp; return o; }).filter((g) => g.label && Number.isFinite(g.at));   // DC.132: depth = this elevation's own depth
  { const tf = cleanTitleFields(first(j.titleFields, TITLE_FIELDS)); if (tf.length) s.titleFields = tf; }
  s.grids = { x: gl(j.grids?.x).sort((a, b) => a.at - b.at), y: gl(j.grids?.y).sort((a, b) => a.at - b.at) };
  { const ed = cleanElevDepth(j.elevDepth); if (ed !== null) s.elevDepth = ed; }   // DC.132: the project's default elevation depth; a file without it keeps 1000 (elevdepth.js)
  const lv = first(j.levels, 200).map((l) => ({ name: cleanText(l?.name, 40), z: Number(l?.z) })).filter((l) => l.name && Number.isFinite(l.z));
  s.levels = lv.length ? lv.sort((a, b) => a.z - b.z) : s.levels;
  for (const p of first(j.profiles, 500)) {
    const r = cleanCustom(p, { saved: true });
    if (r.ok && !s.profiles.some((x) => x.name.toUpperCase() === r.profile.name.toUpperCase())) s.profiles.push(r.profile); else warnings.push(t('model.warn.profile'));
  }
  const gens = [];   // the forms of the generators; a member's tag of one that cannot be read goes with it
  for (const x of first(j.gens, FILE_MAX.gens)) { const g = cleanGen(x), id = String(x?.id || ''); if (g && /^z\d{1,16}$/.test(id) && !gens.some((q) => q.id === id)) gens.push({ id, kind: g.kind, rec: g.rec, phase: cleanPhase(x.phase) || 1, made: g.made, ...(g.boltStd ? { boltStd: true } : {}), ...(g.detached ? { detached: g.detached } : {}), ...(g.loose ? { loose: g.loose } : {}), ...(g.sections ? { sections: g.sections } : {}) }); else warnings.push(t('gen.warn.read')); }
  const plantIds = new Set([...(Array.isArray(j.plant) ? j.plant : []), ...gens].map((x) => String(x?.id || '')));   // 0.13 FX.745: a member keeps its `gen` tag only while the record it names is in this file (a paste brings none)
  const ids = new Set();
  let inFile = null, twice = 0;   // every number the file has, once one is needed: a new one must not be another thing's further on
  const uid = (id, prefix) => {
    let v = cleanText(id, 20);
    const named = /^[a-z]\d+$/.test(v);
    if (!named || ids.has(v)) {
      if (named) twice++;
      if (!inFile) { inFile = new Set(); const walk = (x) => { if (!x || typeof x !== 'object') return; if (typeof x.id === 'string') inFile.add(x.id.trim()); for (const k in x) if (typeof x[k] === 'object') walk(x[k]); }; walk(j); }
      let n = 100000 + ids.size;
      while (ids.has(prefix + n) || inFile.has(prefix + n)) n++;
      v = prefix + n;
    }
    ids.add(v);
    return v;
  };
  let dropped = 0, unbent = 0, shells = 0, uncurved = 0;
  for (const m of first(j.members, FILE_MAX.members)) {
    try {
      if (m?.shell && ++shells > MAX_SHELLS) throw new Error('shells');
      const mem = {
        id: uid(m.id, 'm'), type: MEMBER_TYPES.includes(m.type) ? m.type : 'beam', profile: cleanText(m.profile, 40), material: cleanText(m.material, 30) || 'A992',
        start: vec(m.start), end: vec(m.end), rotation: Number(m.rotation) || 0, position: ['top', 'middle', 'bottom'].includes(m.position) ? m.position : 'middle',
        name: cleanText(m.name, 40),
        cuts: first(m.cuts, 50).map((c) => { const k = cleanCut(c); if (k) k.id = uid(c.id, 'k'); return k; }).filter(Boolean),
        holes: first(m.holes, 2000).map((h) => { const k = cleanHole(h); if (k) k.id = uid(h.id, 'h'); return k; }).filter(Boolean),
        phase: cleanPhase(m.phase) || 1,
      };
      const preps = cleanMemberPreps(m, uid);   // FX.1153
      if (preps.length) mem.preps = preps;
      if (m.panel) mem.panel = cleanText(m.panel, 40);
      if (typeof m.gen === 'string' && plantIds.has(m.gen.split(':')[0])) mem.gen = cleanText(m.gen, 60);   // 0.13 FX.745
      try { shapeFields(mem, m, s.profiles); if (mem.curve?.kind && curveFault(mem, Math.hypot(...[0, 1, 2].map((i) => mem.end[i] - mem.start[i])), s.profiles)) throw new Error('curve'); } catch (e) {   // FX.852
        if (!m.curve?.kind) throw e;
        delete mem.curve; shapeFields(mem, { ...m, curve: undefined }, s.profiles); uncurved++;   // straight between its ends, and said
      }
      if (m.locked === true) mem.locked = true;   // lock.js; a copy pasted from it (addMember) is not locked
      checkMember(mem, s.profiles);
      s.members.push(mem);
      if (Array.isArray(m.bends) && m.bends.length !== (mem.bends || []).length) unbent++;
    } catch { dropped++; }
  }
  if (dropped) warnings.push(t('model.warn.members', { n: dropped }));
  if (uncurved) warnings.push(t('model.warn.curves', { n: uncurved }));
  if (unbent) warnings.push(t('model.warn.bends', { n: unbent }));
  const memberIds = new Set(s.members.map((m) => m.id));
  // FX.852: an assembly link must name a member of this file that is not itself welded to another
  const heads = new Map(s.members.map((m) => [m.id, m]));
  for (const m of s.members) if (m.attach && (!heads.has(m.attach) || heads.get(m.attach).attach)) { delete m.attach; delete m.weld; delete m.role; }
  let droppedC = 0;
  { const r = readOwns(j.ownConns, uid); if (r.list.length) s.ownConns = r.list; if (r.dropped) warnings.push(t('own.warn.dropped', { n: r.dropped })); }
  for (const c of first(j.connections, FILE_MAX.connections)) {
    const base = DEFAULTS_OF[c?.type] || null, kind = kindOfType(c?.type);
    if (!base || !membersOf(c).every((id) => memberIds.has(id)) || kind.wrong(c)) { droppedC++; continue; }
    const params = { ...base }, given = renamedParams(c.type, c.params, true);   // 0.17's names
    for (const k of Object.keys(base)) {
      const v = given?.[k];
      if (v === undefined) continue;
      if (typeof base[k] === 'number') { const n = Number(v); if (Number.isFinite(n) && n >= (SIGNED_KEYS.has(k) ? -10000 : 0) && n <= 10000) params[k] = n; }
      else params[k] = cleanText(v, 30) || base[k];
    }
    const fresh = newParams(c.type);
    for (const [k, d] of Object.entries(laterParams(c.type))) {   // 0.13 FX.745: kept only when the file has them
      const v = given?.[k];
      if (v === undefined) continue;
      if (typeof d === 'number') { const n = Number(v); if (Number.isFinite(n) && n >= (SIGNED_KEYS.has(k) ? -10000 : 0) && n <= 10000) params[k] = n; } else params[k] = cleanText(v, 30);
      if (Object.hasOwn(fresh, k) && params[k] === fresh[k]) delete params[k];
    }
    cleanSlots(c.type, params);
    const placed = kind.place(c), late = Object.fromEntries((kind.late || []).map((k) => [k, placed[k]]));
    for (const k of kind.late || []) delete placed[k];
    const conn = { id: uid(c.id, 'j'), type: c.type, ...placed, params, ...late };   // in the order the files have had
    Object.assign(conn, cleanFields(conn, c)); { const by = c.by && cleanBy(c.by); if (by) conn.by = by; }
    s.connections.push(conn);
  }
  agree(s, false);   // the file's joints say what its connections of the user's do
  if (droppedC) warnings.push(t('model.warn.connections', { n: droppedC }));
  for (const f of first(j.footings, FILE_MAX.footings)) {
    const r = cleanFooting(f);
    if (r.ok) s.footings.push({ id: uid(f.id, 'f'), ...r.footing, phase: cleanPhase(f.phase) || 1 }); else warnings.push(t('model.warn.footing', { error: r.error }));
  }
  dropIds(s.connections, memberIds, new Set(s.connections.map((c) => c.id)), new Set(s.footings.map((f) => f.id)));
  s.bolts = [];
  for (const b of first(j.bolts, FILE_MAX.bolts)) { const c = cleanBolt(b); if (c?.on && !memberIds.has(c.on)) delete c.on; if (c) s.bolts.push({ id: uid(b.id, 'k'), ...c }); }
  s.stairs = [];
  for (const x of first(j.stairs, FILE_MAX.stairs)) {
    const r = cleanStair(x);
    if (r.ok) s.stairs.push({ id: uid(x.id, 's'), ...r.stair, phase: cleanPhase(x.phase) || 1 }); else warnings.push(t('model.warn.stair', { name: r.box ? t(r.box) : r.error }));
  }
  dropPicked(s, (id) => !memberIds.has(id));
  for (const x of first(j.plant, FILE_MAX.plant)) {   // 0.13 FX.745: plant steel records (plantsteel/plantsteel.js checks every field); the key exists only when there is one
    const rec = plantClean(x?.rec);
    if (!rec) { warnings.push(t('model.warn.plant')); continue; }
    const det = first(x.detached, 5000).map((k) => cleanText(k, 40)).filter(Boolean);
    const id = uid(x.id, 'w');
    if (!s.plant) s.plant = [];
    s.plant.push({ id, kind: rec.kind, rec, phase: cleanPhase(x.phase) || 1, ...(det.length ? { detached: det } : {}) });
  }
  if (gens.length) { for (const g of gens) ids.add(g.id); s.gens = gens; }
  const rc = cleanRc(j.rc, uid);   // 0.9 RC.1: reinforced concrete elements and loose bars (rc-detail.js)
  if (rc) { warnings.push(...rc.warnings); delete rc.warnings; if (j.rc?.touched) rc.touched = true; s.rc = rc; }
  if (j.genericWalls !== undefined) {   // generic walls (gwall.js): the key exists only when there is one
    const from = first(j.genericWalls, GWALL.walls), got = from.map((x) => [x, cleanGeneric(x)]).filter(([, w]) => w).map(([x, w]) => ({ id: uid(x.id, 'c'), phase: cleanPhase(x.phase) || 1, ...w }));
    for (const w of got) if (!w.no) Object.assign(w, numberedGeneric(w, got));
    if (got.length) s.genericWalls = got;
    if (got.length < from.length) warnings.push(t('model.warn.gwall', { n: from.length - got.length }));
  }
  if (j.masonry !== undefined) {   // walls of block or brick (mas/mas-rec.js): the key exists only when there is one
    const got = [], lost = [], over = []; let pieces = 0;
    for (const x of first(j.masonry, MASONRY.walls)) { const r = checkMasonry(x); if (r.ok && (pieces += mostOf(r.w)) > MASONRY.total) { pieces -= mostOf(r.w); over.push(r.w.name || String(r.w.no || '?')); } else if (r.ok) got.push({ id: uid(x.id, 'i'), phase: cleanPhase(x.phase) || 1, ...r.w }); else if (r.why === 'way') throw new Error(t('mas.err.way')); else lost.push(cleanText(x?.name, 40) || (Number.isInteger(x?.no) ? String(x.no) : '?')); }   // one that is detailed in a way that is not known here would lose a part: the file is not opened
    for (const w of got) if (!w.no) Object.assign(w, numberedMasonry(w, got));
    if (got.length) s.masonry = got;
    if (over.length) warnings.push(t('model.warn.masonry-many', { n: MASONRY.total, list: over.slice(0, 12).join(', ') + (over.length > 12 ? ' …' : '') }));
    if (lost.length) warnings.push(t('model.warn.masonry', { list: lost.slice(0, 12).join(', ') + (lost.length > 12 ? ' …' : '') }));
  }
  if (j.covers !== undefined || j.coverShapes !== undefined || j.trimShapes !== undefined) {   // surfaces of sheets (cover/cover-rec.js) and the shapes typed for them. One whose host or shape is not there stays as it is: it says where it was
    const typed = first(j.coverShapes, OWN_SHAPES.most), shapes = [], now = new Map();
    for (const x of typed) { const q = cleanShape(x); if (!q) continue; const id = uid(x.id, 'l'); if (typeof x.id === 'string' && !now.has(x.id)) now.set(x.id, id); shapes.push({ id, ...q }); }
    const bent = first(j.trimShapes, TRIM.most), trims = [], nowBent = new Map(); for (const x of bent) { const q = cleanTrimShape(x); if (!q) continue; const id = uid(x.id, 'l'); if (typeof x.id === 'string' && !nowBent.has(x.id)) nowBent.set(x.id, id); trims.push({ id, ...q }); }   // the trims of the project
    const from = first(j.covers, COVER.covers), got = from.map((x) => [x, cleanCover(x)]).filter(([, w]) => w && (placeOfCover(w) || w.on)).map(([x, w]) => ({ id: uid(x.id, 'l'), phase: cleanPhase(x.phase) || 1, ...w, shape: now.get(w.shape) || w.shape, ...(w.trims ? { trims: w.trims.map((q) => ({ ...q, trim: nowBent.get(q.trim) || q.trim })) } : {}) }));
    for (const w of got) if (!w.no) Object.assign(w, numberedCover(w, got));
    if (shapes.length) s.coverShapes = shapes; if (trims.length) s.trimShapes = trims; if (got.length) s.covers = got;
    const bad = from.length - got.length + typed.length - shapes.length + bent.length - trims.length; if (bad) warnings.push(t('model.warn.cover', { n: bad }));
    const lost = from.reduce((n, x) => n + (cleanCover(x) ? (x.kind === 'deck' ? [x.trims ?? []].flat().length : lostTrims(x.trims)) : 0), 0); if (lost) warnings.push(t('model.warn.trims', { n: lost }));   // what is left out of the trims of a surface that stays
    const dry = from.reduce((n, x) => n + (cleanCover(x) ? (x.kind === 'roof' ? lostDrains(x.drains) : [x.drains ?? []].flat().length) : 0), 0); if (dry) warnings.push(t('model.warn.drains', { n: dry }));   // and of its gutters
  }
  // phases: the file's list (numbers 1–999, names ≤ 40, no repeats), plus any a member or footing names
  const ph = [];
  for (const p of first(j.phases, MAX_PHASE)) {
    const n = cleanPhase(p?.n);
    if (n && !ph.some((x) => x.n === n)) ph.push({ n, name: cleanText(p?.name, 40) });
  }
  s.phases = withUsedPhases(ph.length ? ph : [{ n: 1, name: '' }], s);
  { const rules = cleanRules(j.numbering?.rules), sc = rules ? null : cleanScheme(j.numbering?.scheme); s.numbering = { perPhase: j.numbering?.perPhase !== false, ...(sc ? { scheme: sc } : {}), ...(rules ? { rules } : {}), ...(j.numbering?.shopBolts === true ? { shopBolts: true } : {}) }; if (badRules(j.numbering?.rules)) warnings.push(t('mrule.warn.file')); }
  const keep = new Map(first(j.keptMarks, 50000).map(cleanKept).filter(Boolean).map((k) => [k.id, k]));
  if (keep.size) s.keptMarks = [...keep.values()];
  const dimEd = new Map(first(j.dimEdits, 50000).map(cleanDimEdit).filter(Boolean).map((e) => [e.id, e]));
  if (dimEd.size) s.dimEdits = [...dimEd.values()];
  let badSheets = 0;   // what a person put on the drawings (sheet-state.js)
  for (const k of SHEET_KEYS) {
    const L = SHEET_LISTS[k], got = new Map();
    for (const x of first(j[k], L.max)) { const c = L.clean(x); if (!c) { badSheets++; continue; } const id = L.prefix ? uid(x.id, L.prefix) : c.id; got.set(id, L.prefix ? { id, ...c } : c); }
    if (got.size) s[k] = [...got.values()];
  }
  const codes = cleanCodes(j.codes); if (codes) s.codes = codes;   // one that is not known here stays as it is
  const setup = cleanSheetSetup(j.sheetSetup);
  if (setup) s.sheetSetup = setup;
  if (badSheets) warnings.push(t('model.warn.sheets', { n: badSheets }));
  s.connTemplates = [];   // 0.14 MW.502
  const tplIds = new Map();   // the file's number → the one it has here: the rules name them
  for (const x of first(j.connTemplates, MAX_TEMPLATES)) { const c = cleanTemplate(x); if (!c) continue; const id = uid(x.id, 't'); s.connTemplates = withTemplate(s.connTemplates, { ...c, id }); if (typeof x.id === 'string' && !tplIds.has(x.id)) tplIds.set(x.id, s.connTemplates.find((q) => q.type === c.type && q.name.toLowerCase() === c.name.toLowerCase()).id); }
  if (j.connRules !== undefined) {
    const r = cleanConnRules(j.connRules, { uid, tpl: tplIds }); if (r.rec) s.connRules = r.rec; if (r.dropped) warnings.push(t('rules.warn.read', { n: r.dropped }));
    if (r.ids?.size) for (const c of s.connections) if (c.by && r.ids.has(c.by.r)) c.by = { ...c.by, r: r.ids.get(c.by.r) };
  }
  if (!s.connTemplates.length) delete s.connTemplates;
  s.issues = first(j.issues, 20000).map(cleanIssue).filter(Boolean).map(issueIds());
  if (typeof j.regs === 'string' && j.regs.length < 2e5) s.regs = j.regs;   // 0.8 REG.1 step 4: the model's own regulation ticks (JSON text, add-on regs)
  const pa = cleanAcceptedDc(j.problems?.accepted);   // 0.7.1 → 0.8: accepted problems (docs/0.8-PROBLEMS-SPEC.md § File)
  if (pa.length) s.problems = { accepted: pa };
  const idsRec = cleanIdsRecord(j.ids);   // 0.7.1 71.25: the IDS the IFC export is checked against; its text goes to Model.idsTexts
  if (idsRec) s.ids = { name: idsRec.name, hash: idsHash(idsRec.text) };
  const an = cleanAnalysis(j.analysis);   // 0.6 LC.4: frame analysis settings and loads (optional; analysis.js)
  if (an) s.analysis = an;
  { const lost = cleanCode(j.analysis?.design?.code); if (lost && !codesOf('steel').some((c) => c.id === lost)) warnings.push(t('codes.steel-lost', { code: lost })); }
  const er = cleanErection(j.erection);   // 0.8 EG.72: cranes and their load charts, as the person entered them (erection.js)
  if (er.cranes.length) s.erection = er;
  const fd = cleanFoundation(j.foundation);   // 0.8 EG.5: soil and column loads for the footing checks (foundation.js)
  if (fd) s.foundation = fd;
  const cbl = cleanCorbels(j.corbels);   // MW.1055: nothing written when there is none, so an older file saves as before
  if (cbl.length) s.corbels = cbl;
  const del = cleanDappedList(j.dappedEnds);   // MW.1413: nothing written when there is none
  if (del.length) s.dappedEnds = del;
  const fr = cleanFraming(j.framing);   // 0.8 EG.6: framing panels (framing.js)
  if (fr) s.framing = fr;
  const sp = readSupply(j.supply);   // 0.8 round 3, EG.51: supplier stock and lead-time rows (lib/supply)
  if (sp) s.supply = sp;
  for (const k of ['calcs', 'reasons', 'docinfo']) {   // 0.9 DI.1 docinfo; 0.8 round 3: the shell's calc sheets and design reasons, kept as saved (the shell's modules clean them on load)
    const v = j[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && v.format === 'cadcraft-' + k && JSON.stringify(v).length <= 2e6) s[k] = v;
  }
  if (j.issuelog && typeof j.issuelog === 'object' && j.issuelog.format === 'cadcraft-issues' && JSON.stringify(j.issuelog).length <= 8e6) s.issuelog = j.issuelog;   // 0.10 BK.48: the shared issue history (issues-detail.js; issuelog/history.js cleans it)
  const wq = cleanWeldQc(j.weldQc);   // MW.659
  if (wq) s.weldQc = wq;
  const spots = [];
  for (const w of first(j.spotWelds, MAX_SPOTS)) { const c = cleanSpot(w); if (c) spots.push({ id: uid(w.id, 'q'), ...c }); }
  if (spots.length) s.spotWelds = spots;
  const hand = [];   // hand-welds.js; one on a part that is not in the file stays, as a problem (build.js)
  let badWelds = 0; const nos = new Set();
  for (const w of first(j.welds, MAX_HAND_WELDS)) { const c = cleanHandWeld(w); if (c) { const no = cleanNo(w.no); hand.push({ id: uid(w.id, 'y'), ...(no && !nos.has(no) ? { no } : {}), ...c }); if (no) nos.add(no); } else badWelds++; }
  if (hand.length) { let n = Math.max(0, ...nos); hand.forEach((w, i) => { if (!w.no) { const { id, ...rest } = w; hand[i] = { id, no: ++n, ...rest }; } }); }
  if (hand.length) s.welds = hand;
  if (badWelds) warnings.push(t('model.warn.welds', { n: badWelds }));
  const edges = [];   // FX.1358
  for (const w of first(j.edgeWelds, MAX_EDGE_WELDS)) { const c = cleanEdgeWeld(w); if (c && memberIds.has(c.on)) edges.push({ id: uid(w.id, 'e'), ...c }); }
  if (edges.length) s.edgeWelds = edges;
  const pics = readPictures(j.pictures);   // 0.8 D8.15: reference pictures, each with its PNG (kept by the Model, outside the state)
  if (pics.pictures.length) s.pictures = pics.pictures.map((p) => ({ ...p, id: uid(p.id, 'g') }));
  if (pics.dropped) warnings.push(t('pic.warn.dropped', { n: pics.dropped }));
  { const g = readGrids(j, s, uid), w = readPlanes(j, uid);
    if (w.list.length) s.workPlanes = w.list;
    if (g.dropped) warnings.push(t('model.warn.grids', { n: g.dropped }));
    if (w.dropped) warnings.push(t('model.warn.planes', { n: w.dropped })); }
  if (j.groups) { const g = readGroups(j, uid); if (g.list.length) { s.groups = g.list; tidyGroups(s); } if (g.dropped) warnings.push(t('grp.warn', { n: g.dropped })); }   // a piece that is not there leaves without a word: nothing was drawn of it
  { const c = cleanCopyOf(j.copyOf); if (c) s.copyOf = c; }
  const refs = readBackgrounds(j), refTexts = refs.list.length ? refs.files : j.refModels || j.topics || j.versions || j.sendings ? readRefFiles(j.refFiles) : [], haveFiles = new Set(refTexts.map(fileHash)), others = readRefModels(j, haveFiles);   // drawings laid under the model; their files are kept by the Model, outside the state
  if (refs.list.length) s.backgrounds = refs.list;
  if (refs.dropped) warnings.push(t('bg.warn.dropped', { n: refs.dropped }));
  if (refs.lost) warnings.push(t('bg.warn.lost', { n: refs.lost }));
  if (others.list.length) s.refModels = others.list;
  if (others.dropped) warnings.push(t('rm.warn.dropped', { n: others.dropped }));
  if (others.lost) warnings.push(t('rm.warn.lost', { n: others.lost }));
  { const c = readClouds(j); if (c.list.length) s.pointClouds = c.list; if (c.dropped) warnings.push(t('pc.warn.dropped', { n: c.dropped })); }
  if (j.clashRules) { const r = cleanClashRules(j.clashRules); if (r.list.length) s.clashRules = r.list; if (r.dropped) warnings.push(t('clash.warn.rules', { n: r.dropped })); }
  if (j.clashBook) { const b = cleanBook(j.clashBook); if (b.list.length) s.clashBook = b.list; if (b.dropped) warnings.push(t('clash.warn.book', { n: b.dropped })); }
  readProduction(j, s, warnings);
  readNests(j, s, warnings);
  readFormats(j, s, warnings);
  readBarLists(j, s, warnings);
  readSendings(j, s, warnings, haveFiles);
  const said = readTopics(j, haveFiles);   // the issues exchanged with others (bcf-rec.js); their files are kept with those of the backgrounds
  if (said.list.length) s.topics = said.list;
  if (said.dropped) warnings.push(t('bcf.warn.dropped', { n: said.dropped }));
  if (said.lost) warnings.push(t('bcf.warn.lost', { n: said.lost }));
  if (j.versions) { const v = readVersions(j, haveFiles, uid); if (v.list.length) s.versions = v.list; if (v.dropped || v.lost) warnings.push(t('ver.warn.dropped', { n: v.dropped + v.lost })); }
  let maxSeq = 0;
  for (const id of ids) maxSeq = Math.max(maxSeq, Number(id.slice(1)) || 0);
  s.seq = Math.max(Number(j.seq) || 1, maxSeq + 1);
  if (twice) warnings.push(t('model.warn.twice', { n: twice }));
  const left = Object.entries(FILE_MAX).filter(([k, max]) => Array.isArray(j[k]) && j[k].length > max).map(([k, max]) => ({ what: k, n: j[k].length - max, max }));
  const rest = over - left.reduce((n, x) => n + x.n, 0); if (rest > 0) left.push({ what: 'other', n: rest });   // levels, sizes, holes of one member …
  if (over) warnings.unshift(t('model.warn.cut', { n: over }));
  return { state: s, warnings, cut: over > 0, left, idsText: idsRec ? idsRec.text : null, pictureSrcs: pics.srcs, issueCopies: j.issueCopies ? readCopies(j.issueCopies, [...s.issues, ...sendingCopies(s).map((copy) => ({ copy }))], idsHash) : [], refFiles: refTexts };
}
