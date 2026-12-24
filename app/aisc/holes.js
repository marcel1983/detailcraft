/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/holes.js — what the way the bolts are tightened and the kind of their holes (conn-slots.js) ask of a check beside bearing, tearout and slip: ANSI/AISC 360-22 J3.2, J3.3. No DOM.
 *
 *   tightened(C)            before the recipe: a joint said to be snug tight or only pretensioned does not hold by friction, whatever class its surfaces have
 *   holeRules(C, D)         after it, "not checked" rows: slip critical without a class of surface; slots for anchor rods that take shear, pull or moment;
 *                           long slots in two plies of one bolt, which J3.3(f) leaves out
 *   holeRulesSeismic(C, D)  a prequalified connection: ANSI/AISC 358-22 and 341-22 D2.2 let in some other holes, each with its own conditions, which are not coded
 *   pulledSlot(g, id)       has this plate slots under bolts that are pulled? prying is for round holes
 *   snugPull(C, st)         snug tight bolts in tension: Group 120 only (J3.2)
 */
import { tightOf, usesSlots } from '../conn-slots.js';
import { holeKind } from './bolts.js';

export function tightened(C) { C.tight = tightOf(C.D.conn); if (C.tight === 1 || C.tight === 2) { C.classed = C.o.slip; C.o.slip = null; } }
const kinds = (g) => g.bolts.map((b) => b.plies.map((q) => holeKind(g.d, q.h)));
export const pulledSlot = (g, id) => g.bolts.some((b) => b.plies.some((q) => q.id === id && q.h.slot?.run > 0));
export function snugPull(C, st, place) { if (C.tight === 1 && st?.group !== '120') C.R.open('boltTension', place, 'J3.2', 'snug-pull'); }

export function holeRules(C, D) {
  if (C.classed) C.R.open('boltSlip', 'bolts', 'J3.2', 'slip-snug');
  if (C.tight === 3 && !C.o.slip) C.R.open('boltSlip', 'bolts', 'J3-4', 'slip-class');
  for (const g of D.groups) {
    if (g.anchor) { const F = C.F, way = D.design.anc?.shear, other = way === 'friction' || way === 'lug'; if (g.bolts.some((b) => b.plies.some((q) => q.h.slot?.run > 0)) && ((!other && (Math.abs(F.V) > 1 || Math.abs(F.H) > 1)) || F.N > 1 || Math.abs(F.M) > 1000)) C.R.open('boltHoles', 'anchors', 'J9', 'rod-slots'); continue; }
    if (kinds(g).some((l) => l.filter((k) => k === 'long').length > 1)) C.R.open('boltHoles', 'bolts', 'J3.3', 'two-long');
  }
}
export function holeRulesSeismic(C, D) { if (usesSlots(D.conn) && D.groups.some((g) => !g.anchor && kinds(g).flat().some((k) => k !== 'std'))) C.R.open('boltHoles', 'bolts', '341 D2.2', 'seis-holes'); if (C.tight === 1) C.R.open('boltHoles', 'bolts', '341 D2.2', 'seis-snug'); }
