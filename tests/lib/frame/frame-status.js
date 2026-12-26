/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-status.js — what may be said of a member check that is not whole. DOM-free, imports nothing. Nothing here calculates a strength: it says which of the
 * member's forces nobody looked at, so that a figure never stands for a check that was not made.
 *
 * The state of a member, worst first:
 *   'fail'         a row that was checked is over 1, whatever else is missing
 *   'not-checked'  its main force (axial, bending, shear, torsion) has no check: there is no figure (util null) and `why` says what is missing
 *   'partial'      all that was checked is within 1 and something is missing: `partial` lists what
 *   'ok'           every check of the list was made and is within 1
 *
 *   SMALL                                        a force is of no account under this share of Fy, elastic, on the gross section
 *   worstOf(states) → state
 *   axialCounts(N, A, fy) → is an axial force (N) more than of no account?       momentCounts(M, S, fy) → the same for a moment (S elastic modulus)
 *   torsionStress(shape, J, T) → N/mm²            of Saint-Venant: T t / J (I), T / (2 Am t) (rectangular tube), T D / 2 J (round tube)
 *   torsionCounts(shape, J, T, fy) → boolean      over SMALL of 0.6 Fy: then the member says its torsion is not checked
 *   torsionShare(shape, J, T, fy) → that stress / 0.6 Fy
 *   isMain(share, util, most) → is a force that has no check the main one? `share`: how much of the member it uses, as far as can be told without that check; `util`: the ratio of what
 *                                                was checked. It is when it uses more than all that was checked, or more than `most` of the member; never under SMALL
 *   MOST = { torsion, compression }              torsion: over a fifth of the torsional strength AISC 360-16 H3.2 asks for a combined check; compression: 0.05 of the buckling
 *                                                strength of the whole section (H1-1b then leaves out at most 0.025)
 *   drawnRows(rows) → one row per drawn member (`part`), with the state of its worst piece: { …the piece that governs, id, piece, pieces, status, util, why, partial, torsion }
 *   countsOf(drawn) → { checked, failed, partial, notChecked }
 *   stateByPart(parts, rows) → Map(drawn member → { status, util })               for the colours of the model
 *   whyText(row, code, t, pre) → the words of one missing check                   missingText(row, t, pre) → of all of them
 *   resultText(row, t, words) → what the "governs" cell says
 */
export const SMALL = 0.01;
const RANK = { fail: 3, 'not-checked': 2, partial: 1, ok: 0 };
export const worstOf = (states) => states.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), 'ok');

export const axialCounts = (N, A, fy) => Math.abs(N) / A >= SMALL * fy;
export const momentCounts = (M, S, fy) => Math.abs(M) / S >= SMALL * fy;

export function torsionStress(shape, J, T) {
  const m = Math.abs(T);
  if (shape.kind === 'RHS') return m / (2 * (shape.b - shape.t) * (shape.h - shape.t) * shape.t);
  if (shape.kind === 'CHS') return m * shape.D / 2 / J;
  return m * Math.max(shape.tf, shape.tw) / J;
}
/** A turn left over by the arithmetic (under 1 N·m) is no torsion. */
export const torsionCounts = (shape, J, T, fy) => Math.abs(T) > 1000 && torsionStress(shape, J, T) > SMALL * 0.6 * fy;

export const torsionShare = (shape, J, T, fy) => (Math.abs(T) > 1000 ? torsionStress(shape, J, T) / (0.6 * fy) : 0);
export const MOST = Object.freeze({ torsion: 0.2, compression: 0.05 });
export const isMain = (share, util, most) => share > SMALL && (share > Math.max(0, util || 0) || share > most);

export function drawnRows(rows) {
  const by = new Map();
  for (const r of rows) { const id = r.part || r.id; if (!by.has(id)) by.set(id, []); by.get(id).push(r); }
  return [...by].map(([id, list]) => {
    const status = worstOf(list.map((r) => r.status)), top = (l) => l.reduce((a, b) => ((b.util ?? -1) > (a.util ?? -1) ? b : a));
    const lead = status === 'not-checked' ? list.find((r) => r.status === 'not-checked') : top(status === 'fail' ? list.filter((r) => r.status === 'fail') : list);
    const partial = [...new Set(list.flatMap((r) => [...(r.partial || []), ...(r.status === 'not-checked' && r !== lead ? [r.why] : [])]))].filter((w) => w !== lead.why);
    const torsion = Math.max(0, ...list.map((r) => r.torsion || 0));
    return { ...lead, id, piece: lead.id, pieces: list.length, status, util: status === 'not-checked' ? null : lead.util, partial, torsion };
  });
}

export function countsOf(drawn) {
  const n = (s) => drawn.filter((r) => r.status === s).length;
  return { checked: drawn.length - n('not-checked'), failed: n('fail'), partial: n('partial'), notChecked: n('not-checked') };
}

/** `parts`: drawn member → [{ k: which row }]. */
export function stateByPart(parts, rows) {
  const out = new Map();
  for (const [id, list] of parts) {
    const own = list.map((q) => rows[q.k]).filter(Boolean);
    if (!own.length) { out.set(id, { status: 'not-checked', util: null }); continue; }
    const status = worstOf(own.map((r) => r.status));
    out.set(id, { status, util: status === 'not-checked' ? null : Math.max(...own.map((r) => r.util ?? 0)) });
  }
  return out;
}

const KNM = (v) => String(Number((Math.abs(v) / 1e6).toPrecision(3)));
export const whyText = (row, code, t, pre = 'frame.des.why.') => t(pre + code, { t: KNM(row.torsion || 0) });
export const missingText = (row, t, pre) => (row.partial || []).map((w) => whyText(row, w, t, pre)).join('; ');

/** `words`: { why, check } the prefixes of the reasons and of the names of the checks. */
export function resultText(row, t, { why = 'frame.des.why.', check = 'frame.des.check.' } = {}) {
  const rest = missingText(row, t, why);
  const lead = row.status === 'not-checked' ? whyText(row, row.why, t, why) : t(check + row.check.id) + ' · ' + row.check.clause;
  return lead + (rest ? ' · ' + t('frame.des.partial', { why: rest }) : '');
}
