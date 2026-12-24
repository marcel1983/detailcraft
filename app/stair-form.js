/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-form.js: the fields of the window of a stair with turns, landings and storeys (stair-dlg-ui.js), as a table; what a change of the form would take away; a stair of the older
 * kinds in this form. No DOM. A field's label is stair.sc.f.<path>, a group's stair.sc.g.<group>, a choice's stair.sc.c.<path>.<value>.
 *
 *   STAIR_FORM = [{ group, open?, when?, fields: [[path, type, { min, max, list, kinds, when, zero }]] }]
 *     type  n a length or number     s a section of the kinds given     m a material     b a tick     c one of a list     zero: 0 has a meaning of its own, in the label
 *   at(rec, path), withAt(rec, path, v)   a field by its path ('tread.kind'); withAt gives a new record
 *   formKeys()                            every key of the language file the form uses
 *   lossesOf(state, id, oldKeys, newKeys) → { welds, marks, dims, notes, n }     what was put on parts by hand (welds, kept marks, changed dimensions, notes and views on sheets) that the new stair no longer has
 *   fromOlder(rec, profileOf)             → { rec, told: [code] }     a plain or a generator's stair as one of these; told: what is not the same
 */
import { SHAPES, NEXT, TREADS2, CARRY, DECKS, defaults2 } from './steelstair/stair-rec.js';
import { railOfOlder } from './rail-form.js';
import { FOOT, END, HEAD, POST, HANG, WALL, FREE } from './steelstair/stair-joint-rec.js';
import { solve as solveOld } from './steelstair/steelstair.js';

const n = (path, min, max, when) => [path, 'n', { min, max, when }], c = (path, list, when) => [path, 'c', { list, when }], b = (path, when) => [path, 'b', { when }], s = (path, kinds, when) => [path, 's', { kinds, when }];
const kind = (...k) => (r) => k.includes(r.tread.kind), two = (r) => r.sides !== 1, held = (...k) => (r) => k.includes(r.hold.kind) || Object.values(r.lands || {}).some((h) => k.includes(h.kind)), many = (r) => r.storeys.length > 1, angled = (r) => r.tread.carry === 'angle' || r.sides === 1, turned = (r) => r.shape === 'half' || r.storeys.some((q) => q.shape === 'half') || r.next === 'half';
export const STAIR_FORM = Object.freeze([
  { group: 'shape', open: true, fields: [['rule', 'rule', {}], c('shape', SHAPES), c('hand', ['1', '-1']), n('width', 400, 5000), n('gap', 0, 5000, turned), n('going', 0, 700), n('depth', 0, 8000), b('top'), c('next', NEXT, many), b('floors', many), n('headroom', 0, 6000)] },
  { group: 'fin', fields: [n('fin.floor', 0, 300), n('fin.tread', 0, 200), n('fin.landing', 0, 300)] },
  { group: 'stringer', open: true, fields: [c('sides', ['2', '1']), s('stringer', ['C', 'PL', 'RHS', 'I']), c('toes', ['out', 'in'], two), c('bend', ['beam', 'run'], two), c('joint', ['miter', 'butt']), n('up', 0, 300, two), n('lo', -1, 2000), n('hi', 0, 2000), n('fit', 0, 60), ['material', 'm', {}], ['tubeMaterial', 'm', {}]] },
  { group: 'tread', open: true, fields: [c('tread.kind', TREADS2), n('tread.t', 2, 40, kind('plate', 'folded', 'pan')), c('tread.riser', ['open', 'closed'], kind('plate', 'folded', 'pan')), n('tread.nosing', 0, 100), n('tread.fold', 20, 120, kind('folded', 'pan')), n('tread.fill', 20, 150, kind('pan')), n('tread.density', 300, 3000, (r) => r.tread.kind === 'pan' || r.land.deck === 'pan'),
    n('tread.barDepth', 15, 80, (r) => r.tread.kind === 'grating' || r.land.deck === 'grating'), n('tread.barT', 2, 12, (r) => r.tread.kind === 'grating' || r.land.deck === 'grating'), n('tread.barPitch', 15, 80, (r) => r.tread.kind === 'grating' || r.land.deck === 'grating'),
    c('tread.carry', CARRY, two), s('tread.angle', ['L'], angled), n('tread.bolt', 6, 24, (r) => two(r) && r.tread.carry === 'bolt'), n('tread.endH', 30, 200, (r) => two(r) && r.tread.carry === 'bolt'), s('tread.stub', ['RHS'], (r) => r.sides === 1)] },
  { group: 'land', fields: [c('land.deck', DECKS), n('land.t', 3, 40, (r) => r.land.deck !== 'grating'), n('land.fill', 20, 200, (r) => r.land.deck === 'pan'), s('land.beam', ['C', 'PL', 'RHS']), s('land.stiff', ['L', 'PL', 'C']), n('land.stiffAt', 150, 2500), n('land.panel', 300, 6000)] },
  { group: 'hold', fields: [c('hold.kind', ['posts', 'hangers', 'brackets', 'structure', 'none']), s('hold.post', ['RHS', 'CHS', 'I'], held('posts')), b('hold.base', held('posts')), n('hold.baseT', 6, 60, (r) => held('posts')(r) && r.hold.base), n('hold.anchor', 8, 40, (r) => held('posts')(r) && r.hold.base), c('hold.brace', ['none', 'back', 'sides', 'all'], held('posts')), s('hold.braceSec', ['L', 'RHS'], (r) => held('posts')(r) && r.hold.brace !== 'none'),
    ['hold.hanger', 'rod', { when: held('hangers') }], n('hold.drop', -3000, 6000, held('hangers')), s('hold.bracket', ['RHS'], held('brackets')), c('hold.side', ['far', 'left', 'right'], held('brackets'))] },
  { group: 'joints', open: true, fields: [c('joints.foot', FOOT), s('joints.footSec', ['L'], (r) => r.joints.foot === 'angle'), n('joints.footT', 6, 60, (r) => r.joints.foot === 'plate' || r.joints.free === 'foot' || r.sides === 1), c('joints.end', END), n('joints.endT', 5, 40), n('joints.rows', 2, 6), n('joints.bolt', 10, 30), c('joints.head', HEAD), n('joints.faceH', 80, 3000, (r) => r.joints.head === 'conc'),
    c('joints.post', POST, held('posts')), n('joints.capT', 6, 50, held('posts', 'hangers')), n('joints.gusT', 5, 30, (r) => held('posts')(r) && r.hold.brace !== 'none'), c('joints.hang', HANG, held('hangers')), c('joints.wall', WALL, held('brackets')), n('joints.wallT', 6, 60, held('brackets')), n('joints.anchor', 8, 40), n('joints.embed', 40, 1500),
    c('joints.free', FREE), n('joints.drift', 0, 200, (r) => r.joints.free !== 'none'), n('joints.shipL', 0, 40000), n('joints.shipW', 0, 10000), n('joints.shipKg', 0, 200000), b('joints.split')].map(([p, t, o]) => [p, t, { ...o, when: (r) => !!r.joints && (!o.when || o.when(r)) }]) },
  { group: 'opening', fields: [n('opening.a', -1e5, 1e5), n('opening.c', -1e5, 1e5), n('opening.l', 300, 1e5), n('opening.w', 300, 1e5), n('opening.slab', 0, 2000), n('opening.edge', 0, 500), b('opening.shaft')].map(([p, t, o]) => [p, t, { ...o, when: (r) => !!r.opening }]) },
]);
export const at = (rec, path) => path.split('.').reduce((o, k) => o?.[k], rec);
export function withAt(rec, path, v) { const [a, k] = path.split('.'); return k ? { ...rec, [a]: { ...rec[a], [k]: v } } : { ...rec, [a]: v }; }
export function formKeys() {
  const out = new Set();
  for (const g of STAIR_FORM) { out.add('stair.sc.g.' + g.group); for (const [p, t, o] of g.fields) { out.add('stair.sc.f.' + p); if (t === 'c') for (const v of o.list) out.add(`stair.sc.c.${p}.${v}`); } }
  return [...out];
}

