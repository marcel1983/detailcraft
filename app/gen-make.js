/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-make.js — a generator's piece put into the model, and made again after its form changed. No DOM; every function that writes runs inside model.change.
 *
 *   genLosses(state, entry, result) → { changed, gone, out, more, behind }   what was changed by hand since it was made, and what the new form would take away:
 *       rows { what: 'member'|'conn'|'weld'|'bolt', key, id?, name }; out: how many pieces were taken out of the form before; more: connections and
 *       welds of the person's on members the new form no longer has; behind: pieces taken out of the form before whose place in it the new form changes: they stay where they are
 *   putGen(tx, { id, rec, phase, keep, profileOf, tr }) → { id, added, updated, removed, notes (what is wrong), told (what else was done) }   keep: what was changed by hand stays as it is and leaves the form;
 *       back: pieces that were taken out of the form before and would be left behind are made again by it; crowded: the model has other steel that is not in this copy of it (gen-view.js)
 *   dropGen(tx, id, { steel }) takes the form away, with its steel or without
 *   moveGen(tx, entry, xf, turn)    the form follows its steel, moved or turned about a plumb line (transform.js)
 *   printsOf(state, entry)          the prints as the steel is now
 */
import { build } from './build.js';
import { seams, seat, gapTo, pointAt, lengthOf, ownerOf, TOUCH } from './hand-welds.js';
import { TWIN } from './double-angle.js';
import { getProfile } from './profiles.js';
import { membersOf, DEFAULTS_OF, newOne } from './conn-kinds.js';
import { boltLength } from './bolt-size.js';
import { frame, voffFor, dot, sub, add, mul } from './geom.js';
import { cleanRec, buildGen, tagOf, MAX_GENS } from './gen-kinds.js';
import { r3, mm } from './gen-kit.js';
import { usedProfiles } from './model.js';
import { buildOpts } from './gen-opts.js';
import { makeGrid, startingGrid, roofLevel } from './gen-grid.js';
import { lenText } from './dim-style.js';
import { refreshPlaces } from './cover/cover-build.js';

// ---- prints ----
function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
const r2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 + 0 : v);
const plain = (v) => (Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter((k) => k !== 'id' && v[k] !== undefined).sort().map((k) => [k, plain(v[k])])) : r2(v));
const print = (v) => hash(JSON.stringify(plain(v)));
/** What the generator says of a member; its name, phase, finish and lifting are the person's. */
const memberPrint = (m) => print([m.type, m.profile, m.material, m.start, m.end, r2((((m.rotation || 0) % 360) + 360) % 360), m.position, m.cuts || [], m.holes || [], m.outline || null, m.curve || null, m.bends || null, m.camber || 0, m.preps || [], m.attach || '', ...(m.shell ? [m.shell] : []), ...(m.joist ? [m.joist] : [])]);
const connPrint = (c) => { const { id, design, by, ...rest } = c; if (rest.extra?.footing) { const { footing, footingAt, ...x } = rest.extra; if (Object.keys(x).length) rest.extra = x; else delete rest.extra; } if (rest.params?.boltStd) { const { boltStd, ...p } = rest.params; rest.params = p; } return print(rest); };   // the loads typed for its check, and how long its bolts are made (bolt-rule.js), the footing its plate is tied to and the rule it goes by (conn-by.js) are not how the form made it
const weldPrint = (w) => { const { id, no, at, ...rest } = w; return print({ ...rest, at }); };

const mine = (state, id) => new Map(state.members.filter((m) => m.gen && tagOf(m.gen)[0] === id).map((m) => [tagOf(m.gen)[1], m]));
const LISTS = { c: ['connections', connPrint, 'conn'], w: ['welds', weldPrint, 'weld'], b: ['bolts', (b) => print({ ...b, id: 0 }), 'bolt'] };
export function printsOf(state, entry) {
  const out = { m: {} }; for (const [k, m] of mine(state, entry.id)) out.m[k] = memberPrint(m);
  for (const [k, [list, how]] of Object.entries(LISTS)) { const by = new Map((state[list] || []).map((x) => [x.id, x])); out[k] = Object.fromEntries(Object.entries(entry.made[k]).filter(([, v]) => by.has(v[0])).map(([key, v]) => [key, [v[0], how(by.get(v[0]))]])); }
  return out;
}
/** Before something changes what the forms made without being somebody's change to it (a profile with another name): call what this gives after it, and they know their pieces again. */
export function keepPrints(state) {
  const was = (state.gens || []).filter((e) => e.made).map((e) => [e.id, printsOf(state, e)]);
  return () => {
    for (const [id, old] of was) {
      const e = state.gens.find((g) => g.id === id), now = printsOf(state, e);
      for (const k of Object.keys(now.m)) if (e.made.m[k] !== undefined && e.made.m[k] === old.m[k]) e.made.m[k] = now.m[k];
      for (const l of Object.keys(LISTS)) for (const [k, v] of Object.entries(now[l])) if (old[l][k] && e.made[l][k][1] === old[l][k][1]) e.made[l][k] = v;
    }
  };
}
const same = (state, entry) => { const now = printsOf(state, entry), was = entry.made, det = new Set(entry.detached || []); return { now, det, m: (k) => now.m[k] === was.m[k], other: (list, k) => now[list][k] && now[list][k][1] === was[list][k][1] }; };

