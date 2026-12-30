#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-rc-shape.mjs: concrete walls with a sloped top and slabs by points in the real app, with the pointer, the keys and touch as a person uses them (rc-place-ui.js, rc-ui.js): the grips at the top of a
 * wall, Esc, heights that are typed, the higher point, openings under a slope, dividing at the higher point, trimming to steel, to concrete and to a level, a slab by points with clicks, keys, typed points and
 * buttons, its table of corners, a phone, where the line that says what goes on is shown over the view, the marks of the bars and the sheet. What the status line says is compared with the words of the language the page is in, so it runs in any of them.
 *
 *   node tools/detailcraft-test/browser-rc-shape.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-rc-shape-'));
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

  // ================ the top of a wall ================
  const wall = await dc(() => { const D = window.detailcraft; let id; D.model.change('wall', (tx) => { id = tx.addRc({ kind: 'wall', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 200 }); }); D.setView('3d'); D.view.fit(); return id; });
  await settle(900); await pick(wall); const level0 = await dc(() => window.detailcraft.schedule.rows.length);
  let s0 = await steps();
  const while1 = await drag([6000, 0, 3000], [6000, 0, 4000], async () => { await shot('01-drag.png'); return { said: await status(), top: (await el(wall)).tops || null }; });
  let e = await el(wall);
  ok(while1.top === null && while1.said.includes(await t('rc.draw.top.end')), 'while the grip at the end is dragged the heights show and the model waits', while1);
  ok(e.tops?.length === 2 && e.tops[0] === 3000 && near(e.tops[1], 4000) && near(e.z1, 4000), 'the end of the top is dragged from 3000 to 4000', e.tops);
  ok(await steps() === s0 + 1, 'letting go is one undo step');
  await says('the status line gives both heights', 'rc.draw.top.done', { a: '3000', b: '4000' });

  const marks = await dc((id) => { const D = window.detailcraft, it = D.rcBuild.items.find((i) => (i.el || i.e || i).id === id) || D.rcBuild.items[0], g = it.res.groups; return { kinds: new Set(g.map((q) => q.bar + ' ' + q.length + ' ' + q.role)).size, up: new Set(g.filter((q) => q.role === 'v').map((q) => q.length)).size, slope: g.filter((q) => q.role === 'slope').reduce((a, q) => a + q.count, 0), rows: D.schedule.rows.length, roles: [...new Set(g.map((q) => q.role))] }; }, wall);
  ok(marks.slope === 2 && marks.rows > 20, 'each length of bar has its own mark (' + marks.rows + ' rows in the list, ' + level0 + ' when it was level), and a bar runs along the slope on each face', marks);

  s0 = await steps();
  await drag([0, 0, 3000], [0, 0, 2000], () => key('Escape'));
  e = await el(wall);
  ok(e.tops[0] === 3000 && await steps() === s0, 'Esc while dragging puts the top back, with no undo step', e.tops);
  await says('and says that nothing moved', 'drag.cancel');
  await drag([0, 0, 3000], [0, 0, 2000], () => dc((id) => { window.detailcraft.model.change('by another', (tx) => tx.updateRc(id, { tops: [2800, 4000] })); }, wall));
  e = await el(wall);
  ok(e.tops[0] === 2800, 'a top that was changed meanwhile is not written over', e.tops);
  await says('and says so', 'drag.cancel');
  await undo(); await undo();
  e = await el(wall);
  ok(!e.tops && e.z1 === 3000, 'undone: a level wall again, with no trace of a slope', e.tops);
  await pick(wall); const taken = await drag([0, 0, 3000], [0, 0, 2000], async () => { await dc((id) => { window.detailcraft.model.change('by another', (tx) => tx.removeRc([id])); }, wall); await settle(); return status(); });
  ok(taken.includes(await t('rc.err.gone')) && !(await el(wall)), 'a wall taken out while its top is held: said at once', taken); await says('and still said when it is let go', 'rc.err.gone'); await undo();
  await pick(wall); ok(await dc(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (/^(null|undefined|NaN)$/.test(w.currentNode.data.trim()) && w.currentNode.parentElement.tagName !== 'SCRIPT') return false; return true; }), 'a wall with no opening: nothing stands in the panel for the table that is not there');

  await pick(wall);
  await set('dc-rc-top-start', 2500); e = await el(wall);
  ok(e.tops?.[0] === 2500 && e.tops[1] === 3000, 'the height at the start is typed', e.tops);
  await set('dc-rc-top-start', 100);
  ok((await el(wall)).tops[0] === 2500 && await dc(() => document.getElementById('dc-rc-top-start').value) === '2500', 'a height of 100 mm is refused and the field goes back');
  await says('in words', 'rc.draw.err.top-low', { min: '300' });
  await set('dc-rc-top-start', 3000); e = await el(wall);
  ok(!e.tops && e.z1 === 3000, 'two equal heights are a level wall', [e.tops, e.z1]);

  // the higher point
  ok(await press('[data-rc-peak="add"]') && (await el(wall)).tops?.length === 4, 'Add a higher point');
  let tops = (await el(wall)).tops;
  await drag([tops[2], 0, tops[3]], [2000, 0, 4600], () => shot('02-peak.png')); tops = (await el(wall)).tops;
  ok(tops[0] === 3000 && tops[1] === 3000 && near(tops[2], 2000, 10) && near(tops[3], 4600, 10), 'its grip goes along the wall and up', tops);
  await set('dc-rc-top-at', 2500); await set('dc-rc-top-peak', 4500); tops = (await el(wall)).tops;
  ok(tops[2] === 2500 && tops[3] === 4500, 'its place and its height are typed', tops);
  await says('the line gives the three heights', 'rc.draw.top.done-peak', { a: '3000', b: '3000', p: '4500' });
  await set('dc-rc-top-peak', 2900); ok((await el(wall)).tops[3] === 4500, 'a higher point under the line between the ends is refused');
  await says('in words', 'rc.draw.err.peak-low');

  // openings under the slope
  await dc((id) => { window.detailcraft.model.change('opening', (tx) => tx.updateRc(id, { open: [{ at: 500, sill: 900, w: 900, h: 1200 }] })); }, wall); await pick(wall);
  await drag([950, 0, 1500], [950, 0, 3600]); let o = (await el(wall)).open[0];
  const roof = (u) => 3000 + 1500 * u / 2500;
  ok(o.sill > 1200 && o.sill + o.h < roof(o.at), 'an opening dragged up stops under the slope', o);
  await drag([0, 0, 3000], [0, 0, 1500]);
  ok((await el(wall)).tops[0] === 3000, 'a slope that would cut the opening is refused');
  await says('with its number', 'rc.draw.err.slope-open', { n: '1' });
  await undo(); await undo();

  // dividing at the higher point
  await pick(wall); await press('[data-rc-cut]'); await over([2520, 0, 1500]); await shot('03-divide.png'); await hit([2520, 0, 1500]);
  let two = (await all()).filter((q) => q.kind === 'wall');
  ok(two.length === 2 && near(two[0].b[0], 2500) && String(two[0].tops) === '3000,4500' && String(two[1].tops) === '4500,3000', 'the cut catches the higher point: two walls with one slope each, that meet at 4500', two.map((q) => [q.a, q.b, q.tops]));
  await undo(); ok((await all()).length === 1 && (await el(wall)).tops.length === 4, 'one undo joins them again');
  await pick(wall); await press('[data-rc-peak="remove"]'); ok(!(await el(wall)).tops, 'Remove the higher point: level again');

  // what a sloped wall cannot have
  await dc((id) => { window.detailcraft.model.change('lap', (tx) => tx.updateRc(id, { top: 'splice' })); }, wall); await pick(wall); await press('[data-rc-peak="add"]');
  ok(!(await el(wall)).tops, 'a wall whose bars go on into the wall above gets no slope'); await says('and is told what to choose', 'rc.draw.err.slope-splice');
  ok(await dc(() => !document.getElementById('dc-rc-top-end')) && await set('dc-rc-height', 3500), 'it has one height'); ok(await dc(() => { const n = [...document.querySelectorAll('[id^="dc-rc"]')].map((x) => x.id); return new Set(n).size === n.length; }), 'and no two fields of the panel have the same id'); e = await el(wall); ok(!e.tops && e.z1 === 3500, 'which is typed', [e.tops, e.z1]); await undo(); await pick(wall); await drag([6000, 0, 3000], [6000, 0, 3500]); e = await el(wall); ok(!e.tops && near(e.z1, 3500, 10), 'or dragged at either corner', [e.tops, e.z1]); await undo(); await undo();

  // touch, and the views
  const topGrips = () => dc(() => window.detailcraft.view.cornerGrips.list().filter((g) => /^t/.test(g.part)).length); await pick(wall); ok(await topGrips() === 2, 'a level wall has a grip at each top corner');
  { const [x, y] = await spot([6000, 0, 3000]), [u, v] = await spot([6000, 0, 3500]); await pick(wall); await finger('touchStart', [{ x: x + 10, y }]); await wait(60); for (let i = 1; i <= 6; i++) { await finger('touchMove', [{ x: x + 10 + (u - x - 10) * i / 6, y: y + (v - y) * i / 6 }]); await wait(30); } await finger('touchEnd', []); await settle(500); }
  e = await el(wall); ok(near(e.tops?.[1] || 0, 3500, 30), 'the top is dragged with a finger', e.tops || e.z1); if (e.tops) await undo();
  await view('elevation'); await pick(wall); await drag([6000, 0, 3000], [6000, 0, 3500]); e = await el(wall); ok(near(e.tops?.[1] || 0, 3500, 10), 'and in an elevation', e.tops || e.z1); if (e.tops) await undo();
  await view('plan'); await pick(wall); ok(await topGrips() === 0, 'in plan the top has no grips');

  // ================ trimming to a beam or a plane ================
  await view('3d');
  const st = await dc((id) => {
    const D = window.detailcraft, r = {}; D.model.change('beams', (tx) => {
      const S = (a, b) => tx.addMember({ type: 'beam', profile: 'W12X26', material: 'A992', position: 'middle', rotation: 0, start: a, end: b });
      tx.updateRc(id, { tops: [2400, 2400] }); r.left = S([0, 0, 3000], [3000, 0, 4000]); r.right = S([3000, 0, 4000], [6000, 0, 3000]); r.cross = S([3000, -2500, 5600], [3000, 2500, 5600]);
      r.low = tx.addRc({ kind: 'wall', a: [0, 2500], b: [6000, 2500], z0: 0, z1: 2000, t: 200 }); r.beam = tx.addRc({ kind: 'beam', a: [0, 2500, 3000], b: [6000, 2500, 3600], w: 300, h: 400 });
    }); D.view.fit(); return r;
  }, wall);
  await settle(900); await pick(wall);
  ok(await press('[data-rc-trim]') && await tool() === 'walltrim', 'Trim to a beam or plane, from the properties of the wall');
  await over([1500, 0, 3500]); ok((await drawn()).lines > 0 && (await el(wall)).z1 === 2400, 'over a beam the new outline shows and the model waits', await drawn()); await shot('04-trim.png');
  await hit([3000, -2000, 5600]); ok((await el(wall)).z1 === 2400 && await tool() === 'walltrim', 'a beam that crosses the wall is refused'); await says('in words', 'rc.draw.err.trim-cross');
  await key('Escape'); ok(await tool() === 'select' && (await el(wall)).z1 === 2400, 'Esc leaves the tool, nothing changed');
  await dc(() => { window.detailcraft.act('trim'); }); await settle(); ok(await tool() === 'walltrim', 'the Trim command with one wall selected starts it too');
  s0 = await steps(); await hit([1500, 0, 3500]); tops = (await el(wall)).tops;
  const half = 12.2 * 25.4 / 2 / Math.cos(Math.atan(1 / 3));   // half the depth of a W12x26, measured upright under a slope of 1 in 3
  ok(tops?.length === 2 && near((tops[1] - tops[0]) / 6000, 1 / 3, 0.001) && near(tops[0], 3000 - half, 40) && tops[0] < 3000 - half + 1, 'one click: the top follows the underside of the steel beam', tops);
  ok(await steps() === s0 + 1, 'in one undo step'); await says('it says that the wall does not follow the beam', 'rc.draw.trim.fixed'); await undo();
  await pick(wall); await press('[data-rc-trim]');
  for (const v of ['3000', '-200', '']) { await set('dc-rcp-gap', v); await hit([1500, 0, 3500]); ok(!(await el(wall)).tops && await tool() === 'walltrim', 'with a gap of "' + v + '" nothing is trimmed'); await says('and it says what a gap can be', 'app.num.range', { min: '0', max: '1000' }); }
  await set('dc-rcp-gap', 20); await set('dc-rcp-slopes', '2'); await hit([1500, 0, 3500]);
  ok(!(await el(wall)).tops, 'two slopes: the first beam changes nothing yet'); await says('and the other one is asked for', 'rc.draw.trim.second'); if (ribbon) ok((await bar()).includes(await t('rc.draw.trim.second')), 'also in the bar under the ribbon', await bar());
  await hit([4500, 0, 3500]); tops = (await el(wall)).tops; await shot('05-gable.png');
  ok(tops?.length === 4 && near(tops[2], 3000, 1) && near(tops[0], tops[1], 1) && near(tops[3] - tops[0], 1000, 2) && near(tops[0], 3000 - half - 20 / Math.cos(Math.atan(1 / 3)), 40), 'the second one gives a gable, with the gap under both', tops); await undo();
  await pick(wall); await press('[data-rc-trim]'); await hit([1500, 0, 3500]); ok(await press('[data-rc-trim-cancel]') && await tool() === 'select' && !(await el(wall)).tops, 'Cancel leaves the tool, also with the first beam in hand'); await says('and says so', 'edit.pick.cancel');
  await pick(wall); await press('[data-rc-trim]'); await set('dc-rcp-slopes', '1'); await set('dc-rcp-gap', 0);
  const level = await dc(() => { const l = [...window.detailcraft.model.state.levels].sort((a, b) => a.z - b.z).find((q) => q.z >= 1000); return l; });
  await set('dc-rcp-plane', 'l:' + level.name); ok(await press('[data-rc-trim-use]') && !(await el(wall)).tops && (await el(wall)).z1 === level.z, 'a level as the plane: the wall goes up to it', await el(wall)); await undo();
  await pick(st.low); await press('[data-rc-trim]'); await tap([3000, 2350, 3100]);
  ok((await el(st.low)).z1 === 2000, 'by touch the first tap only shows it'); await says('and asks for another', 'rc.draw.trim.again');
  await tap([3000, 2350, 3100]); tops = (await el(st.low)).tops;
  ok(near(tops?.[0] ?? 0, 2600 - 0, 25) && near(tops?.[1] ?? 0, 3200, 25), 'the second tap trims it to the underside of the concrete beam', tops); await undo();
  await pick(wall); await press('[data-rc-trim]'); await set('dc-rcp-slopes', '2'); await hit([1500, 0, 3500]);
  await dc((i) => { window.detailcraft.model.change('by another', (tx) => tx.removeMembers([i])); }, st.left); await settle();
  ok(await tool() === 'walltrim', 'the first of two beams is taken out meanwhile: the tool stays'); await says('and asks for a beam again', 'app.tool.how.walltrim');
  await dc((i) => { window.detailcraft.model.change('by another', (tx) => tx.removeRc([i])); }, wall); await settle();
  ok(await tool() === 'select', 'the wall itself is taken out: the tool ends'); await says('and says so', 'rc.err.gone'); await undo(); await undo();
  await dc((ids) => { window.detailcraft.model.change('clear', (tx) => { tx.removeMembers([ids.left, ids.right, ids.cross]); tx.removeRc([ids.wall, ids.low, ids.beam]); }); }, { ...st, wall });

  // ================ a slab by points ================
  await noCard();
  await dc(() => { window.detailcraft.setView('plan'); const v = document.querySelector('[data-vlevel]'); v.value = v.options[1].value; v.dispatchEvent(new Event('change', { bubbles: true })); }); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400);
  const Z = await dc(() => window.detailcraft.view.modeOpts.level.z), P = [[500, 500], [5500, 500], [5500, 2500], [2500, 2500], [2500, 5500], [500, 5500]].map((p) => [...p, Z]);
  const slabs = async () => (await all()).filter((q) => q.kind === 'slab');
  await dc(() => { window.detailcraft.setTool('slab'); }); await settle(); await dc(() => { const i = document.getElementById('dc-snap-any'); if (i && !i.checked) i.click(); });
  ok(await dc(() => document.getElementById('dc-rcp-shape').value) === 'rect', 'the Slab tool starts with a rectangle'); await set('dc-rcp-shape', 'points'); await blur(); await says('by points it says how', 'rc.draw.how.points'); if (ribbon) ok((await bar()).includes(await t('rc.draw.how.points')), 'also in the bar under the ribbon', await bar());
  for (const p of P.slice(0, 3)) await hit(p); await over(P[3]);
  let d = await drawn(); ok(d.path === 4 && d.lines === 1, 'the sides are drawn, and one that closes it', d); await shot('06-points.png');
  await hit(P[3]); await hit(P[4]); await hit([1500, -300, Z]); d = await drawn(); ok(d.path === 6 && d.faces === 0, 'a side that crosses another is refused: the five corners stay, with a line to the pointer and nothing filled', d); await says('in words', 'rc.draw.err.crosses');
  await blur(); await key('Backspace'); ok((await drawn()).path === 4 && (await slabs()).length === 0, 'Backspace takes the last corner off'); await hit(P[4]); await hit(P[5]);
  s0 = await steps(); await hit([505, 503, Z]); let S = await slabs();
  ok(S.length === 1 && S[0].outline?.length === 6 && S[0].L === 5000 && S[0].B === 5000 && S[0].z === Z && await steps() === s0 + 1, 'the first corner again makes the slab: an L of six corners, in one undo step', S); await shot('07-slab.png'); await undo();
  await hit(P[0]); await hit(P[1]); await blur(); await key('Enter'); ok((await slabs()).length === 0 && (await drawn()).path === 2, 'Enter with two corners makes nothing'); await says('and says why', 'rc.draw.err.few');
  await hit(P[2]); await hit([500, 2500, Z]); await blur(); await key('Enter'); S = await slabs(); ok(S.length === 1 && !S[0].outline && S[0].L === 5000 && S[0].B === 2000, 'Enter with four square corners makes a plain rectangular slab', S); await undo();
  await hit(P[0]); await hit(P[1]); await key('Escape'); ok((await drawn()).path === 0 && await tool() === 'slab' && (await slabs()).length === 0, 'Esc drops the drawing and keeps the tool'); await says('and says so', 'edit.pick.cancel');
  await typed('1000, 1000'); await typed('@4000, 0'); await typed('@0, 30'); await says('a side of 30 mm is refused', 'rc.draw.err.edge', { min: '50' });
  await typed('@0, 3000'); await typed('@-2000, 1000'); await typed(''); S = await slabs(); ok(S.length === 1 && S[0].outline?.length === 4 && S[0].L === 4000 && S[0].B === 4000, 'typed points measured from the last corner, finished by Enter in the empty box', S); await undo();
  await blur(); for (const p of P.slice(0, 4)) await hit(p); await press('[data-rc-drop-last]'); ok((await drawn()).path === 3, 'the button Remove the last corner'); await hit(P[3]); await press('[data-rc-finish]'); ok((await slabs())[0]?.outline?.length === 4, 'the button Finish the slab', await slabs()); await undo();
  await set('dc-rcp-shape', 'rect'); await blur(); await hit(P[0]); await hit([5500, 5500, Z]); S = await slabs(); ok(S.length === 1 && !S[0].outline && S[0].L === 5000 && S[0].B === 5000, 'a rectangle is drawn with two clicks as before', S); await undo(); await set('dc-rcp-shape', 'points'); await blur();

  await view('3d'); { const [X, Y] = await dc(() => ['x', 'y'].map((k) => window.detailcraft.model.state.grids[k].map((g) => g.at))), q = [[X[0], Y[0], Z], [X[1], Y[0], Z], [X[1], Y[1], 0]];
    for (const p of q) await hit(p); await hit(q[0]); S = await slabs(); ok(S.length === 1 && S[0].outline?.length === 3 && S[0].z === Z, 'in 3D all corners take the height of the first, a point of another level too', S); await undo();
    for (const p of [q[0], q[1], [X[1], Y[1], Z]]) await tap(p); await tap(q[0], 8); S = await slabs(); ok(S.length === 1 && S[0].outline?.length === 3, 'with a finger, closed near the first corner', S); await undo(); }
  await view('elevation'); await hit(await dc(() => { const v = window.detailcraft.view, Q = v.modeOpts.plane; return v.nodeList.find((m) => Math.abs(Q.n.reduce((s, c, i) => s + c * (m.p[i] - Q.o[i]), 0)) < 1).p; })); ok((await slabs()).length === 0, 'not in an elevation'); await says('and says so', 'rc.draw.err.elev');

  // the table of its corners
  await view('3d');
  const slab = await dc((z) => { let id; window.detailcraft.model.change('slab', (tx) => { id = tx.addRc({ kind: 'slab', x: 3000, y: 3000, z, t: 200, open: [{ x: -1500, y: 0, w: 600, h: 600 }], outline: [[-3000, -3000], [3000, -3000], [3000, -500], [0, -500], [0, 3000], [-3000, 3000]] }); }); return id; }, Z);
  await pick(slab); const rows = () => dc(() => [...document.querySelectorAll('[data-rc-corner]')].map((r) => [...r.querySelectorAll('input')].map((i) => Number(i.value))));
  ok(String((await rows())[2]) === '6000,2500' && (await rows()).length === 6, 'the corners are listed where they are in the model', await rows()); await shot('08-corners.png');
  ok(await dc(() => ['L', 'B'].every((k) => document.getElementById('dc-rc-' + k)?.tagName === 'SPAN') && !document.querySelector('[data-rc-mesh]')), 'its length and width are shown only, and it is offered no mesh');
  await set('dc-rc-co-1-x', 7000); e = await el(slab); ok(e.x === 3000 && e.y === 3000 && e.L === 7000 && String(e.outline[1]) === '4000,-3000' && e.open[0].x === -1500, 'a corner is moved: the others and the opening stay', e); await undo(); await pick(slab);
  await press('[data-rc-corner="0"] [data-rc-corner-add]'); ok((await rows()).length === 7 && (await el(slab)).outline.length === 6, 'a new corner starts halfway along the side, and waits'); await set('dc-rc-co-new-y', -800); ok((await el(slab)).outline.length === 7, 'typed off the line it goes in', await el(slab)); await undo(); await pick(slab);
  await set('dc-rc-co-2-x', 7000); await pick(slab); await press('[data-rc-corner="1"] [data-rc-corner-add]'); await set('dc-rc-co-new-y', 0); e = await el(slab); ok(e.outline.length === 6 && String(e.outline[1]) === '3500,-3000' && String(e.outline[2]) === '4000,-500', 'one that puts the corner beside it in line takes its place', e.outline); await undo(); await undo(); await pick(slab);
  await press('[data-rc-corner="3"] [data-rc-corner-remove]'); ok((await el(slab)).outline.length === 5, 'Remove takes one out'); await undo(); await pick(slab);
  await set('dc-rc-co-0-x', 6500); ok((await el(slab)).outline[0][0] === -3000, 'a corner that would make the sides cross is refused', (await el(slab)).outline); await says('in words', 'rc.draw.err.crosses');
  await set('dc-rc-co-3-x', 1500); ok((await el(slab)).outline[3][0] === 0, 'a corner that would cut the opening is refused', (await el(slab)).outline); await says('in words', 'rc.err.opening-fit');

  // ================ a phone ================
  { const low = await dc(() => { let id; window.detailcraft.model.change('low', (tx) => { id = tx.addRc({ kind: 'wall', a: [0, 2500], b: [6000, 2500], z0: 0, z1: 2000, t: 200 }); tx.addRc({ kind: 'beam', a: [0, 2500, 3000], b: [6000, 2500, 3600], w: 300, h: 400 }); tx.removeRc(tx.s.rc.elements.filter((x) => x.kind === 'slab').map((x) => x.id)); }); return id; });
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200); await view('3d'); await pick(low);
    const seen = () => dc(() => { const s = document.querySelector('[data-status]'), r = s.getBoundingClientRect(), c = window.detailcraft.view.canvas.getBoundingClientRect(); s.style.pointerEvents = 'auto'; const there = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === s; s.style.pointerEvents = ''; return { on: there && r.width > 200 && r.height > 10 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, view: Math.round(c.height), said: s.textContent }; });
    const before = await seen(); await dc(() => { window.detailcraft.act('trim'); }); await settle(); await set('dc-rcp-slopes', '1'); await tap([3000, 2350, 3100]); const now = await seen(); await shot('10-phone.png'); ok(now.on && now.view === before.view, 'the first tap on the beam: what it says is on the screen, and the view keeps its size', [before, now]); await says('it asks for the second', 'rc.draw.trim.again');
    await tap([3000, 2350, 3100]); ok((await el(low)).tops && (await seen()).on, 'the second one trims, and that is read too', await seen()); await dc(() => { window.detailcraft.act('select-none'); window.detailcraft.setTool('column'); }); await settle(); ok(!(await seen()).on, 'the line of any other tool stays where it was: put away', await seen());
    await send('Emulation.setTouchEmulationEnabled', { enabled: false }); await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false }); await dc(() => { window.detailcraft.setTool('select'); }); await settle(1000); await undo(); await undo(); }

  // ================ the sheet ================
  await dc(() => { let id; const D = window.detailcraft; D.model.change('gable', (tx) => { id = tx.addRc({ kind: 'wall', a: [0, 9000], b: [6000, 9000], z0: 0, z1: 4500, t: 200, tops: [3000, 3000, 3000, 4500] }); }); D.setSelection([{ kind: 'rc', id }]); D.act('rc-sheets'); });
  ok(await until(() => !!document.querySelector('dialog[data-rc-sheets][open] [data-rc-canvas]')), 'the reinforcement drawings open'); await settle(1200);
  const inks = []; for (const i of [0, 1]) { await dc((k) => { const p = document.querySelector('[data-rc-sheet-pick]'); p.value = p.options[k].value; p.dispatchEvent(new Event('change', { bubbles: true })); }, i); await settle(900); await shot('09-sheet-' + (i + 1) + '.png'); inks.push(await dc(() => { const c = document.querySelector('[data-rc-canvas]'), q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let m = 0; for (let j = 0; j < q.length; j += 4) if (q[j] < 128) m++; return m; })); }
  ok(inks.every((v) => v > 2000), 'the sheets of the slab by points and of the wall with two slopes are drawn', inks);
  const files = path.join(profile, 'saved'); fs.mkdirSync(files, { recursive: true }); await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: files });
  await press('[data-rc-dxf-one]'); let dxf = ''; for (let i = 0; i < 40 && !dxf; i++) { await wait(250); const got = fs.readdirSync(files).find((x) => /\.dxf$/i.test(x)); if (got) dxf = fs.readFileSync(path.join(files, got), 'utf8'); }
  const range = await t('rc.sheet.range.marks', { first: '5W1', last: '5W11' }); ok(dxf.includes('ENTITIES') && dxf.includes(range), 'the sheet of the wall is saved as DXF, with its range of marks "' + range + '"', dxf.length);
  await press('[data-rc-close]');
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
