/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/unit-box.js — boxes for sizes and weights in the units the project shows: millimetres, or feet and inches. What is kept is always millimetres and kg.
 *
 *   unitsOf(dims) → U      dims: the dimension style in force (dim-style.js); its `units` counts
 *     U.ft                      feet and inches?
 *     U.len(mm)                 a length as it is written: 1008, or 39 11/16"; one that is no sixteenth of an inch is written with decimals, so it is not rounded in silence
 *     U.kg(kg)                  the weight of one metre of a sheet, or of one foot, without its unit
 *     U.label(text, kind)       the name of a box with its unit
 *     U.read(text, kind) → { ok, value } | { ok: false, why }      what was typed. In feet and inches a number without a unit is in inches, as the name of the box says; 25mm is read too
 *     U.box(value, onSet, { kind, min, max, id, label, hint, data, wrong }) → <input>       kind: 'len' | 'kg' | 'num'. It may be left empty: onSet(null). What was not touched is not set again
 *     U.run(fn)                 fn() with these units for the words of others (lenText)
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { readNum } from '../numtext.js';
import { withUnits, lenText, lenValue, LB } from '../dim-style.js';

const IN = 25.4, PER_FT = LB * 0.3048, r3 = (v) => Math.round(v * 1000) / 1000 + 0, r4 = (v) => Math.round(v * 10000) / 10000 + 0;
const HAS_UNIT = /['"’‘′″“”]|\d\s*(?:mm|cm|m|in|inch|inches|ft|feet|foot)\b/i;
export function unitsOf(dims) {
  const ft = dims?.units === 'ftin', run = (fn) => withUnits({ units: ft ? 'ftin' : 'mm' }, fn);
  const len = (mm) => { if (!ft) return String(r3(mm)); const s = run(() => lenText(mm)); return Math.abs(lenValue(s) - mm) < 0.06 ? s : r4(mm / IN) + '"'; };
  const kg = (v) => String(r3(ft ? v * PER_FT : v)), show = (v, kind) => (v === null || v === undefined || Number.isNaN(v) ? '' : kind === 'len' ? len(v) : kind === 'kg' ? kg(v) : String(r3(v)));
  const unit = { len: ft ? 'in' : 'mm', kg: ft ? 'lb/ft' : 'kg/m' };
  function read(raw, kind) {
    const s = String(raw ?? '').trim(), r = readNum(s); if (!r.ok) return { ok: false, why: tr('calc.err.' + r.code, { pos: r.pos + 1, text: r.text }) };
    return { ok: true, value: kind === 'len' && ft && !HAS_UNIT.test(s) ? r.value * IN : kind === 'kg' && ft ? r.value / PER_FT : r.value };
  }
  function box(value, onSet, { kind = 'len', min = null, max = null, id, label, hint, data = {}, wrong = () => {} } = {}) {
    const was = show(value, kind), i = el('input', { type: 'text', className: 'dc-input dc-num', value: was, id, autocomplete: 'off', spellcheck: false, placeholder: hint, 'aria-label': label, dataset: data });
    i.addEventListener('change', () => {
      const s = i.value.trim(), no = (why) => { i.setAttribute('aria-invalid', 'true'); wrong(label ? label + ': ' + why : why, i); }; if (s === was.trim()) { i.removeAttribute('aria-invalid'); return; }
      if (!s) { i.removeAttribute('aria-invalid'); onSet(null); return; } const r = read(s, kind); if (!r.ok) { no(r.why); return; } const e = 1e-6;
      if ((min !== null && r.value < min - e) || (max !== null && r.value > max + e)) { no(min !== null && max !== null ? tr('app.num.range', { min: show(min, kind), max: show(max, kind) }) : min !== null ? tr('app.num.min', { min: show(min, kind) }) : tr('app.num.max', { max: show(max, kind) })); return; }
      i.removeAttribute('aria-invalid'); onSet(r4(r.value));
    });
    return i;
  }
  return { ft, run, len, kg, show, read, box, unit, label: (text, kind = 'len') => (unit[kind] ? tr('cover.sp.unit', { what: text, unit: unit[kind] }) : text) };
}
