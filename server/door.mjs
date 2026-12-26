/* SPDX-License-Identifier: Apache-2.0 */
/**
 * door.mjs — who may knock at all (server/): only this computer and private networks, before a page, a word or a name is given out. It only reads addresses; it opens nothing, asks nobody and changes nothing outside.
 *
 *   PRIVATE                       the networks that are let in when nothing else is said (RFC 1918, 3927, 4193, 4291, 6598)
 *   ip(text) → { v, n, text } | null             one address. An IPv4 address written as IPv6 (::ffff:…) is that IPv4 address; what is no plain address is none
 *   network(text) → { v, n, bits, text } | null  an address, or a network such as 192.168.1.0/24
 *   within(a, N) · isPrivate(a)                  an address, or a whole network, in another one / in one of PRIVATE
 *   hostOf(header) → the name or address a request asks for, or null when it is no sound one
 *   ownNets(ifaces) → [{ a, N }]                 this computer's addresses, each with its network
 *   const D = new Door(config, { say, ifaces, now })
 *   D.look(req) → null (let in) | { code, why, … }     code: 'door-outside' an address of the internet · 'door-net' a private one that server.json `from` leaves out · 'door-through' passed on by another program, which
 *                                 hides who asks · 'door-public' asked for by an address of the internet: somebody came in by a port that is open in the router, whoever it seems to be. Every refusal is counted
 *   D.here(a) · D.lets(a) · D.far(req)     this computer? · by its address alone · from another network than those this computer is in
 *   D.refused() → [{ code, from, host, by, n, first, last }]     since the start, the newest first; ten of a kind. 'passed': let in through a program said with `behind`, for somebody with an address of the internet
 *
 * server.json: from: [networks] narrows PRIVATE; inside: [networks] addresses of the internet a shop uses in its own network (rare); behind: [addresses] programs that may pass requests on. Without them: PRIVATE, none, none.
 * A Host is written by whoever asks, and so is a header: the first can only shut the door here, never open it; what stays then is the password. A name in it says nothing: where a router hides who comes,
 * somebody from the internet who uses a public name that leads there looks like the router, and is let in. check.mjs says so of such names.
 */
import net from 'node:net';
import os from 'node:os';

export function ip(text) {
  let s = String(text ?? '').trim().toLowerCase(); const v = net.isIP(s);
  if (v === 4) return { v, n: s.split('.').reduce((n, x) => n * 256n + BigInt(x), 0n), text: s };
  if (v !== 6) return null;
  s = s.replace(/%.*$/, ''); try { s = new URL(`http://[${s}]/`).hostname.slice(1, -1); } catch { return null; }
  const [a, b] = s.split('::').map((x) => (x ? x.split(':') : [])), all = b ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a, n = all.reduce((m, x) => m * 65536n + BigInt('0x' + x), 0n);
  if (n >> 32n === 0xffffn) { const w = n & 0xffffffffn, t = [24n, 16n, 8n, 0n].map((k) => (w >> k) & 255n).join('.'); return { v: 4, n: w, text: t }; }
  return { v, n, text: s };
}
const WIDE = { 4: 32, 6: 128 }, cut = (x, v, bits) => x >> BigInt(WIDE[v] - bits);
const written = (v, n) => (v === 4 ? [24n, 16n, 8n, 0n].map((k) => (n >> k) & 255n).join('.') : new URL(`http://[${[7, 6, 5, 4, 3, 2, 1, 0].map((k) => ((n >> BigInt(16 * k)) & 65535n).toString(16)).join(':')}]/`).hostname.slice(1, -1));
export function network(text) {
  const m = /^([0-9a-f:.]{2,45})(?:\/(\d{1,3}))?$/i.exec(String(text ?? '').trim()), a = m && ip(m[1]); if (!a) return null;
  const long = net.isIP(m[1]) === 6 && a.v === 4 ? 96 : 0, bits = m[2] === undefined ? WIDE[a.v] : Number(m[2]) - long; if (bits < 0 || bits > WIDE[a.v]) return null;
  const n = cut(a.n, a.v, bits) << BigInt(WIDE[a.v] - bits); return { v: a.v, n, bits, text: written(a.v, n) + (bits === WIDE[a.v] ? '' : '/' + bits) };
}
export const within = (a, N) => a.v === N.v && (a.bits ?? WIDE[a.v]) >= N.bits && cut(a.n, a.v, N.bits) === cut(N.n, N.v, N.bits);
export const PRIVATE = ['127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16', '100.64.0.0/10', '::1', 'fc00::/7', 'fe80::/10'].map(network);
export const isPrivate = (a) => PRIVATE.some((N) => within(a, N));
const LOOP = ['127.0.0.0/8', '::1'].map(network), NONE = ['0.0.0.0', '::'].map(network), any = (a, list) => list.some((N) => within(a, N));

/** What server.json or a command says, sorted into what may stand there and what may not. Nothing wrong ever widens the door. */
export const LARGEST = { 4: 16, 6: 32 };
export function sortNets(list, kind) {
  const good = [], bad = [];
  for (const x of Array.isArray(list) ? list.slice(0, 50) : [list]) {
    const N = typeof x === 'string' ? network(x) : null;
    const fits = N && (kind === 'from' ? isPrivate(N) : kind === 'inside' ? N.bits >= LARGEST[N.v] && !PRIVATE.some((P) => within(N, P) || within(P, N)) && !NONE.some((P) => within(P, N)) : N.bits === WIDE[N.v] && !any(N, NONE));
    if (fits) { if (!good.includes(N.text)) good.push(N.text); } else bad.push(String(x).slice(0, 60));
  }
  return { good, bad };
}

