import { sendOrderEmail } from '../../lib/order-email.js';
// Called by Square when a payment changes, and by the thank-you page. Either one is enough, and an order is only emailed once.
// Nothing in the request is trusted except the order ID: the order and payment are looked up in Square before anything is sent,
// the email only ever goes to the bakery, and the reply says nothing about the order.
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch { return Response.json({ status: 'skipped' }, { status: 400 }); }
  const pay = b?.data?.object?.payment, id = String(pay ? pay.order_id || '' : b?.order || '');
  if (!/^[\w-]{10,64}$/.test(id) || (pay && pay.status !== 'COMPLETED')) return Response.json({ status: 'skipped' });
  // An error reply makes Square try again later, in case the order isn't ready yet.
  try { const status = await sendOrderEmail(env, id); return Response.json({ status }, { status: pay && status === 'waiting' ? 503 : 200 }); }
  catch (e) { console.error('Order email:', e.message); return Response.json({ status: 'failed' }, { status: 502 }); }
}
