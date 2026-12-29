/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-opts.js — what a form has to know of the model around it before it is built (gen-kinds.js buildGen). No DOM.
 *   buildOpts(state, rec, profileOf) → { profileOf, cols?, stand? }      cols: the columns at the ends of a truss (gen-truss-ends.js); stand: the steel under purlins and girts (gen-stand.js)
 *   aroundOf(opts) → text that changes when that does
 */
import { buildOpts as withEnds } from './gen-truss-ends.js';
import { standOn } from './gen-stand.js';

export const buildOpts = (state, rec, profileOf = null) => ({ ...withEnds(state, rec, profileOf), ...(rec?.kind === 'purlins' ? { stand: standOn(state, rec) } : {}) });
export const aroundOf = (o) => JSON.stringify([o.cols || 0, o.stand || 0]);
