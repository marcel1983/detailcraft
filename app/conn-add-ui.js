/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-add-ui.js: detailcraft.js's 7 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountConnAdd(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { tieBasePlates } from './conn-base-ui.js';
import { getProfile } from './profiles.js';
import { DEFAULTS_OF, paramLabel, findBeamEnds, findJoints, freeSplices, gussetsFor, freeMitres, uncutSlots } from './connections.js';
import { takenBeamEnds, kindHas, kindAsk, likeOf, newOne } from './conn-kinds.js';
import { planThrough, makeThrough } from './conn-shear.js';
import { freeCrossings, turnedCrossings } from './purlin.js';
import { tubeWay } from './conn-tubeflange.js';
import { END_FITS, between } from './conn-nodes.js';
import { byName } from './conn-names.js';
import { t as tr } from './i18n.js';

export function mountConnAdd(ctx) {
  const { ST, selected, print, refresh, edit } = ctx;

  // ---- connections ----
  const memberIds = () => selected().filter((r) => r.kind === 'member').map((r) => r.id);
  /** The beam whose ends are looked at and the joints there: both ends of the one selected beam, or, of several members, only the joints between them. */
  function endsPicked(find) {
    const ids = memberIds(); if (!ids.length) return null;
    const own = new Set(ids), joints = find(ids).filter((j) => own.has(j.beam) && (ids.length === 1 || own.has(j.column)));
    return { joints, one: ids.length === 1 };
  }
  /** The settings a row needs from the two members it joins: a sloped beam's plates, a tube's way. */
  function finish(row) {
    if (row.type !== 'moment') return row;
    const s = ST.model.state, m = ST.model.member(row.beam), j = { column: row.column };
    if (row.params?.flangeJoin) return onTube(j) ? { ...row, params: { ...row.params, wTube: tubeWay(ST.built.byId.get(row.column), ST.built.byId.get(row.beam), row.end) } } : row;
    // a sloped beam's square end leans over: the bolts of the plate on its web go that much farther out
    const lean = Math.ceil(getProfile(m.profile, s.profiles).depth * Math.abs(m.start[2] - m.end[2]) / Math.hypot(m.start[0] - m.end[0], m.start[1] - m.end[1]) / 5) * 5;
    return lean ? { ...row, params: { ...row.params, eh: DEFAULTS_OF.moment.eh + lean, width: DEFAULTS_OF.moment.width + lean } } : row;
  }
  /** An end plate and a moment connection are made on a wide flange: a tube's wall takes neither. */
  const onWideFlange = (j) => getProfile(ST.model.member(j.column)?.profile, ST.model.state.profiles)?.kind === 'I';
  const onTube = (j) => getProfile(ST.model.member(j.column)?.profile, ST.model.state.profiles)?.kind === 'RHS';   // a rectangular tube takes welded flanges (conn-tubeflange.js)
  function addEndPlates() {
    const at = endsPicked((ids) => findBeamEnds(ST.model.state, ids)); if (!at) return;   // at a column, or at another beam's web
    const { joints } = at;
    const taken = takenBeamEnds(ST.model.state.connections);
    const free = joints.filter((j) => !taken.has(j.beam + ':' + j.end) && END_FITS.endplates(ST.model.state, j));
    const flange = free;   // FX.1100: square or at an angle (the end is cut on the plate), on a column flange or its web (D6)
    if (!joints.length) { print(tr('app.endplate.no-joint')); return; }
    if (!flange.length) { print(tr(!free.length && joints.some((j) => !taken.has(j.beam + ':' + j.end)) ? 'conn.nodes.none' : 'app.endplate.both')); return; }
    const ids = edit(tr('app.undo.endplates'), (tx) => flange.map((j) => tx.addConnection(newOne(tx.s, { type: 'endplate', beam: j.beam, end: j.end, column: j.column }))));
    if (ids) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh(); print(tr('app.endplate.added', { n: flange.length })); }
  }
  /** Shear tabs (D5, D7) at every end of the selected beam that meets a column or a girder, square or not. */
  function addShearTabs() {
    const at = endsPicked((ids) => findBeamEnds(ST.model.state, ids)); if (!at) return;
    const { joints } = at, taken = takenBeamEnds(ST.model.state.connections), open = joints.filter((j) => !taken.has(j.beam + ':' + j.end)), free = open.filter((j) => END_FITS.sheartabs(ST.model.state, j));
    if (!joints.length) { print(tr('app.beamend.no-joint')); return; }
    if (!free.length) { print(tr(open.length ? 'conn.nodes.none' : 'app.endplate.both')); return; }
    const ids = edit(tr('app.undo.sheartabs'), (tx) => free.map((j) => tx.addConnection(newOne(tx.s, { type: 'sheartab', beam: j.beam, end: j.end, column: j.column }))));
    if (ids) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh(); print(tr('app.sheartab.added', { n: free.length })); }
  }
  /** Clip angles at every end of the selected beam that meets a column or a girder square and level. */
  function addClipAngles() {
    const s = ST.model.state, at = endsPicked((ids) => findBeamEnds(s, ids)); if (!at) return;
    const { joints } = at, taken = takenBeamEnds(s.connections);
    const free = joints.filter((j) => !taken.has(j.beam + ':' + j.end)), rowFor = (j) => newOne(s, { type: 'clipangle', beam: j.beam, end: j.end, column: j.column }), fit = free.filter((j) => END_FITS.clipangles(s, j));
    if (!joints.length) { print(tr('app.beamend.no-joint')); return; }
    if (!fit.length) { print(tr(free.length ? (free.some((j) => END_FITS.tee(s, j)) ? 'app.clipangle.skew' : 'conn.nodes.none') : 'app.endplate.both')); return; }
    const ids = edit(tr('app.undo.clipangles'), (tx) => fit.map((j) => tx.addConnection(rowFor(j))));
    if (ids) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh(); print(tr('app.clipangle.added', { n: fit.length })); }
  }
  /** Bolted splices (D21) wherever a selected beam or column meets another piece of its profile end to end. */
  function addSplices() {
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id);
    if (!ids.length) return;
    const free = between(freeSplices(ST.model.state, ids).map((j) => ({ type: 'splice', ...j })), ids);
    if (!free.length) { print(tr('app.splice.none')); return; }
    const cids = edit(tr('app.undo.splice'), (tx) => free.map((j) => tx.addConnection(newOne(tx.s, { type: 'splice', a: j.a, aEnd: j.aEnd, b: j.b }))));
    if (cids) { ST.multi = []; ST.sel = { kind: 'conn', id: cids[0] }; refresh(); print(tr('app.splice.added2', { n: free.length })); }
  }
  /** Flange plates (a moment connection) at every end of the selected beam that meets a column square in plan, level or sloped. */
  function addMoments() {
    const s = ST.model.state, at = endsPicked(() => findJoints(s)); if (!at) return;
    const { joints } = at, taken = takenBeamEnds(s.connections);
    const free = joints.filter((j) => !taken.has(j.beam + ':' + j.end)), fit = free.filter((j) => END_FITS.moments(s, j));
    if (!joints.length) { print(tr('app.endplate.no-joint')); return; }
    if (!fit.length) { print(tr(free.length ? (free.some(onWideFlange) ? 'app.moment.skew' : 'app.join.tube') : 'app.endplate.both')); return; }
    const ids = edit(tr('app.undo.moment'), (tx) => fit.map((j) => tx.addConnection(newOne(tx.s, finish({ type: 'moment', beam: j.beam, end: j.end, column: j.column, params: {} })))));
    if (ids) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh(); print(tr('app.moment.added', { n: fit.length })); }
  }
  /** The flanges of the selected beam groove welded to the column, at every end that meets a column square in plan: at its web, to plates between its flanges (conn-moment.js). */
  function weldFlanges() {
    const s = ST.model.state, at = endsPicked(() => findJoints(s)); if (!at) return;
    const { joints } = at, taken = takenBeamEnds(s.connections);
    const free = joints.filter((j) => !taken.has(j.beam + ':' + j.end)), fit = free.filter((j) => END_FITS.weldflanges(s, j));
    if (!joints.length) { print(tr('app.endplate.no-joint')); return; }
    if (!fit.length) { print(tr(free.length ? (free.some((j) => onWideFlange(j) || onTube(j)) ? 'app.weldflanges.face' : 'app.join.tube') : 'app.endplate.both')); return; }
    const ids = edit(tr('app.undo.weldflanges'), (tx) => fit.map((j) => tx.addConnection(newOne(tx.s, finish({ type: 'moment', beam: j.beam, end: j.end, column: j.column, params: { flangeJoin: 1 } })))));
    if (ids) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh(); print(tr('app.weldflanges.added', { n: fit.length })); }
  }
  /** Purlin cleats wherever a selected tube or channel rests on a beam, or a selected beam carries one. */
  function addPurlins() {
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id);
    if (!ids.length) return;
    const free = between(freeCrossings(ST.model.state, ids).map((j) => ({ type: 'purlin', ...j })), ids);
    if (!free.length) { const q = turnedCrossings(ST.model.state, ids).find((j) => !ST.model.state.connections.some((c) => c.type === 'purlin' && c.purlin === j.purlin && c.support === j.support)); print(q ? tr('app.purlin.turn', { mark: ST.marks?.asmMark.get(q.purlin) || q.purlin, rot: q.rot }) : tr('app.purlin.none')); return; }
    const cids = edit(tr('app.undo.purlin'), (tx) => free.map((j) => tx.addConnection(newOne(tx.s, { type: 'purlin', purlin: j.purlin, support: j.support }))));
    if (cids) { ST.multi = []; ST.sel = { kind: 'conn', id: cids[0] }; refresh(); print(tr('app.purlin.added', { n: free.length })); }
  }
  /** Brace gussets (D22) at every end of the selected braces that lands on a column or beam. */
  function addGussets() {
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id);
    if (!ids.length) return;
    const free = between(gussetsFor(ST.model.state, ids), ids);
    if (!free.length) { print(tr('app.gusset.none')); return; }
    const cids = edit(tr('app.undo.gusset'), (tx) => free.map((j) => tx.addConnection(newOne(tx.s, j))));
    if (cids) { ST.multi = []; ST.sel = { kind: 'conn', id: cids[0] }; refresh(); print(tr('app.gusset.added', { n: free.length })); }
  }
  /**
   * Mitres (0.7.1 71.20) where the selected I-shaped members meet end to end at an angle: the Mitre dialog, with a preview,
   * then one undo step for every joint found (the same parameters on each). A selected mitre opens it to change.
   */
  function addMitres() {
    if (ST.sel?.kind === 'conn' && ST.model.connection(ST.sel.id)?.type === 'mitre') { ctx.openMitre({ conn: ST.model.connection(ST.sel.id) }); return; }
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id);
    const joints = ids.length >= 2 ? freeMitres(ST.model.state, ids) : [];
    // two members that already have their mitre: open it (a plain cut has no plate to click)
    const had = !joints.length && ST.model.state.connections.find((c) => c.type === 'mitre' && ids.includes(c.a) && ids.includes(c.b));
    if (had) { ctx.openMitre({ conn: had }); return; }
    if (!joints.length) { print(tr('app.mitre.none')); return; }
    ctx.openMitre({ joints });
  }

  function addBasePlate() {
    if (ST.sel?.kind !== 'member') return;
    const id = ST.sel.id;
    if (ST.model.state.connections.some((c) => c.type === 'baseplate' && c.column === id)) { print(tr('app.baseplate.has')); return; }
    const cid = edit(tr('app.undo.baseplate'), (tx) => tx.addConnection(newOne(tx.s, { type: 'baseplate', column: id })));
    if (cid) { ST.multi = []; ST.sel = { kind: 'conn', id: cid }; refresh(); print(tr('app.baseplate.added')); }
  }
  function applySimilar() {
    if (ST.sel?.kind !== 'conn') return;
    const c = ST.model.connection(ST.sel.id);
    const { undo, none, added } = kindHas(c, 'texts'), rows = kindAsk(c, 'similar', ST.model.state, c);
    if (!rows.length) { print(tr(none)); return; }
    edit(tr(undo), (tx) => { for (const j of rows) tx.addConnection({ ...j, ...likeOf(c, j) }); });
    print(tr(added, { n: rows.length }));
  }
  /** A kind with a command of its own (conn-kinds.js offer): where the selected members give it a place. */
  function addOffered(kind) {
    const ids = selected().filter((r) => r.kind === 'member').map((r) => r.id), { undo, none, added } = kind.texts;
    if (!ids.length) { print(tr('conn.offer.pick')); return; }
    const rows = between(kind.free(ST.model.state, ids), ids).filter((j) => kind.type !== 'tee' || END_FITS.tee(ST.model.state, j));
    const why = kind.why?.(ST.model.state, ids) || [], said = () => (why.length ? [tr('conn.offer.why', { id: ST.marks?.asmMark.get(why[0].id) || why[0].id, text: byName(why[0].text, ST.model.state, ST.marks) }), why.length > 1 && tr('conn.offer.more', { n: why.length - 1 })].filter(Boolean).join(' ') : '');   // the first that takes none, and how many more; its mark as it is when that is said: a cut column gives the marks again
    if (!rows.length) { print(said() || tr(none)); return; }
    const cids = edit(tr(undo), (tx) => rows.map((j) => tx.addConnection(newOne(tx.s, j))));
    if (cids) { ST.multi = []; ST.sel = { kind: 'conn', id: cids[0] }; refresh(); print([tr(added, { n: rows.length }), said()].filter(Boolean).join(' ')); }
  }

  /** Gussets made before tubes were cut for their plate: the slot is cut in the selected ones' tubes, or in all (one undo step). */
  function cutSlots() {
    const picked = selected().filter((r) => r.kind === 'member' || r.kind === 'conn').map((r) => r.id), rows = uncutSlots(ST.model.state, picked.length ? new Set(picked) : null);
    if (!rows.length) { print(tr('app.slots.none')); return; }
    if (edit(tr('app.undo.slots'), (tx) => { for (const c of rows) tx.updateConnection(c.id, { slotCut: 1 }); }) !== null) { refresh(); print(tr('app.slots.done', { n: rows.length })); }
  }

  /** Plates through tube columns: one for two beams in line, at the selected beams, columns or shear tabs. */
  function addThroughPlates() {
    const refs = new Set(selected().filter((r) => r.kind === 'member' || r.kind === 'conn').map((r) => r.id)), plan = planThrough(ST.model.state, refs), n = plan.add.length + plan.set.length + plan.moves.length,
    idNow = (k) => ST.model.state.connections.find((c) => c.id === k || c.beam + ':' + c.end === k)?.id || k.split(':')[0], left = () => plan.blocked.map((b) => tr('sj.thru.blocked', { id: idNow(b.key), other: idNow(b.by) }));
    if (!n) { print(plan.blocked.length ? left().join(' ') : tr(plan.pairs.length ? 'sj.thru.already' : 'sj.thru.none')); return; }
    const ids = edit(tr('sj.undo.thru'), (tx) => makeThrough(tx, plan));
    if (ids?.length) { ST.multi = []; ST.sel = { kind: 'conn', id: ids[0] }; refresh();
      const r1 = (v) => String(Math.round(v * 10) / 10), idOf = (k) => ST.model.state.connections.find((c) => c.id === k || c.beam + ':' + c.end === k)?.id || k;
      print([...plan.moves.map((m) => tr('sj.thru.moved', { id: idOf(m.key), label: paramLabel('sheartab', 'ev'), from: r1(m.from), to: r1(m.to) })), ...plan.tall.map(([a, b]) => tr('sj.thru.tall', { id: idOf(a), other: idOf(b) })), tr('sj.thru.done', { n: ids.length, pairs: plan.pairs.length }), ...left()].join(' ')); }   // what was moved first: the bar may cut the end
  }

  const tieFootings = () => tieBasePlates({ ST, print, edit, selected, refresh });

  return { finish, addThroughPlates, tieFootings, weldFlanges, cutSlots, addEndPlates, addShearTabs, addClipAngles, addMoments, addPurlins, addSplices, addGussets, addMitres, addBasePlate, addOffered, applySimilar };
}
