/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-form.js — the fields of the generators' forms (gen-ui.js), as a table. No DOM. A field's label is gen.f.<kind>.<key>, a group's gen.g.<group>.
 *
 *   FORMS[kind] = [{ group, open?, when?, fields: [[key, type, options?]] }]
 *     type  n a length or number { min, max, plain, empty: may be left blank }      l spacings ('4x6000 5000')      x other text      s a section { blank, kinds: the shapes that serve (gen-sec-ui.js) }      m a material
 *           b a tick      c one of a list (options.list; its words are gen.c.<key>.<value>; offer(draft): those shown now)
 *           get(rec), put(rec, value): a field that is no part of the record, read from others and written to them
 *     when(rec)  shown only then
 */
import { SHAPES, WEBS } from './gen-truss.js';
import { ENDS } from './gen-portal-ends.js';
import { BUILDS, ROOFS, PURLIN_RUNS, GIRT_WALLS, CLIPS, HOLDS } from './gen-portal.js';
import { TREADS, LANDINGS, EXITS } from './gen-spiral.js';
import { SPIRAL_RULES } from './gen-spiral-rules.js';
import { SHELL_SHAPES, SHELL_SIDES, SHELL_ONE, roundShape as round } from './gen-shell.js';
import { TANK_FIELDS } from './tank-form.js';
import { spacings, r3 } from './gen-kit.js';
import { CROSSES, CANOPIES } from './gen-portal-long.js';
import { MAKERS, SEATS, RUNS as JOIST_RUNS } from './gen-portal-joist.js';
import { COUNTS, TYPES, JOINTS } from './gen-joist-bridge.js';
import { KINDS } from './gen-sec-ui.js';

const n = (key, min, max, when) => [key, 'n', { min, max, when }], s = (key, o = {}) => [key, 's', o], l = (key, when) => [key, 'l', { when }], b = (key, when) => [key, 'b', { when }], c = (key, list, when) => [key, 'c', { list, when }], x = (key, when) => [key, 'x', { when }], m = (key) => [key, 'm', {}], openings = ['doors', 'x', { max: 1200, long: true }];   // doors and windows: as many letters as cleanPortal keeps, in a box that grows with them
/** Inside columns: the width of the building in equal spans, under one ridge unless there is one slope. */
function divide(r, count) {
  const l = spacings(r.spans, 10); if (!l || count === l.length - 1) return; const w = l.reduce((a, d) => a + d, 0), one = r3(w / (count + 1));
  Object.assign(r, { spans: count ? count + 1 + 'x' + one : String(r3(w)), on: '', ...(count && r.roof === 'duo' && l.length === 1 ? { roof: 'gable' } : {}) });
}
const haunched = (r) => noTruss(r) && r.haunchD > 0, split = (r) => r.rs > 1 && r.build !== 'joist', walled = (r) => !!r.ends && r.ends !== 'none', rolled = (r) => r.build === 'rolled', tapered = (r) => r.build === 'tapered', trussed = (r) => r.build === 'truss', joisted = (r) => r.build === 'joist', noTruss = (r) => !trussed(r) && !joisted(r), noJoist = (r) => !joisted(r), rods = (r) => (noJoist(r) && r.sag > 0) || r.sagW > 0, framed = (r) => !trussed(r) && !(joisted(r) && (r.jrun === 'across' || r.roof === 'mono')), made = (r) => r.jby === 'shop', bridged = (r) => r.jbk !== 'own' || r.jbr > 0, plates = (r) => trussed(r) && r.tjoint !== 'weld', welded = (r) => r.joint === 'weld', joined = (r) => r.ends === 'auto';

