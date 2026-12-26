/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-disc.js — a round plate rolled to lie on a cylinder, as the reinforcing pad round a pipe in the shell of a tank. No DOM. Millimeters.
 *   discShell({ r, d, ops }) → { shell, H }     shell: the record of shell.js for a disc d across on its flat pattern, rolled to r at the middle of its thickness, its center at angle 0;
 *                              H: how long the line of its member is, its center half way up. ops: openings [{ along, up, d, aim }], along: mm along the pattern to the right as one
 *                              sees it from outside (that is toward greater angles), up: mm up from the center
 *   null when it would go round the cylinder more than nine tenths of the turn
 *   usesDisc(state) → has the model one (file version 48)
 */
const DEG = 180 / Math.PI, r3 = (v) => Math.round(v * 1000) / 1000 + 0, r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
export function discShell({ r, d, ops = [] }) {
  const w = Math.max(1.02, d / r * DEG + 0.004), H = r3(d + 0.01); if (!(w < 324)) return null;   // a record is a degree wide or more, however small the disc on it
  const half = Math.ceil(w / 2 * 1000) / 1000, turn = (a) => r4(((a % 360) + 360) % 360);
  return { H, shell: { kind: 'cone', s0: { r: r3(r) }, s1: { r: r3(r) }, from: r4(360 - half), to: r4(360 + half), ...(ops.length ? { ops: ops.map((o) => ({ at: turn(o.along / r * DEG), z: r3(H / 2 + o.up), d: o.d, aim: o.aim || 'flat' })) } : {}), rim: { kind: 'round', at: 0, z: r3(H / 2), d: r3(d) } } };
}
export const usesDisc = (state) => (state.members || []).some((m) => m.shell?.rim);
