import { clearCarts } from './app.js';
// A phone order is independent of the customer's ordinary website cart.
let phoneOrder = new URLSearchParams(location.search).has('phoneCart');
try {
  const key = 'phone-paid:' + (new URLSearchParams(location.search).get('orderId') || sessionStorage.getItem('order'));
  const ticket = sessionStorage.getItem(key);
  if (ticket) {
    phoneOrder = true;
    sessionStorage.removeItem('cookie-cart:' + ticket);
  }
} catch {}
if (!phoneOrder) clearCarts();
// Asks the website to email the order to the bakery. Square can take a few seconds to finish the payment, so it tries a few times.
let id = new URLSearchParams(location.search).get('orderId'); try { id = sessionStorage.getItem('order') || id; } catch {}
async function tell(tries = 5) {
  let s = ''; try { s = (await (await fetch('/api/order-paid', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: id }) })).json()).status; } catch {}
  if (s === 'sent' || s === 'off' || s === 'skipped') { try { sessionStorage.removeItem('order'); } catch {} } else if (tries > 1) setTimeout(() => tell(tries - 1), 3000);
}
if (id) tell();
