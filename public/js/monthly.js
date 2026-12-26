import { $, menu, getMonthly, setMonthly, zip, setZip } from './app.js';
import { esc, money, pic } from './render.js';
import { art } from './lineup.js';
import { monthlyQuote, explainMonthly } from './shipping.js';
import { startMonths, boxDates, planText, fmt } from './dates.js';
const plans = menu?.monthly || [], yr = $('#yr'), sheet = $('#pick'), months = startMonths();
const ORDER = [/^snickerdoodles?\b(?!.*(pecan|m&m))/i, /^chocolate chip cookies?$/i, /strawberry/i, /oatmeal/i, /snickerdoodles?.*pecan/i, /macadamia/i, /peanut butter/i, /m&m/i, /fudge/i];
const all = (menu?.ship || []).filter(i => !/box|bag|platter|brownie/i.test(i.name));
const nice = ORDER.map(re => all.find(i => re.test(i.name))).filter(Boolean), base = nice.length ? nice : all, pick = Array.from({ length: 24 }, (_, i) => base[[0, 1, 2, 3, 0, 5, 6, 1, 0, 4, 8, 7][i % 12] % (base.length || 1)]);
const saved = getMonthly(), day = d => fmt(d, { month: 'short', day: 'numeric' }), full = d => fmt(d, { month: 'long', day: 'numeric', year: 'numeric' });
let plan = plans.find(p => p.variations[0].id === saved?.id) || plans.find(p => p.months === 6) || plans[0], start = months.includes(saved?.start) ? saved.start : months[0], on = saved?.day || 1;
(saved?.picks || []).forEach((id, i) => { const c = all.find(c => c.variations[0].id === id); if (c) pick[i] = c; });
if (!plan || !all.length) $('#build').innerHTML = '<p class="lead">Monthly boxes aren’t available online right now. Call us at <a href="tel:+13018992711">301-899-2711</a> and we’ll set one up.</p>';
else {
  const draw = () => {
    const D = boxDates(plan, start, on, menu.settings), late = D.filter(d => d.date !== d.planned);
    $('#mo').innerHTML = plans.map(p => `<button type="button" data-n="${p.months}" aria-pressed="${p === plan}">${p.months} months<small>${p.every === 1 ? `${p.boxes} boxes` : planText(p)}</small></button>`).join('');
    yr.style.setProperty('--c', plan.boxes % 4 ? 3 : 4);
    yr.innerHTML = D.map(({ date }, i) => { const c = pick[i], k = art(menu, c)?.src; return `<button type="button" data-i="${i}" aria-label="${full(date)}: ${esc(c.name)}. Change"><span class="im"><img class="${k ? '' : 'r'}" src="${k ? esc(k) : pic(c)}" alt=""></span>${day(date)}</button>`; }).join('');
    $('#late').textContent = late.map(d => `Your ${day(d.planned)} box will ship ${day(d.date)}${d.planned < d.date && menu.settings.closures.some(c => d.planned >= c.from && d.planned < c.back) ? ' because we’re closed' : ''}.`).join(' ');
    $('#go').textContent = `Order ${plan.boxes} boxes, ${money(plan.variations[0].price)}`; $('#go').disabled = plan.variations[0].soldOut;
    rate();
  }, rate = () => { const S = menu.settings, q = zip.length === 5 ? monthlyQuote(S.rates, zip, plan.boxes, S.monthlyShip) : null; $('#rate').textContent = !q ? 'Enter your ZIP code to see shipping.' : `${explainMonthly(q, plan.boxes, S.monthlyShip, money)}${q.each && S.monthlyShip === 'every box' ? ` (${money(q.fee)} total)` : ''}`; };
  $('#start').innerHTML = months.map(m => `<option value="${m}" ${m === start ? 'selected' : ''}>${fmt(m + '-01', { month: 'long', year: 'numeric' })}</option>`).join('');
  $('#day').innerHTML = Array.from({ length: 28 }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === on ? 'selected' : ''}>${n}${n > 3 && n < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}</option>`).join('');
  $('#start').onchange = e => { start = e.target.value; draw(); }; $('#day').onchange = e => { on = +e.target.value; draw(); };
  $('#mzip').value = zip; $('#mzip').oninput = e => { setZip(e.target.value); rate(); }; draw();
  $('#mo').onclick = e => { const n = +e.target.closest('button')?.dataset.n; if (n) { plan = plans.find(p => p.months === n); draw(); $(`#mo [data-n="${n}"]`).focus({ preventScroll: true }); } };
  yr.onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
    sheet.innerHTML = `<button class="x" type="button" data-close aria-label="Close">×</button><div class="in"><h2>Choose a cookie for ${fmt(boxDates(plan, start, on, menu.settings)[i].date, { month: 'long', day: 'numeric' })}</h2><div class="pick">${all.map((c, k) => `<button type="button" data-c="${k}"><img src="${pic(c)}" alt="" loading="lazy">${esc(c.name)}</button>`).join('')}</div></div>`;
    sheet.onclick = e => { const c = e.target.closest('[data-c]'); if (c) { pick[i] = all[c.dataset.c]; sheet.close(); draw(); } }; sheet.showModal(); };
  $('#go').onclick = () => { setMonthly({ id: plan.variations[0].id, qty: 1, start, day: on, picks: pick.slice(0, plan.boxes).map(c => c.variations[0].id) }); location.href = '/order?monthly'; };
}
