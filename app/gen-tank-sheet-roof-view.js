/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-roof-view.js — the roof of a tank on its general sheet, TK-n.1 (gen-tank-sheet.js): its outline over the shell and its slope. The roof itself is on its own sheet (gen-tank-sheet-roof.js). No DOM.
 *   roofHigh(st) → the height of its top, 0 without a roof      roofNamed(st) → [[z, text]] for the levels beside the elevation      roofElevation(S, st, { X, Z })
 */
import { t } from './i18n.js';
import { slopeText } from './tank/roof-words.js';
import { LINE } from './gen-tank-sheet-kit.js';

const low = (P, r) => P.top + (P.Rb - r) * P.tan, apex = (P) => low(P, P.cap.tip) + 3 * P.up;
export const roofHigh = (st) => (st.roof ? apex(st.roof) : 0);
export const roofNamed = (st) => (st.roof ? [[apex(st.roof), t('sheet.gen.tank.roof.at', { slope: slopeText(st.roof, t) })]] : []);
export function roofElevation(S, st, { X, Z }) {
  const P = st.roof, C = P.cap, ends = [[P.Rb, 0], [P.ri, 0]], up = ends.map(([r]) => [r, low(P, r) + P.up]);
  S.P([[X(-P.Rb), Z(low(P, P.Rb))], [X(-P.Rb), Z(up[0][1])], [X(-P.ri), Z(up[1][1])], [X(P.ri), Z(up[1][1])], [X(P.Rb), Z(up[0][1])], [X(P.Rb), Z(low(P, P.Rb))]], { ...LINE, closed: true });
  const z = low(P, C.r) + 2 * P.up; S.P([[X(-C.r), Z(z - P.up)], [X(-C.r), Z(z)], [X(0), Z(apex(P))], [X(C.r), Z(z)], [X(C.r), Z(z - P.up)]], LINE);
}
