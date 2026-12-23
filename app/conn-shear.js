/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-shear.js — more ways to make shear tabs and clip angles: at tube columns, with two columns of bolts, extended, and one plate through a tube for two beams.
 * The builders are in connections.js; here are the later settings (a connection has them only once they are set), what a new one starts with, and the pairs.
 */
import { defineParams, findBeamEnds, DEFAULTS_OF } from './connections.js';
import { extendKind, allParams, takenBeamEnds } from './conn-kinds.js';
import { getProfile } from './profiles.js';
import { voffFor } from './geom.js';
import { BENT, BENT_NEW } from './conn-webplate.js';   // a plate on the web alone, bent plates at an angle

const memberOf = (state, id) => state.members.find((m) => m.id === id);
/** 'RHS' or 'CHS' when the support is a tube column, else null. */
export function tubeColumn(state, id, by = null) {
  const m = by ? by.get(id) : memberOf(state, id), k = m?.type === 'column' ? getProfile(m.profile, state.profiles)?.kind : null;
  return k === 'RHS' || k === 'CHS' ? k : null;
}
const isTube = (x) => ['RHS', 'CHS'].includes(x.profile(x.c.column)?.kind);

defineParams({
  tubeWay: { label: 'sj.param.tube-way', help: 'sj.help.tube-way', choices: [0, 1, 2] },
  thruOut: { label: 'sj.param.thru-out', help: 'sj.help.thru-out' },
  thruGap: { label: 'sj.param.thru-gap', help: 'sj.help.thru-gap' },
  webStag: { label: 'sj.param.web-stag', help: 'sj.help.web-stag', choices: [0, 1] },
  tabExt: { label: 'sj.param.tab-ext', help: 'sj.help.tab-ext' },
  colJoin: { label: 'sj.param.col-join', help: 'sj.help.col-join', choices: [0, 1, 2] },
});

/** A template's numbers on a joint: how the plate or the angles meet a tube is the column's matter, not the template's. */
const fitTo = (key, off, on) => (state, c, params, ctx) => {
  const kind = tubeColumn(state, c.column, ctx?.by), p = { ...params }, changes = [], set = (to) => { changes.push({ key, from: p[key] ?? off, to, why: kind ? 'sj.why.tube' : 'sj.why.no-tube' }); p[key] = to; };
  if (kind && !p[key]) set(on); else if (!kind && key === 'tubeWay' && p[key]) set(off);
  return { params: p, changes, skip: null };
};

const GUEST_OFF = new Set(['tp', 'weld', 'flip', 'plateGrade', 'thruGap', 'thruOut', 'edge']);   // the plate is the other connection's
extendKind('sheartab', {
  labels: { webCols: 'sj.param.tab-cols' },
  params: { tubeWay: 0, thruOut: 20, thruGap: 3, webCols: 1, webPitchX: 75, webStag: 0, tabExt: 0 },
  methods: [{ when: (c) => allParams(c).tubeWay === 2, scans: true }],
  starts: (state, c) => (tubeColumn(state, c.column) ? { tubeWay: 1 } : {}),
  fit: fitTo('tubeWay', 0, 1),
  hides: (p, k, x) => (k === 'tubeWay' && !isTube(x)) || ((k === 'thruOut' || k === 'thruGap') && (p.tubeWay !== 2 || !isTube(x))) || ((k === 'webPitchX' || k === 'webStag') && !(p.webCols > 1)) || (!!x.c.extra?.shareWith && p.tubeWay === 2 && GUEST_OFF.has(k)),
  extra: {   // shareWith: the connection whose plate goes through the tube to this one's beam
    clean: (raw) => (typeof raw.shareWith === 'string' && /^[A-Za-z][\w-]{0,39}$/.test(raw.shareWith) ? { shareWith: raw.shareWith } : null),
    mapIds: (x, { conn }) => { const id = conn(x.shareWith); return id ? { shareWith: id } : null; },
    template: () => null, like: () => null,
  },
});
extendKind('clipangle', {
  labels: { webCols: 'sj.param.tab-cols' },
  params: { colJoin: 0, webCols: 1, webPitchX: 75, ...BENT_NEW },
  methods: [BENT.method],
  starts: (state, c) => (tubeColumn(state, c.column) ? { colJoin: 1 } : c.params?.seat === 1 ? {} : BENT.starts(state, c)),
  fit(state, c, params, ctx) {
    const r = fitTo('colJoin', 0, 1)(state, c, params, ctx), s = r.params.seat === 1 || r.changes.length ? {} : BENT.starts(state, c);
    if (!s.caSkew || r.params.caSkew === 1) return r;
    return { params: { ...r.params, ...s }, changes: Object.keys(s).map((key) => ({ key, from: r.params[key] ?? 0, to: s[key], why: 'sj.why.skew' })), skip: null };
  },
  hides: (p, k) => BENT.hides(p, k) || (p.seat === 1 && ['colJoin', 'webCols', 'webPitchX'].includes(k)) || (k === 'webPitchX' && !(p.webCols > 1)) || (k === 'webCols' && p.webWeld === 1) || (k === 'gCol' && p.colJoin > 0),
});

