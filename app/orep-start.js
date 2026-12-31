/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-start.js — own report formats: the ready ones, to use as they are or to copy and change. No DOM.
 *
 *   starts() → [format]   in the words of the language in use; their ids are 'rf-0' and up to 'rf-99', which no format of a person has (orep-rec.js freeId starts far above)
 *   isStart(id)
 */
import { t } from './i18n.js';
import { colsOf, cleanFormat } from './orep-rec.js';

const LIST = () => [
  ['material', 'parts', ['mark', 'type', 'profile', 'material', 'length', 'count', 'each', 'weight']],
  ['buy', 'stock', ['profile', 'material', 'stock', 'bars', 'length-bought', 'used', 'waste', 'weight']],
  ['shop', 'parts', ['no', 'mark', 'profile', 'material', 'length', 'count', ...['cut', 'drilled', 'fitted'].map((k) => ({ f: 'tick', label: t('orep.s.' + k), w: 17 })), { f: 'blank', label: t('orep.s.remarks') }], { group: [{ f: 'asm' }], subs: false, page: { h: 2.6 } }],
  ['ship', 'asm', ['no', 'mark', 'type', 'profile', 'length', 'place', 'count', 'weight', { f: 'tick', label: t('orep.s.loaded'), w: 17 }, { f: 'tick', label: t('orep.s.received'), w: 17 }], { group: [{ f: 'truck', page: true }], sign: [t('orep.s.by-out'), t('orep.s.by-in')] }],
  ['bolts', 'bolts', ['item', 'dia', 'length', 'grade', { f: 'count', sum: false }, 'weight'], { group: [{ f: 'joint' }], subs: false }],
  ['welds', 'welds', ['no', 'mark', 'parts', 'kind', 'size', { f: 'length', d: 0 }, 'count', 'class', { f: 'tick', label: t('orep.s.ok'), w: 14 }, { f: 'blank', label: t('orep.s.remarks') }], { group: [{ f: 'joint' }], subs: false, sign: [t('orep.s.inspector')] }],
  ['weights', 'parts', ['profile', 'material', 'count', 'run', 'weight', 'net', 'paint'], { group: [{ f: 'type' }] }],
  ['phases', 'parts', ['type', 'count', 'weight', 'net', 'paint'], { group: [{ f: 'phase' }] }],
  ['plates', 'plates', ['mark', 'thick', 'material', 'length', 'width', 'shape', 'count', 'weight'], { group: [{ f: 'thick' }] }],
  ['cuts', 'cuts', ['bar', 'stock', 'mark', 'length', 'count', { f: 'tick', label: t('orep.s.cut'), w: 17 }], { group: [{ f: 'profile' }] }],
  ['stairs', 'parts', ['mark', 'type', 'profile', 'material', 'length', 'count', 'weight'], { where: [{ f: 'stair', op: 'full' }], group: [{ f: 'stair' }] }],
  ['rebar', 'rebar', ['mark', 'rsize', 'shape', 'a', 'b', 'c', 'count', 'length', 'run', 'weight', 'role'], {}],
  ['status', 'asm', ['mark', 'profile', 'place', 'stage', 'again', 'count', 'weight'], { group: [{ f: 'lot' }] }],
  ['changes', 'changes', ['state', 'piece', 'place', 'change', 'effect', 'diff'], { group: [{ f: 'group' }] }],
  ['site-bolts', 'bolts', ['grid', 'item', 'dia', 'length', 'grade', 'tight', 'count', { f: 'tick', label: t('orep.s.ok'), w: 14 }], { where: [{ f: 'site', op: 'is', v: 'y' }, { f: 'item', op: 'is', v: 'bolt; rod' }], group: [{ f: 'level' }, { f: 'joined' }], subs: false }],   // new ones after it: the ids go by the order
  ['sheets', 'sheets', ['mark', 'shape', 'tmm', 'colour', 'length', 'across', 'count', 'run', 'acover', 'weight', 'cuts'], { group: [{ f: 'surface' }] }],
];
export const starts = () => LIST().map(([key, list, cols, more = {}], i) => ({ id: 'rf-' + i, name: t('orep.start.' + key), list, cols: colsOf(cols), page: { ...(cols.length > 8 ? {} : { up: true }), ...more.page }, ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== 'page')) })).map((f) => cleanFormat(f).fmt);
export const isStart = (id) => /^rf-\d{1,2}$/.test(id);
