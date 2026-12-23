/* SPDX-License-Identifier: Apache-2.0 */
/**
 * file-names.js — the names of files that go out together (NC, DXF, DWG in one zip or to one machine), made fit for Windows. No DOM.
 *
 *   distinctNames(files) → { files, changed: [[name it had, name it has]] }
 *
 * Windows takes "b1.nc1" and "B1.nc1" for one file: unpacked, the second would be written over the first. So of names that differ only in upper and lower
 * case the first keeps its own and the others get a number: "B1 (2).nc1". A name Windows keeps for itself (COM1, LPT2, NUL …) gets one too. Nothing else changes.
 */
const KEPT = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

export function distinctNames(files) {
  const all = new Set(files.map((f) => f.name.toLowerCase())), used = new Set(), changed = [];
  const out = files.map((f) => {
    const dot = f.name.lastIndexOf('.'), stem = dot > 0 ? f.name.slice(0, dot) : f.name, ext = dot > 0 ? f.name.slice(dot) : '';
    let name = f.name;
    if (KEPT.test(stem.split('.')[0]) || used.has(name.toLowerCase())) for (let n = 2; all.has(name.toLowerCase()) || used.has(name.toLowerCase()); n++) name = stem + ' (' + n + ')' + ext;
    used.add(name.toLowerCase());
    if (name === f.name) return f;
    changed.push([f.name, name]);
    return { ...f, name };
  });
  return { files: out, changed };
}
