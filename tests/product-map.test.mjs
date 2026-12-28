import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import products from '../lib/product-map.json' with { type: 'json' };
import { applyProductMap, buildMenu } from '../lib/square.js';
import { shelf } from '../public/js/lineup.js';

test('product map references existing assets and uses nonempty categories', () => {
  for (const entries of Object.values(products)) for (const item of Object.values(entries)) {
    for (const path of [item.image, item.largeImage].filter(Boolean)) {
      assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path);
    }
    if (item.categories) assert.ok(item.categories.length && item.categories.every(x => x.trim()));
  }
});

test('Square ID survives renames and keeps Square variation data', async t => {
  const id = 'O3Z2OWPMTADCADEZRPMZTQ2J';
  t.mock.method(globalThis, 'fetch', async url => Response.json(String(url).includes('catalog') ? {
    objects: [{ type: 'ITEM', id, item_data: { name: 'New name', variations: [
      { id: 'variation', item_variation_data: { price_money: { amount: 1234 }, location_overrides: [
        { location_id: 'shop', sold_out: true, price_money: { amount: 1432 } }
      ] } }
    ] } }]
  } : { location: {} }));
  const menu = await buildMenu({ SQUARE_PICKUP_TOKEN: 'mock', SQUARE_PICKUP_LOCATION: 'shop' }, { ship: [] });
  const [{ item, art }] = shelf(menu, 'pickup');
  assert.equal(item.name, 'New name');
  assert.equal(art.src, products.pickup[id].image);
  assert.deepEqual(item.categories, ['Cookies']);
  assert.equal(item.variations[0].id, 'variation');
  assert.equal(item.variations[0].price, 1432);
  assert.equal(item.variations[0].soldOut, true);
});

test('identical names cannot borrow another Square item’s local photo', () => {
  const make = (id, mode) => applyProductMap({ id, name: 'Chocolate Chip Cookies', image: 'square.jpg' }, mode);
  const menu = { ship: [make('ILBPTLXKC4AY6RJAZNN672LJ', 'ship')], pickup: [make('other', 'pickup')], settings: {} };
  assert.equal(shelf(menu, 'ship')[0].art.src, '/img/c/chip.webp');
  assert.equal(shelf(menu, 'pickup')[0].art, null);
  assert.equal(menu.pickup[0].image, 'square.jpg');
});

test('cupcakes take priority over other cake words and replace legacy categories', () => {
  const groups = name => applyProductMap({ id: 'new', name, categories: ['Desserts', 'Cake', 'Cupcake'] }, 'pickup').categories;
  for (const name of ['Cup Cake', 'Cupcake - Strawberry Shortcake', 'Chocolate Cake CUPCAKE']) {
    assert.deepEqual(groups(name), ['Cupcakes']);
  }
  for (const name of ['CHEESECAKE', 'Shortcake Slice', 'Pound Cake']) assert.deepEqual(groups(name), ['Cakes']);
  assert.deepEqual(groups('Brownie'), ['Desserts']);
  assert.deepEqual(applyProductMap({ id: 'XO7FSETDU6X3OM36LCQC3PJ2', name: 'Strawberry Shortcake Cookies' }, 'ship').categories, ['Cookies']);
});
