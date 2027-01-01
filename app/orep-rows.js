/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-rows.js — own report formats: what a list is made of, piece by piece, before a format puts lines alike together (orep-table.js). No DOM.
 *
 *   rowsOf(list, ctx) → { rows, notes }
 *     ctx = { state, built, marks, schedule, nest, cmp, codes, naming }     nest: nest.js nestBars' result; cmp: the comparison open in the Compare tab, or null
 *     rows: one object per piece (a bolt, a weld, a cut …) with the fields of orep-fields.js: millimeters, kilograms, m²; null = not known. In the order the usual lists have.
 *           r.$in = { field: true }: empty on purpose, not a value nobody knows     r.$also = { field: text }: the same thing by its name in the other units, for a filter
 *     notes: what whoever reads the list has to know: a text, or { s, f }: only when the format uses the field f, or { s, all }: only when it leaves nothing out
 * Every figure is taken from where the usual lists take it (marks.js, fasteners.js, weld-list.js, nest.js, rebar.js, cmp-out.js), never worked out a second way.
 */
import { t } from './i18n.js';
import { plateText, lenText, headText, withUnits } from './dim-style.js';
import { netWeight, netAssemblies } from './net-weight.js';
import { paintArea } from './report.js';
import { fastenerRows, fastenerGaps } from './fasteners.js';
import { jointPlaces, levelText, heights } from './site-bolts.js';
import { tightWord } from './slot-notes.js';
import { looseNuts } from './gen-shop.js';
import { weldRows, weldSource } from './weld-list.js';
import { plateRows } from './nest.js';
import { barLabel, shapeCode, scheduleDims } from './rebar.js';
import { barNames } from './bar-rows.js';
import { piecesOf, revsOf, progress, entryOf, lastOf } from './prod-state.js';
import { stagesOf } from './prod-rec.js';
import { lotsOf } from './prod-lots.js';
import { onLoads } from './load-list.js';
import { boltHomes } from './prod-part.js';
import { connTitle } from './conn-names.js';
import { stairName } from './stair-model.js';
import { changeRows } from './cmp-out.js';
import { stateCode } from './cmp-words.js';
import { madeOf, cutsText, shapeText, gutterText, pipeText } from './cover/cover-list.js';
import { coverMarks, pieceId } from './cover/marks.js';
import { coverName, edgeText, skySays } from './cover/cover-words.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null), yn = (v) => (v ? 'y' : 'n');

/** A plate by its name in the units the list is not in, so that a filter typed in millimeters holds in a list in feet and inches, and the other way round. */
function otherName(name) { const now = plateText(name), l = ['mm', 'ftin'].map((units) => withUnits({ units, weights: 'gross' }, () => plateText(name))).filter((s) => s !== now); return l.length ? { $also: { profile: l[0] } } : {}; }

/** What is known of a piece besides its shape: where it goes, with what it travels, how far it is. */
function pieceInfo({ state, built, marks }) {
  const pieces = piecesOf(state, built, marks), home = new Map(pieces.flatMap((p) => p.parts.map((id) => [id, p]))), of = new Map(pieces.map((p) => [p.id, p]));
  const lots = lotsOf(state, pieces).of, loads = onLoads(state), bundles = new Map(); for (const b of state.bundles || []) for (const id of b.ids) bundles.set(id, b.name);
  const revs = revsOf(state), stages = stagesOf(state), prog = progress(state, pieces, revs, marks), stairs = new Map((state.stairs || []).map((s) => [s.id, s]));
  const names = (l) => (l || []).map((x) => x.name).join(', '), seen = new Map(), phase = (n) => String(n || 1);   // by its number: fieldsOf says its name
  const none = { lot: '', truck: '', place: '', bundle: '', stage: '', again: 'n' };
  /** The facts of a piece, by its id. */
  const facts = (id) => {
    if (!of.has(id)) return none; if (seen.has(id)) return seen.get(id);
    const p = of.get(id), e = entryOf(prog, id), last = lastOf(stages, e), st = {}; let again = false;
    for (const [s, v] of e.st) { st['st.' + s] = (v.d || t('orep.done')) + (v.bad?.length ? ' ' + t('orep.done.check') : ''); if (v.bad?.length) again = true; }
    const f = { lot: names(lots.get(id)), truck: names(loads.get(id)), place: p.place || '', bundle: bundles.get(id) || '', stage: last?.id || '', again: yn(again), ...st };
    seen.set(id, f); return f;
  };
  return { pieces, home, facts, phase, revs, twice: pieces.filter((p) => lots.get(p.id)?.length > 1).length, stair: (id) => { const s = id && stairs.get(id); return s ? stairName(state, s) : ''; }, rev: (no) => revs.get(no)?.rev || '' };
}
const sharedNotes = (I) => (I.twice ? [{ f: 'lot', s: t('orep.note.lots', { n: I.twice }) }] : []);

