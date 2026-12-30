import { clock, fmt } from './dates.js';
import { COOKIE_CAKE, writingFields, cakeDays, cakePickupLabel } from './cake-options.js';
import { $, $$, menu, mode, setMode, carts, add, zip, setZip } from './app.js';
import { shelf } from './lineup.js';
import { card, esc, money, sizePic } from './render.js';
import { quote, explain, finePrint, farPlaces, EMAIL } from './shipping.js';
const grid = $('#grid'), chips = $('.chips'), how = $('.how'), sheet = $('#item'), platters = m => menu?.[m].find(i => /platter/i.test(i.name + ' ' + i.group))?.group;
let group = new URLSearchParams(location.search).has('party') ? 'party' : '';
const groupsFor = i => i.categories || [i.group];
const categoryOrder = ['Cookies', 'Platters', 'Gifts/Goody Bags', 'Cakes', 'Cupcakes', 'More'];
function rank({ item }) {
  const index = categoryOrder.findIndex(g => groupsFor(item).includes(g));
  return index < 0 ? categoryOrder.length : index;
}
function cakeRank({ item }) {
  if (/cheesecake/i.test(item.name)) return 0;
  if (/slice/i.test(item.name)) return 1;
  if (/cookie cake/i.test(item.name)) return 3;
  if (/pound cake/i.test(item.name)) return 4;
  return 2; // Other cakes, including shortcake cups.
}
function compareCards(a, b) {
  const category = group || categoryOrder[rank(a)];
  if (!group && rank(a) !== rank(b)) return rank(a) - rank(b);
  return mode === 'pickup' && category === 'Cakes' ? cakeRank(a) - cakeRank(b) : 0;
}
function show() {
  if (!menu) { grid.innerHTML = '<p>We can’t load the menu right now. Please call us at <a href="tel:+13018992711">301-899-2711</a>.</p>'; return; }
  const available = new Set(menu[mode].flatMap(groupsFor));
  const groups = [...categoryOrder.filter(g => available.has(g)), ...[...available].filter(g => !categoryOrder.includes(g))];
  if (group === 'party') group = platters(mode) || '';
  if (group && !groups.includes(group)) group = '';
  chips.innerHTML = groups.length > 1 ? ['', ...groups].map(g => `<button type="button" data-g="${esc(g)}" aria-pressed="${g === group}">${esc(g || 'All')}</button>`).join('') : '';
  if (mode === 'pickup') how.textContent = 'Pick up at 3813 Branch Ave, Temple Hills, MD.';
  else if (!$('.zip', how)) { how.innerHTML = `<label class="zip">Shipping to<input inputmode="numeric" autocomplete="postal-code" maxlength="10" placeholder="ZIP code" value="${esc(zip)}"></label><span class="rate" aria-live="polite"></span><small>${esc(finePrint(menu.settings.rates))} For ${farPlaces(menu.settings.rates)}, <a class="link" href="mailto:${EMAIL}">email us</a> for a price.</small>`; rate(); }
  const cards = shelf(menu, mode);
  const visible = group ? cards.filter(x => groupsFor(x.item).includes(group)) : cards;
  visible.sort(compareCards);
  grid.innerHTML = visible.map(x => card(x.item, x.art)).join('') || '<p>Nothing here today. Check back soon.</p>'; badges(); dispatchEvent(new Event('shelf'));
}
function rate() { $('.rate', how).textContent = zip.length === 5 ? explain(quote(menu.settings.rates, zip, 1), money) : ''; }
how.addEventListener('input', e => { setZip(e.target.value); rate(); });
function badges() { if (!menu) return; for (const el of $$('.it', grid)) { const i = menu[mode].find(i => i.id === el.dataset.id), n = carts[mode].filter(l => i.variations.some(v => v.id === l.id)).reduce((a, l) => a + l.qty, 0), b = $('.add', el); if (b) { b.textContent = n || '+'; b.classList.toggle('n', !!n); } } }
// "Please add a note" asks for one. "Please note that" doesn't.
const needsNote = i => /\b(?:a|the|your|in) notes?\b/i.test(i.desc);
const cakeOrder = ['Cookie Flavor', 'Icing Type', 'Border Icing Color', 'Writing', 'Writing Color'];
function displayModifiers(item) {
  const lists = item.modifierLists || [];
  if (item.id !== COOKIE_CAKE) return lists;
  const rank = list => {
    const index = cakeOrder.indexOf(list.name);
    return index < 0 ? cakeOrder.length : index;
  };
  return [...lists].sort((a, b) => rank(a) - rank(b));
}
function modifierField(list) {
  const title = esc(list.name) + (list.required ? '' : ' (optional)');
  const attrs = `data-option="${esc(list.id)}" ${list.required ? 'required' : ''}`;
  if (!list.options) return `<label class="f">${title} — ${list.maxLength} characters max<input ${attrs} maxlength="${list.maxLength}"></label>`;
  const options = list.options.map(o => `<option value="${esc(o.id)}" data-price="${o.price}">${esc(o.name)}${o.price ? ' (+' + money(o.price) + ')' : ''}</option>`).join('');
  return `<label class="f">${title}<select ${attrs}><option value="">${list.required ? 'Choose one' : 'None'}</option>${options}</select></label>`;
}
function pickupFields(days) {
  const first = days[0];
  if (!first) return '<p>No Cookie Cake pickup times are available. Please call us at 301-899-2711.</p>';
  return `<fieldset class="cake-schedule"><legend>Cookie Cake pickup</legend>
    <p>Pickup starts at noon the next day, subject to store hours. All times are Eastern.</p>
    <label class="f">Pickup date<input type="date" name="cakeDate" required min="${first.date}" max="${days.at(-1).date}"></label>
    <label class="f">Pickup time<select name="cakeTime" required disabled><option value="">Choose a date first</option></select></label>
    <small aria-live="polite" data-cake-hint>First available: ${fmt(first.date)} at ${clock(first.times[0])}.</small>
  </fieldset>`;
}

