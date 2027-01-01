import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMenu } from '../lib/square.js';
import { onRequestPost } from '../functions/api/checkout.js';
import { pickupDays, notice, shopTimestamp } from '../public/js/dates.js';
import { COOKIE_CAKE, cakeOptions, cakeDays, cakePickupLabel } from '../public/js/cake-options.js';
import sample from '../public/data/sample-menu.json' with { type: 'json' };

test('Cookie Cake requires writing color only with a nonblank message', () => {
  const cake = sample.pickup.find(i => i.id === COOKIE_CAKE);
  const picks = Object.fromEntries(cake.modifierLists.filter(l => l.options).map(l => [l.id, l.options[0].id]));
  const { color, ...plain } = picks;
  assert.equal(cakeOptions(cake, plain).ids.length, 3);
  assert.ok(!cakeOptions(cake, { ...picks, writing: '   ' }).ids.includes(color));
  assert.equal(cakeOptions(cake, { ...plain, writing: 'Happy Birthday' }), null);
  assert.equal(cakeOptions(cake, { ...picks, writing: 'Happy Birthday' }).ids.length, 4);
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
    { type: 'ITEM', id: 'cookie', item_data: { name: 'Cookie', variations: [{ id: 'regular', item_variation_data: { name: 'Regular', price_money: { amount: 200 } } }] } },
    { type: 'MODIFIER_LIST', id: 'flavor', modifier_list_data: { name: 'Cookie Flavor', modifiers: [
      { id: 'chip', modifier_data: { name: 'Chocolate Chip', price_money: { amount: 0 } } },
      { id: 'pb', modifier_data: { name: 'Peanut Butter', price_money: { amount: 100 } } }
    ] } },
    { type: 'MODIFIER_LIST', id: 'message', modifier_list_data: { name: 'Writing', modifier_type: 'TEXT', max_length: 150 } }
  ];
  let sent, pickup;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.includes('catalog/list')) {
      assert.match(url, /MODIFIER_LIST/);
      return Response.json({ objects });
    }
    if (url.includes('/locations/')) return Response.json({ location: {} });
    assert.match(url, /payment-links/);
    const { order } = JSON.parse(init.body);
    sent = order.line_items;
    pickup = order.fulfillments[0].pickup_details;
    return Response.json({ payment_link: { url: 'https://example.org', order_id: 'mock' } });
  });
  const env = { SQUARE_PICKUP_TOKEN: 'mock', SQUARE_PICKUP_LOCATION: 'shop', ASSETS: { fetch: () => Response.json(sample) } };
  const m = await buildMenu(env, sample), schedule = { ...m.settings, hours: m.hours }, day = pickupDays(schedule)[0];
  const post = (items, pickupAt, cakeAck = true) => onRequestPost({ env, waitUntil() {}, request: new Request('https://example.org/api/checkout', {
    method: 'POST', body: JSON.stringify({ mode: 'pickup', name: 'Test', phone: '3015550100', items, cakeAck,
      ack: notice('pickup', schedule)?.date, pickupAt })
  }) });
  assert.equal((await post([{ id: 'size', qty: 1, selections: { flavor: 'unknown' } }])).status, 409);
  assert.equal(sent, undefined);
  const slots = cakeDays(m);
  const items = ['chip', 'pb'].map((flavor, k) => ({ id: 'size', qty: 1, cakePickupAt: slots[k].date + 'T' + slots[k].times[0], selections: { flavor, message: 'Cake ' + k } }));
  assert.equal(cakeOptions(m.pickup[0], items[1].selections).extra, 100);
  const mixed = [...items, { id: 'regular', qty: 1, cakePickupAt: items[0].cakePickupAt }];
  for (const invalid of [undefined, day.date + 'T00:00', day.date + 'T12:15']) {
    const rejected = await post(mixed, invalid);
    assert.equal(rejected.status, 409);
    assert.equal((await rejected.json()).error, 'slot');
    assert.equal(sent, undefined);
  }
  const picked = day.date + 'T' + day.times[0];
  for (const invalid of [undefined, slots[0].date + 'T00:00', slots[0].date + 'T12:15']) {
    const r = await post([{ ...items[0], cakePickupAt: invalid }], picked);
    assert.equal((await r.json()).error, 'cakeSlot');
  }
  assert.equal((await (await post(mixed, picked, false)).json()).error, 'cakeAck');
  assert.equal(sent, undefined);
  const result = await post(mixed, picked);
  assert.equal(pickup.schedule_type, 'SCHEDULED');
  assert.equal(pickup.pickup_at, shopTimestamp(picked));
  assert.equal(result.status, 200, await result.text());
  assert.equal((await post([items[1]], undefined, false)).status, 200);
  assert.equal(pickup.pickup_at, shopTimestamp(items[1].cakePickupAt));
  assert.equal((await post([...items].reverse(), picked, false)).status, 200);
  assert.equal(pickup.pickup_at, shopTimestamp(items[0].cakePickupAt));
  sent.reverse();
  assert.deepEqual(sent.map(l => l.modifiers[0].catalog_object_id), ['chip', 'pb']);
  assert.deepEqual(sent.map(l => l.note), items.map((i, k) => cakePickupLabel(slots, i.cakePickupAt) + ' Writing: Cake ' + k));
});

test('only cakes start at noon tomorrow, respecting shop closures and the year boundary', () => {
  const menu = { hours: Array(7).fill([540, 1080]), settings: { closures: [], pickupHours: 2 } };
  const now = { date: '2026-12-31', mins: 600 };
  const days = cakeDays(menu, now);
  assert.equal(pickupDays({ ...menu.settings, hours: menu.hours }, now)[0].date, now.date);
  assert.equal(days[0].date, '2027-01-01');
  assert.equal(days[0].times[0], '12:00');
  assert.equal(cakePickupLabel(days, '2026-12-31T15:00'), '');
  assert.equal(cakePickupLabel(days, '2027-01-01T11:30'), '');
  assert.match(cakePickupLabel(days, '2027-01-01T12:00'), /Jan 1, 2027 at 12pm ET/);
  menu.settings.closures.push({ from: '2027-01-01', to: '2027-01-01', back: '2027-01-02' });
  assert.equal(cakeDays(menu, now)[0].date, '2027-01-02');
});
