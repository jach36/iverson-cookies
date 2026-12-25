// Makes a PNG of a noisy brown disc, with a see-through or white background.
import { deflateSync, crc32 } from 'node:zlib';
export function png(w, h, clear) {
  const raw = Buffer.alloc((w * 4 + 1) * h); let n = 7;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * (w * 4 + 1) + 1 + x * 4, on = Math.hypot(x - w / 2, y - h / 2) < w * .49; n = (n * 1103515245 + 12345) & 0x7fffffff; if (on) raw.set([150 + n % 60, 90 + n % 40, 40, 255], i); else raw.set([255, 255, 255, clear ? 0 : 255], i); }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
