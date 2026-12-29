import { getMenu } from '../../lib/square.js';

const normalize = s => s.toLowerCase().replace(/\(sugar cookies\)|\bcookies?\b|\bnuts\b/g, '').replace(/\s+/g, ' ').trim();

// Resolve the phone order on the server, including at payment time. Never
// take prices, flavor names, location or a fetch URL from the shopper.
export async function loadCart(env, token, menu) {
  if (typeof token !== 'string' || !/^[a-f0-9-]{36}$/.test(token)) return null;
  const origin = env.COOKIE_WORKER_ORIGIN || 'https://cookie-ai.aaronjiwoo7963.workers.dev';
  const res = await fetch(new URL('/phone-cart', origin).href, {
    method: 'POST', redirect: 'manual', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({token}), signal: AbortSignal.timeout(5000)
  });
  if (!res.ok) return null;
  const data = await res.json();
  const available = menu.pickup.filter(i => !i.modifierLists?.length && i.variations.some(v => !v.soldOut));
  if (data.variation) {
    const item = available.find(i => i.variations.some(v => v.id === data.variation && !v.soldOut && v.price * data.quantity === data.totalCents));
    if (!item) return null;
    return {packs:[], items:[{id:data.variation, qty:data.quantity}]};
  }
  const {flavors, items, packSize, packCents, maxPacks} = data;
  if (!items?.length || ![packSize,packCents,maxPacks].every(n => Number.isSafeInteger(n) && n>0)) return null;
  const packs = [];
  for (const flavor of flavors) {
    const matches = available.filter(i => normalize(i.name) === normalize(flavor));
    if (matches.length !== 1 || matches[0].variations.length !== 1) continue;
    const item = matches[0];
    const id = 'phone-' + item.id;
    packs.push({id, flavor, name:item.name, image:item.image, desc:packSize+' cookies', packSize, maxPacks,
      taxes:item.taxes, variations:[{id, price:packCents}]});
  }
  const original = [];
  for (const {flavor, quantity} of items) {
    const pack = packs.find(p => p.flavor === flavor);
    const qty = quantity / packSize;
    if (!pack || !Number.isInteger(qty) || qty<1 || qty>maxPacks) return null;
    original.push({id:pack.id, qty});
  }
  return {packs, items:original};
}

export async function onRequestPost(ctx) {
  const headers = {'Cache-Control':'private, no-store'};
  try {
    const {token} = await ctx.request.json();
    const menu = await getMenu(ctx);
    const cart = menu.live.pickup && await loadCart(ctx.env,token,menu);
    if (cart) return Response.json(cart,{headers});
  } catch {}
  return Response.json({error:'Cart unavailable'},{status:409,headers});
}
