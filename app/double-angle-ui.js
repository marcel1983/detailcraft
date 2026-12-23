/* SPDX-License-Identifier: Apache-2.0 */
/**
 * double-angle-ui.js — one angle or two back to back, chosen under the profile list wherever a member's section is chosen (tool-options-ui.js, member-props-ui.js).
 *
 *   doubleFields({ field, numIn, selectIn }, name, profiles, set) → nodes: none unless the section is an angle or a double angle; set(name) takes the new section
 *   doublesOf(members) → the double angles a model already has, by name, for the profile lists
 */
import { getProfile } from './profiles.js';
import { doubleName } from './double-angle.js';
import { t } from './i18n.js';

export const doublesOf = (members) => [...new Set((members || []).map((m) => m.profile).filter((n) => /^2L\s*\d/i.test(n || '')))].sort();

export function doubleFields({ field, numIn, selectIn }, name, profiles, set) {
  const P = getProfile(name, profiles), two = P?.kind === '2L', leg = two ? P.leg : P; if (!leg || leg.kind !== 'L') return [];
  const uneven = (leg.h ?? leg.b) !== leg.b, gap = two ? P.gap : leg.source === 'aisc' ? 9.525 : 10, make = (g, short) => doubleName(leg, g, short), can = getProfile(make(gap, false), profiles)?.kind === '2L'; if (!can) return [];
  const list = [['1', t('prof.double.one')], ...(uneven ? [['L', t('prof.double.long')], ['S', t('prof.double.short')]] : [['L', t('prof.double.two')]])], now = !two ? '1' : P.slbb ? 'S' : 'L', pick = selectIn(list, now, (v) => set(v === '1' ? leg.name : make(gap, v === 'S')));
  pick.dataset.doubleAngle = '';
  return [...field(t('prof.double'), pick), ...(two ? field(t('prof.double.gap'), numIn(Math.round(P.gap * 1000) / 1000, (g) => set(make(g, P.slbb)), { min: 0, max: 100 })) : [])];
}
