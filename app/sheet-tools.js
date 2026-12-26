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
 *     always() → highlights of any tool, shown whatever the current one is · again(p) the bar took or gave back a line while the pointer was down, and the sheet is
 *       another size under it: what was pressed is now at p · lost() → what the tool keeps for this sheet and has nothing to hold on to: [{ title of its kind, n,
 *       words, why, acts: [[label, fn, leave the list?]] }]
 *     leave() another tool was pressed, or another sheet is shown: nothing is picked any more · changed() the sheet was made again: is what was picked still there?
 *   host = what a tool is made with: { ctx (the app's), kind: 'dwg' | 'shop', canvas, bar, slot, sheet() the sheet shown, state() the model's,
 *     commit(label, fn(tx)) one undo step, then the set made and painted again → was it kept; take(tool | null) every press goes to this tool until it is
 *     null (placing a note); paint(), sync() the canvas, the bar again; say(text) the bar's words (the current tool's stay) }
 *   The bar shows one group of tools at a time (GROUPS, ui.inc data-dimbar-tab and -group): the one pressed, or that of the tool at work. "Unattached" beside them
 *     is always there while anything of any kind is (notes-ui.js review(), with lost() of every tool).
 *   Slots and tools: note notes-ui.js · move moves-ui.js · title title-ui.js · pack part-sheets-ui.js · uview user-views-ui.js · drule dim-rules-ui.js ·
 *     mweld member-welds-ui.js · sgen sheet-gen-ui.js. A tool's id is its slot's name.
 */
import { t as tr } from './i18n.js';
import { toPaper } from './sheet-canvas.js';
import { dimsTool } from './dims-tool.js';
import { noteTool } from './notes-ui.js';
import { moveTool } from './moves-ui.js';
import { titleTool } from './title-ui.js';
import { packTool } from './part-sheets-ui.js';
import { userViewTool } from './user-views-ui.js';
import { dimRulesTool } from './dim-rules-ui.js';
import { memberWeldTool } from './member-welds-ui.js';
import { sheetGenTool } from './sheet-gen-ui.js';

export const TOOLS = [dimsTool, noteTool, moveTool, titleTool, packTool, userViewTool, dimRulesTool, memberWeldTool, sheetGenTool];

const GROUPS = { dims: ['dims', 'drule'], marks: ['move'], notes: ['note'], views: ['uview'], sheet: ['pack', 'mweld', 'sgen', 'title'] };
const groupOf = (id) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(id)) || 'dims';