function parts(ctx) {
  const { built, marks } = ctx, I = pieceInfo(ctx), rows = [];
  for (const m of marks.parts) {
    const net = netWeight(built.byId.get(m.ids[0])), also = otherName(m.profile);
    for (const id of m.ids) {
      const p = built.byId.get(id), home = I.home.get(id);
      rows.push({ mark: m.mark, type: m.type, profile: plateText(m.profile), material: m.material, steel: p.material, finish: p.finish || '', length: m.length, count: 1, run: m.length, each: m.unitWeight, weight: m.unitWeight, neach: net, net, paint: paintArea(p), camber: num(p.camber?.c),
        asm: home?.mark || '', main: yn(home?.id === id), bought: yn(p.bought), stair: I.stair(p.stair), phase: I.phase(p.phase), draw: m.mark, rev: I.rev(m.mark), ...I.facts(home?.id), ...also });
    }
  }
  return { rows, notes: sharedNotes(I) };
}
function asm(ctx) {
  const { built, marks } = ctx, I = pieceInfo(ctx), nets = netAssemblies(built, marks), of = new Map(I.pieces.map((p) => [p.id, p])), rows = [];
  for (const a of marks.assemblies) {
    const net = num(nets?.get(a.ids[0])) ?? 0, members = a.members.join(' + ') + (a.studs ? ' + ' + t('studs.count', { n: a.studs }) : '');
    for (const id of a.ids) {
      const p = of.get(id), q = built.byId.get(id), all = p?.parts || [id];
      rows.push({ mark: a.mark, pos: p?.pos || a.mark, mainpart: a.main, members, type: q.type, profile: plateText(q.profileName), length: p?.length ?? q.length, nparts: all.length, count: 1, each: a.weight, weight: a.weight, neach: net, net, paint: all.reduce((s, k) => s + paintArea(built.byId.get(k)), 0),
        stair: I.stair(q.stair), phase: I.phase(q.phase), draw: 'A-' + a.mark, rev: I.rev('A-' + a.mark), ...I.facts(id), ...otherName(q.profileName) });
    }
  }
  return { rows, notes: sharedNotes(I) };
}

