/* SPDX-License-Identifier: Apache-2.0 */
/**
 * concrete-volume.js — the concrete of a project in m³, each place counted once (rc/volume.js), and what of it is not counted. No DOM.
 *
 *   concreteVolumes(state, built, marks) → { rows: [{ ids, phase, kind, name, strength, count, gross, net, ribs?, solid? }], total, inside: [name], left: [text], pans } | null (no concrete)      gross, net, total: m³
 *       A place that several bodies share is given to the first of footing, pedestal and the rest of ORDER, and among equals to the one made first; the total is the same whichever has it.
 *       Footings of one mark, phase and volume are one row. inside: elements with nothing of their own, as when one was drawn twice. left: what has no volume here, in words. pans: m³ in the pans of steel stairs, apart from the total
 *       Of a slab on steel deck (cover/deck-volume.js) gross and net are without the ribs: ribs is what was taken off for them, and solid: true says that some of it is counted solid because the width of the low rib is not known
 *       A gross and a net are to the liter, as they are written, so a table adds up.
 *   volumeTables(v, phases, phaseTitle)  → { order, list, notes, numeric: { order, list } }      what to order by strength (and phase), then each element; rows of texts, header first
 *   volumeNote(state, built, marks)      → (id) → the line of an element's own sheet, '' for one that has no volume here
 *   ringPieces(ring)                 → [ring]      the convex pieces, flat, of the outline of a wall or a slab (rc/outline.js): a wall's top has no low point, so its outline is one piece; a slab with an inner corner is cut in triangles
 *   strengthOf(footing)              → { key, text }   the strength as its text says it. One that says none of the ways concreteOf (foot-rec.js) reads stays as it is written: nothing is taken for it
 */
import { t, locale } from './i18n.js';
import { dimStyle } from './dim-style.js';
import { bodyOf } from './rc/elements.js';
import { solid, prism, box, cutAway, shares } from './rc/volume.js';
import { isArc, arcPieces } from './rc/wall-arc.js';
import { placedOf } from './placed-rc.js';
import { rcLabels, cleanSettingsRc } from './rc-detail.js';
import { planeTriangulate } from './ifc/geo-tri.js';
import { pedSeat, concreteOf } from './foot-rec.js';
import { build2 } from './steelstair/stair-make.js';
import { decksUnder, slabPieces } from './cover/deck-volume.js';
import { getProfile } from './profiles.js';
import { confinedSaid } from './mas/confined.js';

const ORDER = ['footing', 'column', 'wall', 'beam', 'slab'], YD3 = 0.764554857984;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const Z = [0, 0, 1];
const upright = (x, y, bottom, turn, a, b, h) => { const c = Math.cos(turn), s = Math.sin(turn), ex = [c, s, 0], ey = [-s, c, 0]; return { o: [x - ex[0] * a / 2 - ey[0] * b / 2, y - ex[1] * a / 2 - ey[1] * b / 2, bottom], ex, ey, ez: Z, size: [a, b, h] }; };

function footingPieces(f, pockets = []) {
  const turn = (f.rotation || 0) * Math.PI / 180, pits = pockets.map((P) => upright(P.at[0], P.at[1], P.bottom, Math.atan2(P.way[1], P.way[0]), P.long, P.wide, P.top - P.bottom + 1));
  const bodies = [upright(f.x, f.y, f.top - f.H, turn, f.L, f.B, f.H), ...(f.peds || []).map((p, i) => { const q = pedSeat(f, i); return upright(q.x, q.y, f.top, turn, p.w, p.d, p.h); })];
  return bodies.flatMap((body) => solid({ body, holes: pits }));
}
/** The convex pieces of a beam, column, slab or wall, without its openings; of a curved wall in straight pieces that together have its exact volume. placed: its dapped ends and corbels (placed-rc.js); the bearing pad on a corbel is no concrete. */
export function elementPieces(el, placed = null) {
  if (isArc(el)) return arcPieces(el);
  const B = bodyOf(el, placed), more = (B.solids || []).filter((q) => q.part !== 'pad').map(prism);
  if (B.profile) return more;
  const holes = (B.openings || []).map(([u0, v0, u1, v1]) => ({ ...B, o: [0, 1, 2].map((k) => B.o[k] + B.ex[k] * u0 + B.ey[k] * v0 - B.ez[k]), size: [u1 - u0, v1 - v0, B.size[2] + 2] }));
  if (!B.ring) return [...more, ...solid({ body: B, holes })];
  const width = B.size[2], o = B.o.map((v, k) => v + B.ez[k] * width / 2);   // a sloped wall or a slab by points: from the middle of its thickness
  return holes.reduce((l, h) => cutAway(l, box(h)), ringPieces(B.ring).map((pts) => prism({ o, u: B.ex, v: B.ey, w: B.ez, width, pts })));
}

