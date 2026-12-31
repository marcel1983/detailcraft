#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-gwall.mjs: the generic walls in the real app (gwall-ui.js), with the pointer, the keys and touch as a person uses them: drawn by clicks in plan, in 3D and in an elevation, an arc by its third
 * click and by its radius, doors and windows, the panel, the grips, dividing, the switch of the view and the one of the drawings, the search box, the tree of the ribbon, a dark page and a phone. What the status line
 * says is compared with the words of the language the page is in, so it runs in any of them.
 *
 *   node tools/detailcraft-test/browser-gwall.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
 *
 * --base: the page to open as it is, for example http://localhost:8123/ or http://localhost:8124/?workspace=pro-cad1. Without it: the lab, signed in through tools/shell-test/admin.php (run as root).
 * It speaks to the browser by itself (Node 22 or later), so no package has to be installed: Chromium of Playwright when it is there, else Edge or Chrome, or the one of --browser.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, or = null) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9571'));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, m, d = '') => { if (c) { pass++; console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (d !== '' ? ': ' + (typeof d === 'string' ? d : JSON.stringify(d)) : '')); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function program() {
  if (arg('--browser')) return arg('--browser');
  const cache = path.join(process.env.HOME || '/root', '.cache/ms-playwright'), builds = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => parseInt(b.split('-')[1]) - parseInt(a.split('-')[1])) : [];
  const own = builds.flatMap((b) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((s) => path.join(cache, b, s)));
  const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean), there = roots.flatMap((r) => ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'].map((s) => path.join(r, s)));
  return [...own, ...there, '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
}
const exe = program(); if (!exe) { console.log('No browser found: give one with --browser.'); process.exit(2); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-gwall-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1500,950', '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  ...(BASE === LAB ? ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] : []), 'about:blank'], { stdio: 'ignore' });
const problems = [];