export function genLosses(state, entry, result = null) {
  const s = same(state, entry), have = mine(state, entry.id), out = { changed: [], gone: [], out: s.det.size, more: 0, behind: result ? leftBehind(state, entry, result) : [] };
  for (const k of Object.keys(entry.made.m)) if (!s.det.has(k)) { const m = have.get(k); if (!m) out.gone.push({ what: 'member', key: k, name: k }); else if (!s.m(k)) out.changed.push({ what: 'member', key: k, id: m.id, name: (m.name || k) + ' ' + m.profile }); }
  for (const [k, [, , what]] of Object.entries(LISTS)) for (const [key, v] of Object.entries(entry.made[k])) if (!s.other(k, key)) (s.now[k][key] ? out.changed : out.gone).push({ what, key, id: v[0], name: v[0] });
  if (result) {   // what the person put on members the new form does not have
    const keys = new Set(result.members.map((m) => m.key)), going = new Set([...have].filter(([k]) => !keys.has(k)).map(([, m]) => m.id)), own = new Set(Object.values(entry.made.c).map((v) => v[0])), welds = new Set(Object.values(entry.made.w).map((v) => v[0]));
    if (going.size) { out.more = state.connections.filter((c) => !own.has(c.id) && membersOf(c).some((id) => going.has(id))).length + (state.welds || []).filter((w) => !welds.has(w.id) && w.on.some((id) => going.has(id.split('.')[0]))).length; }
  }
  return out;
}

/** How much of a member's start its connections take away (a base plate's thickness, the setback of a shear tab): its holes count from there, a form's places from the member's line. Map(id → mm) */
export function startsBack(st, ids) {
  const want = new Set(ids), own = st.connections.filter((c) => membersOf(c).some((id) => want.has(id))), out = new Map(); if (!own.length) return out;
  const need = new Set([...want, ...own.flatMap(membersOf)]), b = build({ ...st, members: st.members.filter((m) => need.has(m.id)).map((m) => (m.attach && !need.has(m.attach) ? { ...m, attach: undefined } : m)), connections: own.filter((c) => membersOf(c).every((id) => st.members.some((m) => m.id === id))), footings: [], stairs: [], bolts: [], plant: [], welds: [] });
  for (const m of st.members) if (want.has(m.id)) { const p = b.byId.get(m.id); if (!p?.start) continue; const f = frame(m.start, m.end, m.rotation), d = r3(dot(sub(p.start, m.start), f.x)); if (Math.abs(d) > 0.005) out.set(m.id, d); }
  return out;
}

/** Pieces that left the form and are still there, where the new form would put theirs somewhere else or none: [{ key, id, name }] */
function leftBehind(state, entry, result) {
  const loose = Object.entries(entry.loose || {}).map(([k, id]) => [k, state.members.find((m) => m.id === id)]).filter(([k, m]) => m && (entry.detached || []).includes(k)); if (!loose.length) return [];
  const by = (r) => new Map(r.members.map((m) => [m.key, m])), was = by(buildGen(entry.rec, buildOpts(state, entry.rec))), now = by(result), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) > 0.5;
  return loose.filter(([k]) => { const a = was.get(k), b = now.get(k); return a && (!b || far(a.start, b.start) || far(a.end, b.end)); }).map(([k, m]) => ({ key: k, id: m.id, name: (m.name || k) + ' ' + m.profile }));
}
const refsOf = (x) => (JSON.stringify(x).match(/"#[^"]+"/g) || []).map((r) => r.slice(2, -1));

const fill = (v, idOf) => (typeof v === 'string' ? (v[0] === '#' ? idOf(v.slice(1)) : v) : Array.isArray(v) ? v.map((x) => fill(x, idOf)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k[0] === '#' ? idOf(k.slice(1)) : k, fill(x, idOf)])) : v);

