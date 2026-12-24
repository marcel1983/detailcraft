// SPDX-License-Identifier: Apache-2.0
/**
 * rail-rules.js: what the rule sets of steelstair.js ask of a railing beyond its height: openings, the handrail's size, its extensions and returns, room for the hand. Host-free. Millimetres.
 *
 *   railRule(id) → { guard (height), handrail { min, max } | null, asHand { min, max } | null (a top rail that is the handrail too), opening, high { from, opening } | null (the larger opening above a height),
 *                    triangle | null (between riser, tread and bottom rail, where nothing closes it), round { min, max } | null, other { round: [min, max], side: [min, max] } | null (perimeter and widest side
 *                    of a handrail that is not round), above | null (how far it goes on level past the top riser), below | null ('going': one tread on past the bottom riser), clear | null (room for the hand), into | null
 *                    (how far it may stand into the least width), both (a handrail at each side), toe | null, toeGap | null (how far over the floor a toe plate may stand), cite }
 *   null = the rule set says nothing about it here; nothing is then checked, and it is said so.
 * `checked`: 'primary' = read in the regulation's own text, 'secondary' = read in a guide that quotes it, 'unverified' = not read.
 */
import { rule } from './steelstair.js';

const INCH = 25.4;
const NONE = Object.freeze({ high: null, triangle: null, round: null, other: null, above: null, below: null, clear: null, into: null, both: false, toe: null, toeGap: null, cite: Object.freeze([]) });
const MORE_RAIL = Object.freeze({
  'us-ibc-2021': Object.freeze({
    high: { from: 36 * INCH, opening: 4.375 * INCH }, triangle: 6 * INCH, round: { min: 1.25 * INCH, max: 2 * INCH }, other: { round: [4 * INCH, 6.25 * INCH], side: [1 * INCH, 2.25 * INCH] },
    above: 12 * INCH, below: 'going', clear: 1.5 * INCH, into: 4.5 * INCH, both: true, toe: null,
    cite: Object.freeze([
      // i18n-ignore: citation, as written
      { ref: 'IBC section 1015.4', says: 'no 4 in sphere up to 36 in high, no 4-3/8 in sphere from 36 to 42 in; no 6 in sphere in the triangle of riser, tread and bottom rail', checked: 'secondary', note: 'AISC Design Guide 34, Table 3-8, which quotes the 2015 edition' },
      // i18n-ignore: citation, as written
      { ref: 'IBC sections 1014.3 and 1011.11', says: 'round handrail 1-1/4 to 2 in; another shape 4 to 6-1/4 in around and 2-1/4 in at most across; a handrail at each side', checked: 'secondary', note: 'same table' },
      // i18n-ignore: citation, as written
      { ref: 'IBC sections 1014.6 and 1014.8', says: 'handrail 12 in on past the top riser and one tread past the bottom one, returned to a wall, guard or walking surface; 4-1/2 in at most into the width at each side', checked: 'secondary', note: 'same table' },
      // i18n-ignore: citation, as written
      { ref: 'IBC section 1014.7', says: '1-1/2 in between a handrail and the wall', checked: 'unverified', note: 'remembered, not read; confirm' },
    ]),
  }),
  'us-osha-1910': Object.freeze({
    high: null, triangle: null, round: null, other: null, above: null, below: null, clear: 2.25 * INCH, into: null, both: false, toe: 3.5 * INCH, toeGap: 0.25 * INCH,
    cite: Object.freeze([
      // i18n-ignore: citation, as written
      { ref: '29 CFR 1910.29(f)(2) and (f)(6)', says: '2-1/4 in between a handrail and any other object; the ends of rails do not stick out so as to be a hazard', checked: 'secondary', note: 'AISC Design Guide 34, Table 3-8' },
      // i18n-ignore: citation, as written
      { ref: '29 CFR 1910.29(k)(1)(ii)', says: 'toeboard 3-1/2 in high at least, where one is needed', checked: 'primary', note: 'read at osha.gov 2026-12-02 for the platforms of this program; whether one is needed is for the person to say' },
      // i18n-ignore: citation, as written
      { ref: '29 CFR 1910.29(k)(1)(iii)', says: 'a toeboard not more than 0.25 in clear of the surface', checked: 'primary', note: 'same page' },
    ]),
  }),
});
export function railRule(id) {
  const ru = rule(id), m = MORE_RAIL[ru.id] || NONE;
  return { ...NONE, ...m, id: ru.id, guard: ru.guard, handrail: ru.handrail, asHand: ru.topRailAsHandrail || null, opening: ru.opening || null };
}