/**
 * Plates through the tube columns among `refs` (ids of beams, columns or connections): { add: [rows of new tabs], set: [ids to change], pairs: [[owner, guest]] }, a tab that is not there yet
 * told as 'beam:end', moves: [{ key, from, to }] (ev), tall: [[owner, guest]] }. Two level beams in line across a column get one plate; only shear tabs are changed. Where that plate would run
 * past the flat part of one of the two webs, a bolt group is moved to where it does not (moves); where no height does, the pair is in `tall`.
 */
export function planThrough(state, refs) {
  const by = new Map(state.members.map((m) => [m.id, m])), conns = new Map(state.connections.filter((c) => c.type === 'sheartab').map((c) => [c.beam + ':' + c.end, c])), taken = takenBeamEnds(state.connections), at = new Map();
  for (const j of findBeamEnds(state)) if (!j.girder && tubeColumn(state, j.column, by)) { const k = j.beam + ':' + j.end, c = conns.get(k); if (c || !taken.has(k)) (at.get(j.column) || at.set(j.column, []).get(j.column)).push({ ...j, key: k, conn: c || null }); }
  const add = [], set = [], pairs = [], moves = [], tall = [];
  const web = (j) => { const m = by.get(j.beam), s = getProfile(m.profile, state.profiles), p = j.conn ? allParams(j.conn) : DEFAULTS_OF.sheartab, z = m[j.end][2] + voffFor(m.position, s.depth), half = s.depth / 2 - s.tf - (s.r || 0); return { key: j.conn?.id || j.key, from: p.ev, lift: p.lift || 0, z, lo: z - half, hi: z + half, at: z + p.ev + (p.lift || 0), h: (Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge }; };
  /** Do the two bolt groups' plates, at heights a and b, lie on the flat of both webs? */
  const both = (P, Q, a, b) => Math.min(a - P.h, b - Q.h) >= Math.max(P.lo, Q.lo) - 1e-6 && Math.max(a + P.h, b + Q.h) <= Math.min(P.hi, Q.hi) + 1e-6;
  const lineUp = (P, Q) => {
    if (both(P, Q, P.at, Q.at)) return;
    const mid = (Math.max(P.lo, Q.lo) + Math.min(P.hi, Q.hi)) / 2, to = [P.at, Q.at, mid].find((z) => both(P, Q, z, z));   // beside one of them as it is, else in the middle of what the webs share
    if (to === undefined) tall.push([P.key, Q.key]);
    else for (const S of [P, Q]) { const ev = Math.round((to - S.z - S.lift) * 100) / 100; if (Math.abs(ev - S.from) > 0.005) moves.push({ key: S.key, from: S.from, to: ev }); }
  };
  for (const list of at.values()) {
    const line = (j) => { const m = by.get(j.beam); return Math.abs(m.start[2] - m.end[2]) < 1 && getProfile(m.profile, state.profiles)?.kind === 'I'; }, done = new Set();
    for (const j of list) {
      if (done.has(j) || !(refs.has(j.beam) || refs.has(j.column) || (j.conn && refs.has(j.conn.id)))) continue;
      const o = line(j) ? list.find((q) => q !== j && !done.has(q) && line(q) && Math.abs(by.get(q.beam)[q.end][2] - by.get(j.beam)[j.end][2]) < 600 && q.away[0] * j.away[0] + q.away[1] * j.away[1] < -0.9999) : null;
      const two = o ? [j, o].sort((a, b) => list.indexOf(a) - list.indexOf(b)) : [j];
      for (const q of two) { done.add(q); if (!q.conn) add.push({ type: 'sheartab', beam: q.beam, end: q.end, column: q.column, params: { tubeWay: 2 } }); else if (allParams(q.conn).tubeWay !== 2 || (o && !two.some((r) => r.conn?.extra?.shareWith))) set.push(q.conn.id); }
      if (o) { pairs.push(two.map((q) => q.conn?.id || q.key)); lineUp(web(two[0]), web(two[1])); }
    }
  }
  return { add, set: [...new Set(set)], pairs, moves, tall };
}
/** Does what planThrough says, in one edit: the ids of the tabs. */
export function makeThrough(tx, plan) {
  const ids = new Map();
  for (const r of plan.add) ids.set(r.beam + ':' + r.end, tx.addConnection(r));
  for (const id of plan.set) tx.updateConnection(id, { tubeWay: 2 });
  for (const m of plan.moves) tx.updateConnection(ids.get(m.key) || m.key, { ev: m.to });
  for (const pair of plan.pairs) {
    const [own, guest] = pair.map((k) => ids.get(k) || k);
    if (tx.s.connections.find((c) => c.id === own)?.extra?.shareWith === guest) continue;   // it is so already, the other way round
    tx.setConnFields(own, { extra: null }); tx.setConnFields(guest, { extra: { shareWith: own } });
  }
  return [...new Set([...ids.values(), ...plan.set, ...plan.pairs.flat().map((k) => ids.get(k) || k)])];
}
