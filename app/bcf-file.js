/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-file.js — issue files (BCF 2.1 and 3.0: .bcf, .bcfzip) in and out. No DOM.
 *
 *   readBcf(bytes) → { version, project, topics: [record of bcf-rec.js], texts: Map(hash → packed text), notes: [{ key, n, more }] }        throws BcfError { code }
 *   writeBcf(topics, { version, texts: (hash) → packed text, project: { id, name, ifc (GlobalId), file }, date }) → { data: Uint8Array, lost: [name], n }
 *   carryPictures(mine, theirs, texts) → { rec, texts }
 *   pictureOf(view, topic, texts) → { bytes, type } | null         packPicture(bytes) → { hash, text }
 *
 * What the app does not use is kept: the whole folder of an issue stays packed beside it, and when it is written again only what was changed here is put in it. In the other version what has a
 * word there is said in it, and `lost` names what has none. A size in the zip is not believed: it is unpacked with a running limit. No link is followed; a path in the file only names a file of the same zip.
 */
import { ZipIndex } from './bundle/read.js';
import { zip } from './zip.js';
import { packFile, unpackFile, fileHash, MAX_KEPT } from './ref-rec.js';
import { readXml, writeXml, kid, kidsOf, textOf, el, put, setText, markupTo, viewTo, BcfError, TOPIC, COMMENT, MARKUP } from './bcf-xml.js';
import { cleanTopic, isGuid, isIfcId, newGuid, MAX_TOPICS, MAX_PICK } from './bcf-rec.js';
export { BcfError };