/** The joints by what they are called; two with one name (two beams on one column) are told apart by a number. */
function joints({ state, marks }) {
  const names = new Map(), by = new Map(); for (const c of state.connections) { const n = connTitle(state, marks, c); names.set(c.id, n); (by.get(n) || by.set(n, []).get(n)).push(c.id); }
  for (const [n, ids] of by) if (ids.length > 1) ids.forEach((id, i) => names.set(id, n + ' (' + (i + 1) + ')'));
  return (id) => names.get(id) || '';
}
function bolts(ctx) {
  const { state, built, marks } = ctx, I = pieceInfo(ctx), homes = boltHomes(state, built, I.pieces), joint = joints(ctx), of = new Map(I.pieces.map((p) => [p.id, p])), spots = jointPlaces(ctx).of, high = heights(spots.values()), rows = [];
  const where = (piece, phase) => { const f = I.facts(piece); return { asm: of.get(piece)?.mark || '', phase: I.phase(phase), lot: f.lot, truck: f.truck, place: f.place }; };
  const put = (item, d, length, grade, count, kg, more) => rows.push({ item, dia: d, length: num(length), grade: grade || '', grip: null, count, weight: num(kg), joint: '', site: 'y', joined: '', grid: '', level: '', tight: '', ...more, ...(/nut$/.test(item) ? { $in: { weight: true } } : {}) });
  for (const b of built.bolts) {
    const g = spots.get(b), w = { joint: joint(b.conn) || (b.stair ? I.stair(b.stair) : ''), ...where(homes.of.get(b), b.phase), site: yn(!b.shop), joined: g.joined, grid: g.place, level: levelText(g), $level: high.get(levelText(g)), tight: tightWord(b.tight) };
    for (const r of fastenerRows([b])) put(r.item, r.d, r.length, r.grade, r.count, r.kg, { ...w, ...(r.length !== null && b.grip > 0 ? { grip: b.grip } : {}) });
  }
  // the nuts of rods with no bolt of their own (gen-shop.js): asked for the rods that go to the same place together
  const rods = new Map(); looseNuts(built, (p) => { const piece = I.home.get(p.id)?.id, w = where(piece, p.phase), k = JSON.stringify(w); (rods.get(k) || rods.set(k, { w, ids: new Set() }).get(k)).ids.add(p.id); return false; });
  for (const { w, ids } of rods.values()) for (const q of looseNuts(built, (p) => ids.has(p.id))) put((q.of || 'sag') + '.' + q.item, q.d, null, '', q.count, null, w);
  for (const [id, q] of built.studs || []) put('stud.' + q.spec.where, q.spec.d, q.spec.length, '', q.at.length, q.at.length * q.weight, { ...where(I.home.get(id)?.id, q.phase), site: yn(q.spec.where === 'field') });
  const rank = (r) => ['bolt', 'rod', 'nut', 'washer'].indexOf(r.item) + 1 || ({ 'stud.shop': 8, 'stud.field': 9 }[r.item] || 5), kind = (r) => (r.item === 'rod' ? 0 : r.item === 'bolt' ? 1 : rank(r));   // the rods first, as marks.js boltList has them
  rows.sort((a, b) => kind(a) - kind(b) || a.item.localeCompare(b.item) || a.dia - b.dia || (a.length || 0) - (b.length || 0) || String(a.grade).localeCompare(String(b.grade)));
  const gaps = fastenerGaps(built.bolts);
  return { rows, notes: [...(built.bolts.length ? [t('fast.note')] : []), ...(gaps.bare ? [{ all: true, s: t('fast.note.bare', { n: gaps.bare }) }] : []), ...sharedNotes(I)] };
}

function welds(ctx) {
  const { state, built, marks } = ctx, I = pieceInfo(ctx), list = weldRows(state, built, marks), joint = joints(ctx);
  const rows = list.map((r) => {
    const { weld, on } = weldSource(r), p = built.byId.get(on), f = I.facts(I.home.get(on)?.id);
    return { mark: r.mark, parts: r.parts, kind: r.kind, size: num(r.size), length: num(r.length), line: num(r.line), run: num(r.length), count: 1, class: r.class || '', treatment: r.treatment || '', field: r.field || '', sides: r.sides || '', size2: num(r.size2), len: num(r.len), pitch: num(r.pitch), id: r.hand ? String(r.id) : '', dc: yn(r.dc),
      weight: num(r.kg), x: r.x, y: r.y, z: r.z, name: r.name || '', joint: joint(weld?.conn || p?.conn) || I.stair(weld?.stair), phase: p ? I.phase(p.phase) : '', lot: f.lot, truck: f.truck, place: f.place };
  });
  return { rows, notes: [{ f: 'weight', s: t('orep.note.metal') }, ...sharedNotes(I)] };
}

function plates(ctx) {
  const { built, marks } = ctx, I = pieceInfo(ctx), rows = [];
  for (const { r, p, a, shape } of plateRows(built, marks)) for (const id of r.ids) {
    const q = built.byId.get(id), home = I.home.get(id), f = I.facts(home?.id);
    rows.push({ mark: r.mark, thick: p.profile.t, material: p.material, length: p.length, width: p.profile.b, shape, count: 1, aeach: a, area: a, each: p.weight, weight: p.weight, finish: q.finish || '', asm: home?.mark || '', stair: I.stair(q.stair), phase: I.phase(q.phase), lot: f.lot, truck: f.truck, place: f.place });
  }
  return { rows, notes: [...(rows.length ? [{ f: 'weight', s: t('xlsx.note.plates') }] : []), ...sharedNotes(I)] };
}

