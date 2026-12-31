#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// lane: browser
/**
 * browser-split-every.mjs: members and concrete columns cut every given length, in the real app as a person does it (edit-ui.js, rc-cut.js): the form, what it says while a length is typed, Start, End and the
 * cuts in the view and when they go away, the split and its one undo step, members that are left with their names, concrete columns and beams, many members, and a phone. The words are those of the language of the page.
 *
 *   node tools/detailcraft-test/browser-split-every.mjs [--base <address>] [--shots <dir>] [--browser <program>] [--port <number>]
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
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-split-every-'));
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
  const lines = () => dc(() => [...document.querySelectorAll('[data-split-preview] > *')].map((n) => n.textContent));
  const warned = () => dc(() => [...document.querySelectorAll('[data-split-preview] .dc-warn')].map((n) => n.textContent));
  const marks = () => dc(() => { const v = window.detailcraft.view, m = v.splitMarks?.(); return m ? { at: m.at.map((q) => q.text), lines: m.lines.length, drawn: v.overlay.children.length } : null; });
  /** How high the words of the marks are on the screen, in pixels. */
  const tall = () => dc(() => { const v = window.detailcraft.view, c = v.camera; v.render(); return v.overlay.children.filter((o) => o.isSprite && o.renderOrder === 25).map((o) => { const y = o.scale.y * v.root.scale.x, p = o.getWorldPosition(o.position.clone()); return Math.round(v.canvas.clientHeight * y / (c.isOrthographicCamera ? (c.top - c.bottom) / c.zoom : 2 * c.position.distanceTo(p) * Math.tan(c.fov * Math.PI / 360))); }); });
  const members = () => dc(() => window.detailcraft.model.state.members.map((m) => ({ id: m.id, l: Math.round(Math.hypot(...m.end.map((q, i) => q - m.start[i]))), x: [m.start[0], m.end[0]] })));
  const GO = '[data-edit-split] button[type="submit"]', off = () => dc((q) => document.querySelector(q)?.disabled, GO);
  /** Types in a box as a person does, without leaving it. */
  const type = async (id, s) => { await dc((i) => { const e = document.getElementById(i); e.focus(); e.select(); }, id); await send('Input.insertText', { text: s }); await settle(700); };
  const ids = await dc(() => { const D = window.detailcraft; let out; D.model.change('beams', (tx) => { const b = (y, L, turned) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [turned ? L : 0, y, 3000], end: [turned ? 0 : L, y, 3000] }); out = [b(0, 14400), b(3000, 9000, true), b(6000, 6000)]; }); D.setView('3d'); D.view.fit(); return out; });
  const M = ids.map((id) => ({ kind: 'member', id })); await settle(900);

  // ================ one beam ================
  await select([M[0]]);
  ok(await dc(() => { const s = document.getElementById('dc-ed-how'); return s.value === 'start' && [...s.options].some((q) => q.value === 'every') && document.getElementById('dc-ed-len').offsetParent === null; }), 'the form opens as before, with one more choice');
  await dc(() => { for (let d = document.querySelector('[data-edit-split]').closest('details'); d; d = d.parentElement?.closest('details')) d.open = true; window.detailcraft.act('split'); }); await set('dc-ed-how', 'every'); await settle(600);
  ok(await dc(() => document.getElementById('dc-ed-len').offsetParent !== null && document.getElementById('dc-ed-x').offsetParent === null), 'the choice shows its own boxes and puts away the others');
  let s = await lines(); ok(s.length === 2 && s[1].includes('2 × 6000 + 2400') && s[1].includes('14400'), 'what the beam would become is written under them', s);
  let k = await marks(); const [st, en] = [await t('app.member.start'), await t('app.member.end')]; ok(k?.at.join() === st + ',' + en && k.lines === 16, 'the view marks where it starts and ends, and two cuts', k); let px = await tall(); ok(px.length === 2 && px.every((v) => v >= 20 && v <= 28), 'the words are of one size on the screen', px); await shot('01-one.png');
  await dc(() => document.querySelector('[data-edit-split]').scrollIntoView({ block: 'start' })); await settle(); await shot('01-form.png');
  await set('dc-ed-rest', 'start'); await settle(400); ok((await lines())[1].includes('2400 + 2 × 6000'), 'the remainder at the start'); await set('dc-ed-rest', 'both'); await settle(400); ok((await lines())[1].includes('1200 + 2 × 6000 + 1200'), 'or at both ends'); await set('dc-ed-rest', 'end');
  await type('dc-ed-len', '5000'); ok((await lines())[1].includes('2 × 5000 + 4400') && await dc(() => document.activeElement.id === 'dc-ed-len' && document.activeElement.value === '5000'), 'it follows while a length is typed, and the typing goes on', await lines());
  await type('dc-ed-len', '14400'); const none = await t('edit.err.split-long', { L: '14400', len: '14400' }); ok((await lines()).some((q) => q.includes(none)) && await off(), 'nothing to cut: it says so and the button is off', await lines());
  await type('dc-ed-len', '50x'); ok(!(await lines()).length && !await off(), 'what is no length says nothing yet'); await type('dc-ed-len', '7100'); ok((await lines())[1].includes(await t('edit.split.every.short', { len: '200' })), 'a piece shorter than the beam is deep is told', await lines());
  await dc(() => window.detailcraft.setView('plan')); await settle(700); await type('dc-ed-len', '6000'); await dc(() => window.detailcraft.view.fit()); await settle(400); px = await tall(); ok((await marks())?.at.length === 2 && px.length === 2 && px.every((v) => v >= 20 && v <= 28), 'they are in the plan too, as large', px); await shot('02-plan.png'); await dc(() => { window.detailcraft.setView('3d'); window.detailcraft.view.fit(); }); await settle(600);
  await set('dc-ed-how', 'equal'); ok(!await marks(), 'another choice takes the marks away'); await set('dc-ed-how', 'every'); await settle(400); ok(!!await marks(), 'and back again');
  await dc(() => document.activeElement?.blur()); await select([M[1]]); await settle(400); ok(!await marks() && (await lines())[1].includes('6000 + 3000'), 'another member: what it would become, and no marks until the form is used', await marks());
  await select([M[0]]); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(500); ok(!!await marks(), 'using the form shows them'); await dc(() => window.detailcraft.setTool('beam')); await settle(300); ok(!await marks(), 'another tool takes them away'); await dc(() => window.detailcraft.setTool('select'));
  await select([M[0]]); let n0 = await steps(); await dc(() => document.getElementById('dc-ed-len').focus()); await key('Enter'); await settle(700);
  let all = await members(); ok(all.length === 5 && all.filter((m) => m.x[1] <= 14400 && m.l === 6000).length >= 3 && all.some((m) => m.l === 2400) && await steps() === n0 + 1, 'Enter splits it: 6000, 6000 and 2400, in one undo step', all); await says('the line says how many pieces', 'edit.done.split', { n: 1, pieces: 3 });
  s = await lines(); ok(s.length === 1 && s[0].includes(await t('edit.done.split', { n: 1, pieces: 3 })) && !(await warned()).length && await off() && !await marks(), 'the form says it too, with no warning about the new pieces', [s, await warned()]); await shot('02-done.png');
  await dc(() => { const e = document.getElementById('dc-ed-len'); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); e.focus(); }); await settle(500); await type('dc-ed-len', '3000'); s = await lines(); ok(s.length === 4 && s[1].includes('2 × 3000') && !await off(), 'used again, it says what the pieces would become', s); await type('dc-ed-len', '6000');
  await undo(); ok((await members()).length === 3, 'one undo puts it back');
  await dc(() => document.activeElement?.blur()); await select([M[1]]); await select([M[2]]); s = await lines(); ok(s.length === 1 && s[0].includes(await t('edit.err.split-long', { L: '6000', len: '6000' })) && !(await warned()).length, 'a beam that is short enough, only selected: said without a warning', [s, await warned()]); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(400); ok((await warned()).length === 1, 'and with one once the form is used');

  // ================ several, and those that are left ================
  await dc((id) => window.detailcraft.model.change('hole', (tx) => tx.addHole(id, { face: 'web', x: 6000, y: 0, d: 22 })), ids[0]); await select(M); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(700); const called = await dc((l) => l.map((id) => window.detailcraft.marks?.partMark?.get(id) || ''), ids);
  s = await lines(); const why0 = await t('edit.err.split-at', { at: '6000', why: await t('edit.err.split-hole') }), why2 = await t('edit.err.split-long', { L: '6000', len: '6000' });
  ok(s.length === 4 && s[1].includes(why0) && s[2].includes('6000 + 3000') && s[3].includes(why2), 'three beams, each on a line: one cut through a hole, one split, one not longer', s); ok((await marks()).at.length === 6 && !await off(), 'the ends of all three are marked'); await dc(() => document.querySelector('[data-split-preview]').scrollIntoView({ block: 'center' })); await settle(); await shot('03-three.png');
  await press(GO); all = await members(); const said = await status(); ok(all.length === 4 && said.includes(why0.replace(/\.$/, '')) && said.includes(why2.replace(/\.$/, '')), 'one is split, and the line names the two that are left with their reasons', said); s = await lines(); ok(s.length === 3 && s[1].includes(why0) && s[2].includes(why2) && (await warned()).length === 2, 'and so does the form', s); const before = (await dc(() => document.querySelector('[data-split-preview]').textContent)); ok([0, 2].every((i) => !called[i] || (before.includes(called[i] + ' ') && said.includes(called[i] + ' '))), 'by the names they had before', [called, before, said]); await shot('04-said.png'); await undo();
  await select([M[0], M[2]]); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(600); ok(await off() && (await members()).length === 3, 'when none can be split the button is off');
  // somebody else changes the model while the form is open
  await dc((id) => window.detailcraft.model.change('by another', (tx) => { const m = tx.s.members.find((q) => q.id === id); tx.updateMember(id, { holes: [], end: [20000, 0, 3000], start: m.start }); }), ids[0]); const followed = await until(() => [...document.querySelectorAll('[data-split-preview] > *')].some((q) => q.textContent.includes('3 × 6000 + 2000')) && !document.querySelector('[data-edit-split] button[type="submit"]').disabled, null, 6000); ok(followed, 'a change of the model by another is followed', await lines());

  // ================ concrete ================
  const col = await dc(() => { const D = window.detailcraft; let c, b; D.model.change('column', (tx) => { c = tx.addRc({ kind: 'column', x: 0, y: -6000, z0: 0, z1: 12000, w: 500, d: 500 }); b = tx.addRc({ kind: 'beam', a: [4000, -6000, 3000], b: [16000, -6000, 3000], w: 300, h: 600 }); }); return { c, b }; });
  const RC = (id) => ({ kind: 'rc', id }); await select([RC(col.c)]); await dc(() => window.detailcraft.act('split')); await type('dc-ed-len', '3000'); s = await lines();
  ok(s.length === 2 && s[1].includes('4 × 3000') && s[1].includes((await t('edit.split.rc.lap', { mm: '~' })).split('~')[0]) && (await marks())?.lines === 24, 'a column: four of 3 m with the lap over each joint', s); await dc(() => { window.detailcraft.view.fit(); document.querySelector('[data-edit-concrete]').scrollIntoView({ block: 'end' }); }); await settle(500); await shot('05-column.png');
  n0 = await steps(); await press(GO); const rc = await dc(() => window.detailcraft.model.state.rc.elements.filter((e) => e.kind === 'column').map((e) => [e.z0, e.z1, e.top])); ok(rc.length === 4 && rc[3][1] === 12000 && await steps() === n0 + 1, 'four columns one on another, in one undo step', rc); await undo();
  await select([RC(col.b)]); ok(await dc(() => !document.querySelector('[data-edit-concrete]')), 'a concrete beam alone has no such form'); await dc(() => window.detailcraft.act('split')); await settle(); await says('and Split says why', 'edit.err.split-rc-beam');
  await select([RC(col.c), RC(col.b)]); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(600); s = await lines(); ok(s.length === 3 && s[2].includes(await t('edit.err.split-rc-beam')), 'with a column it is named with the reason', s);
  await select([M[1], RC(col.c)]); await type('dc-ed-len', '3000'); await press(GO); ok((await members()).length === 5 && await dc(() => window.detailcraft.model.state.rc.elements.length) === 5, 'steel and concrete together, in one click', await status()); await undo(); ok((await members()).length === 3 && await dc(() => window.detailcraft.model.state.rc.elements.length) === 2, 'and one undo');

  // ================ many ================
  const many = await dc(() => { const D = window.detailcraft, out = []; D.model.change('many', (tx) => { for (let i = 0; i < 300; i++) out.push(tx.addMember({ type: 'beam', profile: 'W12x26', start: [30000, i * 400, 0], end: [40000, i * 400, 0] })); }); return out; }), MM = many.map((id) => ({ kind: 'member', id }));
  await select(MM); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(900); s = await dc(() => document.querySelector('[data-split-preview]').textContent); ok(s === await t('edit.split.every.lots', { n: 300 }) && !await marks(), '300 members: only how many they are', s);
  await select(MM.slice(0, 30)); await dc(() => document.getElementById('dc-ed-len').focus()); await settle(900); ok((await lines()).length === 14 && !await marks(), '30: twelve lines, and how many more', await lines());
  await type('dc-ed-len', '100'); s = await lines(); ok(s[0] === await t('edit.err.split-total', { n: 3000, max: 2000 }) && await off(), 'more pieces than one split makes: the form says so and the button is off', s[0]); await type('dc-ed-len', '6000'); await undo();

  // ================ a phone ================
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true }); await settle(1200);
  await select([M[1]]); await dc(() => window.detailcraft.act('split')); await settle(900); ok(await dc(() => { const r = document.getElementById('dc-ed-len').getBoundingClientRect(); return r.width > 40 && r.height > 10; }), 'on a phone Split opens the form'); await type('dc-ed-len', '4000'); await dc(() => document.querySelector('[data-split-preview]').scrollIntoView({ block: 'center' })); await settle(500); await shot('06-phone.png');
  const fits = await dc(() => [...document.querySelectorAll('[data-edit-split] *')].filter((n) => n.offsetParent && !n.matches('option')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }).map((n) => n.tagName + '#' + n.id + ' ' + n.textContent.slice(0, 30)));
  ok(!fits.length && (await lines())[1]?.includes('2 × 4000 + 1000') && await dc(() => document.getElementById('dc-ed-len').offsetParent !== null), 'at 390 px the form fits the width and says the same', [fits, await lines()]);
  await press(GO); ok((await members()).length === 5, 'and splits', await status()); await settle(400); ok(await dc(() => { const b = document.querySelector('[data-split-preview]'), r = b.getBoundingClientRect(), p = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height, 20) / 2); return r.height > 10 && r.top >= 0 && r.bottom <= innerHeight && b.contains(p); }) && !(await warned()).length, 'what became of it can be read on the phone', await lines()); await shot('07-phone-done.png'); await undo();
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
