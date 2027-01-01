/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/deck-ui.js — steel deck on the screen: the command Steel deck, by clicking slabs, the steel of a roof or points, and the panel of a deck that is there. cover-ui.js has the clicks, the trial, the grips and the undo; this says what
 * can be clicked, what would be laid and what is asked. mountDecks(ctx, hooks) is called once by mountCover.
 *
 *   hooks: { rec, madeOf, set, moved, again, start, letLoose, sheetNote, piece, sums: (list) → the numbers of sumUp, said, mark(id, key) }      those of cover-ui.js
 *   O                      what the tool has in hand: how ('face' | 'points'), rec: the record without its place, turn: quarter turns more than proposed, dir and depth typed by a person
 *   faces()                what can be clicked: each slab, and the roofs that stand on steel        taken(face) → the id of the deck it has, or null        nameOf(face)
 *   lay(faces: Map key → face, pts, eye) → [made]        what would be made, one after the other, so that the second goes on from the line of the first. why() → the sentence for what was refused, or ''
 *   put(pts) → [ids] | null        in one undo: the slabs in their new depth, then the decks        options({ trial, more, put, back, setHow }) → the panel of the tool
 *   props(w)  many(list)   the panel of one deck, and of several        fixes(p) → the buttons that mend a problem, for the line of that problem
 *   stops                  the edges of the slab and their pour stops (stop-ui.js)
 *   begin()                the command: with slabs selected it goes on from them; of one that has a deck, that deck is opened        under(id)  the button of the panel of a slab        has(id) → the deck of this slab, or null
 *
 * Under a slab nothing of the slab is written down in the deck: its level, outline and openings stay the slab's. When its depth is changed here the underside stays where it is, on the beams.
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { lenText, dimStyle } from '../dim-style.js';
import { readNum } from '../numtext.js';
import { SHAPES, shapeOf, shapeWith } from './shapes.js';
import { decksFor } from './shape-pick.js';
import { newSvg } from './shape-ask.js';
import { coverName, shapeName, coverWhy, spanText, fastenerText, sumSays, FASTENERS } from './cover-words.js';
import { unitsOf } from './unit-box.js';
import { rulesOf, patchCover, checkCover, holesOf, LIMITS } from './cover-rec.js';
import { makeCover, wasOf } from './cover-build.js';
import { allFaces } from './faces.js';
import { deckFaces } from './deck-steps.js';
import { faceKey, taken as takenIn, recordByPoints, reshape, flat, sumUp } from './place.js';
import { DECK, TREATS, PATTERNS, patternOk, slabFace, wasUnder, dirOf, treatOf, lowOf, turned, startOf, startFor, lineUp, shareOut, placeOfDeck, alikeDecks, offLine } from './deck.js';
import { deckFor, proposeDir, seatFor, decksTogether } from './deck-supports.js';
import { decksUnder, slabPieces } from './deck-volume.js';
import { volumeOf } from '../rc/volume.js';
import { barOf } from '../rc-detail.js';
import { mountStopUi } from './stop-ui.js';

const FIRST = Object.freeze({ shape: 'C3', label: '22', t: 0.749 }), THICK = [80, 3000], LIFT = 20, YD3 = 0.764554857984, r1 = (v) => Math.round(v * 10) / 10 + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0, isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), least = (P, k) => Math.min(...P.map((p) => p[k]));
const ROOFS = ['B', 'N'], DEEP = ['over', 'fix', 'deck'], flatOne = (m) => Math.abs(m.plane.u[2]) < 0.005 && Math.abs(m.plane.s[2]) < 0.005;
/** A quarter turn to the left: what was (a, b) is (b, -a), and each edge has the name of the one it comes to. */
const quarter = (P) => P.map(([a, b]) => [b, -a]), overTurned = (o) => (o ? { over: { eave: o.right ?? null, ridge: o.left ?? null, left: o.eave ?? null, right: o.ridge ?? null } } : {}), openTurned = (l) => (l ? { open: l.map((o) => ({ ...o, u: o.s, s: -(o.u + o.w), w: o.h, h: o.w })) } : {});
const merged = (w, patch) => { const n = { ...w }; for (const [k, v] of Object.entries(patch)) { if (DEEP.includes(k) && isObj(v)) { const q = Object.fromEntries(Object.entries({ ...w[k], ...v }).filter(([, x]) => x !== null)); if (Object.keys(q).length) n[k] = q; else delete n[k]; } else if (v === null || v === undefined) delete n[k]; else n[k] = v; } return n; };

