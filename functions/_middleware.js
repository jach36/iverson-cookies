// Puts the live menu and hours into the page before it's sent, so Google and AI engines can read them.
import { getMenu } from '../lib/square.js';
import { card } from '../public/js/render.js';
import { giants, shelf } from '../public/js/lineup.js';
import { clock } from '../public/js/dates.js';
const PAGES = new Set(['/', '/order', '/monthly']), D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, safe = o => JSON.stringify(o).replace(/</g, '\\u003c');
export function hoursText(h) {
  const rows = [], order = [1, 2, 3, 4, 5, 6, 0], s = d => d.slice(0, 3), t = x => x ? `${clock(x[0])} to ${clock(x[1])}` : 'Closed';
  for (const i of order) { const r = rows.at(-1); if (r && r.t === t(h[i])) r.b = i; else rows.push({ a: i, b: i, t: t(h[i]) }); }
  return rows.map(r => `${s(D[r.a])}${r.a === r.b ? '' : ' to ' + s(D[r.b])} ${r.t}`).join('<br>');
}
/** Sends www. to the main address, and the old pickup store's address to the Pickup menu. */
export function oldAddress(url) {
  const u = new URL(url), [, sub, host] = u.hostname.match(/^(www|pickup)\.(.+)$/) || []; if (!sub) return null;
  return sub === 'www' ? `https://${host}${u.pathname}${u.search}` : `https://${host}/?mode=pickup#shop`;
}
// The temporary *.pages.dev address works for testing but stays out of Google, so only the real domain is listed.
export async function onRequest(ctx) {
  const moved = oldAddress(ctx.request.url); if (moved) return Response.redirect(moved, 301);
  const res = await page(ctx); if (!new URL(ctx.request.url).hostname.endsWith('.pages.dev')) return res;
  const h = new Response(res.body, res); h.headers.set('X-Robots-Tag', 'noindex'); return h;
}
async function page(ctx) {
  const res = await ctx.next(), path = new URL(ctx.request.url).pathname;
  if (!(res.headers.get('Content-Type') || '').includes('text/html')) return res;
  let menu; try { menu = await getMenu(ctx); } catch { return res; }
  const r = new HTMLRewriter().on('[data-hours]', { element: e => e.setInnerContent(hoursText(menu.hours), { html: true }) })
    .on('#shop-ld', { text(t) { if (!t.lastInTextNode) { buf += t.text; return t.remove(); } buf += t.text; const o = JSON.parse(buf);
      o.openingHoursSpecification = menu.hours.flatMap((h, i) => h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: D[i], opens: hhmm(h[0]), closes: hhmm(h[1]) }] : []);
      for (const c of menu.settings.closures) o.openingHoursSpecification.push({ '@type': 'OpeningHoursSpecification', validFrom: c.from, validThrough: c.to, opens: '00:00', closes: '00:00' });
      if (!menu.live.ship) delete o.hasMenu; t.replace(safe(o), { html: true }); } });
  let buf = '';
  if (PAGES.has(path)) r.on('head', { element: e => e.append(`<script type="application/json" id="menu-data">${safe(menu)}</script>`, { html: true }) }).on('#grid', { element: e => e.setInnerContent(shelf(menu, 'ship').map(x => card(x.item, x.art)).join(''), { html: true }) });
  if (PAGES.has(path)) { const g = giants(menu); r.on('[data-home]', { element(e) { const u = g[+e.getAttribute('data-home')]; if (u) e.setAttribute(e.tagName === 'link' ? 'href' : 'src', u); } }); }
  const out = r.transform(res); if (PAGES.has(path)) { const h = new Response(out.body, out); h.headers.set('Cache-Control', 'no-cache'); h.headers.delete('ETag'); return h; } return out;
}
