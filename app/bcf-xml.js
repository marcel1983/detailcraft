/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-xml.js — the XML of an issue file (BCF 2.1 and 3.0) as a plain tree: { n: name, a: { attribute: text }, k: [tree], t: text }. No DOM. What the app does not know stays in the tree and is
 * written back. Untrusted: a DOCTYPE is refused (no entity, nothing from outside), and so is what is too long, too deep or has too many elements.
 *
 *   readXml(bytes) → tree | throws BcfError { code: 'xml' | 'doctype' | 'big' }      writeXml(tree) → text with its declaration
 *   kid(tree, name), kidsOf(tree, name), textOf(tree, name)       setText(tree, name, text, order)      put(tree, child, order)       order: the names in the order the schema has them
 *   markupTo(tree, from, to) / viewTo(tree, from, to) → { tree, lost: [name] }    the same said in the other version; lost: what that one has no word for
 */
import { parseXml } from './ids/xml.js';

export class BcfError extends Error { constructor(code, more = '') { super(code + (more ? ': ' + more : '')); this.name = 'BcfError'; this.code = code; this.more = more; } }
export const XML_LIMITS = { bytes: 8e6, elements: 200000, depth: 60 };

export function readXml(bytes) {
  if (bytes.length > XML_LIMITS.bytes) throw new BcfError('big');
  const kind = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8', s = new TextDecoder(kind).decode(bytes);
  if (/<!(DOCTYPE|ENTITY)/i.test(s)) throw new BcfError('doctype');
  let n = 0; for (let i = s.indexOf('<'); i >= 0; i = s.indexOf('<', i + 1)) if (++n > 2 * XML_LIMITS.elements) throw new BcfError('big');
  let root; try { root = parseXml(s); } catch (e) { throw new BcfError('xml', String(e.message).slice(0, 120)); }
  if (!root) throw new BcfError('xml');
  const out = { n: root.name }, todo = [[root, out, 1]];   // not by calling itself: a file may be nested as deep as it likes
  while (todo.length) {
    const [from, to, depth] = todo.pop();
    if (depth > XML_LIMITS.depth) throw new BcfError('big');
    if (Object.keys(from.attrs).length) to.a = { ...from.attrs };
    if (from.children.length) to.k = from.children.map((c) => { const q = { n: c.name }; todo.push([c, q, depth + 1]); return q; });
    if (from.children.length ? from.text.trim() : from.text) to.t = from.text;
  }
  return out;
}
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#13;'), escA = (s) => esc(s).replace(/"/g, '&quot;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');
export function writeXml(tree) {
  const one = (x, pad) => { const a = Object.entries(x.a || {}).map(([k, v]) => ' ' + k + '="' + escA(v) + '"').join(''); if (!x.k?.length) return pad + '<' + x.n + a + (x.t ? '>' + esc(x.t) + '</' + x.n + '>' : '/>'); return pad + '<' + x.n + a + '>' + (x.t ? esc(x.t) : '') + '\n' + x.k.map((c) => one(c, pad + '  ')).join('\n') + '\n' + pad + '</' + x.n + '>'; };
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + one(tree, '') + '\n';
}

const bare = (n) => n.slice(n.indexOf(':') + 1);
export const kidsOf = (x, name) => (x?.k || []).filter((c) => bare(c.n) === name);
export const kid = (x, name) => (x?.k || []).find((c) => bare(c.n) === name) || null;
export const textOf = (x, name) => { const c = name ? kid(x, name) : x; return c?.t === undefined ? '' : c.t; };
export const el = (n, a, k) => ({ n, ...(a && Object.values(a).some((v) => v !== undefined) ? { a: Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined).map(([q, v]) => [q, String(v)])) } : {}), ...(Array.isArray(k) ? (k.filter(Boolean).length ? { k: k.filter(Boolean) } : {}) : k !== undefined && k !== '' ? { t: String(k) } : {}) });
/** Puts a child where the schema's order has it: after the last one of its name or of a name before it. */
export function put(x, child, order) {
  const l = x.k ||= [], at = order.indexOf(bare(child.n));
  let i = l.length;
  if (at >= 0) { i = 0; l.forEach((c, j) => { const o = order.indexOf(bare(c.n)); if (o >= 0 && o <= at) i = j + 1; }); }
  l.splice(i, 0, child);
}
/** One text child: changed, added, or taken away when the text is empty. */
export function setText(x, name, text, order) {
  const c = kid(x, name);
  if (text === '' || text === undefined || text === null) { if (c) x.k = x.k.filter((q) => q !== c); return; }
  if (c) { c.t = String(text); delete c.k; } else put(x, el(name, null, String(text)), order);
}

