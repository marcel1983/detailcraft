/* SPDX-License-Identifier: Apache-2.0 */
/**
 * config.mjs — where the server keeps its things and how it listens (server/). server.json in the data folder: { host, port, names, cert, key, copies: { dir, keep, hours } }, and only when it was said: from, inside, behind (door.mjs).
 *
 *   dataDir(given)            the folder: --data, else DETAILCRAFT_DATA, else detailcraft-server in the person's own folder
 *   loadConfig(dir) · saveConfig(dir, c)
 *   addresses(c) → the addresses people can open                      isLocal(host) → only this computer
 *   c.wrong: [{ in, text }]   what stands under from, inside or behind and may not; it counts for nothing, and is not written again
 *   goodHost(header, c) → may a request name the server like this: an address, localhost, this computer's name or one the user gave. Anything else is another site that points here. Addresses of the internet are door.mjs's
 *   takeLock(dir) → { free() } or throws { code: 'running' }           run.json: whose server is running on this folder; wantsStop(dir) / askStop(dir): the file `stop`
 */
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { readJson, writeJson } from './disk.mjs';
import { hostOf, sortNets } from './door.mjs';

export const dataDir = (given) => path.resolve(given || process.env.DETAILCRAFT_DATA || path.join(os.homedir(), 'detailcraft-server'));
const int = (v, lo, hi, none) => (Number.isInteger(v) && v >= lo && v <= hi ? v : none);
export function loadConfig(dir) {
  const c = readJson(path.join(dir, 'server.json'), {}), k = c.copies && typeof c.copies === 'object' ? c.copies : {}, door = {}, wrong = [];
  for (const w of ['from', 'inside', 'behind']) if (c[w] !== undefined && c[w] !== null) { const { good, bad } = sortNets(c[w], w); if (w === 'from' || good.length) door[w] = good; for (const text of bad) wrong.push({ in: w, text }); }   // a `from` with nothing sound in it lets in this computer only
  return {
    ...door, ...(wrong.length ? { wrong } : {}),
    host: net.isIP(c.host) ? c.host : '127.0.0.1', port: int(c.port, 1, 65535, 8210),
    names: Array.isArray(c.names) ? c.names.filter((n) => typeof n === 'string' && NAME.test(n)).slice(0, 20) : [],
    cert: typeof c.cert === 'string' ? c.cert : '', key: typeof c.key === 'string' ? c.key : '',
    copies: { dir: typeof k.dir === 'string' && path.isAbsolute(k.dir) ? k.dir : path.join(dir, 'copies'), keep: int(k.keep, 1, 1000, 14), hours: int(k.hours, 1, 24 * 30, 24) },
  };
}
export const saveConfig = (dir, { wrong, ...c }) => writeJson(path.join(dir, 'server.json'), c);

export const NAME = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i;
export const isLocal = (host) => host === '::1' || /^127\./.test(host);
const mine = () => os.hostname().toLowerCase();
export function addresses(c) {
  const s = c.cert ? 'https' : 'http', url = (h) => `${s}://${h.includes(':') ? `[${h}]` : h}:${c.port}/`;
  if (isLocal(c.host)) return [url(c.host === '127.0.0.1' ? 'localhost' : c.host)];
  const all = c.host === '0.0.0.0' || c.host === '::' ? Object.values(os.networkInterfaces()).flat().filter((n) => n && !n.internal && n.family === 'IPv4').map((n) => n.address) : [c.host];
  return [...new Set([...c.names, ...all, ...(NAME.test(mine()) ? [mine()] : [])])].map(url);
}
export function goodHost(header, c) {
  const h = hostOf(header);
  return !!h && (!!net.isIP(h) || h === 'localhost' || h === mine() || h === mine().split('.')[0] || h === mine().split('.')[0] + '.local' || c.names.some((n) => n.toLowerCase() === h));
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export function running(dir) { const r = readJson(path.join(dir, 'run.json')); return r && Number.isInteger(r.pid) && r.pid !== process.pid && alive(r.pid) && Date.now() - r.beat < 60e3 ? r : null; }
export function takeLock(dir, more = {}) {
  const file = path.join(dir, 'run.json'), r = running(dir);
  if (r && r.pid !== process.pid) throw Object.assign(new Error('running'), { code: 'running', pid: r.pid });
  const beat = () => { try { writeJson(file, { pid: process.pid, beat: Date.now(), ...more }); } catch { /* the disk is full: told elsewhere */ } };
  fs.rmSync(path.join(dir, 'stop'), { force: true });
  beat();
  const t = setInterval(beat, 15e3); t.unref();
  return { free: () => { clearInterval(t); fs.rmSync(file, { force: true }); fs.rmSync(path.join(dir, 'stop'), { force: true }); } };
}
export const askStop = (dir) => fs.writeFileSync(path.join(dir, 'stop'), '');
export const wantsStop = (dir) => fs.existsSync(path.join(dir, 'stop'));
