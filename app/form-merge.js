/* SPDX-License-Identifier: Apache-2.0 */
/**
 * form-merge.js — a form that shows a whole list (grid lines, levels) and is applied as a whole, while others work on the same model: only what the person changed in it since it was filled goes in,
 * and what others did meanwhile stays. No DOM.
 *
 *   mergeRows(was, form, now) → { rows: [{ key, val }], kept: [key], over: [key] }
 *        was: [{ key, val }] as the form was filled      form: [{ key, val, was? }] as it is now; was: the key the row was filled with (undefined: a new row)      now: [{ key, val }] of the model
 *        kept: what others changed, added or deleted meanwhile and stays so      over: what both changed: the form's counts, and it is said
 *   gridForm(was, form, now) → { x, y, kept, over }   the same for { x, y } of grid lines { label, at }, by their labels; a line with another label at the same place is the same line. In the form
 *        the first line is at 0: `was` and `now` are the model's, `form` is the form's
 *   fieldsForm(was, form, now, together) → { form, kept, over }     the same for a form of fields (texts, lists); together: [[key, key]] that are one thing
 */
const close = (a, b) => Math.abs(a - b) < 0.04;   // the form says distances to a thousandth, up to sixty in a row
export function mergeRows(was, form, now) {
  const W = new Map(was.map((r) => [r.key, r.val])), N = new Map(now.map((r) => [r.key, r.val])), F = new Map(form.filter((r) => r.was !== undefined).map((r) => [r.was, r])), fresh = form.filter((r) => r.was === undefined), rows = [], kept = [], over = [];
  for (const n of now) {
    const f = F.get(n.key), other = !W.has(n.key) || !close(W.get(n.key), n.val);
    if (!W.has(n.key)) { const own = fresh.findIndex((r) => r.key === n.key); if (own < 0) { rows.push({ ...n }); kept.push(n.key); continue; } const [r] = fresh.splice(own, 1); rows.push({ key: r.key, val: r.val }); if (!close(r.val, n.val)) over.push(n.key); continue; }
    if (!f) { if (other) over.push(n.key); continue; }   // taken out in the form
    const mine = !close(f.val, W.get(n.key)); rows.push({ key: f.key, val: mine ? f.val : n.val }); if (other && !close(f.val, n.val)) (mine ? over : kept).push(n.key);
  }
  for (const f of F.values()) if (!N.has(f.was)) { if (f.key !== f.was || !close(f.val, W.get(f.was))) { rows.push({ key: f.key, val: f.val }); over.push(f.was); } else kept.push(f.was); }   // gone meanwhile: it comes back only when he changed it
  return { rows: [...rows, ...fresh.map((r) => ({ key: r.key, val: r.val }))], kept, over };
}
export function fieldsForm(was, form, now, together = []) {
  const out = { ...form }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b); let kept = false, over = false;
  for (const l of [...together, ...Object.keys(now).filter((k) => !together.flat().includes(k)).map((k) => [k])]) { if (l.every((k) => same(was[k], now[k]))) continue; if (l.every((k) => same(was[k], form[k]))) { for (const k of l) out[k] = now[k]; kept = true; } else if (!l.every((k) => same(form[k], now[k]))) over = true; }
  return { form: out, kept, over };
}
export function gridForm(was, form, now) {
  const out = { kept: [], over: [] };
  for (const k of ['x', 'y']) {
    const o = was[k][0]?.at ?? now[k][0]?.at ?? 0, rows = (l, d) => l.map((g) => ({ key: g.label, val: g.at - d })), W = rows(was[k], o), F = rows(form[k], 0), has = new Set(W.map((r) => r.key)), left = new Set(W.map((r) => r.key).filter((key) => !F.some((r) => r.key === key)));
    for (const r of F) if (has.has(r.key)) r.was = r.key; else { const w = W.find((q) => left.has(q.key) && close(q.val, r.val)); if (w) { r.was = w.key; left.delete(w.key); } }
    const m = mergeRows(W, F, rows(now[k], o)), depth = new Map(now[k].map((g) => [g.label, g.depth])), from = new Map(F.filter((r) => r.was !== undefined).map((r) => [r.key, r.was]));
    out[k] = m.rows.map((r) => { const d = depth.get(from.get(r.key) ?? r.key); return { label: r.key, at: r.val + o, ...(d === undefined ? {} : { depth: d }) }; }).sort((a, b) => a.at - b.at); out.kept.push(...m.kept); out.over.push(...m.over);
  }
  return out;
}
