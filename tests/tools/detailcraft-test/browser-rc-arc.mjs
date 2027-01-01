#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-rc-arc.mjs: a curved concrete wall in the real app, with the pointer and the keys as a person uses them (rc-place-ui.js, rc-ui.js, rc/wall-arc.js): three clicks, a door, its radius and where it is
 * measured, its grips, a copy, a turn, a mirror, dividing it, its commands that do not fit a curve, its sheet, and IFC out and back.
 *
 *   node tools/detailcraft-test/browser-rc-arc.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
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
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9561'));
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-rc-arc-'));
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
  const typed = async (s) => { await dc((v) => { const i = document.querySelector('#dc-pt-type'); i.focus(); i.value = v; i.form.requestSubmit(); }, s); await settle(); };
  const blur = () => dc(() => document.activeElement?.blur());
  const undo = async () => { await dc(() => { window.detailcraft.model.undo(); }); await settle(); };
  const steps = () => dc(() => window.detailcraft.model.undoStack.length);
  const pick = async (id) => { await dc((i) => { window.detailcraft.setTool('select'); window.detailcraft.setSelection([{ kind: 'rc', id: i }]); }, id); await settle(400); };
  const el = (id) => dc((i) => JSON.parse(JSON.stringify(window.detailcraft.model.state.rc?.elements.find((e) => e.id === i) || null)), id);
  const all = () => dc(() => JSON.parse(JSON.stringify(window.detailcraft.model.state.rc?.elements || [])));
  const status = () => dc(() => document.querySelector('[data-status]')?.textContent.trim() || '');
  const tool = () => dc(() => window.detailcraft.tool);
  const drawn = () => dc(() => { const v = window.detailcraft.view; return { lines: v.preview?.length || 0, faces: v.previewFill?.quads?.length || 0, path: v.previewFill?.path?.length || 0 }; });
  const view = async (mode) => { await dc((m) => { window.detailcraft.setView(m); }, mode); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400); };
  /** The words of the app in the language of the page: the same module the page uses. */
  const t = (k, vars = {}) => dc(async ([q, v]) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)); return (await import(u)).t(q, v); }, [k, vars]);
  const says = async (m, k, vars = {}) => { const s = await status(), w = await t(k, vars); ok(w && w !== k && s.includes(w), m, 'the line reads "' + s + '", not "' + w + '"'); };
  const ribbon = /workspace=/.test(BASE), bar = () => dc(() => [...document.querySelectorAll('body *')].filter((n) => !n.childElementCount && n.offsetWidth && !n.matches('[data-status], .dc-note, option, script')).map((n) => n.textContent.trim()).filter((s) => s.length > 20).join(' | '));   // every text on the page but the status line and the notes of the panel
  const near = (a, b, d = 0.5) => Math.abs(a - b) <= d;

  await dc(() => { document.querySelectorAll('button').forEach((b) => { if (/^(Not now|No thanks|Ahora no|No, gracias)$/.test(b.textContent.trim())) b.click(); }); });
  const noCard = () => dc(() => { document.querySelector('[data-hint] button:has([class*=bi-x])')?.click(); });   // the card over an empty model takes the clicks
  await noCard();
  await settle();

  // ================ three clicks ================
  const near2 = (p, q, d = 0.6) => p.every((v, i) => near(v, q[i], d)), list = () => dc(() => window.detailcraft.schedule.rows.length), geo = (e) => { const c = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), h = Math.abs(e.rise); return { c, R: (c * c / 4 + h * h) / (2 * h) }; };
  const [X, Y] = await dc(() => ['x', 'y'].map((k) => window.detailcraft.model.state.grids[k].map((g) => g.at))), A = [X[0], Y[0], 0], B = [X[1], Y[0], 0], L = X[1] - X[0], M = [A[0] + L / 2, Y[0] + L / 5, 0];
  await view('3d'); await dc(() => { window.detailcraft.setTool('wall'); }); await settle(); ok(await set('dc-rcp-shape', 'arc'), 'the tool has a shape'); await says('it says what to click', 'gwall.how.arc');
  await hit(A); await says('the start, then the end', 'gwall.first'); await hit(B); await says('then a point of the arc', 'gwall.third'); ok(!(await all()).length, 'nothing is made yet');
  await over(M); ok((await drawn()).faces > 8, 'the curve is seen first', await drawn()); await shot('01-third.png'); await key('Backspace'); await says('Backspace takes the last click back', 'gwall.first'); await hit(B); await hit(M);
  let w = (await all())[0]; ok(!!w && near2(w.a, A) && near2(w.b, B) && near(w.rise, L / 5, L / 50), 'the third click makes it', w); const id = w.id;
  await key('Escape'); await dc(() => window.detailcraft.setTool('select')); await dc(() => window.detailcraft.view.fit()); await settle(600); await pick(id); await shot('02-made.png');

  // ================ radius, where it is measured ================
  const val = (i) => dc((q) => document.getElementById(q)?.value ?? null, i), openCurve = () => dc(() => { const d = document.querySelector('[data-rc-curve]'); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } return !!d; });
  ok(await openCurve(), 'its curve is in the panel'); await settle(); await shot('03-panel.png'); ok(await dc(() => !document.querySelector('[data-rc-peak]') && !document.querySelector('[data-rc-mesh]')), 'no higher point and no mesh for a curve');
  let n0 = await steps(); await set('dc-rc-arc-R', 5000); w = await el(id); ok(near(geo(w).R, 5000, 0.1) && await steps() === n0 + 1, 'a radius of 5000, one step', geo(w));
  await set('dc-rc-arc-at', 'outer'); ok(await val('dc-rc-arc-R') === String(5000 + w.t / 2) && await steps() === n0 + 1, 'at the outer face it reads more, and the wall is the same', await val('dc-rc-arc-R')); await set('dc-rc-arc-at', 'inner'); ok(await val('dc-rc-arc-R') === String(5000 - w.t / 2), 'at the inner face less');
  await set('dc-rc-arc-R', 6000); ok(near(geo(await el(id)).R, 6000 + w.t / 2, 0.1), 'typed at the inner face'); await set('dc-rc-arc-at', 'centre'); await set('dc-rc-arc-R', 5000);
  await set('dc-rc-arc-R', 20); ok(near(geo(await el(id)).R, 5000, 0.1) && !/gwall\.err/.test(await status()), 'a radius that cannot be is refused in words', await status()); await openCurve(); await shot('04-radius.png');

  // ================ a door ================
  w = await el(id); const mid = [(w.a[0] + w.b[0]) / 2, w.a[1] + w.rise - w.t / 2, 1000];
  await dc((q) => { const D = window.detailcraft; D.setTool('opening'); }, 0); await settle(); await hit(mid); w = await el(id); ok(w.open?.length === 1 && w.open[0].w === 900, 'a door by a click on the curve', w.open); await shot('05-door.png'); await dc(() => window.detailcraft.setTool('select')); await pick(id);
  await openCurve(); await set('dc-rc-arc-width', 'inner'); const shown = Number(await val('dc-rc-op0-w')); ok(shown < 900 && shown > 860, 'its width at the inner face is less', shown); await set('dc-rc-op0-w', 900); ok(near((await el(id)).open[0].w, 900 * 5000 / (5000 - w.t / 2), 0.2), '900 there is more at the center line', (await el(id)).open[0].w); await set('dc-rc-arc-width', 'centre');

  // ================ grips ================
  await view('plan'); await pick(id); w = await el(id); n0 = await steps(); const top = [(w.a[0] + w.b[0]) / 2, w.a[1] + w.rise, 0];
  const said = await drag(top, [top[0], top[1] + 400, 0], async () => { await shot('06-grip.png'); return status(); }); let v = await el(id); ok(v.rise > w.rise + 100 && await steps() === n0 + 1, 'the middle of the arc is dragged: more curve, one step', [w.rise, v.rise, said]); ok(Math.abs(geo(v).R / 10 - Math.round(geo(v).R / 10)) < 0.01, 'the radius in whole centimeters', geo(v).R); await undo(); ok(near((await el(id)).rise, w.rise, 0.001), 'undo'); await pick(id); await shot('07-plan.png');

  // ================ copy, turn, mirror, divide ================
  const go = async (q) => { await dc((s) => { const f = document.querySelector(s); for (let d = f?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; }, q); await press(q + ' button[type="submit"]'); await settle(500); }, keep = (on) => dc((v) => { const b = document.getElementById('dc-xf-copy'); if (b.checked !== v) b.click(); }, on), fields = async (o) => { for (const [k, x] of Object.entries(o)) await set(k, x); };
  await view('3d'); await pick(id); await keep(true); await fields({ 'dc-xfoff0': '0', 'dc-xfoff1': '6000', 'dc-xfoff2': '0' }); const marks0 = await list(); await go('[data-xf-move]'); let W = await all(); ok(W.length === 2 && near(W[1].rise, w.rise, 0.001) && near(W[1].a[1], w.a[1] + 6000), 'a copy keeps the curve', W.length); ok(await list() === marks0, 'and its bars have the same marks', [marks0, await list()]);
  const two = W[1].id; await pick(two); await keep(false); await set('dc-xfdeg', '30'); await go('[data-xf-rotate]'); v = await el(two); ok(near(v.rise, w.rise, 0.01) && Math.abs(v.b[1] - v.a[1]) > 100, 'turned 30 degrees', v); ok(await list() === marks0, 'the same marks');
  await pick(two); await keep(false); await go('[data-xf-mirror]'); v = await el(two); ok(near(v.rise, -w.rise, 0.01), 'mirrored: it curves to the other side', v); await dc(() => window.detailcraft.view.fit()); await settle(600); await shot('08-copies.png');
  await pick(two); await dc(() => window.detailcraft.act('split')); await settle(); await view('plan'); { const q = await dc((i) => { const e = window.detailcraft.model.state.rc.elements.find((x) => x.id === i); return e; }, two), { R } = geo(q), dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], c = Math.hypot(dx, dy), sg = Math.sign(q.rise), h = R - Math.abs(q.rise), C = [(q.a[0] + q.b[0]) / 2 + dy / c * sg * h, (q.a[1] + q.b[1]) / 2 - dx / c * sg * h], half = Math.asin(c / 2 / R), a0 = Math.atan2(q.a[1] - C[1], q.a[0] - C[0]), s = 0.16 * 2 * half * -sg, P = [C[0] + R * Math.cos(a0 + s), C[1] + R * Math.sin(a0 + s), 0];
    await hit(P); W = await all(); ok(W.length === 3, 'divided by a click on the curve', await status()); if (W.length === 3) { const parts = [W[1], W[2]]; ok(parts.every((x) => near(geo(x).R, R, 1)), 'both parts keep the radius', parts.map((x) => geo(x).R)); } await shot('09-divided.png'); }

  // ================ what does not fit a curve ================
  await view('3d'); await pick(id); n0 = await steps(); await dc(() => window.detailcraft.act('trim')); await settle(); await says('cutting its top to a beam is refused', 'rc.draw.err.arc-trim'); ok(await steps() === n0, 'and nothing changes'); await dc(() => window.detailcraft.setTool('select'));

  // ================ a bar by hand, caught at the curve ================
  await dc(() => window.detailcraft.setTool('bar')); await settle(); w = await el(id); for (const q of [[w.a[0], w.a[1], 0], [(w.a[0] + w.b[0]) / 2, w.a[1] + w.rise, w.z1], [(w.a[0] + w.b[0]) / 2 + 1500, w.a[1] + w.rise - 300, 2000]]) await over(q); ok(!problems.length, 'the bar tool goes over the curve', problems[0]); await key('Escape'); await dc(() => window.detailcraft.setTool('select'));

  // ================ radius and angle: the clicks that say a way or a side are caught nowhere ================
  for (const mode of ['3d', 'plan']) {
    await view(mode); const had = (await all()).length; await dc(() => window.detailcraft.setTool('wall')); await settle(); await set('dc-rcp-shape', 'arc'); await set('dc-rcp-R', ''); ok(await dc(() => document.getElementById('dc-rcp-angle')?.disabled === true), mode + ': the angle is there, off without a radius'); await set('dc-rcp-R', 4000); await set('dc-rcp-angle', 60); ok(await dc(() => !document.getElementById('dc-rcp-angle').disabled), mode + ': and on with one');
    await hit(A); await hit([A[0] + 2137, A[1] + 1311, 0]); await hit([A[0] + 463, A[1] + 2291, 0]); const now = await all(), g = now.at(-1); ok(now.length === had + 1 && near(geo(g).R, 4000, 0.1) && near(geo(g).c, 4000, 0.1), mode + ': two free clicks make a wall of 60 degrees', [now.length - had, await status()]);
    await hit([g.b[0] + 1777, g.b[1] + 1413, 0]); ok((await all()).length === had + 2, mode + ': one more goes on from it', await status()); await key('Escape'); await key('Escape'); await undo(); await undo(); ok((await all()).length === had, mode + ': undone');
  }
  await dc(() => window.detailcraft.setTool('wall')); await set('dc-rcp-R', ''); await dc(() => window.detailcraft.setTool('select')); await view('3d');

  // ================ its sheet ================
  await pick(id); await dc(() => window.detailcraft.act('rc-sheets')); ok(await until(() => !!document.querySelector('dialog[data-rc-sheets][open] [data-rc-canvas]')), 'its drawing opens'); await settle(1500); await shot('10-sheet.png');
  const ink = await dc(() => { const c = document.querySelector('[data-rc-canvas]'), q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let j = 0; j < q.length; j += 4) if (q[j] < 128) m++; return m; }); ok(ink > 2000, 'and is drawn', ink); await press('[data-rc-close]');

  // ================ IFC out and back ================
  const files = path.join(profile, 'saved'); fs.mkdirSync(files, { recursive: true }); await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: files }); const before = (await all()).map(({ id: i, ...x }) => x);
  await dc(() => { delete window.showSaveFilePicker; void window.detailcraft.act('ifc'); }); let ifc = ''; for (let i = 0; i < 80 && !ifc; i++) { await wait(250); const got = fs.readdirSync(files).find((x) => /\.ifc$/i.test(x)); if (got) ifc = fs.readFileSync(path.join(files, got), 'utf8'); else if (i === 8) await dc(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); (d?.querySelector('[data-key="ok"]') || d?.querySelector('.btn-plot'))?.click(); }); }
  ok(/IFCREINFORCINGBAR/.test(ifc) && /IFCINDEXEDPOLYCURVE|IFCARCINDEX|IFCTRIMMEDCURVE/.test(ifc), 'the model is saved as IFC, with its arcs', ifc.length);
  if (ifc) {
    await dc((txt) => { const dt = new DataTransfer(); dt.items.add(new File([txt], 'curved.ifc')); document.querySelector('[data-status]').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); }, ifc);
    for (let i = 0; i < 80; i++) { await wait(300); if (await dc(() => !!document.querySelector('[data-import-report]'))) break; await dc(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d && !d.querySelector('[data-import-report]')) (d.querySelector('[data-key="discard"]') || d.querySelector('[data-key="ok"]') || d.querySelector('[data-key="yes"]'))?.click(); }); }
    ok(await dc(() => !!document.querySelector('[data-import-report]')), 'the file is opened', await status()); await shot('11-import.png'); await press('dialog[open] [data-key="ok"]'); await dc(() => window.detailcraft.view.fit()); await settle(900);
    const back = (await all()).map(({ id: i, ...x }) => x); ok(back.length === before.length && back.every((x, i) => x.kind === 'wall' && near2(x.a, before[i].a, 0.01) && near(x.rise, before[i].rise, 0.01) && x.open.length === before[i].open.length), 'the walls are back with their curves and the door', back.map((x) => [x.rise, x.open?.length])); ok(await list() > 0, 'and with their bars'); await shot('12-back.png');
  }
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
