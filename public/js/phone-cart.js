import { esc, money, count } from './render.js';

export async function openPhoneCart(token, menu) {
  const r = await fetch('/api/phone-cart', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({token})});
  if (!r.ok) throw Error('Cart unavailable');
  const {items, packs} = await r.json();
  const choices = new Map();
  for (const item of [...packs, ...menu.pickup]) {
    if (item.modifierLists?.length) continue;
    for (const v of item.variations) {
      if (v.soldOut || !Number.isInteger(v.price) || v.price<=0) continue;
      choices.set(v.id,{item,v});
    }
  }
  const valid = lines => Array.isArray(lines) && new Set(lines.map(l=>l.id)).size===lines.length &&
    lines.every(l=>choices.has(l.id) && Number.isInteger(l.qty) && l.qty>0 && l.qty<=(choices.get(l.id).item.maxPacks || 50));
  if (!valid(items)) throw Error('Items unavailable');
  const key = 'cookie-cart:' + token;
  let lines = items;
  try {
    const edits = JSON.parse(sessionStorage.getItem(key));
    if (valid(edits)) lines = edits;
  } catch {}
  function change(id,delta) {
    const choice = choices.get(id);
    if (!choice) return;
    const line = lines.find(l=>l.id===id);
    if (!line && delta>0) lines.push({id,qty:1});
    else if (line) {
      line.qty = Math.min(choice.item.maxPacks || 50,line.qty+delta);
      if (line.qty<=0) lines.splice(lines.indexOf(line),1);
    }
    try { sessionStorage.setItem(key,JSON.stringify(lines)); } catch {}
  }
  function picker() {
    const options = [...choices].map(([id,{item,v}])=>{
      const unit = item.packSize ? item.packSize+' cookies' : count(item) || v.name || 'box';
      return `<option value="${esc(id)}">${esc(item.name)} (${esc(unit)}) - ${money(v.price)}</option>`;
    });
    return `<div class="row" style="margin-top:18px"><label class="f" style="min-width:0;flex:1 1 200px">Add another item<select data-choice>${options.join('')}</select></label><button type="button" class="btn" data-extra>Add</button></div>`;
  }
  return {lines,choices,change,picker};
}