export function putGen(tx, { id = null, rec: raw, phase = 1, keep = false, profileOf = null, crowded = false, back = false, tr }) {
  const st = tx.s, rec = cleanRec(raw); if (!rec) throw new Error(tr('gen.err.record'));
  const secs = profileOf || ((n) => getProfile(n, st.profiles)), res = buildGen(rec, buildOpts(st, rec, secs)), bad = res.problems.find((p) => p.hard);
  if (bad) throw new Error(tr('gen.prob.' + bad.code, bad.fills));
  let entry = id ? (st.gens || []).find((g) => g.id === id) : null; if (id && !entry) throw new Error(tr('gen.err.gone'));
  const fresh = !entry, seen = fresh ? null : same(st, entry), out = { added: 0, updated: 0, removed: 0, notes: (res.notes || []).map((q) => tr('gen.note.' + q.code, q.fills)), told: [] };
  const ruled = fresh || entry.boltStd === true;
  if (fresh) { entry = { id: tx.nextId('z'), kind: rec.kind, rec, phase, made: { m: {}, c: {}, w: {}, b: {}, h: {} } }; tx.ensurePhase(phase); if (!Array.isArray(st.gens)) st.gens = []; st.gens.push(entry); }
  const sections = [...(entry.sections || [])]; for (const p of res.profiles || []) if (!getProfile(p.name, st.profiles)) { tx.addProfile({ name: p.name, kind: p.kind, D: p.D, t: p.t }); sections.push(p.name); }   // a rod of a size the catalog does not have: the form's own while nothing else uses it
  const was = entry.made, det = new Set(entry.detached || []), have = mine(st, entry.id), changed = (k) => !fresh && was.m[k] !== undefined && !seen.m(k);
  const loose = Object.fromEntries(Object.entries(entry.loose || {}).filter(([, v]) => st.members.some((m) => m.id === v)));   // the pieces that left the form and are still there
  // what was changed by hand: kept as it is, out of the form; or made again
  if (keep && !fresh) for (const k of Object.keys(was.m)) if (changed(k)) { det.add(k); const m = have.get(k); if (m) { delete m.gen; have.delete(k); loose[k] = m.id; } }
  const behind = fresh ? [] : leftBehind(st, entry, res);
  if (behind.length && back) {
    const ids = behind.map((b) => b.id), keys2 = new Set(behind.map((b) => b.key)); for (const m of st.members) if (m.attach && ids.includes(m.attach) && !ids.includes(m.id)) tx.setAttach([m.id], null); tx.removeMembers(ids);
    for (const k of keys2) { det.delete(k); delete loose[k]; }
    for (const c of res.conns) if (refsOf(c.body).some((k) => keys2.has(k))) det.delete('c--' + c.key); for (const k of [...det]) if (k.startsWith('w--') && res.welds.some((w) => (keys2.has(w.a) || keys2.has(w.b)) && (k === 'w--' + w.key || k.startsWith('w--' + w.key + '.')))) det.delete(k);
  } else if (behind.length) out.notes.push(tr('gen.note.behind', { n: behind.length, list: [...new Set(behind.map((b) => b.name))].slice(0, 4).join(', ') }));
  const inForm = new Set([...have.values()].map((m) => m.id)), onOut = (list, x) => (list === 'c' ? membersOf(x).some((q) => !inForm.has(q)) : list === 'w' && x.on.some((q) => !inForm.has(q.split('.')[0])));   // on a piece that is out of the form
  const leaves = { c: new Set(), w: new Set(), b: new Set() };   // connections, welds and bolts that stay as they are and leave the form: changed or taken out by hand, or on a piece that is out of it
  if (!fresh) for (const [list, [name]] of Object.entries(LISTS)) { const by = new Map((st[name] || []).map((x) => [x.id, x])); for (const [k, v] of Object.entries(was[list])) { const x = by.get(v[0]); if ((keep && !seen.other(list, k)) || (x && !k.startsWith('end.') && onOut(list, x))) { leaves[list].add(k); det.add(list + '--' + k); } } }
  const stays = (list, k) => leaves[list].has(k) || det.has(list + '--' + k);
  const whole = new Set([...det].filter((k) => st.members.find((m) => m.id === loose[k])?.joist && !res.members.find((m) => m.key === k)?.joist));   // a bought joist that was changed by hand stays: the form's own webs and chord are not put in it
  const want = res.members.filter((m) => !det.has(m.key) && !whole.has(m.attach)), keys = new Set(want.map((m) => m.key));
  // out: the welds, the bolts and holes of the supports, the connections the form no longer makes, the members it no longer has
  const weldNo = new Map((st.welds || []).map((w) => [w.id, w.no])), weldsOut = Object.entries(was.w).filter(([k]) => !stays('w', k)).map(([, v]) => v[0]); if (weldsOut.length) tx.removeWelds(weldsOut);
  dropSupports(tx, was, (k) => stays('b', k));
  const idOf = new Map([...Object.entries(loose).filter(([k]) => det.has(k)), ...[...have].map(([k, m]) => [k, m.id])]);
  const gone = [...have].filter(([k]) => !keys.has(k)).map(([, m]) => m.id); if (gone.length) { out.removed = gone.length; for (const m of st.members) if (m.attach && gone.includes(m.attach) && !gone.includes(m.id)) tx.setAttach([m.id], null); tx.removeMembers(gone); }
  const whose = (k) => (k[0] === '@' ? k.slice(1) : idOf.get(k));   // '@m5': a member of the model the form is joined to (gen-truss-ends.js)
  // the members, the main ones first
  const order = [...want].sort((a, b) => !!a.attach - !!b.attach);
  for (const g of order) {
    const main = g.attach ? whose(g.attach) : null, body = { profile: g.profile, material: g.material || 'A36', start: g.start, end: g.end, rotation: g.rotation, position: g.position };
    let mid = idOf.get(g.key); const old = mid ? { cuts: (have.get(g.key).cuts || []).map((q) => q.id), holes: (have.get(g.key).holes || []).map((q) => q.id), preps: (have.get(g.key).preps || []).map((q) => q.id) } : null;
    if (mid && have.get(g.key).type !== g.type) { tx.removeMembers([mid]); mid = null; }
    if (mid) {
      const m = have.get(g.key);
      tx.updateMember(mid, { ...body, rigid: true, ...(g.shell || have.get(g.key).shell ? { shell: g.shell || null } : {}), ...(g.joist || have.get(g.key).joist ? { joist: g.joist || null } : {}), outline: g.outline || null, curve: g.curve || null, bends: g.bends || [], camber: g.camber || null, cuts: [], holes: [], preps: [], attach: main || null }); out.updated++;
      if (!m.name) tx.updateMember(mid, { name: nameOf(g, tr) });
    } else { mid = tx.addMember({ ...body, type: g.type, name: nameOf(g, tr), phase: entry.phase, gen: entry.id + ':' + g.key, ...(g.shell ? { shell: g.shell } : {}), ...(g.joist ? { joist: g.joist } : {}), ...(g.outline ? { outline: g.outline } : {}), ...(g.curve ? { curve: g.curve } : {}), ...(g.bends ? { bends: g.bends } : {}), ...(g.camber ? { camber: g.camber } : {}), ...(main ? { attach: main } : {}) }); out.added++; }
    idOf.set(g.key, mid);
    for (const c of g.cuts) tx.addCut(mid, c);
    for (const h of g.holes) tx.addHole(mid, h);
    for (const q of g.preps || []) tx.addPrep(mid, q);
    if (g.preps?.length) { const m = st.members.find((x) => x.id === mid), late = Object.keys(m).slice(Object.keys(m).indexOf('phase') + 1).filter((k) => k !== 'preps'); for (const k of late) { const v = m[k]; delete m[k]; m[k] = v; } }   // in the order a file is read in: saved again it is the same
    if (old && have.has(g.key)) { const m = have.get(g.key); if (idOf.get(g.key) === m.id) for (const list of ['cuts', 'holes', 'preps']) (m[list] || []).forEach((q, i) => { if (old[list][i]) q.id = old[list][i]; }); }   // the same cut and hole keep their number
  }
  // the connections: the same one is changed in place, so its number, its loads and what is on the drawings stay
  const made = { m: {}, c: {}, w: {}, b: {}, h: {} }, at = (k) => idOf.get(k) || '', wantC = new Map(res.conns.map((c) => [c.key, c])), byId = new Map(st.connections.map((c) => [c.id, c]));
  const ready = new Map(); for (const [k, c] of wantC) { if (refsOf(c.body).every((r) => idOf.has(r))) ready.set(k, fill(c.body, at)); }
  const drop = []; for (const [k, v] of Object.entries(was.c)) if (!stays('c', k) && byId.has(v[0]) && !(ready.has(k) && sameJoint(byId.get(v[0]), ready.get(k)))) drop.push(v[0]); if (drop.length) tx.removeConnections(drop);
  for (const [k, plainBody] of ready) {
    if (stays('c', k)) continue;
    const body = newOne(st, plainBody);
    const old = was.c[k] && !drop.includes(was.c[k][0]) ? byId.get(was.c[k][0]) : null;
    try {
      if (old) { const { boltStd, ...params } = body.params || {}; tx.updateConnection(old.id, { ...DEFAULTS_OF[body.type], ...params }); const { footing, footingAt } = old.extra || {}; tx.setConnFields(old.id, { extra: footing ? { ...body.extra, footing, footingAt } : body.extra }); made.c[k] = old.id; } else made.c[k] = tx.addConnection(body);
    } catch (e) { out.notes.push(e.message); }
  }
  // welds: on the steel as it is made
  if (res.welds.length) {
    const need = new Set(res.welds.flatMap((w) => [whose(w.a), whose(w.b)])), ms = st.members.filter((m) => need.has(m.id)), b = build({ ...st, members: ms.map((m) => (m.attach && !need.has(m.attach) ? { ...m, attach: undefined } : m)), connections: [], footings: [], stairs: [], bolts: [], plant: [], welds: [] }), memberOf = (pid) => ms.find((m) => m.id === ownerOf(pid)) || null;
    let missed = 0;
    const found = new Map();
    for (const w of res.welds) {
      const a = whose(w.a), c = whose(w.b); if (!a || !c) continue;
      const A = [a, a + TWIN].map((q) => b.byId.get(q)).filter(Boolean), C = (w.of ? [c + '.' + w.of + '1', c + '.' + w.of + '2'] : [c, c + TWIN]).map((q) => b.byId.get(q)).filter(Boolean); let n = 0;
      for (const p of A) for (const q of C) {
        for (const at of placesOf(p, q, w, memberOf, found)) {
          const key = w.key + (n ? '.' + (n + 1) : ''); n++;
          if (stays('w', key)) continue;
          try { made.w[key] = tx.addWeld({ on: [p.id, q.id], at, type: w.type || 'fillet', ...((w.type || 'fillet') === 'fillet' ? { size: w.size || 5, ...(w.sizeFar ? { sizeFar: w.sizeFar } : {}) } : {}), ...(w.groove ? { groove: w.groove } : {}), ...(w.sides ? { sides: w.sides } : {}), ...(w.field ? { field: true } : {}), ...(w.len ? { len: w.len, pitch: w.pitch } : {}), ...(w.reach ? { reach: w.reach } : {}) }); } catch (e) { out.notes.push(e.message); }
        }
      }
      if (!n && !w.maybe && !stays('w', w.key)) missed++;
    }
    if (missed) out.notes.push(tr('gen.note.welds', { n: missed }));
    keepNumbers(st, made.w, was.w, weldNo);
    const out2 = new Set(Object.values(loose)), held = new Set((st.welds || []).flatMap((w) => { const [a, b] = w.on.map((q) => q.split('.')[0]); return [a + b, b + a]; }));
    for (const g of order) { const m = st.members.find((q) => q.id === idOf.get(g.key)); if (m?.attach && out2.has(m.attach) && !held.has(m.id + m.attach)) tx.setAttach([m.id], null); }   // a piece out of the form that is somewhere else now holds nothing of it
  }
  if (res.unders.length) supports(tx, res.unders.filter((u) => !stays('b', u.key + '.1')), idOf, made, out, tr, ruled);
  if (res.bolts.length) for (const b of res.bolts) if (!stays('b', b.key)) { const { key, at: head, grip, ...more } = b; if (ruled && grip) more.length = fitted({ ...more, grip }); try { made.b[key] = tx.addBolt({ head, ...more }); } catch (e) { out.notes.push(e.message); } }
  if (res.hostHoles?.length) hostHoles(tx, res.hostHoles.filter((h) => !stays('b', h.key)), made, was.h);   // before the bolts take their old numbers
  if (!fresh) { const by = new Map((st.bolts || []).map((b) => [b.id, b])); for (const [k, x] of Object.entries(made.b)) { const old = was.b[k]?.[0], b = by.get(x); if (b && old && !by.has(old)) { b.id = old; by.set(old, b); made.b[k] = old; } } }   // and the same bolt the same bolt
  const drilled = order.filter((g) => g.type !== 'plate' && g.holes.length).map((g) => idOf.get(g.key));   // the form's own holes, now that its connections have cut the ends
  if (drilled.length) for (const [mid, d] of startsBack(st, drilled)) for (const h of st.members.find((m) => m.id === mid).holes || []) h.x = r3(h.x - d);
  // the entry: prints of all of it as it is now
  let kept = rec;   // its grid and its roof level are made once
  if (rec.grid && res.lines) { const ids = new Set(idOf.values()), g = makeGrid(tx, rec, res.lines, { free: !crowded && startingGrid(st, (m) => ids.has(m.id)) }); kept = { ...kept, grid: false, on: g.on }; if (g.swapped) out.told.push(tr('gen.told.grid')); }
  if (rec.level) { kept = { ...kept, level: false }; const l = roofLevel(tx, rec, res.stats, tr('gen.level.roof')); if (l) out.told.push(tr(l.all ? 'gen.told.level' : 'gen.told.level-part', { name: l.name, z: lenText(l.z) })); }
  const lists = { c: new Map(st.connections.map((c) => [c.id, c])), w: new Map((st.welds || []).map((c) => [c.id, c])), b: new Map((st.bolts || []).map((c) => [c.id, c])) };
  const next = { m: {}, c: {}, w: {}, b: {}, h: made.h }, byMember = new Map(st.members.map((m) => [m.id, m]));
  for (const k of keys) { const m = byMember.get(idOf.get(k)); if (m) next.m[k] = memberPrint(m); }
  for (const k of ['c', 'w', 'b']) for (const [key, x] of Object.entries(made[k])) { const v = lists[k].get(x); if (v) next[k][key] = [x, LISTS[k][1](v)]; }
  const left = [...det]; if (!Array.isArray(st.gens)) st.gens = [];   // taking the last of its members out may have dropped it on the way
  const i = st.gens.findIndex((g) => g.id === entry.id);
  st.gens[i < 0 ? st.gens.length : i] = { id: entry.id, kind: rec.kind, rec: kept, phase: entry.phase, made: next, ...(ruled ? { boltStd: true } : {}), ...(left.length ? { detached: left } : {}), ...(Object.keys(loose).length ? { loose } : {}), ...(unusedOut(tx, sections)) };
  if (st.covers && !fresh) refreshPlaces(tx, entry.id);   // its surfaces of sheets are where the new steel is
  return { id: entry.id, ...out, problems: res.problems, stats: res.stats, lines: res.lines || null, ...(res.at ? { at: res.at } : {}) };
}
/** The sections a form brought that nothing uses any more go with it. → { sections } of those that stay, or {} */
function unusedOut(tx, names) {
  const st = tx.s, used = usedProfiles(st), stay = [];
  for (const n of names) if (st.profiles.some((p) => p.name === n)) { if (used.has(n.toUpperCase())) stay.push(n); else tx.removeProfile(n); }
  return stay.length ? { sections: stay } : {};
}
const nameOf = (g, tr) => (g.name ? (g.name.startsWith('gen.') ? tr(g.name) : g.name) : '').slice(0, 40);
/** Is it the same joint: its kind, its members and which end of each? */
const sameJoint = (c, body) => c.type === body.type && JSON.stringify(membersOf(c)) === JSON.stringify(membersOf(body)) && Object.keys(body).every((k) => k === 'params' || k === 'extra' || JSON.stringify(c[k]) === JSON.stringify(body[k]));
/** A weld of the form that is made again is the same weld: its id and the number on the sheets stay. */
function keepNumbers(st, now, was, nos) {
  const by = new Map((st.welds || []).map((w) => [w.id, w])), again = new Set();
  for (const [k, id] of Object.entries(now)) { const w = by.get(id), old = was[k]?.[0]; if (!w || !old || !nos.has(old)) continue; w.id = old; w.no = nos.get(old); now[k] = old; again.add(w); }
  if (!again.size) return;
  const used = new Set([...again].map((w) => w.no)), fresh = new Set(Object.values(now)); let top = st.welds.reduce((n, w) => Math.max(n, w.no || 0), 0);
  for (const w of st.welds) if (!again.has(w) && fresh.has(w.id)) { if (used.has(w.no)) w.no = ++top; used.add(w.no); }
}
/** Where a weld of two parts goes. A stair's treads touch their post all in the same way: a pair seen before, turned or somewhere else, is not worked out again. */
const PAIRS = new Map();
function placesOf(p, q, w, memberOf, found = new Map()) {
  const names = [p.id, q.id], back = (l) => l.map((a) => ({ ...structuredClone(a), part: names[a.part] }));
  if (w.path) { const L = lengthOf(w.path); return [0.02, 0.5, 0.98].every((k) => [p, q].every((x) => { const d = gapTo(x, pointAt(w.path, L * k)); return d !== null && d <= (w.reach || TOUCH); })) ? [seat(p, w.path, memberOf(p.id))] : []; }   // a line that is known: there it is, or nowhere
  if (w.like && found.has(w.like)) return back(found.get(w.like));   // the same joint, turned: the same seams
  const f = p.frame, local = (g) => [[dot(sub(g.o, f.o), f.x), dot(sub(g.o, f.o), f.u), dot(sub(g.o, f.o), f.v)], ...['x', 'u', 'v'].map((k) => ['x', 'u', 'v'].map((l) => dot(g[k], f[l])))].flat().map((v) => Math.round(v * 1000) / 1000 + 0);
  const look = (x) => { const { id, member, name, frame: g, mark, phase, start, end, weight, attachTo, rotation, type, role, ifc, material, conn, shellFrame, ...rest } = x, m = memberOf(member || id); return [rest, m && [m.outline || 0, m.position, m.curve || 0, m.bends || 0]]; }, near = (k, v) => (k === 'id' ? undefined : typeof v === 'number' ? Math.round(v * 1000) / 1000 + 0 : v);
  const key = JSON.stringify([look(p), look(q), local(q.frame), w.whole ? 1 : 0, w.most || 0, w.tol || 0, ...(w.edge ? [w.edge] : [])], near), had = PAIRS.get(key);
  const list = had || (() => { const got = seams(p, q, { memberOf, tol: w.tol || 2, ...(w.edge ? { only: p, tag: w.edge } : {}) }), whole = w.whole ? got.find((s) => s.whole) : null; return (whole ? [whole] : apart(got, w.most || (w.whole ? 6 : 2))).map((s) => ({ ...s.at, part: names.indexOf(s.at.part) })); })();
  if (!had) { if (PAIRS.size > 2000) PAIRS.clear(); PAIRS.set(key, list); }
  if (list.length && !found.has(w.key)) found.set(w.key, list);
  return back(list);
}
/** The longest places of a list, each on a line of its own (two parts often tell the same line twice; the two sides of a thin web are two lines). */
function apart(found, most) {
  const out = [], mid = (s) => s.path.reduce((a, p) => add(a, mul(p, 1 / s.path.length)), [0, 0, 0]);
  for (const s of found) { if (out.length >= most) break; if (s.whole || !out.some((q) => Math.hypot(...sub(mid(q), mid(s))) < 2.5)) out.push(s); }
  return out;
}

