/* SPDX-License-Identifier: Apache-2.0 */
/** made-cert.mjs — a certificate signed by itself, for made-up names, with the dates a test asks for (X.509 v3, RFC 5280, written here byte by byte): nothing is fetched and no outside program is run. */
import crypto from 'node:crypto';
const der = (tag, ...parts) => { const b = Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(p)))), n = b.length; return Buffer.concat([Buffer.from(n < 128 ? [tag, n] : n < 256 ? [tag, 0x81, n] : [tag, 0x82, n >> 8, n & 255]), b]); };
const SEQ = 0x30, oid = (...bytes) => der(6, bytes), time = (ms) => der(0x18, new Date(ms).toISOString().replace(/[-:T]|\.\d+/g, '')), SHA256_RSA = der(SEQ, oid(0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 1, 1, 11), der(5));
/** → { cert, key } as PEM. names: DNS names or IPv4 addresses. */
export function madeCert(names, from, to) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), who = der(SEQ, der(0x31, der(SEQ, oid(0x55, 4, 3), der(12, 'made up for a test'))));
  const alt = der(SEQ, ...names.map((n) => (/^[\d.]+$/.test(n) ? der(0x87, n.split('.').map(Number)) : der(0x82, n)))), ext = der(0xa3, der(SEQ, der(SEQ, oid(0x55, 0x1d, 0x11), der(4, alt))));
  const body = der(SEQ, der(0xa0, der(2, [2])), der(2, [1 + crypto.randomInt(100)]), SHA256_RSA, who, der(SEQ, time(from), time(to)), who, publicKey.export({ type: 'spki', format: 'der' }), ext);
  const cert = der(SEQ, body, SHA256_RSA, der(3, [0], crypto.sign('sha256', body, privateKey)));
  return { cert: `-----BEGIN CERTIFICATE-----\n${cert.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`, key: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
}
