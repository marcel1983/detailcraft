/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central.js — a window whose model is a project on the shop's own server (server/). Loaded only by a page that server gave (<meta name="dc-central">); every other window never reads it.
 *
 * The work itself is the live sharing there is (live.js, live-client.js): this module opens the session on the server, and adds what a shop needs around it:
 *   - what the server says beside the session: why an edit was put back, what one may do here (`warn` { dc: … }), and the pictures, drawings and issued sheets that are too large for an edit
 *   - work without connection: every edit the server has not answered is kept in this browser, and goes in when the server is there again, also when the page was closed in between
 *   - undo of an edit that was never sent
 *   - what is outside the person's rights is said at once, before it is sent (central-early.js)
 *   - the pieces others have reserved for a time (reserve.js): .held, and .serverNow() the server's time; the windows for it are in reserve-ui.js
 *   - what is asked of the owner of a reserved piece (reserve-ask.js): .asks { to, mine, whole }, as the server says it, and with each entry of .refused that somebody's reservation stopped its steps (`ask`), so that they can be asked for; the windows are in asks-ui.js
 *   - the question before a large delete (central-hold.js); the words are in central-ui.js, which gives them with .answerWith(fn)
 *
 *   startCentral(app, fileHost, meta) → Central     meta: { project, name, user, shown, build (the version of the program the page is from: server/program.mjs) }
 *   Central: .status 'joining' | 'on' | 'away' | 'out' · .rights · .phases · .kinds · .zones, .places (their corners; null: all) · .waiting (edits not answered) · .refused [{ label, text, at }], .told (the same, of what others did or ask: nothing was undone; .note(text ..) puts them there) · .people · .on(fn) · .save() · .read(path) · .copyOfMine() → the file of the
 *            window's model as it was before edits were put back, or null · .again() · .on
 *   Kept (work kept in the browser; `box` { list(), put(rec), drop(id) }, indexedBox() the browser's own)      offlineUndo(model, client, isAway)      whyText(b, label), overText(b), takenText(b) → plain words
 */
import { t, has } from './i18n.js';
import { thing, FIELD, plainly, whyMore, nearText } from './central-words.js';
import { createLiveAdapter, newerEdit } from './live.js';
import { holdLarge } from './central-hold.js';
import { refuseEarly } from './central-early.js';
import { Model } from './model.js';
import { readZones } from './zone-shape.js';
import { Held } from './reserve.js';
import { follows, makes } from './reserve-ask.js';
import { saysRes } from './reserve-words.js';

const HASH = /^cc53-[0-9a-f]{14}$/, MESSAGE = 30e6, BEAT = 5000, STALE = 16000;

/** Why the server put an edit back, in plain words. */
export function whyText(b, label = '') {
  const what = label || t('central.edit'), by = b?.by || t('live.someone'), k = 'central.why.' + (b?.code || 'invalid');
  if (b?.code === 'right') return t('central.why.right', { what, right: t('central.right.' + (b.right || 'detail')) });
  if (b?.code === 'kind') return t('central.why.kind', { what, kind: t(has('central.kind.' + b.kind) ? 'central.kind.' + b.kind : 'central.kind.base') });
  if (b?.code === 'big' || b?.code === 'big-manage') return t(k, { what, n: b.num || 0, of: b.of || 0 });
  const zone = whyMore(b, what); if (zone) return zone;
  if (b?.code === 'whole') return t('central.why.whole', { what });
  return t(has(k) ? k : 'central.why.invalid', { what, by, phase: b?.phase || 0, piece: b?.what || '' });
}

/** What somebody wrote over without having seen it, a line for each thing: { by, n, list: [{ what, how, field, to }] }. */
export function overText(b) {
  const by = String(b.by || '') || t('live.someone'), list = Array.isArray(b.list) ? b.list.slice(0, 20) : [], l = list.filter((x) => x?.what && typeof x.what === 'object').map((x) => x.how === 'del' ? t('central.over.del', { by, what: thing(x.what) }) : 'to' in x ? t('central.over.set', { by, what: thing(x.what), field: FIELD(x.field, x.what.list), to: plainly(x.to, x.field) }) : t('central.over.some', { by, what: thing(x.what), field: FIELD(x.field, x.what.list) }));
  if (b.n > list.length) l.push(t('central.over.rest', { by, n: b.n - list.length })); return l;
}

/** Somebody took changes of this person back (server/take-back.mjs). */
export const takenText = (b) => { const d = new Date(b.at); return t('central.undo.told', { by: String(b.by || '') || t('live.someone'), at: Number.isNaN(+d) ? '' : d.toLocaleString(globalThis.document?.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }) }); };
/** What whoever manages is told of a large delete. */
export const bigText = (b) => { const d = new Date(b.at), at = Number.isNaN(+d) ? '' : d.toLocaleString(globalThis.document?.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }); return t(b.g === 'joints' ? 'central.big.told.joints' : 'central.big.told', { by: String(b.by || '') || t('live.someone'), n: Number(b.n) || 0, of: Number(b.of) || 0, at }); };

