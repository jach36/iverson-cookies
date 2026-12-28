// Reads both Square accounts and turns them into one menu for the website.
import { parseSettings, planFor } from '../public/js/dates.js';
import { DEFAULTS } from './defaults.js';
import { named } from '../public/js/lineup.js';
import { addCutouts } from './cutout.js';
import { COOKIE_CAKE } from '../public/js/cake-options.js';
import productMap from './product-map.cjs';

// Cupcake takes precedence even when the flavor includes "shortcake" or "cake".
function cakeCategories(item) {
  if (item.autoCategories === false) return item;
  const target = /cup\s*cake/i.test(item.name) ? 'Cupcakes' : /cake/i.test(item.name) ? 'Cakes' : null;
  const groups = item.categories || [item.group];
  if (!target && !groups.some(g => /^(cup ?cake|cake)$/i.test(g))) return item;
  const keep = groups.filter(g => !/^(cup ?cake|cake)$/i.test(g) && !(target && /^(desserts|cakes|cupcakes)$/i.test(g)));
  if (target) keep.push(target);
  item.categories = keep.length ? keep : ['More'];
  item.group = item.categories[0];
  return item;
}

// Keys are Square ITEM IDs, never variation IDs. Labels are for maintainers only.
export function applyProductMap(item, mode) {
  item.fromSquare = true;
  if (item.group === 'Gift boxes') item.group = 'Gifts/Goody Bags';
  const entry = productMap[mode][item.id];
  if (entry?.categories?.length) {
    item.categories = entry.categories;
    item.group = entry.categories[0];
  }
  if (entry?.image) {
    item.localArt = { src: entry.image, big: entry.largeImage || '', spare: item.image };
    item.image = entry.image;
  }
  return entry?.autoCategories === false ? item : cakeCategories(item);
}

