/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-ui.js — sheets of roofs and walls on the screen: the faces that can be covered light up, clicks choose them, one button makes them all; and the panel, the openings, the grips of a surface that is there.
 * cover/place.js has what each click means; this asks, shows and edits. mountCover(ctx) is called once by start(), after mountGwall.
 *
 *   click(n)  hover(n)      a point for a surface drawn by points          options()      the right-hand panel of the tools: cover, coveropen, covercut, coverdrain
 *   key(e)                  Enter makes, Backspace takes the last point or face back; the arrows move the downspout that is picked → true when it was taken             back()   Escape → false when there is nothing to go back from
 *   how()                   what the tool waits for now, or ''             toolStarted(t)  started()  refreshed()          as in gwall-ui.js
 *   typed()                 is a point asked for (by points), so that one may be typed          free()       the plane of the first three points once they are there, for the points that follow
 *   picked(ref, key)        a click on a sheet or a trim: its data in the panel      show(p)        a problem: its surface, and the sheet or the trim it is about        showSheet({ id, key })   a mark of the lists: its first sheet, or its trim
 *   trims                   its edges and their trims (trim-ui.js)        sky    its skylight sheets (sky-ui.js)        drains    its gutters and downspouts (drain-ui.js)        drain()   the command for them: of the selected roof, or by clicking an eave
 *   props(w)  many(ids)     the panel of one surface, and of several together                     describe(id)   what the status line says of it
 *   grips                   of the one selected surface: its start line, its end laps and its downspouts
 *   decks                   steel deck (deck-ui.js)        deck()   the command for it        deckUnder(id)   the same for this slab
 *   newProfile()            the assistant for a new sheet profile, from a command too (shape-ui.js)
 *   problems()              for the Problems panel                         askGone(ids, { title, text, off })   surfaces whose steel or building is about to be deleted → 'cancel' | 'keep' | 'delete'; the words are of who asks for another reason
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { shapeOf, proposed, lapFor, measuresOf, countOf, spanFor, pitchGap, isBare } from './shapes.js';
import { coverName, shapeName, coverWhy, problemSays, problemKind, skySays, sumSays as sumText } from './cover-words.js';
import { shapesFor as shapesIn, gaugesOf as gaugesIn, perMetre as kgText } from './shape-pick.js';
import { mountSky } from './sky-ui.js';
import { mountShapeUi } from './shape-ui.js';
import { mountTrims } from './trim-ui.js';
import { mountDrains } from './drain-ui.js';
import { mountDecks } from './deck-ui.js';
import { unitsOf } from './unit-box.js';
import { lenText } from '../dim-style.js';
import { sub, mul, dot, norm } from '../geom.js';
import { pointAt, rulesOf, RANGE, LIMITS } from './cover-rec.js';
import { makeCover, placeNow, LAP } from './cover-build.js';
import { allFaces } from './faces.js';
import { facesIn, edgeOf, isPlain } from './body.js';
import { coverMarks, pieceId, movesIssued } from './marks.js';
import { faceKey, faceAt, taken, recordOf, planeThrough, recordByPoints, sumUp, openingFrom, startAt, jointsOf, moveJoint, cutLine, divide, byPoints, flat, reshape, unsaid } from './place.js';
import { skyAt } from './sky.js';

const OPENS = ['door', 'window', 'hole'], NEW = '+', EAVE = 50, r1 = (v) => Math.round(v * 10) / 10 + 0, ring = (P) => P.map((p, i) => [p, P[(i + 1) % P.length]]);