// ---- work kept in the browser ----
export function indexedBox(name = 'detailcraft-central', idb = globalThis.indexedDB) {
  let db = null;
  const open = () => (db ||= new Promise((ok, no) => { const r = idb.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('work', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }).catch((e) => { db = null; throw e; }));
  const run = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const x = d.transaction('work', mode), q = f(x.objectStore('work')); x.oncomplete = () => ok(q?.result); x.onabort = x.onerror = () => no(x.error || new Error('storage')); }); };   // i18n-ignore: a console note
  return { list: () => run('readonly', (s) => s.getAll()), put: (r) => run('readwrite', (s) => s.put(r)), drop: (id) => run('readwrite', (s) => s.delete(id)) };
}
/** One window's part of it: a record while there are edits without an answer, none otherwise. */
export class Kept {
  constructor(box, who, { now = Date.now, wait = (f, ms) => setTimeout(f, ms), flags = globalThis.localStorage } = {}) { Object.assign(this, { box, who, now, wait, flags }); this.saved = null; this.failed = false; this.job = Promise.resolve(); this.timer = null; }
  /** Work a closed window left, the oldest first. One that is open says so every few seconds. */
  async left() { const all = await this.box.list(); return all.filter((r) => r?.project === this.who.project && r.user === this.who.user && Array.isArray(r.pending) && r.pending.length && r.id !== this.saved && (this.now() - r.beat > STALE || this._flag(r.id))).sort((a, b) => a.at - b.at); }
  _flag(id) { try { return this.flags?.getItem('dc-central-closed:' + id) === '1'; } catch { return false; } }
  /** The window closes (at once, while there is no time to write): the next one need not wait to see that it is gone. */
  closing() { try { if (this.saved) this.flags?.setItem('dc-central-closed:' + this.saved, '1'); } catch { /* it is found by its age */ } }
  /** This window has it now. */
  take(rec) { this.saved = rec.id; this.at = rec.at; this.copy = rec.copy; try { this.flags?.removeItem('dc-central-closed:' + rec.id); } catch { /* none */ } }
  /** Notes what waits now. `file`: the model as text, made only when asked (it is large). */
  note(client, file = null) {
    if (this.timer) { this.file ||= file; return; }
    this.file = file; this.timer = this.wait(() => { this.timer = null; const f = this.file; this.file = null; this.job = this.job.then(() => this._write(client, f)); }, 120);
  }
  async _write(c, file) {
    const own = c.pending.filter((p) => !p.by || p.by === c), id = [this.who.project, this.who.user, c.c].join('/');
    try {
      if (!c.c) return;
      if (!own.length) { if (this.saved) await this.box.drop(this.saved); this.saved = null; this.at = null; this.failed = false; return; }
      const keep = this.saved === id ? this.copy : null; this.copy = file ? file() : keep;
      await this.box.put({ id, ...this.who, c: c.c, token: c.token, q: c.q, n: c.n, at: this.at ||= this.now(), beat: this.now(), copy: this.copy || '', pending: own.map(({ n, label, ops, inverse, touched, kind, seen, big }) => ({ n, label, ops, inverse, touched, kind, seen, ...(big ? { big } : {}) })) });
      this.saved = id; this.failed = false;
    } catch (e) { this.failed = true; console.warn('DetailCraft: work kept in the browser —', e?.message || e); }   // i18n-ignore: a console note
  }
}

