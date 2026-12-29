/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-purlins.js — purlins and girts on steel the model already has: the same rows, supports, doors, sag rods and fly braces as those of a portal frame (gen-portal-roof.js), on beams and
 * columns the person chose (gen-stand.js). No DOM. Millimeters. The steel below is not touched but for the holes of bolted supports; the form keeps only which members it stands on, and
 * reads them again each time, so it follows them. No size is worked out here: they are the user's or the engineer's.
 *   PURLIN_DEFAULTS, cleanPurlins(raw) → record or null, buildPurlins(rec, { profileOf, stand }) → what gen-kit.js done() gives, with `at` { origin, angle } and `lines` { x, y }, and
 *   `hostHoles` [{ key, id, at, axis, d }]: a hole in member `id` of the model for the bolt `key` (gen-make.js)       stand: gen-stand.js standOn (gen-opts.js gives it)
 *   A weld to that steel has a key that starts with 'end.', as those of a truss to its columns: moved without it, the form lets go of it.
 */
import { Kit, r3, mm, num, pick, place } from './gen-kit.js';
import { PORTAL_DEFAULTS, cleanPortal } from './gen-portal.js';
import { roofAndWalls } from './gen-portal-roof.js';
import { rodName } from './rod-section.js';
import { cleanPortalCheck } from './portal-check-rec.js';

const SAME = ['purlin', 'girt', 'coldMat', 'pstep', 'pe', 'pr', 'run', 'pgap', 'lap', 'over', 'clip', 'clipSec', 'hold', 'ct', 'cb', 'sag', 'sagW', 'sagRidge', 'sagDiag', 'sagD', 'girts', 'walls', 'fly', 'flySec', 'doors', 'jamb', 'weld', 'base'];
export const PURLIN_DEFAULTS = Object.freeze({ kind: 'purlins', origin: [0, 0, 0], angle: 0, hosts: [], ...Object.fromEntries(SAME.map((k) => [k, PORTAL_DEFAULTS[k]])) });
export function cleanPurlins(raw) {
  if (!raw || typeof raw !== 'object') return null; const p = cleanPortal(raw);
  return { kind: 'purlins', ...place(raw), hosts: [...new Set((Array.isArray(raw.hosts) ? raw.hosts : []).slice(0, 2000).filter((k) => typeof k === 'string' && /^m\d{1,16}$/.test(k)))], ...Object.fromEntries(SAME.map((k) => [k, p[k]])), ...(raw.check && typeof raw.check === 'object' ? { check: cleanPortalCheck(raw.check) } : {}) };
}

class OnSteel extends Kit {
  constructor(o) { super(o); this.hostHoles = []; this.bolting = null; }
  weld(key, a, b, o) { super.weld(a[0] === '@' || b[0] === '@' ? 'end.' + key : key, a, b, o); }
  through(key, o) { this.bolting = key; super.through(key, o); this.bolting = null; }
  drill(k, at, axis, d) { if (k[0] === '@') this.hostHoles.push({ key: this.bolting, id: k.slice(1), at: this.W(at).map(r3), axis: this.D(axis), d }); else super.drill(k, at, axis, d); }
}

