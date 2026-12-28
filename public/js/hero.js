// The spinning cookies at the top of the homepage. Everything on the menu takes a turn in orbit, always at the same size.
// As you scroll, every cookie in the orbit falls. The first screen of "Our cookies" is filled straight from the orbit,
// and each row after that has its cookies fall in from the top as it comes on screen.
// The store's logo sits on the big snickerdoodle and shrinks into the top bar.
import { $, menu, still, mode } from './app.js';
import { orbit } from './lineup.js';
const stage = $('.stage'), pin = $('.pin'), sky = $('.sky'), rain = $('.rain'), mark = $('#mark'), home = $('.nav .logo'), big = $('#big'), copy = $('.copy'), grid = $('#grid'), TAU = Math.PI * 2, SPEED = .00003;
let G, list = [], fl = [], built = '';
function mk(f) {
  const d = document.createElement('div'), im = new Image(); d.className = f.round ? 'fly r' : 'fly'; d.hidden = true; d.dataset.n = f.name; d.dataset.id = f.item.id; im.alt = ''; im.decoding = 'async';
  d.append(im); sky.append(d); fl.push({ d, im, f, round: f.round });
}
// Pictures load just before their turn, so a long menu doesn't slow the page down.
function load(o) { if (o.loaded) return; o.loaded = true; const { im, f } = o; im.onerror = () => { im.onerror = null; if (f.spare) im.src = f.spare; }; im.src = f.src; }
const hide = (o, v) => { if (o.d.hidden !== v) o.d.hidden = v; };
/** Phones keep the giant cookie behind the words. Wider screens put the words on plain yellow, beside it (laptop) or under it (upright tablet). */
function shape(W, H) {
  if (W >= 600 && W > H) { const R = Math.min(W * .27, H * .62); return { R, cx: W * .09, cy: H * .36, r: R * 1.3, s: Math.min(W * .1, H * .2) }; }
  if (W >= 600) { const R = Math.min(W * .46, H * .3); return { R, cx: W * .14, cy: H * .18, r: R * 1.28, s: Math.min(W * .15, H * .11) }; }
  return { R: W * 1.04, cx: -W * .3, cy: -W * .2, r: Math.max(W * 2.02, H * .98), s: W * .35 };
}
/** The logo goes in the middle of the part of the big cookie that shows. On phones that's the space above the headline. */
function spot(g, W) { const L = W >= 600 ? g.R * .47 : Math.min(48, (copy.offsetTop - 12) / 2); return W >= 600 ? { L, mx: Math.max(L + W * .025, (g.cx + g.R) * .43), my: Math.max(L + 14, (g.cy + g.R) * .47) } : { L, mx: L + 16, my: L + 7 }; }
function lay() {
  if (!menu) return;
  if (built !== mode) { built = mode; for (const o of fl) { o.d.remove(); o.card?.classList.remove('air'); } fl = []; list = orbit(menu, mode); list.forEach(mk); }
  const W = innerWidth, H = pin.clientHeight, g = shape(W, H), N = list.length, n = Math.floor(TAU * g.r / (g.s * 1.22)), step = TAU / n;
  while (N && (fl.length < n || fl.length % N)) mk(list[fl.length % N]);
  // The first cookie starts at the far end of the visible arc and the rest follow it in, one place apart.
  let end = Math.PI; const seen = a => { const x = g.cx + g.r * Math.cos(a), y = g.cy + g.r * Math.sin(a); return x > 0 && x < W && y > 0 && y < H; }; while (end > -Math.PI && !seen(end)) end -= .02;
  const Y = scrollY, menuTop = stage.offsetHeight - 100;
  fl.forEach((o, i) => {
    const el = i < N && o.f.item ? grid.querySelector(`.it[data-id="${CSS.escape(o.f.item.id)}"]`) : null, box = el?.querySelector('.ph').getBoundingClientRect();
    if (o.card !== el) o.card?.classList.remove('air'); o.card = el; o.up = null; o.base = null; o.a = end - step * (i + .4);
    o.drop = H * (.02 + i % 5 * .025); o.size = el ? box.width : g.s; o.d.style.width = o.d.style.height = o.size + 'px';
    if (el) {
      o.gx = box.left + box.width / 2; o.gy = box.top + box.height / 2 + Y; o.roll = box.top + Y - menuTop >= H;
      if (o.roll) o.from = o.to = Math.max(menuTop, box.top + Y - H * 1.18);
      else { o.from = H * (.02 + i % 5 * .025); o.to = Math.min(menuTop * .97, Math.max(o.from + H * .7, o.gy - H * .5)); }
    }
  });
  const nb = home.getBoundingClientRect(); Object.assign(g, spot(g, W), { nx: nb.left + nb.width / 2, ny: nb.top + nb.height / 2 }); g.nk = nb.width / (g.L * 2); mark.style.width = mark.style.height = g.L * 2 + 'px'; mark.style.position = 'fixed';
  back = menuTop * .4; big.style.width = big.style.height = g.R * 2 + 'px'; G = { ...g, W, H, step, loop: step * fl.length, stop: Math.max(stage.offsetHeight, ...fl.map(o => o.card ? o.to : 0)) }; draw(last);
}
const C = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), E = t => t * t * t * (t * (t * 6 - 15) + 10);
// Everything is placed on the page itself, so the browser scrolls it. `at` follows the scroll with a short glide, and only that drives the flights.
let last = 0, raf = 0, at = scrollY, then = 0, now = 0, rolling = false, back = 0;
function put(o, X, Y, K, turn, op, e) {
  o.d.style.opacity = op; o.d.style.transform = `translate(${X - o.size / 2}px,${Y - o.size / 2}px) scale(${K})`; o.im.style.transform = `rotate(${turn}deg)`;
  if (o.round && o.e !== e) { o.e = e; o.im.style.borderRadius = `calc(${50 * (1 - e)}% + ${16 * e}px)`; o.d.style.setProperty('--s', 1 - e); }
}
function draw(t) {
  const { W, H, R, cx, cy, r, s, step, loop, L, mx, my, nx, ny, nk } = G, out = C(at, 0, H * .9), tall = W >= 600 && W <= H, co = 1 - C(at, H * (tall ? .12 : .3), H * (tall ? .4 : .7));
  big.style.transform = `translate(${cx - R - out * R * .5}px,${cy - R}px) rotate(${t * .003}deg)`;
  const f = C(at, 0, H * .55), g = f * f * (3 - 2 * f), docked = f === 1; mark.style.visibility = docked ? 'hidden' : ''; home.style.opacity = docked ? '' : 0;
  mark.style.transform = `translate(${mx + (nx - mx) * g - L}px,${my + (ny - my) * g - L}px) scale(${nk ** g})`;
  copy.style.opacity = co; copy.style.visibility = co ? '' : 'hidden';
  rolling = false;
  fl.forEach((o, i) => {
    // Where it is in the queue. Below one full turn it's in orbit. Past that it waits off screen until a place opens.
    const w = (((o.a + t * SPEED + Math.PI) % loop) + loop) % loop, on = w < TAU, a = on ? w - Math.PI : Math.PI, spin = t * .004 * (i % 2 ? 1 : -1) + i * 37, k = s / o.size;
    const ox = Math.max(cx + r * Math.cos(a), -s), oy = cy + r * Math.sin(a), shown = on && ox > -s * .7 && ox < W + s * .7 && oy > -s * .7 && oy < H + s * .7;
    if (on || w > loop - step * 2 || (o.card && at > o.from - H)) load(o);
    const air = v => { if (o.card && v !== o.up) { o.up = v; o.card.classList.toggle('air', v); } };
    if (o.card && !o.roll) {
      // First screen of the menu: from the orbit to the card, or in from the top if it was waiting its turn. Each eases round to upright by the shortest way.
      const p = C(at, o.from, o.to), e = E(p); air(p < 1); if (p === 1) return hide(o, true);
      if (!p) { o.base = null; if (!shown) return hide(o, true); hide(o, false); return put(o, ox, oy, k, spin, 1, 0); }
      if (o.base == null) { o.base = Math.round(spin / 360) * 360; o.orb = shown; }
      const x = o.orb ? ox : o.gx, y = o.orb ? oy : -s; hide(o, false);
      return put(o, x + (o.gx - x) * e, y + (o.gy - y) * e, k + (1 - k) * e + Math.sin(Math.PI * e) * .12, spin + (o.base - spin) * e, 1, e);
    }
    if (o.card) {
      // Rows further down: the cookies fall in when the row comes on screen, and always finish. Going back to the top resets them.
      if (at < back) o.t0 = 0; else if (!o.t0 && at >= o.from) { o.t0 = o.gy < scrollY ? 1 : now + o.gx / W * 180; o.y0 = scrollY - o.size * .6; if (o.d.parentNode !== rain) rain.append(o.d); }
      const p = o.t0 ? C(now, o.t0, o.t0 + 1000) : 0, e = 1 - (1 - p) ** 3; air(p < 1);
      if (o.t0 && p < 1) { rolling = true; hide(o, false); return put(o, o.gx + (1 - e) * (i % 2 ? 1 : -1) * W * .05, o.y0 + (o.gy - o.y0) * e, k + (1 - k) * e, (1 - e) * (i % 2 ? 1 : -1) * 220, 1, e); }
    }
    // In orbit, with its card further down the menu or in the other tab. It falls off the bottom of the screen with the rest.
    const q = C(at, o.drop, o.drop + H * .8); if (!shown || q === 1) return hide(o, true);
    if (o.d.parentNode !== sky) sky.append(o.d); hide(o, false); put(o, ox, oy + q * q * (3 - 2 * q) * H * 1.95, k, spin, 1, 0);
  });
}
// Computers set to show fewer animations get the same scene at half speed.
const tick = t => {
  raf = 0; const dt = Math.min(50, t - (then || t)), gap = scrollY - at; then = t; at = Math.abs(gap) < .5 ? scrollY : at + gap * (1 - Math.exp(-dt / 150));
  now = t; last = still ? t / 2 : t; draw(last); if (rolling || Math.min(at, scrollY) <= G.stop + 50 || at !== scrollY) raf = requestAnimationFrame(tick); else then = 0;
}, wake = () => { raf ||= requestAnimationFrame(tick); };
addEventListener('scroll', wake, { passive: true }); addEventListener('shelf', () => { lay(); wake(); }); document.fonts?.ready.then(lay);
let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w || w >= 600) { w = innerWidth; lay(); wake(); } });
new ResizeObserver(() => { lay(); wake(); }).observe(grid); lay(); wake();
