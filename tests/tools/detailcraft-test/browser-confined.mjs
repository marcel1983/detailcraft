#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-confined.mjs: castillos and dalas of the walls of block (mas/confined-ui.js) in the real app, with the pointer and the keys as a person uses them: chosen before the wall is drawn, a door and a window, a plain wall made confined and
 * back, castillos and dalas by clicks, by number and by their grips, the class of building, two walls that cross, the masonry code, Problems, the lists, the drawings, the bending sheets, a dark page and a phone.
 *
 *   node tools/detailcraft-test/browser-confined.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]      as in browser-masonry.mjs, in any language
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, or = null) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9574'));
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-confined-'));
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
  const view = async (mode) => { await dc((m) => { window.detailcraft.setView(m); }, mode); await settle(600); await dc(() => { const v = window.detailcraft.view; v.fit(); if (v.camera.isOrthographicCamera) { v.camera.zoom *= 0.75; v.camera.updateProjectionMatrix(); }   /* what stands at the edge is under the bar of the view */ }); await settle(400); };
  /** The words of the app in the language of the page: the same module the page uses. */
  const t = (k, vars = {}) => dc(async ([q, v]) => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)); return (await import(u)).t(q, v); }, [k, vars]);
  const says = async (m, k, vars = {}) => { const s = await status(), w = await t(k, vars); ok(w && w !== k && s.includes(w), m, 'the line reads "' + s + '", not "' + w + '"'); };
  const near = (a, b, d = 0.5) => Math.abs(a - b) <= d;

  await dc(() => { document.querySelectorAll('button').forEach((b) => { if (/^(Not now|No thanks|Ahora no|No, gracias)$/.test(b.textContent.trim())) b.click(); }); });
  const noCard = () => dc(() => { document.querySelector('[data-hint] button:has([class*=bi-x])')?.click(); });   // the card over an empty model takes the clicks
  await noCard();
  await settle();

  // ================ what this file asks of the page ================
  const walls = () => dc(() => JSON.parse(JSON.stringify(window.detailcraft.model.state.masonry || [])));
  const last = async () => (await walls()).at(-1);
  const pickWall = async (id) => { await dc((i) => { window.detailcraft.setTool('select'); window.detailcraft.setSelection([{ kind: 'masonry', id: i }]); }, id); await settle(400); };
  const chosen = () => dc(() => window.detailcraft.selected.map((r) => r.kind + ':' + r.id));
  const plan = async (i = 0) => { await dc((k) => { window.detailcraft.setView('plan'); const v = document.querySelector('[data-vlevel]'); v.value = v.options[k].value; v.dispatchEvent(new Event('change', { bubbles: true })); }, i); await settle(600); await dc(() => { const v = window.detailcraft.view; v.fit(); if (v.camera.isOrthographicCamera) { v.camera.zoom *= 0.75; v.camera.updateProjectionMatrix(); }   /* what stands at the edge is under the bar of the view */ }); await settle(400); };
  const J = JSON.stringify;
  const command = async (act) => { await dc((a) => { document.querySelector('[data-act="' + a + '"]').click(); }, act); await settle(400); };

  const codes = () => dc(() => { const s = window.detailcraft.model.state; return [s.analysis?.steel?.code || s.analysis?.code || '', s.rc?.settings?.code || '']; }), option = (id, v) => set(id, v), text = (q) => dc((s) => document.querySelector(s)?.textContent || '', q);
  const dark = async (on) => { await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: on ? 'dark' : 'light' }] }); await settle(800); };

  await dc(() => { document.querySelector('[data-act="sample"]').click(); });
  ok(await until(() => window.detailcraft.model.state.members.length > 5), 'the sample opens'); await settle(1500); await noCard();
  const appUrl = await dc(() => performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)).replace(/i18n\.js.*$/, ''));
  ok(!await dc(() => 'masonry' in window.detailcraft.model.state), 'a model without them has no list of them');

  const tick = async (id, on) => { await dc(([i, v]) => { const b = document.getElementById(i); if (b.checked !== v) b.click(); }, [id, on]); await settle(500); }, show = (q) => dc((s) => { const e = document.querySelector(s); if (e?.tagName === 'DETAILS') e.open = true; e?.scrollIntoView({ block: 'start' }); return !!e; }, q);
  const conf = async (id) => { const i = id; return dc(async ([u, k]) => { const M = await import(u + 'mas/confined.js'), l = window.detailcraft.model.state.masonry, C = M.confinedOf(l.find((w) => w.id === k), l); return { ks: C.ks.map((q) => [Math.round(q.x), q.why]), ds: C.ds.map((q) => [Math.round(q.z0), q.why]), shared: C.shared.length }; }, [appUrl, i]); };
  const of = async (id) => (await walls()).find((w) => w.id === id), file = () => dc(() => window.detailcraft.model.toJSON());

  await dc(() => { window.detailcraft.model.change('w', (tx) => tx.addMasonry({ a: [0, 26000], b: [6000, 26000], z0: 0, z1: 2700, piece: { l: 390, h: 190, t: 150 }, way: 'confined', conf: { class: 'general', foot: { into: 400, hook: 90 } } })); }); const id2 = (await last()).id;   // one beside the building, so that the plan shows the place

  // ================ chosen before it is drawn ================
  await plan(0); await dc(() => { const d = document.querySelector('.dc [data-act="tool:mtie"]')?.closest('details'); if (d) d.open = true; }); await settle(300); await shot('01-menu.png'); await dc(() => { document.querySelectorAll('.dc details.dc-menu[open]').forEach((d) => { d.open = false; }); });
  await command('tool:mwall'); await tick('dc-mw-conf', true); ok(await dc(() => document.getElementById('dc-mw-k-along')?.value === '150'), 'the box brings class, castillo and dala'); await set('dc-mw-height', 2700); await shot('02-form.png');
  await plan(0); await hit([0, 0, 0]); await over([6000, 0, 0]); await shot('02-before.png'); await hit([6000, 0, 0]); await key('Enter'); let w = await last(); const id = w.id; ok(id !== id2 && w.way === 'confined' && w.conf.k.n === 4, 'two clicks make a confined wall', w); ok(!w.conf.class, 'no class is taken for granted');
  await plan(0); await shot('03-plan.png');

  // ================ a door and a window ================
  await view('3d'); await dc(() => { window.detailcraft.setTool('opening'); }); await settle(); const kind = async (v) => { await dc((k) => { const e = [...document.querySelectorAll('.dc-props select')].find((x) => [...x.options].some((o) => o.value === k)); e.value = k; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await settle(400); }; await kind('door'); const face = -w.piece.t / 2; await hit([1500, face, 1000]); await kind('window'); await hit([4500, face, 1500]); w = await of(id); ok(J(w.open?.map((o) => o.kind).sort()) === J(['door', 'window']), 'a door and a window', w.open);
  let c = await conf(id); ok(c.ks.filter((k) => k[1] === 'open').length === 4, 'a castillo at each side of them', c.ks); await pickWall(id); await shot('04-openings.png');

  // ================ back to a plain wall, and again ================
  const was = w.conf; await tick('dc-mwp-conf', false); w = await of(id); ok(!w.way && !w.conf, 'the wall is of pieces alone', w); await says('which is said', 'mas.conf.off'); await shot('05-plain.png'); await tick('dc-mwp-conf', true); w = await of(id); ok(w.way === 'confined' && J(w.conf) === J(was), 'and confined again, with what it had');

  // ================ its panel: class, places, checks ================
  await shot('06-panel.png'); await set('dc-mwp-class', 'small'); ok((await of(id)).conf.class === 'small', 'the class is changed'); await show('[data-mas-way]'); await settle(); await shot('07-class.png'); await set('dc-mwp-class', 'general');
  await show('[data-mas-places]'); await settle(); await shot('08-places.png'); await show('[data-mas-checks]'); await settle(); await shot('09-checks.png'); await show('[data-mas-conf-more]'); await settle(); await shot('10-more.png');
  { const n = await steps(); await show('[data-mas-places]'); await set('dc-mwp-add-k', 1500); await press('[data-mas-add="k"]'); ok(await steps() === n, 'no castillo in a door'); ok((await status()).length > 20, 'and it says why', await status()); await shot('11-refused.png'); }

  // ================ by a click ================
  await plan(0); await command('tool:mtie'); await says('the tool says what to click', 'app.tool.how.mtie');
  await over([2000, 26000, 0]); ok((await drawn()).lines + (await drawn()).faces > 0, 'the place shows before the click', await drawn()); await shot('12-tool.png'); const s1 = await steps(); await hit([2000, 26000, 0]); w = await of(id2); ok(w.conf.at?.length === 1 && near(w.conf.at[0], 2000, 40) && await steps() === s1 + 1, 'a click puts a castillo in, in one step', w.conf); await shot('13-in.png');
  await hit([w.conf.at[0], 26000, 0]); w = await of(id2); ok(!w.conf.at, 'a click on it takes it out', w.conf); await hit([3000, 26000, 0]); w = await of(id2); ok(w.conf.off?.length === 1, 'also one that the norm wants', w.conf); await undo(); ok(!(await of(id2)).conf.off, 'undone');
  await view('3d'); await hit([3000, 26000 - w.piece.t / 2, 1400]); w = await of(id2); ok(w.conf.off?.length === 1, 'and by a click on its concrete in 3D', w.conf); await undo(); await set('dc-mt-what', 'd'); await hit([1500, 26000 - w.piece.t / 2, 1400]); w = await of(id2); ok(w.conf.levels?.length === 1, 'a dala by a click in 3D', w.conf); await shot('14-dala.png'); await undo();
  await pickWall(id2); { const g = await dc(() => window.detailcraft.view.cornerGrips.list().filter((q) => q.part === 'k').map((q) => q.p)); ok(g.length === 1, 'the castillo between has a grip', g); if (g.length) { await drag(g[0], [g[0][0] - 400, g[0][1], g[0][2]], () => shot('15-drag.png')); w = await of(id2); ok(w.conf.at?.length === 1 && near(w.conf.at[0], 2600, 60), 'and goes with it', w.conf); await undo(); } }
  await show('[data-mas-places]'); await press('[data-mas-take^="k@3000"]'); await settle(500); await show('[data-mas-notes]'); await shot('16-taken.png'); ok((await text('[data-mas-notes]')).includes('NTC-M 2023'), 'what does not meet says its clause', await text('[data-mas-notes]')); await undo();

  // ================ two walls that cross ================
  await dc(() => { const m = window.detailcraft.model; m.change('w', (tx) => tx.addMasonry({ a: [3000, 24000], b: [3000, 28000], z0: 0, z1: 2700, piece: { ...m.state.masonry[0].piece }, way: 'confined', conf: {} })); }); const id3 = (await last()).id; await settle(500); ok((await conf(id2)).ks.some((k) => k[1] === 'cross') && (await conf(id3)).shared === 1, 'one castillo at the crossing, of both walls', [await conf(id2), await conf(id3)]);
  await pickWall(id3); await plan(0); await shot('17-cross.png'); await show('[data-mas-places]'); await settle(); await shot('18-cross-panel.png');

  // ================ the code, Problems, the lists ================
  const f0 = await file(); await command('codes'); await until(() => !!document.querySelector('dialog[open].dc-codes')); await show('[data-codes-row="masonry"]'); await settle(); await shot('19-codes.png'); await set('dc-codes-masonry', 'ntcm-2023'); await press('[data-codes-use="masonry"]'); ok(await dc(() => window.detailcraft.model.state.codes?.masonry) === 'ntcm-2023', 'the masonry code is chosen'); await set('dc-codes-masonry', ''); await press('[data-codes-use="masonry"]'); ok(await file() === f0, 'and none again: the same file'); await press('[data-codes="close"]');
  await dc(() => { document.querySelector('[data-tab="problems"]')?.click(); }); await settle(700); await show('.dc-report'); await settle(); await shot('20-problems.png');
  await dc(() => { document.querySelector('[data-tab="masonry"]').click(); }); await settle(700); ok(await dc(() => !!document.querySelector('[data-masonry-list="concrete"]')), 'the concrete of castillos and dalas is in the list'); await show('[data-masonry-list="walls"]'); await settle(); await shot('21-list.png'); await show('[data-masonry-list="concrete"]'); await settle(); await shot('22-concrete.png');
  await press('[data-masonry-bars]'); ok(await until(() => !!document.querySelector('dialog[open] svg, dialog[open] canvas'), null, 8000), 'the bending sheets open from the list'); await settle(1500); await shot('23-bending.png'); await dc(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); await settle();

  // ================ the drawings ================
  await dc(() => { window.detailcraft.act('drawings'); }); await until(() => !!document.querySelector('dialog[open] [data-sheet-gen-open]')); await settle(1500);
  const sheetsOf = await dc(() => { const s = [...document.querySelectorAll('dialog[open] select')].find((x) => [...x.options].some((o) => o.textContent.includes('MW-01'))); if (s) return [...s.options].map((o) => o.textContent.trim()).filter((x) => x.includes('MW-')); return [...document.querySelectorAll('dialog[open] button, dialog[open] li')].map((b) => b.textContent.trim()).filter((x) => /^MW-/.test(x)); }); ok(sheetsOf.length >= 3, 'each wall has its drawings', sheetsOf);
  for (const [i, name] of sheetsOf.entries()) { await dc((x) => { const s = [...document.querySelectorAll('dialog[open] select')].find((q) => [...q.options].some((o) => o.textContent.trim() === x)); if (s) { s.value = [...s.options].find((o) => o.textContent.trim() === x).value; s.dispatchEvent(new Event('change', { bubbles: true })); } else [...document.querySelectorAll('dialog[open] button, dialog[open] li')].find((b) => b.textContent.trim() === x)?.click(); }, name); await settle(900); await shot('24-sheet-' + (i + 1) + '.png'); }
  await dc(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); await settle();

  // ================ dark, and a phone ================
  await view('3d'); await pickWall(id); await dark(true); await shot('25-dark.png'); await dark(false);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200);
  await plan(0); await command('tool:mtie'); await set('dc-mt-what', 'k'); ok(await dc(() => document.documentElement.scrollWidth <= 391), 'the page is not wider than the phone', await dc(() => document.documentElement.scrollWidth)); await dc(() => { window.detailcraft.view.canvas.scrollIntoView({ block: 'center' }); }); await settle(400); await tap([1500, 26000, 0]); ok((await of(id2)).conf.at?.length === 1, 'a tap puts one in on a phone', (await of(id2)).conf); await pickWall(id2); await show('[data-mas-places]'); await settle(400); await shot('26-phone.png');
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