function see(i) {
  const days = mode === 'pickup' && i.id === COOKIE_CAKE ? cakeDays(menu) : null;
  let v = i.variations.find(v => !v.soldOut) || i.variations[0], n = 1; const gone = i.variations.every(v => v.soldOut);
  sheet.innerHTML = `<button class="x" type="button" data-close aria-label="Close">×</button><img src="${sizePic(i, v)}" alt=""><form class="in" method="dialog"><h2>${esc(i.name)}</h2>${i.desc ? `<p>${esc(i.desc)}</p>` : ''}
${i.variations.length > 1 ? `<div class="opts">${i.variations.map(x => `<label><input type="radio" name="v" value="${esc(x.id)}" ${x === v ? 'checked' : ''} ${x.soldOut ? 'disabled' : ''}><span>${esc(x.name)}${x.soldOut ? ' (sold out)' : ''}</span></label>`).join('')}</div>` : ''}
${displayModifiers(i).map(modifierField).join('')}
${days ? pickupFields(days) : ''}
${needsNote(i) ? '<label class="f">Your note<input name="note" maxlength="200" required placeholder="For example, chocolate chip"></label>' : ''}
<div class="row" style="align-items:center"><div class="qty"><button type="button" data-q="-1" aria-label="One less">−</button><b aria-live="polite">1</b><button type="button" data-q="1" aria-label="One more">+</button></div><button class="btn" style="flex:1" ${gone ? 'disabled' : ''}>${gone ? 'Sold out' : ''}</button></div></form>`;
  const fields = [...sheet.querySelectorAll('[data-option]')];
  const extra = () => fields.reduce((sum, field) => sum + Number(field.selectedOptions?.[0]?.dataset.price || 0), 0);
  const form = $('form', sheet), btn = $('.btn', sheet), up = () => { $('.qty b', sheet).textContent = n; if (!gone) btn.textContent = `Add to cart, ${money(v.price === null ? null : (v.price + extra()) * n)}`; }; up();
  const { writing, color } = writingFields(i);
  if (writing && color) {
    const message = fields.find(f => f.dataset.option === writing.id);
    const dropdown = fields.find(f => f.dataset.option === color.id);
    const syncColor = () => {
      dropdown.disabled = !message.value.trim();
      dropdown.required = !dropdown.disabled && color.required;
      if (dropdown.disabled) dropdown.value = '';
      up();
    };
    message.addEventListener('input', syncColor);
    syncColor();
  }
  if (days && !days.length) btn.disabled = true;
  if (days?.length) {
    const { cakeDate, cakeTime } = form.elements;
    const hint = $('[data-cake-hint]', form);
    cakeDate.oninput = () => {
      const day = days.find(d => d.date === cakeDate.value);
      cakeTime.disabled = !day;
      cakeTime.replaceChildren(new Option(day ? 'Choose a time' : 'Choose a date first', ''));
      for (const t of day?.times || []) cakeTime.add(new Option(clock(t), t));
      hint.textContent = day || !cakeDate.value ? '' : 'No cake pickup on this date. Choose another day.';
      cakeDate.setCustomValidity(hint.textContent);
    };
  }
  // Each size can have its own photo. They load ahead of time, so the picture changes right away.
  const im = $('img', sheet), swap = () => { const src = v.image || i.image; if (src && im.getAttribute('src') !== src) im.src = src; };
  for (const x of i.variations) if (x.image) new Image().src = x.image;
  form.onclick = e => { const q = e.target.closest('[data-q]'); if (q) { n = Math.min(50, Math.max(1, n + +q.dataset.q)); up(); } };
  form.onchange = e => { if (e.target.name === 'v') { v = i.variations.find(x => x.id === e.target.value); swap(); } up(); };
  form.onsubmit = e => {
    const cakePickupAt = days ? form.elements.cakeDate?.value + 'T' + form.elements.cakeTime?.value : undefined;
    if (days && !cakePickupLabel(days, cakePickupAt)) {
      e.preventDefault();
      return;
    }
    add(mode, v.id, n, form.note?.value.trim() || '',
    fields.length ? Object.fromEntries(fields.filter(f => !f.disabled).map(f => [f.dataset.option, f.value.trim()])) : undefined, cakePickupAt);
  };
  sheet.showModal();
}
grid.addEventListener('click', e => { const el = e.target.closest('.it'); if (!el) return; const i = menu[mode].find(i => i.id === el.dataset.id); if (e.target.closest('[data-add]') && i.variations.length === 1 && !i.modifierLists?.length && !needsNote(i)) add(mode, i.variations[0].id); else if (e.target.closest('button')) see(i); });
grid.addEventListener('error', e => { const s = e.target.dataset.spare; if (s) { e.target.dataset.spare = ''; e.target.src = s; } }, true);
chips.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { group = b.dataset.g; show(); if ($('.bar').getBoundingClientRect().top <= 100) $('#shop').scrollIntoView(); } });
addEventListener('mode', show); addEventListener('cart', badges);
$$('[data-party]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); group = 'party'; if (mode !== 'pickup' && platters('pickup')) setMode('pickup'); else show(); $('#shop').scrollIntoView(); }));
if (group === 'party' && mode !== 'pickup' && platters('pickup')) setMode('pickup'); else show();
