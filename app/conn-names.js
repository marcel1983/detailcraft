/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-names.js — how a connection and its members are said to a person: by kind, marks and place instead of the model's own numbers (m14, j42). No DOM.
 *
 *   kindWords(conn)                 'Welded beam flanges (moment)': the way it is made, as the site details name it
 *   connTitle(state, marks, conn)   'Shear tab b1–c1, A/2, Level 1'
 *   jointWhere(state, marks, conn)  'b1–c1, A/2, Level 1', also for a place that has no joint yet
 *   byName(text, state, marks)      a message with the numbers in it replaced: 'm14' by the mark 'b3', 'j42' by 'j42 (Shear tab b3–c1, A/2, Level 1)'. A number that is
 *                                   no member or connection of the model, or has no mark, stays
 *   jointAt(state, conn, look?)     { place, level, z } the same place in parts · levelAt(state, z)
 *   namer(state, marks, t)          t(key, vars) whose words went through byName
 */
import { t, has as hasKey } from './i18n.js';
import { membersOf, connKind, kindHas } from './conn-kinds.js';
import { anchorOf } from './problems-detailcraft.js';
import { placeOf } from './site-places.js';
import { lenText } from './dim-style.js';

export function kindWords(conn) {
  const own = ['sheet.field.' + (kindHas(conn, 'called') || connKind(conn)), 'app.props.' + connKind(conn)].find(hasKey);
  return own ? t(own) : conn.type;
}
/** The level a height is at: the one of the project within 300 mm, the nearest; else null. */
export const levelAt = (state, z) => (state.levels || []).reduce((b, l) => (Math.abs(l.z - z) <= 300 && (!b || Math.abs(l.z - z) < Math.abs(b.z - z)) ? l : b), null);
/** Where it is: { place: the grids of its column, else of the joint itself, level: that of levelAt or null, z }; look (anchorOf's): for who asks for many. */
export function jointAt(state, conn, look = null) {
  const P = anchorOf(state, { kind: 'conn', id: conn.id }, look); if (!P) return null;
  const c = look ? look.member(conn.column) : state.members.find((m) => m.id === conn.column), at = c?.type === 'column' ? [c.start[0], c.start[1], P[2]] : P;
  return { place: placeOf(state, at, at), level: levelAt(state, P[2]), z: P[2] };
}
function placeWords(state, conn) {
  const q = jointAt(state, conn); return q ? q.place + ', ' + (q.level ? q.level.name : (q.z >= 0 ? '+' : '\u2212') + lenText(Math.abs(Math.round(q.z)))) : '';
}
export function connTitle(state, marks, conn) {
  const who = [...new Set(membersOf(conn))].map((id) => marks?.partMark?.get(id)).filter(Boolean).join('–');
  return [[state.ownConns?.find((d) => d.id === conn.extra?.own)?.name || kindWords(conn), who].filter(Boolean).join(' '), placeWords(state, conn)].filter(Boolean).join(', ');
}
/** 'b1–c1, A/2, Level 1': the members of a joint and where it is; also of a place where there is no joint yet: { type, its members and ends }. */
export function jointWhere(state, marks, conn) {
  const who = [...new Set(membersOf(conn))].map((id) => marks?.partMark?.get(id)).filter(Boolean).join('–'), one = { params: {}, ...conn, id: 'j0' };
  return [who, placeWords({ ...state, connections: [one] }, one)].filter(Boolean).join(', ');
}
export function byName(text, state, marks) {
  if (!marks) return text;
  return String(text).replace(/(?<![\w./-])([mj])\d+(?:\.\w+)*(?![\w-])/g, (id, k) => {
    const mark = marks.partMark?.get(id); if (mark) return mark;
    const c = k === 'j' ? state.connections.find((x) => x.id === id) : null;
    return c ? id + ' (' + connTitle(state, marks, c) + ')' : id;
  });
}
export const namer = (state, marks, say = t) => (key, vars) => byName(say(key, vars), state, marks);