export function mountCover(ctx) {
  const { ST, opts, print, edit } = ctx;
  opts.cover = { how: 'face', shape: 'R101', wide: NaN, t: NaN, label: '', start: 'left', max: 12000, lap: LAP, eave: EAVE, ends: NaN, field: NaN, stitch: NaN, screw: '', stitchScrew: '', open: 'door' };
  let faces = null, facesOf = null, chosen = new Map(), over = null, pts = [], stood = null, trial = [];   // chosen: key → face · trial: those faces laid, as they would be made
  let piece = null, next = null, hand = null, first = null, mine = null, held = null, longest = NaN, unfolded = false, shown = '', deckNext = null;

  const profiles = mountShapeUi({ ST, print, edit, ask: ctx.ask, root: ctx.root, restoreFocus: ctx.restoreFocus, storage: ctx.storage, download: ctx.download, fileHost: ctx.fileHost, dims: ctx.dims });   // the profiles of sheets of one's own
  const trims = mountTrims(ctx, { rec: (x) => rec(x), preview: (L) => preview(L, [], true) });   // the bent pieces at their edges
  const drains = mountDrains(ctx, { rec: (x) => rec(x), preview: (L) => preview(L, [], true), words: (p) => words(p), mark: (x, k) => { piece = k ? { id: x, key: k } : null; layer()?.mark(piece?.id, piece?.key); ST.view?.drawOverlay?.(); } });   // the gutters and their downspouts
  const sky = mountSky(ctx, { set: (...a) => set(...a), draw: (id) => { O.open = 'skylight'; start('coveropen', id); } });   // and the sheets that let light through
  const decks = mountDecks(ctx, { rec: (x) => rec(x), madeOf: (x) => madeOf(x), set: (...a) => set(...a), moved: (...a) => moved(...a), again: () => again(), start: (...a) => start(...a), letLoose: (...a) => letLoose(...a), sheetNote: (...a) => sheetNote(...a), mark: (x, k) => { piece = k ? { id: x, key: k } : null; layer()?.mark(piece?.id, piece?.key); ST.view?.render?.(); }, piece: (x) => (piece?.id === x ? piece.key : null), said: (...a) => said(...a) });   // steel deck
  const O = opts.cover, S = () => ST.model.state, covers = () => S().covers || [], rec = (id) => covers().find((w) => w.id === id) || null, madeOf = (id) => ST.built?.covers?.get(id) || null, layer = () => ST.view?.coverLayer;
  const nf = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d }), tell = (text) => { print(text); ST.workspace?.refresh(); }, decking = () => ST.tool === 'coverdeck', laying = () => ST.tool === 'cover' || decking(), points = () => laying() && (decking() ? decks.O : O).how === 'points';
  const at3 = (plane, P, lift = 0) => { const { u, s } = plane, n = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; return P.map((p) => pointAt(plane, p).map((v, i) => v + n[i] * lift)); };

  /** The lines of the view are used by others too: only what was put there here is taken off. */
  function preview(lines, quads = [], mark = false) {
    const v = ST.view; if (!v) return; const k = lines?.length ? JSON.stringify([lines, quads[0], mark]) : ''; if (k === shown && (!k || v.preview === mine)) return;
    if (v.preview?.length && v.preview !== mine) { mine = null; shown = ''; return; }
    if (lines?.length) { v.preview = mine = lines; v.previewFill = { quads, mark }; } else { if (mine) v.previewFill = null; if (mine && v.preview === mine) v.preview = null; mine = null; }
    shown = k; v.drawOverlay();
  }
  const faceShown = (f) => preview([f.ring, ...f.holes].flatMap((P) => ring(at3(f.plane, P))), facesIn(f.ring, f.holes).map((Q) => at3(f.plane, Q)));

  // ---------------------------------------------------------------- the faces that can be covered
  const had = (f) => (decking() ? decks.taken(f) : taken(f, ST.built.covers?.values())), hadText = (f) => tr(f.on.slab ? 'cover.err.deck-has' : 'cover.taken');
  function offered() { if (decking()) return decks.faces(); if (facesOf !== ST.built) { facesOf = ST.built; faces = allFaces(S(), ST.built); } return faces; }
  function faceName(f) { const { gen, face } = f.on; return f.kind === 'deck' ? decks.nameOf(f) : !gen ? tr('cover.face.steel.' + f.kind, { n: f.on.steel.length }) : face[0] === 'S' ? tr('cover.face.S', { n: Number(face.slice(1)) }) : tr('cover.face.' + face); }
  function under(l) { const v = ST.view, ray = l && v?.ray(l); return ray ? faceAt(offered(), ray) : null; }
  function faceMove(l) {
    const g = under(l), k = g && faceKey(g.face), was = over; over = k; if (!g) { preview(null); if (was) tell(waits()); return; }
    faceShown(g.face); if (was === k) return; const id = had(g.face);
    tell(faceName(g.face) + '. ' + (id ? hadText(g.face) : tr(chosen.has(k) ? 'cover.click.off' : 'cover.click.on')));
  }
  function faceClick(hit, l) {
    const g = under(l); if (!g) { tell(tr((decking() ? 'deck' : 'cover') + (offered().length ? '.none.here' : '.none.at-all'))); return; }
    const k = faceKey(g.face), id = had(g.face); if (id) { tell(hadText(g.face)); return; }
    if (chosen.has(k)) chosen.delete(k); else { if (decking() && !chosen.size) decks.pick(g.face); chosen.set(k, g.face); } again();
  }

  // ---------------------------------------------------------------- what would be made
  function choices(kind) {
    const s = shapeOf(O.shape, S().coverShapes);
    return unsaid({ shape: O.shape, wide: s && !s.cover ? O.wide : null, t: O.t, label: s?.gauges ? O.label : null, start: O.start, max: O.max, lap: kind === 'roof' ? O.lap : null, over: { eave: kind === 'roof' ? O.eave : null }, fix: { ends: O.ends, field: O.field, stitch: O.stitch, screw: O.screw, stitchScrew: O.stitchScrew } }, s, kind);
  }
  const eye = () => { const v = ST.view, r = v && v.ray({ x: v.canvas.clientWidth / 2, y: v.canvas.clientHeight / 2, w: v.canvas.clientWidth, h: v.canvas.clientHeight }); return r ? r.o : null; };
  /** A wall by points looks to where one stood at its third point: turning the view later does not turn the wall. */
  const stand = () => (pts.length >= 3 && stood) || eye();
  /** Every face that was chosen, laid as it would be. */
  function lay() {
    const s = S(); trial = []; if (decking()) { trial = decks.lay(chosen, points() ? pts : null, stand()); layer()?.show(trial); return; }
    if (points()) { if (pts.length >= 3) { const r = recordByPoints(pts, stand(), {}); if (!r.why) { const m = makeCover(s, ST.built, { ...recordByPoints(pts, stand(), choices(r.kind)), id: 'new' }); if (m) trial.push(m); } } }
    else for (const [k, f] of chosen) trial.push(makeCover(s, ST.built, { ...recordOf(f, choices(f.kind)), id: k }, f));
    layer()?.show(trial);
  }
  function again(say = true) { lay(); ctx.renderProps(); if (points()) sketch(); if (say) tell(trial.length ? (decking() ? decks.sumText : sumText)(sumUp(trial)) : waits()); }
  function put() {
    if (decking()) { if (!trial.length) { tell(decks.why() || waits()); return; } if (decks.why()) { tell(decks.why()); return; } const sum = sumUp(trial), ids = decks.put(); if (!ids) return; drop(); decks.fresh(); ctx.setTool('select'); ctx.setSelection(ids.map((x) => ({ kind: 'cover', id: x }))); print(tr('deck.done', { n: ids.length }) + ' ' + decks.sumText(sum)); return; }
    const L = points() ? (pts.length >= 3 ? [recordByPoints(pts, stand(), choices(planeThrough(pts, stand()).kind))] : []) : [...chosen.values()].map((f) => recordOf(f, choices(f.kind)));
    if (!L.length) { tell(waits()); return; } if (L[0].why) { tell(why(L[0])); return; }
    const s = shapeOf(O.shape, S().coverShapes); if (s && !s.cover && !(O.wide > 0)) { tell(tr('cover.prob.wide')); return; }
    const sum = sumUp(trial), ids = edit(tr('cover.undo.add'), (tx) => L.map((w) => tx.addCover({ ...w, phase: ST.curPhase }))); if (!ids) return;
    drop(); ctx.setTool('select'); ctx.setSelection(ids.map((id) => ({ kind: 'cover', id }))); print(tr('cover.done', { n: ids.length }) + ' ' + sumText(sum));
  }
  const why = (r) => (['line', 'off', 'one'].includes(r.why) ? tr('cover.pts.' + r.why, r.vars) : coverWhy(r));

  // ---------------------------------------------------------------- by points
  function click(n) {
    if (!points()) return; const P = [...pts, [...n.p]], a = pts[0];
    if (pts.length >= 3 && Math.hypot(...a.map((v, i) => v - n.p[i])) < 1) { put(); return; }   // back on the first one: it is closed
    if (pts.some((p) => Math.hypot(...p.map((v, i) => v - n.p[i])) < 1)) { print(tr('app.place.same')); return; }
    if (P.length >= 3) { const r = planeThrough(P, stand()); if (r.why) { tell(why(r)); return; } }
    if (P.length === 3) stood = eye(); pts = P; again();
  }
  function sketch(to = null) {
    if (!points() || !pts.length) { preview(null); return; } let P = to ? [...pts, to] : pts; const r = P.length >= 3 ? planeThrough(P, stand()) : null; if (r?.why) P = pts;
    preview(P.length >= 3 ? ring(P) : P.length === 2 ? [P] : [[P[0], P[0]]], [], false);
  }
  const hover = (n) => { if (points()) sketch(n?.p || null); };
  const free = () => { if (!points() || pts.length < 3) return null; const r = planeThrough(pts, stand()); if (r.why) return null; const { o, u, s } = r.plane; return { o, n: [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], u, v: s }; };

  // ---------------------------------------------------------------- an opening by two corners, and dividing
  /** Where the surface begins, at its left and at its foot: a person measures from there, the record from the zero of its plane. */
  const corner = (m) => [0, 1].map((k) => Math.min(...m.ring.map((p) => p[k])));
  const inHandOf = (id0) => (id0 ? madeOf(id0) : null);
  const inHand = () => (hand && ['coveropen', 'covercut'].includes(ST.tool) ? madeOf(hand) : null);
  function on(l) { const m = inHand(), ray = m && l && ST.view.ray(l); if (!ray) return null; const g = faceAt([{ plane: m.plane, ring: edgeOf(m), holes: [] }], ray); return g && { m, ...g }; }
  /** The box between two corners; of a skylight sheet the sheets and the supports it means. */
  function boxOf(m, a, b, tells = true) { const q = openingFrom(m, a, b); if (q.why || O.open !== 'skylight') return q; return skyAt(m, q) || { why: tells ? 'light' : 'fit', vars: {} }; }
  function openMove(l) {
    const g = on(l); if (!g) { preview(null); return; } if (!first) { preview(null); return; }
    const q = boxOf(g.m, first, g.p, false); if (q.why) { preview(null); return; } const P = [[q.u, q.s], [q.u + q.w, q.s], [q.u + q.w, q.s + q.h], [q.u, q.s + q.h]], L = at3(g.m.plane, P, 5); preview(ring(L), [L], true); print(tr('cover.open.size', { w: nf(q.w), h: nf(q.h) }));
  }
  function openClick(hit, l) {
    const g = on(l); if (!g) { tell(tr(inHand() ? 'cover.open.off' : 'cover.err.gone')); return; }
    if (!first) { first = g.p; ctx.renderProps(); tell(waits()); return; }
    const q = boxOf(g.m, first, g.p); if (q.why) { tell(q.why === 'light' ? tr('sky.none.here') : why(q)); return; } const w = rec(hand);
    if (set(w, { open: [...(w.open || []), { kind: O.open, ...q }] }, 'cover.undo.open') === null) return; first = null; preview(null); ctx.renderProps(); tell((O.open === 'skylight' ? tr('sky.put.done', { n: 1 }) + ' ' + tr('sky.step') : tr('cover.open.done')) + ' ' + waits());
  }
  function cutMove(l) { const g = on(l), u = g && cutLine(g.m, g.u); if (!g || u === null) { preview(null); return; } const v = edgeOf(g.m).map((p) => p[1]), L = at3(g.m.plane, [[u - 15, Math.min(...v)], [u + 15, Math.min(...v)], [u + 15, Math.max(...v)], [u - 15, Math.max(...v)]], 40); preview(ring(L), [L], true); }
  function cutClick(hit, l) {
    const g = on(l), id = hand; if (!g) { tell(tr(inHand() ? 'cover.open.off' : 'cover.err.gone')); return; } const r = divide(g.m, g.u); if (r.why) { tell(why(r)); return; }
    const w = rec(id), other = edit(tr('cover.undo.divide'), (tx) => { tx.editCover(id, now(w, r.patch)); return tx.addCover({ ...r.more, phase: w.phase }); }); if (!other) return;
    ctx.setTool('select'); ctx.setSelection([id, other].map((x) => ({ kind: 'cover', id: x }))); print(tr('cover.divided'));
  }
  const start = (tool, id) => { next = id; ctx.setTool(tool); };

  // ---------------------------------------------------------------- a gutter for the edge that is clicked
  const edgeUnder = (l) => { const ray = l && ST.view?.ray(l); return ray ? drains.near(ray) : null; }, edgeText = (r) => tr('drain.edge.' + r.use) + ', ' + coverName(rec(r.id), covers()) + '. ' + tr('drain.click.' + (r.on === 'trim' ? 'open' : 'put'));
  function drainMove(l) { const r = edgeUnder(l), k = r ? r.id + '/' + r.edge + '/' + r.n : null, was = over; over = k; preview(r ? [[r.a, r.b]] : null, [], true); if (k !== was) tell(r ? edgeText(r) : waits()); }
  function drainClick(hit, l) { const r = edgeUnder(l); if (!r) { tell(tr('drain.click.none')); return; } drains.begin(r); }
  function drain() {
    const m = ST.sel?.kind === 'cover' && !ST.multi?.length ? madeOf(ST.sel.id) : null; if (m?.kind === 'roof' && !m.lost) { if (ST.tool !== 'select') ctx.setTool('select'); drains.unfold(); return; }
    if (![...(ST.built?.covers?.values() || [])].some((q) => q.kind === 'roof' && !q.lost)) { print(tr('drain.no-roof', { menu: tr('cover.menu') })); return; } ctx.setTool('coverdrain');
  }

  /** The command Steel deck, and the button of a slab. */
  function deck(ids = null) { const L = decks.begin(ids); if (!L) return; deckNext = L; ctx.setTool('coverdeck'); document.getElementById?.('dc-dk-shape')?.scrollIntoView?.({ block: 'center' }); }

  // ---------------------------------------------------------------- the tools
  function waits() {
    if (ST.tool === 'coveropen') return tr(first ? 'cover.open.second' : 'app.tool.how.coveropen'); if (ST.tool === 'covercut' || ST.tool === 'coverdrain') return tr('app.tool.how.' + ST.tool);
    if (points()) return decking() && decks.why() || tr(pts.length < 3 ? 'cover.pts.' + (pts.length + 1) : 'cover.pts.more'); if (decking()) return decks.why() || tr(chosen.size ? 'deck.more' : offered().length ? 'app.tool.how.coverdeck' : 'deck.none.at-all'); return tr(chosen.size ? 'cover.more' : offered().length ? 'app.tool.how.cover' : 'cover.none.at-all');
  }
  const how = () => (['cover', 'coverdeck', 'coveropen', 'covercut', 'coverdrain'].includes(ST.tool) ? waits() : '');
  function drop() { chosen.clear(); pts = []; trial = []; over = null; first = null; preview(null); layer()?.show([]); }
  function picks() { const v = ST.view; if (v) v.partPick = laying() && !points() ? { click: faceClick, move: faceMove } : ST.tool === 'coveropen' ? { click: openClick, move: openMove } : ST.tool === 'covercut' ? { click: cutClick, move: cutMove } : ST.tool === 'coverdrain' ? { click: drainClick, move: drainMove } : null; }
  function toolStarted(t) {
    if (chosen.size || pts.length || trial.length || first || mine) drop(); hand = ['coveropen', 'covercut'].includes(t) ? next : null; next = null; first = null;
    if (['cover', 'coverdeck', 'coveropen', 'covercut', 'coverdrain'].includes(t)) { if (t === 'coverdeck') { decks.fresh(); for (const x of deckNext || []) { const q = decks.keyOf(x); if (q) { if (!chosen.size) decks.pick(q[1]); chosen.set(...q); } } deckNext = null; if (chosen.size) lay(); } picks(); if (t === 'cover' && !shapeOf(O.shape, S().coverShapes)) O.shape = 'R101'; if (hand) ST.view?.setSelection([{ kind: 'cover', id: hand }]); if (t === 'coveropen' && ((O.open === 'door' && rec(hand)?.kind === 'roof') || !sky.kinds(inHandOf(hand), OPENS).includes(O.open))) O.open = 'hole'; }   // a roof has no doors, a deck no skylight sheets
  }
  const started = () => tell(waits());
  function setHow(to) { (decking() ? decks.O : O).how = to; drop(); picks(); ST.view?.updateHover(); ctx.renderProps(); tell(waits()); }
  function stepBack() { if (points()) pts.pop(); else { const k = [...chosen.keys()].at(-1); chosen.delete(k); } again(); }
  function key(e) {
    if (ST.tool === 'select' && piece?.key.startsWith('d.') && ['ArrowLeft', 'ArrowRight', 'Escape'].includes(e.key) && !e.target?.closest?.('input, select, textarea')) { e.preventDefault(); const { id: x, key: k } = piece; if (e.key !== 'Escape') return drains.step(x, k, e.key === 'ArrowLeft' ? -drains.STEP : drains.STEP); piece = null; drains.pick(x, null); layer()?.mark(null); ctx.renderProps(); return true; }   // a downspout goes along its gutter; Esc lets it go
    if (!laying() || !(chosen.size || pts.length)) return false;
    if (e.key === 'Backspace') { e.preventDefault(); stepBack(); return true; }
    if (e.key !== 'Enter' || e.target?.closest?.('button, summary, a, input, select, textarea')) return false; e.preventDefault(); put(); return true;
  }
  const endChain = () => { if (!points() || !pts.length) return false; put(); return true; };
  function back() {
    if (laying() && (chosen.size || pts.length)) { drop(); if (decking()) decks.fresh(); ctx.renderProps(); tell(tr('app.place.cancelled')); return true; }
    if (ST.tool === 'coveropen' && first) { first = null; preview(null); ctx.renderProps(); tell(waits()); return true; }
    if (ST.tool === 'coverdrain') { ctx.setTool('select'); print(tr('edit.pick.cancel')); return true; }
    if (!['coveropen', 'covercut'].includes(ST.tool)) return false; const id = hand; ctx.setTool('select'); if (rec(id)) ctx.setSelection([{ kind: 'cover', id }]); print(tr('edit.pick.cancel')); return true;
  }
  function refreshed() {
    shown = ''; if (held && !heldNow()) held = null;
    if (laying() && (chosen.size || pts.length)) { const now = new Map(offered().map((f) => [faceKey(f), f])); for (const k of [...chosen.keys()]) if (now.has(k) && !had(now.get(k))) chosen.set(k, now.get(k)); else chosen.delete(k); lay(); }
    if (['coveropen', 'covercut'].includes(ST.tool) && !rec(hand)) { ctx.setTool('select'); print(tr('cover.err.gone')); }
    if (piece && !madeOf(piece.id)?.laid.pieces.some((p) => p.key === piece.key) && !trims.find(madeOf(piece.id), piece.key) && !drains.find(madeOf(piece.id), piece.key) && !decks.stops.find(madeOf(piece.id), piece.key)) piece = null;
  }

  // ---------------------------------------------------------------- the panel of the tools
  const LONG = new Set(['wide', 't', 'max', 'lap', 'eave', 'ridge', 'left', 'right', 'step', 'stitch', 'pitch', 'depth', 'top', 'base', 'coil']), F = (k, input) => ctx.field(LONG.has(k) ? tr('cover.f.mm', { what: tr('cover.f.' + k) }) : tr('cover.f.' + k), input), id = (k) => ({ id: 'dc-cv-' + k });
  const shapesFor = () => shapesIn(S().coverShapes);
  function useShape(key) { if (O.shape !== key) O.label = ''; O.shape = key; const s = shapeOf(key, S().coverShapes), p = proposed(s); O.lap = p.follows && lapFor(s, null) !== null ? NaN : p.lap ?? LAP; if (p.max) O.max = longest = p.max; else if (O.max === longest) O.max = 12000; if (p.follows) O.stitch = p.fix.stitch ?? NaN; O.ends = p.fix.ends ?? NaN; O.field = p.fix.field ?? NaN; O.screw = p.fix.screw ?? ''; O.stitchScrew = p.fix.stitchScrew ?? ''; if (!s.cover) O.wide = s.covers?.[0] ?? NaN; }
  const opened = (d) => { d.addEventListener('toggle', () => { unfolded = d.open; }); return d; };
  const go = (label, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: { [data]: '' }, onclick }, tr(label));
  function options() {
    const note = (text, hard) => el('p', { className: 'dc-note' + (hard ? ' is-hard' : '') }, text);
    if (ST.tool === 'covercut' || ST.tool === 'coverdrain') return [note(tr('app.tool.how.' + ST.tool)), ...(ST.tool === 'coverdrain' ? [note(tr('drain.proposal'))] : [])];
    if (ST.tool === 'coveropen') return [el('div', { className: 'dc-props' }, ...ctx.field(tr('rc.draw.kind'), ctx.selectIn(sky.kinds(inHand(), OPENS).map((k) => [k, tr('cover.v.open.' + k)]), O.open, (v) => { O.open = v; ctx.renderProps(); }, id('open')))), note(waits()), ...(O.open === 'skylight' ? [note(tr('sky.draw.how'))] : [])];
    if (decking()) return decks.options({ trial, chosen, points: points(), put, lay: put, back: chosen.size || pts.length ? stepBack : null, setHow });
    const set = (k) => (v) => { O[k] = v; again(); }, s = shapeOf(O.shape, S().coverShapes), seam = s?.form === 'seam', roof = points() ? trial[0]?.kind !== 'wall' : ![...chosen.values()].length || [...chosen.values()].some((f) => f.kind === 'roof');
    const how = el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr('cover.how') }, ...['face', 'points'].map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(O.how === k), dataset: { cvHow: k }, onclick: () => setHow(k) }, tr('cover.how.' + k))));
    const main = el('div', { className: 'dc-props' }, ...F('shape', ctx.selectIn([...shapesFor(), [NEW, tr('cover.shape.new')]], O.shape, (v) => { if (v === NEW) { ctx.renderProps(); newShape(); return; } useShape(v); again(); }, id('shape'))),
      ...(s && !s.cover ? F('wide', ctx.numIn(O.wide, set('wide'), { ...id('wide'), min: RANGE.wide[0], max: RANGE.wide[1], empty: true })) : []),
      ...(s?.gauges ? F('gauge', ctx.selectIn(gaugesOf(s), O.label, (v) => { O.label = v; O.t = NaN; again(); }, id('label'))) : []), ...(s?.gauges && O.label ? [] : F('t', ctx.numIn(O.t, set('t'), { ...id('t'), min: RANGE.t[0], max: RANGE.t[1], empty: true }))),
      ...F('start', ctx.selectIn(['left', 'right'].map((k) => [k, tr('cover.v.start.' + k)]), O.start, set('start'), id('start'))), ...F('max', ctx.numIn(O.max, set('max'), { ...id('max'), min: RANGE.max[0], max: RANGE.max[1] })));
    const more = opened(el('details', { className: 'dc-bg-more', open: unfolded, dataset: { cvMore: '' } }, el('summary', {}, tr('cover.lapfix')), el('div', { className: 'dc-props' }, ...(roof ? [...(seam ? [] : F('lap', ctx.numIn(O.lap, set('lap'), { ...id('lap'), min: 0, max: RANGE.lap[1], empty: !!s?.laps }))), ...F('eave', ctx.numIn(O.eave, set('eave'), { ...id('eave'), min: RANGE.over[0], max: RANGE.over[1] }))] : []),
      ...(seam ? [] : [...F('fix.ends', ctx.numIn(O.ends, set('ends'), { ...id('ends'), ...count })), ...F('fix.field', ctx.numIn(O.field, set('field'), { ...id('field'), ...count })), ...F('stitch', ctx.numIn(O.stitch, set('stitch'), { ...id('stitch'), min: RANGE.stitch[0], max: RANGE.stitch[1], empty: true }))]), ...[...(isBare(s) ? [] : ['screw']), ...(seam ? [] : ['stitchScrew'])].flatMap((k) => F(k, ctx.textIn(O[k], set(k), { ...id(k), max: 60 }))))));
    const out = [how, main, ...shapeData(s, { t: O.t, label: s?.gauges ? O.label : undefined }), shapeActs(O.shape), more];
    out.push(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-plot btn-sm-dc', disabled: !trial.length, dataset: { cvPut: '' }, onclick: put }, tr('cover.put')), ...(chosen.size || pts.length ? [go('cover.back', 'cvBack', stepBack)] : [])));   // over the numbers: it stays where it is while they grow
    if (trial.length) out.push(sums(trial), ...said(trial)); if (covers().length) out.push(note(tr('trim.where'))); out.push(note(tr('cover.note')));
    return out;
  }
  const count = { min: RANGE.count[0], max: RANGE.count[1], empty: true };
  /** The gauges a shape has a table of, with their thickness, or their weight when that is all that is given. */
  const perMetre = (kg) => kgText(kg, ctx.dims()), gaugesOf = (s, had = '') => gaugesIn(s, had, ctx.dims());
  const kept = (key) => { if (ST.tool === 'cover' && shapesFor().some(([k]) => k === key)) { useShape(key); again(false); } else ctx.renderProps(); };
  /** What the shape says of itself, in one line: how many ribs or waves its cover holds, its side lap, its seam and clips, and how far apart its supplier lets the supports be. With sizes nobody gave there is none. */
  function shapeData(s, w = {}) {
    if (!s?.cover) return []; const U = unitsOf(ctx.dims()), long = (v) => (U.ft ? U.len(v) : tr('cover.mm', { v: nf(v, 1) })), n = countOf(s), m = s.form === 'seam' || s.rough ? null : measuresOf(s), span = spanFor(s, w), C = s.clips, lapped = s.lapped !== undefined || s.sideLap !== undefined, side = !lapped ? null : s.sideLap ?? m?.lap ?? null, g = Number.isFinite(w.t) ? null : s.gauges?.find((q) => q.label === w.label && q.t === undefined), gap = pitchGap(s);
    const L = [Number.isInteger(n) ? tr('cover.data.' + (s.form === 'wave' ? 'wave' : 'rib'), { n, p: long(s.cover / n) }) : '', gap && (gap.differs || gap.by === 'pitch') ? tr('cover.data.said.' + gap.by, { n: gap.n, p: long(gap.pitch), m: long(gap.made), c: long(gap.cover) }) : '', side === null ? '' : tr('cover.data.side', { d: long(side) }), s.form === 'seam' ? tr(s.seam === 'snap' ? 'cover.data.seam.snap' : 'cover.data.seam', { a: s.seam }) : '', isBare(s) ? tr('cover.data.theirs') : C ? tr('cover.sum.k.clips') + ': ' + tr('cover.sp.in.clips', { n: C.n, kind: tr('cover.v.clips.kind.' + C.kind) }) + ', ' + tr('cover.sp.in.clipscrews', { n: C.screws }) + '.' : '', span ? tr('cover.data.span', { d: long(span) }) : '', g ? tr('cover.data.no-t', { label: g.label, kg: perMetre(g.kg) }) : ''].filter(Boolean);
    return L.length ? [el('p', { className: 'dc-note', dataset: { cvData: '' } }, L.join(' '))] : [];
  }
  /** The assistant for a new profile (shape-ui.js): in the tool it is the shape in use when it is made. */
  const newShape = () => profiles.open({ done: kept });
  /** What can be done with the shape that is chosen: one of the project is changed and deleted too. */
  function shapeActs(key, there = false) {
    const mine = (S().coverShapes || []).some((q) => q.id === key); if (there && !mine) return el('span', {}); return el('div', { className: 'dc-actions', dataset: { cvShapeActs: '' } }, ...(mine ? [go('cover.sp.edit', 'cvShapeEdit', () => profiles.open({ id: key, done: kept }))] : []), ...(there ? [] : [go('cover.sp.copy', 'cvShapeCopy', () => profiles.copy(key, kept))]),
      ...(mine && !there ? [go('cover.sp.delete', 'cvShapeOff', async () => { if (!(await profiles.remove(key))) return; if (O.shape === key) useShape('R101'); if (ST.tool === 'cover') again(false); })] : []), ...(there ? [] : [go('cover.sp.list', 'cvShapeList', () => profiles.list())]));
  }

  // ---------------------------------------------------------------- numbers and problems, as they are said
  function sums(list) {
    const q = sumUp(list), dl = el('dl', { className: 'dc-props', dataset: { cvSums: '' } }), row = (k, v) => dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v' }, v)), slope = list.length === 1 ? list[0].slope : null;
    if (list.length > 1) row('cover.sum.k.faces', String(list.length)); row('cover.sum.k.n', String(q.n)); const lit = list.reduce((t, m) => t + (m.sky?.n || 0), 0); if (lit) row('sky.of', String(lit)); row('cover.sum.k.longest', tr('cover.mm', { v: nf(q.longest) })); row('cover.sum.k.metres', tr('cover.m', { v: nf(q.metres, 1) }));
    row('cover.sum.k.weight', q.weight === null ? tr('cover.none') : tr('cover.kg', { v: nf(q.weight, 1) })); if (slope !== null) row('cover.sum.k.slope', tr('cover.pct', { v: nf(slope, 1) }));
    const every = list.map((m) => m.fix).filter(Boolean), f = every.filter((x) => !x.theirs), screws = (k) => (f.some((x) => !x[k]) ? null : f.reduce((t, x) => t + x[k].n, 0)), n = screws('support'), m = screws('side'), seamed = f.filter((x) => 'clips' in x); if (seamed.length) row('cover.sum.k.clips', seamed.some((x) => !x.clips) ? tr('cover.none') : nf(seamed.reduce((t, x) => t + x.clips.n, 0)));
    if (seamed.length && seamed.length === f.length) row('cover.sum.k.clipscrews', n === null ? tr('cover.none') : nf(n)); else if (f.length) { row('cover.sum.k.screws', n === null ? tr('cover.none') : nf(n)); row('cover.sum.k.stitch', m === null ? tr('cover.none') : nf(m)); }
    if (every.length > f.length) row('cover.sum.k.theirs', tr('cover.sum.theirs')); return dl;
  }
  const words = (p) => unitsOf(ctx.dims()).run(() => problemSays(p, covers(), nameOf)), nameOf = (x) => { const m = S().members.find((q) => q.id === x); return S().rc?.elements.some((e) => e.id === x) ? decks.slabName(x) : !m ? '' : ST.marks?.partMark?.get(x) || m.profile || ''; };   // what a gutter runs into is said by its mark, or its profile
  /** The problems of these surfaces, each kind once, with how many sheets; then what is only good to know. */
  function said(list, link = false) {
    const by = new Map(); for (const p of sumUp(list).problems) { const k = p.id + '|' + problemKind(p), q = by.get(k); if (q) q.n++; else by.set(k, { ...p, n: 1 }); }
    const out = [...by.values()].slice(0, 12).map((p) => el('p', { className: 'dc-note is-hard', dataset: { cvProb: p.why } }, words(p) + (p.n > 1 ? ' ' + tr('cover.prob.times', { n: p.n }) : ''), ...(link && p.key ? [' ', el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => show(p) }, tr('cover.prob.show'))] : []), ...(link ? decks.fixes(p) : [])));
    const site = list.reduce((t, m) => t + m.laid.pieces.filter((p) => !isPlain(p)).length, 0), note = (k, v) => out.push(el('p', { className: 'dc-note' }, tr(k, v))); if (site) note('cover.site', { n: site }); if (list.some((m) => m.shape?.rough)) note('cover.rough'); if (list.some((m) => m.sky)) { note('sky.step'); const q = sumUp(list); if (q.noSky && q.weight !== null) out.push(el('p', { className: 'dc-note' }, skySays(q.noSkyIn?.map((x) => coverName(rec(x), covers()))))); } return out;
  }

  // ---------------------------------------------------------------- one surface
  /** With where it stands now, so that it stays there when its host goes. */
  function now(w, patch) { const at = w.on ? placeNow(S(), ST.built, { ...w, ...Object.fromEntries(Object.entries(patch).filter(([k]) => k === 'outline')) }) : null; return at ? { ...patch, was: at } : patch; }
  function set(w, patch, label = 'cover.undo.edit') { const r = edit(tr(label), (tx) => tx.editCover(w.id, now(w, patch))); if (r !== null) print(tr('cover.changed')); return r; }
  /** go(), after a question when a new start line would give other numbers to the sheets of a drawing that was issued. */
  function moved(ids, patch, go) {
    if (!('start' in patch) || !ids.some((x) => movesIssued(S(), x))) { go(); return; } const model = ST.model, v = model.version;
    void ctx.ask({ title: tr('cover.issued.title'), text: tr('cover.issued.text'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.issued.go'), 'btn-plot']] }).then((k) => { if (k === 'go' && ST.model === model && model.version === v) go(); else { ctx.renderProps(); ST.view?.drawOverlay(); } });
  }
  const markOf = (m, p) => coverMarks(S(), ST.built).of.get(pieceId(m, p)) || '', sheetText = (m, p) => tr('cover.sheet.mark', { m: markOf(m, p) }) + ' ' + tr('cover.sheet', { key: p.key, l: nf(p.order), w: nf(p.wide, 1) });
  const given = (v) => (Number.isNaN(v) || v === '' ? null : v), asked = (to) => (typeof to === 'function' ? to : () => to);   // what is asked for may depend on the surface
  /** The settings that several may share. `list`: one or more; a value they do not share is empty. */
  function fields(list, put) {
    const [w] = list, same = (f) => { const v = list.map(f); return v.every((x) => x === v[0]) ? v[0] : undefined; }, many = list.length > 1, blank = [['', tr('cover.varies')]], num = (k, f, patch, o) => F(k, ctx.numIn(same(f) ?? NaN, (v) => { if (Number.isNaN(v) && (many || !o.empty)) { ctx.renderProps(); return; } put(patch(given(v))); }, { ...id('w-' + k.replace('.', '-')), ...o, empty: true })), R = (x) => rulesOf(x, shapeOf(x.shape, S().coverShapes), madeOf(x.id)?.slope ?? null), G = (x) => madeOf(x.id)?.given || x.fix || {};
    const pick = (k, opts0, f, patch, none = false) => { const v = same(f); return F(k, ctx.selectIn(v === undefined ? [...blank, ...opts0] : opts0, v ?? '', (x) => { if (x !== '' || none) put(patch(x)); }, id('w-' + k))); }, st = same((x) => (typeof x.start === 'number' ? 'at' : x.start || 'left')), roof = list.every((x) => x.kind === 'roof'), nowide = list.some((x) => !shapeOf(x.shape, S().coverShapes)?.cover), shapes = shapesFor(); if (!shapes.some(([k]) => k === w.shape)) shapes.push([w.shape, shapeName(w.shape, S().coverShapes)]);
    const size = (k) => ({ min: RANGE[k][0], max: RANGE[k][1] }), one = same((x) => x.shape) !== undefined ? shapeOf(w.shape, S().coverShapes) : null, gauged = one?.gauges ? one : null, seam = list.every((x) => shapeOf(x.shape, S().coverShapes)?.form === 'seam'), bare = list.every((x) => isBare(shapeOf(x.shape, S().coverShapes)));   // one with a table of gauges: the thickness is chosen by its gauge, or typed
    return [el('div', { className: 'dc-props' }, ...pick('shape', shapes, (x) => x.shape, (v) => (x) => reshape(x, v, S().coverShapes)), ...(nowide ? num('wide', (x) => x.wide, (v) => ({ wide: v }), { ...size('wide'), empty: true }) : []), ...(gauged && same((x) => x.label) && list.every((x) => x.t === undefined) ? [] : num('t', (x) => x.t, (v) => (x) => ({ t: v, ...(v !== null && shapeOf(x.shape, S().coverShapes)?.gauges ? { label: null } : {}), ...(x.kg !== undefined && x.t !== undefined && x.t !== v ? { kg: null } : {}) }), { ...size('t'), empty: true })),
      ...(gauged ? pick('gauge', gaugesOf(gauged, w.label), (x) => x.label || '', (v) => ({ label: v || null, t: null, kg: null }), true) : many ? [] : [...F('label', ctx.textIn(w.label || '', (v) => put({ label: v || null }), { ...id('w-label'), max: 12 }))]),
      ...pick('start', [...['left', 'right', 'middle'].map((k) => [k, tr('cover.v.start.' + k)]), ...(st === 'at' ? [['at', tr('cover.v.start.at', { u: many || !madeOf(w.id) ? '…' : nf(w.start - corner(madeOf(w.id))[0]) })]] : [])], () => st, (v) => (v === 'at' ? {} : { start: v, way: null, joints: null })), ...num('max', (x) => R(x).max, (v) => ({ max: v, joints: null }), { ...size('max'), empty: list.every((x) => shapeOf(x.shape, S().coverShapes)?.maxLen) })),
    opened(el('details', { className: 'dc-bg-more', open: unfolded, dataset: { cvMore: '' } }, el('summary', {}, tr('cover.lapfix')), el('div', { className: 'dc-props' },
      ...(seam ? [] : num('lap', (x) => R(x).lap, (v) => ({ lap: v }), { ...size('lap'), empty: list.every((x) => shapeOf(x.shape, S().coverShapes)?.laps) })), ...num('eave', (x) => x.over?.eave ?? 0, (v) => ({ over: { eave: v } }), size('over')), ...(roof ? num('ridge', (x) => x.over?.ridge ?? 0, (v) => ({ over: { ridge: v } }), size('over')) : []), ...num('left', (x) => x.over?.left ?? 0, (v) => ({ over: { left: v } }), size('over')), ...num('right', (x) => x.over?.right ?? 0, (v) => ({ over: { right: v } }), size('over')),
      ...pick('last', ['cut', 'lap'].map((k) => [k, tr('cover.v.last.' + k)]), (x) => x.last || 'cut', (v) => ({ last: v })), ...num('step', (x) => R(x).step, (v) => ({ step: v }), size('step')),
      ...(seam ? [] : [...num('fix.ends', (x) => G(x).ends, (v) => ({ fix: { ends: v } }), count), ...num('fix.field', (x) => G(x).field, (v) => ({ fix: { field: v } }), count), ...num('stitch', (x) => G(x).stitch, (v) => ({ fix: { stitch: v } }), { ...size('stitch'), empty: true })]), ...[...(bare ? [] : ['screw']), ...(seam ? [] : ['stitchScrew'])].flatMap((k) => F(k, ctx.textIn(same((x) => G(x)[k]) || '', (v) => put({ fix: { [k]: v.trim() || null } }), { ...id('w-' + k), max: 60 }))), ...num('kg', (x) => x.kg, (v) => ({ kg: v }), { ...size('kg'), empty: true }))))];
  }
  function props(w) {
    if (w.kind === 'deck') return decks.props(w);
    const m = madeOf(w.id); if (piece && piece.id !== w.id) piece = null; if (!m) return [el('p', { className: 'dc-note' }, tr('cover.err.place'))];
    const put = (to) => { const patch = asked(to)(w); if (Object.keys(patch).length) moved([w.id], patch, () => set(w, patch)); }, p = piece && m.laid.pieces.find((q) => q.key === piece.key), out = [sums([m]), ...said([m], true)];
    if (p) out.push(sheetNote(m, p));
    out.push(el('p', { className: 'dc-note', dataset: { cvOn: '' } }, tr(w.on?.gen ? 'cover.on.gen' : w.on?.steel ? 'cover.on.steel' : w.on?.slab ? 'cover.on.slab' : 'cover.on.none', { gen: w.on?.gen || '' })),
      el('div', { className: 'dc-props' }, ...ctx.field(tr('app.f.name'), ctx.textIn(w.name || '', (v) => put({ name: v || null }), { ...id('w-name'), max: LIMITS.name })), ...F('finish', ctx.textIn(w.finish || '', (v) => put({ finish: v || null }), { ...id('w-finish'), max: 40 })), ...F('colour', ctx.textIn(w.colour || '', (v) => put({ colour: v || null }), { ...id('w-colour'), max: 40 }))), ...fields([w], put), ...shapeData(m.shape, w), shapeActs(w.shape, true),
      el('div', { className: 'dc-actions' }, ...(w.joints ? [go('cover.joints.back', 'cvJoints', () => put({ joints: null }))] : []), ...(m.laid.columns > 1 ? [go('cover.divide', 'cvDivide', () => start('covercut', w.id))] : []), ...(w.on ? [go('cover.points', 'cvPoints', () => letLoose(w, m))] : [])),
      el('h4', { className: 'dc-sub' }, tr('rc.open.title', { n: (w.open || []).filter((o) => o.kind !== 'skylight').length })), ...(w.open || []).map((o, i) => (o.kind === 'skylight' ? null : opening(w, o, i, put, m))).filter(Boolean), el('div', { className: 'dc-actions' }, go('rc.open.add', 'cvOpen', () => { if (O.open === 'skylight') O.open = 'hole'; start('coveropen', w.id); })), ...sky.section(w, m, { put, row: (o, i) => opening(w, o, i, put, m) }), ...trims.section(w, m), ...drains.section(w, m),
      el('div', { className: 'dc-props dc-block' }, ...ctx.phaseField([{ kind: 'cover', id: w.id }], w.phase || 1)), el('div', { className: 'dc-actions' }, go('app.btn.delete', 'cvDelete', () => ctx.deleteSelection(), 'btn-line btn-danger')), ...ctx.xfBlock([{ kind: 'cover', id: w.id }]), el('p', { className: 'dc-note' }, tr('cover.note')));
    return out;
  }
  function sheetNote(m, p) {
    const cut = p.wide < m.shape.cover - 0.5, L = [sheetText(m, p)]; if (cut) L.push(tr('cover.sheet.ripped')); if (p.kind === 'lap') L.push(tr('cover.sheet.lapped', { d: nf(p.back) })); if (!isPlain(p)) L.push(tr('cover.sheet.site'));
    const each = p.sky ? m.sky.metre : m.metre, kg = each === null ? null : p.order / 1000 * each; if (p.sky) L.push(tr('sky.is') + ' ' + tr('sky.step')); L.push(kg === null ? tr(p.sky ? 'sky.noweight' : 'cover.sum.noweight') : tr('cover.sum.weight', { kg: nf(kg, 1) })); return el('p', { className: 'dc-note', dataset: { cvSheet: p.key } }, L.join(' '));
  }
  function opening(w, o, i, put, m) {
    const [left, foot] = corner(m), to = (patch) => { let q = { ...o, ...patch }; if (q.kind === 'skylight') { const at = sky.snap(m, q); if (!at) { ctx.renderProps(); return; } q = { ...q, ...at }; } put({ open: w.open.map((x, j) => (j === i ? q : x)) }); }, N = (k, label, size) => { const from = k === 'u' ? left : k === 's' ? foot : 0; return ctx.field(tr(label), ctx.numIn(r1(o[k] - from), (v) => { if (Number.isNaN(v)) ctx.renderProps(); else to({ [k]: v + from }); }, { ...id('op' + i + '-' + k), ...(size ? { min: RANGE.size[0], max: RANGE.size[1] } : {}) })); };
    return el('details', { className: 'dc-bg-more', dataset: { cvOpening: String(i) } }, el('summary', {}, tr(o.kind === 'skylight' ? 'sky.line' : 'gwall.open.row', { n: i + 1, kind: tr('cover.v.open.' + o.kind), w: r1(o.w), h: r1(o.h) })), el('div', { className: 'dc-props' }, ...ctx.field(tr('rc.draw.kind'), ctx.selectIn([...new Set([...sky.kinds(m, OPENS), o.kind])].map((k) => [k, tr('cover.v.open.' + k)]), o.kind, (v) => to({ kind: v }), id('op' + i + '-kind'))), ...N('u', 'cover.open.u'), ...N('s', 'cover.open.s'), ...N('w', 'rc.open.wall.w', true), ...N('h', 'rc.open.wall.h', true)),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'dc-linkbtn', dataset: { cvOpenOff: String(i) }, onclick: () => { const l = w.open.filter((_, j) => j !== i); set(w, { open: l.length ? l : null }, 'cover.undo.open'); } }, tr('rc.open.remove'))));
  }
  function letLoose(w, m) {
    const x = byPoints(w, m); if (!x) { print(tr('cover.err.place')); return; } if (edit(tr('cover.undo.points'), (tx) => tx.editCover(w.id, { ...x, on: null, was: null })) !== null) print(tr('cover.points.done'));
  }
  /** The form lets its steel go: the sheets stay where they are, on that same steel. In the edit of the caller. */
  function loosen(tx, ids) { for (const id of ids) { const m = madeOf(id), x = m && byPoints(m.w, m); if (x) tx.editCover(id, { ...x, on: null, was: null }); } }
  function many(ids) {
    const list = ids.map(rec).filter(Boolean), made = ids.map(madeOf).filter(Boolean); if (list.length < 2) return []; if (list.every((w) => w.kind === 'deck')) return decks.many(list);
    const put = (to) => { const patch = asked(to); if (Object.keys(patch(list[0])).length) moved(ids, patch(list[0]), () => { if (edit(tr('cover.undo.edit'), (tx) => { for (const w of list) tx.editCover(w.id, now(w, patch(w))); }) !== null) print(tr('cover.changed.many', { n: list.length })); }); };
    return [el('h4', { className: 'dc-sub' }, tr('cover.names')), sums(made), ...said(made), ...fields(list, put)];
  }
  function describe(id0) { const w = rec(id0), m = w && madeOf(id0); return !w ? '' : coverName(w, covers()) + ', ' + shapeName(w.shape, S().coverShapes) + (m ? '. ' + (m.lost ? tr('cover.prob.lost') : sumText(sumUp([m]))) : '.'); }

  function picked(ref, k) { piece = ref?.kind === 'cover' && k && ST.sel?.kind === 'cover' && ST.sel.id === ref.id ? { id: ref.id, key: k } : null; layer()?.mark(piece?.id, piece?.key); if (!piece) drains.pick(null, null); { const m = piece && madeOf(piece.id), q = m && decks.stops.find(m, piece.key); if (q) { decks.stops.show(q.key); ctx.renderProps(); print(coverName(m.w, covers()) + '. ' + decks.stops.says(m, q)); return; } } if (piece) { trims.pick(piece.id, piece.key); drains.pick(piece.id, piece.key); ctx.renderProps(); const m = madeOf(piece.id), p = m?.laid.pieces.find((q) => q.key === piece.key), b = trims.find(m, piece.key), q = drains.find(m, piece.key); if (q) { drains.reveal(); print(coverName(m.w, covers()) + '. ' + drains.says(m, q) + (q.d ? ' ' + tr('drain.move.how', { d: unitsOf(ctx.dims()).run(() => lenText(drains.STEP)) }) : '')); } if (b) { trims.reveal(); print(coverName(m.w, covers()) + '. ' + trims.says(m, b)); } if (p) print(coverName(m.w, covers()) + '. ' + sheetText(m, p)); } }
  function show(p, text = words(p)) {
    const m = madeOf(p.id); if (!m) return; if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection([{ kind: 'cover', id: p.id }]); print(text); if (!p.key) return; { const q = decks.stops.find(m, p.key); if (q) { decks.stops.show(q.key); piece = { id: p.id, key: q.key }; layer()?.mark(p.id, q.key); ctx.renderProps(); ST.view?.focusPoint(q.a.map((v, i) => (v + q.b[i]) / 2), Math.max(4000, q.len)); return; } } const wet = drains.pick(p.id, p.key), q0 = drains.find(m, p.key); if (wet) { piece = q0 ? { id: p.id, key: q0.d ? q0.d.key : q0.g.key } : null; layer()?.mark(p.id, piece?.key); ctx.renderProps(); drains.reveal(); if (q0) ST.view?.focusPoint(drains.at(q0), q0.d ? Math.max(4000, q0.d.H || 0) : Math.max(4000, q0.g.len)); return; }
    const at = trims.pick(p.id, p.key), b = trims.find(m, p.key); piece = at && !b ? null : { id: p.id, key: p.key }; layer()?.mark(p.id, piece?.key); ctx.renderProps();
    if (at) { trims.reveal(); if (b) ST.view?.focusPoint(b.a.map((v, i) => (v + b.b[i]) / 2), Math.max(4000, b.len)); return; }   // one whose edge is gone has only its line in the panel
    const q = m.laid.pieces.find((x) => x.key === p.key); if (q) ST.view?.focusPoint(pointAt(m.plane, [(q.u0 + q.u1) / 2, (q.s0 + q.s1) / 2]), Math.max(4000, q.len));
  }
  function showSheet({ id: id0, key: k }) { const m = madeOf(id0), p = m?.laid.pieces.find((q) => q.key === k), b = trims.find(m, k), w = drains.find(m, k), e = decks.stops.find(m, k); if (e) { show({ id: id0, key: k }, coverName(m.w, covers()) + '. ' + decks.stops.says(m, e)); return; } if (w) show({ id: id0, key: k }, coverName(m.w, covers()) + '. ' + drains.says(m, w)); if (b) show({ id: id0, key: b.key }, coverName(m.w, covers()) + '. ' + trims.says(m, b)); if (p) show({ id: id0, key: k }, coverName(m.w, covers()) + '. ' + sheetText(m, p)); }
  /** One for each kind of problem of a surface: its first sheet, and how many. */
  function problems() {
    const out = []; for (const m of ST.built?.covers?.values() || []) {
      const by = new Map(), name = coverName(m.w, covers()); for (const p of m.problems) { const k = problemKind(p), q = by.get(k); if (q) q.n++; else by.set(k, { ...p, n: 1 }); }
      for (const p of by.values()) out.push({ id: 'cover:' + m.id + ':' + p.why + ':' + (p.key || '') + (p.why === 'deck-in' || p.why === 'deck-gap' ? ':' + p.vars.d : ''), code: 'cover.' + p.why, severity: ['reach', 'longest', 'bare', 'lost', 'shape', 'check', 'what', 'half', 'seam', 'trim-shape', 'trim-legs', 'trim-many', 'gut-gone', 'gut-twice', 'gut-hit', 'gut-side', 'gut-many', 'gut-miss', 'gut-short', 'gut-cover', 'down-hit', 'down-out', 'down-roof', 'down-joint', 'down-off', 'down-none', 'deck-in', 'deck-gap', 'deck-tilt', 'deck-bare', 'deck-off', 'deck-out', 'deck-bear', 'deck-thin', 'deck-deep', 'deck-pattern', 'stop-thin', 'stop-leg', 'stop-deck'].includes(p.why) && !p.note ? 'error' : 'warning', text: name + ': ' + words(p) + (p.n > 1 ? ' ' + tr('cover.prob.times', { n: p.n }) : ''), about: [{ kind: 'cover', id: m.id, label: name }], source: { kind: 'check', name: 'detailcraft.cover' } });
    } return out;
  }
  const showProblem = (p) => { const [, id0, w, k, d] = String(p.id).split(':'), m = madeOf(id0), q = m?.problems.find((x) => x.why === w && (x.key || '') === k && (d === undefined || String(x.vars.d) === d)) || m?.problems.find((x) => x.why === w); if (q) show({ ...q, id: id0 }); return !!q; };

  // ---------------------------------------------------------------- grips
  const heldNow = () => { const m = held && madeOf(held.g.id); return m && held.model === ST.model && JSON.stringify(m.w) === held.was ? m : null; };
  const strip = (m, a, b, c, d) => at3(m.plane, [[a, c], [b, c], [b, d], [a, d]], 40);
  function dragged(m, g, p) {
    if (g.part === 'down') { const q = drains.find(m, g.key); if (!q?.d) return null; const [lo, hi] = drains.room(m, q.g), near = drains.near10(q.g, drains.alongOf(q.g, p)), u = Math.max(lo, Math.min(hi, near)), a = q.d.pipe.a / 2, low = Math.min(...q.d.legs.map((l) => l.b[2]), g.p[2] - 1000), [A, B] = [u - a, u + a].map((v) => drains.gripAt(q.g, v)); return { u, loop: [A, B, [B[0], B[1], low], [A[0], A[1], low]], text: tr('drain.from', { d: unitsOf(ctx.dims()).run(() => lenText(drains.from(q.g, u))) }) }; }
    const [u, s] = flat(m.plane, p); if (g.part === 'start') { const patch = startAt(m, u); return { patch, loop: strip(m, patch.start - 15, patch.start + 15, g.s0, g.s1), text: tr('cover.v.start.at', { u: nf(patch.start - corner(m)[0]) }) }; } const r = moveJoint(m, g.j, s); return r && { patch: r.patch, loop: strip(m, g.u0, g.u1, r.s - Math.max(20, m.rules.lap / 2), r.s + Math.max(20, m.rules.lap / 2)), text: tr('cover.joint.at', { s: nf(r.s - corner(m)[1]) }) }; }
  const grips = {
    list() {
      if (ST.tool !== 'select' || ST.multi.length || ST.sel?.kind !== 'cover') return []; const m = madeOf(ST.sel.id), w = m?.w; if (!m || !m.laid.pieces.length || ST.view?.hiddenPhases?.has(w.phase || 1) || ST.hidden?.off?.('cover:' + w.id)) return [];
      const E = edgeOf(m), span = (k) => { const v = E.map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; }, [a, b] = span(0), [c, d] = span(1), u = typeof w.start === 'number' ? Math.min(b, Math.max(a, w.start)) : w.start === 'right' ? b : w.start === 'middle' ? (a + b) / 2 : a, n = at3({ ...m.plane, o: [0, 0, 0] }, [[0, 0]], 1)[0], put = (g, q) => ({ cv: true, id: w.id, n, p: at3(m.plane, [q], 40)[0], ...g });
      const dir = ST.view?.ray?.({ x: 1, y: 1, w: 2, h: 2 })?.d || [0, 1, 0], wet = (m.gutters || []).flatMap((g) => g.downs.filter((d) => d.legs.length).map((d) => { const l = norm(sub(g.b, g.a)), across = sub(dir, mul(l, dot(dir, l))), n1 = Math.hypot(...across) > 0.05 ? norm(across) : [0, 0, 1]; return { cv: true, id: w.id, n: n1, p: drains.gripAt(g, d.u), part: 'down', key: d.key }; })).slice(0, 40);   // moved in the plane through the gutter that one sees best
      return [...wet, put({ part: 'start', s0: c, s1: d, key: 'start' }, [u, c + (d - c) * 0.08]), ...jointsOf(m, piece?.id === w.id ? piece.key : null).slice(0, 40).map((j, i) => { const cols = m.laid.pieces.filter((q) => j.cols.includes(q.col)); return put({ part: 'joint', j, key: 'j' + i, u0: Math.min(...cols.map((q) => q.u0)), u1: Math.max(...cols.map((q) => q.u1)) }, [j.u, j.s]); })];
    },
    begin(g) { const m = madeOf(g.id); held = m ? { model: ST.model, g, was: JSON.stringify(m.w), p: null } : null; },
    move(g, p) { const m = heldNow(); if (!m) { print(tr('drag.cancel')); return null; } held.p = p; const r = dragged(m, g, p); if (!r) return null; print(r.text); return r.loop; },
    end(g) {
      const m = heldNow(), p = held?.p; held = null; if (!m) { print(tr('drag.cancel')); return; } const r = p && dragged(m, g, p); if (!r) return; if (g.part === 'down') { if (!drains.moveTo(m.id, g.key, r.u)) ST.view?.drawOverlay(); return; } const trial1 = makeCover(S(), ST.built, { ...m.w, ...r.patch }, m.w.on ? { plane: m.plane, ring: m.ring, holes: [], edges: null } : undefined);
      if (trial1?.problems.some((q) => q.why === 'joint-off')) { print(tr('cover.joint.no')); ST.view?.drawOverlay(); return; } const patch = g.part === 'start' ? { ...r.patch, joints: null } : r.patch; moved([m.id], patch, () => { set(m.w, patch, g.part === 'start' ? 'cover.undo.start' : 'cover.undo.joint'); print(r.text); });
    },
    cancel() { if (held?.p) print(tr('drag.cancel')); held = null; },
  };

  // ---------------------------------------------------------------- its host is deleted
  async function askGone(ids, { title = tr('cover.gone.title'), text = tr('cover.gone.text', { n: ids.length }), off = tr('cover.gone.delete') } = {}) {
    if (!ids.length) return 'keep';
    return ctx.ask({ title, text, buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['keep', tr('cover.gone.keep'), 'btn-line'], ['delete', off, 'btn-line btn-danger']] });
  }
  /** Surfaces whose whole host is among these pieces, or was made by this form. */
  const standOn = (refs) => { const gone = new Set(refs.filter((r) => r.kind === 'member').map((r) => r.id)), out = new Set(refs.filter((r) => r.kind === 'cover').map((r) => r.id)), left = new Set(S().members.filter((m) => !gone.has(m.id)).map((m) => String(m.gen || '').split(':')[0])); return !gone.size ? [] : covers().filter((w) => !out.has(w.id) && (w.on?.gen ? !left.has(w.on.gen) : w.on?.steel ? w.on.steel.every((x) => gone.has(x)) : false)).map((w) => w.id); };
  const onGen = (g) => covers().filter((w) => w.on?.gen === g).map((w) => w.id);

  return { newProfile: newShape, profiles, trims, sky, drains, drain, decks, deck, deckUnder: (x) => deck([x]), click, hover, options, how, key, endChain, back, toolStarted, started, refreshed, grips, props, many, describe, picked, show, showSheet, showProblem, problems, askGone, standOn, onGen, loosen, typed: points, free, start, inHand: () => (inHand() ? [{ kind: 'cover', id: hand }] : null), get trial() { return trial; }, get chosen() { return [...chosen.keys()]; }, get faces() { return offered(); } };
}
