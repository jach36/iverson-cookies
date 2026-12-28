import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMenu } from '../lib/square.js';
import { onRequestPost } from '../functions/api/checkout.js';
import { pickupDays, notice } from '../public/js/dates.js';
import { COOKIE_CAKE, cakeOptions } from '../public/js/cake-options.js';
import sample from '../public/data/sample-menu.json' with { type: 'json' };

test('Cookie Cake requires each dropdown and keeps optional writing', () => {
  const cake = sample.pickup.find(i => i.id === COOKIE_CAKE);
  const picks = Object.fromEntries(cake.modifierLists.filter(l => l.options).map(l => [l.id, l.options[0].id]));
  assert.equal(cakeOptions(cake, picks).ids.length, 4);
  assert.equal(cakeOptions(cake, { ...picks, flavor: '' }), null);
  assert.ok(cakeOptions(cake, { ...picks, writing: 'a'.repeat(30) }));
  assert.equal(cakeOptions(cake, { ...picks, writing: 'a'.repeat(31) }), null);
  assert.equal(cakeOptions(cake, { ...picks, flavor: picks.color }), null);
  assert.deepEqual(cakeOptions(cake, { ...picks, writing: 'Happy Birthday' }).writing, ['Writing: Happy Birthday']);
});

test('pickup checkout uses live modifier IDs and keeps the writing on the correct cake', async t => {
  const objects = [
    { type: 'ITEM', id: COOKIE_CAKE, item_data: { name: 'Cookie Cake',
      modifier_list_info: [{ modifier_list_id: 'flavor', min_selected_modifiers: 1 }, { modifier_list_id: 'message' }],
      variations: [{ id: 'size', item_variation_data: { name: '12 inch', price_money: { amount: 5500 } } }] } },
    { type: 'MODIFIER_LIST', id: 'flavor', modifier_list_data: { name: 'Cookie Flavor', modifiers: [
      { id: 'chip', modifier_data: { name: 'Chocolate Chip', price_money: { amount: 0 } } },
      { id: 'pb', modifier_data: { name: 'Peanut Butter', price_money: { amount: 100 } } }
    ] } },
    { type: 'MODIFIER_LIST', id: 'message', modifier_list_data: { name: 'Writing', modifier_type: 'TEXT', max_length: 150 } }
  ];
  let sent;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.includes('catalog/list')) {
      assert.match(url, /MODIFIER_LIST/);
      return Response.json({ objects });
    }
    if (url.includes('/locations/')) return Response.json({ location: {} });
    assert.match(url, /payment-links/);
    sent = JSON.parse(init.body).order.line_items;
    return Response.json({ payment_link: { url: 'https://example.org', order_id: 'mock' } });
  });
  const env = { SQUARE_PICKUP_TOKEN: 'mock', SQUARE_PICKUP_LOCATION: 'shop', ASSETS: { fetch: () => Response.json(sample) } };
  const m = await buildMenu(env, sample), day = pickupDays({ hours: m.hours, ...m.settings })[0];
  const post = items => onRequestPost({ env, waitUntil() {}, request: new Request('https://example.org/api/checkout', {
    method: 'POST', body: JSON.stringify({ mode: 'pickup', name: 'Test', phone: '3015550100', items,
      ack: notice('pickup', { ...m.settings, hours: m.hours })?.date, pickupAt: day.date + 'T' + day.times[0] })
  }) });
  assert.equal((await post([{ id: 'size', qty: 1, selections: { flavor: 'unknown' } }])).status, 409);
  assert.equal(sent, undefined);
  const items = ['chip', 'pb'].map((flavor, k) => ({ id: 'size', qty: 1, selections: { flavor, message: 'Cake ' + k } }));
  assert.equal(cakeOptions(m.pickup[0], items[1].selections).extra, 100);
  const result = await post(items);
  assert.equal(result.status, 200, await result.text());
  assert.deepEqual(sent.map(l => l.modifiers[0].catalog_object_id), ['chip', 'pb']);
  assert.deepEqual(sent.map(l => l.note), ['Writing: Cake 0', 'Writing: Cake 1']);
});
