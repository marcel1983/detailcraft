#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-cut-rc.mjs: Cut takes concrete away with the steel, in the real app as a person does it (clipboard-ui.js cutSelection): the key, the menu, the ribbon and the typed command, what the status line says, one undo
 * step, pasting in place and elsewhere, a named group, a picture and a connection that stay, a locked piece, and Delete. The words are those of the language of the page.
 *
 *   node tools/detailcraft-test/browser-cut-rc.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-cut-rc-'));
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
  const select = async (refs) => { await dc((r) => { window.detailcraft.setTool('select'); window.detailcraft.setSelection(r); document.activeElement?.blur(); }, refs); await settle(500); };
  const ctrl = async (k, shift = false) => { const e = { key: shift ? k.toUpperCase() : k, code: 'Key' + k.toUpperCase(), windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0), modifiers: shift ? 10 : 2 }; await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...e }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...e }); await settle(700); };
  /** Opens what is folded round a form and brings it in sight. */
  const show = async (q) => { await dc((s) => { const f = document.querySelector(s); for (let d = f?.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; f?.scrollIntoView({ block: 'center' }); }, q); await settle(); };
  /** How much of each thing there is, and the content without its ids. */
  const count = () => dc(() => { const s = window.detailcraft.model.state; return [s.members.length, s.connections.length, s.footings.length, s.rc?.elements.length || 0, s.rc?.placed?.length || 0, s.rc?.loose.length || 0, s.genericWalls?.length || 0, s.corbels?.length || 0, s.pictures?.length || 0].join(); });
  const content = () => dc(() => {
    const s = window.detailcraft.model.state, text = new Map(), sorted = (o) => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o), out = {};
    for (const [k, l] of [['m', s.members], ['f', s.footings], ['r', s.rc?.elements], ['h', s.rc?.placed], ['x', s.rc?.loose], ['g', s.genericWalls], ['c', s.corbels], ['n', s.connections]]) out[k] = (l || []).map(({ id, ...x }) => { const w = JSON.stringify(sorted(x), (q, v) => (typeof v === 'string' && text.has(v) ? text.get(v) : v)); text.set(id, w); return w; }).sort();
    out.groups = (s.groups || []).map((g) => [g.name, g.of.map(({ p }) => text.get(p)).sort()]); return JSON.stringify(out);
  });
  const state = () => dc(() => JSON.stringify(window.detailcraft.model.state));
  const id = await dc(async () => {
    const D = window.detailcraft, o = {}, i18n = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)), at = (f) => import(new URL(f, i18n).href), { CORBEL_DEFAULTS, cleanCorbel } = await at('corbel.js'), { createGroup } = await at('groups.js');
    const c = document.createElement('canvas'); c.width = c.height = 40; c.getContext('2d').fillRect(0, 0, 40, 40); const hash = D.model.pictureSrcs.put(c.toDataURL('image/png'));
    D.model.change('site', (tx) => {
      o.a = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); o.s = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); o.f = tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 });
      o.j = tx.addConnection({ type: 'baseplate', column: o.a, extra: { footing: o.f } }); o.e = tx.addConnection({ type: 'endplate', beam: o.s, end: 'start', column: o.a });
      o.b = tx.addRc({ kind: 'beam', name: 'V-1', a: [0, 3000, 3000], b: [6000, 3000, 3000], w: 300, h: 600 }); o.c = tx.addRc({ kind: 'column', name: 'C-1', x: 6000, y: 0, z0: 0, z1: 3500, w: 500, d: 400 });
      o.w = tx.addRc({ kind: 'wall', name: 'M-1', a: [0, 6000], b: [6000, 6000], z0: 0, tops: [2600, 3400], open: [{ at: 800, sill: 900, w: 1000, h: 1000 }] }); o.l = tx.addRc({ kind: 'slab', name: 'L-1', x: 9000, y: 3000, z: 3000, L: 3000, B: 5000, open: [{ x: 500, y: 500, w: 600, h: 500 }] });
      tx.s.corbels = [cleanCorbel({ ...CORBEL_DEFAULTS, id: 'cb1', name: 'K1' })]; tx.placeDetail('corbel', 'cb1', { el: o.c, face: 1, z: 2400 });
      o.h = tx.addPlaced({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 3000, 3000], x: [1, 0, 0], y: [0, 1, 0] }, host: o.b }); [o.x] = tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[0, 3000, 2800], [2000, 3000, 2800]], host: { guid: 'g', cls: 'IfcBeam', name: 'V-1' } }]);
      o.v = tx.addGeneric({ type: 'masonry', a: [0, 9000], b: [6000, 9000], z0: 0, z1: 2500, t: 200 }); o.p = tx.addPicture({ name: 'plan', hash, px: [40, 40], mmPerPx: 50, x: 3000, y: 12000, z: 0, opacity: 1 });
    }); const R = (kind, i) => ({ kind, id: i }), all = [R('member', o.a), R('member', o.s), R('footing', o.f), R('rc', o.b), R('rc', o.c), R('rc', o.w), R('rc', o.l), R('rcbar', o.x), R('gwall', o.v)]; D.model.change('group', (tx) => createGroup(tx, [...all, R('rchand', o.h)], 'Marco 1'));
    D.setView('3d'); D.view.fit(); return { ...o, all }; });
  await settle(1200); await noCard();
  const PIC = { kind: 'picture', id: id.p }, first = await state(), was = await content(), n0 = await count(); let k = await steps();
  const what = await dc(async (g) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)), { t } = await import(u); return [['members', 2], ['connections', 2], ['footings', 1], ['rc', 4], ['rcbars', 1], ['hand', 1], ['gwall', 1]].map(([q, n]) => t('app.count.' + q, { n })).join(t('app.count.sep')); });
  /** All of the line can be read. */
  const whole = () => dc(() => { const e = document.querySelector('[data-status]'), r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1; });

  // ================ the key ================
  await select([...id.all, PIC]); await shot('1-antes-de-cortar-seleccion-mixta.png');
  await ctrl('x'); ok(await count() === '0,0,0,0,0,0,0,0,1', 'Ctrl+X takes steel, footing, concrete, the bar on it, the bar of a file, the generic wall and the corbel', await count()); ok(await steps() === k + 1, 'in one undo step');
  await says('the line says what was cut', 'app.cut.done', { what }); await says('and that the picture stayed', 'app.cut.stayed', { n: 1 }); ok(await whole(), 'all of it can be read', await status()); await shot('2-despues-de-cortar-mensaje.png');
  await ctrl('v', true); ok(await count() === n0 && await content() === was, 'Ctrl+Shift+V puts the same content back in its place, in its group', await count()); await says('and says so', 'app.paste.done.in-place', { what }); await shot('3-pegado-en-el-mismo-lugar.png');
  await undo(); await undo(); ok(await state() === first, 'two undos: as it was');

  // ================ somewhere else ================
  await select([...id.all, PIC]); await ctrl('x'); await ctrl('v'); await show('[data-paste-offset]'); for (const [i, v] of [['0', '14000'], ['1', '0'], ['2', '0']]) await set('dc-poff' + i, v); await press('[data-paste-offset] button[type="submit"]'); await dc(() => window.detailcraft.view.fit()); await settle(700);
  ok(await dc(() => { const s = window.detailcraft.model.state; return s.rc.elements.length === 4 && s.rc.elements[0].a[0] === 14000 && s.rc.placed[0].host === s.rc.elements[0].id && s.corbels.length === 1 && s.corbels[0].host.el === s.rc.elements[1].id && s.rc.loose[0].host?.name === 'V-1' && s.groups.length === 1 && s.groups[0].name === 'Marco 1'; }), 'pasted 14 m away: each bar and corbel on its own element, the bar of the file still of V-1, the group with its name');
  await says('the line says where', 'app.paste.done.offset', { what, x: '14000', y: '0', z: '0' }); await shot('4-pegado-en-otro-lugar-mensaje.png');
  await ctrl('v'); await show('[data-paste-offset]'); await set('dc-poff1', '14000'); await press('[data-paste-offset] button[type="submit"]'); ok(await dc(() => window.detailcraft.model.state.groups.map((g) => g.name).join()) === 'Marco 1,Marco 2', 'pasted once more: a group with a name of its own'); await key('Escape'); await undo(); await undo(); await undo(); ok(await state() === first, 'three undos: as it was'); k = await steps();

  // ================ the other ways in ================
  const CON = [{ kind: 'rc', id: id.w }, { kind: 'rc', id: id.b }], gone = await (async () => { await select(CON); await dc(() => window.detailcraft.act('cut')); await settle(400); const n = await count(); await undo(); return n; })(); ok(gone === '2,2,1,2,0,1,1,1,1', 'the wall and the beam with its bar', gone);
  const ways = { 'the menu of the page': async () => press('[data-edit-menu] [data-act="cut"]') };
  if (await dc(() => !!document.querySelector('.ws-ribbon'))) {
    ways['the ribbon'] = async () => { const tab = await dc(() => { const b = [...document.querySelectorAll('[role="tab"]')].find((x) => /modif/i.test(x.textContent)); b?.click(); return !!b; }); await settle(600); const r = await dc(() => { const b = [...document.querySelectorAll('.ws-ribbon [data-ws-command="edit.cut"]')].find((x) => x.offsetParent) || document.querySelector('[data-ws-command="edit.cut"]'); if (!b || b.disabled) return false; b.click(); return true; }); await settle(500); return tab && r; };
    ways['the typed command'] = async () => { const f = await dc(async () => { const style = window.ccInput.current?.id || 'detailcraft'; window.ccInput.setStyle('drafting'); await new Promise((r) => setTimeout(r, 500)); window.__style = typeof style === 'string' ? style : 'detailcraft'; const i = document.querySelector('[data-ws-cmd]'); if (!i) return false; i.focus(); i.value = 'CUTCLIP'; i.dispatchEvent(new Event('input', { bubbles: true })); return true; }); await key('Enter'); await settle(500); await dc(() => window.ccInput.setStyle(window.__style)); await settle(500); return f; };
  }
  for (const [name, way] of Object.entries(ways)) { await select(CON); ok(await way(), name + ' has Cut'); const n = await count(); ok(n === gone, name + ': the same', n); await undo(); k = await steps(); }
  await select([{ kind: 'rcbar', id: id.x }]); ok(await dc(() => !document.querySelector('[data-edit-menu] [data-act="cut"]').disabled), 'Cut can be used on a bar of a file alone');

  // ================ what is not taken, and what is refused ================
  await select([{ kind: 'conn', id: id.e }]); await ctrl('x'); ok(await state() === first, 'a connection alone: nothing is cut'); await says('and it says why', 'app.copy.conn-only');
  await select([{ kind: 'conn', id: id.e }, CON[0]]); await ctrl('x'); ok(await dc((i) => !!window.detailcraft.model.connection(i), id.e), 'with a wall the connection stays'); await says('and is told', 'app.cut.stayed', { n: 1 }); await undo();
  await select([{ kind: 'footing', id: id.f }]); await ctrl('x'); await says('a footing under a base plate: the plate is told', 'app.cut.plates', { n: 1 }); await undo();
  await dc((i) => window.detailcraft.model.change('lock', (tx) => tx.setLocked([i], true)), id.s); await settle(); const held = await state(); await select([{ kind: 'member', id: id.s }, ...CON]); await ctrl('x'); ok(await state() === held, 'a locked beam among them: nothing at all is cut'); ok((await status()).length > 10 && !(await status()).startsWith((await t('app.cut.done', { what: '' })).slice(0, 8)), 'and the line says why', await status()); await shot('5-bloqueado-no-se-corta-nada.png'); await undo(); await key('Escape');
  await select(CON); await dc(() => window.detailcraft.act('delete')); await settle(400); await undo(); ok(await state() === first, 'Delete and its undo are as they were');
  await dc(() => { const s = window.detailcraft.model; s.markSaved(); });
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