export const FORMS = Object.freeze({
  truss: [
    { group: 'place', open: true, fields: [n('ox'), n('oy'), n('oz'), n('angle', -360, 360)] },
    { group: 'shape', open: true, fields: [c('shape', SHAPES), c('web', WEBS), n('span', 500, 120000), n('h0', 0, 15000), n('h1', 0, 15000, (r) => r.shape !== 'parallel'), l('panels'), n('tilt', -30000, 30000), l('rows')] },
    { group: 'sections', open: true, fields: [s('top', { kinds: KINDS.chord }), s('bottom', { kinds: KINDS.chord }), s('diag', { kinds: KINDS.web }), s('vert', { kinds: KINDS.web, when: (r) => r.web !== 'warren' }), s('post', { kinds: KINDS.web }), m('material')] },
    { group: 'joints', open: true, fields: [c('joint', ['weld', 'gusset']), n('weld', 2, 30), b('eccAuto', welded), n('gap', 0, 200, welded), n('ecc', -500, 500, (r) => welded(r) && !r.eccAuto), n('t', 3, 60, (r) => !welded(r)), n('lap', 20, 1000), b('bolted', (r) => !welded(r)), n('boltD', 6, 40, (r) => !welded(r) && r.bolted), n('bolts', 1, 12, (r) => !welded(r) && r.bolted)] },
    { group: 'splices', fields: [x('splitTop'), x('splitBottom'), n('camber', 0, 500)] },
    { group: 'ends', fields: [n('ext', 0, 3000), c('ends', ['free', 'auto']), n('endD', 12, 36, joined), n('endN', 1, 8, joined), n('endT', 6, 40, joined), c('bear', ['none', 'bottom', 'top']), ...[n('seatT', 5, 80), n('seatL', 50, 1000), n('seatW', 50, 1000), n('seatD', 6, 40), n('seatG', 20, 900), n('seatX', 0, 900), n('seatSlot', 0, 200)].map(([k, t, o]) => [k, t, { ...o, when: (r) => r.bear !== 'none' }])] },
  ],
  portal: [
    { group: 'place', open: true, fields: [n('ox'), n('oy'), n('oz'), n('angle', -360, 360), b('grid'), b('level')] },
    { group: 'frame', open: true, fields: [l('spans'), ['inner', 'n', { min: 0, max: 9, get: (r) => Math.max(0, (spacings(r.spans, 10)?.length || 1) - 1), put: divide }], l('bays'), c('roof', ROOFS), n('h', 1500, 40000), n('slope', 0, 57), c('build', BUILDS), c('ref', ['center', 'outer'], (r) => !tapered(r))] },
    { group: 'sections', open: true, fields: [s('col', { kinds: KINDS.I, when: (r) => !tapered(r) }), s('raf', { kinds: KINDS.I, when: (r) => rolled(r) || joisted(r) }), s('mid', { kinds: KINDS.I, when: (r) => /[\sx*,]/i.test(String(r.spans).trim()) }), m('material'), ...[n('cd0', 100, 3000), n('cd1', 100, 3000), n('rd0', 100, 3000), n('rd1', 100, 3000), n('bf', 80, 800), n('tf', 4, 80), n('tw', 3, 60)].map(([k, t, o]) => [k, t, { ...o, when: tapered }])] },
    { group: 'truss', open: true, when: trussed, fields: [n('td', 100, 15000), l('tpan'), c('tweb', WEBS), b('tnode'), s('ttop', { kinds: KINDS.chordTop }), s('tbot', { kinds: KINDS.chord }), s('tdiag', { kinds: KINDS.web }), s('tvert', { kinds: KINDS.web, when: (r) => r.tweb !== 'warren' }), s('tpost', { kinds: KINDS.web }), ['tmat', 'm', {}], c('tjoint', ['weld', 'gusset']), n('tgt', 3, 60, plates), n('tlap', 20, 1000), b('tbolted', plates), n('tbd', 6, 40, (r) => plates(r) && r.tbolted), n('tbn', 1, 12, (r) => plates(r) && r.tbolted), n('ted', 12, 36), n('ten', 1, 8), n('tet', 6, 40), x('tst'), x('tsb'), n('tcam', 0, 500)] },
    { group: 'joist', open: true, when: joisted, fields: [c('jrun', JOIST_RUNS), c('jby', MAKERS), x('jname', (r) => !made(r)), n('jkg', 0, 500, (r) => !made(r)), n('jd', 200, 3000, made), n('jseat', 40, 250, made), s('jtop', { kinds: KINDS.angle }), s('jbot', { kinds: KINDS.angle }), n('jw', 8, 50), n('jp', 200, 3000), ['jmat', 'm', { when: made }], n('jstep', 400, 4000), c('jfix', SEATS), b('jstab'), c('jbk', COUNTS), x('jeq', (r) => made(r) && bridged(r)), n('jbr', 0, 12, (r) => r.jbk === 'own'), c('jbt', TYPES, bridged), c('jbu', JOINTS, bridged), s('jbs', { kinds: KINDS.angle, when: bridged }), b('jup', bridged), n('jct', 8, 60), n('jsp', 0, 6000, (r) => (spacings(r.jrun === 'across' ? r.bays : r.spans, 10)?.length || 1) > 1)] },
    { group: 'knees', open: true, fields: [c('eave', ['plate', 'mitre'], (r) => rolled(r) && !(r.haunchD > 0)), n('haunchD', 0, 2000, noTruss), n('haunchL', 200, 10000, haunched), n('htw', 0, 60, haunched), n('htf', 0, 80, haunched), n('tp', 5, 80, framed), n('boltD', 8, 40), n('rows', 1, 12, framed), n('gauge', 0, 500, framed), n('weld', 3, 30), b('stiff', framed)] },
    { group: 'base', fields: [b('base'), ...[n('bt', 6, 120), n('bl', 100, 3000), n('bw', 80, 2000), n('rod', 8, 80), n('sx', 0, 2900), n('sy', 0, 1900), n('embed', 50, 3000)].map(([k, t, o]) => [k, t, { ...o, when: (r) => r.base }])] },
    { group: 'purlins', fields: [s('purlin', { kinds: KINDS.cold, blank: true, when: noJoist }), l('pstep', (r) => noJoist(r) && !(trussed(r) && r.tnode)), n('pe', 0, 5000, noJoist), n('pr', 0, 5000, (r) => noJoist(r) || (r.jrun !== 'across' && r.roof !== 'mono')), s('girt', { kinds: KINDS.cold, blank: true }), c('walls', GIRT_WALLS), l('girts'), m('coldMat'), c('run', PURLIN_RUNS), n('pgap', 0, 100, (r) => r.run === 'gap' || joisted(r)), n('lap', 200, 4000, (r) => r.run === 'lap'), c('clip', CLIPS), s('clipSec', { kinds: KINDS.angle, when: (r) => r.clip === 'bolt' }), n('ct', 3, 30, (r) => r.clip !== 'bolt'), c('hold', HOLDS), n('cb', 6, 24, (r) => r.clip === 'bolt' || r.hold !== 'weld' || (joisted(r) && bridged(r)))] },
    { group: 'endwalls', fields: [c('ends', ENDS), l('epos', walled), s('post', { kinds: KINDS.I, when: walled }), n('pbt', 6, 120, (r) => walled(r) && r.base)] },
    { group: 'doors', fields: [openings, s('jamb', { kinds: KINDS.jamb, when: (r) => !!r.doors })] },
    { group: 'steady', fields: [n('sag', 0, 3, noJoist), b('sagRidge', (r) => noJoist(r) && r.sag > 0 && r.roof !== 'mono'), n('sagW', 0, 3), b('sagDiag', rods), n('sagD', 8, 40, rods), x('fly', noTruss), s('flySec', { kinds: KINDS.angle, when: (r) => !!r.fly && noTruss(r) })] },
    { group: 'along', fields: [n('rs', 0, 12, noJoist), s('rsec', { kinds: KINDS.roofStrut, when: (r) => split(r) && noJoist(r) }), b('rsb', (r) => split(r) && trussed(r)), x('rb'), n('rbn', 1, 6, (r) => !!r.rb && !split(r)), x('rbp', (r) => !!r.rb && split(r)), c('rbk', CROSSES, (r) => !!r.rb), s('strut', { blank: true, kinds: KINDS.strut }), x('wb'), n('wbn', 1, 6, (r) => !!r.wb), c('wbk', CROSSES, (r) => !!r.wb), n('rbd', 8, 50, (r) => (!!r.rb && r.rbk === 'rod') || (!!r.wb && r.wbk === 'rod')), ...[s('brace', { kinds: KINDS.angle }), n('brt', 4, 40), n('brb', 1, 6), n('brd', 8, 30)].map(([k, t, o]) => [k, t, { ...o, when: (r) => (!!r.rb && r.rbk !== 'rod') || (!!r.wb && r.wbk !== 'rod') }]), x('wm'), s('wmsec', { kinds: KINDS.I, when: (r) => !!r.wm }), n('wmz', 0, 40000, (r) => !!r.wm)] },
    { group: 'canopy', fields: [n('can', 0, 4000), c('cans', CANOPIES, (r) => r.can > 0), s('cansec', { kinds: KINDS.I, when: (r) => r.can > 0 && noJoist(r) }), n('over', 0, 2000)] },
  ],
  purlins: [   // what stands on is chosen above them (gen-stand-ui.js)
    { group: 'purlins', open: true, fields: [n('oz'), s('purlin', { kinds: KINDS.cold, blank: true }), l('pstep'), n('pe', 0, 5000), n('pr', 0, 5000), s('girt', { kinds: KINDS.cold, blank: true }), c('walls', GIRT_WALLS), l('girts'), m('coldMat'), c('run', PURLIN_RUNS), n('pgap', 0, 100, (r) => r.run === 'gap'), n('lap', 200, 4000, (r) => r.run === 'lap'), n('over', 0, 2000), c('clip', CLIPS), s('clipSec', { kinds: KINDS.angle, when: (r) => r.clip === 'bolt' }), n('ct', 3, 30, (r) => r.clip !== 'bolt'), c('hold', HOLDS), n('cb', 6, 24, (r) => r.clip === 'bolt' || r.hold !== 'weld'), n('weld', 3, 30, (r) => r.clip !== 'bolt' || r.hold === 'weld' || !!r.fly)] },
    { group: 'rods', fields: [n('sag', 0, 3), b('sagRidge', (r) => r.sag > 0), n('sagW', 0, 3), b('sagDiag', (r) => r.sag > 0 || r.sagW > 0), n('sagD', 8, 40, (r) => r.sag > 0 || r.sagW > 0), x('fly'), s('flySec', { kinds: KINDS.angle, when: (r) => !!r.fly })] },
    { group: 'doors', fields: [openings, s('jamb', { kinds: KINDS.jamb, when: (r) => !!r.doors }), b('base', (r) => !!r.doors)] },
  ],
  spiral: [
    { group: 'place', open: true, fields: [n('ox'), n('oy'), n('oz'), n('angle', -360, 360)] },
    { group: 'steps', open: true, fields: [c('rule', [...Object.keys(SPIRAL_RULES), 'none']), n('rise', 300, 20000), n('n', 0, 120), n('step', 10, 60), c('hand', ['1', '-1']), n('R', 400, 3000)] },
    { group: 'post', open: true, fields: [s('post', { kinds: KINDS.round }), n('above', 0, 2000), s('sleeve', { kinds: KINDS.round, blank: true }), m('material'), b('base'), ...[n('bt', 6, 80), n('bl', 100, 1000), n('rod', 8, 40), n('sx', 50, 950), n('embed', 50, 2000)].map(([k, t, o]) => [k, t, { ...o, when: (r) => r.base }])] },
    { group: 'treads', open: true, fields: [c('tread', TREADS), n('t', 3, 40), n('over', 0, 100), n('bar', 0, 150), n('barT', 3, 30), n('weld', 2, 20)] },
    { group: 'landing', fields: [c('landing', LANDINGS), n('la', 30, 180, (r) => r.landing === 'sector'), c('exit', EXITS, (r) => r.landing !== 'none'), n('guard', 0, 1500, (r) => r.landing !== 'none')] },
    { group: 'rail', open: true, fields: [s('bal', { kinds: KINDS.tube, blank: true }), n('per', 1, 6, (r) => !!r.bal), n('inset', 15, 200, (r) => !!r.bal), s('rail', { kinds: KINDS.round, blank: true }), n('hr', 500, 1300, (r) => !!r.rail)] },
    { group: 'stringer', fields: [b('stringer'), b('sroll', (r) => r.stringer), ...[n('st', 4, 40), n('sd', 80, 900), n('su', 0, 300)].map(([k, t, o]) => [k, t, { ...o, when: (r) => r.stringer }])] },
  ],
  shell: [
    { group: 'place', open: true, fields: [n('ox'), n('oy'), n('oz'), n('angle', -360, 360)] },
    { group: 'form', open: true, fields: [c('shape', SHELL_SHAPES), c('side', SHELL_SIDES, (r) => round(r) || r.shape === 'helix'), n('d0', 20, 30000, (r) => round(r) && r.shape !== 'rect'), n('a', 20, 30000, (r) => r.shape === 'rect'), n('b', 20, 30000, (r) => r.shape === 'rect'), n('rc', 1, 5000, (r) => r.shape === 'rect'), n('d1', 20, 30000, (r) => round(r) && r.shape !== 'cylinder'),
      n('R', 20, 15000, (r) => r.shape === 'helix' || r.shape === 'ramp'), n('w', 5, 6000, (r) => !round(r)), n('w1', 5, 6000, (r) => r.shape === 'warp'), n('h', 5, 60000), n('turn', -1440, 1440, (r) => !round(r)), n('ex', -15000, 15000, (r) => ['ecc', 'rect', 'warp'].includes(r.shape)), n('ey', -15000, 15000, (r) => ['ecc', 'rect', 'warp'].includes(r.shape)), c('lie', ['x', 'z'], (r) => r.shape === 'twist')] },
    { group: 'plate', open: true, fields: [n('t', 1, 200), m('material'), n('k', 0.3, 0.5, round), n('lim', 0.05, 5, (r) => !round(r))] },
    { group: 'divide', open: true, fields: [...[n('sl', 500, 30000), n('sw', 300, 6000)].map(([k, t, o]) => [k, t, { ...o, when: (r) => round(r) || r.shape === 'helix' || r.shape === 'ramp' }]), n('courses', 0, 40, round), n('plates', 0, 24, (r) => !['twist', 'warp'].includes(r.shape)), n('seam', -360, 360, round), b('stag', round), c('one', SHELL_ONE, (r) => !['twist', 'warp'].includes(r.shape))] },
    { group: 'seams', fields: [c('joint', ['cjp', 'none'], (r) => !['twist', 'warp'].includes(r.shape)), n('gap', 0, 4, round), ...[n('bev', 0, 60), n('face', 0, 200), c('bside', ['out', 'in'])].map(([k, t, o]) => [k, t, { ...o, when: (r) => round(r) && r.joint === 'cjp' }])] },
    { group: 'endcuts', fields: [n('c0', -75, 75), n('c0d', -360, 360, (r) => r.c0 !== 0), n('c1', -75, 75), n('c1d', -360, 360, (r) => r.c1 !== 0)].map(([k, t, o]) => [k, t, { ...o, when: (r) => round(r) && (!o.when || o.when(r)) }]) },
    { group: 'nozzles', fields: [x('noz', round), n('nw', 2, 30, (r) => round(r) && !!r.noz), ['nmat', 'm', { when: (r) => round(r) && !!r.noz }]] },
  ],
  tank: TANK_FIELDS,
});
/** Labels and hints that say it another way where the roof is carried by joists. */
const WITH_JOISTS = new Set(['gen.f.portal.over', 'gen.f.portal.raf', 'gen.hint.portal.canopy']);
export const wordKey = (k, r) => (WITH_JOISTS.has(k) && joisted(r) ? k + '-joist' : k);
/** Every key of the language file these forms use (tests ask for them all). */
export function formKeys() {
  const out = new Set();
  for (const [kind, groups] of Object.entries(FORMS)) for (const g of groups) { out.add('gen.g.' + g.group); for (const [k, t, o] of g.fields) { out.add(`gen.f.${kind}.${k}`); if (t === 'c') for (const v of o.list) out.add(`gen.c.${kind}.${k}.${v}`); } }
  for (const k of WITH_JOISTS) out.add(k + '-joist');
  return [...out];
}