export function mountDecks(ctx, { rec, madeOf, set, moved, again, start, letLoose, sheetNote, piece, said, mark = () => {} }) {
  const { ST, opts, print, edit } = ctx, O = opts.deck = { how: 'face', rec: { ...FIRST }, turn: 0, dir: null, depth: null }, S = () => ST.model.state, covers = () => S().covers || [], own = () => S().coverShapes, slabs = () => (S().rc?.elements || []).filter((e) => e.kind === 'slab'), slabOf = (id) => slabs().find((e) => e.id === id) || null;
  let open = new Set(), about = '', refused = '', wrong = null, typed = null, hop = 0, last = [], bad = '', later = null, shadow = null, other = {}, chose = false, want = [];
  const U = () => unitsOf(ctx.dims()), say = (fn) => U().run(fn), span = (v) => say(() => spanText(v)), nf = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d }), volume = (mm3) => say(() => (dimStyle().units === 'ftin' ? nf(mm3 / 1e9 / YD3, 2) + ' yd³' : nf(mm3 / 1e9, 2) + ' m³')), id = (k) => ({ id: 'dc-dk-' + k }), shapeIn = (w) => shapeWith(shapeOf(w.shape, own()), w.wide);
  const note = (text, hard = false, data = {}) => el('p', { className: 'dc-note' + (hard ? ' is-hard' : ''), dataset: data }, text), go = (label, data, onclick, o = {}) => el('button', { type: 'button', className: (o.cls || 'btn-line') + ' btn-sm-dc', dataset: { [data]: o.v ?? '' }, disabled: !!o.off, onclick }, tr(label));
  const title = (k, long) => (long ? tr('cover.f.mm', { what: tr(k) }) : tr(k)), F = (k, input, long = false) => ctx.field(title(k, long), input), has = (slab) => covers().find((w) => w.kind === 'deck' && w.on?.slab === slab)?.id || null;
  const slabName = (x) => ST.rcb?.labels?.get(x) || tr('rc.kind.slab') + ' ' + (slabs().findIndex((e) => e.id === x) + 1);
  /** An edit whose refusal is also said in the panel, beside what was typed. */
  function change(label, fn) { let why = ''; const r = edit(tr(label), (tx) => { try { return fn(tx); } catch (e) { why = e.message || String(e); throw e; } }); refused = r === null ? why : ''; wrong = why ? typed : null; if (why) ctx.renderProps(); return r; }
  /** What cannot be taken is said in the panel, and the box it was typed in still has it: only what is put right is laid. */
  const refuse = (text, box = typed) => { refused = text; wrong = box; print(text); ctx.renderProps(); }, clear = () => { refused = ''; wrong = null; };
  const readWhy = (v) => { const r = readNum(v); return r.ok ? '' : tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }); };
  document.addEventListener?.('keydown', (e) => { hop = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0; }, true);
  /** A box whose change draws the panel again. What was typed is taken and not put back; who left it with Tab is in the next one. */
  function taking(make, name) {
    let i = null; const take = (fn) => (x) => { typed = { id: i?.id, text: i?.value ?? '' }; later = i; const to = hop, k = i?.id; hop = 0; try { fn(x); } finally { typed = null; } if (to) setTimeout(() => stepTo(k, wrong?.id === k ? 0 : to), 0); }; i = make(take);
    i.addEventListener?.('change', () => { if (name && i.getAttribute?.('aria-invalid') === 'true' && readWhy(i.value)) { refuse(tr(name) + ': ' + readWhy(i.value), { id: i.id, text: i.value }); if (hop) { hop = 0; setTimeout(() => stepTo(i.id, 0), 0); } } }); if (wrong?.id && wrong.id === i.id) { i.value = wrong.text; i.setAttribute?.('aria-invalid', 'true'); } return i;
  }
  const panelNow = () => last[0]?.parentElement || last[0]?.parentNode || null;
  function stepTo(k, to) {
    const P = panelNow(), a = P?.ownerDocument?.activeElement; if (!P || (a && a !== P.ownerDocument.body && a.isConnected && a.id !== k)) return;
    const L = [...P.querySelectorAll('input, select, button, summary')].filter((b) => !b.disabled && (!b.getClientRects || b.getClientRects().length)), at = L.findIndex((b) => b.id === k); if (at >= 0) L[at + to]?.focus();
  }

  // ---------------------------------------------------------------- what can be clicked
  let list = null, from = null;
  function faces() { if (from !== ST.built) { from = ST.built; list = [...slabs().map((e) => slabTop(e)), ...roofs().map((f) => ({ ...f, kind: 'deck' }))]; } return list; }
  /** The roofs on steel, and those whose beams step up with the slope: of two that share their steel the one with more of it. */
  function roofs() { const in1 = (a, b) => a.on.steel && b.on.steel && a.on.steel.every((x) => b.on.steel.includes(x)), L = allFaces(S(), ST.built).filter((f) => f.kind === 'roof'), P = deckFaces(ST.built).map((f) => ({ ...f, on: { steel: f.steel } })).filter((f) => !L.some((q) => in1(f, q))); return [...L.filter((f) => !P.some((q) => in1(f, q))), ...P]; }
  /** The top of the slab is what one sees and clicks; its deck is under it. */
  const slabTop = (e) => { const f = slabFace(e, { deck: { dir: 0 } }); return { ...f, plane: { ...f.plane, o: [0, 0, e.z] } }; };
  const taken = (f) => (f.on.slab ? has(f.on.slab) : takenIn(f, ST.built.covers?.values())), nameOf = (f) => (f.on.slab ? slabName(f.on.slab) : f.on.gen ? tr('cover.face.S', { n: Number(f.on.face.slice(1)) || 1 }) : tr('cover.face.steel.roof', { n: f.on.steel.length }));
  const kindOf = (f) => (f.on.slab ? 'slab' : 'roof');

  // ---------------------------------------------------------------- what would be made
  const dirFor = (e) => turned((O.dir ?? proposeDir(ST.built, e).dir) + 90 * O.turn), deepOf = (e) => (O.depth === null || O.depth === e.t ? e : { ...e, t: O.depth, z: r3(e.z - e.t + O.depth) });
  function ready(w) { const r = checkCover(w), no = r.ok ? patchCover(r.w, { deck: w.deck || {}, ...(w.ends ? { ends: w.ends } : {}) }, own()) : r; if (!no.ok) { bad ||= say(() => coverWhy(no)); return null; } if (!shapeOf(w.shape, own())?.cover && !(w.wide > 0)) bad ||= tr('cover.prob.wide'); return r.w; }
  function recordOf(f, s) {
    if (!f.on.slab) return { ...O.rec, kind: 'deck', on: f.on, was: wasOf(f) }; const e = s.rc.elements.find((q) => q.id === f.on.slab); return e ? deckFor(s, ST.built, e.id, { ...O.rec, dir: dirFor(slabOf(e.id)) }) : null;
  }
  function pointed(pts, eye) {
    if (pts.length < 3) return null; const r = recordByPoints(pts, eye, {}); if (r.why) { bad = tr('cover.pts.' + r.why, r.vars); return null; } if (r.kind !== 'roof') { bad = tr('deck.pts.wall'); return null; }
    let w = { ...O.rec, kind: 'deck', plane: r.plane, outline: r.outline }; if (O.turn % 4 && Math.abs(r.plane.u[2]) < 0.005 && Math.abs(r.plane.s[2]) < 0.005) for (let k = 0; k < O.turn % 4; k++) w = { ...w, plane: { o: w.plane.o, u: w.plane.s, s: w.plane.u.map((v) => -v + 0) }, outline: quarter(w.outline) }; return w;
  }
  function lay(chosen, pts, eye) {
    bad = ''; const was = S(); shadow = was; want = []; const out = [];
    if (pts) { const w = pointed(pts, eye), r = w && ready(w), m = r && makeCover(was, ST.built, { ...r, id: 'new' }); if (m) { want.push({ w }); out.push(m); } return out; }
    const deep = new Map([...chosen.values()].filter((f) => f.on.slab).map((f) => [f.on.slab, deepOf(slabOf(f.on.slab))])); if ([...deep.values()].some((e) => e !== slabOf(e.id))) shadow = { ...was, rc: { ...was.rc, elements: was.rc.elements.map((e) => deep.get(e.id) || e) } };
    for (const [k, f] of chosen) { const w = recordOf(f, shadow), r = w && ready(w); if (!r) continue; const m = makeCover(shadow, ST.built, { ...r, id: k }, f.on.slab ? undefined : f); if (!m) continue; want.push({ w, slab: f.on.slab ? deep.get(f.on.slab) : null }); out.push(m); shadow = { ...shadow, covers: [...(shadow.covers || []), { ...r, id: k }] }; }
    const L = decksTogether(new Map([...(ST.built.covers || []), ...out.map((m) => [m.id, m])]), shadow); return out.map((m) => L.get(m.id) || m);
  }
  function put() {
    const L = want; if (bad || !L.length) return null;
    return change('deck.undo.add', (tx) => L.map(({ w, slab }) => { const e = slab && slabOf(slab.id); if (e && slab !== e) tx.updateRc(e.id, { t: slab.t, z: slab.z }); return tx.addCover({ ...w, ...(slab ? { was: wasUnder(slab, w) } : {}), phase: slab ? e.phase || 1 : ST.curPhase }); }));
  }
  /** Under a slab one begins with a deck for slabs, on a roof with a roof deck, until a person chose. */
  function pick(f) { if (chose) return; const shape = f.on.slab ? 'C3' : 'B'; if (O.rec.shape !== shape) O.rec = { ...O.rec, shape, ...gaugeOf(shape, '22') }; }
  /** The gauges of a shape with the thickness that its papers print, if they do. One of the project has a table of its own, and then the thickness is not kept beside the name. */
  const tableOf = (s) => (s?.gauges ? s.gauges.map((g) => ({ label: g.label, t: g.t })) : (s?.labels || []).map((label) => ({ label, t: s.sheets?.find((q) => q.label === label)?.t })));
  function gaugeOf(key, label) { const s = shapeOf(key, own()), g = tableOf(s).find((q) => q.label === label); return g ? { label, t: s.gauges ? null : g.t ?? null } : { label: null }; }
  /** A new one begins with the shape and the gauge of the last, if they are in this project, and with nothing else of it. */
  function fresh() { const { shape, label, t, wide } = O.rec; O.rec = shapeOf(shape, own()) ? Object.fromEntries(Object.entries({ shape, label, t, wide }).filter(([, v]) => v !== undefined && v !== null)) : { ...FIRST }; O.turn = 0; O.dir = null; O.depth = null; other = {}; clear(); bad = ''; }

  // ---------------------------------------------------------------- the boxes: of the trial and of decks that are there alike
  const shapesFor = (slab) => decksFor(own(), slab);
  function num(k, label, v, onSet, o = {}) { return F(label, taking((take) => ctx.numIn(v ?? NaN, take((x) => onSet(Number.isNaN(x) ? null : x)), { ...id(k), empty: true }), label), o.long !== false); }
  const words = (k, v, onSet, max) => taking((take) => ctx.textIn(v, take(onSet), { ...id(k), max }));
  const arrow = (s) => { const a = Math.atan2(s[1], s[0]) * -180 / Math.PI, g = newSvg('dc-dk-arrow', ''); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, 'data-dk-arrow': String(Math.round(-a)) })) g.setAttribute(k, v); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); for (const [k, v] of Object.entries({ d: 'M2 12h20M7 7l-5 5 5 5M17 7l5 5-5 5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, transform: `rotate(${r1(a)} 12 12)` })) p.setAttribute(k, v); g.append(p); return g; };
  const same = (l, f) => { const v = l.map(f), a = JSON.stringify(v[0] ?? null); return v.every((x) => JSON.stringify(x ?? null) === a) ? v[0] : undefined; };
  const pickOne = (k, label, choices, v, onSet, mixed = false) => F(label, ctx.selectIn(mixed ? [['?', tr('cover.varies')], ...choices] : choices, mixed ? '?' : v ?? '', (x) => { if (x !== '?') onSet(x); }, id(k)));
  /** Shape and gauge. l: the records, put: (patch | (w) → patch). */
  function sheet(l, put, slab) {
    const [w] = l, shape = same(l, (x) => x.shape), s = shape && shapeIn(w), shapes = shapesFor(slab); if (shape && !shapes.some(([k]) => k === shape)) shapes.push([shape, shapeName(shape, own())]); const table = tableOf(s), gauged = !!s?.gauges, label = same(l, (x) => x.label || ''), at = table.find((g) => g.label === label), said = at && at.t !== undefined && l.every((x) => x.t === undefined ? gauged : Math.abs(x.t - at.t) < 0.0005), list = [['', tr('cover.none')], ...table.map((g) => [g.label, g.t === undefined ? g.label : tr('cover.gauge.pick', { label: g.label, t: U().ft ? U().len(g.t) : tr('cover.mm', { v: nf(g.t, 3) }) })]), ...(label && !at ? [[label, label]] : [])];
    return [...pickOne('shape', 'cover.f.shape', shapes, shape, (v) => { chose = true; put((x) => { const q = reshape({ ...x, kind: 'deck' }, v, own()), keep = patternOk(x.deck?.pattern, shapeOf(v, own())); return { ...q, ...(x.label ? gaugeOf(v, x.label) : {}), deck: { ...q.deck, ...(x.deck?.pattern && !keep ? { pattern: null } : {}) }, ...(!shapeOf(v, own())?.cover ? { wide: shapeOf(v, own())?.covers?.[0] ?? null } : {}) }; }); }, shape === undefined),
      ...(s && !shapeOf(shape, own()).cover ? num('wide', 'cover.f.wide', same(l, (x) => x.wide), (v) => put({ wide: v }), { empty: true }) : []),
      ...(table.length ? pickOne('gauge', 'cover.f.gauge', list, label, (v) => put({ ...(v ? gaugeOf(shape, v) : { label: null }), kg: null }), label === undefined) : []), ...(said ? [] : num('t', 'cover.f.t', same(l, (x) => x.t), (v) => put((x) => ({ t: v, ...(v !== null && gauged ? { label: null } : {}), ...(x.kg !== undefined && x.t !== undefined ? { kg: null } : {}) })), { empty: true }))];
  }
  /** What is asked for beside the shape, because nothing that is public gives it. */
  const lowBox = (w, put, slab) => { const s = shapeIn(w); return slab && s && s.low === undefined && Object.hasOwn(SHAPES, s.key ?? '') ? [...num('low', 'cover.f.low', w.deck?.low, (v) => put({ deck: { low: v } }), { empty: true })] : []; };
  const shapeNotes = (w, slab) => { const s = shapeIn(w); return [...(slab && s && ROOFS.includes(s.key) ? [note(tr('deck.roof-shape'), false, { dkRoof: '' })] : []), ...(slab && s && lowOf(w, s) === null ? [note(tr('deck.low.why'), false, { dkLow: '' })] : [])]; };
  const fold = (k, v, inside) => { const d = el('details', { className: 'dc-bg-more', open: open.has(k), dataset: { dkFold: k } }, el('summary', {}, tr('deck.fold', { what: tr('deck.fold.' + k), v })), ...inside); d.addEventListener('toggle', () => { if (d.open) open.add(k); else open.delete(k); }); return d; }, props = (...rows) => el('div', { className: 'dc-props' }, ...rows);
  function fixing(l, put, m = null) {
    const [w] = l, d = (f) => same(l, (x) => f(x.deck || {})), s = same(l, (x) => x.shape) ? shapeIn(w) : null, pattern = d((q) => (q.places ? '#' : q.pattern || '')), ready = (PATTERNS[s?.key] || []).filter((p) => patternOk(p, s)), typed = other.pattern || pattern === '#';
    const kind = (k) => { const v = d((q) => q[k] || ''), known = v !== undefined && ['', ...FASTENERS[k]].includes(v), free = other[k] || (v !== undefined && !known); return [...pickOne(k, 'cover.f.' + k, [['', tr('cover.none')], ...FASTENERS[k].map((q) => [q, fastenerText(q)]), ['#', tr('deck.fix.other')]], free ? '#' : v, (x) => { other[k] = x === '#'; if (x === '#') { ctx.renderProps(); return; } put({ deck: { [k]: x || null } }); }, v === undefined && !free), ...(free ? F('deck.fix.which', words(k + '-other', known ? '' : v || '', (x) => { other[k] = false; put({ deck: { [k]: x.trim() || null } }); }, 60)) : [])]; };
    const places = d((q) => q.places), write = (v) => say(() => (dimStyle().units === 'ftin' ? lenText(v) : String(r1(v)))), example = s?.cover ? [0, 1, 2, 3].map((k) => s.cover * k / 3) : [0, 300, 600, 900];
    const inside = [props(...kind('support'), ...pickOne('pattern', 'cover.f.pattern', [['', tr('cover.none')], ...ready.map((p) => [p, p]), ['#', tr('deck.pattern.own')]], typed ? '#' : pattern, (v) => { other.pattern = v === '#'; if (v === '#') { ctx.renderProps(); return; } put({ deck: { pattern: v || null, places: null } }); }, pattern === undefined && !typed),
      ...(typed ? F('cover.f.places', words('places', (places || []).map(write).join(U().ft ? '; ' : ' '), (v) => { const q = v.trim() ? placesFrom(v) : null; if (q?.some((x) => !Number.isFinite(x))) { refuse(say(() => coverWhy({ why: 'deck-places', vars: { max: s?.cover || 0 } }))); return; } other.pattern = !!q; put({ deck: { places: q, ...(q ? {} : { pattern: null }) } }); }, 300)) : []),
      ...kind('side'), ...num('sideEvery', 'cover.f.sideEvery', d((q) => q.sideEvery), (v) => put({ deck: { sideEvery: v } }), { empty: true })), ...(typed ? [note(tr(U().ft ? 'deck.places.how.ft' : 'deck.places.how', { list: example.map(write).join(U().ft ? '; ' : ' ') }))] : []), ...(m?.along?.length && m.fix?.support ? [note(tr('deck.plan.along', { n: m.along.length }), false, { dkAlong: '' })] : [])];
    const q = w.deck || {}, v = l.length > 1 && ['pattern', 'places', 'support', 'side', 'sideEvery'].some((k) => d((x) => x[k]) === undefined && l.some((x) => x.deck?.[k] !== undefined)) ? tr('cover.varies') : [q.pattern || (q.places ? tr('deck.pattern.own') : ''), fastenerText(q.support)].filter(Boolean).join(', ') || tr('cover.none'); return fold('fix', v, inside);
  }
  /** Lengths, as the job writes them: "0 305 610", or in feet and inches "0; 1'-0"; 2'-0"", where a number alone is in inches. Written with spaces only, a fraction belongs to the number before it, and inches to the feet before them. */
  function inchesOf(text) {
    if (/[;,]/.test(text)) return text.split(/[;,]/).map((q) => q.trim()).filter(Boolean); const L = [], FOOT = /(?:'|’|′|ft\.?)-?$/i;
    for (const q of text.split(/\s+/).filter(Boolean)) { const p = L.at(-1); if (p !== undefined && ((/^\d+\/\d+/.test(q) && /[1-9]\d*$/.test(p) && !/\/\d+$/.test(p)) || (FOOT.test(p) && !/['’′]|ft/i.test(q) && parseFloat(q) < 12))) L[L.length - 1] = p + ' ' + q; else L.push(q); } return L;
  }
  const placesFrom = (text) => say(() => (U().ft ? inchesOf(text).map((q) => { const r = U().read(q, 'len'); return r.ok ? r.value : NaN; }) : text.split(/[\s;]+/).filter(Boolean).map((q) => Number(q.replace(',', '.'))))).map((v) => (Number.isFinite(v) ? r3(v) : NaN));
  const rulesIn = (w) => rulesOf({ ...w, kind: 'deck' }, shapeIn(w), 0);   // also of one that is not laid yet
  function lengths(w, put, slab) {
    const R = rulesIn(w); return fold('len', tr('deck.v.max', { d: span(R.max) }), [props(...num('max', 'cover.f.max', R.max, (v) => put({ max: v }), { empty: true }), ...num('min', 'cover.f.min', R.min, (v) => put({ min: v }), { empty: true }), ...num('step', 'cover.f.step', R.step, (v) => put({ step: v }), { empty: true }),
      ...(slab ? [] : [...pickOne('ends', 'cover.f.ends', ['lap', 'butt'].map((k) => [k, tr('cover.v.ends.' + k)]), R.ends, (v) => put({ ends: v === 'lap' ? null : v })), ...(R.ends === 'lap' ? num('lap', 'cover.f.lap', R.lap, (v) => put({ lap: v }), { empty: true }) : [])])), ...(slab ? [note(tr('cover.err.deck-lap'))] : []), ...(w.deck?.cuts || w.joints ? [el('div', { className: 'dc-actions' }, go('cover.joints.back', 'dkJoints', () => put({ joints: null, ...(w.deck?.cuts ? { deck: { cuts: null } } : {}) })))] : [])]);
  }
  function rest(l, put, more = []) {
    const [w] = l, one = l.length === 1, text = (k) => F('cover.f.' + k, words(k, same(l, (x) => x[k]) || '', (v) => put({ [k]: v.trim() || null }), 40)), v = [w.finish, w.colour].filter(Boolean).join(', '), over = w.over && Object.values(w.over).some(Boolean);
    return fold('more', (one && (v || (over ? tr('cover.f.over') : ''))) || tr('deck.v.auto'), [props(...(one && more[0] ? more[0] : []), ...text('finish'), ...text('colour'), ...(one ? [...num('kg', 'cover.f.kg', w.kg, (x) => put({ kg: x }), { long: false }), ...['eave', 'ridge', 'left', 'right'].flatMap((k) => num('over-' + k, 'deck.f.' + k, w.over?.[k] ?? 0, (x) => put({ over: { [k]: x || null } }), { empty: true })), ...num('bearing', 'cover.f.bearing', rulesIn(w).bearing, (x) => put({ bearing: x }), { empty: true })] : [])), ...(one ? [note(tr('deck.over.how'))] : []), ...(more[1] || [])]);
  }
  function numbers(l, made, st) {
    const q = sumUp(made), edged = stops.weight(made), dl = el('dl', { className: 'dc-props', dataset: { dkSums: '' } }), row = (k, v) => dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v' }, v)), none = tr('cover.none'); if (made.length > 1) row('cover.sum.k.faces', String(made.length)); row('cover.sum.k.n', String(q.n)); row('cover.sum.k.longest', span(q.longest)); row('cover.sum.k.weight', q.weight === null ? none : say(() => (dimStyle().units === 'ftin' ? nf(q.weight / 0.45359237) + ' lb' : tr('cover.kg', { v: nf(q.weight, 1) }))));
    if (edged !== null) row('stop.sheets', say(() => (dimStyle().units === 'ftin' ? nf(edged / 0.45359237) + ' lb' : tr('cover.kg', { v: nf(edged, 1) }))));
    const ids = [...new Set(made.map((m) => m.slab).filter(Boolean))].map((x) => st.rc?.elements.find((e) => e.id === x)).filter(Boolean); if (ids.length) { let net = 0, gross = 0; for (const e of ids) { const p = slabPieces(e, decksUnder(st, e)), v = volumeOf(p.pieces); net += v; gross += v + p.ribs; } row('deck.sum.concrete', volume(net)); if (gross - net > 1e5) row('deck.sum.solid', volume(gross)); }
    const f = made.map((m) => m.fix), count = (k, skip = () => false) => { const L = f.filter((x, i) => !skip(made[i])); return L.some((x) => !x?.[k]) ? null : L.reduce((n, x) => n + x[k].n, 0); }, a = count('support'), b = count('side', (m) => m.laid.columns < 2); row('deck.sum.support', a === null ? none : nf(a)); row('deck.sum.side', b === null ? none : nf(b));
    const bought = made.reduce((n, m) => n + m.laid.area.bought, 0), covered = made.reduce((n, m) => n + m.laid.area.covered, 0); if (bought > 0) row('deck.sum.waste', tr('cover.pct', { v: nf(Math.max(0, (bought - covered) / bought * 100), 1) })); return dl;
  }
  const aboveText = (t, w) => { const s = shapeIn(w); return s?.depth && t > s.depth ? tr('deck.above', { d: span(r1(t - s.depth)) }) : ''; };

  /** The depth that somebody types: one a slab can have, and deeper than its deck. → why not, or '' */
  const deepWhy = (v, w) => { const min = Math.max(THICK[0], Math.floor(shapeIn(w)?.depth || 0) + 1); return v < min || v > THICK[1] ? tr('deck.f.depth') + ': ' + tr('cover.err.deck-low', { min: span(min), max: span(THICK[1]) }) : ''; };
  /** What was refused, and a box opened for words of one's own, belong to what the panel is about. */
  const aboutOf = (k) => { if (about !== k) { about = k; clear(); other = {}; } };

  // ---------------------------------------------------------------- the panel of the tool
  /** What is half typed stays when the trial, or what somebody else changed, draws the panel again, and a button that draws it is still the one in hand. */
  function keep(out) {
    const was = panelNow(), a = document.activeElement, k = a?.id, b0 = a?.tagName === 'BUTTON' && was?.contains(a) ? Object.keys(a.dataset || {}).find((q) => q.startsWith('dk')) : null; last = out; if (b0) { const sel = '[data-' + b0.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ']', at = [...(was?.querySelectorAll(sel) || [])].indexOf(a); queueMicrotask(() => { const P = panelNow(), L = P?.querySelectorAll(sel); if (P && !a.isConnected) (L[at] || L[0])?.focus?.(); }); return out; }
    const d = a?.tagName === 'SUMMARY' && was?.contains(a) ? a.parentElement ?? a.parentNode : null, name = d && ['dkFold', 'dkEdge'].find((q) => d.dataset?.[q]); if (name) { const sel = '[data-' + (name === 'dkFold' ? 'dk-fold' : 'dk-edge') + '="' + d.dataset[name] + '"]'; queueMicrotask(() => { if (!a.isConnected) panelNow()?.querySelector(sel)?.querySelector('summary')?.focus?.(); }); return out; }   // the heading of a fold
    if (!k || !/^dc-dk-/.test(k) || a.tagName !== 'INPUT' || a.value === a.defaultValue || later === a) return out; const text = a.value, at = a.selectionStart;
    queueMicrotask(() => { const b = a.ownerDocument.getElementById(k); if (!b || b === a) return; b.value = text; b.focus?.(); try { b.setSelectionRange(at, at); } catch { /* a box without a caret */ } b.addEventListener('blur', () => { if (b.isConnected && b.value === text && text !== b.defaultValue && later !== b) { later = b; b.dispatchEvent(new Event('change')); } }, { once: true }); }); return out;
  }
  function options({ trial, chosen, points, back, lay: make, setHow }) {
    aboutOf('tool'); const fs = [...chosen.values()], slab = points ? false : fs.length ? fs.some((f) => f.on.slab) : O.rec.shape !== 'B', w = O.rec, ask = (to) => { O.rec = merged(w, typeof to === 'function' ? to(w) : to); clear(); again(); }, e = fs.map((f) => f.on.slab && slabOf(f.on.slab)).filter(Boolean), turn = () => { O.turn = (O.turn + 1) % 4; if (wrong?.id === 'dc-dk-dir') clear(); again(); }, [m] = trial;
    const how = el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr('cover.how') }, ...['face', 'points'].map((k) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': String(O.how === k), dataset: { cvHow: k }, onclick: () => setHow(k) }, tr('cover.how.' + k)))), level = points && m && flatOne(m);
    const way = e.length ? num('dir', 'deck.f.dir', e.length === 1 ? dirFor(e[0]) : same(e, dirFor), (v) => { if (v !== null) { O.dir = turned(v); O.turn = 0; } clear(); again(); }, { long: false }) : [], t = e.length ? same(e, (x) => deepOf(x).t) : null;
    return keep([how, ...(trial.length || chosen.size ? [] : [note(tr(points ? 'cover.pts.1' : faces().length ? 'app.tool.how.coverdeck' : 'deck.none.at-all'))]), props(...sheet([w], ask, slab), ...lowBox(w, ask, slab), ...way, ...(e.length ? num('depth', 'deck.f.depth', t, (v) => { const no = v === null ? '' : deepWhy(v, w); if (no) { refuse(no); return; } O.depth = v; clear(); again(); }) : [])), ...shapeNotes(w, slab),
      ...(m && (e.length || level) ? [el('div', { className: 'dc-actions', dataset: { dkWay: '' } }, arrow(m.plane.s), go('deck.turn', 'dkTurn', turn))] : m && !points ? [note(tr('deck.turn.steel'))] : []), ...(e.length ? [note([t !== undefined && t !== null && aboveText(t, w) ? aboveText(t, w) + '.' : '', tr('deck.depth.how')].filter(Boolean).join(' '), false, { dkAbove: '' })] : []),
      ...(bad || refused ? [note(tr('deck.refused', { why: bad || refused }), true, { dkRefused: '' })] : []), el('div', { className: 'dc-actions' }, go('deck.put', 'dkPut', make, { cls: 'btn-plot', off: !trial.length || !!bad || !!wrong }), ...(back ? [go('cover.back', 'dkBack', back)] : [])),
      ...(trial.length ? [numbers(null, trial, shadow || S()), ...said(trial)] : []), fixing([w], ask, trial.length === 1 ? m : null), lengths(w, ask, slab), rest([w], ask), note(tr('deck.unchecked'))]);
  }

  // ---------------------------------------------------------------- one deck
  function turnedRec(w, m, dir) {   // the ribs of a deck that is there, the other way
    const by = w.on?.slab ? turned(dir - (w.deck?.dir || 0)) : 90, e = w.on?.slab && slabOf(w.on.slab), patch = { joints: null, way: null, deck: { cuts: null } };
    if (!e) return { ...patch, plane: { o: w.plane.o, u: w.plane.s, s: w.plane.u.map((v) => -v + 0) }, outline: quarter(w.outline), start: null, ...overTurned(w.over), ...openTurned(w.open) };
    patch.deck.dir = dir; if (w.outline) { const A = slabFace(e, w).plane, B = slabFace(e, { deck: { dir } }).plane; patch.outline = w.outline.map(([a, b]) => flat(B, [0, 1, 2].map((i) => A.o[i] + A.u[i] * a + A.s[i] * b)).map(r3)); }
    if (by === 90) Object.assign(patch, overTurned(w.over), openTurned(w.open)); const next = merged(w, { ...patch, start: 0 }); return { ...patch, start: startFor(S(), next, ST.built.covers) };
  }
  const turnTo = (w, m, dir) => { const patch = turnedRec(w, m, dir); moved([w.id], patch, () => { set(w, patch, 'deck.undo.turn'); }); };
  function deepen(w, v) { const e = slabOf(w.on.slab), no = v === null || v === e.t ? '' : deepWhy(v, w); if (no) { refuse(no); return; } if (v === null || v === e.t) { clear(); ctx.renderProps(); return; } if (change('deck.undo.depth', (tx) => { tx.updateRc(e.id, { t: v, z: r3(e.z - e.t + v) }); return true; }) !== null) print(tr('deck.depth.how')); }
  /** The line where the sheets start, as a person measures it: from the left edge of the deck. */
  const fromLeft = (w, m) => startOf(w, m.ring) - least(m.ring, 0);
  function panel(w) {
    aboutOf(w.id);
    const m = madeOf(w.id); if (!m) return [note(tr('cover.err.place'))]; const slab = w.on?.slab ? slabOf(w.on.slab) : null, p = piece(w.id) && m.laid.pieces.find((q) => q.key === piece(w.id)), put = (to) => { const patch = typeof to === 'function' ? to(w) : to; if (Object.keys(patch).length) moved([w.id], patch, () => store(w, patch)); };
    const way = slab ? num('dir', 'deck.f.dir', m.dir ?? 0, (v) => { if (v === null || turned(v) === (m.dir || 0)) { clear(); ctx.renderProps(); } else turnTo(w, m, turned(v)); }, { long: false }) : [], turn = slab || (!w.on && flatOne(m));
    const treats = m.treats || [], not = treats.filter((q) => !q.treat).length, left = fromLeft(w, m);
    return keep([numbers([w], [m], S()), ...said([m], true), ...(ST.studUi?.underDeck(m) || []), ...(p ? [sheetNote(m, p)] : []), ...(refused ? [note(tr('deck.refused', { why: refused }), true, { dkRefused: '' })] : []),
      props(...sheet([w], put, !!slab), ...lowBox(w, put, !!slab), ...way, ...(slab ? num('depth', 'deck.f.depth', slab.t, (v) => deepen(w, v), { empty: true }) : [])), ...shapeNotes(w, !!slab), el('div', { className: 'dc-actions', dataset: { dkWay: '' } }, arrow(m.plane.s), ...(turn ? [go('deck.turn', 'dkTurn', () => turnTo(w, m, turned((m.dir || 0) + 90)))] : [el('span', { className: 'dc-note' }, tr('deck.turn.steel'))])),
      ...(slab ? [note([aboveText(slab.t, w), tr('deck.depth.how')].filter(Boolean).join('. '), false, { dkAbove: '' })] : []), note(tr(w.on?.gen ? 'cover.on.gen' : w.on?.steel ? 'cover.on.steel' : w.on?.slab ? 'cover.on.slab' : 'cover.on.none', { gen: w.on?.gen || '' })),
      fixing([w], put, m), lengths(w, put, !!slab), fold('open', !treats.length ? tr('deck.v.opens.none') : not ? tr('deck.v.opens.not', { n: treats.length, m: not }) : tr('deck.v.opens', { n: treats.length }), [...treats.map((q, i) => openingOf(w, m, q, i, put)), ...(slab ? [note(tr('deck.open.slab'))] : []), el('div', { className: 'dc-actions' }, go('rc.open.add', 'dkOpen', () => (slab ? ctx.setTool('opening') : start('coveropen', w.id))))]), ...stops.fold(w, m),
      fold('start', tr('deck.v.start', { d: span(r1(left)) }), [props(...num('start', 'deck.f.start', r1(left), (v) => put({ start: r3((v ?? 0) + least(m.ring, 0)), way: null, joints: null }), { empty: true })), el('div', { className: 'dc-actions' }, go('deck.share', 'dkShare', () => share(w.id)), go('deck.line', 'dkLine', () => line([w.id])))]),
      rest([w], put, [ctx.field(tr('app.f.name'), words('name', w.name || '', (v) => put({ name: v.trim() || null }), LIMITS.name)), [props(...ctx.phaseField([{ kind: 'cover', id: w.id }], w.phase || 1))]]),
      el('div', { className: 'dc-actions' }, ...(m.laid.columns > 1 ? [go('cover.divide', 'dkDivide', () => start('covercut', w.id))] : []), ...(w.on ? [go('cover.points', 'dkPoints', () => letLoose(w, m))] : []), go('app.btn.delete', 'dkDelete', () => ctx.deleteSelection(), { cls: 'btn-line btn-danger' })), ...(slab ? [] : ctx.xfBlock([{ kind: 'cover', id: w.id }])), note(tr('deck.unchecked'))]);
  }
  /** As set() of cover-ui.js, with the reason of a refusal in the panel. */
  function store(w, patch, label = 'cover.undo.edit') { const no = patchCover(w, patch, own()); if (!no.ok) { refuse(say(() => coverWhy(no))); return null; } const had = refused; clear(); const r = set(w, patch, label); if (had) ctx.renderProps(); return r; }
  /** One of the slab is said of the slab, so of all the parts of a divided deck; one of its own is kept with that. */
  function openingOf(w, m, q, i, put) {
    const mine = Number.isFinite(q.x), name = say(() => tr('deck.open.row', { n: i + 1, w: lenText(q.w), h: lenText(q.h) })), write = (patch) => { const had = treatOf(w, q), n = { ...had, ...patch }, l = [...(w.deck?.treats || []).filter((e) => !(Math.abs(e.x - q.x) <= q.w / 2 && Math.abs(e.y - q.y) <= q.h / 2)), ...(n.treat || n.note ? [{ x: q.x, y: q.y, ...(n.treat ? { treat: n.treat } : {}), ...(n.note ? { note: n.note } : {}) }] : [])]; const patch1 = { deck: { treats: l.length ? l : null } }, parts = covers().filter((x) => x.kind === 'deck' && x.on?.slab === w.on.slab); if (parts.length < 2) { put(patch1); return; } if (change('cover.undo.edit', (tx) => { for (const x of parts) tx.editCover(x.id, { deck: { treats: [...(x.deck?.treats || []).filter((e) => !(Math.abs(e.x - q.x) <= q.w / 2 && Math.abs(e.y - q.y) <= q.h / 2)), ...l.filter((e) => e.x === q.x && e.y === q.y)] } }); return true; }) !== null) print(tr('cover.changed')); };
    const own1 = mine ? null : holesOf(w)[i - ((m.treats || []).length - holesOf(w).length)], say1 = mine ? write : (patch) => put({ open: w.open.map((o) => { if (o !== own1) return o; const { treat = '', note: n = '', ...o1 } = { ...o, ...patch }; return { ...o1, ...(treat ? { treat } : {}), ...(n ? { note: n } : {}) }; }) });
    return el('div', { className: 'dc-props', dataset: { dkOpening: String(i) } }, ...ctx.field(name, ctx.selectIn([['', tr('cover.none')], ...TREATS.map((k) => [k, tr('deck.treat.' + k)])], q.treat, (v) => say1({ treat: v }), id('treat-' + i))), ...F('clist.c.note', words('treat-note-' + i, q.note, (v) => say1({ note: v.trim() }), 60)));
  }

  // ---------------------------------------------------------------- what a button does
  function share(x) { const w = rec(x), m = madeOf(x), r = w && m && shareOut(w, m.ring, m.shape); if (!r) return; if (Math.abs(r.start - startOf(w, m.ring)) < 0.01) { refuse(tr('deck.share.no'), null); return; } const patch = { ...r, way: null }; moved([x], patch, () => store(w, patch, 'cover.undo.start')); }
  /** On the line of the nearest one like it; of several, all on that of the first. */
  function line(ids, to = null) {
    const P = (x) => placeOfDeck(S(), rec(x), madeOf(x)), first = ids.length > 1 ? ids[0] : to, out = []; for (const x of ids.length > 1 ? ids.slice(1) : ids) { const a = P(x), near = first || covers().filter((w) => w.id !== x && w.kind === 'deck').map((w) => ({ id: w.id, b: P(w.id) })).filter((q) => a && q.b && alikeDecks(a, q.b)).sort((p, q) => offLine(a, q.b) < DECK.line ? 1 : offLine(a, p.b) < DECK.line ? -1 : 0)[0]?.id, b = near && P(near), r = a && b && alikeDecks(a, b) && offLine(a, b) > 0.01 ? lineUp(S(), rec(x), near, ST.built.covers) : null; if (r) out.push([x, { ...r, way: null }]); }
    if (!out.length) { refuse(tr('deck.line.no'), null); return; } moved(out.map(([x]) => x), { start: 0 }, () => { if (change('cover.undo.start', (tx) => { for (const [x, p] of out) tx.editCover(x, p); return true; }) !== null) print(tr('cover.changed')); });
  }
  function seat(x) { const m = madeOf(x), d = m && seatFor(m), e = d && slabOf(m.slab); if (!e) return; if (change('deck.undo.slab', (tx) => { tx.updateRc(e.id, { z: r3(e.z + d) }); return true; }) !== null) print(tr(d > 0 ? 'deck.seat.up' : 'deck.seat.down', { d: span(Math.abs(d)) })); }
  function tie(x) {
    const m = madeOf(x), w = m && rec(x), e = m?.loose && slabOf(m.loose); if (!e) return; if (has(e.id)) { refuse(tr('deck.tie.no'), null); return; }
    const dir = dirOf(e, m.plane.s), F1 = slabFace(e, { deck: { dir } }), to = ([a, b]) => flat(F1.plane, [0, 1, 2].map((i) => m.plane.o[i] + m.plane.u[i] * a + m.plane.s[i] * b)).map(r3), ring = (w.outline || m.ring).map(to), alike = ring.length === F1.ring.length && ring.every((p) => F1.ring.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 5));
    const patch = { on: { slab: e.id }, plane: null, outline: alike ? null : ring, open: null, joints: null, way: null, ends: null, start: to([startOf(w, m.ring), least(m.ring, 1)])[0], deck: { dir, cuts: null }, was: null }; patch.was = wasUnder(e, merged(w, patch)); if (change('cover.undo.edit', (tx) => { tx.editCover(x, patch); return true; }) !== null) print(tr('deck.tie.done'));
  }
  function bars(x, lift) {
    const m = madeOf(x), e = m && slabOf(m.slab); if (!e) return; if (!lift) { if (change('deck.undo.slab', (tx) => { tx.updateRc(e.id, { bot: { on: false } }); return true; }) !== null) print(tr('deck.bars.off.done')); return; }
    const c = Math.ceil(m.shape.depth + LIFT), db = (q) => barOf(q?.bar)?.db || 16, thick = (l, on) => (on ? db(l?.u) + db(l?.v) : 0), room = e.t - c - thick(e.bot, true) - (e.top?.on || e.mesh?.top ? e.cover.top + thick(e.top, e.top?.on) : e.cover.top); if (room < 0) { refuse(tr('deck.bars.lift.no'), null); return; }
    if (change('deck.undo.slab', (tx) => { tx.updateRc(e.id, { cover: { bot: c } }); return true; }) !== null) print(tr('deck.bars.lift.done', { d: span(c - m.shape.depth) }));
  }
  const MEND = { 'deck-in': (p) => seatOf(p), 'deck-gap': (p) => seatOf(p), 'deck-strip': (p) => [['deck.share', 'dkShare', () => share(p.id)]], 'deck-line': (p) => [['deck.line', 'dkLine', () => line([p.id], p.vars.other)]], 'deck-loose': (p) => [['deck.tie', 'dkTie', () => tie(p.id)]], 'deck-bars': (p) => [['deck.bars.off', 'dkBarsOff', () => bars(p.id, false)], ['deck.bars.lift', 'dkBarsLift', () => bars(p.id, true)]], 'deck-part': (p) => wholeOf(p), 'deck-off': (p) => wholeOf(p), 'deck-out': (p) => wholeOf(p), 'deck-open': () => [['deck.fold.open', 'dkOpens', () => { open.add('open'); ctx.renderProps(); }]] }, wholeOf = (p) => { const w = rec(p.id); return w?.outline && covers().filter((x) => x.kind === 'deck' && x.on?.slab === w.on?.slab).length === 1 ? [['deck.whole', 'dkWhole', () => store(w, { outline: null })]] : []; }, seatOf = (p) => { const m = madeOf(p.id); return m && seatFor(m) ? [['deck.seat', 'dkSeat', () => seat(p.id)]] : []; };
  const stops = mountStopUi(ctx, { num, words, pickOne, fold, go, note, props, span, say, change, refuse, open, mark, checked: (w, patch) => { const no = patchCover(w, patch, own()); if (no.ok) { const had = refused; clear(); if (had) queueMicrotask(() => ctx.renderProps()); return true; } refuse(say(() => coverWhy(no))); return false; }, move: (w, patch, then) => moved([w.id], patch, () => { if (store(w, patch) !== null) then(); }) });
  const fixes = (p) => (MEND[p.why]?.(p) || stops.fixes(p)).flatMap(([label, data, onclick], i) => [i ? ' · ' : ' ', el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [data]: '' }, onclick }, tr(label))]);

  // ---------------------------------------------------------------- several
  function many(l) {
    aboutOf(l.map((w) => w.id).join());
    const made = l.map((w) => madeOf(w.id)).filter(Boolean), slab = l.some((w) => w.on?.slab), put = (to) => { const of = typeof to === 'function' ? to : () => to, no = l.map((w) => patchCover(w, of(w), own())).find((r) => !r.ok); if (no) { refuse(say(() => coverWhy(no))); return; } if (change('cover.undo.edit', (tx) => { for (const w of l) tx.editCover(w.id, of(w)); return true; }) !== null) print(tr('cover.changed.many', { n: l.length })); };
    return keep([numbers(l, made, S()), ...said(made), ...(refused ? [note(tr('deck.refused', { why: refused }), true, { dkRefused: '' })] : []), props(...sheet(l, put, slab)), ...stops.many(l), fixing(l, put), rest(l, put), el('div', { className: 'dc-actions' }, go('deck.line', 'dkLine', () => line(l.map((w) => w.id)))), note(tr('deck.unchecked'))]);
  }

  // ---------------------------------------------------------------- the command
  /** → the slabs to begin with, or null when it opened a deck that is there. */
  function begin(ids = null) {
    const sel = ST.multi?.length ? ST.multi : ST.sel ? [ST.sel] : [], L = ids || sel.filter((r) => r.kind === 'rc' && slabOf(r.id)).map((r) => r.id), fresh1 = L.filter((x) => !has(x)); fresh();
    if (L.length && !fresh1.length) { if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(L.map((x) => ({ kind: 'cover', id: has(x) }))); print(tr('cover.err.deck-has')); return null; } O.how = 'face'; return fresh1;
  }

  /** What is laid, in one line. In feet and inches by its own words, for those of other sheets are in millimetres. */
  const sumText = (q) => (!U().ft ? sumSays(q) : tr('deck.sum.said', { n: q.n, l: span(q.longest) }) + ' ' + (q.weight === null ? tr('cover.sum.noweight') : tr('deck.sum.lb', { w: nf(q.weight / 0.45359237) })));
  return { O, stops, faces, taken, nameOf, kindOf, lay, put, sumText, why: () => bad || (wrong ? refused : ''), pick, fresh, options, props: panel, many, fixes, begin, has, slabName, share, line, seat, tie, bars, keyOf: (x) => { const f = faces().find((q) => q.on.slab === x); return f ? [faceKey(f), f] : null; } };
}
