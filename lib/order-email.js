// Emails the bakery the full details of each paid website order, in bullets.
// Square's own payment email can't be changed, so the website sends this one through Cloudflare's own email service, which is free for the bakery's address.
import { square, account } from './square.js';
import { esc } from '../public/js/render.js';
export const DOT = ' • '; // separates the parts of a note, both in Square and here
const usd = m => '$' + ((m?.amount || 0) / 100).toFixed(2);
const day = t => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric' });
const hour = t => new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const phone = p => String(p || '').replace(/^\+1(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');

/** Turns a Square order and its payment into { subject, text, html }. */
export function orderEmail(order, payment) {
  const f = order.fulfillments?.[0] || {}, pick = f.pickup_details, ship = f.shipment_details, who = (pick || ship)?.recipient || {}, a = who.address || {}, items = order.line_items || [];
  const kind = pick ? 'pickup' : /^Website order: monthly/.test(payment.note || '') ? 'monthly box' : 'shipping', name = who.display_name || [a.first_name, a.last_name].filter(Boolean).join(' ');
  // Notes are "part • part". The ones about the whole order get their own sections, and the rest stay with their item.
  let when = '', gift = ''; const boxes = [], list = [];
  for (const i of items) {
    list.push(`${i.quantity} x ${i.name || 'Item'}${i.variation_name && i.variation_name !== 'Regular' ? ` (${i.variation_name})` : ''}, ${usd(i.gross_sales_money || i.total_money)}`);
    for (const p of (i.note || '').split(DOT).map(s => s.trim()).filter(Boolean)) {
      if (p.startsWith('SHIP ON OR AFTER ')) when = 'On or after ' + p.slice(17); else if (p.startsWith('NOTE FOR THE BOX: ')) gift = p.slice(18); else if (/^Box \d+, ship /.test(p)) boxes.push(p.replace(', ship ', ', ships ')); else list.push(`Choice for ${i.name || 'this item'}: ${p}`);
    }
  }
  const fees = (order.service_charges || []).map(c => `${c.name || 'Fee'}: ${usd(c.total_money || c.applied_money || c.amount_money)}`), city = [a.locality, [a.administrative_district_level_1, a.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const priced = (payment.note || '').match(/shipping priced for ([A-Z]{2}) (\d{5})/), moved = priced && a.postal_code && a.postal_code.slice(0, 5) !== priced[2];
  const parts = [
    pick ? ['Pick up', [pick.pickup_at ? `${day(pick.pickup_at)} at ${hour(pick.pickup_at)}` : 'No time was set']] : ['When to ship', boxes.length ? boxes : [when || 'Next shipping day']],
    ['Items', list],
    ['Customer', [name, phone(who.phone_number), who.email_address || payment.buyer_email_address].filter(Boolean)],
    ship && ['Ship to', [name, a.address_line_1, a.address_line_2, city].filter(Boolean)],
    moved && ['Check the address', [`Shipping was paid for ZIP code ${priced[2]}, but the address says ${a.postal_code}.`]],
    ['Note for the box', [gift || 'None']],
    ['Paid', [...fees, `Tax: ${usd(order.total_tax_money)}`, `Total: ${usd(order.total_money)}`]],
  ].filter(Boolean);
  const count = items.reduce((n, i) => n + Number(i.quantity || 0), 0), title = `New ${kind} order`;
  return {
    subject: `${title}${name ? ` from ${name}` : ''}: ${items[0]?.name || 'cookies'}${count > 1 ? ` and ${count - 1} more` : ''}`.replace(/[\r\n]+/g, ' ').slice(0, 180),
    text: `${title}\n\n${parts.map(([h, l]) => `${h}\n${l.map(x => `• ${x}`).join('\n')}`).join('\n\n')}\n\nOrder ID in Square: ${order.id}\n`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#3a1d0c;max-width:560px"><h1 style="font-size:22px;margin:0 0 16px">${title}</h1>${parts.map(([h, l]) => `<h2 style="font-size:16px;margin:18px 0 4px">${esc(h)}</h2><ul style="margin:0;padding-left:22px">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}<p style="font-size:13px;margin-top:22px">Order ID in Square: ${esc(order.id)}</p></div>`,
  };
}

/** Looks the order up in Square and emails it if it's a paid website order. Returns 'sent', 'waiting', 'skipped' or 'off'. */
export async function sendOrderEmail(env, id) {
  if (!env.CLOUDFLARE_EMAIL_TOKEN || !env.CLOUDFLARE_ACCOUNT_ID) return 'off';
  let order, token;
  for (const side of ['ship', 'pickup']) {
    const a = account(env, side); if (!a.token) continue;
    try { const o = (await square(env, a.token, '/v2/orders/' + id)).order; if (o?.location_id === a.location) { order = o; token = a.token; break; } } catch (e) { if (!/^Square 4/.test(e.message)) throw e; }
  }
  if (!order) return 'skipped';
  if (order.metadata?.website_email === 'sent') return 'sent';
  const pid = order.tenders?.map(t => t.payment_id || t.id).find(Boolean); if (!pid || !order.line_items?.length) return 'waiting';
  const payment = (await square(env, token, '/v2/payments/' + pid)).payment || {};
  // Register sales share this account, and a refund updates an old payment. Neither should send an email.
  if (!/^Website order: /.test(payment.note || '') || payment.refunded_money?.amount || Date.now() - Date.parse(payment.created_at) > 23 * 36e5) return 'skipped';
  if (payment.status !== 'COMPLETED') return payment.status === 'APPROVED' || payment.status === 'PENDING' ? 'waiting' : 'skipped';
  // Square and the thank-you page can both ask at the same moment. The order is marked in Square first, and Square only accepts one of the two marks.
  const mark = async (value, version) => (await square(env, token, '/v2/orders/' + id, { idempotency_key: crypto.randomUUID(), order: { location_id: order.location_id, version, metadata: { website_email: value } } }, 'PUT')).order.version;
  let version = null;
  try { version = await mark('sent', order.version); }
  catch (e) { if (e.code === 'VERSION_MISMATCH') return 'waiting'; console.error('Order email mark:', e.message); } // a second email is better than none
  try {
    const { subject, text, html } = orderEmail(order, payment), reply = payment.buyer_email_address;
    const r = await fetch(`${env.CLOUDFLARE_API_BASE || 'https://api.cloudflare.com/client/v4'}/accounts/${env.CLOUDFLARE_ACCOUNT_ID.trim()}/email/sending/send`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.CLOUDFLARE_EMAIL_TOKEN.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.ORDER_EMAIL_FROM || 'orders@iversoncookies.com', to: env.ORDER_EMAIL_TO || 'thegreatcookie@gmail.com', ...(reply ? { reply_to: reply } : {}), subject, text, html }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.success) throw new Error(`Cloudflare email ${r.status}: ${(j.errors || []).map(e => `${e.code} ${e.message}`).join('; ')}`);
    if (j.result?.permanent_bounces?.length) console.error('Order email bounced');
  } catch (e) {
    if (version !== null) await mark('failed', version).catch(x => console.error('Order email unmark:', x.message)); // so the next try can send it
    throw e;
  }
  return 'sent';
}
