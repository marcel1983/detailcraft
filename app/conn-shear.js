/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-shear.js — more ways to make shear tabs and clip angles: at tube columns, with two columns of bolts, extended, and one plate through a tube for two beams.
 * The builders are in connections.js; here are the later settings (a connection has them only once they are set), what a new one starts with, and the pairs.
 */
import { defineParams, findBeamEnds, DEFAULTS_OF } from './connections.js';
import { extendKind, allParams, takenBeamEnds, newOne, setting } from './conn-kinds.js';
import { getProfile } from './profiles.js';
import { voffFor, norm, sub, dot, frame } from './geom.js';
import { dimStyle } from './dim-style.js';
import { BENT, BENT_NEW } from './conn-webplate.js';   // a plate on the web alone, bent plates at an angle

const memberOf = (state, id) => state.members.find((m) => m.id === id);
/** 'RHS' or 'CHS' when the support is a tube column, else null. */
export function tubeColumn(state, id, by = null) {
  const m = by ? by.get(id) : memberOf(state, id), k = m?.type === 'column' ? getProfile(m.profile, state.profiles)?.kind : null;
  return k === 'RHS' || k === 'CHS' ? k : null;
}
/** What a new shear tab is welded with: five eighths of its plate, so that the plate bends before the weld breaks (AISC Manual, Part 10), up to a whole sixteenth of an inch or millimeter. */
const tabStart = (tp = DEFAULTS_OF.sheartab.tp) => { const step = dimStyle().units === 'ftin' ? 25.4 / 16 : 1, w = Math.ceil(0.625 * tp / step - 1e-6) * step; return w > DEFAULTS_OF.sheartab.weld ? { weld: w } : {}; };
/** How wide a side of a rectangular tube is flat for a new joint: between the corners the model draws, or those of 2.25 times the nominal wall where they are bigger. */
export const tubeFlat = (C, side) => side - 2 * Math.max(C.ro || 2 * C.t, 2.25 * C.t / 0.93);
const isTube = (x) => ['RHS', 'CHS'].includes(x.profile(x.c.column)?.kind);

defineParams({
  tubeWay: { label: 'sj.param.tube-way', help: 'sj.help.tube-way', choices: [0, 1, 2] },
  thruOut: { label: 'sj.param.thru-out', help: 'sj.help.thru-out' },
  thruGap: { label: 'sj.param.thru-gap', help: 'sj.help.thru-gap' },
  webStag: { label: 'sj.param.web-stag', help: 'sj.help.web-stag', choices: [0, 1] },
  tabExt: { label: 'sj.param.tab-ext', help: 'sj.help.tab-ext' },
  colJoin: { label: 'sj.param.col-join', help: 'sj.help.col-join', choices: [0, 1, 2] },
});

/** Between which heights a shear tab's plate is, as its bolts are: [lo, hi]. */
function bandOf(state, by, c, p) {
  const m = by.get(c.beam), s = m && getProfile(m.profile, state.profiles); if (!s) return null;
  const q = { ...DEFAULTS_OF.sheartab, ...p }, h = (Math.max(1, Math.round(q.rows)) - 1) * q.pitch / 2 + q.edge, z = m[c.end][2] + voffFor(m.position, s.depth) + q.ev + (q.lift || 0); return [z - h, z + h];
}
const meets = (a, b) => !!a && !!b && a[0] < b[1] && b[0] < a[1];

