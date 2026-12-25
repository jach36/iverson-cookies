import { $, $$, menu, mode, setMode, carts, add, zip, setZip } from './app.js';
import { card, esc, money, pic } from './render.js';
import { quote, explain, finePrint } from './shipping.js';
const grid = $('#grid'), chips = $('.chips'), how = $('.how'), sheet = $('#item'), PARTY = /platter|part(y|ies)/i;
let group = new URLSearchParams(location.search).has('party') ? 'party' : '';
function show() {
  if (!menu) { grid.innerHTML = '<p>We can’t load the menu right now. Please call us at <a href="tel:+13018992711">301-899-2711</a>.</p>'; return; }
  const items = menu[mode], groups = [...new Set(items.map(i => i.group))];
  if (group === 'party') group = groups.find(g => PARTY.test(g)) || '';
  if (group && !groups.includes(group)) group = '';
  chips.innerHTML = groups.length > 1 ? ['', ...groups].map(g => `<button type="button" data-g="${esc(g)}" aria-pressed="${g === group}">${esc(g || 'All')}</button>`).join('') : '';
  if (mode === 'pickup') how.textContent = 'Pick up at 3813 Branch Ave, Temple Hills, MD.';
  else if (!$('.zip', how)) { how.innerHTML = `<label class="zip">Shipping to<input inputmode="numeric" autocomplete="postal-code" maxlength="10" placeholder="ZIP code" value="${esc(zip)}"></label><span class="rate" aria-live="polite"></span><small>${esc(finePrint(menu.settings.rates))}</small>`; rate(); }
  grid.innerHTML = items.filter(i => !group || i.group === group).map(card).join('') || '<p>Nothing here today. Check back soon.</p>'; badges();
}
function rate() { $('.rate', how).textContent = zip.length === 5 ? explain(quote(menu.settings.rates, zip, 1), money) : ''; }
how.addEventListener('input', e => { setZip(e.target.value); rate(); });
function badges() { if (!menu) return; for (const el of $$('.it', grid)) { const i = menu[mode].find(i => i.id === el.dataset.id), n = carts[mode].filter(l => i.variations.some(v => v.id === l.id)).reduce((a, l) => a + l.qty, 0), b = $('.add', el); if (b) { b.textContent = n || '+'; b.classList.toggle('n', !!n); } } }
const needsNote = i => /\bnotes?\b/i.test(i.desc);
function see(i) {
  let v = i.variations.find(v => !v.soldOut) || i.variations[0], n = 1; const gone = i.variations.every(v => v.soldOut);
  sheet.innerHTML = `<button class="x" type="button" data-close aria-label="Close">×</button><img src="${pic(i)}" alt=""><form class="in" method="dialog"><h2>${esc(i.name)}</h2>${i.desc ? `<p>${esc(i.desc)}</p>` : ''}
${i.variations.length > 1 ? `<div class="opts">${i.variations.map(x => `<label><input type="radio" name="v" value="${esc(x.id)}" ${x === v ? 'checked' : ''} ${x.soldOut ? 'disabled' : ''}><span>${esc(x.name)}${x.soldOut ? ' (sold out)' : ''}</span></label>`).join('')}</div>` : ''}
${needsNote(i) ? '<label class="f">Your note<input name="note" maxlength="200" required placeholder="For example, chocolate chip"></label>' : ''}
<div class="row" style="align-items:center"><div class="qty"><button type="button" data-q="-1" aria-label="One less">−</button><b aria-live="polite">1</b><button type="button" data-q="1" aria-label="One more">+</button></div><button class="btn" style="flex:1" ${gone ? 'disabled' : ''}>${gone ? 'Sold out' : ''}</button></div></form>`;
  const form = $('form', sheet), btn = $('.btn', sheet), up = () => { $('.qty b', sheet).textContent = n; if (!gone) btn.textContent = `Add to cart, ${money(v.price === null ? null : v.price * n)}`; }; up();
  form.onclick = e => { const q = e.target.closest('[data-q]'); if (q) { n = Math.min(50, Math.max(1, n + +q.dataset.q)); up(); } };
  form.onchange = e => { if (e.target.name === 'v') { v = i.variations.find(x => x.id === e.target.value); up(); } };
  form.onsubmit = () => add(mode, v.id, n, form.note?.value.trim() || '');
  sheet.showModal();
}
grid.addEventListener('click', e => { const el = e.target.closest('.it'); if (!el) return; const i = menu[mode].find(i => i.id === el.dataset.id); if (e.target.closest('[data-add]') && i.variations.length === 1 && !needsNote(i)) add(mode, i.variations[0].id); else if (e.target.closest('button')) see(i); });
chips.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { group = b.dataset.g; show(); if ($('.bar').getBoundingClientRect().top <= 100) $('#shop').scrollIntoView(); } });
addEventListener('mode', show); addEventListener('cart', badges);
addEventListener('see', e => { let { id, mode: m, name } = e.detail; if (m === 'same') { const first = name.split(' ')[0]; const i = menu.pickup.find(p => p.name.startsWith(first)); if (i) return see(i); m = 'ship'; } if (m !== mode) setMode(m); see(menu[m].find(i => i.id === id)); });
$$('[data-party]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); group = 'party'; if (mode !== 'pickup' && !menu?.ship.some(i => PARTY.test(i.group))) setMode('pickup'); else show(); $('#shop').scrollIntoView(); }));
if (group === 'party' && menu && !menu[mode].some(i => PARTY.test(i.group))) setMode('pickup'); else show();
