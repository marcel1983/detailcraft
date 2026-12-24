// SPDX-License-Identifier: Apache-2.0
/**
 * stair-rules.js: what the rule sets of steelstair.js do not hold and the stairs with turns, landings and storeys need: headroom, the length of a landing,
 * the least width, how much risers may differ, closed risers. Host-free: no DOM, no imports. Millimetres.
 *
 *   MORE_RULES[id] = { headroom, landing, width, uneven, closed, cite }      null = the rule set says nothing about it here
 *   moreRule(id)   → one (an unknown id → an empty one)
 *
 * `checked` has the same three words as in steelstair.js: 'primary' = read in the regulation's own text, 'secondary' = read in a guide that quotes it, 'unverified' = not read.
 * The figures of the two rule sets of the United States were read in AISC Design Guide 34 (2018), Table 3-8 and Section 3.4, which quotes the 2015 edition of the building code
 * and 29 CFR 1910.25; the 2021 edition of the code was not at hand. The building regulations of Nicaragua at hand (RNC-07 and the seismic code for Managua) give the loads on
 * stairs and railings, no limits for their shape, so there is no rule set for them.
 */
const INCH = 25.4;
const NONE = Object.freeze({ headroom: null, landing: null, width: null, uneven: null, closed: false, cite: Object.freeze([]) });

export const MORE_RULES = Object.freeze({
  'us-ibc-2021': Object.freeze({
    headroom: 80 * INCH, landing: 48 * INCH, width: 44 * INCH, uneven: 0.375 * INCH, closed: true,
    cite: Object.freeze([
      // i18n-ignore: citation, as written
      { ref: 'IBC sections 1011.2 and 1011.3', says: 'width 44 in minimum (36 in for fewer than 50 occupants); headroom 80 in minimum above the nosings', checked: 'secondary', note: 'AISC Design Guide 34, Table 3-8, which quotes the 2015 edition' },
      // i18n-ignore: citation, as written
      { ref: 'IBC section 1011.6', says: 'landing as wide as the stair; 48 in in the direction of travel is enough on a straight run', checked: 'secondary', note: 'same table' },
      // i18n-ignore: citation, as written
      { ref: 'IBC sections 1011.5.4 and 1011.5.5.3', says: 'risers and treads of a flight alike within 3/8 in; risers closed, with exceptions for some uses', checked: 'secondary', note: 'same table' },
    ]),
  }),
  'us-osha-1910': Object.freeze({
    headroom: 80 * INCH, landing: 30 * INCH, width: 22 * INCH, uneven: null, closed: false,
    cite: Object.freeze([
      // i18n-ignore: citation, as written
      { ref: '29 CFR 1910.25(b)(2)', says: 'headroom 80 in minimum above the treads', checked: 'secondary', note: 'AISC Design Guide 34, Table 3-8' },
      // i18n-ignore: citation, as written
      { ref: '29 CFR 1910.36(g)(2)', says: '28 in minimum width on an exit route', checked: 'secondary', note: 'same table; not applied by itself: the 22 in of 1910.25(c)(4) are' },
    ]),
  }),
});
export const moreRule = (id) => MORE_RULES[id] || NONE;