/** A template's numbers on a joint: how the plate or the angles meet a tube is the column's matter, not the template's. */
const fitTo = (key, off, on) => (state, c, params, ctx) => {
  const kind = tubeColumn(state, c.column, ctx?.by), p = { ...params }, changes = [], set = (to, why = kind ? 'sj.why.tube' : 'sj.why.no-tube') => { changes.push({ key, from: p[key] ?? off, to, why }); p[key] = to; };
  if (kind && !p[key]) set(on); else if (!kind && key === 'tubeWay' && p[key]) set(off);
  if (kind && key === 'tubeWay' && p.tubeWay === 2) {   // one plate through a tube at a height: not two that cross. ctx.through: those given one just now, at joints fitted together
    const by = ctx?.by || new Map(state.members.map((m) => [m.id, m])), now = ctx ? (ctx.through ||= new Map()) : new Map(), mine = bandOf(state, by, c, p), partner = (o) => o.extra?.shareWith === c.id || c.extra?.shareWith === o.id;
    if (state.connections.some((o) => o.id !== c.id && o.type === 'sheartab' && o.column === c.column && !partner(o) && (now.has(o.id) || setting(o, 'tubeWay') === 2) && meets(mine, bandOf(state, by, o, now.get(o.id) || allParams(o))))) set(1, 'sj.why.thru-taken'); else now.set(c.id, p);
  }
  return { params: p, changes, skip: null };
};

const GUEST_OFF = new Set(['tp', 'weld', 'flip', 'plateGrade', 'thruGap', 'thruOut', 'edge']);   // the plate is the other connection's
extendKind('sheartab', {
  labels: { webCols: 'sj.param.tab-cols' },
  params: { tubeWay: 0, thruOut: 20, thruGap: 3, webCols: 1, webPitchX: 75, webStag: 0, tabExt: 0 },
  methods: [{ when: (c) => setting(c, 'tubeWay') === 2, scans: true }],
  starts: (state, c) => ({ ...(tubeColumn(state, c.column) ? { tubeWay: 1 } : {}), ...tabStart(c.params?.tp) }),
  fit: fitTo('tubeWay', 0, 1),
  notFor: (k, n, x) => k === 'tubeWay' && n === 0 && isTube(x),   // a tube has no way for a tab that says neither: only older connections do
  hides: (p, k, x) => (k === 'tubeWay' && !isTube(x)) || ((k === 'thruOut' || k === 'thruGap') && (p.tubeWay !== 2 || !isTube(x))) || ((k === 'webPitchX' || k === 'webStag') && !(p.webCols > 1)) || (!!x.c.extra?.shareWith && p.tubeWay === 2 && GUEST_OFF.has(k)),
  extra: {   // shareWith: the connection whose plate goes through the tube to this one's beam
    clean: (raw) => (typeof raw.shareWith === 'string' && /^[A-Za-z][\w-]{0,39}$/.test(raw.shareWith) ? { shareWith: raw.shareWith } : null),
    mapIds: (x, { conn }) => { const id = conn(x.shareWith); return id ? { shareWith: id } : null; },
    template: () => null, like: () => null,
  },
});
/**
 * Clip angles on a rectangular tube: the first of these pairs whose legs and welds lie on the flat of the wall, the long leg on the beam's web; none: the usual one, and the joint says so. The flat is
 * counted between corners of 2.25 times the nominal wall, as for the workable flat of an HSS; a wall of A500 is worked out with 0.93 of that.
 */
