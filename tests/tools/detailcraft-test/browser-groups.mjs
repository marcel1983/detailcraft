#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-groups.mjs: named groups of steel and concrete in the real app as a person uses them (groups-ui.js): made with the keys and with the button, named, one click for all of a group and another for one
 * piece, with Alt at once, Shift, a window, hidden pieces, a connection, dragging, copies and arrays with names of their own, cutting, undo, the lists, the search box, and a phone by touch. The words are those of
 * the language of the page.
 *
 *   node tools/detailcraft-test/browser-groups.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
 *
 * --base: the page to open as it is, for example http://localhost:8123/ or http://localhost:8124/?workspace=pro-cad1. Without it: the lab, signed in through tools/shell-test/admin.php (run as root).
 * It speaks to the browser by itself (Node 22 or later), so no package has to be installed.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, or = null) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9581'));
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-groups-'));
const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--window-size=1500,950', '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  ...(BASE === LAB ? ['--no-sandbox', '--host-resolver-rules=MAP getcadcraft.com 127.0.0.1'] : []), 'about:blank'], { stdio: 'ignore' });
const problems = [];

try {
  // ---- the browser: one page, told what to do by its own protocol ----
  let target = null;
  for (let i = 0; i < 60 && !target; i++) { await wait(300); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch { /* it is still starting */ } }
  if (!target) throw new Error('the browser did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(); let sent = 0;
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { waiting.get(d.id)(d.result || { error: d.error }); waiting.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') problems.push('pageerror: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') { const s = d.params.args.map((a) => a.value || a.description).join(' '); if (!/favicon|Failed to load resource/.test(s)) problems.push('console: ' + s.slice(0, 300)); }
    else if (d.method === 'Page.javascriptDialogOpening') { problems.push('native dialog: ' + d.params.message); send('Page.handleJavaScriptDialog', { accept: false }); }
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++sent, r); ws.send(JSON.stringify({ id: sent, method, params })); });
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
  const KEYS = { Escape: 27, Enter: 13, Delete: 46 };
  const key = async (k) => { const e = { key: k, code: k, windowsVirtualKeyCode: KEYS[k] }; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...e, ...(k === 'Enter' ? { text: '\r' } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...e }); await settle(); };
  const set = async (id, v) => { const r = await dc(([i, w]) => { const e = document.getElementById(i); if (!e) return false; e.value = w; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })); return true; }, [id, String(v)]); await settle(); return r; };
  const press = async (q) => { const r = await dc((s) => { const b = document.querySelector(s); if (!b || b.disabled) return false; b.click(); return true; }, q); await settle(400); return r; };
  const undo = async () => { await dc(() => { window.detailcraft.model.undo(); }); await settle(); };
  const steps = () => dc(() => window.detailcraft.model.undoStack.length);
  const status = () => dc(() => document.querySelector('[data-status]')?.textContent.trim() || '');
  const view = async (mode) => { await dc((m) => { window.detailcraft.setView(m); }, mode); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400); };
  /** The words of the app in the language of the page: the same module the page uses. */
  const t = (k, vars = {}) => dc(async ([q, v]) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)); return (await import(u)).t(q, v); }, [k, vars]);
  const says = async (m, k, vars = {}) => { const s = await status(), w = await t(k, vars); ok(w && w !== k && s.includes(w), m, 'the line reads "' + s + '", not "' + w + '"'); };

  await dc(() => { document.querySelectorAll('button').forEach((b) => { if (/^(Not now|No thanks|Ahora no|No, gracias)$/.test(b.textContent.trim())) b.click(); }); });
  const noCard = () => dc(() => { document.querySelector('[data-hint] button:has([class*=bi-x])')?.click(); });   // the card over an empty model takes the clicks
  await noCard();
  await settle();

  // ================ what this test looks at ================
  const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !o.buttons ? 'none' : 'left', buttons: 0, clickCount: 1, ...o }), MOD = { alt: 1, ctrl: 2, shift: 8 };
  const combo = async (k, mods) => { const m = mods.reduce((n, w) => n + MOD[w], 0), e = { key: k, code: 'Key' + k.toUpperCase(), windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0), modifiers: m }; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...e }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...e }); await settle(500); };
  /** A place on the screen where the pointer takes this piece and nothing lies over the drawing. */
  const place = (ref) => dc((r) => {
    const D = window.detailcraft, v = D.view, s = D.model.state, c = v.canvas.getBoundingClientRect(), e = r.kind === 'rc' ? s.rc.elements.find((x) => x.id === r.id) : null, m = r.kind === 'member' ? D.model.member(r.id) : null, f = r.kind === 'footing' ? D.model.footing(r.id) : null, P = [];
    const mix = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
    for (let k = 0.08; k < 0.95; k += 0.04) for (const o of [[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]]) { const p = m ? mix(m.start, m.end, k) : e?.kind === 'column' ? [e.x, e.y, e.z0 + (e.z1 - e.z0) * k] : e?.kind === 'wall' ? [...mix(e.a, e.b, k), e.z0 + 900] : f ? [f.x + (k - 0.5) * f.L, f.y, f.top] : null; if (p) P.push([p[0] + o[0], p[1] + o[1], p[2]]); }
    for (const p of P) { const q = v.toScreen(p); if (q.behind) continue; const h = v.pickRef({ x: q.x, y: q.y, w: c.width, h: c.height })?.ref; if (h?.id === r.id && h.kind === r.kind && document.elementFromPoint(c.left + q.x, c.top + q.y) === v.canvas) return [c.left + q.x, c.top + q.y]; }
    return null;
  }, ref);
  const click = async (ref, ...mods) => { const p = await place(ref); if (!p) { ok(false, 'a place to click ' + ref.kind + ' ' + ref.id); return; } const modifiers = mods.reduce((n, w) => n + MOD[w], 0); await mouse('mouseMoved', ...p); await mouse('mousePressed', ...p, { buttons: 1, modifiers }); await mouse('mouseReleased', ...p, { modifiers }); await settle(450); };
  const chosen = () => dc(() => window.detailcraft.selected.map((r) => r.id).sort().join()), are = async (ids, m) => { const now = await chosen(); ok(now === [...ids].sort().join(), m, now + ' and not ' + [...ids].sort().join()); };
  const none = async () => { await dc(() => { document.activeElement?.blur(); window.detailcraft.setTool('select'); window.detailcraft.setSelection([]); }); await settle(200); }, select = async (refs) => { await dc((r) => { document.activeElement?.blur(); window.detailcraft.setTool('select'); window.detailcraft.setSelection(r); }, refs); await settle(400); };
  const all = () => dc(async () => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)); return (await import(new URL('groups.js', u).href)).groupsOf(window.detailcraft.model.state).map((g) => [g.name, g.refs.map((r) => r.id).sort().join()]); });
  const show3 = async () => { await dc(() => { const D = window.detailcraft; D.setView('3d'); D.view.fit(); }); await settle(900); };

  const id = await dc(() => { const D = window.detailcraft, o = {}; D.model.change('site', (tx) => {
    o.a = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); o.b = tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] }); o.c = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] });
    o.d = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 9000, 4000], end: [6000, 9000, 4000] }); o.j = tx.addConnection({ type: 'baseplate', column: o.a }); o.f = tx.addFooting({ x: 6000, y: 0, top: -50, L: 1500, B: 1500, H: 400 });
    o.r = tx.addRc({ kind: 'column', name: 'C-1', x: 10000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); o.w = tx.addRc({ kind: 'wall', name: 'M-1', a: [9000, 9000], b: [14000, 9000], z0: 0, z1: 3000 }); }); return o; });
  await show3();
  const ref = { a: ['member', id.a], b: ['member', id.b], c: ['member', id.c], d: ['member', id.d], f: ['footing', id.f], r: ['rc', id.r], w: ['rc', id.w], j: ['conn', id.j] }, R = (k) => ({ kind: ref[k][0], id: ref[k][1] }), S = (keys) => [...keys].map((k) => ref[k][1]), FRAME = 'abcfr'; let k, n;

  const spotOf = (p) => dc((q) => { const v = window.detailcraft.view, c = v.canvas.getBoundingClientRect(), s = v.toScreen(q); return [c.left + s.x, c.top + s.y]; }, p);

  // ================ making one ================
  await none(); await click(R('c')); await are(S('c'), 'without groups a click takes one piece'); ok(await dc(() => !document.querySelector('[data-group-block]')), 'and the panel says nothing of groups');
  await click(R('a'), 'shift'); await click(R('b'), 'shift'); await click(R('f'), 'shift'); await click(R('r'), 'shift'); await are(S(FRAME), 'Shift adds one by one'); ok(await dc(() => !!document.querySelector('[data-group-block] [data-grp="create"]')), 'the panel offers to make a group of steel and concrete');
  k = await steps(); await combo('g', ['ctrl']); n = await all(); ok(n.length === 1 && n[0][1] === [...S(FRAME)].sort().join() && n[0][0] === await t('grp.auto', { n: 1 }), 'Ctrl+G makes a group with a name', n); ok(await steps() === k + 1, 'in one undo step'); await says('the line says so', 'grp.made', { name: n[0]?.[0], n: 5 });
  ok(await dc(() => document.activeElement?.id === 'dc-grp-name'), 'the name is ready to be changed'); await send('Input.insertText', { text: 'Marco eje A' }); await key('Enter'); ok((await all())[0][0] === 'Marco eje A', 'typed, it is the name', await all()); await shot('01-group.png');

  // ================ a click ================
  await none(); await click(R('r')); await are(S(FRAME), 'one click on the concrete column takes all of the group'); await says('and says its name', 'grp.made', { name: 'Marco eje A', n: 5 }); await click(R('c')); await are(S('c'), 'a click on a piece of it takes that piece'); ok(await dc(() => !!document.querySelector('[data-group-block] [data-grp="whole"]')), 'the panel offers the whole group'); await shot('02-one-piece.png');
  await click(R('a')); await are(S('a'), 'and then another piece'); await click(R('b'), 'shift'); await are(S('ab'), 'inside the group Shift adds one piece'); await press('[data-group-block] [data-grp="whole"]'); await are(S(FRAME), 'the button takes all of it again');
  await click(R('d')); await are(S('d'), 'a piece of no group is one piece'); await click(R('a')); await are(S(FRAME), 'and the group is whole again'); await none(); await click(R('b'), 'alt'); await are(S('b'), 'Alt takes one piece at once');
  await none(); await click(R('d')); await click(R('a'), 'shift'); await are(S(FRAME + 'd'), 'Shift adds the whole group'); await shot('03-group-and-one.png'); await click(R('a'), 'shift'); await are(S('d'), 'and takes the whole group away');

  // ================ dragging is not a second click ================
  await none(); await click(R('c')); k = await steps(); { const [x, y] = await place(R('c')); await mouse('mousePressed', x, y, { buttons: 1 }); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', x + i * 12, y + i * 6, { buttons: 1 }); await wait(40); } await mouse('mouseReleased', x + 72, y + 36); await settle(600); }
  await are(S(FRAME), 'dragged, the group stays selected'); ok(await steps() === k + 1, 'and all of it moved in one step'); const moved = await dc((i) => { const D = window.detailcraft, m = D.model.member(i.c), e = D.model.state.rc.elements.find((x) => x.id === i.r), f = D.model.footing(i.f); return [m.start[0], e.x - 10000, f.x - 6000, m.start[1], e.y, f.y]; }, id); ok(moved[0] === moved[1] && moved[1] === moved[2] && moved[3] === moved[4] && moved[4] === moved[5] && (moved[0] || moved[3]), 'steel, concrete and footing by the same', moved); await undo();

  // ================ a connection ================
  await show3(); await none(); await dc((i) => window.detailcraft.setSelection([{ kind: 'conn', id: i }]), id.j); await settle(); ok(await dc(() => !document.querySelector('[data-group-block]')), 'a connection has no group');
  { const p = await dc((i) => { const D = window.detailcraft, v = D.view, c = v.canvas.getBoundingClientRect(), b = D.built.parts.find((q) => q.conn === i); for (let x = -260; x <= 260; x += 20) for (let y = -260; y <= 260; y += 20) for (const z of [0, -20]) { const q = v.toScreen([x, y, z]), h = v.pickRef({ x: q.x, y: q.y, w: c.width, h: c.height })?.ref; if (h?.kind === 'conn' && document.elementFromPoint(c.left + q.x, c.top + q.y) === v.canvas) return [c.left + q.x, c.top + q.y]; } return b ? null : 'none'; }, id.j);
    if (Array.isArray(p)) { await none(); await mouse('mouseMoved', ...p); await mouse('mousePressed', ...p, { buttons: 1 }); await mouse('mouseReleased', ...p); await settle(); await are([id.j], 'a click on a connection of a grouped column takes the connection'); await mouse('mousePressed', ...p, { buttons: 1, clickCount: 2 }); await mouse('mouseReleased', ...p, { clickCount: 2 }); await settle(500); await are([id.j], 'and a double click opens it'); } else ok(false, 'the base plate can be clicked', p); }

  // ================ a window ================
  await dc(() => { const D = window.detailcraft; D.setView('plan'); D.view.fit(); }); await settle(900); await none();
  { const [x, y] = await spotOf([8500, -900, 0]), [u, v] = await spotOf([11200, 1000, 0]); await mouse('mouseMoved', x, y); await mouse('mousePressed', x, y, { buttons: 1 }); for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', x + (u - x) * i / 6, y + (v - y) * i / 6, { buttons: 1 }); await wait(30); } await mouse('mouseReleased', u, v); await settle(600); await are(S(FRAME), 'a window round the concrete column takes all of its group'); } await shot('04-window.png'); await show3();

  // ================ hidden pieces ================
  await select([R('b'), R('f')]); await dc(() => window.detailcraft.act('hide-selection')); await settle(500); await none(); await click(R('c')); await are(S('acr'), 'what is hidden is not selected'); await says('and it is said', 'grp.hidden', { n: 2 }); await shot('05-hidden.png'); await press('[data-group-block] [data-grp="show"]'); await are(S(FRAME), 'the button shows them and selects all'); ok(await dc(() => window.detailcraft.hidden.size === 0), 'nothing is hidden any more');

  // ================ copies ================
  await none(); await click(R('c')); k = await steps(); await dc(() => { const b = document.getElementById('dc-xf-copy'); if (b && !b.checked) b.click(); }); await set('dc-xfoff0', '0'); await set('dc-xfoff1', '-12000'); await set('dc-xfoff2', '0'); await press('[data-xf-move] button[type="submit"]'); n = await all(); ok(n.length === 2 && n[1][0] === 'Marco eje A 2' && n[1][1].split(',').length === 5 && await steps() === k + 1, 'a copy is another group with a name of its own, in one step', n); await undo();
  await none(); await click(R('c')); await dc(() => { const b = document.getElementById('dc-xf-copy'); if (b && !b.checked) b.click(); }); k = await steps(); await press('[data-xf-mirror] button[type="submit"]'); n = await all(); ok(n.length === 2 && n[1][0] === 'Marco eje A 2' && await steps() === k + 1, 'a mirrored copy too', n); await undo(); await dc(() => { const b = document.getElementById('dc-xf-copy'); if (b?.checked) b.click(); });
  await none(); await click(R('c')); await set('dc-xfarrn', '3'); await set('dc-xfarr0', '0'); await set('dc-xfarr1', '-12000'); await press('[data-xf-array] button[type="submit"]'); n = await all(); ok(n.length === 4 && n.map((g) => g[0]).join() === 'Marco eje A,Marco eje A 2,Marco eje A 3,Marco eje A 4', 'three in a row, three more groups', n.map((g) => g[0])); await show3(); await shot('06-array.png'); await undo(); await show3();
  await none(); await click(R('c')); await dc(() => { const D = window.detailcraft; D.act('copy'); D.act('paste-in-place'); }); await settle(600); n = await all(); ok(n.length === 2 && n[1][0] === 'Marco eje A 2', 'pasted too', n); await undo(); await select([R('a'), R('c')]); await dc(() => { const D = window.detailcraft; D.act('copy'); D.act('paste-in-place'); }); await settle(600); ok((await all()).length === 1, 'a part of a group copies pieces only'); await undo();

  // ================ pieces that go, are cut, are put in and taken out ================
  await select([R('c')]); await key('Delete'); n = await all(); ok(n[0][1] === [...S('abfr')].sort().join(), 'a deleted piece leaves the group', n); await undo(); ok((await all())[0][1] === [...S(FRAME)].sort().join(), 'undone, it is in it again');
  await dc((i) => window.detailcraft.model.change('cut', (tx) => tx.splitColumn(i, [2000])), id.r); await settle(500); ok((await all())[0][1].split(',').length === 6, 'a concrete column in two: both in the group'); await undo();
  await none(); await click(R('a')); await click(R('w'), 'shift'); ok(await dc(() => !!document.querySelector('[data-group-block] [data-grp="add"]')), 'a wall beside a group: it can be added'); await press('[data-group-block] [data-grp="add"]'); ok((await all())[0][1].includes(id.w), 'and is in it'); await are(S(FRAME + 'w'), 'all of it is selected'); await click(R('w')); await are(S('w'), 'one piece'); await press('[data-group-block] [data-grp="take"]'); ok(!(await all())[0][1].includes(id.w), 'and taken out'); await are(S('w'), 'it stays in the model, selected'); await undo(); await undo();
  await select([R('d'), R('w')]); await press('[data-act="group"]'); n = await all(); ok(n.length === 2, 'the menu makes another one', n); await select([R('d'), R('w'), R('c')]); await dc(() => window.detailcraft.act('group')); await settle(500); n = await all(); ok(n.length === 2 && n.every((g) => g[1].split(',').length > 2), 'a piece of another group moves to the new one', n); ok((await status()).includes(await t('grp.moved', { n: 3, name: n.find((g) => g[1].includes(id.d))[0] })), 'and it is said', await status()); await undo(); await undo();


  // ================ a bar placed by hand goes with its column, in no group itself ================
  { const h = await dc((r) => { let o; window.detailcraft.model.change('bar', (tx) => { o = tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [10000, 0, 1000], x: [0, 0, 1], y: [1, 0, 0] }, host: r }); }); return o; }, id.r); await settle(500); const refs = S(FRAME).map((x, i) => R(FRAME[i])).concat([{ kind: 'rchand', id: h }]);
    await select(refs); await dc(() => { const b = document.getElementById('dc-xf-copy'); if (b && !b.checked) b.click(); }); await set('dc-xfoff0', '0'); await set('dc-xfoff1', '-12000'); await set('dc-xfoff2', '0'); await press('[data-xf-move] button[type="submit"]'); n = await all();
    ok(await dc((names) => names.includes(document.getElementById('dc-grp-name')?.value), n.map((g) => g[0]).slice(-2)), 'copied with a bar on its column, the new group has its name box', n);
    const piece = await dc(() => window.detailcraft.model.state.rc.elements.at(-1).id); await show3(); await click({ kind: 'rc', id: piece }); await are([piece], 'and a click on a piece of it takes that piece'); await undo(); await undo(); await show3(); }
  // ================ the lists and the search box ================
  const list = '[data-groups] [data-grp-row="select"]'; await none(); ok(await dc((q) => document.querySelector(q)?.textContent === 'Marco eje A', list), 'the list of the left panel has it'); await press(list); await are(S(FRAME), 'and its name selects it'); ok(await dc((q) => document.querySelector(q)?.getAttribute('aria-current') === 'true', list), 'which the list shows');
  await dc(() => document.querySelector('[data-groups] input[type="checkbox"]').click()); await settle(500); ok(await dc(() => window.detailcraft.hidden.size > 0 && !window.detailcraft.selected.length), 'its box hides it'); await press(list); await are(S(FRAME), 'asked for by its name it is shown again'); ok(await dc(() => !window.detailcraft.hidden.size), 'all of it');
  if (await dc(() => !!document.querySelector('[data-ws-dc-browser]'))) { await none(); await settle(400); ok(await press('[data-ws-dc-browser] [data-br-group]'), 'the Explorer has it'); await are(S(FRAME), 'and selects it'); await press('[data-ws-dc-browser] [data-br-ref="member:' + id.c + '"]'); { const w = await status(); ok(w && !w.includes(await t('grp.made', { name: 'Marco eje A', n: 5 })), 'the line says which piece, not the group', w); } await are(S('c'), 'a piece of the list is one piece'); await shot('07-explorer.png'); }
  await none(); await dc(() => { const i = document.getElementById('dc-find'); i.focus(); i.value = 'marco eje A'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await settle(400); await shot('08-search.png'); await key('Enter'); await settle(400); await are(S(FRAME), 'the search box finds it by its name'); await dc(() => { window.detailcraft.selected.length; document.getElementById('dc-find').blur(); });
  k = await dc(() => { const D = window.detailcraft; return JSON.parse(D.model.toJSON()).version; }); ok(k === 62, 'the file has its own version', k);

  // ================ a phone, by touch ================
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200); await show3(); await none(); await noCard(); await settle(500);
  const tap = async (r, ms = 60) => { const p = await place(r); if (!p) { ok(false, 'a place to touch ' + r.kind + ' ' + r.id); return; } await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] }); await wait(ms); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await settle(500); };
  await tap(R('a')); await are(S(FRAME), 'a touch takes the group'); await shot('09-phone.png'); await tap(R('r')); await are(S('r'), 'a second touch one piece'); await none(); await tap(R('d')); await tap(R('a'), 900); await are(S(FRAME + 'd'), 'a long touch adds the group'); await tap(R('a'), 900); await are(S('d'), 'and takes it away'); await select([R('d'), R('w')]); await dc(() => window.detailcraft.act('group')); await settle(600); ok((await all()).length === 2, 'and a new one is made');
  await dc(() => window.ccShellPhone?.open?.(document.querySelector('[data-props]').closest('[data-sheet-side]')?.getAttribute('data-sheet-side'))); await settle(900); await shot('10-phone-panel.png'); const wide = (q) => dc((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.tagName + ' ' + e.textContent.slice(0, 30)), q); n = await wide('[data-group-block] *'); ok(!n.length, 'at 390 px the block fits', n);
  await dc(() => window.ccShellPhone?.open?.(document.querySelector('[data-groups]').closest('[data-sheet-side]')?.getAttribute('data-sheet-side'))); await dc(() => { const g = document.querySelector('[data-groups]'); for (let d = g.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; g.scrollIntoView({ block: 'center' }); }); await settle(900); await shot('11-phone-list.png'); n = await wide('[data-groups] *'); ok(!n.length, 'and the list', n);
  ok(await dc((q) => [...document.querySelectorAll(q)].every((b) => b.clientWidth > 0 && b.scrollWidth <= b.clientWidth + 1), list), 'no name of the list is cut off');
  await dc(() => { const D = window.detailcraft; D.setSelection([]); }); await press('[data-groups] [data-grp-row="dissolve"]'); ok((await all()).length === 1, 'dissolved from the list'); ok(await dc((i) => !!window.detailcraft.model.member(i), id.d), 'its pieces stay');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false }); await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false }); await settle(700); await none(); await select(S(FRAME).map((x, i) => R(FRAME[i]))); await combo('g', ['ctrl', 'shift']); ok((await all()).length < 1 || (await all()).every((g) => !g[1].includes(id.a)), 'Ctrl+Shift+G dissolves it', await all()); ok(await dc(() => !('groups' in JSON.parse(window.detailcraft.model.toJSON()))) || (await all()).length > 0, 'and the file has no word of groups');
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
