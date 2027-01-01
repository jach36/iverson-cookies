import { cakeOptions, COOKIE_CAKE, cakeDays, cakePickupLabel } from './cake-options.js';
import { $, menu, mode, setMode, carts as normalCarts, add, find as normalFind, getMonthly, getNote, setNote, zip, setZip } from './app.js';
import { esc, money, sizePic, count } from './render.js';
import { quote, explain, stateName, finePrint, boxesFor, monthlyQuote, explainMonthly, farPlaces, EMAIL } from './shipping.js';
import { notice, pickupDays, addDays, closureOn, shopNow, fmt, clock, boxDates, planText } from './dates.js';
const box = $('#order');
const phoneCart = new URLSearchParams(location.hash.slice(1)).get('cart');
addEventListener('hashchange', () => {
  const token = new URLSearchParams(location.hash.slice(1)).get('cart');
  if (token && token !== phoneCart) location.reload();
});
let phone;
if (phoneCart && menu) {
  box.textContent = 'Opening your pickup cart...';
  try {
    const {openPhoneCart} = await import('./phone-cart.js');
    phone = await openPhoneCart(phoneCart,menu);
    document.querySelectorAll('a[href="/order"]').forEach(a=>a.href=location.href);
  } catch {}
}
const carts = phoneCart ? {pickup:phone?.lines || [],ship:[]} : normalCarts;
const find = (m,id) => phone ? phone.choices.get(id) : normalFind(m,id);
const monthly = !phoneCart && new URLSearchParams(location.search).has('monthly'), kept = { note: phoneCart ? '' : getNote() }; let ack = '';
const other = mode === 'ship' ? 'pickup' : 'ship'; if (!monthly && !carts[mode].length && carts[other].length) setMode(other); // open the cart that has something in it
const cur = () => monthly ? 'monthly' : mode;
const sched = l => boxDates(find('monthly', l.id).item, l.start, l.day, menu.settings);
const lines = () => monthly ? [getMonthly()].filter(l => l && find('monthly', l.id) && l.picks?.length === find('monthly', l.id).item.boxes && l.picks.every(p => find('ship', p)) && sched(l)) : carts[mode];
function strip(n) {
  const today = shopNow().date, end = n.date, days = []; let d = today; while (d <= end && days.length < 60) { days.push(d); d = addDays(d, 1); }
  const show = days.length <= 7 ? days : [days[0], ...days.slice(-6)];
  return `<div class="days" aria-hidden="true">${show.map(d => { const k = d === end ? 'g' : closureOn(d, menu.settings.closures) ? 'c' : ''; return `<div class="${k}">${fmt(d, { weekday: 'short' })}<b>${+d.slice(8)}</b>${k === 'g' ? (mode === 'pickup' && !monthly ? 'Open' : 'Ships') : k ? 'Closed' : d === today ? 'Today' : ''}</div>`; }).join('')}</div>`;
}
const PAY = ['Continue to payment', 'You’ll pay on Square’s secure checkout. All sales are final.'];
function draw(msg = '') {
  $('#modes').hidden = monthly || !!phoneCart;
  if (phoneCart && (!phone || mode !== 'pickup')) {
    box.innerHTML = '<p role="alert">This pickup link may have expired or an item is unavailable. Please call 301-899-2711 or <a class="link" href="/?mode=pickup#shop">browse the pickup menu</a>.</p>';
    return;
  }
  if (phone) {
    document.querySelectorAll('[data-count]').forEach(el=>el.textContent = ' (' + phone.lines.reduce((n,l)=>n+l.qty,0) + ')');
    if (!phone.lines.length) { box.innerHTML = '<p>Your pickup cart is empty.</p>' + phone.picker(); return; }
  }
  if (!menu) { box.innerHTML = '<p>We can’t load your order right now. Please call us at 301-899-2711.</p>'; return; }
  const L = lines(), m = cur();
  if (!L.length) { box.innerHTML = `<p class="lead">${monthly ? 'Choose a plan, a start date and your cookies first.' : `Your ${m === 'pickup' ? 'pickup ' : ''}cart is empty.`}</p><p style="margin-top:20px"><a class="btn" href="${monthly ? '/monthly' : '/#shop'}">${monthly ? 'Choose your plan' : 'Shop cookies'}</a></p>`; return; }
  const options = L.map(l => cakeOptions(find(m, l.id).item, l.selections));
  const prices = L.map((l, k) => {
    const p = find(m, l.id).v.price;
    return p === null || !options[k] ? null : (p + options[k].extra) * l.qty;
  });
  const hasCookieCake = m === 'pickup' && L.some(l => find(m, l.id).item.id === COOKIE_CAKE);
  const slots = hasCookieCake ? cakeDays(menu) : [];
  const cakeLabels = L.map(l => hasCookieCake && find(m, l.id).item.id === COOKIE_CAKE
    ? cakePickupLabel(slots, l.cakePickupAt) : null);
  const scheduledOnly = cakeLabels.every(label => label !== null);
  const mixed = hasCookieCake && !scheduledOnly;
  const missingCakeTime = cakeLabels.includes('');
  const rows = L.map((l, k) => { const { item, v } = find(m, l.id); return `<div class="line"><img src="${sizePic(item, v)}" alt=""><div><b>${monthly ? 'Monthly box' : esc(item.name)}</b>${item.variations.length > 1 ? ` (${esc(v.name)})` : ''}<small>${esc(monthly ? `${planText(item)}.` : [item.packSize ? (l.qty*item.packSize)+' cookies - '+money(v.price)+' per '+item.packSize : count(item), ...(options[k]?.labels || []), l.note].filter(Boolean).join('. '))}</small>${cakeLabels[k] === null ? '' : `<strong class="cake-pickup">${esc(cakeLabels[k] || 'Pickup time unavailable. Remove this cake and add it again to choose a new time.')}</strong>`}${phone ? `<button type="button" class="link" data-k="${k}" data-d="-${l.qty}">Remove</button>` : ''}</div><b>${money(prices[k])}</b>${monthly ? '' : `<div class="qty"><button type="button" data-k="${k}" data-d="-1" aria-label="${item.packSize ? 'Remove '+item.packSize : 'One less'} ${esc(item.name)}">−</button><b aria-live="polite">${l.qty*(item.packSize || 1)}</b><button type="button" ${item.packSize && l.qty>=item.maxPacks ? 'disabled' : ''} data-k="${k}" data-d="1" aria-label="${item.packSize ? 'Add '+item.packSize : 'One more'} ${esc(item.name)}">+</button></div>`}</div>`; }).join('');
  const total = prices.includes(null) ? null : prices.reduce((a, b) => a + b, 0);
  // The same tax the payment page adds: each rate in Square, on the items it applies to. Shipping isn't taxed.
  const taxed = {}; L.forEach((l, k) => (find(m, l.id).item.taxes || []).forEach(t => { taxed[t.percentage] = (taxed[t.percentage] || 0) + prices[k]; }));
  const rates = Object.keys(taxed), tax = rates.reduce((a, r) => a + Math.round(taxed[r] * r / 100), 0), taxRow = rates.length ? `<div class="sum"><span>Sales tax${rates.length === 1 ? ` (${+rates[0]}%)` : ''}</span><span data-tax>${money(total === null ? null : tax)}</span></div>` : '';
  const schedule = { ...menu.settings, hours: menu.hours };
  const n = scheduledOnly ? null : notice(m, schedule), days = m === 'pickup' ? pickupDays(schedule) : [], long = d => fmt(d), c = n?.closure, dd = { month: 'long', day: 'numeric' };
  if (kept.day && !days.some(x => x.date === kept.day)) kept.day = ''; const day = days.find(x => x.date === kept.day) || days[0];
  const contact = `<label class="f">Your name<input form="co" name="name" autocomplete="name" required value="${esc(kept.name)}"></label><label class="f">Phone<input form="co" name="phone" type="tel" autocomplete="tel" required value="${esc(kept.phone)}"></label>`;
  const noteField = `<label class="f">Note (optional)<textarea form="co" name="note" rows="3" maxlength="250" placeholder="For example, Happy birthday, Mom!">${esc(kept.note)}</textarea><small>Is it a gift? Write your message here and we’ll add it to the box.</small></label>`;
  box.innerHTML = `<div class="two"><section><h2>${monthly ? 'Your monthly box' : 'Your items'}</h2>${phone ? '<p>Review your pickup order. You can edit it before paying. Items are reserved only after payment.</p>' : ''}${rows}${monthly ? `<ol class="sched" aria-label="Ship dates">${sched(L[0]).map((d, i) => `<li><b>${fmt(d.date, { month: 'short', day: 'numeric', year: 'numeric' })}</b><span>${esc(find('ship', L[0].picks[i]).item.name)}</span></li>`).join('')}</ol><small>These are the days your boxes leave our bakery.</small>` : ''}<div class="sum"><span>Subtotal</span><span>${money(total)}</span></div>${m === 'pickup' ? `${taxRow}<div class="sum"><span>Total</span><span data-total>${money(total === null ? null : total + tax)}</span></div>` : `<div class="ship"><label class="zip">Shipping to<input form="co" name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="10" placeholder="ZIP code" required value="${esc(zip)}"></label><b data-fee></b></div><p data-why aria-live="polite"></p>${taxRow}<div class="sum"><span>Total</span><span data-total></span></div><small>${monthly ? '' : esc(finePrint(menu.settings.rates)) + ' '}For ${farPlaces(menu.settings.rates)}, <button type="button" class="link" data-mail>email us this order</button> and we’ll reply with a price.</small>`}${phone ? phone.picker() : `<p style="margin-top:14px"><a class="link" href="${monthly ? '/monthly' : '/#shop'}">${monthly ? 'Change your plan' : 'Add more cookies'}</a></p>`}${scheduledOnly ? `<div style="display:grid;gap:16px;margin-top:20px">${contact}${noteField}</div>` : ''}</section>
<form class="card" id="co" novalidate${scheduledOnly ? ' style="align-self:start"' : ''}>${scheduledOnly ? '' : `${n ? `<h2>${m === 'pickup' ? `The first day you can pick up is ${long(n.date)}.` : `Your cookies will ship on ${long(n.date)}.`}</h2><p>We’re closed ${c.from === c.to ? fmt(c.from, dd) : `${fmt(c.from, dd)} to ${fmt(c.to, dd)}`}${c.reason ? ' for ' + esc(c.reason) : ''}. You can still order today, and we’ll ${m === 'pickup' ? 'have it ready' : 'ship it'} when we’re back.</p>${strip(n)}` : `<h2>${m === 'pickup' ? 'Choose a pickup time' : 'Shipping address'}</h2>`}
${m === 'pickup' ? (day ? `<div class="row"><label class="f" style="flex:1 1 170px">Day<select name="day">${days.map(x => `<option value="${x.date}" ${x === day ? 'selected' : ''}>${fmt(x.date, { weekday: 'short', month: 'short', day: 'numeric' })}</option>`).join('')}</select></label><label class="f" style="flex:1 1 120px">Time<select name="time">${day.times.map(t => `<option value="${t}" ${t === kept.time ? 'selected' : ''}>${clock(t)}</option>`).join('')}</select></label></div>${contact}<p>We need ${menu.settings.pickupHours} hour${menu.settings.pickupHours === 1 ? '’s' : 's’'} notice while we’re open. Bring your order email and the ID of the person who ordered.</p>` : '<p>There are no pickup times open right now. Please call us at 301-899-2711.</p>') : `${n ? '<h2>Shipping address</h2>' : ''}<p>If it’s a gift, use their name and address.</p>${[['name', 'Full name', 'name'], ['street', 'Street address', 'address-line1'], ['apt', 'Apartment or suite (optional)', 'address-line2'], ['city', 'City', 'address-level2']].map(([k, l, a]) => `<label class="f">${l}<input name="${k}" autocomplete="${a}" maxlength="100" ${k === 'apt' ? '' : 'required'} value="${esc(kept[k])}"></label>`).join('')}<p><b data-place></b></p><label class="f">Phone<input name="phone" type="tel" autocomplete="tel" required value="${esc(kept.phone)}"></label>`}
${m === 'pickup' && !day ? '' : noteField}
${n ? `<label class="chk"><input type="checkbox" name="ack" ${ack === n.date ? 'checked' : ''}><span>I understand my order won’t ${m === 'pickup' ? 'be ready' : 'ship'} before ${fmt(n.date, dd)}.</span></label>` : ''}
${mixed ? '<label class="chk"><input type="checkbox" name="cakeAck" required><span>I acknowledge that cookie cake pick up time is different from overall order pick up time</span></label>' : ''}`}
<p class="msg" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p><button class="btn wide" ${mixed || missingCakeTime || (m === 'pickup' && !day) ? 'disabled' : ''}>Continue to payment</button><p style="font-size:15px" data-pay ${scheduledOnly ? 'hidden' : ''}>You’ll pay on Square’s secure checkout. All sales are final.</p></form></div>`;
  const f = $('#co', box), boxes = L.reduce((a, l) => a + l.qty * boxesFor(find(m, l.id).item.name, menu.settings.units), 0), nBoxes = monthly && find(m, L[0].id).item.boxes; let fee = null, bad = false, q = {}, tried = false;
  if (mixed) {
    const confirm = f.elements.cakeAck;
    confirm.onchange = () => {
      $('.btn', f).disabled = !confirm.checked || !day || missingCakeTime;
    };
  }
  // Fills in the shipping price without redrawing, so nobody loses their place while typing.
  const price = () => {
    if (m !== 'pickup') {
      const done = zip.length === 5, S = menu.settings; q = !done ? {} : monthly ? monthlyQuote(S.rates, zip, nBoxes, S.monthlyShip) : quote(S.rates, zip, boxes); bad = done && !!q.error;
      fee = !done || bad ? null : q.fee;
      $('[data-fee]', box).textContent = done && !bad ? money(fee) : ''; $('[data-why]', box).textContent = !done ? 'Enter your ZIP code to see shipping.' : monthly ? explainMonthly(q, nBoxes, S.monthlyShip, money) : explain(q, money);
      $('[data-total]', box).textContent = total === null || fee === null ? '$--' : money(total + fee + tax); $('[data-place]', f).textContent = done && q.state ? `${stateName(q.state)} ${zip}` : '';
    }
    const far = q.error === 'email'; if (m !== 'pickup' || day) $('.btn', f).textContent = far ? 'Email us this order' : PAY[0]; $('[data-pay]', f).textContent = far ? 'We’ll reply with your shipping price and how to pay.' : PAY[1];
  }; price();
  // Alaska, Hawaii and other countries are priced case by case, so the order goes to the bakery as an email.
  const mail = abroad => {
    const v = k => (f.elements[k]?.value || '').trim(), far = !abroad && q.state;
    const text = ['Hi, I’d like a shipping price for this order.', '', ...(monthly ? [`Monthly box: ${planText(find(m, L[0].id).item)}.`, ...sched(L[0]).map((d, i) => `${fmt(d.date, { month: 'short', day: 'numeric', year: 'numeric' })}: ${find('ship', L[0].picks[i]).item.name}`)] : L.map(l => { const { item, v } = find(m, l.id); return `${l.qty} x ${item.name}${item.variations.length > 1 ? ` (${v.name})` : ''}${l.note ? `. ${l.note}` : ''}`; })), `Subtotal: ${money(total)}`, '', 'Ship to', `Name: ${v('name')}`, `Street: ${[v('street'), v('apt')].filter(Boolean).join(', ')}`, `City: ${v('city')}`, far ? `State and ZIP code: ${stateName(q.state)} ${zip}` : 'Country and postal code: ', `Phone: ${v('phone')}`, `Note for the box: ${v('note')}`];
    const url = `mailto:${EMAIL}?subject=${encodeURIComponent('Shipping price for a website order')}&body=${encodeURIComponent(text.join('\r\n'))}`, p = $('.msg', f);
    mark([]); p.hidden = false; p.innerHTML = `Your email should open with this order filled in. Add anything that’s missing and press send. If it didn’t open, <a href="${esc(url)}">try again</a> or write to us at ${EMAIL}.`; seen(); location.href = url;
  };
  $('[data-mail]', box)?.addEventListener('click', () => mail(true));
  // What still needs fixing, in the order it appears on the page. The button always works, so people find out what's missing.
  const check = () => {
    const o = [], v = k => (f.elements[k]?.value || '').trim(), digits = v('phone').replace(/\D/g, ''), need = (k, t) => { if (!v(k)) o.push([k, t]); };
    if (total === null) o.push(['', 'One of your items doesn’t have a price yet. Please call us at 301-899-2711.']);
    if (m !== 'pickup') { if (!zip) o.push(['zip', 'Enter the ZIP code we’re shipping to.']); else if (zip.length < 5) o.push(['zip', 'Your ZIP code needs 5 numbers.']); else if (bad) o.push(['zip', explain(q, money), q.error !== 'zip']); }
    if (missingCakeTime) o.push(['', 'Please choose a valid pickup time for each cake.']);
    if (mixed && !f.elements.cakeAck.checked)
      o.push(['cakeAck', 'Confirm the Cookie Cake pickup time before payment.']);
    need('name', m === 'pickup' ? 'Enter your name.' : 'Enter the name of the person getting the cookies.'); if (m !== 'pickup') { need('street', 'Enter the street address.'); need('city', 'Enter the city.'); }
    if (!digits) o.push(['phone', 'Enter a phone number.']); else if (digits.length !== 10 && !(digits.length === 11 && digits[0] === '1')) o.push(['phone', 'Your phone number needs 10 numbers, with the area code.']);
    if (n && ack !== n.date) o.push(['ack', `Check the box to say you understand the ${m === 'pickup' ? 'pickup' : 'ship'} date.`]);
    return o;
  };
  const mark = o => {
    for (const e of box.querySelectorAll('.er')) e.remove(); for (const e of box.querySelectorAll('[aria-invalid]')) { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); }
    for (const [k, t] of o) { const el = f.elements[k]; if (!el) continue; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'er-' + k); if (k === 'zip' && zip.length === 5) continue; const s = document.createElement('span'); s.className = 'er'; s.id = 'er-' + k; s.textContent = t; (k === 'zip' ? el.closest('.ship') : el.closest('label')).insertAdjacentElement(k === 'zip' || k === 'ack' ? 'afterend' : 'beforeend', s); }
    // Some things can't be fixed on the page, like a state we don't ship to online. Those ask the customer to call.
    const p = $('.msg', f), call = o.filter(x => x[2] || !x[0]), fix = o.filter(x => !call.includes(x)), tel = t => esc(t).replace('301-899-2711', '<a href="tel:+13018992711">301-899-2711</a>');
    p.hidden = !o.length; p.innerHTML = call.map(x => tel(x[1])).join('<br>') + (fix.length && !call.length ? `${fix.length === 1 ? 'One thing to fix before you pay:' : `${fix.length} things to fix before you pay:`}<span class="fix">${fix.map(([k, t]) => k ? `<button type="button" data-go="${k}">${esc(t)}</button>` : '').join('')}</span>` : '');
  };
  const go = k => { const el = f.elements[k]; if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
  f.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  box.oninput = e => { const t = e.target; if (t.name === 'ack') { ack = t.checked ? n.date : ''; price(); } else if (t.name === 'zip') { setZip(t.value); price(); } else { kept[t.name] = t.value; if (!phone && t.name === 'note') setNote(t.value); if (t.name === 'day') return draw(); } if (tried && q.error !== 'email') mark(check()); else mark([]); };
  f.onsubmit = async e => {
    e.preventDefault(); if (m !== 'pickup' && q.error === 'email') return mail(); const o = check(); tried = true; mark(o); if (o.length) return o.some(x => x[2] || !x[0]) ? seen() : go(o[0][0]);
    const b = $('.btn', f); b.disabled = true; b.textContent = 'Opening payment…';
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: m, ...(phone ? {phoneCart} : {}), cakeAck: f.elements.cakeAck?.checked, items: lines().map(({ id, qty, note, selections, cakePickupAt }) => ({ id, qty, note, selections, cakePickupAt })), ...(monthly ? { start: L[0].start, day: L[0].day, picks: L[0].picks, dates: sched(L[0]).map(d => d.date) } : {}), ack, boxNote: kept.note, ...Object.fromEntries(['name', 'phone', 'street', 'apt', 'city'].map(k => [k, f.elements[k]?.value])), zip, fee, pickupAt: m === 'pickup' && !scheduledOnly ? `${f.elements.day.value}T${f.elements.time.value}` : undefined }) }), j = await r.json();
      if (r.ok) { try { sessionStorage.setItem('order', j.order || ''); if (phone) sessionStorage.setItem('phone-paid:'+j.order,phoneCart); } catch {} location.href = j.url; return; } if (j.error === 'notice') { menu.settings.closures = [...menu.settings.closures.filter(x => x.from !== j.notice.closure.from), j.notice.closure]; ack = ''; } if (j.settings) Object.assign(menu.settings, j.settings); draw(j.message); seen();
    } catch { draw('We couldn’t reach the payment page. Please check your connection and try again.'); seen(); }
  };
}
// Brings a message from the bakery's side into view after a redraw.
function seen() { $('.msg:not([hidden])', box)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
box.addEventListener('click', e => { const b = e.target.closest('[data-k]');
  if (phone) {
    if (b) phone.change(phone.lines[b.dataset.k].id,+b.dataset.d);
    else if (e.target.closest('[data-extra]')) phone.change($('[data-choice]',box).value,1);
    else return;
    draw();
    return;
  }
  if (b) { const l = carts[mode][b.dataset.k]; add(mode, l.id, +b.dataset.d, l.note || '', l.selections, l.cakePickupAt); } });
addEventListener('mode', () => { ack = ''; draw(); }); addEventListener('cart', () => draw()); addEventListener('pageshow', e => { if (e.persisted) draw(); }); draw();