function anglesFor(state, c) {
  const col = memberOf(state, c.column), beam = memberOf(state, c.beam), C = col && getProfile(col.profile, state.profiles), B = beam && getProfile(beam.profile, state.profiles), D = DEFAULTS_OF.clipangle;
  if (C?.kind !== 'RHS' || B?.kind !== 'I') return {};
  const d = norm(sub(beam[c.end === 'start' ? 'end' : 'start'], beam[c.end])), f = frame(col.start, col.end, col.rotation || 0), side = Math.abs(dot(d, f.u)) > Math.abs(dot(d, f.v)) ? C.h : C.b, flat = tubeFlat(C, side), p = { ...D, ...c.params };
  const name = [p.angle, 'L4x3-1/2x3/8', 'L4x3x3/8', 'L3-1/2x2-1/2x3/8'].find((n) => { let a = null; try { a = getProfile(n, state.profiles); } catch { a = null; } return a?.kind === 'L' && B.tw + 2 * ((p.legs ? a.h ?? a.b : a.b) + p.weld) <= flat; });
  return name && name !== p.angle ? { angle: name } : {};
}
extendKind('clipangle', {
  labels: { webCols: 'sj.param.tab-cols' },
  params: { colJoin: 0, webCols: 1, webPitchX: 75, ...BENT_NEW },
  methods: [BENT.method],
  starts: (state, c) => (tubeColumn(state, c.column) ? { colJoin: 1, ...anglesFor(state, c) } : c.params?.seat === 1 ? {} : BENT.starts(state, c)),
  fit(state, c, params, ctx) {
    const r = fitTo('colJoin', 0, 1)(state, c, params, ctx), s = r.params.seat === 1 || r.changes.length ? {} : BENT.starts(state, c);
    if (!s.caSkew || r.params.caSkew === 1) return r;
    return { params: { ...r.params, ...s }, changes: Object.keys(s).map((key) => ({ key, from: r.params[key] ?? 0, to: s[key], why: 'sj.why.skew' })), skip: null };
  },
  notFor: (k, n, x) => k === 'colJoin' && n === 0 && isTube(x),   // no way in for the nuts
  hides: (p, k) => BENT.hides(p, k) || (p.seat === 1 && ['colJoin', 'webCols', 'webPitchX'].includes(k)) || (k === 'webPitchX' && !(p.webCols > 1)) || (k === 'webCols' && p.webWeld === 1) || (k === 'gCol' && p.colJoin > 0),
});

/**
 * Plates through the tube columns among `refs` (ids of beams, columns or connections): { add: [rows of new tabs], set: [ids to change], pairs: [[owner, guest]] }, a tab that is not there yet
 * told as 'beam:end', moves: [{ key, from, to }] (ev), tall: [[owner, guest]] }. Two level beams in line across a column get one plate; only shear tabs are changed. Where that plate would run
 * past the flat part of one of the two webs, a bolt group is moved to where it does not (moves); where no height does, the pair is in `tall`.
 * blocked: [{ key, by }] ends left as they are, for the plate of `by` goes through the tube at their height already, or is about to: two plates cannot cross. Beams in line come first.
 */
