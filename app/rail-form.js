/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-form.js: the fields of a railing (steelstair/rail-rec.js), as a table, for the window of a stair and for that of a railing by itself; the railing of an older stair in it; what a stretch is called. No DOM.
 *
 *   RAIL_FORM = [{ group, fields: [[path, type, { min, max, list, kinds, more, when(rail, w) }]] }]     type: n a number, c one of a list, m a material, s a section of the kinds given (`more`: flat bars beside them), t a section typed
 *     w = { own (a railing by itself), slab, steel (what it can stand on), opening, wall (a stretch has its handrail on the wall) }. A label is stair.rl.f.<path>, a group's stair.rl.g.<group>, a choice's stair.rl.c.<path>.<value>
 *   railFormKeys()          every key of the language file it uses
 *   railOfOlder(x)          → { rail, told: [code] } the railing of a generator's stair (gen: 1) in this form, or null when it has none
 *   stretchWord(key)        → 'Flight 2, left': a stretch as people say it          bay: 'l1outer', 'f2R', 'o1N', 'e3'
 *   railFieldsOf(infill)    the choices one stretch may have of its own, for its row
 */
import { t } from './i18n.js';
import { KINDS, INFILLS, TURNS, railDefaults, railAt } from './steelstair/rail-rec.js';

const n = (path, min, max, when) => [path, 'n', { min, max, when }], c = (path, list, when) => [path, 'c', { list, when }], s = (path, kinds, more, when) => [path, 's', { kinds, more, when }];
const inf = (r, ...k) => k.includes(r.infill) || Object.values(r.at || {}).some((q) => k.includes(q.infill)), guard = (r, w) => w.own || r.L === 'guard' || r.R === 'guard' || (w.opening && r.hole === 'guard') || Object.values(r.at || {}).some((q) => q.kind === 'guard'), is = (...k) => (r, w) => guard(r, w) && inf(r, ...k), hand = (r, w) => (guard(r, w) && r.hand === 'front') || w.wall, round = (r) => r.turn === 'bent' || r.turn === 'elbow' || r.kink !== 'miter', slab = (r, w) => guard(r, w) && w.slab;
const FLATS = ['PL12x50', 'PL12x65', 'PL16x50', 'PL16x75'];
export const RAIL_FORM = Object.freeze([
  { group: 'rail', fields: [c('L', KINDS, (r, w) => !w.own), c('R', KINDS, (r, w) => !w.own), c('hole', ['none', 'guard'], (r, w) => w.opening), n('h', 0, 1600, guard), c('infill', INFILLS, guard), s('top', ['CHS', 'RHS'], null, guard), s('mid', ['CHS', 'RHS'], null, is('bars', 'rails')), n('midN', 0, 12, is('rails')), n('foot', 0, 300, is('bars', 'plate', 'mesh', 'glass', 'cable')),
    ['bar', 't', { when: is('bars') }], n('gap', 0, 600, is('bars')), n('panel.t', 1, 30, is('plate', 'glass')), n('panel.wire', 2, 10, is('mesh')), n('panel.pitch', 10, 150, is('mesh')), n('panel.gap', 5, 80, is('plate', 'mesh', 'glass')), n('cable.d', 5, 12, is('cable')), n('cable.pitch', 30, 300, is('cable')), n('cable.kn', 0, 20, is('cable')),
    s('post', ['CHS', 'RHS'], FLATS, guard), ['mat', 'm', { when: (r, w) => guard(r, w) || w.wall }], n('every', 300, 3000), c('turn', TURNS), c('kink', ['miter', 'bent', 'elbow']), n('r', 20, 500, round)] },
  { group: 'hand', fields: [c('hand', ['none', 'front'], guard), s('handSec', ['CHS', 'RHS'], null, hand), n('handH', 0, 1200, hand), n('handGap', 0, 200, hand), n('wall', 0, 500, (r, w) => w.wall), c('ends', ['return', 'cap'], hand)] },
  { group: 'fix', fields: [c('fix', ['top', 'face', 'plate'], (r, w) => guard(r, w) && !w.own), n('inset', -1, 400, (r, w) => guard(r, w) && (w.own || r.fix === 'top')), n('lap', 40, 600, (r, w) => guard(r, w) && !w.own && r.fix === 'face'), n('weld', 0, 12, guard), c('stiff', ['auto', 'none'], (r, w) => guard(r, w) && !w.own && r.fix === 'top'), n('stiffT', 5, 25, (r, w) => guard(r, w) && !w.own && r.fix === 'top' && r.stiff !== 'none'), ...[['t', 5, 30], ['w', 40, 300], ['h', 80, 500], ['d', 8, 30]].map(([k, a, b]) => n('plate.' + k, a, b, (r, w) => guard(r, w) && !w.own && r.fix === 'plate')),
    c('slab', ['base', 'sleeve'], slab), ...[['t', 5, 40], ['b', 60, 400], ['d', 6, 30]].map(([k, a, b]) => n('base.' + k, a, b, (r, w) => slab(r, w) && r.slab === 'base')), n('embed', 50, 600, (r, w) => slab(r, w) && r.slab === 'sleeve'), s('sleeve', ['CHS', 'RHS'], [''], (r, w) => slab(r, w) && r.slab === 'sleeve')] },
  { group: 'more', fields: [n('toe', 0, 400, guard), n('toeT', 3, 20, (r, w) => guard(r, w) && (r.toe > 0 || Object.values(r.at || {}).some((q) => q.toe > 0))), n('piece', 1200, 12000), n('wide', 0, 12000), c('vent', ['none', 'tell', 'draw'], guard), n('ventD', 6, 25, (r, w) => guard(r, w) && r.vent !== 'none')] },
]);
export function railFormKeys() {
  const out = new Set(['stair.rl.none']);
  for (const g of RAIL_FORM) { out.add('stair.rl.g.' + g.group); for (const [p, ty, o] of g.fields) { out.add('stair.rl.f.' + p); if (ty === 'c') for (const v of o.list) out.add(`stair.rl.c.${p}.${v}`); } }
  return [...out];
}

