/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plant-list.mjs — racks, platforms, guards and ladders in one open project (server/room.mjs). A window sends them as one list (app/live.js), so who sends it could take with it what somebody else put there a moment before.
 * Here is kept who wrote which record, and a list made without having seen the newest of somebody else's is refused.
 *
 *   P.start(q)     the model was read again, as it is after edit q      P.note(edit)   after it went in
 *   P.why(list, seen, c) → { code: 'changed', by } | { code: 'old' } | null       seen: the last edit the window showed when this one was made; c: its number in the session
 */
import { canonical } from '../app/live-state.js';

const map = (l) => new Map((Array.isArray(l) ? l : []).filter((x) => x && typeof x === 'object').map((x) => [String(x.id), canonical(x)]));
const other = (a, b) => [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.get(id) !== b.get(id));

export class PlantSteel {
  constructor(room) { this.R = room; this.start(0); }
  start(q) { this.known = q; this.now = map(this.R.model?.state.plant); this.wrote = new Map(); }
  note(e) {
    if (!Array.isArray(e.ops) || !e.ops.some((o) => o.path?.[0] === 'plant')) return;
    const is = map(this.R.model.state.plant); for (const id of other(this.now, is)) this.wrote.set(id, { q: e.q, c: e.c, by: e.by });
    this.now = is;
  }
  why(list, seen, c) {
    const from = Number.isSafeInteger(seen) && seen >= 0 ? Math.min(seen, this.R.q) : 0, mine = map(list), theirs = new Map();
    for (const [id, w] of this.wrote) if (w.q > from && w.c !== c) theirs.set(id, w.by);
    if (from < this.known) {   // from before this thread began: by comparing with the model of then
      const m = this.R.modelAt(from); if (!m) return { code: 'old' };
      for (const id of other(map(m.state.plant), this.now)) if (!theirs.has(id) && !(this.wrote.get(id)?.c === c)) theirs.set(id, this.wrote.get(id)?.by || '');
    }
    for (const [id, by] of theirs) if (mine.get(id) !== this.now.get(id)) return { code: 'changed', by };
    return null;
  }
}
