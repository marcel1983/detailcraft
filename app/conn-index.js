/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words are in the language file (auto.prob.*, rules.*) */
/**
 * conn-index.js: every place of the model where pieces can be connected, worked out in one go, and those that have no connection with the reason. No DOM.
 *
 * The same places, connections and kinds that conn-nodes.js nodesOf gives for one member at a time, for all of them at once: what asks for the whole model asks here.
 *
 *   indexOf(state) → { nodes, by: Map key → node, at: Map member id → its nodes, held }       (indexSteps: the same, stopping between its searches)
 *     node = { key, type, kinds, at, member, end, members, conn: id | null, offers: [{ cmd, row }], ends: Set 'm1:start', joint, rests, quiet }
 *       type    one of NODE_TYPES: what a rule is for (conn-rules.js); kinds: every type it answers to (a corner may be a beam at a column too)
 *       joint   findBeamEnds' answer for a beam's end (flange, web or skew; the way it goes), or null
 *       rests   the end of a beam that lies on the one it meets: the place of the two is the crossing, not this
 *       quiet   it may stay as it is and nobody waits for it: a column's head with nothing on it, a corner that could be mitered, plates over a beam
 *   bareOf(state, index) → [{ id, end, on, key, code, vars }]     the places that have no connection:
 *       'open'     something goes there and nothing is there yet          'no-kind'  it meets `on`, and the program has no connection for the two
 *       'sizes'    two pieces in line that are not of one size            'free'     it meets nothing
 */
import { getProfile } from './profiles.js';
import { findBeamEnds, findBraceEnds, findSplices } from './connections.js';
import { membersOf, endsOf, endAt, holdsEnd, connectOrder, offeredKinds } from './conn-kinds.js';
import { rowsAt, placeOf, commandOf, lowEnd, spliceable } from './conn-nodes.js';
import { heldEnds, looseEnds, pairOf } from './autopilot-left.js';

export const NODE_TYPES = Object.freeze(['foot', 'head', 'column', 'girder', 'line', 'corner', 'brace', 'over', 'concrete']);
/** The commands that go at each type of node: what a rule for it may choose. */
export const TYPE_KINDS = Object.freeze({
  foot: ['baseplate'], head: ['capplate', 'hatplate'], column: ['endplates', 'sheartabs', 'clipangles', 'tee', 'moments', 'weldflanges'], girder: ['endplates', 'sheartabs', 'clipangles', 'tee'],
  line: ['splice', 'turnbuckle'], corner: ['mitre'], brace: ['gusset', 'bracing'], over: ['purlins', 'joistseat'], concrete: ['embed'],
});
const typeOfCmd = new Map(Object.entries(TYPE_KINDS).flatMap(([t, l]) => (t === 'column' || t === 'girder' ? [] : l.map((c) => [c, t]))));
const QUIET = new Set(['hatplate', 'mitre', 'beamplate', 'embed']);
const lying = (c) => c.purlin || c.joist || null;   // the piece that passes over the other
const highEnd = (m) => (lowEnd(m) === 'start' ? 'end' : 'start');