const tooLong = (nest) => { const l = nest.groups.flatMap((g) => g.tooLong); return l.length ? [t('orep.note.long', { n: l.length, marks: [...new Set(l)].join(', ') })] : []; };
const cutText = (c) => c.mark + (c.of ? ' (' + c.seg + '/' + c.segs + ')' : '');
function stock({ built, marks, nest }) {
  const mass = new Map(); for (const m of marks.parts) { const p = built.byId.get(m.ids[0]).profile; if (num(p?.mass) !== null) mass.set(m.profile.toUpperCase(), p.mass); }
  const rows = nest.groups.flatMap((g) => Object.keys(g.stock).map(Number).sort((a, b) => b - a).flatMap((L) => {
    const bars = g.bars.filter((b) => b.stock === L), kg = num(mass.get(g.profile.toUpperCase()));
    return bars.length ? [{ profile: g.profile, material: g.material, stock: L, bars: bars.length, pieces: bars.reduce((s, b) => s + b.cuts.length, 0), 'length-bought': L * bars.length, used: bars.reduce((s, b) => s + b.used, 0), weight: kg === null ? null : kg * L * bars.length / 1000 }] : [];
  }));
  return { rows, notes: tooLong(nest) };
}
function bars({ nest }) {
  return { rows: nest.groups.flatMap((g) => g.bars.map((b, i) => ({ profile: g.profile, material: g.material, bar: i + 1, stock: b.stock, cuts: b.cuts.map((c) => cutText(c) + ' ' + lenText(c.length)).join(' + '), pieces: b.cuts.length, used: b.used, drop: b.drop, keep: b.scrap ? 'scrap' : 'kept', count: 1 }))), notes: tooLong(nest) };
}
function cuts({ nest }) {
  return { rows: nest.groups.flatMap((g) => g.bars.flatMap((b, i) => b.cuts.map((c) => ({ profile: g.profile, material: g.material, bar: i + 1, stock: b.stock, mark: c.mark, segment: c.of ? c.seg + '/' + c.segs : '', length: c.length, count: 1, run: c.length })))), notes: tooLong(nest) };
}
function rebar({ schedule, codes = 'dc', naming = 'imperial', ...ctx }) {
  const names = schedule ? barNames(ctx, schedule) : null;
  return { rows: (schedule?.rows || []).map((r) => { const d = scheduleDims(r.shape, r.dims, codes); return { mark: r.mark, rsize: barLabel(r.bar, naming), shape: shapeCode(r.shape, codes), a: num(d.A), b: num(d.B), c: num(d.C), ...(r.shape === 'Z' ? { d: num(d.D) } : {}), count: r.count, length: r.length, run: r.totalLength, mass: r.mass, each: r.unitWeight, weight: r.totalWeight, role: r.roles.join('; '), element: names(r).join(', '), grade: r.grade || '' }; }), notes: [] };
}
function changes({ cmp }) {
  if (!cmp?.R) return { rows: [], notes: [t('orep.note.compare')] };
  const list = cmp.R.rows.filter((r) => !r.only);
  return { rows: changeRows(cmp, list).map((c, i) => ({ group: c[0], state: stateCode(list[i]), piece: c[2], place: c[3], change: String(c[4]).replace(/\n/g, '; '), effect: c[5], diff: list[i].weight ? list[i].kg : null, how: list[i].how || '', made: c[8] || '', count: 1, ...(list[i].weight ? {} : { $in: { diff: true } }) })), notes: [t('orep.note.versions', { from: cmp.from, to: cmp.to })] };
}

/** The ribbed sheets of roofs, walls and decks, one by one: as cover/cover-list.js counts them. */
function sheets({ state, built }) {
  const { rows: marks, of } = coverMarks(state, built), kinds = new Map(marks.map((k) => [k.mark, k])), at = new Map(marks.map((k, i) => [k.mark, i])), list = madeOf({ state, built }), rows = [], dim = (k) => k.sky && k.metre === null;
  for (const m of list) for (const p of m.laid.pieces) {
    const k = kinds.get(of.get(pieceId(m, p))), metre = p.sky ? m.sky.metre : m.metre, kg = metre === null ? null : p.order / 1000 * metre;
    rows.push({ mark: k.mark, use: m.kind, surface: coverName(m.w, state.covers), pos: p.key, shape: shapeText(k), tmm: num(k.t), gauge: k.label, finish: k.finish, colour: k.colour, length: p.order, across: p.wide, count: 1, run: p.order, acover: p.area / 1e6, abuy: p.order * m.shape.cover / 1e6, each: kg, weight: kg, cuts: cutsText(k), phase: String(m.w.phase || 1) });
  }
  return { rows: rows.sort((a, b) => at.get(a.mark) - at.get(b.mark)), notes: [...(list.some((m) => m.sky) ? [t('sky.step')] : []), ...(list.some((m) => m.sky && m.sky.weight === null) ? [{ f: 'weight', s: skySays(list.some((m) => m.sky && m.sky.weight !== null) ? marks.filter((k) => dim(k) && rows.some((q) => q.mark === k.mark)).map((k) => k.mark) : null) }] : []), ...(rows.length ? [t('cover.note')] : []), ...(rows.length ? [{ f: 'weight', s: t('clist.note.steel') }] : []), ...(rows.some((q) => q.tmm === null) ? [{ f: 'tmm', s: t('clist.note.no-t') }] : [])] };
}

