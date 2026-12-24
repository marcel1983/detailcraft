/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anchor/uses.js — does a model hold something of the anchors in concrete that a build before file version 16 does not know? No DOM, no import.
 *
 *   usesAnchors(state) → boolean        what a person says of the concrete (`design.anc` of a connection or a template, `check.anc` of a stair), or an embedded plate (kind 'embed')
 *   withoutAnchors(state) → { state, n, embeds }     for Save for 0.10: the state without what is said of the concrete (n: of how many), and how many embedded plates there are,
 *                                       which no older build can hold; null when there is nothing
 */
export const castConn = (c) => c.type === 'embed' || !!c.design?.anc;
export const usesAnchors = (s) => (s.connections || []).some(castConn) || (s.connTemplates || []).some(castConn) || (s.stairs || []).some((x) => !!x.check?.anc);

export function withoutAnchors(s) {
  if (!usesAnchors(s)) return null;
  const embeds = (s.connections || []).filter((c) => c.type === 'embed').length; let n = 0;
  const bare = (o, key) => { if (!o[key]?.anc) return o; n++; const { anc: _a, ...rest } = o[key], { [key]: _k, ...q } = o; return Object.keys(rest).length ? { ...o, [key]: rest } : q; };
  return { embeds, get n() { return n; }, state: { ...s, connections: s.connections.map((c) => bare(c, 'design')), ...(s.connTemplates ? { connTemplates: s.connTemplates.filter((c) => c.type !== 'embed').map((c) => bare(c, 'design')) } : {}), ...(s.stairs ? { stairs: s.stairs.map((x) => bare(x, 'check')) } : {}) } };
}
