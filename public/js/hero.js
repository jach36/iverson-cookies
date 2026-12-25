// The spinning cookies at the top of the homepage. As you scroll, each one lands on its own card in the "Our cookies" menu.
import { $, menu, still, mode } from './app.js';
import { lineup } from './lineup.js';
const feat = menu ? lineup(menu) : [], N = feat.length, stage = $('.stage'), pin = $('.pin'), sky = $('.sky'), big = $('#big'), copy = $('.copy'), grid = $('#grid'), fl = []; let G;
function mk(f) {
  const d = document.createElement('div'), im = new Image(); d.className = 'fly'; im.onerror = () => { im.onerror = null; if (f.spare) im.src = f.spare; }; im.src = f.src; im.alt = ''; if (f.round) im.className = 'round';
  d.append(im); sky.append(d); fl.push({ d, im, f });
}
feat.forEach(mk);
/** Phones keep the giant cookie behind the words. Wider screens put the words on plain yellow, beside it (laptop) or under it (upright tablet). */
function shape(W, H) {
  if (W >= 600 && W > H) { const R = Math.min(W * .27, H * .62); return { R, cx: W * .09, cy: H * .36, r: R * 1.3, s: Math.min(W * .1, H * .2) }; }
  if (W >= 600) { const R = Math.min(W * .46, H * .3); return { R, cx: W * .14, cy: H * .18, r: R * 1.28, s: Math.min(W * .15, H * .11) }; }
  return { R: W * 1.04, cx: -W * .3, cy: -W * .2, r: Math.max(W * 2.02, H * .98), s: W * .35 };
}
function lay() {
  const W = innerWidth, H = pin.clientHeight, g = shape(W, H), n = Math.floor(2 * Math.PI * g.r / (g.s * 1.22)), slots = Array.from({ length: n }, (_, i) => i / n * 6.2832);
  const off = a => { const x = g.cx + g.r * Math.cos(a), y = g.cy + g.r * Math.sin(a); return x > -40 && x < W + 60 && y > -40 && y < H + 60 ? 0 : 1; };
  slots.sort((a, b) => off(a) - off(b) || a - b);
  while (N && fl.length < n) mk(feat[fl.length % N]);
  const Y = scrollY, menuTop = stage.offsetHeight - 100;
  fl.forEach((o, i) => {
    const item = i < N && o.f[mode === 'ship' ? 's' : 'p'], el = item ? grid.querySelector(`.it[data-id="${CSS.escape(item.id)}"]`) : null, box = el?.querySelector('.ph').getBoundingClientRect(), card = box && box.top + Y - menuTop < H ? el : null; // only cards on the menu's first screen get a landing
    o.a = slots[i % n]; o.d.style.width = o.d.style.height = g.s + 'px'; o.d.hidden = i >= n && !card; o.card?.classList.remove('air'); o.card = card; o.up = null;
    if (card) { o.gx = box.left + box.width / 2; o.gy = box.top + box.height / 2 + Y; o.gs = box.width; o.from = H * (.05 + i % 6 * .02); o.to = Math.min(menuTop * .97, Math.max(o.from + H * .5, o.gy - H * .62)); }
  });
  big.style.width = big.style.height = g.R * 2 + 'px'; G = { ...g, W, H, stop: Math.max(stage.offsetHeight, ...fl.map(o => o.card ? o.to : 0)) }; draw(last);
}
const E = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, C = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
let last = 0, raf = 0;
function draw(t) {
  const { W, H, R, cx, cy, r, s } = G, Y = scrollY, out = C(Y, H * .05, H * .95), tall = W >= 600 && W <= H, co = 1 - C(Y, H * (tall ? .08 : .3), H * (tall ? .32 : .7));
  big.style.transform = `translate(${cx - R - out * (R + cx + 60)}px,${cy - R - out * (R + cy + 60)}px) rotate(${t * .0035}deg)`;
  copy.style.opacity = co; copy.style.visibility = co ? '' : 'hidden';
  fl.forEach((o, i) => {
    if (o.d.hidden && !o.card) return;
    const a = o.a + t * .000035, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); let X, Z, S, op = 1, turn = t * .006 * (i % 2 ? 1 : -1) + i * 37;
    if (o.card) {
      const e = E(C(Y, o.from, o.to)), b = Math.sin(Math.PI * e), gy = o.gy - Y, up = e < 1; if (up !== o.up) { o.up = up; o.d.hidden = !up; o.card.classList.toggle('air', up); } if (!up) return;
      X = x + (o.gx - x) * e + (o.gx - W / 2) * b * .5; Z = y + (gy - y) * e; S = 1 - e + e * o.gs / s + b * .6; turn = (turn % 360) * (1 - e) + b * 200;
    } else { const e = out * out; X = x + (x - W * .4) * e * 2.4; Z = y + (y - H * .4) * e * 2.4; S = 1 + e * 1.6; op = 1 - C(out, .35, .8); }
    o.d.style.opacity = op; o.d.style.transform = `translate(${X - s / 2}px,${Z - s / 2}px) scale(${S})`; o.im.style.transform = `rotate(${turn}deg)`;
  });
}
// Computers set to show fewer animations get the same scene at half speed.
const tick = t => { raf = 0; const on = scrollY <= G.stop + 50; sky.hidden = !on; last = still ? t / 2 : t; draw(last); if (on) raf = requestAnimationFrame(tick); }, wake = () => { raf ||= requestAnimationFrame(tick); };
addEventListener('scroll', wake, { passive: true }); addEventListener('shelf', () => { lay(); wake(); }); document.fonts?.ready.then(lay);
let w = innerWidth; addEventListener('resize', () => { if (innerWidth !== w || w >= 600) { w = innerWidth; lay(); wake(); } });
new ResizeObserver(() => { lay(); wake(); }).observe(grid); lay(); wake();