/** Undo while there is no connection: the last edit that was never sent is simply taken back; the ones before it are asked of the server when it is there. */
export function offlineUndo(model, client, isAway, changed = () => {}) {
  const undo = model.undo, redo = model.redo, was = Object.getOwnPropertyDescriptor(model, 'canRedo'), wasUndo = Object.getOwnPropertyDescriptor(model, 'canUndo');
  let floor = 0, back = []; const redone = new Map();
  client.on?.('refused', (r) => { if ((r.reason === 'asked' || r.reason === 'reserved') && redone.has(r.n)) back.push(redone.get(r.n)); redone.delete(r.n); });   // he said no to the question, or the piece is reserved: it can still be redone
  const last = () => { const p = client.pending.at(-1); return p && p.kind === 'do' && p.n > floor && p.applied ? p : null; };
  model.undo = () => {
    if (!isAway()) return undo();
    const p = last();
    if (!p) return null;
    client.pending.pop(); client.adapter.apply(p.inverse, 'rollback'); back.push({ label: p.label, ops: p.ops, inverse: p.inverse });
    model.emit('undo'); changed(); return p.label;
  };
  model.redo = () => {
    if (!isAway()) return redo();
    const s = back.pop();
    if (!s) return null;
    const rest = back; client.adapter.apply(s.ops, 'redo'); const n = client.localChange(s); back = rest; redone.set(n, s);
    model.emit('redo'); changed(); return s.label;
  };
  Object.defineProperty(model, 'canUndo', { configurable: true, get: () => (isAway() ? !!last() : wasUndo ? wasUndo.get.call(model) : false) });
  Object.defineProperty(model, 'canRedo', { configurable: true, get: () => (isAway() ? back.length > 0 : was ? was.get.call(model) : false) });
  const change = client.localChange.bind(client);
  client.localChange = (step, kind, of) => { if (!back.includes(step)) back = kind === undefined || kind === 'do' ? [] : back; return change(step, kind, of); };
  return { gone: () => { floor = client.n; back = []; redone.clear(); }, back: () => { back = []; } };
}

/** An edit the line could not carry is put back here, before it is sent again and again. */
function holdSize(client, tell) {
  const send = client.sendEdit.bind(client), big = new Set();
  client.sendEdit = (p) => {
    if (p.size === undefined) { let n = 0; for (const op of p.ops) n += op.v === undefined ? 100 : JSON.stringify(op.v).length + 100; for (const x of p.ops[0]?.texts || []) n += x.length; p.size = n; }
    if (p.size > MESSAGE) { if (!big.has(p.n)) { big.add(p.n); tell(p.n); client.inbox.push({ refuse: true, n: p.n, reason: 'large' }); client.flushSoon(); } return; }
    send(p);
  };
}

