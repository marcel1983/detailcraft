/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-apart.js — a joint made with a connection of the user's taken apart: its plates, bolts, holes, cuts and welds become loose ones that can be changed by hand,
 * and made into a connection again (own-read.js). No DOM. Millimeters.
 *
 *   planApart(state, id) → { ok, why? }          worked out on a copy: refused when what would be left is not the same steel, piece by piece
 *   takeApart(tx, built, state, id) → [member ids]     inside model.change, after planApart said yes; takeAll the same for several joints
 *   differsFrom(built, after, state, got)              what is not the same after it, in words
 */
import { add, sub, mul, dot, len, frame } from './geom.js';
import { Model } from './model.js';
import { build } from './build.js';
import { seat } from './hand-welds.js';
import { otherFace } from './own-contact.js';
import { ownOf } from './own-carry.js';
import { ROLES } from './own-def.js';
import { jointSteel, sameSteel } from './own-same.js';
import { t } from './i18n.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const rolesOf = (c, own) => Object.fromEntries(ROLES[own.place].map((r) => [r, { beam: c.beam, support: c.column, a: c.a, b: c.b, column: c.column }[r]]));

const partsOf = (state, built, id) => { const c = state.connections.find((x) => x.id === id), own = ownOf(state, c), roles = rolesOf(c, own); return { id, c, own, roles, mine: own.pieces.map((d) => ({ d, p: built.byId.get(id + '.' + d.key) })).filter((x) => x.p), made: built.infos.get(id).welds || own.welds.map((_, i) => i), runs: built.infos.get(id).runs || [], now: new Map(Object.entries(roles)), out: { id, pieces: [], bolts: [], welds: [] } }; };   // made: the welds there are here (own-def.js when)