/** The outline of a wall or a slab in convex pieces, each round the same way. */
export function ringPieces(ring) {
  const n = ring.length, left = (i) => { const a = ring[i], b = ring[(i + 1) % n], c = ring[(i + 2) % n]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0; };
  if (ring.every((_, i) => left(i))) return [ring];
  const t = planeTriangulate([ring.map(([u, v]) => [u, v, 0])]), out = [];
  for (let i = 0; i < t.length; i += 3) out.push([ring[t[i]], ring[t[i + 1]], ring[t[i + 2]]]);
  return out;
}

export function strengthOf(f) {
  const text = String(f.concrete || '').trim(), read = concreteOf(text);
  if (!(read?.fc > 0)) return { key: 'as|' + text.toLowerCase(), text: text || '?' };
  const fc = Math.round(read.fc * 10) / 10, rest = text.replace(read.said, ' ').replace(/\s+/g, ' ').trim(), plain = /\dMPa/i.test(text.replace(/\s/g, ''));
  return { key: fc + '|' + rest.toLowerCase(), text: plain ? (rest ? text : fc + ' MPa') : text + ' (' + fc + ' MPa)' };
}

const made = new WeakMap();   // built → the last answer: a report is written again many times over
export function concreteVolumes(state, built, marks) {
  if (built.whole) {   // some of the job (scope.js): what each element shares with the others, and its name, are those of all of it
    const W = concreteVolumes(built.whole.state, built.whole.built, built.whole.marks); if (!W) return null;
    const own = new Set([...state.footings, ...(state.rc?.elements || [])].map((x) => x.id)), rows = W.rows.map((r) => { const ids = r.ids.filter((id) => own.has(id)); return { ...r, ids, count: ids.length }; }).filter((r) => r.count), names = new Set(rows.map((r) => r.name));
    const left = leftOut(state, rcLabels(built.whole.state.rc), built.whole.state.masonry), pans = panFill(state);
    return rows.length || left.length || pans ? { rows, total: r3(rows.reduce((s, r) => s + r.net * r.count, 0)), inside: W.inside.filter((n) => names.has(n)), left, pans } : null;
  }
  const feet = built.footings || [], els = state.rc?.elements || [], loose = state.rc?.loose || [], was = made.get(built);
  const from = [state.footings, state.rc?.elements, state.rc?.settings, state.rc?.loose, state.rc?.placed, state.dappedEnds, state.corbels, state.stairs, marks?.footingMark, state.covers, state.coverShapes, state.masonry, dimStyle().units, locale(), t('bar2.vol.footing')];   // the last two: the names and what is left out are in the language of the page, or in none (sheet-lang.js)
  if (was && was.from.every((x, i) => x === from[i])) return was.v;
  const own = els.filter((e) => e.bars !== 'imported'), placed = placedOf(state), labels = rcLabels(state.rc), fc = (state.rc?.settings || cleanSettingsRc({})).fc;
  const piecesOf = (el) => { const d = state.covers ? decksUnder(state, el) : []; if (!d.length) return { pieces: elementPieces(el, placed.get(el.id)) }; const { pieces, ribs, unknown, deep } = slabPieces(el, d); return { pieces, ribs: r3(ribs / 1e9), ...(unknown.length || deep.length ? { solid: true } : {}) }; };
  const all = [
    ...feet.map((ft) => ({ id: ft.f.id, kind: 'footing', phase: ft.f.phase || 1, name: marks?.footingMark?.get(ft.f.id) || ft.f.id, strength: strengthOf(ft.f), pieces: footingPieces(ft.f, ft.pockets) })),
    ...own.map((el) => ({ id: el.id, kind: el.kind, phase: el.phase || 1, name: labels.get(el.id), strength: { key: fc + '|', text: fc + ' MPa' }, ...piecesOf(el) })),
  ].map((x, i) => ({ ...x, i })).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.i - b.i);
  const of = shares(all), rows = [], alike = new Map(), inside = [];
  for (const x of all) {
    const s = of.get(x.id), gross = r3(s.gross / 1e9), net = r3(Math.min(s.net, s.gross) / 1e9);
    if (net < 0.001) inside.push(x.name);
    const key = x.kind === 'footing' ? [x.phase, x.name, x.strength.key, gross, net].join('|') : x.id, r = alike.get(key);
    if (r) { r.count++; r.ids.push(x.id); continue; }
    const row = { ids: [x.id], phase: x.phase, kind: x.kind, name: x.name, strength: x.strength, count: 1, gross, net, ...(x.ribs === undefined ? {} : { ribs: x.ribs }), ...(x.solid ? { solid: true } : {}) }; alike.set(key, row); rows.push(row);
  }
  const left = leftOut(state, labels);
  const pans = panFill(state), v = all.length || left.length || pans ? { rows, total: r3(rows.reduce((s, r) => s + r.net * r.count, 0)), inside, left, pans } : null;
  made.set(built, { from, v });
  return v;
}
/** What the volumes do not hold: concrete whose bars were read from a file, bars whose element is not in the model, and what is in the lists of masonry (walls: those of the whole job). */
function leftOut(state, labels, walls = state.masonry) {
  const loose = state.rc?.loose || [], read = (state.rc?.elements || []).filter((e) => e.bars === 'imported'), left = [];
  if (read.length) left.push(t('bar2.vol.left.read', { n: read.length, list: few(read.map((e) => labels.get(e.id))) }));
  if (loose.length) { const hosts = [...new Set(loose.map((b) => b.host?.name || b.host?.guid || '').filter(Boolean))]; left.push(hosts.length ? t('bar2.vol.left.hosts', { n: loose.length, list: few(hosts) }) : t('bar2.vol.left.loose', { n: loose.length })); }
  const conf = new Map(); for (const w of state.masonry || []) if (w.way === 'confined') (conf.get(w.conf.fc) || conf.set(w.conf.fc, []).get(w.conf.fc)).push(w); for (const [fc, l] of conf) left.push(t('bar2.vol.left.masonry', { v: confinedSaid(l, walls).m3 + unit(), fc }));   // the total of their own list
  return left;
}
const few = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ' …' : '');
/** m³ in the pans of steel stairs and landings: known, but poured with the stair and not with the structure. */
function panFill(state) {
  let m3 = 0;
  for (const st of state.stairs || []) if (st.gen === 2 && (st.tread?.kind === 'pan' || st.land?.deck === 'pan')) { try { m3 += build2(st, { profileOf: (n) => getProfile(n, state.profiles) }).stats.fillM3 || 0; } catch { /* a stair that cannot be made has no pans */ } }
  return m3;
}

