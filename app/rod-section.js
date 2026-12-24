/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rod-section.js — a solid round bar as a section of the model's own: a tube whose hole is a tenth of a millimeter. The sag rods of a form are made of it (gen-portal-roof.js), and a file
 * of steel that names one gets it back (xch-in.js). No DOM.
 *   rodName(d) → { name: 'ROD 16', p }        rodSection(name) → the section 'ROD 16' names, 5 to 300 mm, or null
 *   rodProfile(name)       the same as getProfile gives a section of the model, with its width, area and weight: for steel worked out before the bar is in the model
 */
import { cleanCustom, getProfile } from './profiles.js';

const word = (v) => String(Math.round(v * 10) / 10);
export const rodName = (d) => { const name = 'ROD ' + word(d), t = Math.round((d / 2 - 0.05) * 1000) / 1000; return { name, p: { name, kind: 'CHS', family: 'custom', source: 'custom', D: d, t, width: d, depth: d, mass: Math.PI * d * d / 4 * 7.85e-3, loops: [] } }; };
export function rodSection(name) {
  const m = /^\s*ROD\s*(\d{1,3}(?:\.\d)?)\s*$/i.exec(String(name || '').slice(0, 40)), d = m ? Number(m[1]) : 0; if (!(d >= 5 && d <= 300)) return null;
  const q = rodName(d), r = cleanCustom({ name: q.name, kind: 'CHS', D: q.p.D, t: q.p.t }); return r.ok ? r.profile : null;
}
export function rodProfile(name) { const p = rodSection(name); return p ? getProfile(p.name, [p]) : null; }
