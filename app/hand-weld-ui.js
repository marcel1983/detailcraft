/* SPDX-License-Identifier: Apache-2.0 */
/**
 * hand-weld-ui.js: the "Weld on parts" tool and the properties of a weld put in by hand (hand-welds.js has the record, the geometry and the rules).
 * mountHandWeldUi(ctx) is called once by start(). The tool: click one part, click the other, then click one of the lines where they touch (shown on the
 * steel and listed in the panel), or two points of a line of one's own. Two members selected before the tool starts are taken as the two parts.
 * The 3D view hands every click over with the part under it (view3d.js partPick); it draws what `marks()` returns.
 * A weld that has lost its place is put on a new one with the same tool: the record keeps its id.
 */
import { pieceKey } from './view-hidden.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { fmt } from './weld-list.js';
import { HAND_TYPES, HAND_SIDES, TOUCH, ownerOf, weldName, seams, placesToChoose, gapTo, seat, placeOf, runLines, lengthOf, pointAt, cornersOn, weldPlaceText } from './hand-welds.js';

const NEAR_PX = 22, SNAP_PX = 14, SHOWN = 60;
const kindOf = (id) => ({ m: 'member', j: 'conn', s: 'stair' }[ownerOf(id)[0]] || null);
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;

export function mountHandWeldUi(ctx) {
  const { ST, opts, print, edit } = ctx;
  const field = (...a) => ctx.field(...a), numIn = (...a) => ctx.numIn(...a), selectIn = (...a) => ctx.selectIn(...a), textIn = (...a) => ctx.textIn(...a);
  opts.hand = { type: 'fillet', size: 6, sizeFar: null, sides: 'near', len: null, pitch: null, field: false, allRound: false, groove: null, tail: '', own: false, more: false };
  let pick = null;   // { a, b, found, line, again } while the tool is on: part ids, the places they touch, the first point of a line, the weld being placed again

  const partOf = (id) => ST.built.byId.get(id), memberOf = (id) => ST.model.member(id) || null;
  const nameOf = (id) => { const p = partOf(id); return p ? [ST.marks.partMark.get(id), p.name && p.name !== ST.marks.partMark.get(id) ? p.name : p.profileName].filter(Boolean).join(', ') : id; };
  const record = (id) => (ST.model.state.welds || []).find((w) => w.id === id) || null;
  const placeIn = (id) => ST.built.handWelds?.get(id) || null;
  const redraw = () => { if (ST.view) { ST.view.handWelds = marks(); ST.view.drawOverlay(); } };
  const show = () => { ST.view?.setSelection([pick?.a, pick?.b].filter(Boolean).map((id) => ({ kind: kindOf(id), id: ownerOf(id) }))); redraw(); ctx.renderProps(); };

  /** What the 3D view draws: the welds on parts that are shown, and while placing, the lines to choose from. */
  function marks() {
    const out = [], hidden = (id) => { const p = partOf(id); return !p || ctx.hiddenPhases.has(p.phase || 1) || !!ST.hidden?.off?.(pieceKey(p)); };
    for (const w of ST.model.state.welds || []) {
      if (w.on.every(hidden)) continue;
      const P = placeIn(w.id), lines = P?.weld ? runLines(P) : [P?.near, P?.far].filter(Boolean);
      if (lines.length) out.push({ id: w.id, lines, r: Math.max(2, (w.size || 6) / 2), bad: !P.weld, on: ST.sel?.kind === 'weld' && ST.sel.id === w.id });
    }
    if (ST.tool === 'handweld' && pick) {
      if (pick.b && !opts.hand.own) { const list = placesToChoose(pick.found); for (const s of pick.found) { const n = list.indexOf(s); out.push({ choice: true, lines: [s.path], r: 5, on: s === pick.over, ...(n >= 0 && n < SHOWN ? { no: String(n + 1), at: pointAt(s.path, s.length * (n % 5 + 1) / 6), tall: Math.max(20, Math.min(120, s.length / 7)) } : {}) }); } }
      if (pick.line) out.push({ dots: [pick.line], lines: [] });
    }
    return out;
  }

  // ---- the tool ----
  /** The tool was chosen (or another one): `was` = what was selected before. */
  function toolStarted(tool, was = []) {
    const again = pick?.next || null;
    pick = null;
    if (ST.view) ST.view.partPick = tool === 'handweld' ? { click, move } : null;
    if (tool !== 'handweld') { redraw(); return; }
    pick = { a: null, b: null, found: [], line: null, over: null, again };
    const ms = again ? record(again)?.on.filter(partOf) || [] : was.filter((r) => r.kind === 'member').map((r) => r.id).filter(partOf);
    if (ms.length === 2) { pick.a = ms[0]; takeSecond(ms[1]); } else if (again && ms.length === 1) pick.a = ms[0];
    redraw();
  }
  /** Which part of what was clicked: the one whose steel is nearest the point. */
  function partAt(hit) {
    if (!hit?.ref || !hit.point) return null;
    const own = ST.built.parts.filter((p) => ownerOf(p.id) === hit.ref.id);
    return own.map((p) => ({ p, d: gapTo(p, hit.point) ?? 1 })).sort((x, y) => x.d - y.d)[0]?.p.id || null;
  }
  function takeSecond(id) {
    pick.b = id;
    pick.found = seams(partOf(pick.a), partOf(id), { memberOf });
    return pick.found.length;
  }
  function say() {
    const how = !pick.a ? 'first' : !pick.b ? 'second' : opts.hand.own ? (pick.line ? 'line2' : 'line1') : pick.found.length ? 'seam' : 'none';
    return tr('hweld.say.' + how, { a: pick.a ? nameOf(pick.a) : '', b: pick.b ? nameOf(pick.b) : '', n: placesToChoose(pick.found).length });
  }
  /** The choice whose line is nearest a point of the view, the front one of two that lie on each other there. */
  function nearestLine(list, l, px) {
    let best = null, bd = px, bz = Infinity;
    for (const c of list) for (const path of c.lines) {
      const L = lengthOf(path), n = Math.max(2, Math.min(80, Math.ceil(L / 25)));
      let was = null;
      for (let i = 0; i <= n; i++) {
        const w = pointAt(path, L * i / n), q = ST.view.project(w);
        if (!q.behind && was) {
          const dx = q.x - was.q.x, dy = q.y - was.q.y, l2 = dx * dx + dy * dy, k = l2 > 0 ? Math.max(0, Math.min(1, ((l.x - was.q.x) * dx + (l.y - was.q.y) * dy) / l2)) : 0;
          const d = Math.hypot(l.x - was.q.x - k * dx, l.y - was.q.y - k * dy), z = ST.view.depthOf(w);
          if (d < bd - 1 || (d < bd + 1 && d <= px && z < bz - 0.5)) { bd = Math.min(d, bd); bz = z; best = { c, p: pointAt(path, L * (i - 1 + k) / n) }; }
        }
        was = q.behind ? null : { q };
      }
    }
    return best;
  }
  function move(l) {
    if (!pick?.b || opts.hand.own) return;
    const over = l ? nearestLine(pick.found.map((s) => ({ s, lines: [s.path] })), l, NEAR_PX)?.c.s || null : null;
    if (over !== pick.over) { pick.over = over; redraw(); }
  }
  function click(hit, l) {
    if (pick.b && !opts.hand.own && pick.found.length) {
      const near = nearestLine(pick.found.map((s) => ({ s, lines: [s.path] })), l, NEAR_PX);
      if (near) return place(near.c.s.at);
      print(tr('hweld.say.miss')); return;
    }
    if (pick.b && opts.hand.own) return linePoint(hit, l);
    const id = partAt(hit);
    if (!id) { print(tr('hweld.say.nothing')); return; }
    if (!pick.a) { pick.a = id; print(say()); show(); return; }
    if (id === pick.a) { print(tr('hweld.say.same')); return; }
    takeSecond(id); print(say()); show();
  }
  /** A point of a line of one's own: a corner of one of the two parts when one is near the pointer, else a line where they touch, else where the steel was hit. */
  function linePoint(hit, l) {
    let p = null, bd = SNAP_PX;
    for (const id of [pick.a, pick.b]) for (const c of cornersOn(partOf(id))) { const q = ST.view.project(c), d = Math.hypot(q.x - l.x, q.y - l.y); if (!q.behind && d < bd) { bd = d; p = c; } }
    const touch = p ? null : (pick.line && pick.along && nearestLine([pick.along], l, SNAP_PX)) || nearestLine(pick.found.map((s) => ({ lines: [s.path] })), l, SNAP_PX);   // the end goes on the line the start is on, not on one behind it
    if (touch) p = touch.p;
    if (!p && [pick.a, pick.b].includes(partAt(hit))) p = hit.point;
    if (!p) { print(tr('hweld.say.off')); return; }
    p = p.map(r3);
    if ([pick.a, pick.b].some((id) => (gapTo(partOf(id), p) ?? Infinity) > TOUCH)) { print(tr('hweld.say.point', { tol: String(TOUCH) })); return; }   // said at the first point, not after the second
    if (!pick.line) { pick.line = p; pick.along = touch?.c || null; print(say()); redraw(); return; }
    if (Math.hypot(...p.map((v, i) => v - pick.line[i])) < 10) { print(tr('hweld.say.short')); return; }
    const path = [pick.line, p], off = (id) => Math.max(...[0, 0.5, 1].map((k) => gapTo(partOf(id), pointAt(path, lengthOf(path) * k)) ?? Infinity)), ds = [pick.b, pick.a].map((id) => ({ id, d: off(id) }));
    pick.line = null;
    if (ds.some((x) => x.d > TOUCH)) { print(tr('hweld.say.apart', { tol: String(TOUCH) })); redraw(); return; }
    // on the part whose edge it is, else the one it lies on
    const seats = ds.sort((x, y) => x.d - y.d).map(({ id }) => seat(partOf(id), path, memberOf(id)));
    place(seats.find((s) => s.kind === 'edge') || seats[0]);
  }
  /** Has the line of this place one side only (the edge of a rolled section, of a tube)? A groove may still be prepared from both. */
  const oneSided = (type, P) => (type === 'fillet' || type === 'flare') && !!P?.near && !P.far;
  const doneText = (id, key) => { const w = record(id); return tr(key, { id: weldName(w), a: nameOf(w.on[0]), b: nameOf(w.on[1]), l: fmt(Math.round(placeIn(id)?.weld?.length || 0)) }); };
  /** What the options say, as a record's fields. */
  const said = (o) => ({ type: o.type, size: o.size, sizeFar: o.sizeFar, sides: o.sides, len: o.len, pitch: o.pitch, field: o.field === true, allRound: o.allRound === true, groove: o.groove, tail: o.tail });
  function place(at) {
    const on = [pick.a, pick.b], again = pick.again, o = opts.hand, was = again ? record(again) : o, sides = oneSided(was.type, placeOf(partOf(at.part), at, memberOf(at.part))) ? { sides: 'near' } : {};
    const id = again ? (edit(tr('hweld.undo.place'), (tx) => { tx.updateWeld(again, { on, at, ...sides }); }) === null ? null : again) : edit(tr('hweld.undo.add'), (tx) => tx.addWeld({ ...said(o), ...sides, on, at }));
    if (!id) { show(); return null; }
    const text = doneText(id, again ? 'hweld.done.again' : 'hweld.done') + (sides.sides && (was.sides === 'both' || was.sides === 'stagger') ? ' ' + tr('hweld.done.one-side') : ''), told = placeIn(id)?.problem;
    if (o.more && !again) { pick = { a: null, b: null, found: [], line: null, over: null, again: null }; show(); } else { ctx.setTool('select'); ctx.setSelection([{ kind: 'weld', id }]); }
    print(told || text);
    return id;
  }
  /** Escape: back one step; false when there is nothing to go back from. */
  function back() {
    if (!pick || !pick.a || pick.again) return false;
    if (pick.line) pick.line = null; else if (pick.b) { pick.b = null; pick.found = []; } else pick.a = null;
    print(say()); show();
    return true;
  }
  /** The weld gets another place with the same tool. */
  function placeAgain(id) { pick = { next: id }; ctx.setTool('handweld'); print(say()); }

  // ---- fields, of the tool and of a weld ----
  const tick = (id, label, on, set) => el('label', { className: 'dc-tick span' }, el('input', { type: 'checkbox', id, checked: on, onchange: (e) => set(e.target.checked) }), ' ' + label);
  function fields(o, set, single = false) {
    const n = (key, id, v, put, more = {}) => field(tr('hweld.f.' + key), numIn(v ?? 0, (x) => put(x > 0 ? x : null), { id: 'dc-hw-' + id, min: 0, ...more })), g = o.groove || {}, G = (patch) => set({ groove: { ...g, ...patch } });
    const out = [...field(tr('hweld.f.type'), selectIn(HAND_TYPES.map((x) => [x, tr('hweld.type.' + x)]), o.type, (v) => set({ type: v, ...(v !== 'fillet' && v !== 'plug' ? {} : { groove: null, size: o.size || (v === 'plug' ? 20 : 6) }) }), { id: 'dc-hw-type' }))];
    const sides = single ? HAND_SIDES.filter((x) => x === 'near' || x === o.sides) : o.type === 'plug' ? HAND_SIDES.slice(0, 2) : o.type === 'fillet' || o.type === 'flare' ? HAND_SIDES : HAND_SIDES.slice(0, 3), side = sides.includes(o.sides) ? o.sides : 'near';
    if (single) out.push(el('p', { className: 'dc-note span', dataset: { hweldOneSide: '' } }, tr('hweld.f.one-side')));
    out.push(...field(tr('hweld.f.sides'), selectIn(sides.map((x) => [x, tr('hweld.sides.' + x)]), side, (v) => set({ sides: v, ...(v === 'stagger' && !(o.pitch > o.len) ? { len: o.len || 50, pitch: 2 * (o.len || 50) } : {}) }), { id: 'dc-hw-sides' })));
    if (o.type === 'fillet') { out.push(...n('size', 'size', o.size, (v) => set({ size: v }))); if (side === 'both' || side === 'stagger') out.push(...n('size-far', 'sizefar', o.sizeFar, (v) => set({ sizeFar: v }))); }
    else if (o.type === 'plug') out.push(...n('hole', 'size', o.size, (v) => set({ size: v })), ...n('slot', 'len', o.len, (v) => set({ len: v })), ...n('spacing', 'pitch', o.pitch, (v) => set({ pitch: v })));
    else {
      out.push(...n('angle', 'angle', g.angle, (v) => G({ angle: v }), { max: 90 }), ...n('root', 'root', g.root, (v) => G({ root: v })));
      if (g.vee) out.push(tick('dc-hw-vee', tr('hweld.f.vee'), true, (v) => { const { vee, ...q } = g; set({ groove: v ? { ...q, vee: true } : q }); }));   // from a form (gen-shell.js)
      if (o.type !== 'cjp') out.push(...n('depth', 'depth', g.depth, (v) => G({ depth: v })), ...n('throat', 'throat', g.throat, (v) => G({ throat: v })));
      if (o.type === 'cjp' && side !== 'both') out.push(tick('dc-hw-bar', tr('hweld.f.bar'), !!g.bar, (v) => G({ bar: v })));
    }
    // both have to be there: the one typed first waits for the other
    if (o.type !== 'plug') out.push(...n('len', 'len', o.len, (v) => set(v ? { len: v, pitch: o.pitch > v ? o.pitch : 2 * v } : { len: null, pitch: null })), ...n('pitch', 'pitch', o.pitch, (v) => set(v && o.len ? { pitch: v } : { len: null, pitch: null })));
    out.push(tick('dc-hw-field', tr('hweld.f.field'), !!o.field, (v) => set({ field: v })), tick('dc-hw-round', tr('hweld.f.round'), !!o.allRound, (v) => set({ allRound: v })));
    out.push(...field(tr('hweld.f.tail'), textIn(o.tail || '', (v) => set({ tail: v }), { max: 60, id: 'dc-hw-tail' })));
    return out;
  }
  const button = (key, onclick, cls = '', data = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc' + cls, onclick, dataset: data }, tr(key));

  /** The right-hand panel of the tool. */
  function options() {
    const o = opts.hand, out = [];
    if (!pick) return out;
    // the model may have changed meanwhile (an undo, somebody else's edit)
    if ([pick.a, pick.b].some((id) => id && !partOf(id))) pick = { ...pick, a: null, b: null, found: [], line: null, over: null }; else if (pick.b) takeSecond(pick.b);
    out.push(el('p', { className: 'dc-note', dataset: { hweldSay: '' } }, say()));
    if (pick.a) out.push(el('dl', { className: 'dc-props' }, el('dt', { className: 'k' }, tr('hweld.f.part1')), el('dd', { className: 'v' }, nameOf(pick.a)), ...(pick.b ? [el('dt', { className: 'k' }, tr('hweld.f.part2')), el('dd', { className: 'v' }, nameOf(pick.b))] : [])),
      el('div', { className: 'dc-actions' }, button('hweld.btn.other', () => { pick = { ...pick, a: null, b: null, found: [], line: null }; print(say()); show(); }, '', { hweldOther: '' })));
    if (pick.b && !o.own && pick.found.length) {
      const list = placesToChoose(pick.found);
      const over = (s) => () => { pick.over = s; redraw(); };
      out.push(el('div', { className: 'dc-block' }, el('p', { className: 'dc-sub' }, tr('hweld.block.places', { n: list.length })), el('ul', { className: 'dc-list', dataset: { hweldPlaces: '' } }, ...list.slice(0, SHOWN).map((s, i) => el('li', {},
        el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => place(s.at), onmouseenter: over(s), onfocus: over(s) }, tr('hweld.place.item', { n: i + 1, part: ST.marks.partMark.get(s.at.part) || s.at.part, where: weldPlaceText({ at: s.at }), l: fmt(Math.round(s.length)) }))))),
        list.length > SHOWN ? el('p', { className: 'dc-note' }, tr('free.list.more', { n: SHOWN, total: list.length })) : null));
    }
    out.push(el('div', { className: 'dc-props' }, tick('dc-hw-own', tr('hweld.f.own'), o.own, (v) => { o.own = v; pick.line = null; print(say()); show(); }), pick.again ? '' : tick('dc-hw-more', tr('hweld.f.more'), o.more, (v) => { o.more = v; })));
    if (!pick.again) out.push(el('div', { className: 'dc-props dc-block' }, el('p', { className: 'dc-sub' }, tr('hweld.block.weld')), ...fields(o, (patch) => { Object.assign(o, patch); ctx.renderProps(); })));
    return out;
  }

  /** The properties of a weld put in by hand. */
  function props(id) {
    const w = record(id), P = placeIn(id), set = (patch) => { if (edit(tr('hweld.undo.edit'), (tx) => tx.updateWeld(id, patch)) !== null && record(id)) print(placeIn(id)?.problem || doneText(id, 'hweld.done')); }, out = [];
    if (P?.problem) out.push(el('ul', { className: 'dc-msgs', dataset: { hweldProblem: '' } }, el('li', { className: 'is-hard' }, P.problem)));
    const go = (part) => el('button', { type: 'button', className: 'dc-linkbtn', disabled: !partOf(part), onclick: () => ctx.setSelection([{ kind: kindOf(part), id: ownerOf(part) }]) }, nameOf(part));
    out.push(el('dl', { className: 'dc-props' }, ...[['part1', go(w.on[0])], ['part2', go(w.on[1])], ['place', tr('hweld.place.on', { part: ST.marks.partMark.get(w.at.part) || w.at.part, where: weldPlaceText(w) })], ['length', P?.weld ? fmt(Math.round(P.weld.length * 10) / 10) : tr('hweld.none')]]
      .flatMap(([k, v]) => [el('dt', { className: 'k' }, tr('hweld.f.' + k)), el('dd', { className: 'v' }, v)])));
    const whole = w.at.kind === 'edge' && w.at.edge >= 0 && partOf(w.at.part) ? placeOf(partOf(w.at.part), { ...w.at, from: 0, to: null }, memberOf(w.at.part)) : null;
    const range = whole && !whole.lost ? [...field(tr('hweld.f.from'), numIn(w.at.from, (v) => set({ at: { ...w.at, from: v } }), { id: 'dc-hw-from', min: Math.min(0, w.at.from) })), ...field(tr('hweld.f.to'), numIn(w.at.to ?? r3(whole.length), (v) => set({ at: { ...w.at, to: Math.abs(v - whole.length) < 0.5 ? null : v } }), { id: 'dc-hw-to', min: 1 }))] : [];
    out.push(el('div', { className: 'dc-props dc-block', dataset: { hweldFields: '' } }, el('p', { className: 'dc-sub' }, tr('hweld.block.weld')), ...fields({ ...w, sides: w.sides || 'near' }, set, oneSided(w.type, P)), ...range), ...(ST.welds?.handBlock(id) || []));
    out.push(el('p', { className: 'dc-note' }, tr('hweld.note')));
    out.push(el('div', { className: 'dc-actions' }, button('hweld.btn.again', () => placeAgain(id), '', { hweldAgain: '' }), button('app.btn.delete', () => ctx.deleteSelection(), ' btn-danger', { hweldDelete: '' })));
    return out;
  }

  /** The Welds tab: every weld put in by hand, those without a place too. */
  function list() {
    const all = ST.model.state.welds || [], bad = (w) => (placeIn(w.id)?.problem ? 1 : 0);
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('hweld.list.title', { n: all.length })), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { hweldAdd: '' }, onclick: () => ctx.setTool('handweld') }, tr('hweld.list.add')))];
    const row = (w) => { const why = placeIn(w.id)?.problem || ''; return el('li', { className: why ? 'is-hard' : '' }, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => { if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection([{ kind: 'weld', id: w.id }]); const at = anchor(w.id); if (at) ST.view?.focusPoint(at, 1500); } },
      tr('hweld.list.item', { id: weldName(w), type: tr('hweld.type.' + w.type), a: ST.marks.partMark.get(w.on[0]) || w.on[0], b: ST.marks.partMark.get(w.on[1]) || w.on[1] })), why ? ' ' + why : ''); };
    const lost = all.filter(bad), good = all.filter((w) => !bad(w)), most = 200;
    if (lost.length) out.push(el('ul', { className: 'dc-msgs', dataset: { hweldLost: '' } }, ...lost.slice(0, most).map(row)));
    if (good.length) out.push(el('ul', { className: 'dc-list', dataset: { hweldList: '' } }, ...good.slice(0, most).map(row)));
    if (Math.max(lost.length, good.length) > most) out.push(el('p', { className: 'dc-note' }, tr('free.list.more', { n: most, total: all.length })));
    return out;
  }
  /** Where the view goes for one: the middle of its line, or of a part that is still there. */
  function anchor(id) {
    const P = placeIn(id);
    if (P?.near) return pointAt(P.near, lengthOf(P.near) / 2);
    const p = record(id)?.on.map(partOf).find(Boolean);
    return p ? p.start.map((v, i) => (v + p.end[i]) / 2) : null;
  }
  /** Every part of it that is there is hidden by itself: its problem has no sign in the view then. */
  const away = (id) => { const off = ST.hidden.off, L = off ? (record(id)?.on || []).map(partOf).filter(Boolean) : []; return L.length > 0 && L.every((p) => off(pieceKey(p))); };
  const describe = (id) => { const w = record(id); return tr('hweld.ref', { id: weldName(w), type: tr('hweld.type.' + w.type), a: nameOf(w.on[0]), b: nameOf(w.on[1]) }); };
  /** The weld under a point of the view, unless steel is in front of it. hit: what the view found there (view3d.js pickRef). */
  function weldAt(l, hit) {
    if (!ST.model.state.welds?.length || ST.tool !== 'select') return null;
    const near = nearestLine(marks().filter((m) => m.id), l, 9);
    if (!near || (hit?.point && ST.view.depthOf(hit.point) < ST.view.depthOf(near.p) - (hit.ref?.kind === 'cover' ? 2 : 40))) return null;   // roof sheets lie close over the welds of the purlins
    return { kind: 'weld', id: near.c.id };
  }

  const name = (id) => weldName(record(id) || { id });
  return { toolStarted, name, options, props, list, describe, anchor, away, weldAt, back, redraw, record, say, placeAgain };
}
