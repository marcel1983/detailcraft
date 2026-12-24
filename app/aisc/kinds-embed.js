/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/kinds-embed.js — a plate cast into concrete that holds a beam (conn-embed.js), to ANSI/AISC 360-22 and ACI 318: the shear tab on it by the recipe of any shear tab, or the
 * weld of the member; then the plate and its studs (anchor/embed.js). No DOM. N, mm.
 *
 * The tab's shear is taken at the middle of its bolts, so the studs have the moment of its whole arm, whatever the beam's own end gives: no less than what comes.
 */
import { weldRows, TINY } from './joints.js';
import { defineCheck, endOfMember, uses, weldsOf, groupOf, shearTab, endLines, forceOf } from './kinds.js';
import { embedTo, embedMiddle } from '../anchor/embed.js';

defineCheck('embed', (C, D) => {
  const c = D.conn, p = D.params, pl = C.own('embed'), m = endOfMember(D, c.beam, c.end); if (!pl || !m) return C.R.open('joint', 'joint', '', 'not-built');
  const face = embedMiddle(pl.part), at = m.on(m.s(face)), { F, M } = forceOf(C, m);
  if (p.emJoin === 1) {
    uses(C, ['V', 'N', 'M', 'H']); const w = weldsOf(D, pl.id, c.beam).find((x) => !x.hand), lines = w && endLines(m, at); if (!lines) return C.R.open('weld', 'weld-embed', 'J2-4', w ? 'weld-lines' : 'not-built');
    weldRows(C, { ...w, known: true, sides: 1, lines }, 'weld-embed', { F, P: at, M }, m.away);
    if (Math.abs(C.F.M) > 1000 || Math.abs(C.F.N) > TINY) C.say('embed-member');
    return embedTo(C, D, { F, P: at, M, pl, seams: { lines, half: w.size, end: w.size } });
  }
  shearTab(C, { ...D, conn: { ...c, column: pl.id } });
  const tab = C.own('plate'), g = tab && groupOf(D, tab.id, c.beam)[0], w = tab && weldsOf(D, tab.id, pl.id)[0]; if (!g || !w?.lines.length) return C.R.open('anchorConcrete', 'studs', '', 'weld-lines');
  C.say('embed-arm'); embedTo(C, D, { F, P: g.c, pl, seams: { lines: w.lines, half: tab.prof.t / 2 + w.size } });
});
