// Places test orders in Square's sandbox through the site's own checkout code, then prints what Square stored. No real money.
// Usage: node tests/sandbox.mjs   (needs a sandbox token in SQUARE_SANDBOX_TOKEN, or a proxy that adds it)
// It adds three test items the first time and uses the same ones after that. It never deletes anything.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { square, getMenu } from '../lib/square.js';
import { onRequestPost } from '../functions/api/checkout.js';
import { boxDates, pickupDays, startMonths } from '../public/js/dates.js';
import { quote, monthlyQuote } from '../public/js/shipping.js';
import { lineup } from '../public/js/lineup.js';
import { png } from './png.mjs';

const token = process.env.SQUARE_SANDBOX_TOKEN || 'placeholder';
const env = { SQUARE_ENV: 'sandbox', SQUARE_SHIP_TOKEN: token, SQUARE_PICKUP_TOKEN: token };
const api = (path, body) => square(env, token, path, body), id = () => crypto.randomUUID();
const sample = fs.readFileSync(new URL('../public/data/sample-menu.json', import.meta.url), 'utf8');
env.ASSETS = { fetch: async () => new Response(sample) };
let n = 0;
const ok = (t, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', t, x); if (c) n++; else process.exitCode = 1; };

const loc = (await api('/v2/locations')).locations.find(l => l.status === 'ACTIVE');
env.SQUARE_SHIP_LOCATION = env.SQUARE_PICKUP_LOCATION = loc.id;
console.log('Sandbox location:', loc.name);

const items = (await api('/v2/catalog/list?types=ITEM')).objects || [];
if (!items.some(o => o.item_data?.name === 'Snickerdoodles [test]')) {
  const item = (k, name, price, description) => ({ type: 'ITEM', id: '#' + k, present_at_all_locations: true, item_data: { name, description, variations: [{ type: 'ITEM_VARIATION', id: '#' + k + 'v', present_at_all_locations: true, item_variation_data: { item_id: '#' + k, name: 'Regular', pricing_type: 'FIXED_PRICING', price_money: { amount: price, currency: 'USD' } } }] } });
  const settings = JSON.parse(sample).settings.split('\n').filter(l => !l.startsWith('Closed')).join('\n');
  const made = await api('/v2/catalog/batch-upsert', { idempotency_key: id(), batches: [{ objects: [item('a', 'Snickerdoodles [test]', 1600, '21 cookies.'), item('b', 'Monthly Box - 3 months [test]', 7000, ''), item('s', 'Website settings', 0, settings)] }] });
  const cookie = made.id_mappings.find(m => m.client_object_id === '#a').object_id;
  for (const [name, bytes] of [['menu.png', png(400, 400, false)], ['cutout.png', png(900, 900, true)]]) {
    const form = new FormData();
    form.set('request', new Blob([JSON.stringify({ idempotency_key: id(), object_id: cookie, image: { type: 'IMAGE', id: '#p', image_data: { caption: name } } })], { type: 'application/json' }));
    form.set('image_file', new Blob([bytes], { type: 'image/png' }), name);
    const r = await fetch('https://connect.squareupsandbox.com/v2/catalog/images', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Square-Version': '2026-12-16' }, body: form });
    assert.ok(r.ok, `photo upload ${r.status}`);
  }
  await new Promise(r => setTimeout(r, 4000));
}

const ctx = body => ({ env, waitUntil() {}, request: new Request('https://example.com/api/checkout', body ? { method: 'POST', body: JSON.stringify(body) } : {}) });
const menu = await getMenu(ctx()), S = menu.settings;
const a = menu.ship.find(i => i.name === 'Snickerdoodles [test]'), box = menu.monthly.find(i => i.name.endsWith('[test]'));
ok('menu loads with no problems', a && box?.boxes === 4 && !S.problems.length, S.problems.join());
ok('Square keeps the see-through photo', !!a?.cut, a?.cut || '');
ok('it reaches the homepage', lineup(menu).some(f => a?.cut && f.src === a.cut));

const who = { name: 'Test Person', phone: '3015550100', street: '1 Main St', city: 'Temple Hills', zip: '20748', boxNote: 'Happy birthday, Mom!' };
async function order(label, body) {
  const r = await onRequestPost(ctx({ ...who, ...body })), j = await r.json();
  ok(`${label} order opens a payment page`, r.ok, r.ok ? j.url : JSON.stringify(j)); if (!r.ok) return null;
  const link = (await api('/v2/online-checkout/payment-links')).payment_links.find(l => l.url === j.url || l.long_url === j.url);
  return (await api('/v2/orders/' + link.order_id)).order;
}
const v = a.variations[0].id, two = [{ id: v, qty: 2 }];
const ship = await order('shipping', { mode: 'ship', items: two, fee: quote(S.rates, '20748', 2).fee });
if (ship) {
  const f = ship.fulfillments?.[0];
  ok('shipping fee is on the order', JSON.stringify(ship.service_charges || []).includes('1700'));
  ok('shipping address is on the order', f?.type === 'SHIPMENT' && f.shipment_details.recipient.address?.postal_code === '20748');
  ok('box note is on the order', f?.shipment_details.shipping_note === who.boxNote && ship.line_items[0].note?.includes(who.boxNote));
  ok('total is right', ship.total_money.amount >= 4900, '$' + ship.total_money.amount / 100);
}
const d = pickupDays({ hours: menu.hours, ...S })[2];
const pick = await order('pickup', { mode: 'pickup', items: two, pickupAt: `${d.date}T${d.times[0]}` }), p = pick?.fulfillments?.[0]?.pickup_details;
if (pick) ok('pickup time and note are on the order', p?.pickup_at && p.note === who.boxNote, p?.pickup_at);
const start = startMonths()[0];
const mon = await order('monthly', { mode: 'monthly', items: [{ id: box.variations[0].id, qty: 1 }], start, day: 15, picks: Array(box.boxes).fill(v), dates: boxDates(box, start, 15, S).map(x => x.date), fee: monthlyQuote(S.rates, '20748', box.boxes, S.monthlyShip).fee });
if (mon) ok('every ship date is on the order', new RegExp(`Box ${box.boxes}, ship`).test(mon.line_items[0].note || ''), mon.line_items[0].note);
console.log(n + ' checks passed');