export function mountTools({ canvas, bar, kind, sheet, refill, edit, ctx, draw, makers = TOOLS }) {
  const tools = [], slots = new Map(), status = bar.querySelector('[data-dimbar-st]');
  const tabs = [...(bar.querySelectorAll?.('[data-dimbar-tab]') || [])], groups = [...(bar.querySelectorAll?.('[data-dimbar-group]') || [])], review = bar.querySelector('[data-dimbar-review]');
  let tab = 'dims', pressed = null;   // pressed: { e, w, h } the press that began a drag, and the size of the canvas then
  let now = null, held = null, dragging = false, asking = null;   // now: the current tool; held: the one that has every press
  const words = new Map();
  const host = {
    ctx, kind, canvas, bar, sheet, state: () => ctx.model.state,
    paint() { const top = (held || now)?.paint?.() || null, under = tools.flatMap((x) => x.always?.() || []); draw(under.length ? [...under, top].flat().filter(Boolean) : top); },
    lost: () => tools.flatMap((x) => x.lost?.() || []),
    sync() {
      for (const x of tools) { asking = x; x.panel?.(slots.get(x)); }
      asking = null;
      for (const b of tabs) b.setAttribute('aria-pressed', String(b.dataset.dimbarTab === tab));
      for (const g of groups) g.hidden = g.dataset.dimbarGroup !== tab;
      const gone = host.lost().reduce((n, x) => n + x.n, 0) + tools.reduce((n, x) => n + (x.lostCount?.() || 0), 0);
      review.hidden = !gone; review.textContent = tr('lost.open', { n: gone });
      status.textContent = words.get(held || now) || words.get(tools[0]) || '';
    },
    commit(label, fn) {
      if (!edit(label, (tx) => fn(tx) ?? true)) return false;   // a record that says nothing more is taken away and gives null: that is a change too
      refill();
      for (const x of tools) x.changed?.();
      host.paint(); host.sync();
      return true;
    },
    take(tool) { if (tool && now && now !== tool) now.leave?.(); held = tool; if (tool) { now = tool; tab = groupOf(tool.id); } },
  };
  for (const make of makers) {
    let tool = null;
    tool = make({ ...host, say(text) { words.set(asking || tool, text); if (!asking) host.sync(); } });
    if (!tool) continue;
    tools.push(tool);
    slots.set(tool, bar.querySelector('[data-dimbar-slot="' + tool.id + '"]'));
  }
  now = tools[0];
  for (const b of tabs) b.addEventListener('click', () => {
    const to = tools.find((x) => GROUPS[b.dataset.dimbarTab].includes(x.id)) || tools[0];
    if (now !== to) { now?.leave?.(); held = null; now = to; }
    tab = b.dataset.dimbarTab; host.paint(); host.sync();
  });
  review.addEventListener('click', () => tools.find((x) => x.review)?.review());
  canvas.tabIndex = 0;
  const size = () => { const r = canvas.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, y: r.top }; };
  /** The bar can take or give back a line when something is picked, and the sheet is drawn at another size under the pointer. */
  const settle = () => {
    if (!pressed) return;
    const z = size();
    if (z.w === pressed.z.w && z.h === pressed.z.h && z.x === pressed.z.x && z.y === pressed.z.y) return;
    pressed.z = z; host.paint();
    const p = toPaper(canvas, pressed.e); if (p) now.again?.(p);
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = toPaper(canvas, e); if (!p) return;
    let to = held;
    pressed = { e: { clientX: e.clientX, clientY: e.clientY }, z: size() };
    if (!to) { let area = Infinity; for (const x of tools) { const h = x.hit?.(p); if (h && (h.area ?? 0) < area) { area = h.area ?? 0; to = x; } } }
    if (to) tab = groupOf(to.id);
    to ||= tools[0];   // on nothing: the dimensions let go of theirs, and the bar stays as it is
    if (now !== to) { now?.leave?.(); now = to; }
    canvas.focus();   // before the tool has it: a tool may give the focus to a field of its own
    dragging = to.down?.(p, e) === true;
    if (dragging) canvas.setPointerCapture(e.pointerId);
    host.paint(); host.sync();
  });
  canvas.addEventListener('mousedown', (e) => e.preventDefault());   // the press has put the focus where it belongs: on the sheet, in the bar, or in the window it opened
  canvas.addEventListener('pointermove', (e) => { if (dragging || held) { if (dragging) settle(); const p = toPaper(canvas, e); if (p) (held || now).move?.(p, e); } });
  canvas.addEventListener('pointerup', (e) => { if (dragging) { settle(); dragging = false; pressed = null; now.up?.(toPaper(canvas, e), e); } });
  canvas.addEventListener('pointercancel', () => { if (dragging) { dragging = false; now.cancel?.(); host.paint(); } });
  canvas.addEventListener('keydown', (e) => { if ((held || now)?.key?.(e)) { e.preventDefault(); e.stopPropagation(); } });
  // the sheet painted again at its size when the bar grew or gave back a line, or a press would land beside what it is on
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { const r = canvas.getBoundingClientRect(), m = canvas._map; if (m && r.width && (Math.abs(canvas.width - r.width * m.dpr) > 1 || Math.abs(canvas.height - r.height * m.dpr) > 1)) host.paint(); }).observe(canvas);
  return {
    shown() { dragging = false; for (const x of tools) x.changed?.(); host.paint(); host.sync(); },
    clear() { dragging = false; held = null; now = tools[0]; for (const x of tools) x.leave?.(); },
  };
}
