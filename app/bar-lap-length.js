/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-lap-length.js — the bars longer than any that is sold: for which stock length the laps must be made so that what is cut fits, and which bars no lap brings under it. No DOM, no words. mm.
 * A piece with a hook, or one whose laps are set apart from its neighbor's, may come out longer than the stock length its laps are made for (rc/laps.js); and a shop may add some to every bar. So the
 * length to make the laps for is looked for by making the bars again, never worked out from the length sold alone.
 *
 *   mostOf(S, bar) → the longest a bar of this size may be: the longest length sold for it less what is added to each (S: bar-cutting.js cutSettings)
 *   lapAdvice({ state, schedule, S, phase, pause }) → { stock, held, feet: { ids, stock } | null, rest: Set of marks } | null
 *     phase: that phase alone ('all': every one; null: only bars from a file, which have no element)
 *     stock  what the laps of the elements (all but footings) have to be made for; null: none of their bars is too long, or no other length helps
 *     held   true: they could be shorter, but the length sold is the project's own stock length, as nobody gave another
 *     feet   the footings whose laps can be made, and the length to type in them
 *     rest   the marks of the bars that stay too long
 *     pause  () → promise of true to go on; called often, so that the window stays alive. null comes back when it says no
 */
import { stockFor } from './nest.js';
import { barsWith, cleanSettingsRc } from './rc-detail.js';
import { footingBars } from './rebar.js';

const STEP = 50, DOWN = 2500, LEAST = 3000;   // LEAST: the shortest stock length the settings and a footing take
export const mostOf = (S, bar) => Math.max(...stockFor(S.stock, bar)) - S.extra;
const tooLong = (S, g) => Math.round(g.length) > mostOf(S, g.bar), partOf = (g) => g.role + '|' + g.bar;

export async function lapAdvice({ state, schedule, S, phase = 'all', pause = async () => true }) {
  const mine = (x) => phase === 'all' || (phase !== null && (x.phase || 1) === phase), rest = new Set(), all = state.rc?.elements || [], settings = state.rc?.settings || cleanSettingsRc({});
  const listed = (by, id) => (by?.get(id) || []).filter(({ group }) => tooLong(S, group));
  for (const { group, mark } of schedule.byElement?.get('loose') || []) if (tooLong(S, group)) rest.add(mark);

  // ---- footings: each has a stock length of its own
  const ids = []; let least = Infinity;
  for (const f of (state.footings || []).filter(mine)) {
    const long = listed(schedule.byFooting, f.id); if (!long.length) continue; if (!await pause()) return null;
    const stock = Math.floor(Math.min(...long.map(({ group }) => mostOf(S, group.bar))));
    const left = stock >= LEAST ? new Set(footingBars({ ...f, fy: f.fy ?? settings.fy, lap: { stock, len: f.lap?.len || 0 } }).filter((g) => tooLong(S, g)).map(partOf)) : null, stay = long.filter(({ group }) => !left || left.has(partOf(group)));
    for (const { mark } of stay) rest.add(mark); if (stay.length < long.length) { ids.push(f.id); least = Math.min(least, stock); }
  }

  // ---- columns, beams, slabs, walls: one stock length for all of the project. A key is a part of an element whose bars are too long: 'c3|bot|#6'
  const byId = new Map(all.map((e) => [e.id, e])), elOf = (k) => byId.get(k.slice(0, k.indexOf('|'))), barAt = new Map(), key = (el, g) => { const k = el.id + '|' + partOf(g); barAt.set(k, g.bar); return k; };
  const made = (el, stock) => barsWith(state, el, { ...settings, stock }).filter((g) => tooLong(S, g));
  const over = async (stock, els) => { const out = new Set(); for (const el of els) { if (!await pause()) return null; for (const g of made(el, stock)) out.add(key(el, g)); } return out; };
  const before = new Set(all.flatMap((e) => listed(schedule.byElement, e.id).map(({ group }) => key(e, group)))), ours = [...before].filter((k) => mine(elOf(k)));
  const from = (keys) => Math.floor(Math.min(settings.stock, ...keys.map((k) => mostOf(S, barAt.get(k)))));
  let found = null, keys = [];
  if (ours.length && from(ours) >= LEAST) {   // what no stock length changes (laps at places of their own) is not tried again and again
    const start = from(ours), said = (el, v) => JSON.stringify(made(el, v).map((g) => [partOf(g), Math.round(g.length)]));
    for (const el of new Set(ours.map(elOf))) { if (!await pause()) return null; const a = said(el, start); if (said(el, LEAST) !== a || said(el, settings.stock) !== a) keys.push(...ours.filter((k) => elOf(k) === el)); }
  }
  for (let round = 0; keys.length && round < 3; round++) {
    const els = [...new Set(keys.map(elOf))], start = from(keys); let v = null, left = null;
    for (let at = start; at >= Math.max(LEAST, start - DOWN); at = (Math.ceil(at / STEP) - 1) * STEP) {
      const now = await over(at, els); if (!now) return null;
      if (!left || now.size < left.size) { v = at; left = now; } if (!now.size) break;
    }
    if (v === null) break;
    const now = await over(v, all); if (!now) return null;   // the length is every element's: it may not leave more bars too long than there were
    const helped = keys.filter((k) => !now.has(k)), added = [...now].filter((k) => !before.has(k));
    if (now.size < before.size && ours.some((k) => !now.has(k)) && (!found || now.size < found.now.size || (now.size === found.now.size && v > found.stock))) found = { stock: v, now };
    if (added.length) keys = [...new Set([...keys, ...added])]; else if (helped.length && helped.length < keys.length && from(helped) > v) keys = helped; else break;
  }
  for (const k of ours) if (!found || found.now.has(k)) { const el = elOf(k); for (const { group, mark } of listed(schedule.byElement, el.id)) if (key(el, group) === k) rest.add(mark); }
  const held = !!found && !state.rc.settings?.barStock?.['*'];
  return { stock: found && !held ? found.stock : null, held, feet: ids.length ? { ids, stock: least } : null, rest };
}
