import { $, $$, menu, still, mode } from './app.js';
import { esc } from './render.js';
import { lineup, short as SHORT } from './lineup.js';
const feat = menu ? lineup(menu) : [];

const stage = $('.stage'), pin = $('.pin'), big = $('#big'), copy = $('.copy'), lh = $('.lh'), fl = [], N = feat.length; let G;
function mk(f, main) {
  const d = document.createElement('div'); d.className = 'fly'; const im = new Image(); im.onerror = () => { im.onerror = null; if (f.spare) im.src = f.spare; }; im.src = f.src; im.alt = ''; if (f.round) { im.style.borderRadius = '50%'; im.style.objectFit = 'cover'; } d.append(im); pin.insertBefore(d, copy); let l;
  if (main) { l = document.createElement('button'); l.type = 'button'; l.className = 'lab'; l.innerHTML = `<span>${esc(SHORT(f.item.name))}${f.only ? `<small>${f.only}</small>` : ''}</span>`; l.onclick = () => dispatchEvent(new CustomEvent('see', { detail: { id: f.item.id, mode: f.only ? 'pickup' : menu.ship.includes(f.item) && mode === 'pickup' && menu.pickup.find(p => SHORT(p.name) === SHORT(f.item.name)) ? 'same' : 'ship', name: SHORT(f.item.name) } })); pin.append(l); }
  fl.push({ d, im, l, main });
}
feat.forEach(f => mk(f, 1));
function lay() {
  const W = innerWidth, H = pin.clientHeight, m = W < 900, R = m ? W * 1.04 : W * .43, cx = m ? -W * .3 : -W * .035, cy = m ? -W * .13 : -W * .03;
  const rings = m ? [[Math.max(W * 2.02, H * .98), W * .35]] : [[R * 1.62, W * .115], [R * 2.16, W * .155]], slots = [];
  rings.forEach(([r, s], q) => { const n = Math.floor(2 * Math.PI * r / (s * 1.22)); for (let i = 0; i < n; i++) slots.push({ r, s, a: i / n * 6.2832 + q * .12, q, o: i }); });
  const off = s => { const x = cx + s.r * Math.cos(s.a), y = cy + s.r * Math.sin(s.a); return x > -40 && x < W + 60 && y > -40 && y < H + 60 ? 0 : 1; };
  slots.sort((a, b) => off(a) - off(b) || a.o - b.o);
  while (N && fl.length < slots.length) mk(feat[fl.length % N], 0);
  const c = m ? 3 : 6, rows = Math.ceil(N / c) || 1, shut = $('.shut'), top = (m ? 138 : 200) + (shut ? shut.offsetHeight + 10 : 0), cap = m ? 34 : 44, ch = Math.min((H - top - (m ? 16 : 40)) / rows, m ? 190 : 330), cw = (W - (m ? 16 : 140)) / c, sz = Math.min(cw * .86, ch - cap - (m ? 8 : 20));
  fl.forEach((f, i) => { f.s = slots[i % slots.length]; f.d.style.width = f.d.style.height = f.s.s + 'px'; f.d.hidden = !(i < slots.length || f.main);
    if (f.main) { f.gx = (m ? 8 : 70) + cw * (i % c + .5); f.gy = top + ch * Math.floor(i / c) + sz / 2; f.l.style.cssText += `;width:${cw - 6}px;height:${sz + cap}px;transform:translate(${f.gx - cw / 2 + 3}px,${f.gy - sz / 2 + 4}px)`; } });
  big.style.width = big.style.height = R * 2 + 'px'; G = { W, H, R, cx, cy, sz }; draw(last);
}
const E = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, C = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
let last = 0, on = true;
function draw(t) {
  const p = C(-stage.getBoundingClientRect().top, 0, stage.offsetHeight - innerHeight), e0 = C(p, .06, .62), { W, H, R, cx, cy, sz } = G;
  big.style.transform = `translate(${cx - R - e0 * R * 1.3}px,${cy - R - e0 * R * 1.3}px) rotate(${t * .0035}deg)`;
  const co = 1 - C(p, .04, .2), lo = C(p, .62, .74); copy.style.opacity = co; copy.style.transform = `translateY(${-(1 - co) * 50}px)`; copy.style.visibility = co ? '' : 'hidden'; lh.style.opacity = C(p, .55, .68);
  for (let i = 0; i < fl.length; i++) { const f = fl[i]; if (f.d.hidden) continue; const s = f.s, a = s.a + t * .000035 * (s.q ? -1 : 1), x = cx + s.r * Math.cos(a), y = cy + s.r * Math.sin(a); let X, Y, S, o = 1, r = t * .006 * (i % 2 ? 1 : -1) + i * 37;
    if (f.main) { const e = E(C(e0, i % 6 * .04, .76 + i % 6 * .04)), b = Math.sin(Math.PI * e); X = x + (f.gx - x) * e + (f.gx - W / 2) * b * .9; Y = y + (f.gy - y) * e + (f.gy - H / 2) * b * .7; S = 1 - e + e * sz / s.s + b * .75; r = (r % 360) * (1 - e) + b * 200; f.l.style.opacity = lo; f.l.style.visibility = lo ? 'visible' : 'hidden'; }
    else { const e = e0 * e0; X = x + (x - W * .4) * e * 2.4; Y = y + (y - H * .4) * e * 2.4; S = 1 + e * 1.6; o = 1 - C(e0, .35, .7); }
    f.d.style.opacity = o; f.d.style.transform = `translate(${X - s.s / 2}px,${Y - s.s / 2}px) scale(${S})`; f.im.style.transform = `rotate(${r}deg)`; }
}
const loop = t => { if (!on) return; last = still ? 0 : t; draw(last); if (!still) requestAnimationFrame(loop); };
new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) requestAnimationFrame(loop); }).observe(stage);
if (still) addEventListener('scroll', () => draw(0), { passive: true });
let w = 0; addEventListener('resize', () => { if (innerWidth !== w || innerWidth >= 900) { w = innerWidth; lay(); } }); w = innerWidth; lay();
