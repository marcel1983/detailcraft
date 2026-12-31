#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-rc-move.mjs: concrete and steel moved, turned, mirrored, copied and repeated together, in the real app as a person does it (xf-ui.js, rc-move.js): the forms of each kind of element, the commands of the
 * menu, what goes with them, one undo step each time, what the status line says, what cannot lean, dragging and two points in the plan, and a phone. The words are those of the language of the page.
 *
 *   node tools/detailcraft-test/browser-rc-move.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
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
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9576'));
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-rc-move-'));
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
  const KEYS = { Escape: 27, Enter: 13, Backspace: 8 };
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
  const select = async (refs) => { await dc((r) => { window.detailcraft.setTool('select'); window.detailcraft.setSelection(r); }, refs); await settle(500); };
  const mouse = (type, x, y, buttons = 0) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1 });
  const spot = (p) => dc((q) => { const v = window.detailcraft.view, c = v.canvas.getBoundingClientRect(), s = v.toScreen(q); return [c.left + s.x, c.top + s.y]; }, p);
  /** Opens what is folded round a form and brings it in sight. */
  const show = async (q) => { await dc((s) => { const f = document.querySelector(s); for (let d = f?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; f?.scrollIntoView({ block: 'center' }); }, q); await settle(); };
  const keep = async (on) => { await dc((v) => { const b = document.getElementById('dc-xf-copy'); if (b.checked !== v) b.click(); }, on); };
  const go = async (form) => { await show(form); return press(form + ' button[type="submit"]'); };
  /** The concrete of the model and where it stands, with the bars and the detail records on it; its bars as the app lists them. */
  const now = () => dc(() => { const s = window.detailcraft.model.state, q = (v) => v.map((n) => Math.round(n)); return { rc: s.rc.elements.map((e) => ({ id: e.id, kind: e.kind, at: q(e.a ? [...e.a, ...e.b] : [e.x, e.y]), z: Math.round(e.z ?? e.z0 ?? e.a[2]), rot: Math.round(e.rot || 0), face: e.mesh && Object.keys(e.mesh).join() })), steel: s.members.map((m) => q([...m.start, ...m.end])), hand: s.rc.placed.map((b) => [b.host, q(b.frame.o)]), loose: s.rc.loose.map((b) => q(b.pts[0])), corbels: (s.corbels || []).map((c) => c.host.face), dapped: (s.dappedEnds || []).length }; });
  const bars = () => dc(async () => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/rc-detail\.js(\?|$)/.test(r)), { rcBuild } = await import(u), by = {}; for (const i of rcBuild(window.detailcraft.model.state).items) for (const g of i.res.groups) { const k = [g.role.replace(/near|far/, 'mat'), g.bar, Math.round(g.length)].join(' '); by[k] = (by[k] || 0) + g.count; } return JSON.stringify(Object.entries(by).sort()); });
  const state = () => dc(() => JSON.stringify(window.detailcraft.model.state));

  const id = await dc(async () => {
    const D = window.detailcraft, o = {}, dev = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)), { CORBEL_DEFAULTS } = await import(new URL('corbel.js', dev).href); D.model.change('site', (tx) => {
      o.s = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -2000, 3000], end: [6000, -2000, 3000] });
      o.b = tx.addRc({ kind: 'beam', name: 'V-1', a: [0, 0, 3000], b: [6000, 0, 3000], w: 300, h: 600 }); o.c = tx.addRc({ kind: 'column', name: 'C-1', x: 0, y: 3000, z0: 0, z1: 3000, w: 500, d: 400 });
      o.w = tx.addRc({ kind: 'wall', name: 'M-1', a: [0, 6000], b: [6000, 6000], z0: 0, tops: [2600, 3400], open: [{ at: 800, sill: 900, w: 1000, h: 1000 }] });
      o.l = tx.addRc({ kind: 'slab', name: 'L-1', x: 12000, y: 3000, z: 3000, outline: [[-3000, -3000], [3000, -3000], [3000, 0], [0, 0], [0, 3000], [-3000, 3000]], open: [{ x: -1500, y: 1500, w: 600, h: 500 }] });
      tx.s.corbels = [{ ...CORBEL_DEFAULTS, id: 'cb1', name: 'K1' }]; tx.placeDetail('corbel', 'cb1', { el: o.c, face: 1, z: 2400 });
      o.h = tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 0, 3000], x: [1, 0, 0], y: [0, 1, 0] }, host: o.b });
      [o.x] = tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[0, 0, 3000], [2000, 0, 3000]], host: { guid: 'g', name: 'V-1' } }]);
    }); D.setView('3d'); D.view.fit(); return o; });
  await settle(900);
  const RC = (i) => ({ kind: 'rc', id: i }), ALL = [{ kind: 'member', id: id.s }, RC(id.b), RC(id.c), RC(id.w), RC(id.l)], first = await state(), list0 = await bars(), at0 = await now(); let k = await steps(), s;
  /** All of the line is on the screen, none of it cut off, and no panel lies over it. */
  const whole = () => dc(() => { const e = document.querySelector('[data-status]'), r = e.getBoundingClientRect(), was = [e.style.pointerEvents, e.parentElement.style.pointerEvents]; e.style.pointerEvents = 'auto'; const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); [e.style.pointerEvents, e.parentElement.style.pointerEvents] = was; return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 && top === e && e.title === e.textContent; });
  const once = async (m) => { const n = await steps(); ok(n === k + 1, m + ': one undo step', n - k); await undo(); ok(await state() === first, m + ': one undo puts all of it back'); k = await steps(); };

  // ================ one element: the forms are there ================
  for (const [name, i] of [['a beam', id.b], ['a column', id.c], ['a wall', id.w], ['a slab', id.l]]) { await select([RC(i)]); ok(await dc(() => ['xfMove', 'xfRotate', 'xfMirror', 'xfArray'].every((q) => Object.values(document.querySelectorAll('form')).some((f) => q in f.dataset))), name + ' has the forms to move, rotate, mirror and repeat'); }
  await show('[data-xf-move]'); await shot('01-form.png');
  await select([{ kind: 'rcbar', id: id.x }]); ok(await dc(() => !!document.querySelector('[data-xf-move]')), 'a bar read from a file too');
  for (const a of ['rotate', 'mirror', 'array']) { await select([RC(id.w)]); await dc((q) => window.detailcraft.act(q), a); await settle(400); ok(await dc((q) => { const f = document.querySelector('[data-xf-' + q + ']'); return f?.contains(document.activeElement); }, a), 'the command “' + a + '” of the menu opens its form for a wall'); }

  // ================ steel and concrete together ================
  await select(ALL); await set('dc-xfoff0', '1000'); await set('dc-xfoff1', '500'); await set('dc-xfoff2', '200'); await go('[data-xf-move]'); s = await now();
  ok(s.rc[0].at.join() === '1000,500,3200,7000,500,3200' && s.rc[1].at.join() === '1000,3500' && s.rc[2].at.join() === '1000,6500,7000,6500' && s.rc[3].at.join() === '13000,3500' && s.steel[0][0] === 1000 && s.hand[0][1].join() === '1500,500,3200', 'moved: steel, beam, column, wall, slab and the bar on the beam', s);
  await says('the line says what moved', 'xf.done.move', { what: [await t('what.members', { n: 1 }), await t('app.count.rc', { n: 4 })].join(await t('app.count.sep')) + (await t('what.and')) + await t('what.hand', { n: 1 }), x: '1000', y: '500', z: '200' }); await says('and names the element whose bar of a file stayed', 'xf.note.loose-left', { n: 1, name: 'V-1' }); ok(s.loose[0][0] === 0, 'that bar did stay'); ok(await bars() === list0, 'the same bars and lengths'); await shot('02-moved.png'); await once('a move');
  await select(ALL); await set('dc-xfdeg', '90'); await go('[data-xf-rotate]'); s = await now(); ok(s.rc[1].rot === 90 && s.rc[3].rot === 90 && s.rc[0].at[0] === s.rc[0].at[3] && s.steel[0][0] === s.steel[0][3], 'turned 90°', s.rc); ok(await bars() === list0, 'the same bars and lengths'); await shot('03-turned.png'); await once('a turn');
  await select(ALL); await go('[data-xf-mirror]'); s = await now(); ok(s.corbels[0] === 3 || s.corbels[0] === 1, 'mirrored', s); ok(s.rc[3].at.join() !== at0.rc[3].at.join() || s.rc[0].at.join() !== at0.rc[0].at.join(), 'in the first grid line of the list', s.rc); ok(await bars() === list0, 'the same bars and lengths'); await dc(() => window.detailcraft.view.fit()); await settle(400); await shot('04-mirrored.png'); await once('a mirror');
  await select(ALL); await keep(true); await set('dc-xfoff0', '0'); await set('dc-xfoff1', '20000'); await set('dc-xfoff2', '0'); await go('[data-xf-move]'); s = await now(); ok(s.rc.length === 8 && s.hand.length === 2 && s.corbels.length === 2 && s.steel.length === 2 && s.rc[4].at[1] === 20000 && s.hand[1][0] === s.rc[4].id && s.loose.length === 1, 'a copy: all of it again, the bar on its own beam', s); await once('a copy');
  await select([RC(id.b)]); await keep(true); await set('dc-xfoff0', '0'); await go('[data-xf-move]'); await says('a copy left on the original is told', 'xf.note.over', { n: 1 }); ok(await whole(), 'and all of the line can be read', await status()); await undo(); k = await steps();
  await select(ALL); await set('dc-xfarrn', '2'); await set('dc-xfarr0', '0'); await set('dc-xfarr1', '20000'); await go('[data-xf-array]'); s = await now(); ok(s.rc.length === 12 && s.steel.length === 3 && s.corbels.length === 3 && s.hand.length === 3 && s.rc.filter((e) => e.kind === 'slab').map((e) => e.at[1]).join() === '3000,23000,43000', 'an array of two copies', s.rc); await dc(() => window.detailcraft.view.fit()); await settle(400); await shot('05-array.png'); await once('an array');

  // ================ nothing to move, and what the clipboard says ================
  await select(ALL); await keep(false); for (const q of ['dc-xfoff0', 'dc-xfoff1', 'dc-xfoff2']) await set(q, '0'); await go('[data-xf-move]'); ok(await steps() === k && await state() === first, 'moved by 0: no undo step'); await says('and the line says that nothing changed', 'xf.same');
  await select([RC(id.b), { kind: 'rchand', id: id.h }]); await dc(() => window.detailcraft.act('copy')); await settle(400); { const w = await status(); ok(w && !/\b(one|other):/.test(w), 'copied: the bars are said in words', w); }

  // ================ what cannot lean, and what cannot be placed ================
  await select(ALL); await keep(false); await go('[data-xf-axis]'); s = await now(); ok(JSON.stringify(s.rc) === JSON.stringify(at0.rc) && s.steel[0].join() !== at0.steel[0].join(), 'about a line that is not plumb only the steel turns', s); await says('and the concrete is told', 'xf.note.upright', { n: 4 }); await once('a tilt');
  await select([RC(id.b)]); await go('[data-xf-axis]'); ok(await steps() === k && await state() === first, 'concrete alone: nothing happens, and no undo step'); await says('and it says why', 'xf.note.upright', { n: 1 });

  // ================ by hand in the view ================
  await dc(() => { const D = window.detailcraft; D.setView('3d'); D.view.fit(); }); await settle(900); await select([RC(id.b)]);
  // a place of the beam that the pointer takes in this view, and one 1500 mm away in y
  const grab = await dc((b) => { const v = window.detailcraft.view, r = v.canvas.getBoundingClientRect(); for (const x of [1500, 2200, 4200, 5000]) for (const p of [[x, 0, 3000], [x, -150, 2800], [x, 150, 2800], [x, -150, 2950], [x, 150, 2950]]) { const s = v.toScreen(p), h = v.pickRef({ x: s.x, y: s.y, w: r.width, h: r.height }), e = document.elementFromPoint(r.left + s.x, r.top + s.y); if (h?.ref?.id === b && e === v.canvas) return h.point || p; } return null; }, id.b);
  ok(!!grab, 'the beam can be taken in the view'); const [x0, y0] = await spot(grab), [x1, y1] = await spot([grab[0], grab[1] + 1500, grab[2]]);
  await mouse('mouseMoved', x0, y0); await mouse('mousePressed', x0, y0, 1); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8, 1); await wait(40); } await shot('06-drag.png'); await mouse('mouseReleased', x1, y1); await settle(600);
  s = await now(); ok(Math.abs(s.rc[0].at[1] - 1500) < 400 && s.hand[0][1][1] === s.rc[0].at[1] && s.rc[0].at[1] === s.rc[0].at[4], 'a concrete beam is dragged with the bar on it', s.rc[0]); await once('a drag');
  await dc(() => { const D = window.detailcraft; D.setView('plan'); D.view.fit(); }); await settle(900);
  await select([RC(id.w)]); await dc(() => { document.activeElement?.blur(); }); await dc(async (w) => [...document.querySelectorAll('[data-xf-move] button')].find((b) => b.type === 'button').click()); await settle(400); const P = await spot([0, 6000, 0]), Q = await spot([0, 0, 0]);
  await mouse('mouseMoved', P[0] - 3, P[1]); await mouse('mouseMoved', ...P); await settle(250); await mouse('mousePressed', ...P, 1); await mouse('mouseReleased', ...P); await settle(300); await mouse('mouseMoved', ...Q); await settle(300); await shot('07-two-points.png'); await mouse('mousePressed', ...Q, 1); await mouse('mouseReleased', ...Q); await settle(600);
  s = await now(); ok(s.rc[2].at[1] < 5000 && s.rc[2].at[1] === s.rc[2].at[3], 'a wall is moved by two points', s.rc[2]); await once('two points');

  // ================ a phone ================
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200);
  await select(ALL); await dc(() => window.detailcraft.act('rotate')); await settle(900); ok(await dc(() => { const r = document.getElementById('dc-xfdeg').getBoundingClientRect(); return r.width > 40 && r.height > 10; }), 'on a phone Rotate opens the form'); await shot('08-phone.png');
  const fits = await dc(() => [...document.querySelectorAll('[data-xf-move] *, [data-xf-rotate] *, [data-xf-mirror] *, [data-xf-array] *')].filter((n) => n.offsetParent && !n.matches('option')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((n) => n.tagName + '#' + n.id + ' ' + n.textContent.slice(0, 30))); ok(!fits.length, 'at 390 px the forms fit the width', fits);
  await set('dc-xfdeg', '37'); await go('[data-xf-rotate]'); s = await now(); ok(s.rc[1].rot === 37 && s.rc[3].rot === 37 && s.steel[0][1] !== s.steel[0][4], 'and turn all of it', await status()); ok(await bars() === list0, 'the same bars and lengths'); await shot('09-phone-done.png'); ok(await whole(), 'the line can be read with the panel open', await status()); await once('a turn on the phone');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false }); await send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 950, deviceScaleFactor: 1, mobile: false }); await settle(600);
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
