// Finds see-through cookie photos (transparent PNGs) in Square, so the homepage can spin them.
const MAX = 3e6, CHECKS = 40, seen = new Map(); // Cloudflare's free plan allows 50 outside requests per page, so checks are capped

/** Reads the first bytes of a PNG. Returns { w, clear }, where clear means the top left corner is see-through, or null if it isn't a PNG. */
export async function readPng(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.length < 33 || v.getUint32(0) !== 0x89504e47) return null;
  const w = v.getUint32(16), depth = b[24], type = b[25], data = []; let trns = null, at = 8;
  while (at + 8 <= b.length) { const len = v.getUint32(at), name = String.fromCharCode(...b.subarray(at + 4, at + 8)), body = b.subarray(at + 8, Math.min(b.length, at + 8 + len)); if (name === 'tRNS') trns = body; if (name === 'IDAT') data.push(body); else if (data.length) break; at += 12 + len; }
  if (!data.length || (type !== 4 && type !== 6 && !(type === 3 && trns))) return { w, clear: false };
  const z = new DecompressionStream('deflate'), wr = z.writable.getWriter(), rd = z.readable.getReader(), px = [];
  (async () => { for (const d of data) await wr.write(d); await wr.close(); })().catch(() => {}); // the file is cut short on purpose
  try { while (px.length < 9) { const { value, done } = await rd.read(); if (done) break; px.push(...value.subarray(0, 9)); } } catch {} rd.cancel().catch(() => {});
  const s = depth / 8, i = type === 3 ? px[1] >> (8 - depth) : 0, a = type === 3 ? trns[i] ?? 255 : px[1 + (type === 6 ? 3 : 1) * s]; // px[0] is the row's filter, which never changes the first pixel
  return { w, clear: a !== undefined && a < 30 };
}
async function check(url) {
  if (seen.has(url)) return seen.get(url);
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-65535' }, cf: { cacheTtl: 86400, cacheEverything: true } }); if (!r.ok) { await r.body?.cancel(); return null; }
    const size = +(r.headers.get('Content-Range')?.split('/')[1] || r.headers.get('Content-Length') || 0), rd = r.body.getReader(), b = new Uint8Array(65536); let n = 0;
    while (n < b.length) { const { value, done } = await rd.read(); if (done) break; const part = value.subarray(0, b.length - n); b.set(part, n); n += part.length; } rd.cancel().catch(() => {});
    const p = await readPng(b.subarray(0, n)), out = p?.clear ? { url, w: p.w, big: size > MAX } : false; seen.set(url, out); return out;
  } catch { return null; }
}
/** Adds `cut` and `cutW` to every item with a see-through photo. Extra photos are checked before main photos. Items need `photos`, which is removed. */
export async function addCutouts(items, first = () => false) {
  const problems = [], jobs = []; for (const i of items) (i.photos || []).forEach((url, k) => { if (!/\.jpe?g($|\?)/i.test(url)) jobs.push({ i, url, rank: (k ? 0 : 2) + (first(i) ? 0 : 1) }); });
  jobs.sort((a, b) => a.rank - b.rank); const fresh = [...new Set(jobs.map(j => j.url))].filter(u => !seen.has(u)).slice(0, CHECKS), got = new Map(await Promise.all(fresh.map(async u => [u, await check(u)]))), found = jobs.map(j => got.get(j.url) ?? seen.get(j.url));
  found.forEach((c, k) => { const { i } = jobs[k]; if (!c || i.cut) return; if (c.big) problems.push(`The see-through photo on "${i.name}" is over 3 MB, so the homepage skipped it.`); else { i.cut = c.url; i.cutW = c.w; } });
  for (const i of items) delete i.photos; return problems;
}
