import { $, menu, mode, setMode, carts, add, find, getMonthly, getNote, setNote, zip, setZip } from './app.js';
import { esc, money, sizePic, count } from './render.js';
import { quote, explain, stateName, finePrint, boxesFor, monthlyQuote, explainMonthly } from './shipping.js';
import { notice, pickupDays, addDays, closureOn, shopNow, fmt, clock, boxDates, everyText } from './dates.js';
const box = $('#order'), monthly = new URLSearchParams(location.search).has('monthly'), kept = { note: getNote() }; let ack = '';
const other = mode === 'ship' ? 'pickup' : 'ship'; if (!monthly && !carts[mode].length && carts[other].length) setMode(other); // open the cart that has something in it
const cur = () => monthly ? 'monthly' : mode;
const sched = l => boxDates(find('monthly', l.id).item, l.start, l.day, menu.settings);
const lines = () => monthly ? [getMonthly()].filter(l => l && find('monthly', l.id) && l.picks?.length === find('monthly', l.id).item.boxes && l.picks.every(p => find('ship', p)) && sched(l)) : carts[mode];
function strip(n) {
  const today = shopNow().date, end = n.date, days = []; let d = today; while (d <= end && days.length < 60) { days.push(d); d = addDays(d, 1); }
  const show = days.length <= 7 ? days : [days[0], ...days.slice(-6)];
  return `<div class="days" aria-hidden="true">${show.map(d => { const k = d === end ? 'g' : closureOn(d, menu.settings.closures) ? 'c' : ''; return `<div class="${k}">${fmt(d, { weekday: 'short' })}<b>${+d.slice(8)}</b>${k === 'g' ? (mode === 'pickup' && !monthly ? 'Open' : 'Ships') : k ? 'Closed' : d === today ? 'Today' : ''}</div>`; }).join('')}</div>`;
}
function draw(msg = '') {
  $('#modes').hidden = monthly;
  if (!menu) { box.innerHTML = '<p>We can’t load your order right now. Please call us at 301-899-2711.</p>'; return; }
  const L = lines(), m = cur();
  if (!L.length) { box.innerHTML = `<p class="lead">${monthly ? 'Choose a plan, a start date and your cookies first.' : `Your ${m === 'pickup' ? 'pickup ' : ''}cart is empty.`}</p><p style="margin-top:20px"><a class="btn" href="${monthly ? '/monthly' : '/#shop'}">${monthly ? 'Choose your plan' : 'Shop cookies'}</a></p>`; return; }
  const rows = L.map((l, k) => { const { item, v } = find(m, l.id); return `<div class="line"><img src="${sizePic(item, v)}" alt=""><div><b>${monthly ? 'Monthly box' : esc(item.name)}</b>${item.variations.length > 1 ? ` (${esc(v.name)})` : ''}<small>${esc(monthly ? `${item.boxes} boxes. ${everyText(item.every)}.` : [count(item), l.note].filter(Boolean).join('. '))}</small></div><b>${money(v.price === null ? null : v.price * l.qty)}</b>${monthly ? '' : `<div class="qty"><button type="button" data-k="${k}" data-d="-1" aria-label="One less ${esc(item.name)}">−</button><b>${l.qty}</b><button type="button" data-k="${k}" data-d="1" aria-label="One more ${esc(item.name)}">+</button></div>`}</div>`; }).join('');
  const prices = L.map(l => { const p = find(m, l.id).v.price; return p === null ? null : p * l.qty; }), total = prices.includes(null) ? null : prices.reduce((a, b) => a + b, 0);
  const n = notice(m, { ...menu.settings, hours: menu.hours }), days = m === 'pickup' ? pickupDays({ hours: menu.hours, ...menu.settings }) : [], long = d => fmt(d), c = n?.closure, dd = { month: 'long', day: 'numeric' };
  if (kept.day && !days.some(x => x.date === kept.day)) kept.day = ''; const day = days.find(x => x.date === kept.day) || days[0];
  box.innerHTML = `<div class="two"><section><h2>${monthly ? 'Your monthly box' : 'Your items'}</h2>${rows}${monthly ? `<ol class="sched" aria-label="Ship dates">${sched(L[0]).map((d, i) => `<li><b>${fmt(d.date, { month: 'short', day: 'numeric', year: 'numeric' })}</b><span>${esc(find('ship', L[0].picks[i]).item.name)}</span></li>`).join('')}</ol><small>These are the days your boxes leave our bakery.</small>` : ''}<div class="sum"><span>Subtotal</span><span>${money(total)}</span></div>${m === 'pickup' ? '<p>Tax is added at payment.</p>' : `<div class="ship"><label class="zip">Shipping to<input form="co" name="zip" inputmode="numeric" autocomplete="postal-code" maxlength="10" placeholder="ZIP code" required value="${esc(zip)}"></label><b data-fee></b></div><p data-why aria-live="polite"></p><div class="sum"><span>Total before tax</span><span data-total></span></div>${monthly ? '' : `<small>${esc(finePrint(menu.settings.rates))}</small>`}`}<p style="margin-top:14px"><a class="link" href="${monthly ? '/monthly' : '/#shop'}">${monthly ? 'Change your plan' : 'Add more cookies'}</a></p></section>
<form class="card" id="co">${n ? `<h2>${m === 'pickup' ? `The first day you can pick up is ${long(n.date)}.` : `Your cookies will ship on ${long(n.date)}.`}</h2><p>We’re closed ${c.from === c.to ? fmt(c.from, dd) : `${fmt(c.from, dd)} to ${fmt(c.to, dd)}`}${c.reason ? ' for ' + esc(c.reason) : ''}. You can still order today, and we’ll ${m === 'pickup' ? 'have it ready' : 'ship it'} when we’re back.</p>${strip(n)}` : `<h2>${m === 'pickup' ? 'Choose a pickup time' : 'Shipping address'}</h2>`}
${m === 'pickup' ? (day ? `<div class="row"><label class="f" style="flex:1 1 170px">Day<select name="day">${days.map(x => `<option value="${x.date}" ${x === day ? 'selected' : ''}>${fmt(x.date, { weekday: 'short', month: 'short', day: 'numeric' })}</option>`).join('')}</select></label><label class="f" style="flex:1 1 120px">Time<select name="time">${day.times.map(t => `<option value="${t}" ${t === kept.time ? 'selected' : ''}>${clock(t)}</option>`).join('')}</select></label></div><label class="f">Your name<input name="name" autocomplete="name" required value="${esc(kept.name)}"></label><label class="f">Phone<input name="phone" type="tel" autocomplete="tel" required value="${esc(kept.phone)}"></label><p>We need ${menu.settings.pickupHours} hours’ notice while we’re open. Bring your order email and the ID of the person who ordered.</p>` : '<p>There are no pickup times open right now. Please call us at 301-899-2711.</p>') : `${n ? '<h2>Shipping address</h2>' : ''}<p>If it’s a gift, use their name and address.</p>${[['name', 'Full name', 'name'], ['street', 'Street address', 'address-line1'], ['apt', 'Apartment or suite (optional)', 'address-line2'], ['city', 'City', 'address-level2']].map(([k, l, a]) => `<label class="f">${l}<input name="${k}" autocomplete="${a}" maxlength="100" ${k === 'apt' ? '' : 'required'} value="${esc(kept[k])}"></label>`).join('')}<p><b data-place></b></p><label class="f">Phone<input name="phone" type="tel" autocomplete="tel" required value="${esc(kept.phone)}"></label>`}
${m === 'pickup' && !day ? '' : `<label class="f">Note for the box (optional)<textarea name="note" rows="3" maxlength="250" placeholder="For example, Happy birthday, Mom!">${esc(kept.note)}</textarea><small>Is it a gift? Write your message here and we’ll add it to the box.</small></label>`}
${n ? `<label class="chk"><input type="checkbox" name="ack" ${ack === n.date ? 'checked' : ''}><span>I understand my order won’t ${m === 'pickup' ? 'be ready' : 'ship'} before ${fmt(n.date, dd)}.</span></label>` : ''}
<p class="msg" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p><button class="btn wide" ${(n && ack !== n.date) || (m === 'pickup' && !day) ? 'disabled' : ''}>Continue to payment</button><p style="font-size:15px">You’ll pay on Square’s secure checkout. All sales are final.</p></form></div>`;
  const f = $('#co', box), boxes = L.reduce((a, l) => a + l.qty * boxesFor(find(m, l.id).item.name, menu.settings.units), 0), nBoxes = monthly && find(m, L[0].id).item.boxes; let fee = null, bad = false;
  // Fills in the shipping price without redrawing, so nobody loses their place while typing.
  const price = () => {
    if (m !== 'pickup') {
      const done = zip.length === 5, S = menu.settings, q = !done ? {} : monthly ? monthlyQuote(S.rates, zip, nBoxes, S.monthlyShip) : quote(S.rates, zip, boxes); bad = done && !!q.error;
      fee = !done || bad ? null : q.fee;
      $('[data-fee]', box).textContent = done && !bad ? money(fee) : ''; $('[data-why]', box).textContent = !done ? 'Enter your ZIP code to see shipping.' : monthly ? explainMonthly(q, nBoxes, S.monthlyShip, money) : explain(q, money);
      $('[data-total]', box).textContent = total === null || fee === null ? '$--' : money(total + fee); $('[data-place]', f).textContent = done && q.state ? `${stateName(q.state)} ${zip}` : '';
    }
    $('.btn', f).disabled = bad || (n && ack !== n.date) || (m === 'pickup' && !day);
  }; price();
  box.oninput = e => { const t = e.target; if (t.name === 'ack') { ack = t.checked ? n.date : ''; price(); } else if (t.name === 'zip') { setZip(t.value); price(); } else { kept[t.name] = t.value; if (t.name === 'note') setNote(t.value); if (t.name === 'day') draw(); } };
  f.onsubmit = async e => {
    e.preventDefault(); const b = $('.btn', f); b.disabled = true; b.textContent = 'Opening payment…';
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: m, items: lines().map(({ id, qty, note }) => ({ id, qty, note })), ...(monthly ? { start: L[0].start, day: L[0].day, picks: L[0].picks, dates: sched(L[0]).map(d => d.date) } : {}), ack, boxNote: kept.note, ...Object.fromEntries(['name', 'phone', 'street', 'apt', 'city'].map(k => [k, f.elements[k]?.value])), zip, fee, pickupAt: m === 'pickup' ? `${f.elements.day.value}T${f.elements.time.value}` : undefined }) }), j = await r.json();
      if (r.ok) { location.href = j.url; return; } if (j.error === 'notice') { menu.settings.closures = [...menu.settings.closures.filter(x => x.from !== j.notice.closure.from), j.notice.closure]; ack = ''; } if (j.settings) Object.assign(menu.settings, j.settings); draw(j.message);
    } catch { draw('We couldn’t reach the payment page. Please check your connection and try again.'); }
  };
}
box.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { const l = carts[mode][b.dataset.k]; add(mode, l.id, +b.dataset.d, l.note || ''); } });
addEventListener('mode', () => { ack = ''; draw(); }); addEventListener('cart', () => draw()); addEventListener('pageshow', e => { if (e.persisted) draw(); }); draw();
