/* SPDX-License-Identifier: Apache-2.0 */
/**
 * joist-shape.js — the shape of an open web joist: two angles back to back above and below, and round bars between them. No DOM. Millimeters.
 *
 * s goes along the joist from its end, h down from the top of its top chord. The form of a building (gen-portal-joist.js) makes a joist of the shop's own out of members with it; a bought
 * one is one member, its top chord, that carries `joist`, and the build draws the rest beside it (joistParts): bought parts counted with it (`within`), as the jaws of a clevis are.
 *   member.joist { name, bot, d, w, p, s0, s1, b0, b1, kg? }     name: what it is ordered as ('18K4'); bot: an angle of the bottom chord; d: its depth, outside to outside; w: the bars' diameter;
 *                                                                p: about how far apart the panel points are; s0, s1: where its webs begin and end; b0, b1: its bottom chord; kg: its weight per meter
 *   readJoist('18K4') → { name, d, seat, series } or null        the depth is the first number, in inches; the seats' depth is that of SJI 100-2020 Table 5.4-3; a name with the loads in it (32LH250/125) does not tell its section number, and gets that of the smaller ones
 *   joistLines({ d, w, p, s0, s1 }, top, bot) → { tops, bots, webs: [[[s, h], [s, h]]] }     top, bot: the angles
 */
import { add, mul, frame } from './geom.js';
import { getProfile } from './profiles.js';
import { doubleName } from './double-angle.js';
import { rodName, rodProfile } from './rod-section.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
export function readJoist(text) {
  const m = /^\s*(\d{1,3}(?:\.\d)?)\s*(KCS|K|LH|DLH|LHSP|KSP|DLHSP)\s*([\w./+-]*)\s*$/i.exec(String(text || '').slice(0, 40)), n = m ? Number(m[1]) : 0; if (!m || n < 6 || n > 120) return null;
  const series = m[2].toUpperCase(), short = series[0] === 'K'; return { name: (m[1] + m[2] + m[3]).toUpperCase(), d: r3(n * 25.4), seat: short ? 64 : /^\d+$/.test(m[3]) && Number(m[3]) >= 18 ? 191 : 127, series: short ? 'K' : 'LH' };
}
export const pairName = (angle, gap) => doubleName(angle, gap);
export function joistLines({ d, w, p, s0, s1 }, top, bot) {
  const n = Math.max(1, Math.round((s1 - s0) / p)), step = (s1 - s0) / n, e = w / 2 + 2, ht = top.depth * 0.45, hb = d - bot.depth * 0.45;
  const tops = Array.from({ length: n + 1 }, (_, i) => r3(s0 + i * step)), bots = tops.slice(1).map((s) => r3(s - step / 2)), webs = [];
  bots.forEach((b, i) => webs.push([[tops[i] + (i ? e : 0), ht], [b - e, hb]], [[tops[i + 1] - (i < n - 1 ? e : 0), ht], [b + e, hb]]));   // two bars at a panel point stand side by side
  return { tops, bots, webs };
}
/** What a file or a form says of a bought joist, or null. */
export function cleanJoist(raw, len = Infinity) {
  if (!raw || typeof raw !== 'object') return null;
  const n = (k, lo, hi) => { const v = Number(raw[k]); return Number.isFinite(v) && v >= lo && v <= hi ? r3(v) : null; }, name = String(raw.name || '').replace(/[^\w ./+-]/g, '').trim().slice(0, 24), bot = String(raw.bot || '').slice(0, 40);
  const o = { name, bot, d: n('d', 100, 3100), w: n('w', 6, 60), p: n('p', 150, 3000), s0: n('s0', 0, 2000), s1: n('s1', 100, 80000), b0: n('b0', 0, 5000), b1: n('b1', 100, 80000) }; if (!name || !bot || Object.values(o).includes(null) || !(o.s1 > o.s0 + 100) || !(o.b1 > o.b0 + 100) || o.s1 > len || o.b1 > len) return null;
  const kg = n('kg', 0.5, 500); return kg ? { ...o, kg } : o;
}
/** The rest of a bought joist beside its top chord: [{ key, profile, start, end, rotation }]. f: the frame of the chord's line, which stands with its legs on top (its v points down). */
export function joistParts(J, f, profile, custom) {
  let bot = null; try { bot = getProfile(J.bot, custom); } catch { bot = null; } if (!bot || bot.kind !== 'L') return [];
  const L = joistLines(J, profile, bot), pt = ([s, h]) => add(add(f.o, mul(f.x, s)), mul(f.v, h - profile.depth / 2)), rod = rodProfile(rodName(J.w).name), out = [], low = getProfile(pairName(bot, profile.gap), custom);
  if (low) { const a = pt([J.b0, J.d - low.depth / 2]), b = pt([J.b1, J.d - low.depth / 2]); out.push({ pair: true, key: 'b', profile: low, start: a, end: b, rotation: turned(a, b, mul(f.v, -1)) }); }
  if (rod) L.webs.forEach(([a, b], i) => out.push({ key: 'w' + (i + 1), profile: rod, start: pt(a), end: pt(b), rotation: 0 }));
  return out;
}
const turned = (a, b, v) => { const f = frame(a, b, 0), d = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; return Math.round(Math.atan2(-d(v, f.u), d(v, f.v)) * 180 / Math.PI * 1e6) / 1e6; };