export function hostOf(header) {
  if (typeof header !== 'string' || !/^[\w.:[\]-]{1,260}$/.test(header)) return null;
  try { return new URL('http://' + header).hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '') || null; } catch { return null; }
}
export const ownNets = (ifaces = os.networkInterfaces()) => Object.values(ifaces).flat().filter(Boolean).map((i) => ({ a: ip(i.address), N: network(i.cidr || i.address), internal: !!i.internal })).filter((x) => x.a && x.N);

/** Headers a program puts in that passes requests on. A browser sends none of them by itself. */
const PASSED = /^(?:forwarded|via|x-forwarded(?:-[a-z-]+)?|x-original-(?:forwarded-for|host)|x-real-ip|x-(?:cluster-)?client-ip|(?:true-)?client-ip|cf-(?:connecting-ip|ray)|cdn-loop)$/;
/** The addresses those headers give for who asks: the last one of each, which is what the program itself saw. Only told, never trusted. */
const askers = (heads) => Object.keys(heads).filter((h) => PASSED.test(h) && !/^via$|-(?:host|proto|port|by|server|ray|loop|prefix|path|uri|ssl|scheme)$/.test(h)).map((h) => {
  let s = String(heads[h]).split(',').at(-1).trim(); if (h === 'forwarded') s = /(?:^|;)\s*for\s*=\s*("[^"]*"|[^;]*)/i.exec(s)?.[1] || '';
  s = s.trim().replace(/^"|"$/g, ''); return ip(s) || ip(/^\[([^\]]+)\](?::\d+)?$/.exec(s)?.[1] ?? /^([\d.]+):\d+$/.exec(s)?.[1]);
}).filter(Boolean);
const HOUR = 3600e3, SAY = { 'door-outside': 'its address is not in a private network', 'door-net': 'its network is not among those of `from`', 'door-through': 'passed on by another program', 'door-public': 'asked for by an address of the internet: is a port open in the router?', passed: 'let in through `behind`, for an address of the internet' };

export class Door {
  constructor(config = {}, { say = () => {}, ifaces = () => os.networkInterfaces(), now = Date.now } = {}) {
    const nets = (k) => sortNets(config[k] ?? [], k).good.map(network);
    Object.assign(this, { say, ifaces, now, from: config.from ? nets('from') : PRIVATE, inside: nets('inside'), behind: nets('behind'), list: new Map(), told: new Map() }); this.own = []; this.at = -Infinity;
  }
  mine() { const t = this.now(); if (!(t - this.at < 3000 && t >= this.at)) { this.at = t; this.own = ownNets(this.ifaces()); } return this.own; }
  here(a) { return any(a, LOOP) || this.mine().some((o) => o.a.v === a.v && o.a.n === a.n); }
  /** By the address alone. */
  lets(a) { return !!a && (any(a, this.from) || any(a, this.inside) || this.here(a)); }
  far(req) { const a = ip(req.socket.remoteAddress); return !!a && !this.here(a) && !this.mine().some((o) => within(a, o.N)); }
  look(req) {
    const a = ip(req.socket.remoteAddress), from = a?.text || '', here = !!a && this.here(a);
    if (!this.lets(a)) return this._no(a && isPrivate(a) ? 'door-net' : 'door-outside', { from }, from);
    const by = Object.keys(req.headers).find((h) => PASSED.test(h));
    if (by) {
      if (!any(a, this.behind) && !(here && this.behind.some((b) => this.here(b)))) return this._no('door-through', { from, by }, `${from}, ${by}`);
      const far = askers(req.headers).find((x) => !isPrivate(x) && !any(x, this.inside)); if (far) this._no('passed', { from, by: far.text }, '');
    }
    const host = hostOf(req.headers.host), h = host && ip(host);
    if (h && !isPrivate(h) && !any(h, this.inside) && !(here && (any(h, NONE) || this.here(h)))) return this._no('door-public', { from, host: h.text }, h.text);
    return null;
  }
  _no(code, x, why) {
    const t = this.now(), key = code + ' ' + x.from + ' ' + (x.host || x.by || ''), e = this.list.get(key) || { code, host: '', by: '', ...x, n: 0, first: t }; e.n++; e.last = t; this.list.delete(key); this.list.set(key, e);
    const same = [...this.list].filter(([, y]) => y.code === code); if (same.length > 10) this.list.delete(same[0][0]);
    const s = this.told.get(code) || { at: -Infinity, n: 0 }; s.n++;
    if (t - s.at >= HOUR || t < s.at) { this.say(`${code === 'passed' ? 'note' : 'not let in'}: ${x.from || '?'}${x.host ? ' asking for ' + x.host : ''}${x.by ? ' (' + x.by + ')' : ''}: ${SAY[code]}${s.n > 1 ? `; ${s.n} since the last line` : ''}`); s.at = t; s.n = 0; }
    this.told.set(code, s); return { code, why };
  }
  refused() { return [...this.list.values()].reverse(); }
}
