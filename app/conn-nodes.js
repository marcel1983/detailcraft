/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-nodes.js: the places where the selected members can be connected, one by one, and what goes in each. No DOM.
 *
 * One member: its own ends (a column's foot and head, a beam's two ends, each by itself). Several: only the joints between
 * them. Each place says the connection it has, and the kinds that its members and the way they meet allow.
 *
 *   nodesOf(state, ids) → [{ key, at: 'foot'|'head'|'start'|'end'|'joint', member, end, members: [ids], conn: id | null,
 *                            offers: [{ cmd, row }] }]       row: for addConnection. With `conn`, offers are what could take its place
 *   commandsFor(state, ids) → a Set of the commands (connectOrder's names) that would add something
 *   tellsFor(state, ids)    → those that say in words why they add nothing here (conn-kinds.js why, asks): they stay on
 *   rowsAt(state, ids), placeOf(c)   what the list of the whole model is made of too (conn-index.js)
 */
import { getProfile } from './profiles.js';
import { findBeamEnds, freeSplices, findSplices, gussetsFor, freeMitres } from './connections.js';
import { takenBeamEnds, offeredKinds, connectOrder, membersOf, endsOf, endAt, footed, holdsEnd, newOne, kindHas } from './conn-kinds.js';
import { freeCrossings, turnedCrossings } from './purlin.js';
import { frame, sub, norm, cross, dot } from './geom.js';

/** Of the members of a large model, only those near the selected ones can meet them. */
const REACH = 1500;
const boxOf = (m) => [0, 1, 2].map((k) => [Math.min(m.start[k], m.end[k]), Math.max(m.start[k], m.end[k])]);
export function nearBy(state, ids) {
  const own = new Set(ids), boxes = state.members.filter((m) => own.has(m.id)).map(boxOf);
  const near = (m) => { const b = boxOf(m); return boxes.some((q) => q.every(([lo, hi], k) => b[k][0] <= hi + REACH && b[k][1] >= lo - REACH)); };
  return { ...state, members: state.members.filter((m) => own.has(m.id) || m.curve?.kind || near(m)) };
}

const kindIn = (state, id) => getProfile(state.members.find((m) => m.id === id)?.profile, state.profiles)?.kind;
const ROUND = 'CHS', TUBE = 'RHS';
/** The commands that take a beam's end, and whether one goes at the joint j of findBeamEnds: what its generator makes of the two sections. The adders ask the same (conn-add-ui.js). */
export const END_FITS = {
  endplates: (state, j) => { const k = kindIn(state, j.column); return kindIn(state, j.beam) === 'I' && (k === 'I' || (!j.girder && k === TUBE)); },   // on a tube: bolts through it (conn-webplate.js)
  sheartabs: (state, j) => ['I', 'C'].includes(kindIn(state, j.beam)) && ['I', TUBE, ROUND].includes(kindIn(state, j.column)),
  clipangles: (state, j) => { const m = state.members.find((q) => q.id === j.beam); return kindIn(state, j.beam) === 'I' && ['I', TUBE].includes(kindIn(state, j.column)) && Math.abs(m.start[2] - m.end[2]) < 1 && (j.face !== 'skew' || newOne(state, { type: 'clipangle', beam: j.beam, end: j.end, column: j.column }).params?.caSkew === 1); },   // at an angle: bent plates
  tee: (state, j) => kindIn(state, j.beam) === 'I' && ['I', TUBE].includes(kindIn(state, j.column)),
  moments: (state, j) => kindIn(state, j.beam) === 'I' && !j.girder && kindIn(state, j.column) === 'I' && j.face !== 'skew' && gentle(state, j),
  weldflanges: (state, j) => { const k = kindIn(state, j.column), m = state.members.find((q) => q.id === j.beam); return kindIn(state, j.beam) === 'I' && !j.girder && (k === 'I' || (k === TUBE && Math.abs(m.start[2] - m.end[2]) < 1)) && j.face !== 'skew' && gentle(state, j); },
};
function gentle(state, j) { const m = state.members.find((q) => q.id === j.beam); return Math.abs(m.start[2] - m.end[2]) < 0.57 * Math.hypot(m.start[0] - m.end[0], m.start[1] - m.end[1]); }
export const SPLICED = ['I', 'C', TUBE, ROUND];   // the sections a splice is made for
const END_TYPE = { endplates: 'endplate', sheartabs: 'sheartab', clipangles: 'clipangle', moments: 'moment', weldflanges: 'moment' };
const BUILT_IN = { endplate: 'endplates', sheartab: 'sheartabs', clipangle: 'clipangles', purlin: 'purlins' };
/** What a command makes: its type, and the choice that tells it from another of that type. */
export const madeBy = (cmd) => ({ type: END_TYPE[cmd] || (cmd === 'purlins' ? 'purlin' : cmd), ...(cmd === 'weldflanges' ? { params: { flangeJoin: 1 } } : {}) });
/** The command that makes a connection like this one. */
export const commandOf = (c) => (c.type === 'moment' ? (c.params?.flangeJoin ? 'weldflanges' : 'moments') : BUILT_IN[c.type] || c.type);

/** The place a connection, or the row of a new one, is in: its first beam or brace end, a column's foot or head, a pair of members. */
export function placeOf(c) {
  if (c.type === 'baseplate' || c.type === 'ownfoot') return 'foot:' + c.column;
  if (c.type === 'capplate' || c.type === 'hatplate') return 'head:' + c.column;
  if (c.a && c.b) return (c.type === 'beamplate' ? 'over:' : 'pair:') + [c.a, c.b].sort().join('|');
  if (c.type === 'bracing') return 'braces:' + membersOf(c).slice().sort().join('|');
  const e = endsOf(c)[0];
  return e ? 'end:' + e[0] + ':' + e[1] : 'cross:' + membersOf(c).join('|');
}

/** Every row that could be added at the members `ids` now (null: in the whole model): [{ cmd, row }]. Each search of the model is made once, however many they are. */
export function rowsAt(state, ids = null) {
  const by = new Map(state.members.map((m) => [m.id, m])), two = (...l) => ({ ...state, members: [...new Set(l)].map((id) => by.get(id)).filter(Boolean), connections: [] });   // a place is judged by its own members
  const out = [], own = ids && new Set(ids), of = (type) => state.members.filter((m) => (!own || own.has(m.id)) && m.type === type).map((m) => m.id), put = (cmd, row) => out.push({ cmd, row });
  const taken = takenBeamEnds(state.connections), beams = of('beam'), braces = of('brace');
  if (beams.length) for (const j of findBeamEnds(state, ids && beams)) if (!taken.has(j.beam + ':' + j.end)) for (const [cmd, fits] of Object.entries(END_FITS)) if (END_TYPE[cmd] && fits(two(j.beam, j.column), j)) put(cmd, { type: END_TYPE[cmd], beam: j.beam, end: j.end, column: j.column, ...(cmd === 'weldflanges' ? { params: { flangeJoin: 1 } } : {}) });
  const cols = of('column');
  // two pieces in line are spliced where nothing stands between them: beams that end at a column or a girder are joined to it
  if (beams.length || cols.length) for (const j of spliceable(state, freeSplices(state, ids))) if ([j.a, j.b].every((id) => SPLICED.includes(kindIn(two(id), id)))) put('splice', { type: 'splice', a: j.a, aEnd: j.aEnd, b: j.b });
  for (const j of freeMitres(state)) if ((!own || own.has(j.a) || own.has(j.b)) && mitres(two(j.a, j.b), j)) put('mitre', { type: 'mitre', ...j });
  if (braces.length) for (const row of gussetsFor(state, braces)) put('gusset', row);
  if (beams.length) for (const j of freeCrossings(state, ids && beams)) put('purlins', { type: 'purlin', purlin: j.purlin, support: j.support });
  if (cols.length) { const has = footed(state), on = standing(state); for (const id of cols) if (!has.has(id) && !on.has(id + ':' + lowEnd(by.get(id)))) put('baseplate', { type: 'baseplate', column: id }); }
  for (const k of offeredKinds()) for (const row of k.free(state, ids)) if (k.type !== 'tee' || END_FITS.tee(two(row.beam, row.column), row)) put(k.type, row);
  return out;
}
export const lowEnd = (m) => (m.start[2] <= m.end[2] ? 'start' : 'end'), highEnd = (m) => (lowEnd(m) === 'start' ? 'end' : 'start');
/** Of the splices found, those with no end that lands on a column or a girder (`ends`: findBeamEnds of the whole model, when it is there already). */
export function spliceable(state, list, ends = null) {
  if (!list.length) return list;
  const held = new Set((ends || findBeamEnds(state, list.flatMap((j) => [j.a, j.b]))).map((j) => j.beam + ':' + j.end)), pairs = new Map(list.every((j) => j.bEnd) ? [] : findSplices(state, [...new Set(list.flatMap((j) => [j.a, j.b]))]).map((j) => [j.a + '|' + j.b, j]));
  return list.filter((j) => !held.has(j.a + ':' + j.aEnd) && !held.has(j.b + ':' + (j.bEnd || pairs.get(j.a + '|' + j.b)?.bEnd)));
}
/** A mitre needs two pieces of about one depth with their webs in the plane they make. */
function mitres(state, j) {
  const [A, B] = [j.a, j.b].map((id) => state.members.find((m) => m.id === id)), [p, q] = [A, B].map((m) => getProfile(m.profile, state.profiles));
  const n = norm(cross(norm(sub(A.end, A.start)), norm(sub(B.end, B.start)))), flat = (m) => Math.abs(dot(frame(m.start, m.end, m.rotation || 0).u, n)) > 0.99;
  return Math.abs(p.d - q.d) <= 0.1 * Math.max(p.d, q.d) && flat(A) && flat(B);
}
/** The ends that meet another piece in line ('m1:start'): a column that goes on from another one below has a splice there and no base plate. */
const standing = (state) => new Set(findSplices(state).flatMap((j) => [j.a + ':' + j.aEnd, j.b + ':' + j.bEnd]));

/** Does a connection, or a row, belong to this selection? One member: at one of its ends. Several: between two of them at least, and none outside but the beam that two others go over. */
function mine(state, c, own, one) {
  const l = membersOf(c).filter(Boolean);
  if (one && c.type === 'mitre' && !c.id && state.members.find((m) => own.has(m.id))?.type === 'column') return false;   // what a column alone can have is its own
  if (one) return own.has(l[0]) && l.length === 1 ? true : l.some((id) => own.has(id) && !!endAt(state, c, id));
  return c.type === 'beamplate' ? own.has(c.a) && own.has(c.b) : l.length > 1 && l.every((id) => own.has(id));
}
/** More members than this and only the commands are told, not each place. */
export const NODES_MOST = 12;

const picked = (state, ids) => { const own = new Set(ids); return state.members.filter((m) => own.has(m.id) && m.type !== 'plate').map((m) => m.id); };
/** The joints between the selected members, or at the ends of the one selected. */
export function nodesOf(state, ids) {
  const list = picked(state, ids); if (!list.length || list.length > NODES_MOST) return [];
  const near = nearBy(state, list), own = new Set(list), one = list.length === 1, nodes = [], by = new Map(near.members.map((m) => [m.id, m]));
  const endsIn = (c) => new Set(membersOf(c).filter(Boolean).map((id) => [id, endAt(near, c, id)]).filter(([, e]) => e).map((e) => e.join(':')));
  /** The place of c: by its name, or one that holds the same beam or brace end (a mitre and an end plate at one corner, say). */
  const find = (c, key = placeOf(c)) => nodes.find((n) => n.key === key) || (/^(over|cross):/.test(key) ? null : nodes.find((n) => (n.key.startsWith('end:') && endsIn(c).has(n.key.slice(4))) || (key.startsWith('end:') && !n.key.startsWith('over:') && n.ends.has(key.slice(4))))) || null;
  const node = (c) => {
    const key = placeOf(c), was = find(c, key); if (was) return was;
    const [how, id] = key.split(':'), e = endsOf(c).find(([m]) => own.has(m)), member = how === 'foot' || how === 'head' ? id : one ? list[0] : e?.[0] || membersOf(c)[0], m = by.get(member);
    const end = how === 'foot' ? lowEnd(m) : how === 'head' ? highEnd(m) : endAt(near, c, member);
    const at = !one && how !== 'foot' && how !== 'head' ? 'joint' : m?.type === 'column' && end ? (end === lowEnd(m) ? 'foot' : 'head') : end || 'joint';
    const n = { key, at, member, end, members: [...new Set(membersOf(c).filter(Boolean))], conn: null, offers: [], ends: endsIn(c) }; nodes.push(n); return n;
  };
  const had = near.connections.filter((c) => membersOf(c).every((id) => !id || by.has(id)) && mine(near, c, own, one));
  for (const c of had) { const n = node(c); if (!n.conn || (holdsEnd(c) && !c.type.startsWith('own'))) n.conn = c.id; }
  const fill = (rows, taken) => { for (const { cmd, row } of rows) { if (!mine(near, row, own, one) || !!find(row)?.conn !== taken) continue; const n = node(row); if (!n.offers.some((o) => o.cmd === cmd)) n.offers.push({ cmd, row }); } };
  fill(rowsAt(near, list), false);
  if (had.length) {   // what could stand in place of each one there: as if they were not there
    const gone = new Set(had.map((c) => c.id)); fill(rowsAt({ ...near, connections: near.connections.filter((c) => !gone.has(c.id)) }, list), true);
    for (const n of nodes) if (n.conn) { const cmd = commandOf(had.find((x) => x.id === n.conn)); n.offers = n.offers.filter((o) => o.cmd !== cmd); }
  }
  // the two ends of a single beam, brace or column are told even when nothing goes there
  if (one) { const m = by.get(list[0]); for (const end of m.type === 'column' ? [lowEnd(m), highEnd(m)] : ['start', 'end']) if (!nodes.some((n) => n.end === end)) { const at = m.type === 'column' ? (end === lowEnd(m) ? 'foot' : 'head') : end; nodes.push({ key: 'none:' + end, at, member: m.id, end, members: [m.id], conn: null, offers: [], ends: new Set() }); } }
  const order = connectOrder(), rank = (o) => { const i = order.indexOf(o.cmd); return i < 0 ? order.length : i; }, place = { foot: 0, start: 0, joint: 1, head: 2, end: 2 };
  for (const n of nodes) n.offers.sort((a, b) => rank(a) - rank(b));
  return nodes.sort((a, b) => place[a.at] - place[b.at]);
}

/** The commands with something to add here. One column: only what goes on that column. Several members: what goes between them, or else, as many at once, what each could have; what closes one alone (conn-kinds.js why) goes on each, whatever they meet. */
export function commandsFor(state, ids) {
  const list = picked(state, ids); if (!list.length) return new Set();
  const near = nearBy(state, list), own = new Set(list), one = list.length === 1, rows = rowsAt(near, list), alone = one && near.members.find((m) => m.id === list[0])?.type === 'column';
  if (!alone && !rows.some((r) => r.cmd === 'purlins') && turnedCrossings(near, list).length) rows.push({ cmd: 'purlins', row: { type: 'purlin' } });   // one that has to be turned first: the command says how much
  const each = rows.filter(({ row }) => kindHas(row, 'why')), inside = one ? [] : rows.filter(({ row }) => row.purlin !== undefined || row.type !== 'purlin' ? mine(near, row, own, false) : true);
  return new Set((alone ? rows.filter(({ row }) => mine(near, row, own, true)) : inside.length ? [...inside, ...each] : one ? rows : rows.filter(({ row }) => !Object.values(END_TYPE).includes(row.type) && row.type !== 'baseplate' && row.type !== 'tee' && row.type !== 'mitre')).map((x) => x.cmd));
}
export function tellsFor(state, ids) { const own = new Set(ids), l = state.members.filter((m) => own.has(m.id)); return new Set(offeredKinds().filter((k) => k.why && l.some((m) => k.asks?.(m))).map((k) => k.type)); }
/** Of a command's rows, those between the selected members; all of them when there is none between (many members at once, as before). */
export function between(rows, ids) {
  if (ids.length < 2) return rows;
  const own = new Set(ids), l = rows.filter((c) => mine(null, c, own, false));
  return l.length ? l : rows;
}
