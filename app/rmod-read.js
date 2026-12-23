/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-read.js — the bytes of a 3D model somebody else made → a reference model (rmod-flat.js). The kind is told by what is in the file, never by its name. No DOM.
 *
 *   modelKind(bytes) → 'ifc' | 'step' | 'cis2' (steel as members, not solids: cis2-read.js reads it) | 'obj' | 'stl' | 'zip' | 'xml' | ''
 *   readRefModel(bytes, { limits }) → flat           throws RmError: words rm.err.<key>
 */
import { RmError, LIMITS } from './rmod-flat.js';
import { readIfc } from './rmod-ifc.js';
import { readStepModel } from './rmod-step.js';
import { readObj, readStl, binaryStl } from './rmod-mesh.js';

/** Past the blanks and comments a STEP file may begin with; one comment after the other, never back again. */
function past(s) { let i = 0; for (;;) { while (i < s.length && s.charCodeAt(i) <= 32) i++; if (!s.startsWith('/*', i)) return s.slice(i); const e = s.indexOf('*/', i + 2); if (e < 0) return ''; i = e + 2; } }
const ascii = (b, n) => { let s = ''; for (let i = 0, e = Math.min(n, b.length); i < e; i++) s += String.fromCharCode(b[i]); return s; };
export function modelKind(bytes) {
  const head = ascii(bytes, 65536), s = head.replace(/^\u00ef\u00bb\u00bf/, '').trimStart();
  if (/^PK(\u0003\u0004|\u0005\u0006)/.test(head) || /^\u001f\u008b/.test(head)) return 'zip';
  if (/^ISO-10303-21\s*;/i.test(past(s))) return /FILE_SCHEMA\s*\(\s*\(\s*'\s*IFC/i.test(s) ? 'ifc' : /FILE_SCHEMA\s*\(\s*\(\s*'\s*STRUCTURAL_FRAME_SCHEMA/i.test(s) ? 'cis2' : 'step';
  if (/^<\?xml|^<[\w:]*ifcXML/i.test(s)) return 'xml';
  if (bytes.length >= 84 && binaryStl(bytes)) return 'stl';
  if (/^solid\b/i.test(s) && /\bfacet\b/i.test(s)) return 'stl';
  if (!head.includes('\u0000') && /^\s*(#|v\s|o\s|g\s|mtllib\s|usemtl\s|vn\s|vt\s|s\s)/.test(s) && /(^|\n)\s*v[ \t]+[-+.\d]/.test(s)) return 'obj';
  return '';
}
export function readRefModel(bytes, { limits = LIMITS } = {}) {
  if (!bytes?.length) throw new RmError('empty');
  if (bytes.length > limits.bytes) throw new RmError('big', { max: limits.bytes / 1e6 });
  const kind = modelKind(bytes), o = { limits, until: Date.now() + limits.seconds * 1000 };
  if (!kind) throw new RmError('kind'); if (kind === 'zip' || kind === 'xml' || kind === 'cis2') throw new RmError(kind);
  try { return { ifc: readIfc, step: readStepModel, obj: readObj, stl: readStl }[kind](bytes, o); }
  catch (e) { if (e instanceof RmError) throw e; throw new RmError(kind); }
}