try {
  // ---- the browser: one page, told what to do by its own protocol ----
  let target = null;
  for (let i = 0; i < 60 && !target; i++) { await wait(300); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch { /* it is still starting */ } }
  if (!target) throw new Error('the browser did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { waiting.get(d.id)(d.result || { error: d.error }); waiting.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') problems.push('pageerror: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') { const s = d.params.args.map((a) => a.value || a.description).join(' '); if (!/favicon|Failed to load resource/.test(s)) problems.push('console: ' + s.slice(0, 300)); }
    else if (d.method === 'Page.javascriptDialogOpening') { problems.push('native dialog: ' + d.params.message); send('Page.handleJavaScriptDialog', { accept: false }); }
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const dc = async (fn, a) => {
    const r = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(a) ?? ''})`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const until = async (fn, a, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(150)) { try { if (await dc(fn, a)) return true; } catch { /* the page is still loading */ } } return false; };
  const shot = async (name) => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };
  const settle = (ms = 300) => wait(ms);

  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false });
  if (BASE === LAB) {
    const lab = JSON.parse(execFileSync('sudo', ['-u', 'www-data', 'php', path.join(REPO, 'tools/shell-test/admin.php'), 'session'], { encoding: 'utf8' })).cookie.split('=');   // a signed-in lab session: no password login
    await send('Network.setCookie', { name: lab[0], value: lab.slice(1).join('='), domain: 'getcadcraft.com', path: '/', secure: true, httpOnly: true, sameSite: 'Lax' });
  }
  await send('Page.navigate', { url: BASE });
  if (!await until(() => !!window.detailcraft?.view?.canvas && !!window.detailcraft.model)) throw new Error('DetailCraft did not open at ' + BASE);
  await wait(1500);

  // ---- what a person does ----
  const mouse = (type, x, y, held = 0) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !held ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : held, clickCount: type === 'mouseMoved' ? 0 : 1 });
  const spot = (p) => dc((q) => { const v = window.detailcraft.view, c = v.canvas.getBoundingClientRect(), s = v.toScreen(q); return [c.left + s.x, c.top + s.y]; }, p);
  const over = async (p) => { const [x, y] = await spot(p); await mouse('mouseMoved', x - 3, y); await mouse('mouseMoved', x, y); await settle(220); return [x, y]; };
  const hit = async (p) => { const [x, y] = await over(p); await mouse('mousePressed', x, y, 1); await mouse('mouseReleased', x, y); await settle(400); };
  const KEYS = { Escape: 27, Enter: 13, Backspace: 8 };
  const key = async (k) => { const e = { key: k, code: k, windowsVirtualKeyCode: KEYS[k] }; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...e, ...(k === 'Enter' ? { text: '\r' } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...e }); await settle(); };
  /** Presses at a, goes to b in steps; then `meanwhile`, and lets go. */
  const drag = async (a, b, meanwhile = null) => {
    const [x, y] = await spot(a), [u, v] = await spot(b);
    await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, 1);
    for (let i = 1; i <= 6; i++) await mouse('mouseMoved', x + (u - x) * i / 6, y + (v - y) * i / 6, 1);
    await settle(); const got = meanwhile && await meanwhile(); await mouse('mouseReleased', u, v); await settle(500); return got;
  };
  const finger = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const tap = async (p, dx = 0) => { const [x, y] = await spot(p); await finger('touchStart', [{ x: x + dx, y }]); await wait(60); await finger('touchEnd', []); await settle(500); };
  const set = async (id, v) => { const r = await dc(([i, w]) => { const e = document.getElementById(i); if (!e) return false; e.value = w; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); return true; }, [id, String(v)]); await settle(); return r; };
  const press = async (q) => { const r = await dc((s) => { const b = document.querySelector(s); if (!b || b.disabled) return false; b.click(); return true; }, q); await settle(400); return r; };
  const undo = async () => { await dc(() => { window.detailcraft.model.undo(); }); await settle(); };
  const steps = () => dc(() => window.detailcraft.model.undoStack.length);
  const status = () => dc(() => document.querySelector('[data-status]')?.textContent.trim() || '');
  const tool = () => dc(() => window.detailcraft.tool);
  const drawn = () => dc(() => { const v = window.detailcraft.view; return { lines: v.preview?.length || 0, faces: v.previewFill?.quads?.length || 0, path: v.previewFill?.path?.length || 0 }; });
  const view = async (mode) => { await dc((m) => { window.detailcraft.setView(m); }, mode); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400); };
  /** Where the modules of the page are, asked for while the list of what it loaded still has them. */
  const appUrl = await dc(() => performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)).replace(/i18n\.js.*$/, ''));
  /** The words of the app in the language of the page: the same module the page uses. */
  const t = (k, vars = {}) => dc(async ([q, v]) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)); return (await import(u)).t(q, v); }, [k, vars]);
  const says = async (m, k, vars = {}) => { const s = await status(), w = await t(k, vars); ok(w && w !== k && s.includes(w), m, 'the line reads "' + s + '", not "' + w + '"'); };
  const ribbon = /workspace=/.test(BASE), bar = () => dc(() => [...document.querySelectorAll('body *')].filter((n) => !n.childElementCount && n.offsetWidth && !n.matches('[data-status], .dc-note, option, script')).map((n) => n.textContent.trim()).filter((s) => s.length > 20).join(' | '));   // every text on the page but the status line and the notes of the panel
  const near = (a, b, d = 0.5) => Math.abs(a - b) <= d;

  await dc(() => { document.querySelectorAll('button').forEach((b) => { if (/^(Not now|No thanks|Ahora no|No, gracias)$/.test(b.textContent.trim())) b.click(); }); });
  const noCard = () => dc(() => { document.querySelector('[data-hint] button:has([class*=bi-x])')?.click(); });   // the card over an empty model takes the clicks
  await noCard();
  await settle();

  // ================ what this file asks of the page ================
  const walls = () => dc(() => JSON.parse(JSON.stringify(window.detailcraft.model.state.genericWalls || [])));
  const last = async () => (await walls()).at(-1), rec = async (id) => (await walls()).find((w) => w.id === id) || null;
  const pickWall = async (id) => { await dc((i) => { window.detailcraft.setTool('select'); window.detailcraft.setSelection([{ kind: 'gwall', id: i }]); }, id); await settle(400); };
  const chosen = () => dc(() => window.detailcraft.selected.map((r) => r.kind + ':' + r.id));
  const plan = async (i = 0) => { await dc((k) => { window.detailcraft.setView('plan'); const v = document.querySelector('[data-vlevel]'); v.value = v.options[k].value; v.dispatchEvent(new Event('change', { bubbles: true })); }, i); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400); };
  const hover = async (id, p) => { await over(p); return drawn(); };
  const J = JSON.stringify;
  const command = async (act) => { await dc((a) => { document.querySelector('[data-act="' + a + '"]').click(); }, act); await settle(400); };
  const seen = () => dc(() => { let n = 0; window.detailcraft.view.root.traverse((o) => { if (o.userData?.ref?.kind === 'gwall') n++; }); return n; });

  await dc(() => { document.querySelector('[data-act="sample"]').click(); });
  ok(await until(() => window.detailcraft.model.state.members.length > 5), 'the sample opens'); await settle(1500); await noCard();
  const before = await dc(() => { const s = window.detailcraft.model.state; return { bolts: document.querySelector('[data-counts]')?.textContent || '', has: 'genericWalls' in s }; });
  ok(!before.has, 'a model without them has no list of generic walls');

  // ================ drawn by clicks in plan ================
  await plan(0); await shot('00-plan.png');
  await command('tool:gwall'); ok(await tool() === 'gwall', 'the button of the Place menu starts the tool', await tool()); await says('and it says what to click', 'app.tool.how.gwall');
  const s0 = await steps();
  await hit([0, 0, 0]); await says('the first click asks for the other end', 'gwall.first');
  await over([6000, 0, 0]); ok((await drawn()).faces > 0, 'the wall shows before the click', await drawn());
  await hit([6000, 0, 0]); let w = await last();
  ok(w && J([w.a, w.b, w.z0, w.z1, w.t, w.type]) === J([[0, 0], [6000, 0], 0, 3000, 150, 'existing']) && !w.rise, 'two clicks make a straight wall', w);
  ok(await steps() === s0 + 1, 'it is one undo step'); await says('and the next one goes on from its end', 'gwall.next');
  if (ribbon) ok((await bar()).includes(await t('gwall.next')), 'the ribbon shows what is waited for too');
  await set('dc-gw-type', 'drywall'); await set('dc-gw-t', 120); await set('dc-gw-height', 2600);
  await hit([6000, 7000, 0]); w = await last(); ok(J([w.a, w.b, w.z1, w.t, w.type]) === J([[6000, 0], [6000, 7000], 2600, 120, 'drywall']), 'the next one takes the type, thickness and height typed in between', w);
  // an arc by its third click
  await set('dc-gw-shape', 'arc'); await hit([0, 7000, 0]); await says('a curved one asks for a point on the arc', 'gwall.third'); ok((await walls()).length === 2, 'and is not there yet');
  await over([3000, 8200, 0]); ok((await drawn()).faces > 2, 'the arc shows before the click', await drawn()); await shot('01-arc.png');
  await hit([3000, 8200, 0]); w = await last(); const arc = w.id; ok(w.rise && near(Math.abs(w.rise), 1200, 60) && J(w.b) === J([0, 7000]), 'the third click gives the arc', w);
  // an arc by its radius
  await set('dc-gw-R', 5000); await hit([0, 0, 0]); await says('with a radius typed in, only the side is asked for', 'gwall.which'); await hit([-1500, 3500, 0]);
  w = await last(); { const c = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) / 2, h = Math.abs(w.rise || 0), R = (c * c + h * h) / (2 * h); ok(near(R, 5000, 1), 'the arc has the typed radius', { R, w }); }
  ok((await walls()).length === 4 && await status() !== '', 'back at the first point there are four walls'); await says('and the chain ends by itself', 'rc.draw.chain-end');
  await shot('02-plan.png');
  // Esc, Backspace, Enter, undo
  await set('dc-gw-shape', 'line'); await dc(() => document.activeElement?.blur());
  await hit([12000, 0, 0]); await hit([12000, 7000, 0]); ok((await walls()).length === 5, 'a new chain'); await key('Backspace'); ok((await walls()).length === 4, 'Backspace takes the last wall back', (await walls()).length); await says('and waits for its end again', 'gwall.first');
  await hit([12000, 7000, 0]); await undo(); ok((await walls()).length === 4, 'undo too'); await hit([12000, 7000, 0]); w = await last(); ok(J(w.a) === J([12000, 0]), 'the next one starts where the undone one did', w); await key('Enter'); await says('Enter ends the chain', 'rc.draw.chain-end');
  await hit([12000, 7000, 0]); await key('Escape'); ok(await tool() === 'gwall', 'Esc lets go of the first point, not of the tool'); await key('Escape'); ok(await tool() === 'select', 'a second Esc leaves the tool', await tool()); await undo(); ok((await walls()).length === 4, 'four walls are left');

  // ================ in 3D and in an elevation ================
  await view('3d'); await settle(500); await shot('03-3d.png'); ok(await seen() === 4, 'they are bodies in 3D', await seen());
  await command('tool:gwall'); await hit([6000, 0, 0]); await hit([12000, 0, 0]); w = await last(); ok((await walls()).length === 5 && w.a[0] === 6000 && w.b[0] === 12000 && w.z0 === 0, 'drawn in 3D between two crossings', w); const main = w.id; await key('Enter');
  await set('dc-gw-shape', 'arc'); await set('dc-gw-R', ''); await hit([6000, 7000, 0]); await hit([12000, 7000, 0]); await over([9000, 8000, 0]); ok((await drawn()).lines > 4, 'the arc shows in 3D', await drawn()); await shot('04-3d-arc.png'); await hit([9000, 8000, 0]);
  w = await last(); ok((await walls()).length === 6 && near(Math.abs(w.rise || 0), 1000, 80), 'the third point is free on the floor in 3D', w); await key('Escape'); await undo(); await set('dc-gw-shape', 'line'); await key('Escape'); await key('Escape');
  await dc(() => { window.detailcraft.setView('elevation'); }); await settle(700); await dc(() => { window.detailcraft.view.fit(); }); await settle(400);
  const P = await dc(() => { const p = window.detailcraft.view.modeOpts.plane; return { o: p.o, n: p.n }; });
  await command('tool:gwall'); await set('dc-gw-shape', 'arc'); const el0 = await walls(), across = Math.abs(P.n[1]) > 0.5, at = (s) => (across ? [s, P.o[1], 0] : [P.o[0], s, 0]);
  await hit(at(0)); await says('a curve is not drawn in an elevation, and it says so', 'gwall.err.elev'); await set('dc-gw-shape', 'line'); await hit(at(0)); await hit(at(across ? 6000 : 7000));
  w = await last(); ok((await walls()).length === el0.length + 1 && !w.rise, 'a straight one is', w); await shot('05-elevation.png'); await key('Escape'); await key('Escape'); await undo(); ok((await walls()).length === 5, 'five walls');

  // ================ doors and windows by clicks ================
  await view('3d'); await dc(() => { window.detailcraft.setTool('opening'); }); await settle(); await says('the tool of openings names the generic walls', 'app.tool.how.opening');
  const kinds = await dc(() => [...document.querySelectorAll('.dc-props select')].map((s) => s.id + '=' + [...s.options].map((o) => o.value).join('/'))), kindId = (kinds.find((s) => /door/.test(s)) || '').split('=')[0];
  if (kindId) await set(kindId, 'door');
  await over([8000, 0, 1200]); ok((await drawn()).lines > 0, 'the door shows on the wall before the click', await drawn()); await shot('06-door-hover.png');
  await hit([8000, 0, 1200]); w = await rec(main); ok(w.open?.length === 1 && w.open[0].kind === 'door' && w.open[0].sill === 0, 'a click puts a door in it', w.open); await says('and says so', 'gwall.open.done');
  if (kindId) await set(kindId, 'window'); await hit([10500, 0, 1500]); w = await rec(main); ok(w.open?.length === 2 && w.open.some((o) => o.kind === 'window' && o.sill > 0), 'and a window', w.open);
  await hit([8000, 0, 1000]); ok((await rec(main)).open.length === 2, 'an opening is not put in an opening'); await says('and it says why', 'rc.draw.err.overlap');
  await shot('07-openings.png');
  // in plan, in the curved one
  await plan(0); await dc(() => { window.detailcraft.setTool('opening'); }); await settle(); if (kindId) await set(kindId, 'door'); await hit([3000, 8200, 0]); w = await rec(arc); ok(w.open?.length === 1, 'in plan a click puts a door in the curved wall', w); await key('Escape');

  // ================ its panel ================
  await view('3d'); await pickWall(main); await shot('08-panel.png');
  ok(await dc(() => !!document.querySelector('[data-gw-props]')), 'the panel of a generic wall opens');
  ok((await dc(() => document.querySelector('[data-gw-props]').closest('aside, section, div[class*=panel], .dc-side')?.innerText || document.body.innerText)).includes(await t('gwall.note')), 'and says that it only stands for something');
  await set('dc-gwp-type', 'masonry'); await set('dc-gwp-name', 'North wall'); await set('dc-gwp-t', 200); w = await rec(main); ok(J([w.type, w.name, w.t]) === J(['masonry', 'North wall', 200]), 'type, name and thickness are typed', w);
  await press('[data-gw-slope]'); await set('dc-gwp-top1', 3800); w = await rec(main); ok(J(w.tops) === J([w.tops?.[0], 3800]) && w.z1 === 3800, 'the top is sloped by two heights', w); await shot('09-slope.png');
  await press('[data-gw-level]'); w = await rec(main); ok(!w.tops && w.z1 === 3800, 'and leveled again', w); await undo();
  await press('[data-gw-peak]'); w = await rec(main); ok(w.tops?.length === 4, 'a higher point between the ends', w.tops); await undo(); await undo();
  await set('dc-gwp-shape', 'left'); w = await rec(main); ok(w.rise > 0 && await dc(() => !!document.getElementById('dc-gwp-R')), 'it is made curved from the panel, with its radius', w); await shot('10-curved.png'); await undo();
  { const k = await rec(main), i = k.open.findIndex((o) => o.kind === 'window'); await dc((n) => { document.querySelector('[data-gw-opening="' + n + '"]').open = true; }, i); await settle(); await set('dc-gwp-op' + i + '-w', 1500); w = await rec(main); ok(w.open.some((o) => o.w === 1500), 'the width of the window is typed', w.open); await undo(); }

  // ================ grips ================
  await pickWall(main); await over([12000, 0, 3000]); const s1 = await steps(), top = (await rec(main)).z1;
  const said = await drag([12000, 0, top], [12000, 0, 4000], async () => { await shot('11-grip.png'); return { text: await status(), z1: (await rec(main)).z1 }; }); w = await rec(main);
  ok(said.z1 === top && w.tops && near(w.tops[1], 4000, 1), 'the end of the top is dragged to a level, and the model waits until it is let go', { said, tops: w.tops }); ok(await steps() === s1 + 1, 'in one undo step'); await undo();
  await plan(0); await pickWall(main); await drag([12000, 0, 0], [12000, 3000, 0]); w = await rec(main); ok(near(w.b[1], 3000, 15) && w.a[0] === 6000, 'an end is dragged in plan', w); await undo();
  await pickWall(arc); { const k = await rec(arc), m = await dc(async (id) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/gwall\.js(\?|$)/.test(r)), G = await import(u), q = window.detailcraft.model.state.genericWalls.find((x) => x.id === id); return G.pointAt(q, G.geoOf(q).L / 2, 0, 0); }, arc); await drag(m, [m[0], m[1] + 500, 0]); w = await rec(arc); ok(Math.abs(w.rise) > Math.abs(k.rise) + 300, 'the arc is dragged by its middle', { from: k.rise, to: w.rise, m }); await shot('12-arc-grip.png'); await undo(); }

  // ================ divided, moved, deleted ================
  await pickWall(main); await press('[data-gw-cut]'); ok(await tool() === 'gwallcut', 'the tool that divides starts from the panel', await tool()); await over([9200, 0, 0]); ok((await drawn()).lines > 0, 'the cut shows'); await hit([9200, 0, 0]);
  { const l = await walls(), sel = await chosen(); ok(l.length === 6 && sel.length === 2 && l.filter((q) => q.open).reduce((a, q) => a + q.open.length, 0) === 3, 'it is two walls, both picked, with every opening in one of them', { l, sel }); } await undo(); ok((await walls()).length === 5, 'and one again after an undo');
  await pickWall(main); await dc(() => { window.detailcraft.act('delete'); }); await settle(); ok(!(await rec(main)), 'Delete takes it off'); await undo(); ok(!!(await rec(main)), 'and undo brings it back');

  // ================ what is behind it is reached; the switch of the view ================
  await view('3d'); await dc(() => { window.detailcraft.setTool('select'); window.detailcraft.act('select-none'); }); await settle(); await hit([6000, 0, 2000]); ok((await chosen())[0]?.startsWith('member'), 'a click on a column inside a wall takes the column', await chosen());
  await dc(() => { window.detailcraft.act('select-none'); }); await hit([4500, 0, 2300]); const hitWall = await chosen(); ok(hitWall[0]?.startsWith('gwall'), 'and a click on the wall takes the wall', hitWall);
  await command('gwall-show'); ok(await seen() === 0, 'the switch takes them off the view', await seen()); ok(!(await chosen()).length, 'and out of the selection'); await says('it says that they are still there', 'gwall.view.off'); await shot('13-off.png');
  ok(await dc(() => document.querySelector('[data-act="gwall-show"]').getAttribute('aria-pressed')) === 'false', 'the button is up');
  await dc(() => { window.detailcraft.act('select-all'); }); await settle(); ok(!(await chosen()).some((k) => k.startsWith('gwall')), 'what is off is not in Select all'); await dc(() => { window.detailcraft.act('select-none'); });
  await command('tool:gwall'); ok(await seen() === 5, 'to draw one shows them again', await seen()); await says('and says so', 'gwall.shown'); await key('Escape');
  await dc(() => { window.detailcraft.act('select-all'); }); await settle(); ok((await chosen()).filter((k) => k.startsWith('gwall')).length === 5, 'Select all has them now'); await dc(() => { window.detailcraft.act('select-none'); });

  // ================ the search box and the model tree ================
  { const found = await dc(async (q) => { const i = document.querySelector('[data-find] input, input[data-find], input[id*=find], .dc-find input'); if (!i) return 'no box'; i.focus(); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); const got = window.detailcraft.selected.map((r) => r.kind); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); return got; }, await t('gwall.name')); ok(Array.isArray(found) && found.length === 5 && found.every((k) => k === 'gwall'), 'the search box finds them by their name', found); }
  if (ribbon) { const rows = await dc(() => [...document.querySelectorAll('[data-br-ref^="gwall:"]')].map((n) => n.textContent.trim())); ok(rows.length === 5 && rows.some((q) => q.includes('North wall')), 'the Explorer lists them', rows); await dc((id) => document.querySelector('[data-br-ref="gwall:' + id + '"]')?.click(), arc); await settle(); ok(J(await chosen()) === J(['gwall:' + arc]), 'and picks one', await chosen()); await shot('14-explorer.png'); }

  // ================ nothing is counted; the drawings ================
  const counts = await dc(() => document.querySelector('[data-counts]')?.textContent || ''); ok(counts === before.bolts, 'the counts of the model are the same as before', { was: before.bolts, now: counts });
  await dc(() => { window.detailcraft.act('drawings'); }); ok(await until(() => !!document.querySelector('dialog[open] [data-sheet-gen-open]')), 'the drawings open'); await settle(1500); await shot('15-drawings.png');
  const setup = () => dc(() => window.detailcraft.model.state.sheetSetup?.genericWalls), offBtn = '[data-sheet-gen-do="gwalls-off"]';
  await press('dialog[open] [data-sheet-gen-open]'); ok(await until((q) => !!document.querySelector(q), offBtn, 4000), 'the window of how the sheets are written has the switch'); await dc((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), offBtn); await settle(); await shot('15-sheets.png');
  await press(offBtn); await settle(900); ok(await setup() === false, 'they are taken off the drawings', await setup()); await shot('15-without.png');
  await press('dialog[open] [data-sheet-gen-open]'); await settle(500); await press('[data-sheet-gen-do="gwalls"]'); await settle(500); ok(await setup() === undefined, 'and put back', await setup());
  await dc(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); await settle();

  // ================ the clash check ================
  { await dc(() => { document.querySelector('[data-tab="clashes"]').click(); }); await settle();
    const own = await dc(async (u) => { const M = await import(u); window.detailcraft.model.change('rules', (tx) => M.setRules(tx, M.DEFAULT_RULES.slice(0, 3).map((r) => ({ ...r })))); await new Promise((r) => setTimeout(r, 900)); const b = document.querySelector('[data-rule-generic]'); b?.click(); await new Promise((r) => setTimeout(r, 600)); return { there: !!b, rules: (window.detailcraft.model.state.clashRules || []).filter((r) => r.b === 'generic').length, gone: !document.querySelector('[data-rule-generic]') }; }, appUrl + 'clash-rules.js');
    ok(own.there && own.rules > 0 && own.gone, 'a project with clash rules of its own can add the ones of the generic walls', own); await undo(); await undo(); }

  // ================ dark, and a phone ================
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await settle(900); await dc(() => { window.detailcraft.act('select-none'); }); await settle(); await shot('16-dark.png'); await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }); await settle(600);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200);
  await plan(0); await command('tool:gwall'); await settle(500); const m0 = (await walls()).length; await shot('17-phone-tool.png');
  await dc(() => { document.getElementById('dc-gw-type')?.scrollIntoView(); }); await settle(); ok(await dc(() => document.documentElement.scrollWidth <= 391), 'the page is not wider than the phone', await dc(() => document.documentElement.scrollWidth));
  await dc(() => { window.detailcraft.view.canvas.scrollIntoView({ block: 'center' }); }); await settle(400); await tap([12000, 0, 0]); await tap([12000, 7000, 0]); await shot('18-phone-wall.png'); ok((await walls()).length === m0 + 1, 'two taps make a wall on a phone', await walls());
  ok(await dc(() => !!document.querySelector('[data-gw-end]')), 'and there is a button to finish, as a phone has no Enter'); await press('[data-gw-end]'); await says('which ends the chain', 'rc.draw.chain-end');
  await dc(() => { window.detailcraft.setTool('opening'); }); await settle(); await dc(() => { window.detailcraft.view.canvas.scrollIntoView({ block: 'center' }); }); await settle(400); await tap([12000, 3500, 0]); w = await last(); ok(w.open?.length === 1, 'a tap puts an opening in it', w);
  await pickWall(w.id); await dc(() => { document.querySelector('[data-gw-props]')?.scrollIntoView(); }); await settle(400); await shot('19-phone-panel.png');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  ws.close();
} catch (err) {
  ok(false, 'the run went to its end', String(err?.stack || err).slice(0, 600));
} finally {
  browser.kill();
  for (let i = 0; i < 10; i++) { await wait(300); try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { /* the browser still holds it */ } }
}
ok(problems.length === 0, 'no page errors', problems.slice(0, 3).join(' | '));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
