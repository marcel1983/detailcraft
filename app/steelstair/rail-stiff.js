// SPDX-License-Identifier: Apache-2.0
/**
 * rail-stiff.js: a plate in the trough of a channel, under each railing post that is welded on top of it: AISC Design Guide 34, 7.3.3, asks for one where the web is 1/4 in. thick or thinner. Host-free. Millimetres.
 *
 *   postStiffeners(kit, G, rail)    adds the plates; G.railing.stiff = { <post key>: { key, on (the channel), t, b (its weld along the flange), wide, h, w (that weld) } }, or { met: true, on } where another
 *                                   member or a joint's bolts take its place; those are told
 *   hostOf(G, postKey)            → { key (the stringer or beam the post stands over), over (the deck plate between, mm) } or null
 */
import { seat, add, sub, mul, dot } from './stair-joint-kit.js';
import { box, boxOf, touch } from './rail-free.js';
import { tools } from './rail-tube.js';

export const THIN_WEB = 6.4, CLIP = 20;
const ROLE = 'Rail post stiffener';   // i18n-ignore: a part's role, matched by name

export function hostOf(G, postKey) {
  const w = G.welds.find((q) => q.where === 'rail post to stair' && q.between.includes(postKey)); if (!w) return null;   // i18n-ignore
  const on = w.between.find((k) => k !== postKey), p = G.parts.find((q) => q.key === on); if (!p) return null; if (!/cover\d*$/.test(on)) return { key: on, over: 0 };
  const post = G.parts.find((q) => q.key === postKey), f = post.start; let best = null;   // on a deck plate: the beam or stringer right under it
  for (const q of G.parts) {
    if (!/beam[NFLR]$|stringer[LRC][ab]?\d*$/.test(q.key)) continue; const s = seat(q), r = sub(f, s.o), a = dot(r, s.x), off = Math.hypot(...sub([r[0], r[1], 0], [s.x[0] * a, s.x[1] * a, 0]));
    if (Math.abs(s.x[2]) < 0.05 && r[2] > 0 && r[2] < 260 && a > -60 && a < s.L + 60 && off < 60 && (!best || off < best.off)) best = { key: q.key, off };
  }
  return best ? { key: best.key, over: Number(/^PL([\d.]+)/.exec(p.profileName)?.[1]) || 0 } : null;
}

export function postStiffeners(kit, G, rail) {
  const out = (G.railing.stiff = {}), T = tools(kit), t = rail.stiffT, count = new Map(); let missing = 0;
  if (rail.stiff === 'none') return;
  const all = G.parts.filter((p) => !String(p.group).startsWith('rail-') && !/cover\d*$/.test(p.key)).map((p) => ({ key: p.key, b: boxOf(p, kit.prof) })).filter((q) => q.b);
  for (const post of G.parts.filter((p) => /^r\w*post\d+$/.test(p.key))) {
    const host = hostOf(G, post.key), H = host && kit.part(host.key), p = H && kit.prof(H.profileName); if (p?.kind !== 'C' || p.tw > THIN_WEB) continue;
    const s = seat(H), at = dot(sub(post.start, s.o), s.x), b = Math.floor(p.width - p.tw - 3), h = Math.floor(p.depth - 2 * p.tf), c0 = add(add(s.o, mul(s.x, at)), mul(s.u, -p.width / 2 + p.tw + b / 2)), turn = [0, 10, -10, 20, -20];
    const met = (c) => all.some((q) => q.key !== H.key && touch(box(c, [s.v, s.u, s.x], [h / 2, b / 2, t / 2]), q.b, 3)), bolted = (c) => G.bolts.some((q) => near(q, c, s, h, b, t));
    const dx = b < 25 ? undefined : turn.find((d) => { const v = add(c0, mul(s.x, d)); return at + d >= t && at + d <= s.L - t && !met(v) && !bolted(v); });
    if (dx === undefined) { missing++; if (at < t || at > s.L - t || met(c0) || bolted(c0)) out[post.key] = { met: true, on: H.key }; continue; }   // where two members meet the other one and its plate are there
    const c = add(c0, mul(s.x, dx));
    const n = (count.get(H.key) || 0) + 1, key = H.key + 'rs' + n, k = CLIP; count.set(H.key, n);
    const made = T.sheet({ key, group: H.group, role: ROLE, at: c, x: s.v, up: s.u, n: s.x, t, shape: [[-h / 2 + k, -b / 2], [h / 2 - k, -b / 2], [h / 2, -b / 2 + k], [h / 2, b / 2], [-h / 2, b / 2], [-h / 2, -b / 2 + k]], attach: H.attachTo && H.attachTo[0] !== '@' ? H.attachTo : H.key });
    if (!made) { missing++; continue; }
    const w = Math.min(8, Math.max(5, Math.floor(t * 0.8))); kit.weld({ between: [H.key, key], size: w, length: 2 * (b - k), both: true, where: 'stiffener to top flange' }); kit.weld({ between: [H.key, key], size: 5, length: 2 * (h - 2 * k) + 2 * (b - k), both: true, where: 'stiffener to web and bottom flange' });   // i18n-ignore
    out[post.key] = { key, on: H.key, t, b: b - k, wide: b, h, w };
  }
  if (missing) kit.say('rail-stiff-room', { n: missing });
}
/** A bolt's shank or head comes to the plate. */
function near(q, c, s, h, b, t) {
  for (let i = 0; i <= 8; i++) { const m = sub(add(q.head, mul(q.axis, -0.64 * q.d + (q.length + 0.64 * q.d) * i / 8)), c); if (Math.abs(dot(m, s.x)) < t / 2 + 1.1 * q.d && Math.abs(dot(m, s.v)) < h / 2 + q.d && Math.abs(dot(m, s.u)) < b / 2 + q.d) return true; }
  return false;
}