const LISTS = { welds: ['welds', 'spotWelds'], marks: ['keptMarks'], dims: ['dimEdits'], notes: ['annots', 'userViews', 'sheetEdits', 'partSheets'] };
export function lossesOf(state, id, oldKeys, newKeys) {
  const has = new Set(newKeys), gone = new Set([...oldKeys].filter((k) => !has.has(k)).map((k) => id + '.' + k)), out = { welds: 0, marks: 0, dims: 0, notes: 0, n: 0 };
  if (!gone.size) return out;
  const find = new RegExp('(?<![A-Za-z0-9])' + id + '\\.[A-Za-z0-9]+', 'g');
  for (const [k, lists] of Object.entries(LISTS)) for (const l of lists) for (const x of Array.isArray(state[l]) ? state[l] : []) if ((JSON.stringify(x).match(find) || []).some((q) => gone.has(q))) { out[k]++; out.n++; }
  return out;
}

export function fromOlder(x, profileOf = () => null) {
  const told = [], d = defaults2(x.gen ? x.rule : undefined), rec = { ...d, x: x.x, y: x.y, z: x.z, dir: x.dir, material: x.material || d.material, shape: 'straight', width: x.width, stringer: x.stringer, toes: 'in', top: false };
  if (x.gen) {
    const q = solveOld(x), risers = q.flights.map((f) => f.risers).filter((v) => v > 0);
    Object.assign(rec, { storeys: [{ rise: x.rise, ...(risers.length && risers.every((v) => v >= 2) ? { risers } : {}) }], going: Math.min(700, Math.round(q.going * 1000) / 1000), depth: x.landingDepth || 0 });
    const bolted = x.fix === 'bolt' || (x.fix !== 'weld' && x.treadType !== 'chequer'); if (bolted) rec.toes = 'out';   // as steelstair.js fixes them
    rec.tread = { ...d.tread, kind: x.treadType === 'grating' ? 'grating' : x.treadType === 'folded' ? 'folded' : 'plate', t: x.tread.t, nosing: x.tread.nosing, fold: x.tread.fold || 40, riser: 'open', carry: bolted ? 'bolt' : 'weld', bolt: x.tread.bolt || 12, barDepth: x.tread.barDepth || 30, barT: x.tread.barT || 5, barPitch: x.tread.barPitch || 30 };
    rec.hold = { ...d.hold, kind: x.landingPosts ? 'posts' : 'none', base: !!x.postBase, baseT: x.baseT || 12, anchor: x.anchor || 16, ...(x.postSection && profileOf(x.postSection) ? { post: x.postSection } : {}) };
    const rail = railOfOlder(x, profileOf); if (rail) { rec.rail = rail.rail; told.push(...rail.told); }
    if (q.flights.length > 1) told.push('landings');
  } else {
    const count = Math.max(2, Math.ceil(x.rise / x.maxRiser - 1e-9));
    Object.assign(rec, { storeys: [{ rise: x.rise, risers: [count] }], going: x.going, tread: { ...d.tread, t: x.tread.t, nosing: x.tread.nosing, riser: 'open' } });
  }
  told.push('nosing');
  return { rec, told };
}