const inFeet = () => dimStyle().units === 'ftin';
const own = (v) => (inFeet() ? v / YD3 : v);
const num = (v) => own(v).toFixed(3);
const unit = () => (inFeet() ? ' yd³' : ' m³'), say = (v) => num(v) + unit();
const head = (keys) => keys.map((k) => { const s = t('bar2.vol.col.' + k); return inFeet() ? s.replace('m³', 'yd³') : s; });

export function volumeTables(v, phases, phaseTitle) {
  if (!v) return null;
  const at = new Map(phases.map((p, i) => [p.n, i])), here = (n) => (at.has(n) ? n : phases[0].n), several = phases.length > 1, title = (n) => phaseTitle(phases[at.get(n)]);
  const rows = v.rows.map((r) => ({ ...r, phase: here(r.phase) })).sort((a, b) => at.get(a.phase) - at.get(b.phase) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, 'en', { numeric: true }));
  const kinds = new Map(); for (const r of rows) { const k = kinds.get(r.strength.key) || kinds.set(r.strength.key, { text: r.strength.text, all: 0, by: new Map() }).get(r.strength.key), m3 = r.net * r.count; k.all += m3; k.by.set(r.phase, (k.by.get(r.phase) || 0) + m3); }
  const list = [...kinds.values()].sort((a, b) => a.text.localeCompare(b.text, 'en', { numeric: true }));
  const order = [head(['strength', ...(several ? ['phase'] : []), 'order']), ...list.flatMap((k) => [
    ...(several && k.by.size > 1 ? [...k.by].map(([n, m3]) => [k.text, title(n), num(m3)]) : []),
    [k.text, ...(several ? [k.by.size > 1 ? t('bar2.vol.all-phases') : title([...k.by.keys()][0])] : []), num(k.all)]]), ...(list.length > 1 ? [[t('rep.total'), ...(several ? [''] : []), num(v.total)]] : [])];
  const cells = rows.map((r) => [...(several ? [title(r.phase)] : []), t(r.kind === 'footing' ? 'bar2.vol.footing' : 'rc.kind.' + r.kind), r.name, String(r.count), r.strength.text, num(r.gross * r.count), num((r.gross - r.net) * r.count), num(r.net * r.count)]);
  const sum = (f) => num(rows.reduce((s, r) => s + f(r) * r.count, 0));
  const full = [head([...(several ? ['phase'] : []), 'kind', 'name', 'count', 'strength', 'gross', 'off', 'net']), ...cells, [t('rep.total'), ...Array(several ? 4 : 3).fill(''), sum((r) => r.gross), sum((r) => r.gross - r.net), num(v.total)]];
  const w = several ? 1 : 0, decks = rows.filter((r) => r.ribs !== undefined), cut = decks.filter((r) => r.ribs > 0), solid = decks.filter((r) => r.solid), names = (l) => few(l.map((r) => r.name));
  return { order: rows.length ? order : [], list: rows.length ? full : [], numeric: { order: [1 + w], list: [2, 4, 5, 6].map((k) => k + w) },
    notes: [...(rows.length ? [t('bar2.vol.note.once'), t('bar2.vol.note.steel')] : []), ...(cut.length ? [t('bar2.vol.note.ribs', { v: say(cut.reduce((s, r) => s + r.ribs, 0)), list: names(cut) })] : []), ...(solid.length ? [t('bar2.vol.note.solid', { list: names(solid) })] : []), ...(decks.length ? [t('bar2.vol.note.deck')] : []), ...(v.inside.length ? [t('bar2.vol.note.inside', { list: few(v.inside) })] : []), ...v.left, ...(v.pans ? [t('bar2.vol.left.pans', { v: say(v.pans) })] : []), t(decks.length ? 'bar2.vol.note.rest.deck' : 'bar2.vol.note.rest')] };
}

export function volumeNote(state, built, marks) {
  const v = concreteVolumes(state, built, marks), by = new Map((v?.rows || []).flatMap((r) => r.ids.map((id) => [id, r])));
  return (id) => { const r = by.get(id); if (!r) return ''; const m = (x) => x.toFixed(3), deck = (r.ribs > 0 ? ' ' + t('bar2.vol.sheet.ribs', { v: m(r.ribs) }) : '') + (r.solid ? ' ' + t('bar2.vol.sheet.solid') : ''); return (r.gross - r.net < 0.0005 ? t('bar2.vol.sheet', { v: m(r.net) }) : t('bar2.vol.sheet.shared', { v: m(r.net), gross: m(r.gross), off: m(r.gross - r.net) })) + deck; };
}
