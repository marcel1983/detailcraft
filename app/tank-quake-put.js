/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-quake-put.js — what the button of the earthquake puts in the form of a tank: thicker courses, from the plates one can buy, until the shell holds what the earthquake asks of it (tank/quake.js), with the welds and the plate under the shell
 * that go with them. Found by asking the calculation again with each try, never by a rule of its own; what it cannot reach is said and not put. No DOM.
 *
 *   thicker(res) → { ts [mm], lacks: is there still something of the shell that no plate of the list holds, res: the answer with them } | null: nothing of the shell fails          res: calcTank's answer
 *   quakePut(draft, res, profileOf) → { key: value } of the form, or null
 */
import { calcTank } from './tank/calc.js';
import { leastFillet } from './tank/welds.js';
import { packed } from './tank-form.js';

const short = (res) => (res?.quake && !res.quake.why.length ? res.quake.courses.map((c, i) => (c.comp.ok === false || c.hoop.ok === false ? i : -1)).filter((i) => i >= 0) : []);
export function thicker(res) {
  if (!short(res).length) return null; const v = res.v, stock = v.stock.ts, ts = res.courses.map((c) => c.typed ?? c.plate), most = res.courses.map((c) => c.most?.mm ?? Infinity), start = [...ts]; let now = res, lacks = false;
  for (let k = 0; k < 200; k++) {
    const bad = short(now); if (!bad.length) break; let moved = false; for (const i of bad) { const t = stock.find((x) => x > ts[i] + 0.005 && x <= most[i] + 0.005); if (t) { ts[i] = t; moved = true; } else lacks = true; }
    // what stands under a thicker plate is no thinner, unless it was so before
    for (let i = ts.length - 2; i >= 0; i--) if (ts[i] + 0.005 < ts[i + 1] && start[i] + 0.005 >= start[i + 1]) { const t = stock.find((x) => x + 0.005 >= ts[i + 1] && x <= most[i] + 0.005); if (t && t > ts[i]) { ts[i] = t; moved = true; } }
    if (!moved) break; const next = calcTank({ ...v, roof: { kind: v.roof }, courses: v.courses.map((c, i) => ({ ...c, t: ts[i] })) }); if (!next.ok) { lacks = true; break; } now = next;
  }
  return ts.some((t, i) => t > start[i] + 0.005) ? { ts, lacks: lacks || short(now).length > 0, res: now } : { ts: null, lacks: true, res };
}
export function quakePut(d, res, profileOf) {
  const P = thicker(res); if (!P?.ts) return null; const out = { thicks: packed(P.ts) }, more = (key, need) => { const now = d[key]; if (now !== null && now !== undefined && now !== '' && need !== null && need !== undefined && Number(now) + 0.005 < need) out[key] = Math.round(need * 100) / 100; }, fillet = (sec, t) => { const p = profileOf(sec); return p ? leastFillet(res.v, Math.min(p.t, t)).size : null; };
  if (d['bottom.kind'] !== 'none') { const size = P.res.foot?.size ?? null; more('foot.in', size); more('foot.out', size); more('ring.t', P.res.ring?.need > (res.ring?.need ?? 0) + 0.005 ? P.res.ring.plate : null); }
  if (d['top.turn'] !== 'none') more('top.weld', fillet(d['top.sec'], P.ts.at(-1))); if (String(d['rings.at'] ?? '').trim()) more('rings.weld', fillet(d['rings.sec'], Math.max(...P.ts))); return out;
}
