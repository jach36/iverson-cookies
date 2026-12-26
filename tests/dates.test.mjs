import test from 'node:test'; import assert from 'node:assert/strict';
import { quote, stateOf, boxesFor, monthlyQuote, farPlaces } from '../public/js/shipping.js';
import { parseDate, parseSettings, readyDate, notice, pickupDays, shopTimestamp, shopNow, planFor, startMonths, boxDates } from '../public/js/dates.js';
const C = parseSettings('Closed: Dec 24 2026 to Dec 28 2026, Christmas').closures, H = [[720, 1080], ...Array(6).fill([600, 1260])];
test('dates the owner might type', () => { for (const s of ['Dec 24 2026', 'December 24, 2026', '12/24/2026', '2026-12-24']) assert.equal(parseDate(s), '2026-12-24'); assert.equal(parseDate('Feb 30 2027'), null); });
test('settings lines', () => {
  const s = parseSettings('Shipping to NC, DC, VA and Maryland: $12 for 2 boxes, then $4.50 per extra box\nShipping to 900-961: $20.00 for up to 2 boxes, then $7 for each additional box\nShipping to HI, AK: call us\nShipping to everywhere else: 18 for 2 boxes then 6 per extra box\nShipping to Narnia: 1 for 2 boxes, then 1 per extra box\nClosed: July 3, 2027 - July 6, 2027, Family trip, back July 8, 2027\nClosed: 1/1/2027\nClosd: oops\nClosed: Dec 28 2026 to Dec 24 2026');
   assert.deepEqual(s.closures, [{ from: '2027-01-01', to: '2027-01-01', back: '2027-01-02', reason: '' }, { from: '2027-07-03', to: '2027-07-06', back: '2027-07-08', reason: 'Family trip' }]); assert.equal(s.problems.length, 3); assert.equal(s.rates.length, 4);
});
test('shipping by ZIP', () => {
  const { rates } = parseSettings('Shipping to NC, DC, VA, MD: $12 for 2 boxes, then $4.50 per extra box\nShipping to 900-961: $20 for 2 boxes, then $7 per extra box\nShipping to 22314: $5 for 2 boxes, then $1 per extra box\nShipping to HI: call us\nShipping to everywhere else: 18 for 2 boxes, then 6 per extra box');
  const f = (z, n) => quote(rates, z, n).fee; assert.deepEqual([f('20748', 1), f('20748', 2), f('20748', 3), f('20001', 5), f('27601', 2), f('22314', 2), f('90210', 3), f('10001', 1), f('10001', 4)], [1200, 1200, 1650, 2550, 1200, 500, 2700, 1800, 3000]);
  assert.equal(quote(rates, '96801', 1).error, 'call'); assert.equal(quote(rates, '00000', 1).error, 'zip'); assert.equal(quote([], '20748', 1).error, 'closed');
  for (const [z, s] of Object.entries({ 20105: 'VA', 20001: 'DC', 20500: 'DC', 21201: 'MD', 22201: 'VA', 28202: 'NC', '02108': 'MA', '06103': 'CT', 26505: 'WV', 29401: 'SC', 73301: 'TX', 73102: 'OK', 19801: 'DE', 99501: 'AK' })) assert.equal(stateOf(z.padStart(5, '0')), s, z);
});
test('box counts and monthly shipping', () => {
  const { units, rates, problems, monthlyShip } = parseSettings('Platters count as: 3 boxes\nLarge platters count as: 4 boxes\nMonthly box shipping: once\nCakes count as: many\nMonthly box shipping: sometimes\nShipping to MD: $17 for 2 boxes, then $3 per extra box\nShipping to everywhere else: $24 for 1 box, then $6 per extra box');
  assert.deepEqual(['Large Cookie Platter', 'Medium Cookie Platter', 'Snickerdoodles'].map(n => boxesFor(n, units)), [4, 3, 1]); assert.equal(problems.length, 2); assert.equal(monthlyShip, 'once'); assert.equal(parseSettings('Monthly box shipping: every month').monthlyShip, 'every box');
  assert.deepEqual(['every box', 'once', 'free'].map(c => monthlyQuote(rates, '90210', 6, c).fee), [14400, 2400, 0]); assert.equal(monthlyQuote(rates, '20748', 12).fee, 20400); assert.equal(monthlyQuote(rates, '00000', 12).error, 'zip');
});
test('monthly plans start next month and keep their spacing', () => {
  const S = { shipDays: 1, closures: [] }, D = (n, start, day, today, s = S) => boxDates(planFor(n), start, day, s, today)?.map(d => d.date);
  assert.equal(startMonths('2027-02-10')[0], '2027-03'); assert.equal(startMonths('2026-12-25')[0], '2027-01'); assert.equal(startMonths('2027-02-10').length, 12);
  assert.deepEqual(D(3, '2027-03', 15, '2027-02-10'), ['2027-03-15', '2027-06-15', '2027-09-15', '2027-12-15']);
  assert.deepEqual(D(6, '2027-03', 5, '2027-02-10'), ['2027-03-05', '2027-05-05', '2027-07-05', '2027-09-05', '2027-11-05', '2028-01-05']);
  const y = D(12, '2027-03', 28, '2027-02-10'); assert.deepEqual([y.length, y[0], y[9], y[11]], [12, '2027-03-28', '2027-12-28', '2028-02-28']);
  assert.equal(D(3, '2027-02', 15, '2027-02-10'), undefined); assert.equal(D(3, '2028-03', 15, '2027-02-10'), undefined); assert.equal(D(3, '2027-03', 29, '2027-02-10'), undefined); assert.equal(D(3, '2027-03', '5', '2027-02-10'), undefined);
  assert.equal(D(12, '2026-12', 25, '2026-11-02', { shipDays: 1, closures: C })[0], '2026-12-29'); assert.equal(D(12, '2027-02', 1, '2027-01-31', { shipDays: 3, closures: [] })[0], '2027-02-03');
  const p = parseSettings('3 month plan: 5 boxes, every 3 months\n12 month plan: 12 boxes, every month\n6 month plan: lots'); assert.deepEqual([planFor(3, p.plans), planFor(12, p.plans), planFor(6, p.plans), p.problems.length], [{ boxes: 5, every: 3 }, { boxes: 12, every: 1 }, { boxes: 6, every: 2 }, 1]);
});
test('order on the 24th ships the 29th', () => assert.equal(readyDate('2026-12-24', 1, C).date, '2026-12-29'));
test('order the day before closing also waits', () => assert.equal(readyDate('2026-12-23', 1, C).date, '2026-12-29'));
test('no notice when nothing is closed', () => { assert.equal(notice('ship', { shipDays: 1, closures: C }, { date: '2026-12-21', mins: 600 }), null); assert.equal(notice('ship', { shipDays: 1, closures: C }, { date: '2026-12-28', mins: 600 }), null); });
test('back-to-back closures chain', () => assert.equal(readyDate('2026-12-24', 1, parseSettings('Closed: Dec 24 2026 to Dec 28 2026\nClosed: Dec 29 2026 to Jan 2 2027').closures).date, '2027-01-03'));
test('pickup skips closures and respects hours', () => {
  const d = pickupDays({ hours: H, closures: C, pickupHours: 2 }, { date: '2026-12-23', mins: 1000 }); assert.equal(d[0].date, '2026-12-23'); assert.equal(d[0].times[0], '19:00'); assert.equal(d[0].times.at(-1), '20:30'); assert.equal(d[1].date, '2026-12-29');
  assert.equal(pickupDays({ hours: H, closures: [], pickupHours: 3 }, { date: '2026-12-27', mins: 0 })[0].times[0], '15:00');
  const late = pickupDays({ hours: H, closures: [], pickupHours: 3 }, { date: '2026-12-21', mins: 1200 })[0]; assert.deepEqual([late.date, late.times[0]], ['2026-12-22', '12:00']);
  assert.equal(pickupDays({ hours: H, closures: [], pickupHours: 3 }, { date: '2026-12-21', mins: 600 })[0].times[0], '13:00');
  const S = { hours: H, closures: C, pickupHours: 3 }; assert.equal(notice('pickup', S, { date: '2026-12-23', mins: 1200 }).date, '2026-12-29'); assert.equal(notice('pickup', S, { date: '2026-12-23', mins: 700 }), null);
});
test('time zone offsets', () => { assert.equal(shopTimestamp('2026-12-29T12:00'), '2026-12-29T12:00:00-05:00'); assert.equal(shopTimestamp('2027-07-10T12:00'), '2027-07-10T12:00:00-04:00'); assert.equal(shopNow(new Date('2026-12-25T03:00Z')).date, '2026-12-24'); });

