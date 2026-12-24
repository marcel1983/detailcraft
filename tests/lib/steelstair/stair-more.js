// SPDX-License-Identifier: Apache-2.0
/**
 * stair-more.js: what is added to a stair with turns, landings and storeys (stair-make.js) by files of their own: railings, joints, the check. Host-free.
 * One line each in MORE; nothing else in the engine has to know them.
 *
 *   { key,                      the field of the record that is theirs ('rail', 'joint', 'check'); absent in a stair that does not use it
 *     clean(v, rec),            → the checked value, or undefined to leave it out (untrusted: a file, a pasted stair)
 *     mirror?(v),               → the value of the other hand, when left and right are said in it
 *     make?(rec, G, kit) }      adds to G.parts, G.welds, G.bolts, G.problems; runs after the steel of the stair is there, in the order of this list.
 *                               G = what stair-make.js returns (lines, edges, supports, rooms …), kit = its tools (stair-kit.js)
 */
import { RAIL } from './rail-stair.js';
import { cleanJoints } from './stair-joint-rec.js';
import { makeJoints, shipJoints } from './stair-joint.js';
import { CHECK } from './stair-check-rec.js';

export const MORE = [
  { key: 'joints', clean: cleanJoints, make: makeJoints },   // before the railing, whose posts keep clear of its plates and bolts
  RAIL,   // guards, handrails, toe plates (rail-stair.js)
  CHECK,   // what is said for the strength check: it makes no steel
  { key: 'joints', make: shipJoints },   // the last one: it splits long flights with all that is on them
];
