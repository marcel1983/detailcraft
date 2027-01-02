/* SPDX-License-Identifier: Apache-2.0 */
/**
 * older-copy.js — the copy of a model for 0.10 (File, Save for 0.10): what that version does not know is taken out, one thing after the other. No DOM.
 *
 *   olderModel(model, { built, marks }) → { why } when no copy can be made, or { model, marks, own, bare }: the model to write (this one itself
 *                                         when nothing had to be taken out), and what each step says: marks (mark-plan.js), own (own-older.js), bare (grids-older.js), forms: how many forms of the generators
 *                                         stayed behind (their steel goes along as steel placed by hand), seismic: how many connections and beams lost what file version 13 has (conn-seismic.js),
 *                                         curved: true when what was said for the check of rolled members stayed behind (curve-check/settings.js),
 *                                         anchors: of how many plates and stairs what was said of the concrete stayed behind (anchor/uses.js),
 *                                         bolts: how many come out in the copy with another length than here (bolt-change.js withoutRule),
 *                                         written: true when the sheets are written the newer way here (sheet-gen.js) and that stayed behind,
 *                                         barsLeft: what it said of its bars and its concrete that stayed behind, in words (bars2.js),
 *                                         said: true when what else the sheets say (sheet-says.js) stayed behind,
 *                                         frame: true when what the analysis says beside its loads stayed behind (analysis-newer.js),
 *                                         filler: true when what was said of the filler metal of the welds stayed behind (weld-filler.js),
 *                                         ribs: how many beams have studs that stood in the ribs of a deck, and are at the same places without them, edged: how many slabs had pour stops,
 *                                         rolls: true when the settings of the drawings of rolled members stayed behind (roll-set.js)
 *
 * The marks go first: the pieces are numbered as they stand here. The model given is not changed. The pictures, the IDS text and the issued
 * sheets are kept beside the state (model.js), so the copy is given the same ones.
 */
import { t } from './i18n.js';
import { Model, holdsMany, OLD_FILE_MAX } from './model.js';
import { isOwn } from './conn-own.js';
import { withoutOwn } from './own-older.js';
import { usesNests } from './pnest-rec.js';
import { withoutNewerAnalysis } from './analysis-newer.js';
import { usesFormats } from './orep-rec.js';
import { usesProduction, withoutProduction } from './prod-rec.js';
import { withoutRollSet } from './roll-set.js';
import { joined, hatted } from './conn-kinds.js';
import { usesMiterWeld } from './conn-miterweld.js';
import { usesTubeFlange } from './conn-tubeflange.js';
import { usesHaunchTurn } from './conn-haunch.js';
import { usesStiffHaunch } from './conn-stiff.js';
import { withoutSeismic } from './conn-seismic.js';
import { newerFile } from './conn-slots.js';
import { withoutGrids } from './grids-older.js';
import { withoutRules } from './mark-plan.js';
import { withoutSendings } from './send-plan.js';
import { withoutAnchors } from './anchor/uses.js';
import { carves } from './block-cut.js';
import { withoutCurved } from './curve-check/settings.js';
import { withoutRule } from './bolt-change.js';
import { build } from './build.js';
import { withoutSheetGen } from './sheet-gen.js';
import { withoutRodTops } from './tank-anchor.js';
import { withoutFiller } from './weld-filler.js';
import { withoutSays } from './sheet-says.js';
import { usesMore } from './foot-rec.js';
import { slotsUp } from './connections.js';
import { withoutBars2 } from './bars2.js';
import { placedOf } from './placed-rc.js';
import { shaped } from './rc/outline.js';
import { isArc } from './rc/wall-arc.js';
import { usesGeneric } from './gwall.js';
import { usesMasonry } from './mas/mas-rec.js';
import { usesUnknownCode } from './codes/codes.js';
import { usesConnRules } from './conn-rules.js';
import { usesReact } from './end-force.js';
import { usesCovers } from './cover/cover-rec.js';
import { usesDecks } from './cover/deck.js';
import { usesTrims } from './cover/trims.js';
import { usesCoverRules, COVER_GROUPS } from './clash-rules.js';
import { usesStops } from './cover/stop-rec.js';
import { studsAt, STUD_RIBS } from './studs.js';
import { dot, sub } from './geom.js';

