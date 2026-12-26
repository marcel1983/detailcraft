/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-factors.js — the numbers that the load cases are combined with, besides their kinds: those of the earthquake (ASCE 7) and those of the National Annex (EN 1990). DOM-free.
 *
 *   DEFAULT_SITE · cleanSite(untrusted) → the site values of the Seismic site block (analysis.loads.site)
 *   seismicFactors(analysis) → { SDS, rho }       what every "make combinations" button uses: SDS from the site values, else that of the Seismic block; rho of the site block
 *   sdsFrom(analysis) → 'site' | 'block' | ''     where that SDS comes from ('': there is none)
 *   sdsText(analysis, t) → that, in words
 *   factorText(analysis, by) → a short text that changes when those numbers do: by 'asce7-16' the earthquake's, and only with an earthquake case; by 'en1990' the annex's
 */
import { designValues, SITE_CLASSES, systemById } from './seismic-asce7.js';
import { cleanConcrete } from './frame-concrete.js';
import { cleanNA } from './frame-combos.js';

const n = (v, d, lo, hi) => { const x = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : d; };
export const DEFAULT_SITE = Object.freeze({ edition: '7-16', Ss: 0, S1: 0, SMS: 0, SM1: 0, siteClass: 'D', d1exception: false, TL: 8, risk: 'II', system: 'rc-smf', Ie: 1, rho: 1, lat: '', lon: '', mp: null });

export function cleanSite(x) {
  const s = x && typeof x === 'object' ? x : {};
  const mp = s.mp && Array.isArray(s.mp.periods) && Array.isArray(s.mp.ordinates) && s.mp.periods.length === s.mp.ordinates.length && s.mp.periods.length >= 2 && s.mp.periods.length <= 60
    && s.mp.periods.every((v, k) => Number.isFinite(v) && v >= 0 && (k === 0 || v > s.mp.periods[k - 1])) && s.mp.ordinates.every((v) => Number.isFinite(v) && v >= 0)
    ? { periods: s.mp.periods.map(Number), ordinates: s.mp.ordinates.map(Number) } : null;
  return { edition: ['7-16', '7-22'].includes(s.edition) ? s.edition : '7-16', Ss: n(s.Ss, 0, 0, 5), S1: n(s.S1, 0, 0, 3), SMS: n(s.SMS, 0, 0, 6), SM1: n(s.SM1, 0, 0, 4),
    siteClass: SITE_CLASSES.includes(s.siteClass) ? s.siteClass : 'D', d1exception: s.d1exception === true, TL: n(s.TL, 8, 1, 30), risk: ['I', 'II', 'III', 'IV'].includes(s.risk) ? s.risk : 'II',
    system: systemById(s.system) ? s.system : 'rc-smf', Ie: n(s.Ie, 1, 1, 1.5), rho: n(s.rho, 1, 1, 1.5), lat: String(s.lat ?? '').slice(0, 12), lon: String(s.lon ?? '').slice(0, 12), mp };
}

const siteSDS = (s) => { const v = designValues(s.edition === '7-22' ? { edition: '7-22', SMS: s.SMS, SM1: s.SM1 } : { edition: '7-16', Ss: s.Ss, S1: s.S1, siteClass: s.siteClass, d1exception: s.d1exception }); return v && !v.error && v.SDS > 0 ? v.SDS : 0; };
export function seismicFactors(a) {
  const s = cleanSite(a?.loads?.site);
  return { SDS: siteSDS(s) || cleanConcrete(a?.concrete)?.seismic.SDS || 0, rho: s.rho };      // no site values typed: those of the Seismic block
}
export const sdsFrom = (a) => (siteSDS(cleanSite(a?.loads?.site)) ? 'site' : seismicFactors(a).SDS ? 'block' : '');

/** What is said when the combinations are made: with which SDS, and that nobody typed it where it is the one the Seismic block starts with. Nothing without an earthquake case. */
export function sdsText(a, t) {
  const from = (a?.cases || []).some((c) => c.kind === 'seismic') ? sdsFrom(a) : ''; return from ? ' ' + t('frame.combo.sds-' + from, { v: String(Math.round(seismicFactors(a).SDS * 1000) / 1000) }) : '';
}

export function factorText(a, by) {
  if (by === 'en1990') return 'na:' + JSON.stringify(cleanNA(a?.design?.na?.combos)) + (a?.design?.eq === '6.10ab' ? 'ab' : '');
  if (!(a?.cases || []).some((c) => c.kind === 'seismic')) return '';
  const f = seismicFactors(a); return 'eq:' + f.SDS.toFixed(6) + ',' + f.rho;
}