export async function startCentral(app, fileHost, meta, { win = globalThis, box = null, get = (...a) => win.fetch(...a) } = {}) {
  const fns = new Set(), why = new Map(), base = '/api/p/' + meta.project;
  let client = null, token = '', leftover = null, mine = null, asks = null, kept = null, undoer = null, more = 0, last = null, hold = null, answer = null, ahead = 0;
  const asker = new Promise((ok) => { answer = ok; });   // the window that asks is made a little later than the session
  const C = {
    ...meta, status: 'joining', reason: '', rights: null, phases: null, kinds: null, zones: null, places: null, guard: null, held: new Held(), asks: { to: [], mine: [], whole: [] }, onAsk: () => {}, serverNow: () => Date.now() + ahead, get, note: (...l) => { C.told = [...l.map((text) => ({ label: '', text, at: Date.now() })), ...C.told].slice(0, 200); say(); }, refused: [], told: [], out: false, answerWith: (f) => answer(f), get asking() { return !!hold?.asking; },
    get active() { return !!client && !client.final; }, get client() { return client; },
    get waiting() { return client ? client.pending.length : 0; }, get people() { return client ? [...client.peers.values()].filter((p) => p.state !== 'gone' && p.c !== client.c).map((p) => p.name) : []; },
    get unkept() { return !!kept?.failed && C.waiting > 0; }, get others() { return more; },
    on: (f) => { fns.add(f); return () => fns.delete(f); }, copyOfMine: () => mine,
    save, again: () => win.location.reload(), post, read, leftover: () => leftover, clearRefused: () => { C.refused = []; C.told = []; mine = null; say(); },
    dropLeft: async () => { if (leftover) await kept.box.drop(leftover.id); leftover = null; say(); },
  };
  /** An edit that somebody's reservation stopped is still whole when the reason comes: its steps are what is asked for. */
  const because = (n, b) => { const p = ['reserved', 'deleted', 'renamed', 'invalid'].includes(b?.code) ? client?.pending.find((x) => x.n === n) : null; why.set(n, p ? { ...b, ops: p.ops } : b); };
  /** One that is about something an earlier one of his made, and that one was put back for a reservation: it goes with it, and nobody deleted anything. */
  const goesWith = (b) => { if (b.code === 'reserved' || !b.ops) return b; const x = C.refused.find((r) => r.ask && follows(b.ops, makes(r.ask.ops))); return x ? { code: 'after', by: x.ask.by, until: x.ask.until, what: x.ask.what, near: x.ask.near, ops: b.ops } : { ...b, ops: null }; };
  const say = () => { for (const f of fns) { try { f(C); } catch (e) { console.warn(e); } } };
  const state = (s, reason = '') => { if (C.status === s && C.reason === reason) return; C.status = s; C.reason = reason; say(); };
  async function post(path, body, type = 'json') {
    const r = await get(path, { method: 'POST', headers: { 'X-DC-Token': token, 'Content-Type': 'application/octet-stream' }, body: type === 'json' ? JSON.stringify(body) : body });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error('refused'), { code: j.error || 'failed', more: j }); }
    return r;
  }
  /** What the server says of this project ('' its versions, 'file/<q>' a version), as text. */
  async function read(path) { const r = await get(base + (path ? '/' + path : '')); if (!r.ok) throw new Error('refused'); return r.text(); }
  /** Ctrl+S: there is nothing to save, and it says where the work is. */
  function save() {
    const n = C.waiting;
    app.print(C.status === 'on' ? t(n ? 'central.save.going' : 'central.save.on', { n, name: meta.name }) : t(C.unkept ? 'central.save.unkept' : 'central.save.away', { n }));
    return C.status === 'on' && !n;
  }
  const clean = () => { const m = app.model; if (client && !client.final && !client.pending.length && C.status === 'on' && m.dirty) { m.markSaved(); app.central?.saved?.(); } };
  /** The window's model as a file that says where it is from. */
  const asFile = () => { const m = new Model(); m.load(app.model.toJSON()); m.state.copyOf = { project: meta.project, q: client.q }; return m.toJSON(); };

  // ---- pictures, drawings and issued sheets that do not fit in an edit ----
  const asked = new Set(), failed = new Map();
  async function fetchTexts() {
    const a = client?.adapter;
    if (!a || client.final) return;
    const want = a.lacking().filter((h) => HASH.test(h) && !asked.has(h) && (failed.get(h) || 0) < 3).slice(0, 4);
    if (!want.length) return;
    for (const h of want) asked.add(h);
    const got = await Promise.all(want.map(async (h) => { try { const r = await get(`${base}/text/${h}`); if (r.ok) return await r.text(); failed.set(h, (failed.get(h) || 0) + 1); } catch { /* asked again when it is there */ } return null; }));
    for (const h of want) asked.delete(h);
    if (client?.adapter === a && got.some(Boolean)) a.give(got.filter(Boolean));
    if (got.some(Boolean)) void fetchTexts();
  }
  async function sendTexts(hashes) {
    const a = client?.adapter;
    for (const h of hashes) { const x = HASH.test(h) ? a?.textOf(h) : null; if (x) { try { await post(`${base}/text/${h}`, x, 'text'); } catch (e) { if (e.code && e.code !== 'failed') app.print(t('central.text.no')); return; } } }
  }

  // ---- the session ----
  const messages = (c) => [
    c.on('refused', (r) => {
      const b = r.reason === 'role' ? { code: 'look' } : goesWith(why.get(r.n) || { code: r.reason, by: r.byName }), text = whyText(b, r.label); why.delete(r.n);
      if (b.code === 'asked') { app.print(t('central.big.not')); return; }   // he said so himself
      if (b.code === 'big') hold?.merge(b.recent);
      app.print(text); last = { text, q: c.q };
      if (b.code !== 'look') { const x = { label: r.label, text, at: Date.now(), ...(b.ops ? { ask: { ops: b.ops, by: b.by || '', until: b.until || 0, what: b.what, near: !!b.near } } : {}) }; C.refused = [x, ...C.refused].slice(0, 200); if (x.ask) C.onAsk(x); say(); }
    }),
    c.on('undo-skipped', (r) => { if (r.reason !== 'changed' && r.reason !== 'apply') return; app.print(t('live.undo_skipped', { what: r.label || '', name: r.byName || t('live.someone') })); }),
    c.on('warn', (b) => {
      if (!b || typeof b !== 'object') return;
      if (b.dc === 'why') because(b.n, b);
      else if (b.dc === 'asks') { const ok = (l) => (Array.isArray(l) ? l : []).filter((q) => q && typeof q === 'object' && typeof q.id === 'string'); C.asks = { to: ok(b.to), mine: ok(b.mine), whole: ok(b.whole) }; C.onAsk(null); say(); }
      else if (b.dc === 'over') { const l = overText(b); if (!l.length) return; app.print(l[0] + (l.length > 1 ? ' ' + t('central.over.more', { n: l.length - 1 }) : '')); C.refused = [...l.map((text) => ({ label: '', text, at: Date.now() })), ...C.refused].slice(0, 200); say(); }
      else if (b.dc === 'rights') { C.rights = Array.isArray(b.rights) ? b.rights.filter((x) => typeof x === 'string') : []; C.phases = Array.isArray(b.phases) ? b.phases : null; C.kinds = Array.isArray(b.kinds) ? b.kinds : null; C.zones = Array.isArray(b.zones) ? b.zones : null; C.places = C.zones && readZones(b.places); say(); }
      else if (b.dc === 'near') { const l = nearText(b); if (!l.length) return; app.print(l[0]); C.note(...l); }
      else if (b.dc === 'res') { if (Number.isFinite(b.now)) ahead = b.now - Date.now(); const ok = (l) => (Array.isArray(l) ? l : []).filter((r) => r && Array.isArray(r.ids) && Array.isArray(r.with) && Array.isArray(r.asked)); if (Array.isArray(b.all)) C.held.set(ok(b.all)); else C.held.patch(ok(b.set), Array.isArray(b.gone) ? b.gone : []); say(); }
      else if (typeof b.dc === 'string' && b.dc.startsWith('res-')) { const l = saysRes(b); if (!l.length || (b.dc === 'res-asked' && C.asks.whole.length)) return; app.print(l.join(' ')); C.note(...l); }
      else if (b.dc === 'guard') { C.guard = b.guard || null; hold?.merge(b.recent); hold?.again(); }
      else if (b.dc === 'program') { C.notice = t('central.program.told'); app.print(C.notice); say(); }   // somebody put another version of the program on the server's disk
      else if (b.dc === 'big') { const text = bigText(b); app.print(text); C.refused = [{ label: '', text, at: Date.now() }, ...C.refused].slice(0, 200); say(); }
      else if (b.dc === 'taken') { const text = takenText(b); app.print(text); C.refused = [{ label: '', text, at: Date.now() }, ...C.refused].slice(0, 200); say(); }
      else if (b.dc === 'need' && Array.isArray(b.hashes)) void sendTexts(b.hashes);
      else if (b.dc === 'text') { failed.clear(); void fetchTexts(); }
    }),
    c.on('welcome', (b) => { if (b.dc) { C.guard = b.dc.guard || null; hold?.merge(b.dc.recent); } if (Array.isArray(b.done) && b.done.length) { const d = new Set(b.done); c.pending = c.pending.filter((p) => !d.has(p.n)); } }),
    c.on('applied', () => { track(); if (last && !c.pending.length && c.undoStack.at(-1)?.q > last.q) { const line = win.document?.querySelector('[data-status]'); if (line?.textContent === last.text) app.print(''); last = null; }   // he went on, and that went in: the list in the window of the server still has it
      void fetchTexts(); }),
    c.on('loaded', () => { asked.clear(); failed.clear(); void fetchTexts(); }),
    c.on('peer', say),
    c.on('status', (s) => {
      // the copy of his own work, from before the server puts any of it back
      if (C.status === 'away' && (s.status === 'live' || s.status === 'catching-up') && !mine && c.pending.some((p) => p.applied)) { seen = C.refused[0]; try { mine = asFile(); } catch { mine = null; } }
      if (s.status === 'live') {
        first = false; undoer?.back(); proof.away = null; state('on'); track();
      } else if (s.status === 'reconnecting') {
        if (C.status !== 'away') { undoer?.gone(); proof.away = { q: c.q, n: c.n }; }
        if (!C.refused.length) mine = null;
        state('away'); if (!asks) { asks = setInterval(() => (C.status === 'away' ? stillIn() : (asks = clearInterval(asks))), 8000); asks.unref?.(); }   // is it the line, or is it him or the project?
      } else if (c.final) { const r = s.status === 'left' ? 'left' : s.status === 'removed' ? 'removed' : s.reason || s.status; if (first && leftover) { state('out', 'kept'); } else state('out', r); }
    }),
  ];
  /** After a change of what waits: kept in the browser, and the window's saved mark. */
  function track() {
    if (!client) return;
    if (C.status !== 'on' && client.pending.length) proof.away = { ...(proof.away || { q: client.q }), n: client.n };
    if (mine && !client.pending.length && C.status === 'on' && C.refused[0] === seen) mine = null;   // all of it went in
    if (client.pending.length || kept.saved) kept.note(client, C.status !== 'on' && client.pending.length ? asFile : null);
    clean(); say();
  }
  /** It answers, but does not let this window in: is one still signed in? */
  async function stillIn() { try { const r = await get('/api/me'), j = await r.json(); if (/^door-/.test(j.error)) return state('away', 'door'); if (r.ok && !j.user) state('away', 'signin'); else if (r.ok && j.token && j.token !== token) { token = j.token; proof.t = token; } if (r.ok && j.user && C.status === 'away') { const l = await get('/api/projects'), there = l.ok && (await l.json()).projects.some((p) => p.id === meta.project); if (l.ok && C.status === 'away') state('away', there ? '' : 'off'); } } catch { if (C.reason === 'off' || C.reason === 'door') state('away'); /* it is not there */ } }

  let first = true, seen = null;
  const proof = { t: '', away: null };
  const me = await (await get('/api/me')).json();
  if (!me.user) { win.location.assign('/?p=' + meta.project); return C; }
  token = proof.t = me.token;
  kept = new Kept(box || indexedBox(), { project: meta.project, user: meta.user });
  let old = [];
  try { old = await kept.left(); } catch { kept.failed = true; }
  leftover = old[0] || null; more = Math.max(0, old.length - 1);
  app.central = Object.assign(app.central || {}, { messages, on: C });
  const adapter = createLiveAdapter({ host: fileHost });
  if (leftover) proof.away = { q: leftover.q, n: leftover.n, closed: true };
  client = await fileHost.live.join({ adapter, name: me.user.shown, url: `${win.location.protocol === 'https:' ? 'wss' : 'ws'}://${win.location.host}/ws/${meta.project}${meta.build ? '?v=' + meta.build : ''}`, proof });
  client.tellSeen = true; client.lookText = (label) => whyText({ code: 'look' }, label);
  if (leftover) {   // the window that was closed goes on here: its number in the session, and its edits
    client.c = leftover.c; client.token = leftover.token; client.everWelcomed = true; client.n = leftover.n; client.q = 0;
    client.pending = leftover.pending.filter((p) => p && Array.isArray(p.ops)).map((p) => ({ ...newerEdit(p), seen: p.seen ?? leftover.q, applied: false, sent: false, of: null, looked: true }));
    kept.take(leftover);
    const off = client.on('loaded', () => { off(); app.print(t('central.back', { n: leftover.pending.length })); seen = C.refused[0]; mine = leftover.copy || null; leftover = null; });
  }
  undoer = offlineUndo(app.model, client, () => C.status === 'away', () => track());
  holdSize(client, (n) => why.set(n, { code: 'large' }));
  hold = holdLarge(client, { model: () => app.model, guard: () => C.guard, manages: () => !!C.rights?.includes('manage'), why: (n, b) => why.set(n, b), changed: () => track(),
    ask: (W) => { let shut = () => {}, off = false; return { done: asker.then((f) => { if (off) return false; const q = f(W); shut = q.close; return q.done; }), close: () => { off = true; shut(); } }; } });
  refuseEarly(client, { model: () => app.model, me: () => (C.rights ? C : null), held: () => C.held, user: meta.user, now: C.serverNow, why: because, changed: () => track() });
  { const { undo, redo } = app.model; app.model.undo = () => (hold.asking ? (hold.no(), null) : undo()); app.model.redo = () => (hold.asking ? null : redo()); }   // an undo during the question is a no to it, and does not go past it
  const report = adapter.report; adapter.report = (step) => { report(step); queueMicrotask(track); };
  win.setInterval(() => { if (client.final) return; if (client.pending.length) kept.note(client); }, BEAT);
  win.addEventListener?.('pagehide', () => kept.closing());
  win.setTimeout(async () => { try { more = (await kept.left()).length; if (more) say(); } catch { /* it cannot keep any */ } }, STALE + 1000);   // one that was closed a moment ago
  win.addEventListener?.('online', () => { if (client.status === 'reconnecting') client.retryMs = 250; });
  say();
  return C;
}