test('orders are never blocked by missing prices or a long closing', async () => {
  const { DEFAULTS } = await import('../lib/defaults.js'), { buildMenu } = await import('../lib/square.js'), real = globalThis.fetch; assert.deepEqual(parseSettings(DEFAULTS).problems, []);
  const set = async (text, name = 'Shipping costs') => { globalThis.fetch = async u => Response.json(String(u).includes('catalog') ? { objects: [{ type: 'ITEM', id: 'w', item_data: { name, description: text } }] } : { location: {} }); try { return (await buildMenu({ SQUARE_SHIP_TOKEN: 'x', SQUARE_PICKUP_TOKEN: 'x' }, { ship: [], pickup: [], settings: '' })).settings; } finally { globalThis.fetch = real; } };
  const none = await set(''); const seen = new Set(); for (let z = 0; z < 1000; z++) { const zip = String(z).padStart(3, '0') + '01', st = stateOf(zip), q = quote(none.rates, zip, 1); if (!st) continue; seen.add(st); if (['AK', 'HI', 'PR', 'VI', 'GU', 'AE', 'AA', 'AP'].includes(st)) assert.equal(q.error, 'email', st); else assert.ok(q.fee > 0, st); }
  assert.equal(seen.size, 57); // 48 states and DC have a price. The other 8 email us.
  assert.equal(quote(none.rates, '90210', 2).fee, 3000);
  assert.equal(farPlaces(none.rates), 'Alaska, Hawaii, U.S. territories and other countries'); assert.equal(farPlaces(parseSettings('Shipping to PR, VI: $13 for 2 boxes, then $5 per extra box\nShipping to everywhere else: email us').rates), 'Alaska, Hawaii and other countries');
  const own = await set('Shipping to CA: $30.00 for 1 box, then $5.00 per extra box'); assert.equal(quote(own.rates, '90210', 1).fee, 3000); assert.equal(quote(own.rates, '20748', 1).fee, 1700);
  for (const n of ['shipping cost', ' Shipping  Costs ', 'Website settings']) assert.equal(quote((await set('Shipping to CA: $31.00 for 1 box, then $5.00 per extra box', n)).rates, '90210', 1).fee, 3100, n);
  const only = await set('Shipping to everywhere else: $9.00 for 1 box, then $1.00 per extra box'); assert.equal(quote(only.rates, '20748', 1).fee, 900);
  assert.ok(pickupDays({ hours: Array(7).fill([600, 1200]), closures: parseSettings('Closed: Jan 2 2027 to Mar 10 2027, Repairs').closures, pickupHours: 3 }, { date: '2027-01-02', mins: 700 })[0].date === '2027-03-11');
});

