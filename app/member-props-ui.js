/* SPDX-License-Identifier: Apache-2.0 */
/**
 * member-props-ui.js: detailcraft.js's 5 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountMemberProps(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { REACT_KEYS, withForce } from './end-force.js';
import { typedName, toShown, fromShown, unitSet, caseKind } from './aisc/report.js';
import { isGenTag } from './gen-kinds.js';   // a member a form made may be changed by hand: its form sees it and asks
import { placeRows } from './site-places.js';
import { byName } from './conn-names.js';
import { doubleFields } from './double-angle-ui.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { getProfile, plateName, holeFaces } from './profiles.js';
import { nodeName, HOLE_D_MAX } from './model.js';
import { offSteel, copeFault } from './on-steel.js';
import { shopRefusal } from './shop.js';
import { shellBlock } from './shell-ui.js';   // a plate rolled, conical or twisted
import { holeSize } from './slot.js';
import { COPE_R_MAX, COPE_KINDS } from './cope.js';
export { COPE_KINDS };
import { isEndCut, isPartCut } from './part-cuts.js';
import { slotNotes } from './end-cut.js';
import { tubeAt, boreUnder, sameBore } from './saddle-fit.js';
import { frame, voffFor, dot, sub } from './geom.js';
import { radiusOf, riseOfRadius, arcThrough } from './curve.js';
import { curveNote, openCurve } from './curve-ui.js';   // rolled members
import { CAMBER_MAX, STUD_DEFAULTS, STUD_KINDS, STUD_MODES, STUD_RIBS, STUD_SIZES, STUD_SLABS, STUD_WHERE, parseZones, zonesText } from './studs.js';   // camber and shear studs
import { readNum } from './numtext.js';
import { commitBoxes } from './num-box.js';
import { foldAlong } from './edit-members.js';
import { isCarve } from './block-cut.js';
import { attachCarve } from './carve-ui.js';   // notches, openings and other cuts

export function mountMemberProps(ctx) {
  const { ST, print, edit, deleteSelection, addEndPlates, addShearTabs, addClipAngles, addBasePlate, phaseField, field, numIn, textIn, selectIn, profileOptions, materialOptions, positionOptions, ROW_START, xfBlock } = ctx;
  const carveBox = attachCarve(ctx);

  function memberProps(m) {
    const part = ST.built.byId.get(m.id);
    // 0.13 FX.745: a member a rack or platform made follows that record; changing its size or place by hand asks to detach it first (a name or phase change does not)
    const upd = (label, patch) => {
      if (m.gen && !isGenTag(m.gen) && ['start', 'end', 'rotation', 'position', 'profile', 'material', 'bends'].some((k) => k in patch)) {
        if (!window.confirm(tr('plant.detach.ask'))) { ctx.renderProps(); return null; }
        return edit(label, (tx) => { tx.detachMember(m.id); tx.updateMember(m.id, patch); });
      }
      return edit(label, (tx) => tx.updateMember(m.id, patch));
    };
    /** Another profile: what the rules for the connections then ask for is asked with it (conn-rules-ui.js). */
    const resize = (v) => {
      const asks = m.gen && !isGenTag(m.gen); if (asks && !window.confirm(tr('plant.detach.ask'))) { ctx.renderProps(); return; }
      ctx.connRules.newProfile({ label: tr('app.undo.profile'), ids: [m.id], to: v, change: (tx) => { if (asks) tx.detachMember(m.id); return tx.updateMember(m.id, { profile: v }); } });
    };
    const out = [];
    if (m.gen) {
      const pid = m.gen.slice(0, m.gen.indexOf(':')), pl = ST.model.plant(pid);
      const form = isGenTag(m.gen) && ST.model.gen(pid);
      if (form) out.push(el('div', { className: 'dc-block', dataset: { genPart: pid } }, el('p', { className: 'dc-sub' }, tr('gen.props.part', { kind: tr('gen.kind.' + form.kind), id: pid })), el('p', { className: 'dc-note' }, tr('gen.props.note')),
        el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { genEdit: '' }, onclick: () => ctx.openGen({ id: pid }) }, tr('gen.props.edit')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { genOut: '' }, onclick: () => { if (edit(tr('gen.props.out'), (tx) => tx.detachMember(m.id)) !== null) print(tr('gen.props.outed')); } }, tr('gen.props.out')))));
      if (pl) out.push(el('div', { className: 'dc-block', dataset: { plantPart: pid } }, el('p', { className: 'dc-sub' }, tr('plant.props.part', { kind: tr('plant.kind.' + pl.kind).toLowerCase(), id: pid })),
        el('div', { className: 'dc-actions' },
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantEditRack: '' }, onclick: () => ctx.openPlant({ id: pid }) }, tr('plant.props.edit')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { plantDetach: '' }, onclick: () => { if (edit(tr('plant.props.detach'), (tx) => tx.detachMember(m.id)) !== null) print(tr('plant.detached')); } }, tr('plant.props.detach')))));
    }
    // p: what is changed most (size, material, position); q: the rest. The fields are made in one order, so that the one in use keeps its id
    const made = out.splice(0), p = el('div', { className: 'dc-props' }), q = el('div', { className: 'dc-props' });
    q.append(...field(tr('app.f.name'), textIn(m.name, (v) => upd(tr('app.undo.rename'), { name: v }))));
    if (m.type === 'plate') {
      const pr = getProfile(m.profile, ST.model.state.profiles);
      p.append(...field(tr('app.f.thickness'), numIn(pr?.t ?? 20, (v) => upd(tr('app.undo.plate-size'), { profile: plateName(v, pr?.b ?? 200) }), { min: 0.1 })));
      if (!m.outline && !m.shell) p.append(...field(tr('app.f.width'), numIn(pr?.b ?? 200, (v) => upd(tr('app.undo.plate-size'), { profile: plateName(pr?.t ?? 20, v) }), { min: 1 })));   // FX.852: a shaped plate's size is its outline's
    } else p.append(...field(tr('app.f.profile'), selectIn(profileOptions(), m.profile, resize, { id: 'dc-member-profile' })), ...doubleFields({ field, numIn, selectIn }, m.profile, ST.model.state.profiles, resize));
    p.append(...field(tr('app.f.material'), selectIn(materialOptions(), m.material, (v) => upd(tr('app.undo.material'), { material: v }))));
    { const f = textIn(m.finish || '', (v) => upd(tr('mrule.undo.finish'), { finish: v }), { id: 'dc-finish' }); f.maxLength = 40; f.title = tr('mrule.f.finish.help'); q.append(...field(tr('mrule.f.finish'), f)); }
    if (m.type !== 'plate' && !m.curve?.kind) p.append(...field(tr('app.f.position'), selectIn(positionOptions, m.position, (v) => upd(tr('app.undo.position'), { position: v }))));
    if (m.curve?.kind !== 'helix') p.append(...field(tr('app.f.rotation'), numIn(m.rotation, (v) => upd(tr('app.undo.rotate'), { rotation: v }))));
    q.append(...phaseField([{ kind: 'member', id: m.id }], m.phase || 1));
    // FX.1099: left out of the Erection plan (temporary works, a crane modeled as steel); it stays in the drawing, the parts list and the exports
    const lift = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-no-lift', checked: !!m.noLift });
    lift.addEventListener('change', () => upd(tr('app.undo.no-lift'), { noLift: lift.checked }));
    lift.title = tr('app.f.no-lift-help');
    q.append(...field(tr('app.f.no-lift'), lift));
    if (m.type !== 'plate') {   // curve.js: rolled to an arc over its line; 0 = straight
      const cv = m.curve || null, axis = cv ? cv.axis : 'strong';
      if (!cv?.kind) q.append(...field(tr('app.f.curve-rise'), numIn(cv ? cv.rise : 0, (v) => upd(tr('app.undo.curve'), { curve: v ? { rise: v, axis } : null }), { id: 'dc-curve-rise' })));
      if (cv && !cv.kind) q.append(...field(tr('app.f.curve-axis'), selectIn([['strong', tr('app.curve.strong')], ['weak', tr('app.curve.weak')]], axis, (v) => upd(tr('app.undo.curve'), { curve: { rise: cv.rise, axis: v } }), { id: 'dc-member-curve-axis' })));
      if (cv) q.append(el('div', { className: 'span dc-curve-data', id: 'dc-curve-data' }, ...curveNote(m, part).map((s) => el('p', { className: 'dc-note' }, s))));
      if (!cv?.kind) {   // the same arc by its radius, or through a third point
        const chord = Math.hypot(...[0, 1, 2].map((k) => m.end[k] - m.start[k])), side = cv && cv.rise < 0 ? -1 : 1;
        q.append(...field(tr('app.f.curve-radius'), numIn(cv ? ctx.r1(radiusOf(chord, cv.rise)) : 0, (v) => {
          if (!v) { upd(tr('app.undo.curve'), { curve: null }); return; }
          const rise = riseOfRadius(chord, v);
          if (rise === null) { print(tr('app.curve.err.radius', { min: ctx.r1(chord / 2) })); return; }
          upd(tr('app.undo.curve'), { curve: { rise: side * rise, axis } });
        }, { id: 'dc-curve-radius', min: 0 })));
        const pt = el('input', { type: 'text', id: 'dc-curve-point', className: 'dc-input', placeholder: 'x, y, z' });   // i18n-ignore (axis names)
        pt.title = tr('app.f.curve-point-help');
        const through = () => {
          const q = pt.value.trim().split(/[\s,;]+/).map(Number);
          if (q.length !== 3 || !q.every(Number.isFinite)) { print(tr('app.curve.err.point')); return; }
          const a = arcThrough(m.start, m.end, m.rotation, axis, q);
          if (a.error) { print(tr('app.curve.err.' + a.error)); return; }
          upd(tr('app.undo.curve'), { curve: { rise: a.rise, axis: a.axis }, rotation: a.rotation });
        };
        q.append(...field(tr('app.f.curve-point'), pt), el('div', { className: ROW_START }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', id: 'dc-curve-through', onclick: through }, tr('app.curve.through'))));
      }
      if (!m.outline) q.append(el('div', { className: 'span dc-row start' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', id: 'dc-curve-open', onclick: () => openCurve({ ST, print, edit, field, numIn, selectIn, root: document.querySelector('[data-detailcraft]') }, [m.id]) }, tr('curve.open'))));
    }
    if (m.type === 'beam' && !m.curve) {   // studs.js: a shop note, the model stays straight; a rolled beam has none
      const cb = numIn(m.camber || 0, (v) => upd(tr('camber.undo'), { camber: v || null }), { id: 'dc-camber', min: 0, max: CAMBER_MAX });
      cb.title = tr('camber.f.help');
      q.append(...field(tr('camber.f'), cb));
    }
    out.push(p, ...(ctx.nodesBlock?.([m.id]) || []), ...made, q);   // conn-nodes-ui.js
    const ends = el('div', { className: 'dc-props dc-block' }, el('p', { className: 'dc-sub' }, tr('app.member.ends')));
    for (const end of ['start', 'end']) {
      const row = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => numIn(m[end][k], (v) => { const pt = [...m[end]]; pt[k] = v; upd(tr('app.undo.move.' + end), { [end]: pt }); }, { id: 'dc-' + end + k })));
      for (const [k, inp] of [...row.children].entries()) inp.setAttribute('aria-label', tr('app.member.' + end + '.axis', { axis: 'xyz'[k] }));
      ends.append(el('span', { className: 'k' }, tr('app.member.' + end)), row, el('span', { className: 'v span dc-muted' }, nodeName(ST.model.state, m[end])));   // i18n-ignore (class names)
    }
    out.push(ends);
    if (m.type !== 'plate') {   // end-force.js: what the engineer's drawing gives at the ends, in the units of the project
      const set = unitSet(ST.inForce?.dims), r = m.react || null, box = el('details', { className: 'dc-block', open: !!r, dataset: { react: '' } }, el('summary', {}, tr(r ? 'react.has' : 'react.title'))), g = el('div', { className: 'dc-props' });
      const what = (k) => tr('react.' + k.toLowerCase(), { u: typedName(caseKind(k), set) });
      g.append(el('span', { className: 'k' }), el('div', { className: 'dc-xyz dc-muted', 'aria-hidden': 'true' }, ...REACT_KEYS.map((k) => el('span', {}, what(k)))));
      for (const end of ['start', 'end']) g.append(el('span', { className: 'k' }, tr('app.member.' + end)), el('div', { className: 'dc-xyz' }, ...REACT_KEYS.map((k) => {
        const i = numIn(toShown(r?.[end]?.[k] || 0, caseKind(k), set), (v) => upd(tr('react.undo'), { react: withForce(m.react, end, k, fromShown(v, caseKind(k), set)) }), { id: 'dc-react-' + end + k }); i.setAttribute('aria-label', tr('react.aria', { end: tr('app.member.' + end), what: what(k) })); return i;
      })));
      if (r) g.append(...field(tr('react.kind'), selectIn([['lrfd', tr('react.kind.lrfd')], ['asd', tr('react.kind.asd')]], r.asd ? 'asd' : 'lrfd', (v) => upd(tr('react.undo'), { react: { ...m.react, asd: v === 'asd' } }), { id: 'dc-react-kind' })));
      box.append(g, el('p', { className: 'dc-note' }, tr('react.note'))); out.push(box);
    }
    if (part) {
      const head = el('dl', { className: 'dc-props', dataset: { memberHead: '' } }), info = el('dl', { className: 'dc-props dc-block' });
      const rows = [[tr('app.k.part-mark'), ST.marks.partMark.get(m.id), 'part', ST.marks.partMark.get(m.id)], [tr('app.k.assembly'), ST.marks.byRule?.posOf(ST.marks.asmOf.get(m.id)) || ST.marks.asmMark.get(ST.marks.asmOf.get(m.id)), 'asm', ST.marks.asmMark.get(ST.marks.asmOf.get(m.id))], null, [tr('mrule.k.place'), ST.marks.byRule?.loc || ST.marks.byRule?.no ? placeRows(ST.model.state, ST.built, [ST.marks.asmOf.get(m.id)])[0]?.place : ''], [tr('app.k.profile-from'), part.profile.massPub !== undefined ? PROFILE_SOURCES[part.profile.source] : part.profile.massFrom]];
      if (part.setback.start || part.setback.end) rows.push([tr('app.k.cut-back'), tr('app.member.cut-back', { start: ctx.r1(part.setback.start), end: ctx.r1(part.setback.end) })]);
      rows.splice(rows.indexOf(null), 1, [tr('app.k.cut-length'), tr('app.unit.mm', { v: ctx.r1(part.curve ? part.curve.dev : part.length) })], [tr('app.k.weight'), tr('app.member.weight', { kg: ctx.kg(part.weight), mass: part.profile.mass.toFixed(2) })]);
      rows.forEach(([k, v, of, mark], i) => { if (v) (i < 4 ? head : info).append(el('dt', { className: 'k' }, k), el('dd', { className: 'v' }, v, of ? ST.markState?.tag(of, mark) : null)); });   // the first four say which piece it is; mark-state-ui.js
      out.unshift(head); if (info.childNodes?.length !== 0) out.push(info);
    }
    out.push(...(ST.welds?.assemblyBlocks([m.id]) || []), ...ctx.plateUi.assemblyProps(m), ...(m.shell ? shellBlock(m, part, tr, ST.built) : [...ctx.plateUi.outlineProps(m), ...holeEditor(m, part), ...(ST.prep?.memberBlocks(m, part) || []), ...endEditor(m, part), ...copeEditor(m, part), ...carveBox(m, part), ...slotList(m, part)]), ...studEditor(m, upd), ...bendEditor(m, upd), ...xfBlock([{ kind: 'member', id: m.id }]));
    const acts = el('div', { className: 'dc-actions' });
    if (m.type === 'beam') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addEndPlates }, tr('app.btn.endplates')));
    if (m.type === 'beam') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addShearTabs }, tr('app.btn.sheartabs')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addClipAngles }, tr('app.btn.clipangles')));
    if (m.type === 'column') acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: addBasePlate }, tr('app.btn.baseplate')));
    if (part && !shopRefusal(part)) acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { reads: '' }, onclick: ctx.openShop }, tr('app.btn.shop')));
    acts.append(el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: deleteSelection }, tr('app.btn.delete')));
    out.push(acts);
    const probs = ST.built.problems.filter((x) => x.ref === m.id);
    if (probs.length) out.push(el('ul', { className: 'dc-msgs' }, ...probs.map((x) => el('li', { className: x.hard ? 'is-hard' : '' }, byName(x.text, ST.model.state, ST.marks)))));
    // lock.js: a locked member (or a part welded to one) says so first, with the way to unlock it; its other fields are greyed out
    const main = m.attach ? ST.model.member(m.attach) : null, by = m.locked ? m : main?.locked ? main : null;
    const lockBtn = (on, ids, label) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { lock: on ? 'on' : 'off' },
      onclick: () => { const n = edit(tr(on ? 'app.undo.lock' : 'app.undo.unlock'), (tx) => tx.setLocked(ids, on)); if (n !== null) print(tr(on ? 'app.lock.done' : 'app.unlock.done', { n })); } }, label);
    if (by) {
      for (const b of out) for (const x of b.querySelectorAll?.('input, select, textarea, button') || []) if (!('reads' in x.dataset)) x.disabled = true;   // the shop drawing changes nothing
      out.unshift(el('div', { className: 'dc-block', dataset: { locked: '' } }, el('p', { className: 'dc-sub' }, tr(by === m ? 'app.lock.is' : 'app.lock.is-asm', { main: ST.marks?.partMark.get(by.id) || by.name || by.id })),
        el('div', { className: 'dc-actions' }, lockBtn(false, [by.id], tr(by === m ? 'app.lock.off' : 'app.lock.off-asm')))));
    } else out.push(el('div', { className: 'dc-actions' }, lockBtn(true, [m.id], tr('app.lock.on'))));
    return out;
  }

  const PROFILE_SOURCES = { aisc: 'AISC Shapes Database v16.0', en: 'EN 10365:2017' };   // i18n-ignore: names of the published tables
  const FACE_NAME = { web: tr('app.face.web'), top: tr('app.face.top'), bottom: tr('app.face.bottom'), plate: tr('app.face.plate') };
  function holeEditor(m, part) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    const faces = holeFaces(prof);
    const box = el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('app.holes.title')));
    const list = el('ul', { className: 'dc-list' });
    const faceName = (x) => (prof?.kind === 'L' ? tr(x === 'web' ? 'app.face.leg-up' : 'app.face.leg-flat') : prof?.kind === 'T' ? tr(x === 'web' ? 'app.face.stem' : 'app.face.flange') : FACE_NAME[x]);   // an angle: its two legs; a tee: its stem and flange
    for (const h of m.holes) list.append(el('li', {}, el('span', {}, tr('app.holes.item', { face: faceName(h.face), d: holeSize(h, ctx.r1), x: ctx.r1(h.x), y: ctx.r1(h.y) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.holes.remove'), 'aria-label': tr('app.holes.remove'), onclick: () => { if (edit(tr('app.undo.remove-hole'), (tx) => tx.removeHole(m.id, h.id)) !== null) print(tr('app.holes.removed')); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    const fromConn = part ? part.holes.filter((h) => h.conn) : [];
    if (fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.from-conn', { n: fromConn.length })));
    if (!m.holes.length && !fromConn.length) list.append(el('li', { className: 'dc-muted' }, tr('app.holes.none')));
    box.append(list);
    if (!faces.length) { box.append(el('p', { className: 'dc-note' }, tr('app.holes.where-2'))); return [box]; }
    const f = { face: faces[0], x: 100, y: 0, d: 22, l: 0, a: 0 };
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.holes.face'), selectIn(faces.map((x) => [x, faceName(x)]), f.face, (v) => { f.face = v; })),
      ...field(tr('app.holes.x'), numIn(f.x, (v) => { f.x = v; })),
      ...field(tr('app.holes.y'), numIn(f.y, (v) => { f.y = v; })),
      ...field(tr('app.holes.d'), numIn(f.d, (v) => { f.d = v; }, { min: 1 })),
      ...field(tr('app.holes.l'), numIn(f.l, (v) => { f.l = v; }, { min: 0 })),
      ...field(tr('app.holes.a'), selectIn([['0', tr('app.holes.a.along')], ['90', tr('app.holes.a.across')]], '0', (v) => { f.a = Number(v); })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.holes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(form)) return;   // a box that was refused has said why: nothing is added with the number it held before
      if (f.d > HOLE_D_MAX) { print(tr('app.holes.too-big', { max: HOLE_D_MAX })); return; }
      const hole = { face: f.face, x: f.x, y: f.y, d: f.d, ...(f.l > f.d ? { slot: { run: f.l - f.d, a: f.a } } : {}) };
      if (edit(tr('app.undo.add-hole'), (tx) => tx.addHole(m.id, hole))) print(tr(part && offSteel({ ...part, holes: [hole] }).length ? 'app.holes.added-off' : 'app.holes.added'));
    });
    box.append(form);
    return [box];
  }
  /** How each end is cut: square, plumb, or at an angle both ways. A connection that cuts the end on a plane of its own has the say. */
  function endEditor(m, part) {
    if (m.type === 'plate' || !part) return [];
    const box = el('div', { className: 'dc-block dc-props', dataset: { endCuts: '' } }, el('p', { className: 'dc-sub' }, tr('app.ends.title')));
    const rise = Math.abs(part.frame.x[2]), sloped = rise > 1e-4 && rise < 0.985;
    for (const end of ['start', 'end']) {
      const c = m.cuts.find((x) => isEndCut(x) && x.end === end), set = (cut) => edit(tr('app.undo.end-cut'), (tx) => { if (c) tx.removeCut(m.id, c.id); if (cut) tx.addCut(m.id, { end, ...cut }); });
      const round = part.profile.kind === 'CHS', tube = round || part.profile.kind === 'RHS';
      const kinds = [['', tr('app.ends.square')], ...(sloped || c?.kind === 'plumb' ? [['plumb', tr('app.ends.plumb')]] : []), ['skew', tr('app.ends.skew')], ...(round || c?.kind === 'saddle' ? [['saddle', tr('app.ends.saddle')]] : []), ...(tube ? [['flat', tr('app.ends.flat')]] : [])];
      // a saddle cut starts fitted to the round tube this end is drawn to, when there is one (saddle.js); a flat one is always fitted, on the rectangular tube it is drawn to (saddle-fit.js)
      const near = () => tubeAt(ST.model.state, m, end), nameOf = (f) => ({ profile: f.on.profile, mark: ST.marks?.partMark.get(f.on.id) || f.on.name || f.on.id });
      const fitted = () => { const f = near(); if (f) print(tr('app.saddle.fit.done', nameOf(f))); else print(tr('app.saddle.fit.none')); return f ? f.cut : { kind: 'saddle', d: part.profile.depth, angle: 90, turn: 0, offset: 0, shift: 0, gap: 0 }; };
      const flat = () => { const f = tubeAt(ST.model.state, m, end, ['RHS']); if (!f?.cut) { print(tr('app.flat.' + (f?.why || 'none'))); ctx.renderProps(); return; } if (set(f.cut) !== null) print(tr('app.flat.done', nameOf(f))); };
      const hole = () => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { saddleHole: end }, title: tr('app.bore.help'), onclick: () => {
        const f = tubeAt(ST.model.state, m, end, c.kind === 'saddle' ? ['CHS'] : ['RHS']), on = f && ST.built.byId.get(f.on.id); if (!on) { print(tr(c.kind === 'saddle' ? 'app.saddle.fit.none' : 'app.flat.none')); return; }
        const q = boreUnder(part, on, end); if (!q.cut) { print(tr('app.bore.' + q.why, { most: String(q.most ?? 0) })); return; }
        if (edit(tr('app.undo.bore'), (tx) => { for (const o of f.on.cuts.filter((x) => sameBore(x, q.cut))) tx.removeCut(f.on.id, o.id); tx.addCut(f.on.id, q.cut); }) !== null) print(tr('app.bore.done', { ...nameOf(f), d: String(q.d) }));
      } }, tr('app.bore'));
      box.append(...field(tr('app.ends.' + end), selectIn(kinds, c?.wrap ? 'flat' : c?.kind || '', (v) => (v === 'flat' ? flat() : set(v === 'plumb' ? { kind: 'plumb', back: 0 } : v === 'skew' ? { kind: 'skew', web: 15, flange: 0, back: 0 } : v === 'saddle' ? fitted() : null)))));
      if (c?.kind === 'saddle') {
        const one = (k, o = {}) => { const i = numIn(c[k], (v) => set({ ...c, [k]: v }), o); i.title = tr('app.saddle.' + k + '.help'); i.dataset.saddle = end + '-' + k; return field(tr('app.saddle.' + k), i); };
        box.append(...one('d', { min: 10 }), ...one('angle', { min: 20, max: 160 }), ...one('turn'), ...one('offset'), ...one('shift'), ...one('gap', { min: 0, max: 50 }),
          el('div', { className: ROW_START }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { saddleFit: end }, title: tr('app.saddle.fit.help'), onclick: () => { const f = near(); if (!f) { print(tr('app.saddle.fit.none')); return; } set({ ...f.cut, gap: c.gap, ...(c.bevel ? { bevel: true } : {}) }); print(tr('app.saddle.fit.done', { profile: f.on.profile, mark: ST.marks?.partMark.get(f.on.id) || f.on.name || f.on.id })); } }, tr('app.saddle.fit')), hole()));
        { const b = el('input', { type: 'checkbox', className: 'dc-check', checked: !!c.bevel, title: tr('app.saddle.bevel.help'), dataset: { saddleBevel: end } }); b.addEventListener('change', () => { const { bevel: _b, ...rest } = c; set(b.checked ? { ...rest, bevel: true } : rest); }); box.append(...field(tr('app.saddle.bevel'), b)); }
        continue;
      }
      if (c?.kind === 'skew') {
        const ang = (k) => { const i = numIn(c[k], (v) => set({ ...c, [k]: v }), { min: -75, max: 75 }); i.title = tr('app.ends.' + k + '.help'); return i; };
        box.append(...field(tr('app.ends.web'), ang('web')), ...field(tr('app.ends.flange'), ang('flange')));
      }
      if (c) { const i = numIn(c.back, (v) => set({ ...c, back: v }), { min: 0 }); i.title = tr('app.ends.back.help'); box.append(...field(tr('app.ends.back'), i)); }
      if (c?.wrap) box.append(el('div', { className: ROW_START }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { saddleFit: end }, title: tr('app.flat.help'), onclick: flat }, tr('app.saddle.fit')), hole()));
    }
    return [box];
  }
  /** The slots typed on a tube (from an IFC file, say): each in words, with a button to take it out. Those a connection makes are changed there. */
  function slotList(m, part) {
    const typed = m.cuts.filter((c) => isPartCut(c) && !isCarve(c)); if (!typed.length || !part) return [];
    const list = el('ul', { className: 'dc-list' });
    for (const c of typed) list.append(el('li', {}, el('span', {}, slotNotes({ ...part, cuts: [c] })[0] || ''),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.cut-slots.remove'), 'aria-label': tr('app.cut-slots.remove'), onclick: () => { if (edit(tr('app.undo.remove-slot'), (tx) => tx.removeCut(m.id, c.id)) !== null) print(tr('app.cut-slots.removed')); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    return [el('div', { className: 'dc-block', dataset: { slots: '' } }, el('p', { className: 'dc-sub' }, tr('app.cut-slots.title')), list)];
  }
  function copeEditor(m, part) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (!prof || !COPE_KINDS.includes(prof.kind)) return [];   // I-shapes, channels and rectangular tubes: the drawings, the NC file and the views cut all three
    const box = el('div', { className: 'dc-block', dataset: { copes: '' } }, el('p', { className: 'dc-sub' }, tr('app.copes.title')));
    const list = el('ul', { className: 'dc-list' });
    const copes = m.cuts.filter((c) => c.kind === 'cope');
    for (const c of copes) list.append(el('li', {}, el('span', {}, tr(c.r > 0 ? 'app.copes.item-r' : 'app.copes.item', { side: tr('app.side.' + c.side), end: tr('app.word.' + c.end), length: ctx.r1(c.length), depth: c.depthIn > 0 ? tr('cope.depths', { end: ctx.r1(c.depth), corner: ctx.r1(c.depthIn) }) : ctx.r1(c.depth), r: ctx.r1(c.r || 0) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.copes.remove'), 'aria-label': tr('app.copes.remove'), onclick: () => { if (edit(tr('app.undo.remove-cope'), (tx) => tx.removeCut(m.id, c.id)) !== null) print(tr('app.copes.removed')); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    if (!copes.length) list.append(el('li', { className: 'dc-muted' }, tr('app.copes.none')));
    const f = { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 13, more: 0 };   // r: the inside corner's radius (cope.js), 0 = square; more: how much deeper at the inside corner (a cut at an angle)
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.copes.end'), selectIn([['start', tr('app.member.start')], ['end', tr('app.member.end')]], f.end, (v) => { f.end = v; })),
      ...field(tr('app.copes.side'), selectIn([['top', tr('app.side.top')], ['bottom', tr('app.side.bottom')]], f.side, (v) => { f.side = v; })),
      ...field(tr('app.copes.length'), numIn(f.length, (v) => { f.length = v; }, { min: 1 })),
      ...field(tr('app.copes.depth'), numIn(f.depth, (v) => { f.depth = v; }, { min: 1 })),
      ...field(tr('app.copes.more'), numIn(f.more, (v) => { f.more = v; }, { id: 'dc-cope-more' })),
      ...field(tr('app.copes.radius'), numIn(f.r, (v) => { f.r = v; }, { min: 0, max: COPE_R_MAX })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.copes.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(form)) return;
      const { more, ...cut } = f;
      if (more && !(f.depth + more > 0)) { print(tr('app.copes.more.bad')); return; }
      const cope = more ? { ...cut, depthIn: f.depth + more } : cut, no = part && f.length > 0 && f.depth > 0 && copeFault(part, cope);
      if (no) { print(tr(no.why === 'deep' ? 'app.copes.too-deep' : 'app.copes.too-long', { max: ctx.r1(no.max) })); return; }
      if (edit(tr('app.undo.add-cope'), (tx) => tx.addCut(m.id, cope)) !== null) print(tr('app.copes.added'));
    });
    box.append(list, form);
    return [box];
  }

  /** The shear studs on a beam's top flange (studs.js). Each change is one undo step; a layout that cannot be made is refused and said. */
  function studEditor(m, upd) {
    const prof = getProfile(m.profile, ST.model.state.profiles), s = m.studs;
    if (m.type !== 'beam' || m.curve) return [];
    const box = el('div', { className: 'dc-block', dataset: { studs: '' } }, el('p', { className: 'dc-sub' }, tr('studs.title')));
    if (!s && !STUD_KINDS.includes(prof?.kind)) { box.append(el('p', { className: 'dc-note' }, tr('studs.none.kind', { profile: m.profile }))); return [box]; }
    if (!s) {
      box.append(el('p', { className: 'dc-note' }, tr('studs.none')), ...(ST.studUi?.before(m) || []), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { studsAdd: '' }, onclick: () => upd(tr('studs.undo'), { studs: { ...STUD_DEFAULTS, ...ST.studUi?.first(m) } }) }, tr('studs.add')));
      return [box];
    }
    const gone = () => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { studsRemove: '' }, onclick: () => upd(tr('studs.undo.remove'), { studs: null }) }, tr('studs.remove'));
    if (s.mode === STUD_RIBS && ST.studUi) { box.append(...ST.studUi.form(m, upd), gone()); return [box]; }   // in the ribs of a deck (cover/stud-ribs-ui.js)
    const set = (patch) => upd(tr('studs.undo'), { studs: { ...s, ...patch } });   // refused: edit() says why and the boxes go back to what the beam has
    const form = el('div', { className: 'dc-props' }), num = (key, k, o) => form.append(...field(tr('studs.f.' + key), numIn(s[k], (v) => set({ [k]: v }), { id: 'dc-stud-' + k, ...o }))), pick = (key, k, list, name, to = (v) => v) => form.append(...field(tr('studs.f.' + key), selectIn(list.map((v) => [String(v), name(v)]), String(s[k]), (v) => set({ [k]: to(v) }), { id: 'dc-stud-' + k })));
    pick('d', 'd', STUD_SIZES, String, Number);
    num('length', 'length', { min: 20 });
    form.append(...field(tr('studs.f.rows'), numIn(s.rows, (v) => set({ rows: v, ...(v > 1 && !(s.gage > 0) ? { gage: Math.max(75, 4 * s.d) } : {}) }), { id: 'dc-stud-rows', min: 1, max: 6 })));
    if (s.rows > 1) num('gage', 'gage', { min: 1 });
    // another way of setting out starts from the studs there are now
    const have = ST.built.studs?.get(m.id), n = (have ? have.at.length + have.off : 0) || s.rows * 10;
    form.append(...field(tr('studs.f.mode'), selectIn([...STUD_MODES.map((k) => [k, tr('studs.mode.' + k)]), ...(ST.studUi?.ways(m) || [])], s.mode, (v) => v === STUD_RIBS ? ST.studUi.put([m.id]) : set({ mode: v, ...(v === 'uniform' ? { spacing: STUD_DEFAULTS.spacing } : v === 'count' ? { n } : { zones: [{ n, len: 0 }] }) }), { id: 'dc-stud-mode' })));
    if (s.mode === 'uniform') num('spacing', 'spacing', { min: 1 });
    else if (s.mode === 'count') num('n', 'n', { min: 1 });
    else {
      const z = textIn(zonesText(s.zones, (v) => String(ctx.r1(v))), (v) => {
        const zones = parseZones(v, (q) => { const r = readNum(q); return r.ok ? r.value : NaN; });
        if (zones) set({ zones }); else { z.setAttribute('aria-invalid', 'true'); print(tr('studs.err.zones')); }
      }, { max: 400, id: 'dc-stud-zones' });
      z.title = tr('studs.f.zones.help');
      form.append(...field(tr('studs.f.zones'), z));
    }
    num('e1', 'e1', { min: 0 }); num('e2', 'e2', { min: 0 });
    pick('where', 'where', STUD_WHERE, (v) => tr('studs.where.' + v));
    pick('slab', 'slab', STUD_SLABS, (v) => tr('studs.slab.' + v));
    const clear = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-stud-clear', checked: !!s.clear });
    clear.addEventListener('change', () => set({ clear: clear.checked }));
    form.append(...field(tr('studs.f.clear'), clear));
    box.append(form);
    if (have) box.append(el('p', { className: 'dc-note', id: 'dc-stud-data' }, tr('studs.data', { n: have.at.length, kg: ctx.kg(have.at.length * have.weight) })));
    if (s.mode === 'zones') box.append(el('p', { className: 'dc-note' }, tr('studs.f.zones.help')));
    box.append(...(ST.studUi?.after(m, upd) || []), gone());
    return [box];
  }

  /** A rectangular plate's bends on a press brake (bend.js): each one across the width, at a place along the flat plate. */
  function bendEditor(m, upd) {
    const prof = getProfile(m.profile, ST.model.state.profiles);
    if (m.type !== 'plate' || m.outline || m.shell || !prof || prof.kind !== 'PL') return [];
    const box = el('div', { className: 'dc-block', dataset: { bends: '' } }, el('p', { className: 'dc-sub' }, tr('app.bends.title')));
    const list = el('ul', { className: 'dc-list' }), bends = m.bends || [];
    const set = (next, label) => upd(label, { bends: next });
    bends.forEach((b, i) => list.append(el('li', {}, el('span', {}, tr('app.bends.item', { n: i + 1, at: ctx.r1(b.at), way: tr(b.angle > 0 ? 'app.bends.up' : 'app.bends.down'), angle: ctx.r1(Math.abs(b.angle)), r: ctx.r1(b.r ?? prof.t) })),
      el('button', { type: 'button', className: 'shell-x', title: tr('app.bends.remove'), 'aria-label': tr('app.bends.remove'), onclick: () => set(bends.filter((x) => x !== b), tr('app.undo.remove-bend')) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })))));
    if (!bends.length) list.append(el('li', { className: 'dc-muted' }, tr('app.bends.none')));
    const len = Math.hypot(...[0, 1, 2].map((k) => m.end[k] - m.start[k]));
    const f = { at: Math.round(len / 2), angle: 90, way: 'up', r: prof.t };
    const form = el('form', { className: 'dc-props' },
      ...field(tr('app.bends.at'), numIn(f.at, (v) => { f.at = v; }, { min: 1, id: 'dc-bend-at' })),
      ...field(tr('app.bends.angle'), numIn(f.angle, (v) => { f.angle = v; }, { min: 1, max: 179, id: 'dc-bend-angle' })),
      ...field(tr('app.bends.way'), selectIn([['up', tr('app.bends.up')], ['down', tr('app.bends.down')]], f.way, (v) => { f.way = v; })),
      ...field(tr('app.bends.r'), numIn(f.r, (v) => { f.r = v; }, { min: 0, id: 'dc-bend-r' })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('app.bends.add'))));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(form)) return;
      set([...bends, { at: f.at, angle: f.way === 'down' ? -Math.abs(f.angle) : Math.abs(f.angle), r: f.r }], tr('app.undo.add-bend'));
    });
    box.append(list, el('p', { className: 'dc-note' }, tr('app.bends.note')), form);
    if (!bends.length) box.append(el('p', { className: 'dc-note' }, tr('app.bends.along.note')), el('div', { className: ROW_START }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { foldAlong: '' }, onclick: () => edit(tr('app.undo.bend-along'), (tx) => foldAlong(tx, m.id)) }, tr('app.bends.along'))));
    return [box];
  }

  return { memberProps };
}