export function indexOf(state) { const run = indexSteps(state); for (;;) { const r = run.next(); if (r.done) return r.value; } }
export function* indexSteps(state) {
  const by = new Map(state.members.map((m) => [m.id, m]));
  const nodes = [], keys = new Map(), onEnd = new Map(), order = new Map();
  const endsIn = (c) => { const l = [...new Set(membersOf(c).filter((id) => by.has(id)))], near = { ...state, members: l.map((id) => by.get(id)) }; return new Set(l.map((id) => [id, endAt(near, c, id)]).filter(([, e]) => e).map((e) => e.join(':'))); };
  /** The place of c: by its name, or the first one that holds the same beam or brace end (as nodesOf finds it). */
  const find = (key, ends) => {
    const was = keys.get(key); if (was || /^(over|cross):/.test(key)) return was || null;
    let best = null; const see = (n) => { if (n && (!best || order.get(n) < order.get(best))) best = n; };
    for (const e of ends) see(keys.get('end:' + e));
    if (key.startsWith('end:')) for (const n of onEnd.get(key.slice(4)) || []) if (!n.key.startsWith('over:')) see(n);
    return best;
  };
  const node = (c, key = placeOf(c), ends = endsIn(c)) => {
    const was = find(key, ends); if (was) return was;
    const [how, id] = key.split(':'), foot = how === 'foot', head = how === 'head', member = foot || head ? id : lying(c) || endsOf(c)[0]?.[0] || membersOf(c)[0], m = by.get(member); if (!m) return null;
    const end = foot ? lowEnd(m) : head ? highEnd(m) : [...ends].find((e) => e.startsWith(member + ':'))?.slice(member.length + 1) || null;
    const n = { key, type: null, kinds: [], at: foot || head ? how : end || 'joint', member, end, members: [...new Set(membersOf(c).filter(Boolean))], conn: null, offers: [], ends, joint: null, rests: false, quiet: false };
    order.set(n, nodes.length); nodes.push(n); keys.set(key, n); for (const e of ends) { const l = onEnd.get(e); if (l) l.push(n); else onEnd.set(e, [n]); }
    return n;
  };
  const had = new Map(state.connections.filter((c) => membersOf(c).some(Boolean) && membersOf(c).every((id) => !id || by.has(id))).map((c) => [c.id, c]));
  for (const c of had.values()) { const n = node(c); if (n && (!n.conn || (holdsEnd(c) && !c.type.startsWith('own')))) n.conn = c.id; }
  yield;
  const fill = (rows, taken) => { for (const { cmd, row } of rows) { const key = placeOf(row), ends = endsIn(row); if (!!find(key, ends)?.conn !== taken) continue; const n = node(row, key, ends); if (n && !n.offers.some((o) => o.cmd === cmd)) n.offers.push({ cmd, row }); } };
  fill(rowsAt(state), false);
  yield;
  if (had.size) {   // what could stand in place of each one there: as if they were not there; a column's head as if only what is on heads were gone, for a beam that ends at the column goes on doing so
    const offHead = (c) => !membersOf(c).some((id) => by.get(id)?.type === 'column' && endAt({ ...state, members: [by.get(id)] }, c, id) === highEnd(by.get(id))), HEAD = new Set(TYPE_KINDS.head);
    fill(rowsAt({ ...state, connections: [] }).filter((r) => !HEAD.has(r.cmd)), true);
    yield;
    if (nodes.some((n) => n.conn && n.at === 'head')) { const open = { ...state, connections: state.connections.filter(offHead) }; fill(offeredKinds().filter((k) => HEAD.has(k.type)).flatMap((k) => k.free(open, null).map((row) => ({ cmd: k.type, row }))), true); }
    for (const n of nodes) if (n.conn) { const cmd = commandOf(had.get(n.conn)); n.offers = n.offers.filter((o) => o.cmd !== cmd); }
  }
  yield;
  // what each place is
  const joints = new Map(findBeamEnds(state).map((j) => [j.beam + ':' + j.end, j])), crossed = new Set(nodes.filter((n) => n.key.startsWith('cross:')).map((n) => pairOf(...n.members)));
  const rank = new Map(connectOrder().map((c, i) => [c, i])), at = new Map();
  for (const n of nodes) {
    n.offers.sort((a, b) => (rank.get(a.cmd) ?? 99) - (rank.get(b.cmd) ?? 99));
    const c = n.conn && had.get(n.conn), j = n.key.startsWith('end:') || n.end ? joints.get(n.member + ':' + n.end) || null : null, cmds = [...n.offers.map((o) => o.cmd), ...(c ? [commandOf(c)] : [])], kinds = new Set();
    if (j && (n.key.startsWith('end:') || cmds.some((x) => TYPE_KINDS.column.includes(x)))) { n.joint = j; kinds.add(by.get(j.column)?.type === 'column' ? 'column' : 'girder'); }
    if (c?.type === 'ownfoot') kinds.add(c.end === lowEnd(by.get(c.column)) ? 'foot' : 'head'); else if (c?.type === 'ownpair') kinds.add('line');
    for (const x of cmds) if (typeOfCmd.has(x)) kinds.add(typeOfCmd.get(x));
    n.kinds = NODE_TYPES.filter((t) => kinds.has(t)); n.type = n.kinds[0] || null;
    n.rests = !!n.joint && crossed.has(pairOf(n.joint.beam, n.joint.column));
    n.quiet = !n.conn && (n.key.startsWith('over:') || n.offers.every((o) => QUIET.has(o.cmd)));
    for (const id of n.members) { const l = at.get(id); if (l) l.push(n); else at.set(id, [n]); }
  }
  return { nodes, by: keys, at, held: heldEnds(state) };
}

/** A place is told once, by the piece that arrives. What only could be there (`quiet`) waits for nobody, but a beam's end by concrete is told as what it is to the program: an end that meets nothing. */
export function bareOf(state, index) {
  const out = [], { ends: held, pairs } = index.held, known = new Set(held.keys()), by = new Map(state.members.map((m) => [m.id, m]));
  const say = (id, end, on, key, code, vars = {}) => out.push({ id, end, on, key, code, vars });
  for (const n of index.nodes) {
    if (n.offers.every((o) => o.cmd === 'embed') && !n.conn) continue;
    if (n.key.startsWith('cross:')) for (const e of ['start', 'end']) known.add(n.member + ':' + e);   // what lies on a beam ends where it likes
    if (!n.quiet || n.conn || n.type === 'corner') for (const e of n.ends) known.add(e);
    if (n.conn || n.rests || !n.offers.length || n.quiet || (n.type === 'over' && pairs.has(pairOf(...n.members))) || [...n.ends].some((e) => held.has(e) && !n.key.startsWith('head:'))) continue;
    say(n.member, n.end, n.members.find((id) => id !== n.member) || null, n.key, 'open');
  }
  const met = (id, end, on) => { const e = id + ':' + end; if (known.has(e)) return; known.add(e); if (!pairs.has(pairOf(id, on))) say(id, end, on, null, 'no-kind', { a: by.get(id).profile, b: by.get(on).profile }); };
  const joints = findBeamEnds(state); for (const j of joints) met(j.beam, j.end, j.column);
  for (const j of findBraceEnds(state)) met(j.brace, j.end, j.support);
  for (const j of spliceable(state, findSplices(state), joints)) {
    const [a, b] = [by.get(j.a), by.get(j.b)], A = j.a + ':' + j.aEnd, B = j.b + ':' + j.bEnd; if (known.has(A) || known.has(B)) continue; known.add(A).add(B);
    if (!pairs.has(pairOf(j.a, j.b))) say(j.a, j.aEnd, j.b, null, a.profile.toUpperCase() !== b.profile.toUpperCase() && [a, b].every((m) => getProfile(m.profile, state.profiles)) ? 'sizes' : 'no-kind', { a: a.profile, b: b.profile });
  }
  for (const m of state.members) if (m.type === 'column') known.add(m.id + ':' + lowEnd(m));   // a foot is told with its base plate, or with the column under it
  const loose = looseEnds(state, known), endOf = (x) => x.end || ['start', 'end'].find((e) => !known.has(x.id + ':' + e)) || null;
  for (const x of loose.left) say(x.id, endOf(x), x.on, null, 'no-kind', { a: by.get(x.id).profile, b: by.get(x.on).profile });
  for (const x of loose.free) say(x.id, x.end, null, null, 'free');
  return out;
}
