import { buildMenu as fromSquare } from '../lib/square.js';
import { oldAddress } from '../functions/_middleware.js';
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { readPng, addCutouts } from '../lib/cutout.js'; import { lineup, giants, orbit } from '../public/js/lineup.js'; import { buildMenu } from '../lib/square.js'; import { png } from './png.mjs';
const sample = JSON.parse(fs.readFileSync(new URL('../public/data/sample-menu.json', import.meta.url))), menu = async (s = '') => { const m = await buildMenu({}, structuredClone(sample)); if (s) m.settings.home = s.split(', '); return m; };
test('tells see-through photos from solid ones, even when cut short', async () => {
  const a = png(900, 900, true), b = png(900, 900, false); assert.ok(a.length > 65536);
  assert.deepEqual(await readPng(a.subarray(0, 65536)), { w: 900, clear: true }); assert.deepEqual(await readPng(b.subarray(0, 65536)), { w: 900, clear: false }); assert.equal(await readPng(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
});
test('oversized photos are skipped and reported, and checks are capped', async () => {
  const real = globalThis.fetch; let calls = 0; const a = png(800, 800, true); globalThis.fetch = async u => { calls++; return new Response(a.subarray(0, 65536), { status: 206, headers: { 'Content-Range': `bytes 0-65535/${/huge/.test(u) ? 5e6 : a.length}` } }); };
  try { const items = [{ name: 'Big', photos: ['x.jpg', 'huge.png'] }, { name: 'Ok', photos: ['y.jpg', 'ok.png'] }, ...Array.from({ length: 60 }, (_, i) => ({ name: 'n' + i, photos: [`main${i}.png`] }))], p = await addCutouts(items); assert.equal(p.length, 1); assert.equal(items[0].cut, undefined); assert.equal(items[1].cut, 'ok.png'); assert.equal(calls, 40); } finally { globalThis.fetch = real; }
});
test('homepage lineup', async () => {
  // Use a fixed catalog for the fallback and high-resolution artwork checks.
  let m = await menu();
  m.ship = ['Snickerdoodles', 'Strawberry', 'Chocolate Chip Cookies', 'Oreo', 'Snickerdoodle Pecan', 'M&M', 'Double Fudge', 'Oatmeal', 'Platter', 'Macadamia', 'Peanut Butter', "S'More", 'Almond'].map(name => ({ name, image: 'photo.jpg' }));
  m.pickup = [];
  const usual = lineup(m); assert.equal(usual.length, 12); assert.deepEqual(giants(m).slice(0, 2), ['/img/c/snick.webp', '/img/c/chip_l.webp']);
  const it = m.ship.find(i => /almond/i.test(i.name)); it.cut = 'sq.png'; it.cutW = 1200; const l = lineup(m); assert.equal(l.length, 12); assert.equal(l.at(-1).src, 'sq.png'); assert.equal(giants(m)[0], '/img/c/snick.webp');
  // Exercise name-based fallback with unmapped sample items, independent of the Square snapshot.
  m = { settings: { home: ['strawberry shortcake', 'Snickerdoodles', 'Nothing'] },
    ship: [{ name: 'Strawberry Shortcake Cookies' }, { name: 'Snickerdoodles' }],
    pickup: [{ name: 'Snickerdoodles', cut: 'pick.png' }] }; const h = lineup(m); assert.deepEqual(h.map(f => f.src), ['/img/c/straw.webp', 'pick.png']); assert.equal(h[1].spare, '/img/c/snick_s.webp');
});
test('every item gets a turn in orbit', async () => {
  const m = await menu();
  // Cover the round-photo fallback independently of today's Square images.
  const brownie = { id: 'sample-brownie', name: 'Sample brownie', fromSquare: true, image: 'brownie.jpg' };
  m.ship.push(brownie);
  const o = orbit(m, 'ship'), names = o.map(f => f.name); for (const i of m.ship) if (i.image) assert.ok(names.includes(i.name), i.name);
  assert.ok(o.some(f => /brownie/i.test(f.name) && f.round)); assert.ok(o.every(f => m.ship.includes(f.item))); assert.ok(!orbit(m, 'pickup').some(f => /shirt/i.test(f.name)));
  brownie.cut = 'b.png'; assert.ok(orbit(m, 'ship').some(f => f.src === 'b.png' && !f.round));
});
test('old addresses land on the new site', () => {
  assert.equal(oldAddress('https://pickup.iversoncookies.com/s/order?x=1'), 'https://iversoncookies.com/?mode=pickup#shop');
  assert.equal(oldAddress('https://www.iversoncookies.com/faq?a=1'), 'https://iversoncookies.com/faq?a=1');
  for (const u of ['https://iversoncookies.com/', 'https://iverson-cookies.pages.dev/order']) assert.equal(oldAddress(u), null);
});
test('items never turned on for the online store stay off the site', async () => {
  const real = globalThis.fetch, it = (id, web) => ({ type: 'ITEM', id, present_at_all_locations: true, item_data: { name: id, ecom_visibility: web, variations: [{ id: id + 'v', present_at_all_locations: true, item_variation_data: { price_money: { amount: 500 } } }] } });
  const names = async list => { globalThis.fetch = async u => Response.json(String(u).includes('catalog') ? { objects: list } : { location: {} }); try { return (await fromSquare({ SQUARE_SHIP_TOKEN: 'x', SQUARE_PICKUP_TOKEN: 'x' }, { ship: [], pickup: [], settings: '' })).ship.map(i => i.name).join(); } finally { globalThis.fetch = real; } };
  assert.equal(await names([it('On', 'VISIBLE'), it('Never', undefined), it('Off', 'UNAVAILABLE'), it('Hid', 'HIDDEN')]), 'On'); assert.equal(await names([it('A'), it('B', 'HIDDEN')]), 'A');
});