const VERSION = '2026-12-16', DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const base = env => env.SQUARE_API_BASE || (env.SQUARE_ENV === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com');
export const account = (env, mode) => mode === 'pickup'
  ? { token: env.SQUARE_PICKUP_TOKEN, location: env.SQUARE_PICKUP_LOCATION }
  : { token: env.SQUARE_SHIP_TOKEN, location: env.SQUARE_SHIP_LOCATION };

export async function square(env, token, path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(base(env) + path, { method, headers: { Authorization: `Bearer ${token}`, 'Square-Version': VERSION, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Square ${r.status} ${path.split('?')[0]}: ${(j.errors || []).map(e => `${e.code} ${e.field || ''} ${e.detail || ''}`).join('; ')}`), { code: j.errors?.[0]?.code || `HTTP_${r.status}`, field: j.errors?.[0]?.field || '' });
  return j;
}

// Text pasted into Square often carries non-breaking or doubled spaces, which stop names from wrapping.
const tidy = s => (s || '').replace(/[^\S\n]+/g, ' ').trim();
// An item marked "pickup only" stays off the Shipping menu, and "shipping only" stays off Pickup, whichever account it is in.
const WRONG = { ship: /\bpick[\s-]?up only\b/i, pickup: /\bship(ping|ped)?[\s-]only\b/i };
const KINDS = [[/platter/i, 'Platters'], [/\b(box|bag|favor)\b/i, 'Gifts/Goody Bags'], [/brownie|pudding|\bpie\b|cake/i, 'Desserts'], [/shirt|mug|gift card/i, 'More']];
const present = (o, loc) => o.present_at_all_locations === false ? (o.present_at_location_ids || []).includes(loc) : !(o.absent_at_location_ids || []).includes(loc);

// Two items in Square hold settings in their descriptions and never show on the menu: "Shipping costs" and "Closed dates".
const SETTINGS = /^(shipping (costs?|prices?|rates?|fees?)|website settings)$/i;
const CLOSED = /^((closed|closing|holiday|closure)s? ?(dates?|days?|closings?|hours)?|holidays (and|&) closings)$/i;
// Each line is one closing, with or without "Closed:" in front.
const closings = text => text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => /^(closed\s*:|#)/i.test(l) ? l : 'Closed: ' + l.replace(/^closed\s+/i, '')).join('\n');
// Cookie Cake uses single-choice lists and an optional text modifier.
function cakeLists(info, objects, location) {
  const result = [];
  for (const link of info || []) {
    if (link.enabled === false) continue;
    const list = objects.find(o => o.id === link.modifier_list_id && !o.is_deleted)?.modifier_list_data;
    if (!list) return null;
    const id = link.modifier_list_id, name = tidy(list.name);
    if (list.modifier_type === 'TEXT') {
      result.push({ id, name, required: !!list.text_required, maxLength: Math.min(list.max_length || 30, 30) });
      continue;
    }
    const min = link.min_selected_modifiers >= 0 ? link.min_selected_modifiers : list.min_selected_modifiers;
    if (min > 1) return null;
    const options = [];
    for (const o of list.modifiers || []) {
      const data = o.modifier_data;
      if (!data || o.is_deleted || !present(o, location)) continue;
      const override = link.modifier_overrides?.find(x => x.modifier_id === o.id);
      const local = data.location_overrides?.find(x => x.location_id === location);
      const visibility = override?.hidden_online_override;
      if (local?.sold_out || visibility === 'YES' || (visibility !== 'NO' && data.hidden_online)) continue;
      options.push({ id: o.id, name: tidy(data.name), price: (local?.price_money ?? data.price_money)?.amount ?? 0 });
    }
    if (!options.length && min > 0) return null;
    if (options.length) result.push({ id, name, required: min > 0, options });
  }
  return result;
}

async function readAccount(env, mode) {
  const { token, location } = account(env, mode);
  const objects = []; let cursor;
  do {
    const q = new URLSearchParams({ types: 'ITEM,IMAGE,CATEGORY,TAX' + (mode === 'pickup' ? ',MODIFIER_LIST' : '') }); if (cursor) q.set('cursor', cursor);
    const j = await square(env, token, '/v2/catalog/list?' + q); objects.push(...(j.objects || [])); cursor = j.cursor;
  } while (cursor);
  const loc = (await square(env, token, '/v2/locations/' + location)).location || {};
  const img = {}, cat = {}, tax = {}; let settings = '';
  for (const o of objects) { if (o.type === 'IMAGE') img[o.id] = o.image_data?.url; if (o.type === 'CATEGORY') cat[o.id] = o.category_data?.name; if (o.type === 'TAX' && !o.is_deleted && o.tax_data?.enabled !== false && +o.tax_data?.percentage > 0 && present(o, location)) tax[o.id] = { name: o.tax_data.name || 'Sales tax', percentage: o.tax_data.percentage }; }
  // Square keeps items that were never turned on for the online store. Once an account has items turned on, only those show here.
  const online = objects.some(o => o.item_data?.ecom_visibility === 'VISIBLE'), items = [];
  for (const o of objects) {
    const d = o.item_data; if (o.type !== 'ITEM' || !d) continue;
    const desc = tidy(d.description_plaintext || d.description);
    if (SETTINGS.test(tidy(d.name))) { settings += '\n' + desc; continue; }
    if (CLOSED.test(tidy(d.name))) { if (!d.is_archived) settings += '\n' + closings(desc); continue; }
    if (d.is_archived || o.is_deleted || d.ecom_visibility === 'HIDDEN' || (online && d.ecom_visibility !== 'VISIBLE') || d.product_type === 'GIFT_CARD' || !present(o, location) || WRONG[mode].test(tidy(d.name) + ' ' + desc)) continue;
    const variations = (d.variations || []).filter(v => present(v, location)).map(v => {
      const x = v.item_variation_data || {}, ov = (x.location_overrides || []).find(l => l.location_id === location) || {};
      return { id: v.id, name: x.name || '', price: (ov.price_money || x.price_money)?.amount ?? null, soldOut: !!ov.sold_out, image: (x.image_ids || []).map(i => img[i]).find(Boolean) || null };
    }).filter(v => v.price !== null);
    if (!variations.length) continue;
    const item = { id: o.id, name: tidy(d.name), web: d.ecom_visibility || '', edited: o.updated_at || '', desc, group: cat[d.reporting_category?.id] || cat[d.categories?.[0]?.id] || cat[d.category_id] || 'More', image: (d.image_ids || []).map(i => img[i]).find(Boolean) || null, photos: (d.image_ids || []).map(i => img[i]).filter(Boolean), taxes: d.is_taxable === false ? [] : (d.tax_ids || []).map(i => tax[i]).filter(Boolean), variations };
    if (mode === 'pickup' && o.id === COOKIE_CAKE) {
      item.group = 'Cakes';
      item.modifierLists = cakeLists(d.modifier_list_info, objects, location);
      if (!item.modifierLists?.length) item.variations.forEach(v => { v.soldOut = true; });
    }
    items.push(item);
  }
  // If everything sits in one category, or none, sort by name so the menu still has useful filters. Categories set in Square always win.
  if (new Set(items.map(i => i.group)).size === 1) for (const i of items) i.group = KINDS.find(([re]) => re.test(i.name))?.[1] || 'Cookies';
  const hours = Array(7).fill(null), min = t => { const [h, m] = t.split(':'); return +h * 60 + +m; };
  for (const p of loc.business_hours?.periods || []) {
    const i = DAYS.indexOf(p.day_of_week); if (i < 0) continue;
    const a = min(p.start_local_time), b = min(p.end_local_time) || 1440;
    hours[i] = hours[i] ? [Math.min(hours[i][0], a), Math.max(hours[i][1], b)] : [a, b];
  }
  for (const item of items) applyProductMap(item, mode);
  return { items, settings, hours: hours.some(Boolean) ? hours : null, from: [loc.business_name, loc.name, loc.address?.address_line_1].filter(Boolean).join(', ') };
}

/** `sample` is public/data/sample-menu.json, used only for an account that isn't connected yet. */
export async function buildMenu(env, sample) {
  const live = { ship: !!env.SQUARE_SHIP_TOKEN, pickup: !!env.SQUARE_PICKUP_TOKEN };
  const [s, p] = await Promise.all(['ship', 'pickup'].map(m => live[m] ? readAccount(env, m) : null));
  const settings = live.ship || live.pickup ? parseSettings((s?.settings || '') + '\n' + (p?.settings || '')) : parseSettings(sample.settings), start = parseSettings(DEFAULTS);
  // Prices in Square always win. The starting prices cover any state Square doesn't mention, so every state can order.
  if (!settings.rates.some(r => r.rest)) settings.rates.push(...start.rates); if (!settings.units.length) settings.units = start.units;
  const months = i => { const m = i.name.match(/(\d+)\s*-?\s*months?/i); return m ? +m[1] : 0; };
  // Apply the same ID mappings to offline snapshots without enabling Square checkout.
  const preview = mode => sample[mode].map(item => {
    const row = productMap[mode][item.id] ? applyProductMap({ ...item }, mode) : cakeCategories({ ...item });
    // Preview snapshots should show each account's current Square photo, even with older mapped art.
    if (item.previewImage) {
      row.fromSquare = true;
      row.image = item.previewImage;
      if (row.localArt || row.image.endsWith('.png')) row.localArt = { src: row.image, spare: item.image, big: row.localArt?.big || '' };
    }
    return row;
  });
  const ship = s ? s.items : preview('ship'), pickup = p ? p.items : preview('pickup');
  const both = { ship, pickup }, listed = new Set(settings.home.flatMap(n => Object.values(named(both, n) || {})));
  settings.problems.push(...await addCutouts([...(s?.items || []), ...(p?.items || [])], i => listed.has(i)), ...settings.home.filter(n => !named(both, n)).map(n => `Homepage cookies: there's no item called "${n}".`));
  return {
    checked: new Date().toISOString(), // when Square was last read
    accounts: { ship: s?.from || '', pickup: p?.from || '' }, // the Square business each menu comes from
    live, settings, hours: p?.hours || s?.hours || sample.hours,
    ship: ship.filter(i => !months(i)), pickup,
    monthly: ship.filter(months).map(i => ({ ...i, months: months(i), ...planFor(months(i), settings.plans) })).sort((a, b) => a.months - b.months),
  };
}

let memo; // last good copy, kept while this worker stays warm
export async function getMenu(ctx) {
  const { env, request } = ctx, cache = globalThis.caches?.default, origin = new URL(request.url).origin;
  const key = new Request(origin + '/__menu-v9'), backup = new Request(origin + '/__menu-v9-backup');
  const hit = await cache?.match(key); if (hit) return hit.json();
  const sample = await (await env.ASSETS.fetch(new URL('/data/sample-menu.json', origin))).json();
  try {
    const menu = await buildMenu(env, sample), put = (k, s) => cache?.put(k, new Response(JSON.stringify(menu), { headers: { 'Cache-Control': `max-age=${s}` } }));
    memo = menu; ctx.waitUntil(Promise.all([put(key, +env.MENU_SECONDS || 60), put(backup, 86400)])); return menu;
  } catch (e) {
    console.error(e.message);
    const old = await cache?.match(backup); if (old) return { ...await old.json(), stale: true }; if (memo) return { ...memo, stale: true };
    throw e;
  }
}
