/* SPDX-License-Identifier: Apache-2.0 */
/**
 * near.mjs — when somebody who works in one zone (app/zones.js) changes a piece that a joint holds to a piece outside of it, that joint follows, and with it the plate, the holes or the cut on the other piece, though nothing of
 * that one was written. It cannot be refused without tying up every border, so whoever works in the zone of the other piece is told: now, or when he comes in. (server/room.mjs)
 *
 *   const N = new Near(room);   N.people = [{ id, zones: [zone ..] }]      who works in which zones (projects.mjs says it when the project opens and when it changes)
 *   N.before(who, ops) → what the edit moves, to be asked before it goes in      N.after(who, moved)      told: `warn` { dc: 'near', by, n, list: [{ what, on }], at }
 * The same piece is said again to the same person only after AGAIN: one who tries where a beam looks best makes many edits.
 */
import { listedMembers } from '../app/conn-kinds.js';
import { placeIn, covered } from '../app/zones.js';
import { placeOf } from '../app/site-places.js';

const AGAIN = 600e3, QUIET = new Set(['name', 'phase', 'locked', 'note', 'finish', 'color', 'attach', 'asmAs', 'holes', 'preps', 'studs', 'camber', 'material']), MOST = 20;

export class Near {
  constructor(room) { this.R = room; this.people = []; this.told = new Map(); }
  /** The members an edit of somebody with zones changes in form or place. */
  before(who, ops) {
    if (!who.zones || !this.people.some((p) => p.id !== who.id)) return null; const out = new Set();
    for (const op of ops) if (op.path?.[0] === 'members' && op.path[1]?.[0] === '#' && !QUIET.has(op.path[2])) out.add(op.path[1].slice(1));
    return out.size ? out : null;
  }
  after(who, moved) {
    if (!moved) return;
    const { state } = this.R.model, by = new Map(state.members.map((m) => [m.id, m])), pairs = new Map(), place = new Map(), at = (m) => { if (!place.has(m.id)) place.set(m.id, placeIn(state, 'members', m)); return place.get(m.id); };
    for (const c of state.connections) { const l = listedMembers(c), mine = l.filter((id) => moved.has(id)); if (mine.length) for (const id of l) { const m = by.get(id); if (m && !moved.has(id) && !covered(who.places || [], at(m))) pairs.set(mine[0] + ' ' + id, [by.get(mine[0]), m]); } }
    if (!pairs.size) return;
    const t = this.R.now(), of = (m) => { let where = ''; try { where = placeOf(state, m.start, m.end).slice(0, 60); } catch { /* without it */ } return { list: 'members', id: m.id, type: String(m.type || ''), profile: String(m.profile || '').slice(0, 80), ...(where ? { place: where } : {}) }; };
    if (this.told.size > 5000) this.told.clear();
    for (const p of this.people) {
      if (p.id === who.id) continue;
      const l = [...pairs].filter(([k, [, m]]) => { const key = [who.id, p.id, k].join(' '); if (t - (this.told.get(key) ?? -Infinity) < AGAIN || !covered(p.zones, at(m))) return false; this.told.set(key, t); return true; }); if (!l.length) continue;
      const b = { dc: 'near', by: who.name, n: l.length, at: new Date(t).toISOString(), list: l.slice(0, MOST).map(([, [m, on]]) => ({ what: of(m), on: of(on) })) }, to = [...this.R.conns].filter(([, x]) => x.who.id === p.id);
      if (to.length) for (const [conn] of to) this.R.send(conn, { t: 'warn', b }); else this.R.large.tell(p.id, b);
    }
  }
}
