import { cakeOptions, COOKIE_CAKE, cakeDays, cakePickupLabel } from '../../public/js/cake-options.js';
import { loadCart } from './phone-cart.js';
import { getMenu, square, account } from '../../lib/square.js';
import { quote, explain, boxesFor, monthlyQuote } from '../../public/js/shipping.js';
import { DOT } from '../../lib/order-email.js';
import { notice, pickupDays, shopTimestamp, fmt, boxDates } from '../../public/js/dates.js';
const no = (status, error, message, extra) => Response.json({ error, message, ...extra }, { status });
const CALL = 'Please call us at 301-899-2711 and we’ll take your order.';

export async function onRequestPost(ctx) {
  const { request, env } = ctx; let b;
  try { b = await request.json(); } catch { return no(400, 'bad', 'Something was missing. Please try again.'); }
  const mode = b.mode; if (!['ship', 'pickup', 'monthly'].includes(mode)) return no(400, 'bad', 'Please choose shipping or pickup.');
  let menu; try { menu = await getMenu(ctx); } catch { return no(503, 'menu', `We can’t reach our menu right now. ${CALL}`); }
  const side = mode === 'pickup' ? 'pickup' : 'ship';
  if (!menu.live[side]) return no(503, 'preview', 'This is a preview, so payment isn’t connected yet.');

  // Prices never come from the browser. We only accept item IDs and quantities, and resolve prices server-side.
  const known = new Map(menu[mode].flatMap(i => i.variations.map(v => [v.id, { ...v, item: i }])));
  if (b.phoneCart) {
    if (mode !== 'pickup') return no(400,'bad','Phone orders are pickup only.');
    const cart = await loadCart(env,b.phoneCart,menu).catch(()=>null);
    if (!cart) return no(409,'cart','This cart expired or an item is unavailable. Please call the bakery.');
    for (const item of cart.packs) known.set(item.id,{...item.variations[0],item});
  }
  const lines = [];
  const appointments = [];
  let cakeSlots;
  const packIds = new Set();
  if (b.phoneCart && b.items?.length > 60) return no(400,'bad','Please limit your cart to 60 items.');
  for (const l of Array.isArray(b.items) ? b.items.slice(0, 60) : []) {
    const v = known.get(l?.id), qty = Number(l?.qty);
    if (!v || v.soldOut) return no(409, 'item', `${v ? v.item.name + ' just sold out.' : 'One of your items is no longer available.'} Please take it out of your order and try again.`, { id: l?.id });
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) return no(400, 'bad', 'Please check your quantities.');
    if (v.item.packSize) {
      if (qty > v.item.maxPacks || packIds.has(v.id)) return no(400,'bad','Please check the number of packs.');
      packIds.add(v.id);
    }
    const choices = cakeOptions(v.item, l.selections);
    if (!choices || (v.item.id === COOKIE_CAKE && !v.item.modifierLists?.length))
      return no(409, 'item', 'Please remove this item and choose its options again.', { id: v.id });
    const line = { catalog_object_id: v.id, quantity: String(qty) };
    if (choices.ids.length) line.modifiers = choices.ids.map(catalog_object_id => ({ catalog_object_id, quantity: '1' }));
    let pickupLabel;
    if (mode === 'pickup' && v.item.id === COOKIE_CAKE) {
      cakeSlots ??= cakeDays(menu);
      pickupLabel = cakePickupLabel(cakeSlots, l.cakePickupAt);
      if (!pickupLabel) return no(409, 'cakeSlot', 'Please remove the Cookie Cake and add it again with an available pickup time.');
      appointments.push(l.cakePickupAt);
    }
    const detail = [pickupLabel, ...choices.writing, l.note].filter(Boolean).join(' • ');
    if (detail) line.note = detail.replace(/[\s•]+/g, ' ').trim().slice(0, 480);
    lines.push(line);
  }
  if (!lines.length || (mode === 'monthly' && (lines.length > 1 || lines[0].quantity !== '1'))) return no(400, 'bad', 'Your order is empty.');

  // Only validated item appointments count. Square has one fulfillment per order.
  const scheduledOnly = appointments.length === lines.length;
  if (appointments.length && !scheduledOnly && b.cakeAck !== true)
    return no(400, 'cakeAck', 'Please acknowledge the separate Cookie Cake pickup time.');

  const boxNote = String(b.boxNote || '').replace(/[\s\p{C}•]+/gu, ' ').trim().slice(0, 250), dateText = d => fmt(d, { month: 'short', day: 'numeric', year: 'numeric' }); let plan;
  if (mode === 'monthly') {
    const item = known.get(lines[0].catalog_object_id).item, ship = new Map(menu.ship.flatMap(i => i.variations.map(v => [v.id, i.name]))), picks = Array.isArray(b.picks) ? b.picks.map(p => ship.get(p)) : [], { closures, shipDays } = menu.settings;
    const dates = boxDates(item, b.start, b.day, menu.settings)?.map(d => d.date);
    if (!dates || picks.length !== item.boxes || picks.some(p => !p)) return no(409, 'plan', 'Something in your monthly box changed. Please choose your plan and cookies again.');
    if (JSON.stringify(b.dates) !== JSON.stringify(dates)) return no(409, 'dates', 'One of your ship dates just changed. Please check the new dates.', { settings: { closures, shipDays } });
    lines[0].note = dates.map((d, i) => `Box ${i + 1}, ship ${dateText(d)}: ${picks[i]}`).join(DOT).slice(0, 1600); plan = `${item.boxes} boxes, first ships ${dateText(dates[0])}`;
  }

  const schedule = { ...menu.settings, hours: menu.hours };
  const n = scheduledOnly ? null : notice(mode, schedule);
  if (n && b.ack !== n.date) return no(409, 'notice', 'Please confirm the date first.', { notice: n });

  const { token, location } = account(env, side), origin = new URL(request.url).origin;
  // Square prices don't include sales tax, so each item's tax rate from Square is always added on top.
  // Square's automatic tax isn't used, because it takes the tax out of the price when a tax is set to "included" there.
  const taxes = [];
  for (const l of lines) for (const { name, percentage } of known.get(l.catalog_object_id).item.taxes || []) {
    let t = taxes.find(x => x.name === name && x.percentage === percentage); if (!t) taxes.push(t = { uid: 'tax-' + (taxes.length + 1), name, percentage, type: 'ADDITIVE', scope: 'LINE_ITEM' });
    (l.applied_taxes ||= []).push({ tax_uid: t.uid });
  }
  // Attach current Square taxes first, then replace each phone-only ID
  // with a priced pickup bundle. Ordinary catalog lines remain unchanged.
  for (const line of lines) {
    const v = known.get(line.catalog_object_id);
    if (!v.item.packSize) continue;
    const packs = Number(line.quantity);
    delete line.catalog_object_id;
    line.name = (packs * v.item.packSize) + ' ' + v.item.name;
    line.quantity = '1';
    line.base_price_money = {amount:packs * v.price, currency:'USD'};
  }
  const order = { location_id: location, line_items: lines, pricing_options: { auto_apply_taxes: false }, ...(taxes.length ? { taxes } : {}) };
  const checkout_options = { redirect_url: origin + (b.phoneCart ? '/thanks?phoneCart=1' : '/thanks'), merchant_support_email: 'thegreatcookie@gmail.com' };
  let note = `Website order: ${mode}${plan ? ', ' + plan : ''}`;
  const text = k => String(b[k] || '').replace(/\s+/g, ' ').trim().slice(0, 100), name = text('name'), digits = String(b.phone || '').replace(/\D/g, ''), phone_number = digits.length === 10 ? '+1' + digits : '+' + digits;
  if (!name || digits.length < 10 || digits.length > 15) return no(400, 'contact', 'Please add your name and a phone number.');
  if (mode === 'pickup') {
    const pickupAt = scheduledOnly ? appointments.sort()[0] : b.pickupAt;
    const [d, t] = typeof pickupAt === 'string' ? pickupAt.split('T') : [];
    if (pickupAt !== `${d}T${t}` || !pickupDays(schedule).some(x => x.date === d && x.times.includes(t))) return no(409, 'slot', 'That pickup time isn’t available any more. Please pick another.');
    order.fulfillments = [{ type: 'PICKUP', state: 'PROPOSED', pickup_details: { schedule_type: 'SCHEDULED', pickup_at: shopTimestamp(`${d}T${t}`), recipient: { display_name: name, phone_number }, ...(boxNote ? { note: boxNote } : {}) } }];
    note += `, ${fmt(d)} ${t}`;
  } else {
    const { rates, units, monthlyShip } = menu.settings, zip = String(b.zip || ''), item = l => known.get(l.catalog_object_id).item;
    const q = mode === 'monthly' ? monthlyQuote(rates, zip, item(lines[0]).boxes, monthlyShip) : quote(rates, zip, lines.reduce((a, l) => a + +l.quantity * boxesFor(item(l).name, units), 0));
    if (q.error === 'zip') return no(400, 'zip', explain(q));
    const amount = q.fee ?? null;
    if (rates.length && q.error) return no(409, 'zip', explain(q));
    if (amount === null) { console.error('No shipping price in the "Shipping costs" item'); return no(503, 'setup', `We can’t work out the shipping price right now. ${CALL}`); }
    // The customer pays the shipping price they saw. If Square changed since then, they see the new one first.
    if (b.fee !== amount) return no(409, 'fee', 'Our shipping price just changed. Please check the new total.', { settings: { rates, units, monthlyShip } });
    const street = text('street'), apt = text('apt'), city = text('city'); if (!street || !city) return no(400, 'address', 'Please add the full shipping address.');
    // The address is set here, so it always matches the ZIP code that was priced.
    order.fulfillments = [{ type: 'SHIPMENT', state: 'PROPOSED', shipment_details: { recipient: { display_name: name, phone_number, address: { address_line_1: street, ...(apt ? { address_line_2: apt } : {}), locality: city, administrative_district_level_1: q.state, postal_code: zip, country: 'US' } }, ...(boxNote ? { shipping_note: boxNote } : {}) } }];
    // Square refuses a shipping fee unless its page also shows the address. It arrives filled in from the order above.
    if (amount) { checkout_options.shipping_fee = { name: 'Shipping', charge: { amount, currency: 'USD' } }; checkout_options.ask_for_shipping_address = true; }
    // The customer could still change the address there, so the order says which ZIP code the shipping price was for.
    note += `, shipping priced for ${q.state} ${zip}`;
    if (n) { const s = `SHIP ON OR AFTER ${fmt(n.date)}`; note += `. ${s}`; lines[0].note = lines[0].note ? s + DOT + lines[0].note : s; }
  }
  // Also on the first line, where it's hard to miss when packing.
  if (boxNote) { const s = `NOTE FOR THE BOX: ${boxNote}`; note += `. ${s}`; lines[0].note = lines[0].note ? s + DOT + lines[0].note : s; }
  try {
    const r = await square(env, token, '/v2/online-checkout/payment-links', { idempotency_key: crypto.randomUUID(), order, checkout_options, payment_note: note.slice(0, 500) });
    return Response.json({ url: r.payment_link.url, order: r.payment_link.order_id });
  } catch (e) {
    console.error(e.message);
    if (e.code === 'INVALID_PHONE_NUMBER') return no(400, 'contact', 'Square didn’t accept that phone number. Please check it and try again.');
    return no(502, 'square', `We couldn’t open the payment page. ${CALL} (Square code: ${e.code || 'NO_ANSWER'})`, { field: e.field });
  }
}