/** Several joints at once: the members' ends first, since a hole is measured from its member's end. → [{ id, pieces, bolts, welds }] of what took each one's place. */
export function takeAll(tx, built, state, ids) {
  const list = ids.map((id) => partsOf(state, built, id)); tx.removeConnections(ids);
  // the members stop where their steel does, with the joints' holes and cuts in them
  const each = (fn) => { for (const J of list) for (const m of new Set(Object.values(J.roles))) fn(J, m, built.byId.get(m)); };
  each(({ c }, m, part) => {
    if (m === c.column && c.type !== 'ownfoot') return;
    const was = tx.s.members.find((x) => x.id === m), e = c.end || (m === c.a ? c.aEnd : c.bEnd), end = (e === 'start' ? part.start : part.end).map(r3); if (!c.extra?.adds && len(sub(end, was[e])) > 0.02) tx.updateMember(m, { [e]: end });
  });
  each(({ id, c }, m, part) => {
    const was = tx.s.members.find((x) => x.id === m), line = frame(was.start, was.end, was.rotation || 0);
    for (const h of part.holes.filter((q) => q.conn === id)) { const { conn, id: _, member, ...rest } = h; tx.addHole(m, { ...rest, x: r3(dot(sub(add(part.frame.o, mul(part.frame.x, h.x)), line.o), line.x)) }); }
    for (const q of part.cuts.filter((x) => x.conn && x.kind === 'cope' && m === c.beam && x.end === c.end)) tx.addCut(m, { kind: 'cope', end: q.end, side: q.side, length: q.length, depth: q.depth });
  });
  const later = [];
  for (const { id, own, roles, mine, made, runs, now, out } of list) {
    const root = (d) => { let k = d.on; for (let n = 0; k && !roles[k] && n < 99; n++) k = own.pieces.find((q) => q.key === k)?.on; return k; };
    const soldered = new Set(), recs = built.welds.filter((w) => w.conn === id && !w.hand), recOf = (i) => recs[made.indexOf(i)] || null;
    for (const { d, p } of mine) {
      const m = tx.addMember({ type: d.profile ? 'beam' : 'plate', profile: p.profileName, material: p.material, start: p.start, end: p.end, rotation: p.rotation, position: 'middle', name: d.name, ...(p.outline ? { outline: p.outline } : {}) });
      now.set(d.key, m); out.pieces.push(m); for (const h of p.holes) { const { conn, id: _, member, ...rest } = h; tx.addHole(m, rest); }
    }
    for (const { d, p } of mine) if (d.on) {   // the weld a part has with what it is welded to is as long as the part, on both sides: only one that is so becomes that
      const i = own.welds.findIndex((w, k) => made.includes(k) && !soldered.has(k) && w.along && w.both && !w.field && !w.all && w.kind === 'fillet' && w.on[1] === d.key && w.on[0] === d.on && root(d) === d.on && Math.abs((recOf(k)?.length || 0) - 2 * p.length) < 1), rec = i >= 0 ? recOf(i) : null;
      tx.setAttach([now.get(d.key)], now.get(root(d)) || null, rec?.size || 0); if (rec?.size) soldered.add(i);
    }
    for (const b of built.bolts.filter((q) => q.conn === id)) { if (b.shop) throw new Error(t('own.apart.no', { why: t('own.same.bolts') })); out.bolts.push(tx.addBolt({ d: b.d, length: b.length, grade: b.grade, kind: b.kind, head: b.head, axis: b.axis, phase: b.phase })); }
    own.welds.forEach((w, i) => {
      if (!made.includes(i) || soldered.has(i)) return; const rec = recOf(i); if (!runs[i] || !rec.size && w.kind === 'fillet') throw new Error(t('own.apart.no', { why: t('own.apart.weld') }));
      later.push({ w, rec, runs: runs[i], on: w.on.map((k) => now.get(k)), out });
    });
  }
  if (later.length) {
    const b = build(tx.s);
    for (const { w, rec, runs, on, out } of later) {
      const seated = (path) => { const l = [on[1], on[0]].map((k) => seat(b.byId.get(k), path)); return l.find((s) => s.kind === 'edge') || l[0]; };
      // all round a plate that stands on the other: down one face, round its end and back up the other, as one line that closes
      const whole = (path) => { if (!w.around || len(sub(path[0], path.at(-1))) < 0.01) return path; const o = [on[1], on[0]].map((k) => otherFace(b.byId.get(k), path)).find(Boolean); return o ? [...path, ...o.reverse(), path[0]] : path; };
      for (const q of runs) out.welds.push(tx.addWeld({ on, at: seated(whole(q.path)), type: w.kind, ...(rec.size ? { size: rec.size } : {}), ...(q.both ? { sides: 'both' } : {}), ...(w.field ? { field: true } : {}), ...(w.all ? { allRound: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}) }));
    }
  }
  return list.map((J) => J.out);
}
export const takeApart = (tx, built, state, id) => takeAll(tx, built, state, [id])[0].pieces;

/** What is not the same as before in the place of a joint that was taken apart: [] when all is. */
export function differsFrom(built, after, state, got) {
  const c = state.connections.find((x) => x.id === got.id), own = ownOf(state, c), members = [...new Set(Object.values(rolesOf(c, own)))], mine = new Set(got.pieces), bolts = new Set(got.bolts), welds = new Set(got.welds);
  return sameSteel(jointSteel(built, { parts: own.pieces.map((d) => got.id + '.' + d.key), members, bolts: (b) => b.conn === got.id, welds: (w) => w.conn === got.id && !w.hand }), jointSteel(after, { parts: got.pieces, members, bolts: (q) => bolts.has(q.loose), welds: (w) => (w.hand ? welds.has(w.hand) : !w.conn && w.between.some((k) => mine.has(k))) }));
}

export function planApart(state, id) {
  const c = state.connections.find((x) => x.id === id), own = c && ownOf(state, c); if (!own) return { ok: false, why: t('own.apart.no', { why: t('own.apart.only') }) };
  const built = build(state), bad = built.problems.find((p) => p.ref === id && p.hard); if (bad || !built.infos.has(id)) return { ok: false, why: t('own.apart.no', { why: bad?.text || '' }) };
  const trial = new Model(structuredClone(state)); let got;
  try { trial.change('apart', (tx) => { got = takeAll(tx, built, state, [id])[0]; }); } catch (e) { return { ok: false, why: e.message }; }
  const differs = differsFrom(built, build(trial.state), state, got); return differs.length ? { ok: false, why: t('own.apart.no', { why: differs.join('; ') }) } : { ok: true };
}
