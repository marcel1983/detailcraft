#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-masonry.mjs: the codes of a project (codes/codes-ui.js) and the walls of block and brick (mas/mas-ui.js) in the real app, with the pointer and the keys as a person uses them: a code changed and
 * undone; walls by clicks, with a door and a window, another piece and bond, the offered length, the grips, made from a generic wall, their list, their drawing, a dark page and a phone.
 *
 *   node tools/detailcraft-test/browser-masonry.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]      as in browser-gwall.mjs, in any language
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, or = null) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const LAB = 'https://getcadcraft.com/lab/detailcraft?space=paper', BASE = arg('--base', LAB), SHOTS = arg('--shots'), PORT = Number(arg('--port', '9573'));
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-masonry-'));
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
  const plan = async (i = 0) => { await dc((k) => { window.detailcraft.setView('plan'); const v = document.querySelector('[data-vlevel]'); v.value = v.options[k].value; v.dispatchEvent(new Event('change', { bubbles: true })); }, i); await settle(600); await dc(() => { window.detailcraft.view.fit(); }); await settle(400); };
  const J = JSON.stringify;
  const command = async (act) => { await dc((a) => { document.querySelector('[data-act="' + a + '"]').click(); }, act); await settle(400); };

  const codes = () => dc(() => { const s = window.detailcraft.model.state; return [s.analysis?.steel?.code || s.analysis?.code || '', s.rc?.settings?.code || '']; }), option = (id, v) => set(id, v), text = (q) => dc((s) => document.querySelector(s)?.textContent || '', q);
  const dark = async (on) => { await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: on ? 'dark' : 'light' }] }); await settle(800); };

  await dc(() => { document.querySelector('[data-act="sample"]').click(); });
  ok(await until(() => window.detailcraft.model.state.members.length > 5), 'the sample opens'); await settle(1500); await noCard();
  const appUrl = await dc(() => performance.getEntriesByType('resource').map((r) => r.name).find((r) => /\/i18n\.js(\?|$)/.test(r)).replace(/i18n\.js.*$/, ''));
  ok(!await dc(() => 'masonry' in window.detailcraft.model.state), 'a model without them has no list of them');

  // ================ the codes of the project ================
  const s0 = await steps(), file0 = await dc(() => window.detailcraft.model.toJSON()); await command('codes'); ok(await until(() => !!document.querySelector('dialog[open].dc-codes')), 'the line under the name of the model opens the codes'); await shot('01-codes.png');
  ok(await steps() === s0, 'looking changes nothing'); await set('dc-codes-steel', 'en'); await set('dc-codes-concrete', 'ec2'); await settle(600); await shot('02-codes-diff.png');
  ok((await text('[data-codes-diff="steel"]')).length > 5 && (await text('[data-codes-diff="concrete"]')).length > 5 && await steps() === s0, 'what would change is said before it is done');
  await press('[data-codes-use="concrete"]'); ok(await steps() === s0 + 1 && (await codes())[1] === 'ec2', 'one undo step', await codes()); await shot('03-codes-used.png'); await press('[data-codes="close"]'); ok(!await dc(() => !!document.querySelector('dialog[open]')), 'it closes');
  await undo(); ok(await dc((f) => window.detailcraft.model.toJSON() === f, file0), 'undo gives the same file back');

  // ================ drawn by clicks ================
  await plan(0); await dc(() => { const d = document.querySelector('.dc [data-act="tool:mwall"]')?.closest('details'); if (d) d.open = true; }); await settle(300); await shot('03-menu.png'); await dc(() => { document.querySelectorAll('.dc details.dc-menu[open]').forEach((d) => { d.open = false; }); }); await command('tool:mwall'); ok(await tool() === 'mwall', 'the Place menu starts the tool', await tool()); await says('and it says what to click', 'app.tool.how.mwall'); await settle(300); await shot('04-tool.png');
  ok((await text('.dc-props + .dc-note, [data-mas-proposal]')).length > 0, 'the sizes are to be verified'); await set('dc-mw-height', 2425);
  await hit([0, 0, 0]); await says('the first click asks for the other end', 'gwall.first'); await over([6000, 0, 0]); ok((await drawn()).faces > 0, 'the wall shows before the click', await drawn()); await shot('05-before.png');
  await hit([6000, 0, 0]); let w = await last(); ok(w && J([w.a, w.b, w.z1, w.piece.key, w.bond]) === J([[0, 0], [6000, 0], 2425, 'block15', 'running']), 'two clicks make a wall', w); await says('and the next one goes on', 'gwall.next');
  await hit([6000, 7000, 0]); ok((await walls()).length === 2, 'the next click, the next wall'); await key('Backspace'); ok((await walls()).length === 1, 'Backspace takes it back'); await key('Enter'); await says('Enter ends the chain', 'rc.draw.chain-end'); const id = w.id;
  await hit([12000, 0, 0]); await hit([12000, 7000, 0]); await hit([6000, 7000, 0]); await hit([12000, 0, 0]); ok((await walls()).length === 4, 'a closed chain', (await walls()).length); await says('says that corners are not worked out', 'mas.corners'); await undo(); await undo(); await undo();

  // ================ a door and a window ================
  await view('3d'); await dc(() => { window.detailcraft.setTool('opening'); }); await settle(); await set('dc-open-kind', 'door'); await shot('06-opening.png');
  await over([1500, -75, 1000]); ok((await drawn()).lines > 0, 'the opening shows before the click', await drawn()); await hit([1500, -75, 1000]); w = await last(); ok(w.open?.length === 1, 'a door by one click', w.open); await says('it is said', 'mas.open.done');
  await dc((k) => { const e = [...document.querySelectorAll('.dc-props select')].find((x) => [...x.options].some((o) => o.value === k)); if (e) { e.value = k; e.dispatchEvent(new Event('change', { bubbles: true })); } }, 'window'); await settle(400); await hit([4300, -75, 1500]); w = await last(); ok(w.open?.length === 2, 'and a window', w.open); await shot('07-openings.png');

  // ================ its panel ================
  await pickWall(id); await shot('08-panel.png'); ok((await text('[data-mas-said]')).length > 10, 'what it takes is said', await text('[data-mas-said]'));
  const steps1 = await steps(); await option('dc-mwp-piece', 'block12'); w = await last(); ok(w.piece.key === 'block12' && w.piece.t === 120, 'another piece', w.piece); await dc(() => { document.querySelector('[data-mas-more]').open = true; }); await settle(); await option('dc-mwp-bond', 'stack'); w = await last(); ok(w.bond === 'stack', 'another bond', w.bond); await shot('09-stack.png'); await option('dc-mwp-bond', 'running'); ok(await steps() === steps1 + 3, 'each one undo step');
  await option('dc-mwp-len', 5900); await settle(); await shot('10-advice.png'); const offers = await dc(() => [...document.querySelectorAll('[data-mas-len]')].map((b) => b.dataset.masLen)); ok(offers.length > 0, 'lengths that need no cut are offered', await text('[data-mas-fit]')); await press('[data-mas-len]'); w = await last(); ok(near(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), +offers[0], 0.1), 'and one click takes it', w.b); await says('which is said', 'mas.fit.done', { l: offers[0] }); await shot('11-length.png');
  // the door to a joint, and its head on a course
  await dc(() => { document.querySelectorAll('[data-mas-opening]').forEach((d) => { d.open = true; }); }); await settle(); await shot('12-door.png'); if (await dc(() => !!document.querySelector('[data-mas-open-at]'))) { const at = await dc(() => document.querySelector('[data-mas-open-at]').dataset.masOpenAt); await press('[data-mas-open-at]'); w = await last(); ok(w.open.some((o) => near(o.at, +at, 0.2)), 'an opening goes to a joint', w.open); }

  // ================ from a generic wall ================
  await dc(() => { const m = window.detailcraft.model; m.change('g', (tx) => tx.addGeneric({ type: 'masonry', a: [0, 7000], b: [6000, 7000], z0: 0, z1: 3000, t: 150 })); const g = m.state.genericWalls.at(-1); window.detailcraft.setTool('select'); window.detailcraft.setSelection([{ kind: 'gwall', id: g.id }]); }); await settle(500); await shot('14-generic.png');
  await press('[data-mas-detail]'); w = await last(); ok((await walls()).length === 2 && !await dc(() => window.detailcraft.model.state.genericWalls?.length) && w.piece.t === 143, 'a generic wall is laid by pieces', w); await says('and what its thickness is now', 'mas.detail.thick', { a: '150', b: '143' });

  // ================ the grips ================
  { const at = await dc(() => window.detailcraft.view.cornerGrips.list().map((g) => ({ part: g.part, p: g.p, mw: !!g.mw }))); ok(at.length && at.every((g) => g.mw) && at.some((g) => g.part === 't'), 'a wall has its grips', at); const top = at.find((g) => g.part === 't'); await drag(top.p, [top.p[0], top.p[1], top.p[2] + 600]); w = await last(); ok(w.z1 > 2500, 'the top goes up with its grip', w.z1); await shot('13-higher.png'); await undo(); }

  // ================ the lists, the drawing, the problems ================
  await dc(() => { document.querySelector('[data-tab="masonry"]').click(); }); await settle(500); ok(await dc(() => document.querySelectorAll('[data-masonry-list]').length) >= 2, 'the lists are in their tab'); await dc(() => document.querySelector('[data-masonry-list]').scrollIntoView({ block: 'start' })); await settle(); await shot('15-list.png');
  await dc(() => { window.detailcraft.act('drawings'); }); ok(await until(() => !!document.querySelector('dialog[open] [data-sheet-gen-open]')), 'the drawings open'); await settle(1500);
  ok(await dc(() => { const s = [...document.querySelectorAll('dialog[open] select')].find((x) => [...x.options].some((o) => o.textContent.includes('MW-01'))); if (s) { s.value = [...s.options].find((o) => o.textContent.includes('MW-01')).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; } const b = [...document.querySelectorAll('dialog[open] button, dialog[open] li')].find((x) => x.textContent.includes('MW-01')); b?.click(); return !!b; }), 'its drawing is in the list'); await settle(1500); await shot('16-sheet.png'); await dc(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); await settle();

  { await dc(() => { document.querySelector('[data-tab="clashes"]').click(); }); await settle();
    const own = await dc(async (u) => { const M = await import(u), m = window.detailcraft.model; m.change('rules', (tx) => M.setRules(tx, M.DEFAULT_RULES.slice(0, 3).map((r) => ({ ...r })))); await new Promise((r) => setTimeout(r, 900)); const b = document.querySelector('[data-rule-masonry]'); b?.click(); await new Promise((r) => setTimeout(r, 600)); return { there: !!b, rules: (m.state.clashRules || []).filter((r) => r.b === 'masonry' || r.a === 'masonry').length, gone: !document.querySelector('[data-rule-masonry]') }; }, appUrl + 'clash-rules.js');
    ok(own.there && own.rules > 0 && own.gone, 'a project with clash rules of its own can add those of these walls', own); await shot('16-clash.png'); await undo(); await undo(); }

  // ================ dark, and a phone ================
  await pickWall(id); await dark(true); await shot('17-dark.png'); await dark(false);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200);
  await plan(0); await command('tool:mwall'); await settle(500); ok(await dc(() => document.documentElement.scrollWidth <= 391), 'the page is not wider than the phone', await dc(() => document.documentElement.scrollWidth)); const m0 = (await walls()).length;
  await dc(() => { window.detailcraft.view.canvas.scrollIntoView({ block: 'center' }); }); await settle(400); await tap([12000, 0, 0]); await tap([12000, 7000, 0]); ok((await walls()).length === m0 + 1, 'two taps make a wall on a phone'); await press('[data-mas-end]'); await says('and a button ends the chain', 'rc.draw.chain-end'); await pickWall((await last()).id); await dc(() => { document.querySelector('[data-mas-props]')?.scrollIntoView({ block: 'center' }); }); await settle(400); await shot('18-phone.png');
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
