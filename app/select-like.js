/* SPDX-License-Identifier: Apache-2.0 */
/**
 * select-like.js — Edit › More: Select similar, and Select same material, phase or assembly. DOM-free.
 *   similarRefs(state, refs, hidden?) → { members, connections } | null
 *     every member with the type and profile of a selected member, every connection of a selected connection's kind (connKind)
 *   sameRefs(state, refs, what, marks, hidden?) → { members, by } | null
 *     every member with a selected member's 'material', 'phase' or (assembly) 'mark'; by = what they share, for the message
 * refs = the selection ([{ kind, id }]); hidden = Set of phase numbers not shown: left out, except that 'phase' takes the
 * whole phase; off(key) = pieces hidden by themselves (view-hidden.js), always left out. null = nothing in the selection to go by. The model is only read.
 */
import { connPhases } from './model.js';
import { connKind } from './conn-kinds.js';   // a seated connection is a kind of its own

const upper = (s) => String(s ?? '').trim().toUpperCase();
const picked = (list, refs, kind) => { const ids = new Set(refs.filter((r) => r.kind === kind).map((r) => r.id)); return list.filter((x) => ids.has(x.id)); };

export function similarRefs(state, refs, hidden = new Set(), off = null) {
  const like = (m) => m.type + '|' + upper(m.profile);
  const mk = new Set(picked(state.members, refs, 'member').map(like)), ck = new Set(picked(state.connections, refs, 'conn').map(connKind));
  if (!mk.size && !ck.size) return null;
  const phaseOf = connPhases(state);
  return {
    members: state.members.filter((m) => mk.has(like(m)) && !hidden.has(m.phase || 1) && !off?.('member:' + m.id)),
    connections: state.connections.filter((c) => ck.has(connKind(c)) && !hidden.has(phaseOf(c)) && !off?.('conn:' + c.id)),
  };
}

export function sameRefs(state, refs, what, marks, hidden = new Set(), off = null) {
  const value = {
    material: (m) => m.material || '',
    phase: (m) => m.phase || 1,
    mark: (m) => marks.asmMark.get(marks.asmOf.get(m.id)) || '',   // a welded-on part goes by the assembly it is in
  }[what];
  const like = what === 'mark' ? String : upper;   // a scheme's prefixes can differ in case only: B1 and b1 are two marks
  const by = new Map();   // told as the model writes it
  for (const m of picked(state.members, refs, 'member')) { const v = value(m), k = like(v); if (k && !by.has(k)) by.set(k, v); }
  if (!by.size) return null;
  return { members: state.members.filter((m) => by.has(like(value(m))) && (what === 'phase' || !hidden.has(m.phase || 1)) && !off?.('member:' + m.id)), by: [...by.values()] };
}
