/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/stale.js — are forces taken from a solved frame still those of the model? No DOM.
 *
 *   textHash(value) → 8 hexadecimal figures of a value's content, whatever the order of its keys
 *   frameHash(model) → the same of a frame's model (analysis.js frameOf): its members, supports, loads and combinations, not the names in it
 *   frameNow(state, version?) → the hash of the frame the model gives now; with the model's version (model.js) it is worked out once for it
 * A load case taken from a frame keeps where it is from: src { h: that frame's hash, m: the method of its combinations } (conn-design.js).
 */
import { frameOf } from '../analysis.js';

/** The same content written the same way: keys in order, so that a file saved and opened again keeps its hash. */
const plain = (v, skip) => (Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v, (x) => plain(x, skip)) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined && k !== skip).map((k) => [k, plain(v[k], skip)])) : v);
/** FNV-1a, twice. */
export function textHash(value, skip = '') {
  const text = JSON.stringify(plain(value, skip));
  let a = 0x811c9dc5, b = 0x01000193; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ (c + (i & 255)), 0x85ebca6b) >>> 0; }
  return ((a ^ (b >>> 7)) >>> 0).toString(16).padStart(8, '0');
}
export const frameHash = (model) => textHash(model, 'name');
let last = { version: null, hash: '' };
export function frameNow(state, version = null) {
  if (version !== null && last.version === version) return last.hash;
  let hash = ''; try { hash = frameHash(frameOf(state, state.analysis).model); } catch { /* no frame to be made of it: no force is of it */ }
  if (version !== null) last = { version, hash }; return hash;
}