// ---- what the piece stands on ----
/** The level flat face under the points: a beam's top flange or a plate, within 3 mm. */
function hostUnder(state, pts, own) {
  for (const m of state.members) {
    if (own.has(m.id) || (m.type !== 'beam' && m.type !== 'plate')) continue;
    const p = getProfile(m.profile, state.profiles); if (!p || !['I', 'RHS', 'C', 'PL'].includes(p.kind)) continue;
    const f = frame(m.start, m.end, m.rotation), up = f.v[2]; if (Math.abs(up) < 0.9998) continue;
    const plate = p.kind === 'PL', voff = plate ? 0 : voffFor(m.position, p.depth), h = (plate ? p.t : p.depth) / 2 * Math.sign(up), wide = plate ? p.b : p.width;
    const at = pts.map((q) => { const d = sub(q, f.o); return [dot(d, f.x), dot(d, f.u), dot(d, f.v) - voff]; });
    if (at.every((q) => q[0] > 5 && q[0] < f.len - 5 && Math.abs(q[1]) < wide / 2 - 5 && Math.abs(q[2] - h) <= 3)) return { m, p, plate, at, face: plate ? 'plate' : up > 0 ? 'top' : 'bottom', t: plate ? p.t : p.tf ?? p.t };
  }
  return null;
}
/** How far the nearest level face over or under the points is: { name, d } (d: up, mm), or null. */
function nearFace(state, pts, own) {
  let best = null;
  for (const m of state.members) {
    if (own.has(m.id) || (m.type !== 'beam' && m.type !== 'plate')) continue;
    const p = getProfile(m.profile, state.profiles); if (!p || !['I', 'RHS', 'C', 'PL'].includes(p.kind)) continue;
    const f = frame(m.start, m.end, m.rotation); if (Math.abs(f.v[2]) < 0.9998) continue; const plate = p.kind === 'PL', c = pts.reduce((a, q) => add(a, mul(q, 1 / pts.length)), [0, 0, 0]), q = sub(c, f.o), x = dot(q, f.x), u = dot(q, f.u);
    if (x < 0 || x > f.len || Math.abs(u) > (plate ? p.b : p.width) / 2) continue;
    const d = f.o[2] + (plate ? p.t / 2 : p.depth / 2 + voffFor(m.position, p.depth) * Math.sign(f.v[2])) - c[2]; if (!best || Math.abs(d) < Math.abs(best.d)) best = { name: p.name, d };
  }
  return best;
}
/** Can bolts be put through the face at these places? A wide flange or channel has its web in the way, and a tube its inside: { code, fills }, or null when they can. */
function cannot(h, d) {
  const p = h.p; if (h.plate) return null; if (p.kind === 'RHS') return { code: 'under-tube', fills: { name: p.name } };
  const v = h.at.map((q) => q[1]), r = 1.1 * d, web = p.kind === 'I' ? [0] : null, edge = 1.5 * d; if (!web) return null;
  const least = p.tw / 2 + (p.r || 0) + r, most = p.bf / 2 - edge;
  return v.every((u) => Math.abs(u) >= least - 0.5 && Math.abs(u) <= most + 0.5) ? null : least > most ? { code: 'under-narrow', fills: { name: p.name, d: mm(d) } } : { code: 'under-web', fills: { name: p.name, lo: mm(Math.ceil(2 * least / 5) * 5), hi: mm(Math.floor(2 * most / 5) * 5) } };
}
function supports(tx, unders, idOf, made, out, tr, ruled) {
  const st = tx.s, own = new Set(idOf.values()), none = []; const said = new Set(), say = (text) => { if (!said.has(text)) { said.add(text); out.notes.push(text); } };
  for (const u of unders) {
    const h = hostUnder(st, u.at, own); if (!h) { none.push(nearFace(st, u.at, own)); continue; } const no = cannot(h, u.d); if (no) { say(tr('gen.note.' + no.code, no.fills)); continue; } const back = h.plate ? 0 : startsBack(st, [h.m.id]).get(h.m.id) || 0;
    u.at.forEach((p, i) => {
      const grip = u.t + h.t, key = u.key + '.' + (i + 1);
      made.h[key] = [h.m.id, tx.addHole(h.m.id, { face: h.face, x: r3(h.at[i][0] - back), y: r3(h.at[i][1]), d: u.hole })];
      made.b[key] = tx.addBolt({ d: u.d, length: ruled ? fitted({ d: u.d, grade: 'A325', grip, length: usual(grip, u.d) }) : usual(grip, u.d), grade: 'A325', head: add(p, [0, 0, u.t]), axis: [0, 0, -1], phase: h.m.phase });
    });
  }
  const near = none.find((q) => q && Math.abs(q.d) <= 3000), small = none.find((q) => q && Math.abs(q.d) <= 3);
  if (none.length) say(small ? tr('gen.note.under-small', { n: none.length, name: small.name }) : near ? tr('gen.note.under-near.' + (near.d < 0 ? 'low' : 'high'), { n: none.length, name: near.name, d: lenText(Math.round(Math.abs(near.d) * 10) / 10) }) : tr('gen.note.under', { n: none.length }));
}
/** Holes in steel of the model for bolts of the form (gen-purlins.js): each named as its bolt, so that they go with it. */
function hostHoles(tx, list, made, was) {
  const st = tx.s, back = startsBack(st, [...new Set(list.map((h) => h.id))]);
  for (const h of list) {
    const m = st.members.find((q) => q.id === h.id), p = m && getProfile(m.profile, st.profiles); if (!p) continue;
    const f = frame(m.start, m.end, m.rotation), q = sub(h.at, f.o), web = Math.abs(dot(h.axis, f.u)) > 0.7, v = dot(q, f.v) - voffFor(m.position, p.depth);
    const o = { face: web ? 'web' : v >= 0 ? 'top' : 'bottom', x: r3(dot(q, f.x) - (back.get(h.id) || 0)), y: r3(web ? v : dot(q, f.u)), d: h.d }, had = (m.holes || []).find((k) => k.face === o.face && k.d === o.d && !k.slot && Math.hypot(k.x - o.x, k.y - o.y) < 0.5);   // copied with the frames, it is there already
    const id = had?.id || tx.addHole(h.id, o), old = was[h.key]; if (!had && old?.[0] === h.id && old[1] !== id && !m.holes.some((k) => k.id === old[1])) m.holes.find((k) => k.id === id).id = old[1]; made.h[h.key] = [h.id, !had && old?.[0] === h.id && m.holes.some((k) => k.id === old[1]) ? old[1] : id];   // the same hole keeps its number
  }
}
/** Takes out the bolts of a form and the holes it made in what it stands on. `keep(key)`: those that stay. */
function dropSupports(tx, made, keep = () => false) {
  const st = tx.s, bolts = new Set(Object.entries(made.b).filter(([k]) => !keep(k)).map(([, v]) => v[0]));
  if (bolts.size && st.bolts) st.bolts = st.bolts.filter((b) => !bolts.has(b.id));
  for (const [k, [m, h]] of Object.entries(made.h)) if (!keep(k)) tx.removeHole(m, h);
}