test('the overseas line works the way people write it', () => {
  for (const l of ['Shipping to HI, AK, and overseas case-by-case pricing', 'Shipping to HI, AK and overseas: case by case', 'Shipping to everywhere else: email us', 'Shipping to Hawaii, Alaska, overseas - email us']) {
    const s = parseSettings('Shipping to CA: $14 for 2 boxes, then $5 per extra box\n' + l); assert.deepEqual(s.problems, [], l);
    for (const z of ['96801', '99501', '96910']) assert.equal(quote(s.rates, z, 1).error, 'email', l); assert.equal(quote(s.rates, '90210', 3).fee, 1900);
  }
});

test('closings come from their own "Closed dates" item', async () => {
  const { buildMenu } = await import('../lib/square.js'), real = globalThis.fetch, it = (name, description, x = {}) => ({ type: 'ITEM', id: name, item_data: { name, description, ...x } });
  const get = async objects => { globalThis.fetch = async u => Response.json(String(u).includes('catalog') ? { objects } : { location: {} }); try { return await buildMenu({ SQUARE_SHIP_TOKEN: 'x', SQUARE_PICKUP_TOKEN: 'x' }, { ship: [], pickup: [], settings: '' }); } finally { globalThis.fetch = real; } };
  const cost = it('Shipping costs', 'Shipping to CA: $14 for 2 boxes, then $5 per extra box'), text = "Dec 25 to Dec 27 2026, Christmas\nClosed: Jan 1 2027, New Year's Day\nClosed Dec 31 to Jan 2, 2028, Break";
  for (const name of ['Closed dates', 'closing dates', 'Holidays', 'Holiday closings', 'Closed days']) { const m = await get([cost, it(name, text, { ecom_visibility: 'HIDDEN' })]), c = m.settings.closures; assert.deepEqual(m.settings.problems, []); assert.deepEqual([...new Set(c.map(x => `${x.from} ${x.to} ${x.reason}`))], ['2026-12-25 2026-12-27 Christmas', "2027-01-01 2027-01-01 New Year's Day", '2027-12-31 2028-01-02 Break'], name); assert.equal(quote(m.settings.rates, '90210', 1).fee, 1400); assert.equal(m.ship.length, 0); }
  assert.equal((await get([cost, it('Closed dates', text, { is_archived: true })])).settings.closures.length, 0);
  const v = { variations: [{ type: 'ITEM_VARIATION', id: 'v', present_at_all_locations: true, item_variation_data: { price_money: { amount: 100 } } }] }; assert.equal((await get([{ ...it('Holiday Cookies', '', v), present_at_all_locations: true }])).ship.length, 1);
});

test('short ways to write a closing', () => {
  for (const [l, f, t, r] of [['Dec 24 to 28 2026', '2026-12-24', '2026-12-28', ''], ['Dec 24-28, 2026, Christmas', '2026-12-24', '2026-12-28', 'Christmas'], ['December 24th to 28th, 2026', '2026-12-24', '2026-12-28', ''], ['Dec 24 2026 to 28 2026', '2026-12-24', '2026-12-28', ''], ['Dec 30 to Jan 2 2027, Break', '2026-12-30', '2027-01-02', 'Break'], ['Dec 24 2026 to Dec 28 2026, x', '2026-12-24', '2026-12-28', 'x'], ['Jan 1 2027, New Year', '2027-01-01', '2027-01-01', 'New Year'], ['12/24/2026 to 12/28/2026', '2026-12-24', '2026-12-28', '']]) {
    const s = parseSettings('Closed: ' + l); assert.deepEqual(s.problems, [], l); assert.deepEqual([s.closures[0].from, s.closures[0].to, s.closures[0].reason], [f, t, r], l);
  }
  for (const l of ['Dec 28 to 24 2026', 'Dec 28 to Dec 24 2026']) assert.equal(parseSettings('Closed: ' + l).problems.length, 1, l);
});
