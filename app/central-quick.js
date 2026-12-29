/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-quick.js — what a person's rights say of an edit, without a copy of the whole model (central-rights.js has the rules). No DOM. The window asks it before it sends (central-early.js), and the server when a copy with
 * hundreds of changes outside somebody's part of the project is brought back: asking the whole check for each half of them held everybody up for many seconds.
 *
 *   lightCopy(state, ops) → a state that putSteps(copy, ops) may change: what the ops write in is copied, the rest is shared with `state`
 *   rightsWhy(who, ops, now, after, how) → null, or why his rights do not let this in: { code: 'right', right } or what limitWhy says (how: its `sheets`)
 *   sortOut(who, groups, now, how) → { stay, refused: [{ key, why }] }      of the groups of a plan (central-join.js), those his rights leave out in any case. What stays is still checked whole, all of it together
 */
import { limited, limitWhy, rightsNeeded, askMany } from './central-rights.js';
import { putSteps } from './live.js';
import { fieldOf } from './state-lists.js';

const AGAIN = 300;   // more than so many are not looked at again one by one: they are named, and he can bring them once more
export function lightCopy(state, ops) {
  const out = { ...state }, own = new Map(), at = (x, f, id) => { let m = own.get(x)?.at; if (!m) { m = new Map(); x.forEach((v, i) => { const k = String(v?.[f]); if (!m.has(k)) m.set(k, i); }); own.set(x, { at: m }); } return m.get(id) ?? -1; };
  const mine = (box, k) => { const v = box[k]; if (!v || typeof v !== 'object' || own.has(v)) return v; const c = Array.isArray(v) ? [...v] : { ...v }; own.set(c, {}); return (box[k] = c); };
  mine(out, 'rc');   // it is tidied after every edit (state-lists.js)
  if (out.rc && ops.some((op) => op.path?.[0] === 'rc')) for (const k of ['settings', 'elements', 'loose', 'meshTypes', 'placed']) mine(out.rc, k);
  for (const op of ops) {
    let v = out; if (!op.path) continue;
    for (let i = 0; i < op.path.length && v && typeof v === 'object'; i++) { const s = op.path[i]; let k = s; if (s[0] === '#') { if (!Array.isArray(v)) break; k = at(v, fieldOf(op.path.slice(0, i)), s.slice(1)); if (k < 0) break; } if (!Object.hasOwn(v, k)) break; v = mine(v, k); }
  }
  return out;
}

export function rightsWhy(who, ops, now, after, how) { for (const right of rightsNeeded(ops)) if (!who.rights.includes(right)) return { code: 'right', right }; return limitWhy(who, ops, now, after, how); }

export function sortOut(who, groups, now, how) {
  const out = new Map(), right = (g) => { for (const r of rightsNeeded(g.ops)) if (!who.rights.includes(r)) return { code: 'right', right: r }; return null; };
  for (const g of groups) { const why = right(g); if (why) out.set(g, why); }
  const rest = groups.filter((g) => !out.has(g)), may = (list) => { const ops = list.flatMap((g) => g.ops); return ops.length ? putSteps(lightCopy(now, ops), ops) : now; };
  if (limited(who) && rest.length) try {
    // each by itself, but with all the others done: a new joint goes by a new beam that is a group of its own
    const all = may(rest); askMany(() => { for (const g of rest) { const why = limitWhy(who, g.ops, now, all, how); if (why) out.set(g, why); } });
    // one that was refused only for what another refused one does (that one moves the beam away) is looked at again with what stays
    const stay = rest.filter((g) => !out.has(g)), no = askMany(() => rest.filter((g) => out.has(g) && !limitWhy(who, g.ops, now, now, how)));   // (what is outside already as it is now stays out)
    if (no.length && no.length <= AGAIN) { const base = may(stay); for (const g of no) { const why = limitWhy(who, g.ops, now, may2(base, g.ops), how); if (why) out.set(g, why); else out.delete(g); } }
  } catch { for (const g of rest) out.delete(g); }   // it cannot be told this way: the whole check does
  return { stay: groups.filter((g) => !out.has(g)), refused: [...out].map(([g, why]) => ({ key: g.key, why })) };
}
const may2 = (base, ops) => putSteps(lightCopy(base, ops), ops);