/** The bolts of a form: up to 5 mm as forms always had them; in a form made since bolt-rule.js by their standard. */
const usual = (grip, d) => Math.ceil((grip + 1.2 * d + 8) / 5) * 5, fitted = (b) => boltLength(b)?.length ?? b.length;
/** The lengths a form's bolts would have by their standard: [[bolt id, length]]. Those changed by hand are left out. */
export function formLengths(st, entry) {
  const res = buildGen(entry.rec, buildOpts(st, entry.rec)), s = same(st, entry), own = new Set([...mine(st, entry.id).values()].map((m) => m.id)), out = [], put = (key, b) => { const v = entry.made.b[key]; if (v && !s.det.has('b--' + key) && s.other('b', key)) out.push([v[0], fitted(b)]); };
  for (const b of res.bolts) if (b.grip) put(b.key, b);
  for (const u of res.unders) { const h = hostUnder(st, u.at, own); if (h && !cannot(h, u.d)) u.at.forEach((p, i) => put(u.key + '.' + (i + 1), { d: u.d, grade: 'A325', grip: u.t + h.t, length: usual(u.t + h.t, u.d) })); }
  return out;
}
export function ruleForm(st, id, lengths) {
  const e = st.gens.find((g) => g.id === id), by = new Map((st.bolts || []).map((b) => [b.id, b])), to = new Map(lengths); e.boltStd = true;
  for (const v of Object.values(e.made.b)) if (to.has(v[0]) && by.has(v[0])) { const b = by.get(v[0]); b.length = to.get(v[0]); v[1] = LISTS.b[1](b); }
}

