/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-state.js — what is done to the nestings of a model, each inside one undo step (model.js tx). No DOM.
 *   putNest(tx, nest) · dropNest(tx, id) · renameNest(tx, id, name) · newName(state)
 *   moveItems(tx, id, sheetId, list, { dx, dy, a }) turned about their common middle · fixItems(tx, id, sheetId, list, on) · toSheet(tx, id, from, list, to) onto another sheet, at its lower left corner · takeOff(tx, id, sheetId, list)
 *       the remnants of a sheet that was changed are looked for again
 *   cutSheet(tx, ctx, id, sheetId, { d, by, note }, { also }) → { done, rest }       cut: its pieces cannot be moved any more. With `ctx` (prod-ui.js now()) the assemblies whose plates are all cut get the stage "cut"
 *   uncutSheet(tx, ctx, id, sheetId) → how many took the stage back           readyBy(state, now, nest, sheet) → { all: pieces with only plates, all cut with this sheet, mixed: pieces that have other steel too, wait: pieces with plates on sheets not cut }
 */
import { t } from './i18n.js';
import { newId, word, isDay, stagesOf } from './prod-rec.js';
import { mark, takeBack, entryOf } from './prod-state.js';
import { cleanNest, NEST_MAX } from './pnest-rec.js';
import { placed, turnLoop, dirOf } from './pnest-geo.js';
import { loopBox } from './plate.js';
import { leftOf, checked } from './pnest-job.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const nestOf = (tx, id) => { const n = tx.s.plateNests?.find((q) => q.id === id); if (!n) throw new Error(t('pnest.err.gone')); return n; };
const write = (tx, nest) => { tx.s.plateNests = tx.s.plateNests.map((q) => (q.id === nest.id ? nest : q)); return nest; };
export const newNestId = (tx) => newId(tx, tx.s.plateNests || [], 'pn');
export function newName(state) { const has = new Set((state.plateNests || []).map((n) => n.name.toLowerCase())); for (let i = 1; ; i++) if (!has.has('n' + i)) return 'N' + i; }
function free(tx, name, but) { const s = word(name, 60); if (!s) throw new Error(t('pnest.err.name')); if ((tx.s.plateNests || []).some((n) => n.id !== but && n.name.toLowerCase() === s.toLowerCase())) throw new Error(t('pnest.err.same-name', { name: s })); return s; }
export function putNest(tx, nest) {
  const list = tx.s.plateNests || [], at = list.findIndex((n) => n.id === nest.id); if (at < 0 && list.length >= NEST_MAX.nests) throw new Error(t('prod.err.many', { max: NEST_MAX.nests })); const c = cleanNest({ ...nest, name: free(tx, nest.name, nest.id) }); if (!c) throw new Error(t('pnest.err.record'));
  tx.s.plateNests = at < 0 ? [...list, c] : list.map((q, i) => (i === at ? c : q)); return c;
}
export function dropNest(tx, id) { const n = nestOf(tx, id); if (n.sheets.some((s) => s.cut)) throw new Error(t('pnest.err.drop-cut')); const rest = tx.s.plateNests.filter((q) => q !== n); if (rest.length) tx.s.plateNests = rest; else delete tx.s.plateNests; }
export const renameNest = (tx, id, name) => { const n = nestOf(tx, id); if (n.sheets.some((s) => s.cut)) throw new Error(t('pnest.err.name-cut')); const next = { ...n, name: free(tx, name, id) }; return write(tx, { ...next, sheets: next.sheets.map((s, i) => refresh(next, s, i)) }); };
const refresh = (n, s, i) => { const { left, ...rest } = s, l = leftOf(n, s, i + 1); return l.length ? { ...rest, left: l } : rest; };
/** One sheet of a nesting changed by fn(its items) → items. */
function change(tx, id, sheetId, fn, also = null) {
  const n = nestOf(tx, id), put = (s, items) => ({ ...s, items }); let hit = false;
  const sheets = n.sheets.map((s) => { const f = s.id === sheetId ? fn : also?.id === s.id ? also.fn : null; if (!f) return s; if (s.cut) throw new Error(t('pnest.err.cut')); hit = true; return put(s, f(s.items)); }); if (!hit) throw new Error(t('pnest.err.gone'));
  return write(tx, { ...n, sheets: sheets.map((s, i) => (s === n.sheets[i] ? s : refresh(n, s, i))) });
}
export function moveItems(tx, id, sheetId, list, { dx = 0, dy = 0, a = 0 }) {
  const n = nestOf(tx, id), pick = new Set(list); return change(tx, id, sheetId, (items) => {
    let c = [0, 0]; if (a) { const b = [...pick].map((i) => loopBox(placed(n.shapes[items[i].k], items[i]).o)), x0 = Math.min(...b.map((q) => q.x0)), x1 = Math.max(...b.map((q) => q.x1)), y0 = Math.min(...b.map((q) => q.y0)), y1 = Math.max(...b.map((q) => q.y1)); c = [(x0 + x1) / 2, (y0 + y1) / 2]; }
    const [co, si] = dirOf(a); return items.map((q, i) => { if (!pick.has(i)) return q; const x = q.x - c[0], y = q.y - c[1], turn = Math.round(((((q.a || 0) + a) % 360 + 360) % 360) * 1e4) / 1e4 % 360, o = { ...q, x: r3(c[0] + x * co - y * si + dx), y: r3(c[1] + x * si + y * co + dy), fix: true }; if (turn) o.a = turn; else delete o.a; return o; });
  });
}
export const fixItems = (tx, id, sheetId, list, on) => { const pick = new Set(list); return change(tx, id, sheetId, (items) => items.map((q, i) => { if (!pick.has(i)) return q; const { fix, ...rest } = q; return on ? { ...rest, fix: true } : rest; })); };
export function toSheet(tx, id, from, list, to) {
  const n = nestOf(tx, id), a = n.sheets.find((s) => s.id === from), b = n.sheets.find((s) => s.id === to), pick = new Set(list); if (!a || !b) throw new Error(t('pnest.err.gone')); if (a.t !== b.t || a.mat !== b.mat) throw new Error(t('pnest.err.other-steel'));
  const e = n.set.edge > 0 ? n.set.edge + n.set.kerf : 0, moved = a.items.filter((_, i) => pick.has(i)).map((q) => { const c = loopBox(turnLoop(n.shapes[q.k].o, q.a || 0)); return { ...q, x: r3(e - c.x0), y: r3(e - c.y0), fix: true }; }); return change(tx, id, from, (items) => items.filter((_, i) => !pick.has(i)), { id: to, fn: (items) => [...items, ...moved] });
}
export function takeOff(tx, id, sheetId, list) {
  const pick = new Set(list), n0 = nestOf(tx, id), s0 = n0.sheets.find((s) => s.id === sheetId), off = (s0?.items || []).filter((_, i) => pick.has(i)); const n = change(tx, id, sheetId, (items) => items.filter((_, i) => !pick.has(i))), out = n.out.map((q) => ({ ...q, ids: [...q.ids] }));
  for (const q of off) { const had = out.find((o) => o.k === q.k && o.why === 'hand'); if (had) had.ids.push(q.id); else out.push({ k: q.k, ids: [q.id], why: 'hand' }); } return write(tx, checked({ ...n, out, sheets: n.sheets.filter((s) => s.items.length || s.id !== sheetId || s.cut) }));
}

