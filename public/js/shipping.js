// Shipping price by ZIP code. The browser and the server both use this file.
const NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington, DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands', GU: 'Guam', AE: 'a military address', AA: 'a military address', AP: 'a military address' };
// First three digits of the ZIP code, in ranges. Single exceptions come before the range that contains them.
const Z = '005NY 006-007PR 008VI 009PR 010-027MA 028-029RI 030-038NH 039-049ME 055MA 050-059VT 060-069CT 070-089NJ 090-098AE 100-149NY 150-196PA 197-199DE 201VA 200-205DC 206-212MD 214-219MD 220-246VA 247-268WV 270-289NC 290-299SC 300-319GA 340AA 320-349FL 350-369AL 370-385TN 386-397MS 398-399GA 400-427KY 430-459OH 460-479IN 480-499MI 500-528IA 530-549WI 550-567MN 569DC 570-577SD 580-588ND 590-599MT 600-629IL 630-658MO 660-679KS 680-693NE 700-714LA 716-729AR 733TX 730-749OK 750-799TX 800-816CO 820-831WY 832-838ID 840-847UT 850-865AZ 870-884NM 885TX 889-898NV 900-961CA 962-966AP 967-968HI 969GU 970-979OR 980-994WA 995-999AK'
  .split(' ').map(x => { const m = x.match(/^(\d{3})(?:-(\d{3}))?([A-Z]{2})$/); return [+m[1], +(m[2] || m[1]), m[3]]; });
const ODD = { '06390': 'NY', 20588: 'MD', 83414: 'WY' };
export const stateOf = zip => /^\d{5}$/.test(zip) ? ODD[zip] || Z.find(([a, b]) => +zip.slice(0, 3) >= a && +zip.slice(0, 3) <= b)?.[2] || null : null;
export const stateName = s => NAMES[s] || s;
const cents = s => Math.round(parseFloat(s) * 100);

/** "Shipping to NC, DC, VA, MD: $12.00 for 2 boxes, then $4.00 per extra box". Returns null if it can't be read. */
export function parseRate(where, price) {
  const r = { states: [], zips: [], rest: false };
  for (const t of where.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).filter(Boolean)) {
    if (/^(everywhere else|all other states|overseas|international)$/i.test(t)) { r.rest = true; continue; }
    const z = t.match(/^(\d{3}|\d{5})(?:\s*-\s*(\d{3}|\d{5}))?$/), s = t.toUpperCase(), full = Object.keys(NAMES).find(k => NAMES[k].toUpperCase() === s);
    if (z) { const lo = z[1].padEnd(5, '0'), hi = (z[2] || z[1]).padEnd(5, '9'); if (lo > hi) return null; r.zips.push([lo, hi]); } else if (NAMES[s]) r.states.push(s); else if (full) r.states.push(full); else return null;
  }
  if (/^call( us)?$/i.test(price)) return { ...r, call: true }; if (/^(e-?mail( us)?|case[ -]by[ -]case( pricing| basis)?)\.?$/i.test(price)) return { ...r, email: true };
  const p = price.match(/^\$?\s*(\d+(?:\.\d{1,2})?)\s+for\s+(?:up to\s+)?(\d{1,2})\s+box(?:es)?\s*,?\s*then\s+\$?\s*(\d+(?:\.\d{1,2})?)\s+(?:per|for each|for every)\s+(?:extra|additional)\s+box$/i);
  return p && +p[2] ? { ...r, fee: cents(p[1]), boxes: +p[2], extra: cents(p[3]) } : null;
}
/** Exact ZIP rules win, then states, then "everywhere else". */
export function quote(rates, zip, boxes) {
  const state = stateOf(zip); if (!state) return { error: 'zip' }; if (!rates.length) return { error: 'closed', state };
  const r = rates.find(r => r.zips.some(([a, b]) => zip >= a && zip <= b)) || rates.find(r => r.states.includes(state)) || rates.find(r => r.rest);
  if (!r || r.email) return { error: 'email', state }; if (r.call) return { error: 'call', state };
  return { state, base: r.fee, fee: r.fee + Math.max(0, boxes - r.boxes) * r.extra, upTo: r.boxes, extra: r.extra };
}
const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
/** How many standard boxes an item ships as. One item is one box unless Square settings say otherwise, like "Large platters count as: 4 boxes". */
export function boxesFor(name, units = []) {
  const has = w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(name);
  return units.filter(u => u.words.every(has)).sort((a, b) => b.words.length - a.words.length)[0]?.boxes ?? 1;
}
/** Shipping for a monthly box. Each box is its own shipment. `charge` is 'every box', 'once' or 'free'. */
export function monthlyQuote(rates, zip, boxes, charge = 'every box') {
  const q = quote(rates, zip, 1); if (q.error) return q;
  return { ...q, each: q.fee, fee: charge === 'free' ? 0 : charge === 'once' ? q.fee : q.fee * boxes };
}
export function explainMonthly(q, boxes, charge, money) {
  if (q.error) return explain(q, money);
  if (charge === 'free') return `Shipping to ${stateName(q.state)} is included.`;
  return charge === 'once' ? `One shipping charge to ${stateName(q.state)} covers all ${boxes} boxes.` : `${money(q.each)} a box to ${stateName(q.state)}, for ${boxes} boxes`;
}
export const EMAIL = 'thegreatcookie@gmail.com';
/** Who has to email for a price. Other countries always do, because the ZIP box only takes U.S. ZIP codes. */
export const farPlaces = rates => list([['Alaska', ['99501']], ['Hawaii', ['96801']], ['U.S. territories', ['00901', '00801', '96910']]].filter(([, z]) => z.every(x => quote(rates, x, 1).error === 'email')).map(([n]) => n).concat('other countries'));
/** What to say about one ZIP code. `money` formats cents. */
export function explain(q, money) {
  if (q.error === 'zip') return 'We can’t find that ZIP code. Please check it.';
  if (q.error === 'closed') return 'We can’t show the shipping price right now. Please call us at 301-899-2711 and we’ll take your order.';
  if (q.error === 'email') return `Shipping to ${stateName(q.state)} is priced case by case. Email us at ${EMAIL} and we’ll reply with a price.`;
  if (q.error) return `For shipping to ${stateName(q.state)}, please call us at 301-899-2711.`;
  return `${money(q.base)} to ${stateName(q.state)} for ${q.upTo === 1 ? '1 box' : `up to ${q.upTo} boxes`}${q.extra ? `, then ${money(q.extra)} for each extra box` : ''}`;
}
/** The small print under the ZIP box, written from whatever rates are in Square. */
export function finePrint(rates) {
  const r = rates.find(r => r.states.length && r.fee >= 0); if (!r) return 'Shipping is calculated from your ZIP code.';
  const order = ['MD', 'DC', 'VA', 'NC'], names = [...r.states].sort((a, b) => (order.indexOf(a) + 1 || 9) - (order.indexOf(b) + 1 || 9)).map(s => s === 'DC' ? 'DC' : stateName(s));
  return `Flat-rate shipping on up to ${r.boxes} boxes in ${list(names)}. Larger orders and other states are calculated by ZIP code.`;
}