export function dropGen(tx, id, { steel = true } = {}) {
  const st = tx.s, e = (st.gens || []).find((g) => g.id === id); if (!e) return 0;
  const ms = [...mine(st, id).values()];
  if (steel) { tx.removeWelds(Object.values(e.made.w).map((v) => v[0])); dropSupports(tx, e.made); if (ms.length) tx.removeMembers(ms.map((m) => m.id)); } else for (const m of ms) delete m.gen;
  if (steel) unusedOut(tx, e.sections || []);
  forget(st, id);
  return ms.length;
}
function forget(st, id) { st.gens = st.gens.filter((g) => g.id !== id); if (!st.gens.length) delete st.gens; }
/** A form none of whose members is left is no form any more (all taken out, or moved without it). */
export function dropEmpty(st) { for (const g of [...(st.gens || [])]) if (Object.keys(g.made.m).length && !st.members.some((m) => m.gen && tagOf(m.gen)[0] === g.id)) forget(st, g.id); }

// ---- a copy of the whole piece ----
/** The forms all of whose steel is copied, with what of it was changed by hand (clipboard.js). */
export function clipGens(state, ids) {
  return (state.gens || []).filter((g) => { const all = mine(state, g.id); return all.size && [...all.values()].every((m) => ids.has(m.id)); }).map((g) => {
    const s = same(state, g), hand = [...Object.keys(g.made.m).filter((k) => !s.m(k)).map((k) => 'm:' + k), ...['c', 'w', 'b'].flatMap((l) => Object.keys(g.made[l]).filter((k) => !s.other(l, k)).map((k) => l + ':' + k))];
    return { ...structuredClone(g), ...(hand.length ? { hand } : {}) };
  });
}
/** The forms of a copy: `to` says what each member, connection, weld and bolt became. What it stood on stays behind: made again, it finds what it stands on now. keep(id): called before each is made (clipboard.js). → Map: the form that was copied → its copy */
export function pasteGens(tx, gens, off, to, keep = () => {}) {
  const st = tx.s, made2 = new Map();
  for (const g of gens) {
    keep(g.id); const id = tx.nextId('z'), hand = new Set(g.hand || []), made = { m: {}, c: {}, w: {}, b: {}, h: {} }, rec = cleanRec({ ...g.rec, origin: g.rec.origin.map((v, i) => v + off[i]), on: '', ...(g.rec.hosts ? { hosts: g.rec.hosts.map(to).filter(Boolean) } : {}) });
    for (const m of g.members) { const q = st.members.find((x) => x.id === to(m.id)); if (q) q.gen = id + ':' + tagOf(m.gen)[1]; }
    for (const [l, name] of [['c', 'c'], ['w', 'y'], ['b', 'k']]) for (const [k, v] of Object.entries(g.made[l])) if (!k.startsWith('end.') && !g.made.h[k]) made[l][k] = [to(v[0]) || tx.nextId(name), v[1]];
    const e = { id, kind: g.kind, rec, phase: g.phase, made, ...(g.boltStd ? { boltStd: true } : {}), ...(g.detached ? { detached: g.detached } : {}), ...(g.loose ? { loose: Object.fromEntries(Object.entries(g.loose).map(([k, v]) => [k, to(v)]).filter(([, v]) => v)) } : {}) }, now = printsOf(st, e);
    for (const k of Object.keys(g.made.m)) made.m[k] = hand.has('m:' + k) ? 'x' : now.m[k] || 'x';
    for (const l of ['c', 'w', 'b']) for (const k of Object.keys(made[l])) if (!hand.has(l + ':' + k) && now[l][k]) made[l][k] = now[l][k];
    if (!Array.isArray(st.gens)) st.gens = []; if (st.gens.length < MAX_GENS) { st.gens.push(e); made2.set(g.id, id); } else for (const m of st.members) if (m.gen && tagOf(m.gen)[0] === id) delete m.gen;
  }
  return made2;
}