// ---- cut ----
export function readyBy(state, now, nest, sheet) {
  const plates = new Map(); for (const n of state.plateNests || []) for (const s of n.sheets) for (const q of s.items) { const l = plates.get(q.id) || plates.set(q.id, []).get(q.id); l.push(!!s.cut || s.id === sheet.id && n.id === nest.id); }
  const on = new Set(sheet.items.map((q) => q.id)), out = { all: [], mixed: [], wait: [] };
  for (const p of now.pieces) { if (!p.parts.some((id) => on.has(id))) continue; const flat = p.parts.filter((id) => { const q = now.built.byId.get(id); return q?.type === 'plate' && q.profile.kind === 'PL' && !q.bought; }); if (flat.some((id) => !plates.has(id) || plates.get(id).includes(false))) out.wait.push(p); else (flat.length === p.parts.length ? out.all : out.mixed).push(p); }
  return out;
}
export function cutSheet(tx, now, id, sheetId, { d = '', by = '', note = '' } = {}, { also = false } = {}) {
  const n = nestOf(tx, id), s = n.sheets.find((q) => q.id === sheetId); if (!s) throw new Error(t('pnest.err.gone')); if (s.cut) throw new Error(t('pnest.err.cut')); if (d && !isDay(d)) throw new Error(t('prod.err.day'));
  const R = readyBy(tx.s, now, n, s), cut = { ...(d ? { d } : {}), ...(word(by, 100) ? { by: word(by, 100) } : {}), ...(word(note, 300) ? { note: word(note, 300) } : {}) }; write(tx, { ...n, sheets: n.sheets.map((q) => (q === s ? { ...q, cut } : q)) });
  const list = stagesOf(tx.s).some((q) => q.id === 'cut') ? [...R.all, ...(also ? R.mixed : [])] : []; const done = list.length ? mark(tx, now, list.map((p) => p.id), ['cut'], { d, by, note: word(note, 200) || t('pnest.cut.note', { name: n.name }) }) : 0; return { done, rest: R };
}
export function uncutSheet(tx, now, id, sheetId, more = {}) {
  const n = nestOf(tx, id), s = n.sheets.find((q) => q.id === sheetId); if (!s?.cut) throw new Error(t('pnest.err.gone')); const { cut, ...rest } = s, on = new Set(s.items.map((q) => q.id)); write(tx, { ...n, sheets: n.sheets.map((q) => (q === s ? rest : q)) });
  // only what was said with this sheet
  const list = now.pieces.filter((p) => { const v = p.parts.some((q) => on.has(q)) && entryOf(now.prog, p.id).st.get('cut'); return v && v.d === (cut.d || '') && v.by === (cut.by || ''); }); return list.length ? takeBack(tx, now, list.map((p) => p.id), ['cut'], more) : 0;
}