export const TOPIC = { '2.1': ['ReferenceLink', 'Title', 'Priority', 'Index', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description', 'BimSnippet', 'DocumentReference', 'RelatedTopic'],
  '3.0': ['ReferenceLinks', 'Title', 'Priority', 'Index', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description', 'BimSnippet', 'DocumentReferences', 'RelatedTopics', 'Comments', 'Viewpoints'] };
export const COMMENT = ['Date', 'Author', 'Comment', 'Viewpoint', 'ModifiedDate', 'ModifiedAuthor'];
export const MARKUP = ['Header', 'Topic', 'Comment', 'Viewpoints'];
const FALSE = /^(false|0)$/i, ext = (x, from, to) => { if (x?.a && from in x.a) { const { [from]: v, ...r } = x.a; x.a = { ...r, [to]: v }; } };
const copy = (x) => JSON.parse(JSON.stringify(x));

/** docs: { add(name of the file in the topic's folder) → its new guid, name(guid) → its file name } where the files a topic refers to go. */
export function markupTo(tree, from, to, docs = { add: () => null, name: () => null }) {
  const x = copy(tree), lost = new Set(); if (from === to) return { tree: x, lost: [] };
  const T = kid(x, 'Topic'), H = kid(x, 'Header'), all = (l, known, where) => { for (const c of l || []) if (!known.includes(bare(c.n))) lost.add(where + bare(c.n)); return (l || []).filter((c) => known.includes(bare(c.n))); };
  if (to === '3.0') {
    x.k = all(x.k, MARKUP, '');
    const comments = kidsOf(x, 'Comment'), views = kidsOf(x, 'Viewpoints'), files = kidsOf(H, 'File'); files.forEach((f) => ext(f, 'isExternal', 'IsExternal'));
    if (H) H.k = files.length ? [el('Files', null, files)] : [];
    T.k = all(T.k, TOPIC['2.1'], 'Topic/');
    const wrap = (one, many, f = (c) => c) => { const l = kidsOf(T, one).map(f).filter(Boolean); T.k = T.k.filter((c) => bare(c.n) !== one); if (l.length) put(T, el(many, null, l), TOPIC['3.0']); };
    wrap('ReferenceLink', 'ReferenceLinks'); wrap('Labels', 'Labels', (c) => ({ ...c, n: 'Label' })); wrap('RelatedTopic', 'RelatedTopics');
    ext(kid(T, 'BimSnippet'), 'isExternal', 'IsExternal');
    wrap('DocumentReference', 'DocumentReferences', (c) => { const at = textOf(c, 'ReferencedDocument'), out = !c.a?.isExternal || FALSE.test(c.a.isExternal), g = out ? docs.add(at) : null; if (!at || (out && !g)) { lost.add('DocumentReference'); return null; } const d = textOf(c, 'Description'); return el('DocumentReference', { Guid: c.a?.Guid || docs.guid?.() }, [g ? el('DocumentGuid', null, g) : el('Url', null, at), d ? el('Description', null, d) : null]); });
    T.a = { ...T.a, TopicType: T.a?.TopicType || 'Issue', TopicStatus: T.a?.TopicStatus || 'Open' };
    if (comments.length) T.k.push(el('Comments', null, comments));
    if (views.length) T.k.push(el('Viewpoints', null, views.map((v) => ({ ...v, n: 'ViewPoint' }))));
    x.k = x.k.filter((c) => !['Comment', 'Viewpoints'].includes(bare(c.n)));
  } else {
    x.k = all(x.k, ['Header', 'Topic'], '');
    const files = kidsOf(kid(H, 'Files'), 'File'); files.forEach((f) => ext(f, 'IsExternal', 'isExternal'));
    if (H) { if (files.length) H.k = files; else x.k = x.k.filter((c) => c !== H); }
    T.k = all(T.k, TOPIC['3.0'], 'Topic/');
    if (T.a?.ServerAssignedId) { lost.add('ServerAssignedId'); delete T.a.ServerAssignedId; }
    const comments = kidsOf(kid(T, 'Comments'), 'Comment'), views = kidsOf(kid(T, 'Viewpoints'), 'ViewPoint').map((v) => ({ ...v, n: 'Viewpoints' }));
    const flat = (many, one, f = (c) => ({ ...c, n: one })) => { const l = kidsOf(kid(T, many), many === 'Labels' ? 'Label' : one).map(f).filter(Boolean); T.k = T.k.filter((c) => bare(c.n) !== many); for (const c of l) put(T, c, TOPIC['2.1']); };
    flat('ReferenceLinks', 'ReferenceLink'); flat('Labels', 'Labels'); flat('RelatedTopics', 'RelatedTopic'); ext(kid(T, 'BimSnippet'), 'IsExternal', 'isExternal');
    flat('DocumentReferences', 'DocumentReference', (c) => { const g = textOf(c, 'DocumentGuid'), u = textOf(c, 'Url'), nm = g ? docs.name(g) : u, d = textOf(c, 'Description'); if (!nm) { lost.add('DocumentReference'); return null; } return el('DocumentReference', { Guid: c.a?.Guid, isExternal: g ? 'false' : 'true' }, [el('ReferencedDocument', null, nm), d ? el('Description', null, d) : null]); });
    T.k = T.k.filter((c) => !['Comments', 'Viewpoints'].includes(bare(c.n)));
    for (const c of comments) if (!kid(c, 'Comment')) put(c, { n: 'Comment' }, COMMENT);   // a comment without words has none to write, but its place is asked for
    x.k.push(...comments, ...views);
  }
  return { tree: x, lost: [...lost] };
}

export function viewTo(tree, from, to) {
  const x = copy(tree), lost = new Set(); if (from === to) return { tree: x, lost: [] };
  const C = kid(x, 'Components'), known = ['Components', 'OrthogonalCamera', 'PerspectiveCamera', 'Lines', 'ClippingPlanes', 'Bitmap', 'Bitmaps'];
  for (const c of x.k || []) if (!known.includes(bare(c.n))) lost.add(bare(c.n)); x.k = (x.k || []).filter((c) => known.includes(bare(c.n)));
  const colors = kidsOf(kid(C, 'Coloring'), 'Color'), hints = to === '3.0' ? kid(C, 'ViewSetupHints') : kid(kid(C, 'Visibility'), 'ViewSetupHints');
  const camera = kid(x, 'PerspectiveCamera') || kid(x, 'OrthogonalCamera');
  if (to === '3.0') {
    if (C) { C.k = (C.k || []).filter((c) => c !== hints); if (hints) { let V = kid(C, 'Visibility'); if (!V) { V = el('Visibility', { DefaultVisibility: 'true' }); put(C, V, ['Selection', 'Visibility', 'Coloring']); } V.k = [hints, ...(V.k || [])]; } }
    for (const c of colors) c.k = [el('Components', null, kidsOf(c, 'Component'))];
    if (camera && !kid(camera, 'AspectRatio')) camera.k = [...(camera.k || []), el('AspectRatio', null, '1.5')];
    if (!camera) lost.add('camera');
    const maps = kidsOf(x, 'Bitmap').map((b) => el('Bitmap', null, (b.k || []).map((c) => (bare(c.n) === 'Bitmap' ? { ...c, n: 'Format', t: String(c.t || '').toLowerCase() } : c)))); x.k = x.k.filter((c) => bare(c.n) !== 'Bitmap'); if (maps.length) x.k.push(el('Bitmaps', null, maps));
  } else {
    if (C) { const V = kid(C, 'Visibility'); if (hints) { V.k = V.k.filter((c) => c !== hints); C.k = [hints, ...C.k]; } if (!V) put(C, el('Visibility', { DefaultVisibility: 'true' }), ['ViewSetupHints', 'Selection', 'Visibility', 'Coloring']); }
    for (const c of colors) c.k = kidsOf(kid(c, 'Components'), 'Component');
    if (camera) camera.k = camera.k.filter((c) => bare(c.n) !== 'AspectRatio');
    const maps = kidsOf(kid(x, 'Bitmaps'), 'Bitmap').map((b) => el('Bitmap', null, (b.k || []).map((c) => (bare(c.n) === 'Format' ? { ...c, n: 'Bitmap', t: String(c.t || '').toUpperCase() } : c)))); x.k = [...x.k.filter((c) => bare(c.n) !== 'Bitmaps'), ...maps];
  }
  return { tree: x, lost: [...lost] };
}