/** The gutters of roofs and their downspouts, by the piece that is bought: as cover/cover-list.js counts them. */
function wet({ state, built }, pipes) {
  const M = coverMarks(state, built), marks = (pipes ? M.downs : M.gutters) || [], kinds = new Map(marks.map((k) => [k.mark, k])), at = new Map(marks.map((k, i) => [k.mark, i])), rows = [];
  for (const m of madeOf({ state, built })) for (const g of m.gutters || []) for (const q of pipes ? g.downs : [g]) for (let i = 1; i <= (pipes ? q.pieces : q.n); i++) {
    const k = kinds.get(M.of.get(pieceId(m, { key: q.key + '.' + i }))), kg = k.metre === null ? null : k.stock / 1000 * k.metre;
    rows.push({ mark: k.mark, surface: coverName(m.w, state.covers), edge: g.edge, shape: pipes ? pipeText(k) : gutterText(k), tmm: num(k.t), gauge: k.label, finish: k.finish, colour: k.colour, ...(pipes ? { pos: String(q.n), a: k.a, b: k.pipe === 'round' ? null : k.b, ...(k.pipe === 'round' ? { $in: { b: true } } : {}) } : { width: k.sizes.w }), strip: k.flat, length: k.stock, count: 1, run: k.stock, each: kg, weight: kg, phase: String(m.w.phase || 1) });
  }
  return { rows: rows.sort((a, b) => at.get(a.mark) - at.get(b.mark)), notes: rows.length ? [t('clist.note.gutters'), t('clist.note.gutter-small'), ...(rows.some((q) => q.tmm === null) ? [{ f: 'tmm', s: t('clist.note.no-t') }] : [])] : [] };
}

/** The pour stops of decks, by the piece that is bought: as cover/stop-list.js counts them. Edges of bent plate are parts of the steel. */
function stops({ state, built }) {
  const M = coverMarks(state, built), marks = M.stops || [], kinds = new Map(marks.map((k) => [k.mark, k])), at = new Map(marks.map((k, i) => [k.mark, i])), rows = [];
  for (const m of madeOf({ state, built })) for (const q of m.stops || []) if (q.kind !== 'plate') for (let i = 1; i <= q.n; i++) {
    const k = kinds.get(M.of.get(pieceId(m, { key: q.key + '.' + i }))), kg = k.metre === null ? null : k.stock / 1000 * k.metre;
    rows.push({ mark: k.mark, surface: coverName(m.w, state.covers), where: edgeText(q), gauge: k.gauge || '', basis: t(!k.gauge ? 'stop.engineer' : q.typed ? 'stop.typed' : 'stop.table'), tmm: num(k.t), overhang: num(q.over?.[1]), high: k.high, finish: k.finish || '', strip: k.flat, length: k.stock, count: 1, run: k.stock, each: kg, weight: kg, phase: String(m.w.phase || 1) });
  }
  return { rows: rows.sort((a, b) => at.get(a.mark) - at.get(b.mark)), notes: rows.length ? [headText(t('clist.note.stops'))] : [] };
}

const FROM = { parts, asm, bolts, welds, plates, stock, bars, cuts, rebar, changes, sheets, gutters: (c) => wet(c, false), downspouts: (c) => wet(c, true), stops };
export const rowsOf = (list, ctx) => (Object.hasOwn(FROM, list) ? FROM[list](ctx) : { rows: [], notes: [] });