export function buildPurlins(rec, { profileOf: secs, stand: S }) {
  const profiles = [], rod = rodName(rec.sagD), profileOf = (n) => secs(n) || (n === rod.name ? rod.p : null), at = S?.why || !S ? { origin: rec.origin, angle: rec.angle } : { origin: S.origin, angle: S.angle }, K = new OnSteel({ ...at, profileOf });
  const end = () => ({ ...K.done({ purlins: 0, girts: 0 }), lines: null, at }), stop = (code, fills = {}) => { K.say(code, fills, true); return end(); };
  if (!S) return stop('stand-none'); if (S.why) return stop(S.why, S.fills);
  const roof = S.planes.length > 0, wantL = ['both', 'left'].includes(rec.walls), wantR = ['both', 'right'].includes(rec.walls), side = { L: wantL && S.walls.L, R: wantR && S.walls.R }, girts = !!(rec.girt && rec.girts && rec.walls !== 'none');
  const P = { purlin: roof && rec.purlin ? K.sec(rec.purlin) : null, girt: girts && (side.L || side.R) ? K.sec(rec.girt) : null }; if (K.problems.some((p) => p.hard)) return end();
  if (girts) { if (S.bad) K.say(S.bad.why, S.bad.fills, !roof || !rec.purlin); else for (const [w, want] of [['L', wantL], ['R', wantR]]) if (want && !S.walls[w] && (rec.walls !== 'both' || S.walls.L || S.walls.R)) K.say('wall-none', { wall: w }, rec.walls !== 'both'); }
  if (!P.purlin && !P.girt) return K.problems.some((p) => p.hard) ? end() : stop('stand-nothing');

  // ---- the frames as gen-portal-roof.js knows them ----
  const xs = S.planes.flatMap((p) => [p.x0, p.x1]), xL = S.walls.L?.x ?? Math.min(...xs, ...(S.walls.R ? [S.walls.R.x] : [])), xR = S.walls.R?.x ?? Math.max(...xs, xL), free = (d) => ({ free: true, half: Math.max(0, d) });
  const pieces = S.planes.map((p, i) => { const d = p.d, up = [-d[1], d[0]], most = Math.max(...p.by.flat().map((q) => q.d)); return { key: 'B' + (i + 1), s: i, x0: p.x0, x1: p.x1, d, up, top: [p.x0, p.z(p.x0)], depth: [most, most], ends: [p.from === 'ridge' ? 'ridge' : free(p.real[0] - p.x0), p.to === 'ridge' ? 'ridge' : free(p.x1 - p.real[1])] }; });
  const Z = (x) => { const p = S.planes.find((q) => x >= q.x0 - 1 && x <= q.x1 + 1); return p ? p.z(x) : S.walls[x === xL ? 'L' : 'R']?.top ?? 0; }, col = (w, c) => { const q = S.walls[w]?.by[0][0]; return { c, x: S.walls[w]?.x, p: { d: q?.d || 0, bf: Math.max(0, ...(S.walls[w]?.by.flat().map((r) => r.bf) || [])), tf: q?.tf || 0 } }; };
  if (rec.clip === 'bolt' || rec.fly) { const tube = [...(P.purlin ? S.planes.flatMap((p) => p.by.flat()) : []), ...(P.girt && rec.clip === 'bolt' ? ['L', 'R'].flatMap((w) => side[w]?.by?.flat() || []) : [])].find((q) => q.kind !== 'I'); if (tube) return stop(rec.clip === 'bolt' ? 'clip-tube' : 'fly-tube', { name: tube.name }); }
  const give = (q) => q && { key: '@' + q.id, main: '@' + q.id, web: '@' + q.id, bottom: '@' + q.id, t: q.tf, tf: q.tf, tw: q.tw, bf: q.bf, d: q.d }, shim = { ...rec, tp: 0, slope: pieces.length ? Math.abs(pieces[0].d[1] / pieces[0].d[0]) * 100 : 0, strut: '', rb: '', wb: '' };
  const none = () => { K.say('stand-gap', {}, true); return null; };
  const B = { rec: shim, K, P: { ...P, raf: null }, cols: [col('L', 0), col('R', 1)], pieces: P.purlin ? pieces : [], Y: S.Y, xL, xR, Z, tapered: false, hosts: S.Y.map(() => ({ raf: [], col: [] })), profiles, rod, has: side, hostAt: (f, q, x) => give(S.beam(f, q, x)) || none(), colAt: (f, w, z) => give(S.column(f, w, z)) || none() };
  const made = roofAndWalls(B), z = pieces.flatMap((p, i) => [p.x0, p.x1].map((x) => S.planes[i].z(x))), bays = S.Y.slice(1).map((y, i) => r3(y - S.Y[i]));
  const out = K.done({ frames: S.Y.length, purlins: made.purlins, girts: made.girts, layout: made.layout, bays, work: { frame: pieces.map((p, i) => [p.x0, p.x1].map((x) => [x, S.planes[i].z(x)])), cols: ['L', 'R'].filter((w) => S.walls[w]).map((w) => S.walls[w].x) },
    shape: { xL, xR, eave: Math.min(...(z.length ? z : [S.walls.L?.top ?? S.walls.R?.top])), high: Math.max(...(z.length ? z : [S.walls.L?.top ?? S.walls.R?.top])), theta: pieces.length ? Math.atan(Math.max(...pieces.map((p) => Math.abs(p.d[1] / p.d[0])))) * 180 / Math.PI : 0, odd: pieces.some((p) => Math.abs(Math.abs(p.d[1] / p.d[0]) - Math.abs(pieces[0].d[1] / pieces[0].d[0])) > 0.01), ridges: S.planes.filter((p) => p.to === 'ridge').map((p) => p.x1), cols: [xL, ...S.planes.slice(1).filter((p, i) => S.planes[i].to !== 'ridge').map((p) => p.x0), xR], mono: pieces.length === 1 && Math.abs(pieces[0].d[1]) > 0.01 } });
  return { ...out, profiles: profiles.filter((p) => !secs(p.name)), hostHoles: K.hostHoles, lines: { x: [xL, xR].map(r3), y: S.Y }, at };
}