export const LIMITS = { file: 200e6, entries: 20000, picture: 40e6, all: 400e6, folder: 120e6 };
const enc = new TextEncoder(), dec = new TextDecoder();
/** One file of a zip, unpacked with a running limit. */
export async function bounded(index, name, max) {
  const e = index.entries.get(name), fail = (c) => { throw new BcfError(c, name.slice(0, 80)); };
  if (e.flags & 1) fail('locked'); if (e.usize > max || e.csize > max) fail('big');
  const h = await index.src.read(e.lho, e.lho + 30), v = new DataView(h.buffer, h.byteOffset, h.byteLength); if (h.length < 30 || v.getUint32(0, true) !== 0x04034b50) fail('zip');
  const from = e.lho + 30 + v.getUint16(26, true) + v.getUint16(28, true), raw = await index.src.read(from, from + e.csize); if (e.method === 0) return raw; if (e.method !== 8) fail('zip');
  const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  try { for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); fail('big'); } parts.push(value); } } catch (x) { if (x instanceof BcfError) throw x; fail('zip'); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
/** What a picture really is, by its first bytes: 'png', 'jpg' or ''. */
export const pictureKind = (b) => (b?.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : b?.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'jpg' : '');
/** Several files as one packed text: a line of names and sizes, then the bytes one after the other. */
async function packAll(files, extra = {}) {
  const l = [...files], head = enc.encode(JSON.stringify({ ...extra, files: l.map(([n, b]) => [n, b.length]) }) + '\n'), out = new Uint8Array(head.length + l.reduce((s, [, b]) => s + b.length, 0)); out.set(head, 0); let at = head.length; for (const [, b] of l) { out.set(b, at); at += b.length; }
  return packFile(out);
}
export async function unpackAll(text) {
  const b = await unpackFile(text, LIMITS.folder + 2e6), nl = b.indexOf(10), head = JSON.parse(dec.decode(b.subarray(0, nl))), files = new Map(); let at = nl + 1;
  if (!Array.isArray(head.files) || head.files.length > LIMITS.entries) throw new BcfError('zip');
  for (const [n, size] of head.files) { if (typeof n !== 'string' || !Number.isInteger(size) || size < 0 || at + size > b.length) throw new BcfError('zip'); files.set(n, b.subarray(at, at + size)); at += size; }
  return { ...head, files };
}
export async function packPicture(bytes) { const text = await packFile(bytes); return { hash: fileHash(text), text }; }

const low = (g) => String(g || '').trim().toLowerCase(), nums = (x, name) => { const c = kid(x, name); return ['X', 'Y', 'Z'].map((k) => (textOf(c, k).trim() === '' ? NaN : Number(textOf(c, k)))); };
/** A viewpoint's tree → its camera in mm and the pieces picked. */
function viewFrom(x) {
  const P = kid(x, 'PerspectiveCamera'), O = kid(x, 'OrthogonalCamera'), c = P || O, ratio = Number(textOf(c, 'AspectRatio')) || undefined;
  const cam = c && { k: P ? 'p' : 'o', at: nums(c, 'CameraViewPoint').map((v) => v * 1000), dir: nums(c, 'CameraDirection'), up: nums(c, 'CameraUpVector'), ...(P ? { fov: Number(textOf(c, 'FieldOfView')) } : { h: Number(textOf(c, 'ViewToWorldScale')) * 1000 }), ratio };
  const all = kidsOf(kid(kid(x, 'Components'), 'Selection'), 'Component').map((q) => q.a?.IfcGuid).filter(isIfcId);
  return { cam, pick: all.slice(0, MAX_PICK), more: Math.max(0, all.length - MAX_PICK) };
}
const remarks = (M, v) => (v === '3.0' ? kidsOf(kid(kid(M, 'Topic'), 'Comments'), 'Comment') : kidsOf(M, 'Comment')), looks = (M, v) => (v === '3.0' ? kidsOf(kid(kid(M, 'Topic'), 'Viewpoints'), 'ViewPoint') : kidsOf(M, 'Viewpoints'));

/** What a markup says of its issue, as the file has it: not cleaned, without its views. */
function saidBy(M, version) {
  const T = kid(M, 'Topic'), one = (n) => textOf(T, n).trim(), labels = version === '3.0' ? kidsOf(kid(T, 'Labels'), 'Label') : kidsOf(T, 'Labels');
  const comments = remarks(M, version).map((c) => ({ id: low(c.a?.Guid), date: textOf(c, 'Date').trim(), by: textOf(c, 'Author'), text: textOf(c, 'Comment'), view: low(kid(c, 'Viewpoint')?.a?.Guid) || undefined, changed: textOf(c, 'ModifiedDate').trim(), changedBy: textOf(c, 'ModifiedAuthor') }));
  return { id: low(T?.a?.Guid), title: one('Title'), status: T?.a?.TopicStatus, type: T?.a?.TopicType, priority: one('Priority'), stage: one('Stage'), who: one('AssignedTo'), due: one('DueDate'), text: textOf(T, 'Description'), labels: labels.map((q) => textOf(q)), made: one('CreationDate'), by: one('CreationAuthor'), changed: one('ModifiedDate'), changedBy: one('ModifiedAuthor'), comments };
}

export async function readBcf(bytes) {
  if (bytes.length > LIMITS.file) throw new BcfError('big');
  let index; try { index = await ZipIndex.open(bytes); } catch (e) { throw new BcfError(e.code === 'toomany' ? 'big' : 'zip'); }
  const names = index.names(), notes = new Map(), note = (key, more, n = 1) => { const o = notes.get(key) || { key, n: 0, more: [] }; o.n += n; if (more && o.more.length < 5) o.more.push(String(more).slice(0, 80)); notes.set(key, o); };
  if (names.length > LIMITS.entries) throw new BcfError('big');
  let all = 0; const read = async (n, max = LIMITS.picture) => { const b = await bounded(index, n, max); all += b.length; if (all > LIMITS.all) throw new BcfError('big'); return b; };
  const vf = names.find((n) => n.toLowerCase() === 'bcf.version'); if (!vf) throw new BcfError('kind');
  const said = String(readXml(await read(vf)).a?.VersionId || ''), version = said.startsWith('3.') ? '3.0' : said === '2.1' ? '2.1' : null; if (!version) throw new BcfError('version', said.slice(0, 20));
  if (said !== version) note('newer', said);
  const texts = new Map(), topics = [], folders = [...new Set(names.filter((n) => /^[^/]+\/markup\.bcf$/i.test(n)).map((n) => n.split('/')[0]))];
  if (index.skipped.length) note('names', index.skipped[0], index.skipped.length);
  if (folders.length > MAX_TOPICS) throw new BcfError('big');
  const inFolder = new Map(folders.map((f) => [f, []])), beside = []; for (const n of names) { const f = n.split('/')[0]; if (inFolder.has(f)) inFolder.get(f).push(n); else if (n !== vf) beside.push(n); }
  let project = '', root = '';
  if (beside.length) { const files = new Map(); for (const n of beside) { try { files.set(n, await read(n)); } catch (e) { if (all > LIMITS.all) throw e; note('file', n); } } const p = [...files].find(([n]) => n.toLowerCase() === 'project.bcfp'); if (p) try { project = textOf(kid(readXml(p[1]), 'Project'), 'Name').slice(0, 120); } catch { note('file', p[0]); }
    const text = await packAll(files, { v: version }); if (text.length <= MAX_KEPT) { root = fileHash(text); texts.set(root, text); } else note('large', 'documents'); }
  for (const f of folders) {
    const files = new Map(); let M;
    try { for (const n of inFolder.get(f)) files.set(n.slice(f.length + 1), await read(n)); M = readXml([...files].find(([n]) => n.toLowerCase() === 'markup.bcf')[1]); } catch (e) { if (!(e instanceof BcfError) || all > LIMITS.all) throw e; note(e.code === 'doctype' ? 'doctype' : 'broken', f); continue; }
    const T = kid(M, 'Topic'), id = low(T?.a?.Guid), one = (n) => textOf(T, n).trim(); if (!T || !isGuid(id)) { note('broken', f); continue; }
    const views = [], seen = new Set(); let had = looks(M, version);
    if (!had.length) had = files.has('viewpoint.bcfv') ? [el('Viewpoints', { Guid: newGuid() }, [el('Viewpoint', null, 'viewpoint.bcfv'), files.has('snapshot.png') ? el('Snapshot', null, 'snapshot.png') : null])] : [];
    for (const q of had) {
      const vid = low(q.a?.Guid), at = textOf(q, 'Viewpoint').trim(), snap = textOf(q, 'Snapshot').trim(); if (!isGuid(vid) || seen.has(vid)) { note('view', f); continue; } seen.add(vid);
      let got = { pick: [] }; if (at) { if (!files.has(at)) note('missing', at); else try { got = viewFrom(readXml(files.get(at))); if (got.more) note('picks', one('Title'), got.more); } catch (e) { note('view', at); } }
      const pic = snap && files.get(snap); if (snap && !pictureKind(pic)) note(pic ? 'picture' : 'missing', snap);
      views.push({ id: vid, cam: got.cam, pick: got.pick, ...(pictureKind(pic) ? { snap } : {}) });
    }
    const text = await packAll(files, { v: version }), fits = text.length <= MAX_KEPT, keep = fits ? fileHash(text) : ''; if (fits) texts.set(keep, text); else note('large', one('Title'));
    const raw = saidBy(M, version), comments = raw.comments, rec = cleanTopic({ ...raw, id, title: raw.title || f, views, v: version, keep, root });
    if (!rec) { note('broken', f); continue; }
    if (rec.comments.length < comments.length) note('comments', rec.title, comments.length - rec.comments.length);
    if (topics.some((q) => q.id === rec.id)) { note('twice', rec.title); continue; }
    topics.push(rec);
  }
  if (!topics.length && !notes.size) note('none');
  return { version, project, topics, texts, notes: [...notes.values()] };
}

/** The picture of a view as bytes of a known kind, or null. */
export async function pictureOf(v, topic, texts) {
  try { const b = v.pic ? await unpackFile(texts(v.pic), LIMITS.picture) : v.snap && topic.keep ? (await unpackAll(texts(topic.keep))).files.get(v.snap) : null, k = pictureKind(b); return k ? { bytes: b, type: k === 'png' ? 'image/png' : 'image/jpeg' } : null; } catch { return null; }
}

/** An issue that is about to be joined with a newer file of itself: the pictures of its views that the newer one does not have are taken out of the old file, so they stay. → { rec, texts } */
export async function carryPictures(mine, theirs, texts) {
  const has = new Set(theirs.views.map((v) => v.id)), out = [], views = [];
  for (const v of mine.views) { const p = v.snap && !has.has(v.id) ? await pictureOf(v, mine, texts) : null; if (!p) { views.push(v); continue; } const { hash, text } = await packPicture(p.bytes), { snap, ...rest } = v; void snap; out.push(text); views.push({ ...rest, pic: hash }); }
  return { rec: out.length ? { ...mine, views } : mine, texts: out };
}

const num = (v) => String(Math.round(v * 1e9) / 1e9 + 0), xyz = (name, v, k = 1) => el(name, null, ['X', 'Y', 'Z'].map((q, i) => el(q, null, num(v[i] * k)))), day = (d) => d || new Date(0).toISOString().slice(0, 19) + 'Z';
function viewTree(v, version) {
  const cam = v.cam || { k: 'o', at: [0, 0, 1e5], dir: [0, 0, -1], up: [0, 1, 0], h: 1e5 }, ratio = version === '3.0' ? el('AspectRatio', null, num(cam.ratio || 1.5)) : null;
  return el('VisualizationInfo', { Guid: v.id }, [el('Components', null, [v.pick.length ? el('Selection', null, v.pick.map((g) => el('Component', { IfcGuid: g }))) : null, el('Visibility', { DefaultVisibility: 'true' })]),
    el(cam.k === 'p' ? 'PerspectiveCamera' : 'OrthogonalCamera', null, [xyz('CameraViewPoint', cam.at, 0.001), xyz('CameraDirection', cam.dir), xyz('CameraUpVector', cam.up), cam.k === 'p' ? el('FieldOfView', null, num(cam.fov)) : el('ViewToWorldScale', null, num(cam.h / 1000)), ratio])]);
}
const commentTree = (c) => el('Comment', { Guid: c.id }, [el('Date', null, day(c.date)), el('Author', null, c.by || '-'), { n: 'Comment', ...(c.text ? { t: c.text } : {}) }, c.view ? el('Viewpoint', { Guid: c.view }) : null, c.changed ? el('ModifiedDate', null, c.changed) : null, c.changed ? el('ModifiedAuthor', null, c.changedBy || '-') : null]);

export async function writeBcf(topics, { version = '2.1', texts, project, date = new Date() }) {
  const files = [], lost = new Set(), docs = new Map(), roots = new Map(), used = { TopicTypes: new Set(), TopicStatuses: new Set(), Priorities: new Set(), TopicLabels: new Set(), Users: new Set(), SnippetTypes: new Set(), Stages: new Set() };
  const root = async (h) => { if (!h) return null; if (!roots.has(h)) { let r = null; try { r = await unpackAll(texts(h)); } catch { /* not in this window */ } roots.set(h, r); } return roots.get(h); };
  const taken = new Set(); let same = null;
  for (const T of topics) {
    const old = T.keep ? await unpackAll(texts(T.keep)).catch(() => null) : null, R = await root(T.root), F = new Map(old?.files || []); if (T.keep && !old) lost.add('keep');
    let M;
    if (old) {
      const mk = [...F.keys()].find((n) => n.toLowerCase() === 'markup.bcf'), list = R?.files.get('documents.xml'), names = new Map(); if (list) try { for (const d of kidsOf(kid(readXml(list), 'Documents'), 'Document')) names.set(low(d.a?.Guid), textOf(d, 'Filename')); } catch { lost.add('documents.xml'); }
      const made = markupTo(readXml(F.get(mk)), old.v, version, { guid: newGuid,
        add: (at) => { const nm = String(at).replace(/^(\.\.\/|\.\/)+/, ''), b = F.get(nm) || R?.files.get(nm); if (!b) return null; const g = newGuid(); docs.set(g, { name: nm.split('/').pop(), b, from: nm }); F.delete(nm); return g; },
        name: (g) => { const nm = (names.get(low(g)) || '').split(/[\\/]/).pop(), b = [...(R?.files || [])].find(([n]) => low(n) === 'documents/' + low(g))?.[1]; if (!nm || !b) return null; F.set(nm, b); return nm; } });
      M = made.tree; made.lost.forEach((x) => lost.add(x)); F.delete(mk);
      if (R && old.v === version) same ||= R;
      if (old.v !== version) for (const [n, b] of F) if (/\.bcfv$/i.test(n)) try { const q = viewTo(readXml(b), old.v, version); q.lost.forEach((x) => lost.add(x)); F.set(n, enc.encode(writeXml(q.tree))); } catch { lost.add(n); }
      if (old.v !== version && R) for (const n of R.files.keys()) if (![...docs.values()].some((d) => d.from === n) && !/^(project\.bcfp|extensions\.(xml|xsd)|documents\.xml|documents\/)/i.test(n)) lost.add(n);
    } else M = el('Markup', null, [el('Header', null, version === '3.0' ? [el('Files', null, [fileOf(project, version, date)])] : [fileOf(project, version, date)]), el('Topic', { Guid: T.id })]);
    // only what was changed here is written over what the file had: a text the app had to shorten, or a date it could not read, stays as it came
    const X = kid(M, 'Topic'), order = TOPIC[version], raw = old && saidBy(M, version), was = raw ? cleanTopic({ ...raw, id: T.id, title: raw.title || '-', views: [] }) : {}, set = (n, k, v = T[k]) => { if (!old || (T[k] || '') !== (was[k] || '')) setText(X, n, v || '', order); };
    X.a = { ...X.a, Guid: X.a?.Guid || T.id, ...(!old || version === '3.0' || T.type !== was.type ? { TopicType: T.type } : {}), ...(!old || version === '3.0' || T.status !== was.status ? { TopicStatus: T.status } : {}) };
    set('Title', 'title'); set('Priority', 'priority'); set('CreationDate', 'made', day(T.made)); set('CreationAuthor', 'by', T.by || '-'); set('ModifiedDate', 'changed'); set('ModifiedAuthor', 'changedBy', T.changed ? T.changedBy || '-' : '');
    set('AssignedTo', 'who'); set('Stage', 'stage'); set('DueDate', 'due'); set('Description', 'text');
    // comments and views: those the file had stay as they were, a changed one gets its words, a new one goes last
    const hold = (many, one, child) => { if (version === '3.0') { let box = kid(X, many); if (!box) { box = el(many); put(X, box, order); } (box.k ||= []).push(child); } else put(M, child, MARKUP); }, has = new Map(remarks(M, version).map((c) => [low(c.a?.Guid), c])), seen = new Set(looks(M, version).map((q) => low(q.a?.Guid)));
    for (const c of T.comments) { const o = has.get(c.id); if (!o) hold('Comments', 'Comment', commentTree(c)); else if ((was.comments || []).some((q) => q.id === c.id && q.text !== c.text)) { setText(o, 'Comment', c.text, COMMENT); setText(o, 'ModifiedDate', c.changed || day(''), COMMENT); setText(o, 'ModifiedAuthor', c.changedBy || '-', COMMENT); } }
    for (const v of T.views) {
      if (seen.has(v.id) || (old && F.has('viewpoint.bcfv') && !looks(M, version).length && !v.pic)) continue;
      const nm = v.id + '.bcfv', pic = v.pic ? await pictureOf(v, T, texts) : null, pn = pic ? v.id + (pic.type === 'image/png' ? '.png' : '.jpg') : ''; F.set(nm, enc.encode(writeXml(viewTree(v, version)))); if (pic) F.set(pn, pic.bytes); else if (v.pic) lost.add('snapshot');
      hold('Viewpoints', 'ViewPoint', el(version === '3.0' ? 'ViewPoint' : 'Viewpoints', { Guid: v.id }, [el('Viewpoint', null, nm), pic ? el('Snapshot', null, pn) : null]));
    }
    used.TopicTypes.add(T.type); used.TopicStatuses.add(T.status); if (T.priority) used.Priorities.add(T.priority); if (T.stage) used.Stages.add(T.stage); for (const l of T.labels || []) used.TopicLabels.add(l); for (const u of [T.by || '-', T.who, T.changedBy, ...T.comments.flatMap((c) => [c.by || '-', c.changedBy])]) if (u) used.Users.add(u); const sn = kid(X, 'BimSnippet')?.a?.SnippetType; if (sn) used.SnippetTypes.add(sn);
    const dir = X.a.Guid; if (taken.has(T.id)) continue; taken.add(T.id);   // spelled as the file it came in had it
    files.push({ name: dir + '/markup.bcf', data: writeXml(M) }); for (const [n, b] of F) files.push({ name: dir + '/' + n, data: b });
  }
  const out = [{ name: 'bcf.version', data: writeXml(version === '3.0' ? el('Version', { VersionId: '3.0' }) : el('Version', { VersionId: '2.1' }, [el('DetailedVersion', null, '2.1')])) }], beside = new Map(same?.files || []);
  if (![...beside.keys()].some((n) => n.toLowerCase() === 'project.bcfp')) beside.set('project.bcfp', enc.encode(writeXml(version === '3.0' ? el('ProjectInfo', null, [el('Project', { ProjectId: project.id }, [el('Name', null, project.name)])]) : el('ProjectExtension', null, [el('Project', { ProjectId: project.id }, [el('Name', null, project.name)]), { n: 'ExtensionSchema' }]))));
  if (version === '3.0') {
    let E = null; try { E = beside.has('extensions.xml') ? readXml(beside.get('extensions.xml')) : null; } catch { /* written anew */ } E ||= el('Extensions'); const ones = { TopicTypes: 'TopicType', TopicStatuses: 'TopicStatus', Priorities: 'Priority', TopicLabels: 'TopicLabel', Users: 'User', SnippetTypes: 'SnippetType', Stages: 'Stage' }, order = Object.keys(ones);
    for (const k of order) { let box = kid(E, k); const has = new Set(kidsOf(box, ones[k]).map((q) => textOf(q))), more = [...used[k]].filter((v) => v.trim() && !has.has(v)); if (!more.length) continue; if (!box) { box = el(k); put(E, box, order); } (box.k ||= []).push(...more.map((v) => el(ones[k], null, v))); }
    beside.set('extensions.xml', enc.encode(writeXml(E)));
    if (docs.size) { let D = null; try { D = beside.has('documents.xml') ? readXml(beside.get('documents.xml')) : null; } catch { /* anew */ } D ||= el('DocumentInfo'); let box = kid(D, 'Documents'); if (!box) { box = el('Documents'); put(D, box, ['Documents']); } for (const [g, d] of docs) { (box.k ||= []).push(el('Document', { Guid: g }, [el('Filename', null, d.name)])); beside.set('documents/' + g, d.b); } beside.set('documents.xml', enc.encode(writeXml(D))); }
  }
  for (const [n, b] of beside) out.push({ name: n, data: b });
  return { data: zip([...out, ...files], date), lost: [...lost], n: taken.size };
}
const fileOf = (p, version, date) => el('File', { IfcProject: p.ifc, [version === '3.0' ? 'IsExternal' : 'isExternal']: 'true' }, [el('Filename', null, p.file || p.name + '.ifc'), el('Date', null, date.toISOString().slice(0, 19) + 'Z')]);