/** Which forms go along with a move of these members, and which members would leave theirs (as transform.js plantMoves). */
export function genMoves(state, ids, xf) {
  const whole = [], loose = [];
  for (const g of state.gens || []) {
    const all = [...mine(state, g.id).values()].map((m) => m.id), go = all.filter((x) => ids.has(x)); if (!go.length) continue;
    if (go.length === all.length && xf.det > 0 && xf.A[2][2] > 1 - 1e-9) whole.push(g); else loose.push(...go);
  }
  return { whole, loose };
}
/** `before`: the prints before the steel moved. Its bolts to what it stood on come out: they are put in again where it stands now. → how many came out */
export function moveGen(tx, g, before, xf, turn, moved = new Set()) {
  const st = tx.s, e = st.gens.find((x) => x.id === g.id), o = [0, 1, 2].map((i) => xf.A[i][0] * e.rec.origin[0] + xf.A[i][1] * e.rec.origin[1] + xf.A[i][2] * e.rec.origin[2] + xf.t[i]), all = mine(st, e.id), stays = [...all.values()].filter((m) => m.attach && !moved.has(m.attach)).map((m) => m.id);
  // what joined it to steel that stays there goes: the fins on its columns, the bolts of its bearing plates
  const off = stays.length ? Object.entries(e.made.w).filter(([k]) => k.startsWith('end.')) : [], n = Object.keys(e.made.h).length + off.length; if (off.length) tx.removeWelds(off.map(([, v]) => v[0])); if (stays.length) tx.setAttach(stays, null);
  const was = { ...e.made, w: Object.fromEntries(Object.entries(e.made.w).filter(([k]) => !off.some(([q]) => q === k))) }, ok = { m: (k) => before.m[k] === was.m[k] };
  e.rec = cleanRec({ ...e.rec, origin: o, angle: e.rec.angle + (turn || 0) }) || e.rec;
  const along = !!e.rec.hosts?.length && e.rec.hosts.every((id) => moved.has(id));   // purlins that go with the frames they stand on stay bolted to them
  if (!along) dropSupports(tx, { b: Object.fromEntries(Object.entries(was.b).filter(([k]) => was.h[k])), h: was.h });
  const b = along ? was.b : Object.fromEntries(Object.entries(was.b).filter(([k]) => !was.h[k]));   // they went along with the steel (transform.js)
  const now = printsOf(st, { ...e, made: { ...was, b } }), same2 = (list, k) => before[list][k] && before[list][k][1] === was[list][k][1];
  e.made = { m: Object.fromEntries(Object.entries(was.m).map(([k, v]) => [k, ok.m(k) && now.m[k] ? now.m[k] : v])), h: along ? was.h : {} };
  for (const [list, src] of [['c', was.c], ['w', was.w], ['b', b]]) e.made[list] = Object.fromEntries(Object.entries(src).map(([k, v]) => [k, same2(list, k) && now[list][k] ? now[list][k] : v]));
  return along ? 0 : n;
}
