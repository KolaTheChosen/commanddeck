// Generates assets/icon.png (256x256) with zero native dependencies.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const S = 256;
const px = Buffer.alloc(S * S * 4);

function set(x, y, r, g, b, a) {
  const i = (y * S + x) * 4;
  const na = a / 255;
  px[i] = Math.round(px[i] * (1 - na) + r * na);
  px[i + 1] = Math.round(px[i + 1] * (1 - na) + g * na);
  px[i + 2] = Math.round(px[i + 2] * (1 - na) + b * na);
  px[i + 3] = Math.max(px[i + 3], a);
}

function inRotatedSquare(dx, dy, half, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const rx = dx * c - dy * s, ry = dx * s + dy * c;
  return Math.max(Math.abs(rx), Math.abs(ry));
}

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const dx = x - S / 2, dy = y - S / 2;
    const d = Math.hypot(dx, dy);
    const qx = Math.abs(dx) - (S / 2 - 34);
    const qy = Math.abs(dy) - (S / 2 - 34);
    const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 34;
    if (corner > 0) continue;
    set(x, y, 8, 13, 22, 255);

    set(x, y, 61, 226, 255, Math.round(Math.exp(-Math.pow(d / 96, 2)) * 55));

    // Rotated concentric square frames (the "deck" motif)
    [86, 68, 50].forEach((h, i) => {
      const v = inRotatedSquare(dx, dy, h, (i % 2 ? -1 : 1) * 0.18);
      if (Math.abs(v - h) < 1.3) set(x, y, 61, 226, 255, 110 + i * 45);
    });

    // Command prompt chevron + underscore
    if (Math.abs(dx + 12) < 2.2 && dy > -12 && dy < 12 && Math.abs(Math.abs(dy) - (dx + 12)) < 2.2) {
      set(x, y, 166, 255, 107, 245);
    }
    if (dy > 9 && dy < 12 && dx > 4 && dx < 24) set(x, y, 166, 255, 107, 245);
    if (d < 3) set(x, y, 230, 245, 255, 240);
  }
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, data])) >>> 0);
  return Buffer.concat([len, t, data, crc]);
}

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', (() => { const b = Buffer.alloc(13); b.writeUInt32BE(S, 0); b.writeUInt32BE(S, 4); b[8] = 8; b[9] = 6; return b; })()),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const out = path.resolve('assets/icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log(`Wrote ${out} (${png.length} bytes)`);
