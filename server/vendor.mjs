/* SPDX-License-Identifier: Apache-2.0 */
/** vendor.mjs — the outside libraries the app needs beside it (devshell/vendor, got once with `npm run fetch-vendor`): lackingVendor(root) → the names of those that are not there. The server never downloads anything. */
import fs from 'node:fs';
import path from 'node:path';
export function lackingVendor(root) {
  const want = JSON.parse(fs.readFileSync(path.join(root, 'devshell/app.json'), 'utf8')).vendor || {};
  return Object.entries(want).filter(([lib, v]) => { try { return !fs.readdirSync(path.join(root, 'devshell/vendor', lib, v)).length; } catch { return true; } }).map(([lib]) => lib);
}
