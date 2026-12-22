/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-tools.js — what the pointer and the keys do on the sheet shown in the Drawings and Shop drawing dialogs. Each tool is a module of its own.
 *
 *   TOOLS   the tools, dimensions first: makers, maker(host) → a tool, or null when it has nothing in this dialog. Each feature's is there already
 *   mountTools({ canvas, bar, kind, sheet, refill, edit, ctx, draw }) → { shown(), clear() }: puts them on one dialog's canvas. shown() paints a sheet made or
 *       chosen again; clear() lets go of all that was picked (another sheet)
 *
 *   tool = { id, hit?, paint?, down?, move?, up?, cancel?, key?, panel?, leave?, changed? }, all but the id optional; p is a point in paper mm
 *     hit(p) → null, or { area } (mm2) of what it has there: the press goes to the tool with the smallest, the first of equals
 *     down(p, e) → true: it takes the drag, and move(p, e), up(p, e) and cancel() follow. It is then the current tool: its paint, keys and words show
 *     key(e) → true: it used the key (the browser and the dialog then do not). Only the current tool is asked
 *     paint() → highlights over the sheet (sheet-canvas.js paintSheet), one, a list or null. Only the current tool's
 *     panel(slot) brings its part of the bar up to date, after every change. slot: its own element, bar's [data-dimbar-slot="<id>"], empty and hidden until
 *       the tool fills it and clears `hidden`; the dimensions have the bar's buttons (data-dimbar-<name>)
 *     leave() another tool was pressed, or another sheet is shown: nothing is picked any more · changed() the sheet was made again: is what was picked still there?
 *   host = what a tool is made with: { ctx (the app's), kind: 'dwg' | 'shop', canvas, bar, slot, sheet() the sheet shown, state() the model's,
 *     commit(label, fn(tx)) one undo step, then the set made and painted again → was it kept; take(tool | null) every press goes to this tool until it is
 *     null (placing a note); paint(), sync() the canvas, the bar again; say(text) the bar's words (the current tool's stay) }
 *   Slots and tools: note notes-ui.js · move moves-ui.js · title title-ui.js · pack part-sheets-ui.js · uview user-views-ui.js · drule dim-rules-ui.js ·
 *     mweld member-welds-ui.js. A tool's id is its slot's name.
 */
import { toPaper } from './sheet-canvas.js';
import { dimsTool } from './dims-tool.js';
import { noteTool } from './notes-ui.js';
import { moveTool } from './moves-ui.js';
import { titleTool } from './title-ui.js';
import { packTool } from './part-sheets-ui.js';
import { userViewTool } from './user-views-ui.js';
import { dimRulesTool } from './dim-rules-ui.js';
import { memberWeldTool } from './member-welds-ui.js';

export const TOOLS = [dimsTool, noteTool, moveTool, titleTool, packTool, userViewTool, dimRulesTool, memberWeldTool];

export function mountTools({ canvas, bar, kind, sheet, refill, edit, ctx, draw, makers = TOOLS }) {
  const tools = [], slots = new Map(), status = bar.querySelector('[data-dimbar-st]');
  let now = null, held = null, dragging = false, asking = null;   // now: the current tool; held: the one that has every press
  const words = new Map();
  const host = {
    ctx, kind, canvas, bar, sheet, state: () => ctx.model.state,
    paint() { draw((held || now)?.paint?.() || null); },
    sync() {
      for (const x of tools) { asking = x; x.panel?.(slots.get(x)); }
      asking = null;
      status.textContent = words.get(held || now) || words.get(tools[0]) || '';
    },
    commit(label, fn) {
      if (!edit(label, fn)) return false;
      refill();
      for (const x of tools) x.changed?.();
      host.paint(); host.sync();
      return true;
    },
    take(tool) { if (tool && now && now !== tool) now.leave?.(); held = tool; if (tool) now = tool; },
  };
  for (const make of makers) {
    let tool = null;
    tool = make({ ...host, say(text) { words.set(asking || tool, text); if (!asking) host.sync(); } });
    if (!tool) continue;
    tools.push(tool);
    slots.set(tool, bar.querySelector('[data-dimbar-slot="' + tool.id + '"]'));
  }
  now = tools[0];
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', (e) => {
    const p = toPaper(canvas, e); if (!p) return;
    let to = held;
    if (!to) { let area = Infinity; for (const x of tools) { const h = x.hit?.(p); if (h && (h.area ?? 0) < area) { area = h.area ?? 0; to = x; } } }
    to ||= tools[0];   // on nothing: the dimensions let go of theirs
    if (now !== to) { now?.leave?.(); now = to; }
    dragging = to.down?.(p, e) === true;
    if (dragging) canvas.setPointerCapture(e.pointerId);
    canvas.focus(); host.paint(); host.sync();
  });
  canvas.addEventListener('pointermove', (e) => { if (dragging || held) { const p = toPaper(canvas, e); if (p) (held || now).move?.(p, e); } });
  canvas.addEventListener('pointerup', (e) => { if (dragging) { dragging = false; now.up?.(toPaper(canvas, e), e); } });
  canvas.addEventListener('pointercancel', () => { if (dragging) { dragging = false; now.cancel?.(); host.paint(); } });
  canvas.addEventListener('keydown', (e) => { if ((held || now)?.key?.(e)) { e.preventDefault(); e.stopPropagation(); } });
  return {
    shown() { dragging = false; for (const x of tools) x.changed?.(); host.paint(); host.sync(); },
    clear() { dragging = false; held = null; now = tools[0]; for (const x of tools) x.leave?.(); },
  };
}
