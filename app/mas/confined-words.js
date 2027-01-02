/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined-words.js — the checks of a confined wall (confined.js) in words. What is right is said to meet the detailing minimum of the norm, with its clause, and never more than that: nothing here says that a wall is strong enough. No DOM.
 *
 *   checkText(c, walls) → the sentence        walls: to name the other wall of a crossing that is not worked out
 *   checkDo(c) → what to do about one that does not meet or that somebody has to say something of, for Problems; '' when nothing is to be done
 *   valueText(v, unit) → a value in the units in use        unit: 'mm' | 'size' [a, b] | 'mm2' | 'MPa' | 'pct' | 'ratio'
 *   codeNotes(state) → [text] what the work is compared with: the norm, whether the project chose it, and that the text that was read is not the official one
 */
import { t } from '../i18n.js';
import { lenText, tenthText, unitText, dimStyle } from '../dim-style.js';
import { NTCM } from '../codes/ntcm-2023.js';
import { codeFor } from '../codes/codes.js';
import { masName } from './mas-words.js';

const LENGTHS = ['x', 'z', 'h', 'len', 'into', 'need'], r1 = (v) => String(Math.round(v * 10) / 10 + 0);
export function valueText(v, unit) {
  if (unit === 'size') return v.map(tenthText).join(' × ') + ' mm';
  if (unit === 'mm') return tenthText(v) + ' mm';
  if (unit === 'mm2') return dimStyle().units === 'ftin' ? (v / 645.16).toFixed(2) + ' in²' : r1(v) + ' mm²';
  return r1(v) + (unit === 'pct' ? ' %' : unit === 'ratio' || !unit ? '' : ' ' + unit);
}
export function checkText(c, walls = []) {
  const vars = { ...c.vars }, other = vars.with && walls.find((w) => w.id === vars.with); for (const k of LENGTHS) if (typeof vars[k] === 'number') vars[k] = lenText(vars[k]);
  if (c.id === 'cross') Object.assign(vars, { name: other ? masName(other, walls) : '?', why: t('mas.conf.why.' + vars.why) });
  if (vars.by) vars.why = t('mas.conf.by.' + vars.by, vars); if (vars.bar === '1/4') vars.bar = '1/4"';
  const side = vars.side ? '.' + vars.side : ''; if (c.status === 'note') return unitText(t('mas.conf.note.' + c.id + side, vars));
  const what = t('mas.conf.what.' + c.id + side, vars), plain = c.found === undefined, say = t('mas.conf.' + c.status + (plain ? '.plain' : c.status === 'not' ? '.' + c.lim : ''), { what, clause: c.clause, ...(plain ? {} : { found: valueText(c.found, c.unit), need: valueText(c.need, c.unit) }) });
  return unitText(say + (c.state === 'two' ? '' : ' ' + t('mas.conf.state.' + c.state)));
}
const DO = { 'k-wall': 'k-size', 'd-wall': 'd-size', 'steel-k': 'steel', 'steel-d': 'steel', 'tie-k': 'tie', 'tie-d': 'tie', 'tie-end': 'tie', 'tie-lap': 'tie', 'tie-fit': 'fit', 'tie-fit-d': 'fit', 'bar-most': 'bar', 'bar-most-d': 'bar', 'clear-d': 'clear', 'lap-short-d': 'lap-short', 'open-hit': 'open', 'open-jamb': 'open', 'level-room': 'high' };
/** In the words of these a note already says what to do. */
const SAID = new Set(['door-dala', 'hand-room', 'level-room', 'lap-half', 'lap-none', 'level-cut', 'hook-end', 'foot-hook']);
export const checkDo = (c) => (c.status === 'meets' || (c.status === 'note' && SAID.has(c.id)) ? '' : t('mas.conf.do.' + (c.id === 'hook-room' && c.vars?.n ? 'hook-open' : DO[c.id] || c.id)));
export function codeNotes(state) {
  const c = codeFor(state, 'masonry'); return [t('mas.conf.dwg.code', { code: NTCM.name }), ...(c.id === null ? [t('mas.conf.dwg.code.none')] : c.known ? [] : [t('mas.conf.dwg.code.unknown', { name: c.id })]), ...(NTCM.official ? [] : [t('mas.conf.dwg.code.copy')])];
}
