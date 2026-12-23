/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-rec.js — the issues of a model as people exchange them (BCF): what the model keeps of each, checked, and the edits. No DOM.
 *
 * state.topics = [{ id (its GUID, lower case), title, status, type, priority?, stage?, who? (assigned to), due?, text? (description), labels?, made (when), by, changed?, changedBy?,
 *   comments: [{ id, date, by, text, view?, changed?, changedBy? }], views: [{ id, cam? : { k: 'p' | 'o', at, dir, up (mm), fov (degrees) | h (mm high), ratio }, pick: [IFC GlobalId], pic? (hash) | snap? (its
 *   picture's name in the file it came in) }], v? ('2.1' | '3.0', the file it came in), keep? (hash: its folder of that file, packed), root? (hash: the files beside the folders) }]
 *   Absent = none. A model with one is written as file version 10. The packed texts are in Model.refFiles, as the files of the backgrounds are.
 *
 *   cleanTopic(raw) → record | null       untrusted       readTopics(j, have: Set of hashes) → { list, dropped, lost }
 *   addTopic(tx, rec), setTopic(tx, id, patch, who), comment(tx, id, { by, text, view }), addView(tx, id, view), removeTopic(tx, id), mergeTopics(tx, list, carried?: Map(id → the record here, its pictures taken out of its old file)) → { added, changed }
 *   topicFiles(state) → hashes       newGuid()      isGuid(x)     isIfcId(x)      merged(mine, theirs) → { rec, how: 'new' | 'same' | 'more' }
 */
import { t } from './i18n.js';

export const MAX_TOPICS = 2000, MAX_COMMENTS = 1000, MAX_VIEWS = 100, MAX_PICK = 2000, STATUSES = Object.freeze(['Open', 'In Progress', 'Resolved', 'Closed']), TYPES = Object.freeze(['Issue', 'Clash', 'Request', 'Remark', 'Error']);
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, HASH = /^cc53-[0-9a-f]{14}$/, IFC = /^[0-3][0-9A-Za-z_$]{21}$/;
export const isGuid = (x) => typeof x === 'string' && GUID.test(x), isIfcId = (x) => typeof x === 'string' && IFC.test(x);
export function newGuid() { const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = b.map((x) => x.toString(16).padStart(2, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); }
const line = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n), body = (v, n) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
/** A date as the file has it, or '' when it is none. */
const when = (v) => { const s = String(v ?? '').trim(); return /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d{1,9})?)?(Z|[+-]\d\d:?\d\d)?)?$/.test(s) && Number.isFinite(Date.parse(s)) ? s : ''; };
const vec = (v, most) => (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= most) ? v.map((x) => x + 0) : null), unit = (v) => { const l = v && Math.hypot(...v); return l > 1e-6 ? v.map((x) => Math.round(x / l * 1e9) / 1e9 + 0) : null; };
function camera(c) {
  const at = vec(c?.at, 1e10), dir = unit(vec(c?.dir, 1e6)), up = unit(vec(c?.up, 1e6)); if (!at || !dir || !up || !['p', 'o'].includes(c.k)) return null;
  const n = Number(c.k === 'p' ? c.fov : c.h); if (!(c.k === 'p' ? n > 0 && n < 180 : n > 0 && n < 1e10)) return null;
  const r = Number(c.ratio); return { k: c.k, at, dir, up, [c.k === 'p' ? 'fov' : 'h']: n, ...(r > 0.01 && r < 100 ? { ratio: r } : {}) };
}
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
function view(v) {
  if (!isGuid(v?.id)) return null; const cam = camera(v.cam), out = { id: v.id, ...(cam ? { cam } : {}), pick: [...new Set(list(v.pick, MAX_PICK).filter(isIfcId))] };
  if (HASH.test(v.pic)) out.pic = v.pic; else if (v.snap && typeof v.snap === 'string') out.snap = v.snap.slice(0, 200);
  return out;
}
function remark(c) {
  if (!isGuid(c?.id)) return null; const out = { id: c.id, date: when(c.date), by: line(c.by, 120), text: body(c.text, 20000) };
  if (isGuid(c.view)) out.view = c.view; if (when(c.changed)) { out.changed = when(c.changed); out.changedBy = line(c.changedBy, 120); } return out;
}
export function cleanTopic(raw) {
  if (!raw || typeof raw !== 'object' || !isGuid(raw.id)) return null;
  const once = (l) => { const seen = new Set(); return l.filter((x) => x && !seen.has(x.id) && seen.add(x.id)); }, title = line(raw.title, 250); if (!title) return null;
  const out = { id: raw.id, title, status: line(raw.status, 60) || 'Open', type: line(raw.type, 60) || 'Issue' };
  for (const [k, n] of [['priority', 60], ['stage', 60], ['who', 120]]) { const v = line(raw[k], n); if (v) out[k] = v; }
  if (when(raw.due)) out.due = when(raw.due); const text = body(raw.text, 20000); if (text) out.text = text; const labels = list(raw.labels, 50).map((x) => line(x, 60)).filter(Boolean); if (labels.length) out.labels = labels;
  out.made = when(raw.made); out.by = line(raw.by, 120); if (when(raw.changed)) { out.changed = when(raw.changed); out.changedBy = line(raw.changedBy, 120); }
  out.comments = once(list(raw.comments, MAX_COMMENTS).map(remark)); out.views = once(list(raw.views, MAX_VIEWS).map(view));
  if (['2.1', '3.0'].includes(raw.v) && HASH.test(raw.keep)) { out.v = raw.v; out.keep = raw.keep; if (HASH.test(raw.root)) out.root = raw.root; } else for (const v of out.views) delete v.snap;
  return out;
}
export const topicFiles = (s) => [...new Set((s.topics || []).flatMap((r) => [r.keep, r.root, ...r.views.map((v) => v.pic)]).filter(Boolean))];
export function readTopics(j, have) {
  const raw = Array.isArray(j.topics) ? j.topics : [], out = [], seen = new Set(); let dropped = Math.max(0, raw.length - MAX_TOPICS), lost = 0;
  for (const x of raw.slice(0, MAX_TOPICS)) {
    const c = cleanTopic(x); if (!c || seen.has(c.id)) { dropped++; continue; } seen.add(c.id);
    if (c.keep && !have.has(c.keep)) { delete c.keep; delete c.v; delete c.root; for (const v of c.views) delete v.snap; lost++; } if (c.root && !have.has(c.root)) delete c.root;
    for (const v of c.views) if (v.pic && !have.has(v.pic)) { delete v.pic; lost++; }
    out.push(c);
  }
  return { list: out, dropped, lost };
}

const now = () => new Date().toISOString().slice(0, 19) + 'Z';
const find = (tx, id) => { const r = (tx.s.topics || []).find((x) => x.id === id); if (!r) throw new Error(t('bcf.err.gone')); return r; };
const write = (tx, id, rec) => { const c = cleanTopic(rec); if (!c) throw new Error(t('bcf.err.title')); tx.s.topics = tx.s.topics.map((x) => (x.id === id ? c : x)); };
export function addTopic(tx, rec) {
  const c = cleanTopic({ id: newGuid(), made: now(), comments: [], views: [], ...rec }); if (!c) throw new Error(t('bcf.err.title'));
  if ((tx.s.topics || []).length >= MAX_TOPICS) throw new Error(t('bcf.err.many', { max: MAX_TOPICS }));
  tx.s.topics = [...(tx.s.topics || []), c]; return c.id;
}
export function setTopic(tx, id, patch, by = '') { write(tx, id, { ...find(tx, id), ...patch, changed: now(), changedBy: by }); }
export function comment(tx, id, { by = '', text, view: v }) { const r = find(tx, id); if (!body(text, 20000)) throw new Error(t('bcf.err.empty')); if (r.comments.length >= MAX_COMMENTS) throw new Error(t('bcf.err.many', { max: MAX_COMMENTS })); write(tx, id, { ...r, comments: [...r.comments, { id: newGuid(), date: now(), by, text, view: v }], changed: now(), changedBy: by }); }
export function addView(tx, id, v) { const r = find(tx, id); if (r.views.length >= MAX_VIEWS) throw new Error(t('bcf.err.many', { max: MAX_VIEWS })); const one = { id: newGuid(), ...v }; write(tx, id, { ...r, views: [...r.views, one] }); return one.id; }
export function removeTopic(tx, id) { find(tx, id); tx.s.topics = tx.s.topics.filter((x) => x.id !== id); if (!tx.s.topics.length) delete tx.s.topics; }

const later = (a, b) => (Date.parse(a || '') || 0) > (Date.parse(b || '') || 0), FIELDS = ['title', 'status', 'type', 'priority', 'stage', 'who', 'due', 'text', 'labels'];
/** An issue that comes back: every comment and view of both; the title, the status and the rest from the one changed last. Nothing said here is lost. */
export function merged(mine, theirs) {
  if (!mine) return { rec: theirs, how: 'new' };
  const news = later(theirs.changed || theirs.made, mine.changed || mine.made), from = news ? theirs : mine, both = (a, b) => { const m = new Map(a.map((x) => [x.id, x])); for (const x of b) { const o = m.get(x.id); if (!o || later(x.changed, o.changed)) m.set(x.id, x); } return [...m.values()]; };
  const rec = { ...mine, ...Object.fromEntries(FIELDS.map((k) => [k, from[k]])), changed: from.changed, changedBy: from.changedBy, comments: both(mine.comments, theirs.comments).sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0)), views: both(mine.views, theirs.views), v: theirs.v, keep: theirs.keep, root: theirs.root };
  const say = (r) => JSON.stringify([FIELDS.map((k) => r[k] ?? null), r.comments.map((c) => c.id + c.text).sort(), r.views.map((v) => v.id).sort()]);
  return { rec, how: say(cleanTopic(rec) || rec) === say(mine) ? 'same' : 'more', older: !news && FIELDS.some((k) => JSON.stringify(mine[k] ?? null) !== JSON.stringify(theirs[k] ?? null)) };
}
export function mergeTopics(tx, incoming, carried = new Map()) {
  let added = 0, changed = 0; const by = new Map((tx.s.topics || []).map((x) => [x.id, x]));
  for (const x of incoming) { const m = merged(carried.get(x.id) || by.get(x.id), x), c = cleanTopic(m.rec); if (!c) continue; by.set(c.id, c); if (m.how === 'new') added++; else changed++; }
  if (by.size > MAX_TOPICS) throw new Error(t('bcf.err.many', { max: MAX_TOPICS }));
  if (by.size) tx.s.topics = [...by.values()]; return { added, changed };
}
