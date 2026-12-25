import { closureOn, addDays, shopNow, fmt } from './dates.js';
import { esc } from './render.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const inline = $('#menu-data');
export const menu = inline ? JSON.parse(inline.textContent) : await fetch('/api/menu').then(r => r.ok ? r.json() : null).catch(() => null);

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const q = new URLSearchParams(location.search).get('mode');
export let mode = ['ship', 'pickup'].includes(q) ? q : read('mode', 'ship');
export function setMode(m) { mode = m; save('mode', m); paint(); dispatchEvent(new Event('mode')); }
/** One cart per tab, because shipping and pickup have different items and prices. */
export const carts = { ship: [], pickup: [], ...read('cart', {}) };
export const find = (m, vid) => { for (const i of menu?.[m] || []) { const v = i.variations.find(v => v.id === vid); if (v) return { item: i, v }; } };
export function add(m, id, qty = 1, note = '') {
  const l = carts[m].find(l => l.id === id && (l.note || '') === note);
  if (l) l.qty = Math.min(50, l.qty + qty); else carts[m].push({ id, qty, note });
  carts[m] = carts[m].filter(l => l.qty > 0); save('cart', carts); paint(); dispatchEvent(new Event('cart'));
}
export let zip = read('zip', '');
export const setZip = z => { zip = z.replace(/\D/g, '').slice(0, 5); save('zip', zip); return zip; };
export const clearCarts = () => { save('cart', {}); save('monthly', null); save('note', ''); };
export const getMonthly = () => read('monthly', null), setMonthly = v => save('monthly', v), getNote = () => read('note', ''), setNote = v => save('note', v);
function paint() {
  const n = carts[mode].reduce((a, l) => a + l.qty, 0);
  $$('[data-count]').forEach(e => e.textContent = n ? ` (${n})` : '');
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
}
if (menu) for (const m of ['ship', 'pickup']) if (Array.isArray(carts[m])) carts[m] = carts[m].filter(l => find(m, l.id)); else carts[m] = [];
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); if (e.target.closest('[data-close]') || e.target.matches('dialog')) e.target.closest('dialog').close(); });
$('.nav .open').onclick = () => $('.menu-sheet').showModal();
$$('.menu-sheet a').forEach(a => a.addEventListener('click', () => $('.menu-sheet').close()));
paint();

if (menu) {
  const { closures } = menu.settings, now = shopNow().date, c = closureOn(now, closures) || closures.find(c => c.from > now && c.from <= addDays(now, 10)), d = { month: 'long', day: 'numeric' };
  const bar = $('.closed');
  const shut = c && `We’re closed ${c.from === c.to ? fmt(c.from, d) : `${fmt(c.from, d)} to ${fmt(c.to, d)}`}${c.reason ? ' for ' + esc(c.reason) : ''}.`;
  if (c && bar) { bar.innerHTML = `${shut} You can still order now and we’ll fill it when we’re back.`; bar.hidden = false; }
  if (c) $('.lh')?.insertAdjacentHTML('afterbegin', `<p class="shut">${shut}</p>`);
  if (!menu.live.ship || !menu.live.pickup) document.body.insertAdjacentHTML('beforeend', '<div class="preview">Preview with sample prices</div>');
}
const rolls = $$('.roll,.cut'), nav = $('.nav'), stage = $('.stage');
function onScroll() {
  nav.classList.toggle('on', stage ? stage.getBoundingClientRect().bottom <= innerHeight + 2 : scrollY > 30);
  if (!still) for (const r of rolls) { const b = r.parentElement.getBoundingClientRect(); if (b.bottom < -200 || b.top > innerHeight + 200) continue; const p = (innerHeight - b.top) / (innerHeight + b.height), w = r.offsetWidth;
    r.style.transform = r.classList.contains('roll') ? `translateX(${-w + p * (innerWidth + w)}px) rotate(${(p * (innerWidth + w)) / (Math.PI * w) * 360}deg)` : `rotate(${p * 140}deg)`; }
}
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
