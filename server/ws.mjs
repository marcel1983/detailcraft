/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ws.mjs — the server's side of WebSocket (RFC 6455), as much as the session needs: whole binary messages both ways, pings, a clean close. No library.
 *
 *   const c = accept(req, socket, head, { max, onMessage(bytes), onClose() })   answers the upgrade; null (and the socket closed) when it is no sound request
 *   c.send(bytes) · c.ping() · c.close(code) · c.pause() · c.resume() · c.waiting (bytes not taken by the other side yet) · c.seen (when it last sent something)
 * A message over `max`, an unmasked frame, a text message, or anything the standard forbids ends the line; nothing larger than `max` is kept in memory.
 */
import crypto from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';   // RFC 6455, 1.3
export const answerKey = (key) => crypto.createHash('sha1').update(key + GUID).digest('base64');
export const refuse = (socket, status, text) => { if (!socket.destroyed) socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); };

export function frame(op, data = Buffer.alloc(0)) {
  const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
  if (n >= 126) { head[0] = 0x80 | op; if (n < 65536) { head[1] = 126; head.writeUInt16BE(n, 2); } else { head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); } }
  return [head, data];
}

export function accept(req, socket, head, { max, onMessage, onClose }) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || !/^websocket$/i.test(req.headers.upgrade || '') || req.headers['sec-websocket-version'] !== '13' || !/^[A-Za-z0-9+/]{22}==$/.test(key || '')) { refuse(socket, 400, 'Bad Request'); return null; }
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${answerKey(key)}\r\n\r\n`);
  socket.setNoDelay(true); socket.setTimeout(0);
  let have = [], size = 0, parts = [], got = 0, inMessage = false, closed = false;
  const c = {
    seen: Date.now(),
    get waiting() { return socket.writableLength; },
    send(bytes) { if (closed) return; const [h, d] = frame(2, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)); socket.cork(); socket.write(h); socket.write(d); socket.uncork(); },
    ping() { if (!closed) socket.write(Buffer.concat(frame(9))); },
    close(code = 1000) { if (closed) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); socket.end(Buffer.concat(frame(8, b))); end(); setTimeout(() => socket.destroy(), 2000).unref(); },
    pause: () => socket.pause(), resume: () => socket.resume(),
  };
  function end() { if (closed) return; closed = true; have = []; parts = []; onClose(); }
  const need = (n) => { if (size < n) return null; if (have.length > 1 && have[0].length < n) have = [Buffer.concat(have)]; return have[0]; };
  const take = (n) => { const b = need(n), out = b.subarray(0, n); size -= n; if (b.length === n) have.shift(); else have[0] = b.subarray(n); return out; };
  function read(chunk) {
    if (closed) return;
    c.seen = Date.now();
    if (chunk.length) { have.push(chunk); size += chunk.length; }
    while (!closed) {
      const h = size >= 2 ? need(2) : null;
      if (!h) return;
      const fin = !!(h[0] & 0x80), op = h[0] & 15, short = h[1] & 127, control = op >= 8, hl = 2 + (short === 126 ? 2 : short === 127 ? 8 : 0) + 4;
      if (h[0] & 0x70 || !(h[1] & 0x80) || (control && (!fin || short > 125)) || ![0, 2, 8, 9, 10].includes(op) || (op === 0) !== inMessage && !control) return c.close(op === 1 ? 1003 : 1002);
      const f = need(hl);
      if (!f) return;
      const big = short === 127 ? f.readBigUInt64BE(2) : 0n, n = short === 126 ? f.readUInt16BE(2) : short === 127 ? (big > BigInt(max) ? Infinity : Number(big)) : short;
      if (n + got > max) return c.close(1009);
      if (size < hl + n) return;   // the rest is on its way
      const mask = Buffer.from(take(hl).subarray(hl - 4)), d = n ? Buffer.from(take(n)) : Buffer.alloc(0);
      for (let i = 0; i < n; i++) d[i] ^= mask[i & 3];
      if (op === 8) return c.close(1000);
      if (op === 9) { socket.write(Buffer.concat(frame(10, d))); continue; }
      if (op === 10) continue;
      if (parts.length > 4096) return c.close(1008);
      parts.push(d); got += n; inMessage = !fin;
      if (fin) { const all = parts.length === 1 ? parts[0] : Buffer.concat(parts); parts = []; got = 0; onMessage(new Uint8Array(all)); }
    }
  }
  socket.on('data', read);
  socket.on('error', () => { socket.destroy(); end(); });
  socket.on('close', end);
  if (head?.length) read(head);
  return c;
}
