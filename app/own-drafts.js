/* SPDX-License-Identifier: Apache-2.0 */
/** own-drafts.js — the members of a model as a generator gets them from build.js (Map id → { m, profile, frame, voff, … }), without building it. No DOM. */
import { frame, voffFor } from './geom.js';
import { getProfile } from './profiles.js';

export function draftsOf(state, ids = null) {
  const out = new Map();
  for (const m of state.members) {
    if (ids && !ids.has(m.id)) continue;
    const profile = getProfile(m.profile, state.profiles); if (!profile) continue;
    out.set(m.id, { m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), setback: { start: 0, end: 0 }, cuts: [], extraHoles: [] });
  }
  return out;
}
