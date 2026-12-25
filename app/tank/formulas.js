/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/formulas.js — the formulas of the tank calculation as data: what is worked out, with which figures, the result and where it is written. The same record gives the number and is printed in the report,
 * so what one reads is what was calculated. No DOM.
 *
 *   A step: { id, sys, vals: [[symbol, value, unit]], res: [symbol, value, unit], mm (a thickness or length as mm), ref, flat? }
 *     unit 'm' 'ft' 'mm' 'in' 'MPa' 'psi' ''     flat: no liquid at the design point, the part of the pressure was taken as 0
 *   shellStep(id, { sys, D, H, G, S, E, CA, ref })     id 'td' | 'tt' (API 3.6.3.2), 'ta' (App. A), 'tw' (AWWA 3-37); D, H and CA in mm, S in the unit of `sys`
 *   stressStep(id, { sys, D, H, G, t, CA, ref })       the same formula turned round: the stress in a plate of thickness t (mm), for the liquid ('sd') without its corrosion allowance CA
 *   ringWidthStep({ sys, tb, H, G, k, ref })           k tb / sqrt(H G)          with Fy and Y in place of k: 2 tb sqrt(Fy / (2 Y G H)), API 650 13th ed. 5.5.2, G no more than 1
 *   symbolic(step), numbers(step)                      'td = 4.9 D (H - 0.3) G / Sd + CA', '4.9 × 12 × (7.2 - 0.3) × 1 / 160 + 0'
 *   fig(v)                                             a figure for those lines: 4 decimals at most, without zeros at the end
 */
import { IN, FT, SHELL_K } from './values.js';

const LEN = { si: ['m', 1000], us: ['ft', FT] }, THICK = { si: ['mm', 1], us: ['in', IN] }, STRESS = { si: 'MPa', us: 'psi' };
export const fig = (v) => String(Math.round(v * 1e4) / 1e4);

export function shellStep(id, { sys, D, H, G, S, E = null, CA = 0, ref }) {
  const { k, off: o } = SHELL_K[sys], off = id === 'tw' ? 0 : o, [lu, ld] = LEN[sys], [tu, td] = THICK[sys], d = D / ld, h = H / ld, ca = CA / td, head = h - off, flat = head <= 1e-9;
  const t = (flat ? 0 : k * d * head * G / (S * (E ?? 1))) + ca;
  const sS = { td: 'Sd', tt: 'St', ta: 'S', tw: 's' }[id], sH = id === 'tw' ? 'hp' : 'H';
  const vals = [['D', d, lu], [sH, h, lu], ...(id === 'tt' ? [] : [['G', G, '']]), [sS, S, STRESS[sys]], ...(E === null ? [] : [['E', E, '']]), ...(id === 'tt' ? [] : [['CA', ca, tu]])];
  return { id, sys, k, off, vals, res: ['t' + (id === 'td' ? 'd' : id === 'tt' ? 't' : ''), t, tu], mm: t * td, ref, ...(flat ? { flat: true } : {}) };
}
export function stressStep(id, { sys, D, H, G, t, CA = 0, ref }) {
  const { k, off } = SHELL_K[sys], [lu, ld] = LEN[sys], [tu, td] = THICK[sys], head = Math.max(0, H / ld - off), net = id === 'sd' ? t - CA : t, S = net > 0 ? k * (D / ld) * head * G / (net / td) : Infinity;
  return { id, sys, k, off, vals: [['D', D / ld, lu], ['H', H / ld, lu], ...(id === 'st' ? [] : [['G', G, '']]), ['t', t / td, tu], ...(id === 'sd' ? [['CA', CA / td, tu]] : [])], res: [id === 'st' ? 'St' : 'Sd', S, STRESS[sys]], ref, ...(head === 0 ? { flat: true } : {}) };
}
export function ringWidthStep({ sys, tb, H, G, k, Fy, Y, ref }) {
  const [lu, ld] = LEN[sys], [tu, td] = THICK[sys]; if (Fy) { const g = Math.min(G, 1), w = 2 * tb / td * Math.sqrt(Fy / (2 * Y * g * H / ld)); return { id: 'width', sys, vals: [['tb', tb / td, tu], ['Fy', Fy, STRESS[sys]], ['Y', Y, STRESS[sys] + '/' + lu], ['G', g, ''], ['H', H / ld, lu]], res: ['L', w, tu], mm: w * td, ref }; }
  const w = k * (tb / td) / Math.sqrt(H / ld * G);
  return { id: 'width', sys, k, vals: [['tb', tb / td, tu], ['H', H / ld, lu], ['G', G, '']], res: ['w', w, tu], mm: w * td, ref };
}

/* i18n-ignore-start: formulas, the same in every language */
export function symbolic(s) {
  const v = Object.fromEntries(s.vals.map(([n, x]) => [n, x])), g = 'G' in v ? ' G' : '';
  if (s.id === 'width') return 'Fy' in v ? 'L = 2 tb sqrt(Fy / (2 Y G H))' : `w = ${s.k} tb / sqrt(H G)`;
  if (s.id === 'sd' || s.id === 'st') return `${s.res[0]} = ${s.k} D (H - ${s.off})${g} / ${'CA' in v ? '(t - CA)' : 't'}`;
  if (s.id === 'tw') return `t = ${s.k} hp D G / (s E) + CA`;
  return `${s.res[0]} = ${s.k} D (H - ${s.off})${g} / ${s.id === 'ta' ? '(E S)' : s.vals.find(([n]) => /^S/.test(n))[0]}${'CA' in v ? ' + CA' : ''}`;
}
export function numbers(s) {
  const v = Object.fromEntries(s.vals.map(([n, x]) => [n, fig(x)])), g = 'G' in v ? ` × ${v.G}` : '', ca = 'CA' in v ? ` + ${v.CA}` : '';
  if (s.id === 'width') return 'Fy' in v ? `2 × ${v.tb} sqrt(${v.Fy} / (2 × ${v.Y} × ${v.G} × ${v.H}))` : `${s.k} × ${v.tb} / sqrt(${v.H} × ${v.G})`;
  if (s.id === 'tw') return `${s.k} × ${v.hp} × ${v.D}${g} / (${v.s} × ${v.E})${ca}`;
  const top = `${s.k} × ${v.D} × (${v.H} - ${s.off})${g}`;
  if (s.id === 'sd' || s.id === 'st') return `${top} / ${'CA' in v ? `(${v.t} - ${v.CA})` : v.t}`;
  return `${top} / ${s.id === 'ta' ? `(${v.E} × ${v.S})` : v.Sd ?? v.St}${ca}`;
}
/* i18n-ignore-end */