const SIDES = { L: 'left', R: 'right', left: 'left', right: 'right', inner: 'inner', outer: 'outer', near: 'near', far: 'far', side: 'side', N: 'start', F: 'end' };
export function stretchWord(key) {
  const m = /^(?:(S\d+)?([fl])(\d+)|T(\d+)|o(\d+)|e(\d+))(\w*)$/.exec(key); if (!m) return key;
  const [, st, kind, no, top, hole, own, side] = m, what = own ? t('stair.rl.at.own', { n: own }) : hole ? t('stair.rl.at.hole', { n: hole }) : top ? t('stair.rl.at.top', { n: top }) : t(kind === 'f' ? 'stair.rl.at.flight' : 'stair.rl.at.land', { n: no }) + (st ? ' (' + t('stair.rl.at.storey', { n: st.slice(1) }) + ')' : '');
  return side ? what + ', ' + t('stair.rl.at.s.' + SIDES[side]) : what;
}

/** Whether a stretch has a handrail on the wall, for the fields that only then matter. */
export const wallAsked = (rail, list) => list.some((q) => railAt(rail, q.key, q.chain, q.open).kind === 'wall');

export function railOfOlder(x, profileOf = () => null) {
  if (!x.gen || !x.rails || x.rails === 'none') return null;
  const d = railDefaults(x.rule), told = ['rails-in'], tube = (k) => ['CHS', 'RHS'].includes(profileOf(k)?.kind), post = String(x.postSection2 || ''), flat = /^PL(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/i.exec(post), rail = { ...d, L: x.rails === 'right' ? 'none' : 'guard', R: x.rails === 'left' ? 'none' : 'guard', h: x.railTop > 300 && x.railTop <= 1600 ? x.railTop : 0, every: Math.max(300, Math.min(3000, x.postSpacing || d.every)), infill: x.infill === 'balusters' ? 'bars' : 'none', hand: 'none', turn: 'post' };
  if (tube(x.railSection)) { if (!/^pipe/i.test(x.railSection)) rail.mat = 'A500 Gr C';  rail.top = x.railSection; const sq = profileOf(x.railSection).kind === 'RHS'; if (sq) rail.mid = x.railSection; if (sq && !flat && !tube(post)) rail.post = x.railSection; if (!sq && !flat && !tube(post)) rail.post = x.railSection; } else told.push('rails-section');
  if (flat || tube(post)) rail.post = post;
  if (x.infill === 'balusters') { if (profileOf(x.balusterBar)) rail.bar = x.balusterBar; rail.gap = x.balusterGap >= 20 && x.balusterGap <= 600 ? x.balusterGap : 0; }
  return { rail, told };
}
