/* SPDX-License-Identifier: Apache-2.0 */
/**
 * note-room.js — long notes on a part's own sheet, where the sheet has room for them: clear of the views, the lists and the title block. No DOM. mm.
 *
 *   notesInRoom(S, kit, lines, { w, h, corner, short }) → 'all' | 'short' | 'tight'
 *       lines: [text], not folded; w, h the sheet inside its strip; its heading, and corner { w, h } | null, its title block's place, are not drawn yet. In the letters of the other notes, or smaller ones, never under 1.8.
 *       Without a place for all of it, short (one line that says where to read it) goes in its place; 'tight': not even that had one, so it is on the lower edge, small
 */
import { freeRoom } from './freeroom.js';
import { textWidth } from './pdf.js';

const SIZES = [2.3, 2.1, 1.8], WIDTHS = [105, 150, 85, 72, 60, 48], STEP = 1.75, OFF = 1.5;
export function notesInRoom(S, kit, lines, { w, h, corner = null, short = '' }) {
  const boxes = kit.sheetBoxes(S, false).map((b) => ({ x0: b.x0 - OFF, x1: b.x1 + OFF, y0: b.y0 - OFF, y1: b.y1 + OFF })), area = { x0: 13, y0: 13, x1: w - 13, y1: h - 32 };   // its heading comes last, over the views
  if (corner) boxes.push({ x0: w - corner.w, x1: w, y0: 0, y1: corner.h });
  const put = (list) => {
    for (const H of SIZES) for (const W of WIDTHS) {
      const l = list.flatMap((q) => kit.wrapped(q, W, H)), wide = Math.max(...l.map((q) => textWidth(q, H))), at = wide <= W + 0.01 && freeRoom(boxes, area, (a, b) => (a >= wide + 2 && b >= l.length * H * STEP + 2 ? 1e6 - a * b : 0)); if (!at) continue;
      const x = Math.max(at.x0 + 1, Math.min(30, at.x1 - 1 - wide)); l.forEach((q, i) => S.T(q, x, at.y1 - 1 - H - H * STEP * i, H)); return true;
    }
    return false;
  };
  if (put(lines)) return 'all'; if (short && put([short])) return 'short';
  S.T(short || lines[0], 13, 11.5, SIZES.at(-1)); return 'tight';
}
