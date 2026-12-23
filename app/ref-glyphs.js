/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-glyphs.js — the words of a background as one mesh: every letter a small square with its picture from one texture, so that 60,000 words are one draw call.
 *
 *   wordsMesh(THREE, list, color(text) → [r, g, b], base, { most }) → { mesh, left } | null     base: [x, y] taken off the coordinates; left: letters over `most` that are not drawn
 */
import { charAdvance } from './font.js';

const CELL = 64, FONT = 40, SIDE = 2048, PER = SIDE / CELL, UP = 46, CAP = 0.718;
export function wordsMesh(THREE, list, color, base, { most = 400000 } = {}) {
  let n = 0, left = 0; for (const t of list) n += t.s.length; if (n > most) { left = n - most; n = most; } if (!n) return null;
  const c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d'); g.font = `${FONT}px Arial, "Liberation Sans", Helvetica, sans-serif`; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const cells = new Map(), cell = (ch) => { let k = cells.get(ch); if (k !== undefined) return k; k = cells.size < PER * PER - 1 ? cells.size : PER * PER - 1; cells.set(ch, k); const x = (k % PER) * CELL + 8, y = Math.floor(k / PER) * CELL + UP; if (k === PER * PER - 1) { g.fillRect(x + 4, y - 26, 16, 26); return k; } g.save(); g.beginPath(); g.rect(x - 8, y - UP, CELL, CELL); g.clip(); g.fillText(ch, x, y); g.restore(); return k; };
  const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), idx = new Uint32Array(n * 6); let q = 0;
  for (const t of list) {
    const [r, G, b] = color(t), x0 = t.x - base[0], y0 = t.y - base[1]; let pen = 0;
    for (const ch of t.s) {
      if (q >= n) break; const wide = charAdvance(ch) / 1000 / CAP; if (ch === ' ') { pen += wide; continue; }
      const k = cell(ch), s = 1 / (FONT * CAP), a = pen - 8 * s, e = pen + (CELL - 8) * s, lo = -(CELL - UP) * s, hi = UP * s, P = [[a, lo], [e, lo], [e, hi], [a, hi]], X = (k % PER) / PER, Y = 1 - (Math.floor(k / PER) + 1) / PER, w = 1 / PER;
      P.forEach(([u, v], i) => { pos.set([x0 + t.ux * u + t.vx * v, y0 + t.uy * u + t.vy * v, 0], q * 12 + i * 3); col.set([r, G, b], q * 12 + i * 3); }); uv.set([X, Y, X + w, Y, X + w, Y + w, X, Y + w], q * 8);
      idx.set([0, 1, 2, 0, 2, 3].map((i) => q * 4 + i), q * 6); q++; pen += wide;
    }
  }
  if (!q) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, q * 12), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, q * 8), 2)); geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, q * 12), 3)); geo.setIndex(new THREE.BufferAttribute(idx.subarray(0, q * 6), 1));
  const map = new THREE.CanvasTexture(c); map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.anisotropy = 4;
  return { mesh: new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })), left };
}