/** The studs in the ribs of a deck, as zones at the same places. null: none; no: of how many beams that cannot be written so, for they stand beside the middle of the flange, lean, or are not as many in each rib. */
function withoutRibs(state, built) {
  const to = new Map(); let no = 0;
  for (const m of state.members) {
    if (m.studs?.mode !== STUD_RIBS) continue; const p = built.byId.get(m.id), { at, every, want, off, toward, aside, ...s } = m.studs, n = at[0].n || s.rows, from = p ? dot(sub(p.frame.o, m.start), p.frame.x) : 0, L = p?.length ?? Math.hypot(...sub(m.end, m.start)), xs = at.map((q) => q.x - from).filter((x) => x >= 0 && x <= L);
    const q = at.every((a) => (a.n || s.rows) === n && !a.u && (!a.k || n === 1)) && xs.length ? studsAt({ ...s, rows: n, gage: n > 1 ? s.gage : 0, mode: 'count', n: 1 }, xs, L) : null; if (q) to.set(m.id, q); else no++;
  }
  return to.size || no ? { to, no } : null;
}

export function olderModel(model, { built, marks }) {
  if (holdsMany(model.state)) return { why: t('file.older.many', { n: model.state.connections.length, max: OLD_FILE_MAX.connections }) };   // it would leave the rest out
  if (model.state.members.some((m) => m.shell)) return { why: t('file.older.shell', { n: model.state.members.filter((m) => m.shell).length }) };   // flat it would be another piece
  { const n = model.state.members.filter((m) => m.curve?.kind).length; if (n) return { why: t('file.older.curved', { n }) }; }   // curve-shape.js: straight it would be another piece
  { const n = model.state.stairs?.filter((x) => x.gen > 1).length || 0; if (n) return { why: t('file.older.stairs', { n }) }; }   // a turn or a storey left out would be another stair
  { const n = model.state.members.filter(carves).length; if (n) return { why: t('file.older.carved', { n }) }; }   // without its cuts it would be another piece
  { const n = model.state.members.filter((m) => m.joist).length; if (n) return { why: t('file.older.joists', { n }) }; }   // of a bought joist only the top chord would be left
  const conns = [...model.state.connections, ...(model.state.connTemplates || [])];
  { const n = conns.filter(joined).length; if (n) return { why: t('file.older.joined', { n }) }; }   // the beam would lie on nothing, and the bar would be welded to its gusset
  { const n = conns.filter(hatted).length; if (n) return { why: t('file.older.hat', { n }) }; }   // the column would be longer, and open
  { const n = conns.filter(newerFile).length; if (n) return { why: t('file.older.slots', { n }) }; }   // with standard holes they would be other pieces
  { const n = conns.filter(usesMiterWeld).length; if (n) return { why: t('file.older.miters', { n }) }; }   // without its weld it would be another joint
  { const n = conns.filter(usesTubeFlange).length; if (n) return { why: t('file.older.tubes', { n }) }; }
  { const n = conns.filter(usesHaunchTurn).length; if (n) return { why: t('file.older.haunches', { n }) }; }
  { const n = conns.filter(usesStiffHaunch).length; if (n) return { why: t('file.older.stiff-haunch', { n }) }; }
  const feet = model.state.footings.filter(usesMore).length; if (feet) return { why: t('file.older.footings', { n: feet }) };   // pedestals, a top mat, laps
  { const s = model.state, on = [...placedOf(s).values()], n = (s.rc?.placed?.length || 0) + (s.rc?.loose || []).filter((b) => b.radii).length + (s.edgeWelds?.length || 0) + on.reduce((q, p) => q + p.daps.length + p.corbels.length, 0) + conns.filter(slotsUp).length; if (n) return { why: t('file.older.hand', { n }) }; }   // what came with 0.17: without it the bars, the welds or the holes would be others
  { const n = (model.state.rc?.elements || []).filter(shaped).length; if (n) return { why: t('file.older.shapes', { n }) }; }   // a level wall and a rectangle would be other concrete
  { const n = (model.state.rc?.elements || []).filter(isArc).length; if (n) return { why: t('file.older.arcs', { n }) }; }   // straight it would be another wall
  { const n = (model.state.rc?.elements || []).filter((e) => e.kind === 'slab' && e.bot?.on === false).length; if (n) return { why: t('file.older.botoff', { n }) }; }   // its bottom bars would come back
  const decks = !usesDecks(model.state) ? 0 : new Set((model.state.covers || []).filter((w) => w.kind === 'deck' && w.on?.slab).map((w) => w.on.slab)).size;   // their concrete is counted solid there
  const edged = usesStops(model.state) ? new Set(model.state.covers.filter((w) => w.deck?.stops?.length && w.on?.slab).map((w) => w.on.slab)).size : 0, ribs = withoutRibs(model.state, built); if (ribs?.no) return { why: t('studs.ribs.older.no', { n: ribs.no }) };
  const bars = withoutBars2(model.state); if (bars?.why) return { why: bars.why };
  const cast = withoutAnchors(model.state); if (cast?.embeds) return { why: t('file.older.embed', { n: cast.embeds }) };   // a plate cast in the concrete, with what is welded to it
  let out = cast ? new Model(cast.state) : model;
  if (ribs) out = new Model({ ...out.state, members: out.state.members.map((m) => (ribs.to.has(m.id) ? { ...m, studs: ribs.to.get(m.id) } : m)) });   // where they stand, without the ribs they were put in: said by detailcraft.js saveOlder, with how many
  if (out.state.groups) { const { groups, ...rest } = out.state; out = new Model(rest); }   // the named groups: said by detailcraft.js saveOlder
  if (usesConnRules(out.state)) { const { connRules, ...rest } = out.state; out = new Model({ ...rest, connections: rest.connections.map(({ by, ...c }) => c) }); }   // the rules for the connections, and what each remembers of its own: said by detailcraft.js saveOlder
  if (usesReact(out.state)) out = new Model({ ...out.state, members: out.state.members.map(({ react, ...m }) => m) });   // the forces given at the ends: said by detailcraft.js saveOlder
  if (usesCovers(out.state) || usesTrims(out.state)) { const { covers, coverShapes, trimShapes, ...rest } = out.state; out = new Model(rest); }   // the surfaces of sheets with their trims and gutters: no steel is another without them. Said by detailcraft.js saveOlder, with how many
  if (usesCoverRules(out.state)) { const { clashRules, ...rest } = out.state, rules = clashRules.filter((r) => !COVER_GROUPS.includes(r.a) && !COVER_GROUPS.includes(r.b)); out = new Model({ ...rest, ...(rules.length ? { clashRules: rules } : {}) }); }   // the clash rules that name those surfaces, with them
  if (out.state.titleFields) { const { titleFields, ...rest } = out.state; out = new Model(rest); }   // the model's own title block fields (title-fields.js): said by detailcraft.js saveOlder
  if (usesGeneric(out.state)) {   // the generic walls, that the sheets are without them and the clash rules that name them: they stand for what is not detailed, and no list misses them. Said by detailcraft.js saveOlder
    const { genericWalls, clashRules, sheetSetup, ...rest } = out.state, { genericWalls: _, ...setup } = sheetSetup || {}, rules = (clashRules || []).filter((r) => r.a !== 'generic' && r.b !== 'generic');
    out = new Model({ ...rest, ...(rules.length ? { clashRules: rules } : {}), ...(Object.keys(setup).some((k) => k !== 'v') ? { sheetSetup: setup } : {}) });
  }
  if (usesMasonry(out.state) || out.state.codes) { const { masonry, codes, clashRules, ...rest } = out.state, rules = (clashRules || []).filter((r) => r.a !== 'masonry' && r.b !== 'masonry'); out = new Model({ ...rest, ...(rules.length ? { clashRules: rules } : {}) }); }   // the walls of block or brick, the masonry code of the project and the clash rules that name them: no steel or concrete is another without them. Said by detailcraft.js saveOlder, with how many
  if (usesUnknownCode(out.state)) out = new Model({ ...out.state, rc: { ...out.state.rc, settings: { ...out.state.rc.settings, code: 'aci' } } });   // a concrete code that is not known here: that build would put this one in its place by itself, and the bars were made with it. Said by detailcraft.js saveOlder
  if (out.state.sendings?.length) { const q = withoutSendings(out.state, built, marks); if (q.moved) return { why: t('send.older.no', { list: q.moved.slice(0, 12).join(', ') + (q.moved.length > 12 ? ' …' : '') }) }; out = new Model(q.state); }   // what was sent to production (send-rec.js)
  const plain = withoutRules(out.state, built, marks); if (plain) out = new Model(plain.state);
  if (out.state.dappedEnds?.length || out.state.bolts?.some((b) => b.on)) { const { dappedEnds, ...rest } = out.state; out = new Model({ ...rest, ...(rest.bolts ? { bolts: rest.bolts.map(({ on, ...b }) => b) } : {}) }); }   // calculations on no beam, and what a bolt is tied to: nothing made of steel or concrete is another without them
  let own = null;
  if (out.state.ownConns?.length || out.state.connections.some((c) => isOwn(c))) { own = withoutOwn(out.state); if (own.why) return { why: own.why }; out = own.model; }
  const lengths = withoutRule(out.state, out === model ? built : build(out.state)); if (lengths) out = new Model(lengths.state);   // the lengths of the bolts written as numbers it reads (bolt-rule.js)
  let forms = 0;
  if (out.state.gens?.length) { forms = out.state.gens.length; const { gens, ...rest } = out.state, ids = new Set(gens.map((g) => g.id)); out = new Model({ ...rest, members: rest.members.map((m) => { if (!m.gen || !ids.has(m.gen.split(':')[0])) return m; const { gen, ...q } = m; return q; }) }); }
  const rods = withoutRodTops(out.state); if (rods) out = new Model(rods.state);   // the nuts of the anchor rods of a tank (tank-anchor.js)
  if (usesProduction(out.state)) out = new Model(withoutProduction(out.state));   // what was marked done, the lots and the loads: said by detailcraft.js saveOlder
  const rolled = withoutCurved(out.state); if (rolled) out = new Model(rolled);   // what was said for the check of rolled members (the frame analysis)
  const quake = withoutSeismic(out.state); if (quake) out = new Model(quake.state);
  if (usesNests(out.state)) { const { plateNests, ...rest } = out.state; out = new Model(rest); }   // the plates laid on sheets, likewise
  if (usesFormats(out.state)) { const { reportFormats, ...rest } = out.state; out = new Model(rest); }   // the report formats, likewise
  const frame = withoutNewerAnalysis(out.state); if (frame) out = new Model(frame);   // which combinations were made, and the like (analysis-newer.js): what is worked out from them stays
  const rolls = withoutRollSet(out.state); if (rolls) out = new Model(rolls);
  const said = withoutSays(out.state); if (said) out = new Model(said);   // what else its sheets say (sheet-says.js)
  const filler = withoutFiller(out.state); if (filler) out = new Model(filler);   // the filler metal of the welds (weld-filler.js)
  const rest = bars && withoutBars2(out.state); if (rest) out = new Model(rest.state);   // what is said of its bars (bars2.js)
  const written = withoutSheetGen(out.state); if (written) out = new Model(written);   // drawn there the way it knows (sheet-gen.js)
  const bare = withoutGrids(out.state); if (bare) out = bare.model;
  if (out !== model) for (const k of ['idsTexts', 'pictureSrcs', 'issueCopies']) out[k] = model[k];
  return { model: out, marks: plain, own, bare, forms, seismic: quake?.n || 0, rolls: !!rolls, written: !!written, said: !!said, filler: !!filler, barsLeft: rest?.left || [], curved: !!rolled, frame: !!frame, anchors: cast ? cast.n : 0, bolts: lengths?.n || 0, rods: rods?.n || 0, decks, ribs: ribs?.to.size || 0, edged, ...(usesUnknownCode(model.state) ? { code: model.state.rc.settings.code } : {}) };
}