export function planThrough(state, refs) {
  const by = new Map(state.members.map((m) => [m.id, m])), conns = new Map(state.connections.filter((c) => c.type === 'sheartab').map((c) => [c.beam + ':' + c.end, c])), taken = takenBeamEnds(state.connections), at = new Map();
  for (const j of findBeamEnds(state)) if (!j.girder && tubeColumn(state, j.column, by)) { const k = j.beam + ':' + j.end, c = conns.get(k); if (c || !taken.has(k)) (at.get(j.column) || at.set(j.column, []).get(j.column)).push({ ...j, key: k, conn: c || null }); }
  const add = [], set = [], pairs = [], moves = [], tall = [], blocked = [];
  const web = (j) => { const m = by.get(j.beam), s = getProfile(m.profile, state.profiles), p = j.conn ? allParams(j.conn) : DEFAULTS_OF.sheartab, z = m[j.end][2] + voffFor(m.position, s.depth), half = s.depth / 2 - s.tf - (s.r || 0); return { key: j.conn?.id || j.key, from: p.ev, lift: p.lift || 0, z, lo: z - half, hi: z + half, at: z + p.ev + (p.lift || 0), h: (Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge }; };
  /** Do the two bolt groups' plates, at heights a and b, lie on the flat of both webs? */
  const both = (P, Q, a, b) => Math.min(a - P.h, b - Q.h) >= Math.max(P.lo, Q.lo) - 1e-6 && Math.max(a + P.h, b + Q.h) <= Math.min(P.hi, Q.hi) + 1e-6;
  const lineUp = (P, Q, moves, tall) => {
    if (both(P, Q, P.at, Q.at)) return;
    const mid = (Math.max(P.lo, Q.lo) + Math.min(P.hi, Q.hi)) / 2, to = [P.at, Q.at, mid].find((z) => both(P, Q, z, z));   // beside one of them as it is, else in the middle of what the webs share
    if (to === undefined) tall.push([P.key, Q.key]);
    else for (const S of [P, Q]) { const ev = Math.round((to - S.z - S.lift) * 100) / 100; if (Math.abs(ev - S.from) > 0.005) moves.push({ key: S.key, from: S.from, to: ev }); }
  };
  for (const list of at.values()) {
    const line = (j) => { const m = by.get(j.beam); return Math.abs(m.start[2] - m.end[2]) < 1 && getProfile(m.profile, state.profiles)?.kind === 'I'; }, done = new Set(), groups = [];
    for (const j of list) {
      if (done.has(j) || !(refs.has(j.beam) || refs.has(j.column) || (j.conn && refs.has(j.conn.id)))) continue;
      const o = line(j) ? list.find((q) => q !== j && !done.has(q) && line(q) && Math.abs(by.get(q.beam)[q.end][2] - by.get(j.beam)[j.end][2]) < 600 && q.away[0] * j.away[0] + q.away[1] * j.away[1] < -0.9999) : null;
      const two = o ? [j, o].sort((a, b) => list.indexOf(a) - list.indexOf(b)) : [j];
      const its = { two, pair: !!o, moves: [], tall: [], change: two.filter((q) => !q.conn || setting(q.conn, 'tubeWay') !== 2 || (o && !two.some((r) => r.conn?.extra?.shareWith))) };
      for (const q of two) done.add(q); if (o) lineUp(web(two[0]), web(two[1]), its.moves, its.tall); groups.push(its);
    }
    // the plates that are through the tube, and one group after another: what would cross one of them stays as it is
    const nameOf = (q) => q.conn?.id || q.key, bands = (g) => g.two.map((q) => { const w = web(q), to = g.moves.find((m) => m.key === w.key)?.to ?? w.from, at = w.z + to + w.lift; return { q, band: [at - w.h, at + w.h] }; });
    const through = list.filter((q) => q.conn && setting(q.conn, 'tubeWay') === 2 && !groups.some((g) => g.two.includes(q) && g.change.length)).map((q) => ({ q, band: bandOf(state, by, q.conn, allParams(q.conn)) }));
    for (const g of [...groups.filter((x) => x.pair), ...groups.filter((x) => !x.pair)]) {
      const mine = bands(g), hit = g.change.length && through.find((x) => !g.two.includes(x.q) && mine.some((y) => meets(x.band, y.band))); if (hit) { blocked.push(...g.change.map((q) => ({ key: nameOf(q), by: nameOf(hit.q) }))); continue; }
      through.push(...mine);
      for (const q of g.change) if (!q.conn) add.push({ type: 'sheartab', beam: q.beam, end: q.end, column: q.column, params: { tubeWay: 2, ...tabStart() } }); else set.push(q.conn.id);
      if (g.pair) pairs.push(g.two.map(nameOf)); moves.push(...g.moves); tall.push(...g.tall);
    }
  }
  return { add, set: [...new Set(set)], pairs, moves, tall, blocked };
}
/** Does what planThrough says, in one edit: the ids of the tabs. */
export function makeThrough(tx, plan) {
  const ids = new Map();
  for (const r of plan.add) ids.set(r.beam + ':' + r.end, tx.addConnection(newOne(tx.s, r)));
  for (const id of plan.set) tx.updateConnection(id, { tubeWay: 2 });
  for (const m of plan.moves) tx.updateConnection(ids.get(m.key) || m.key, { ev: m.to });
  for (const pair of plan.pairs) {
    const [own, guest] = pair.map((k) => ids.get(k) || k);
    if (tx.s.connections.find((c) => c.id === own)?.extra?.shareWith === guest) continue;   // it is so already, the other way round
    tx.setConnFields(own, { extra: null }); tx.setConnFields(guest, { extra: { shareWith: own } });
  }
  return [...new Set([...ids.values(), ...plan.set, ...plan.pairs.flat().map((k) => ids.get(k) || k)])];
}
