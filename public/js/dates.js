import { parseRate } from './shipping.js';
// Holiday closures and dates. The browser and the server both use this file, so they always agree.
export const TZ = 'America/New_York';
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const DATE = String.raw`(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4}|[a-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})`;
const pad = n => String(n).padStart(2, '0');

export function parseDate(s) {
  s = s.trim().toLowerCase();
  let y, m, d, x;
  if ((x = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else if ((x = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [y, m, d] = [+x[3], +x[1], +x[2]];
  else if ((x = s.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/))) [y, m, d] = [+x[3], MON.indexOf(x[1].slice(0, 3)) + 1, +x[2]];
  else return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  return m > 0 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}
export const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const weekday = iso => new Date(iso + 'T00:00Z').getUTCDay();
export const fmt = (iso, o = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  new Date(iso + 'T00:00Z').toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
/** Date and minutes past midnight at the shop, wherever the customer is. */
export function shopNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(now).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, mins: +p.hour * 60 + +p.minute };
}
/** Shop-local "2026-12-29T12:30" to a full timestamp with the right UTC offset. */
export function shopTimestamp(local) {
  for (const off of ['-05:00', '-04:00']) {
    const s = shopNow(new Date(`${local}:00${off}`));
    if (`${s.date}T${pad(Math.floor(s.mins / 60))}:${pad(s.mins % 60)}` === local) return `${local}:00${off}`;
  }
  return null;
}

/** Reads the "Website settings" item description the owner edits in Square. */
export function parseSettings(text = '') {
  const s = { closures: [], rates: [], units: [], plans: {}, home: [], monthlyShip: 'every box', shipDays: 1, pickupHours: 1, problems: [] };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line.startsWith('#')) continue;
    // "Shipping to HI, AK, and overseas case-by-case pricing" works without the colon too.
    const m = line.match(/^([^:]+):\s*(.*)$/) || line.match(/^(shipping to .+?)[\s,–-]+((?:case[ -]by[ -]case|e-?mail us)\b.*)$/i); const key = m?.[1].trim().toLowerCase(), v = m?.[2].trim() ?? '';
    let ok = true;
    if (key === 'closed') {
      // "Dec 25 to Dec 27 2026" gets its first year from the second date. "Dec 24 to 28 2026" gets its second month from the first.
      const w = v.replace(/^([a-z]{3,9}\.?)(\s+\d{1,2})(?:st|nd|rd|th)?(?:,?\s+\d{4})?(\s*(?:to|through|thru|until|-|–)\s*)(\d{1,2})(?:st|nd|rd|th)?(?=,?\s+\d{4}\b)/i, '$1$2$3$1 $4'), y = w.match(/^([a-z]{3,9}\.? \d{1,2})(\s*(?:to|through|thru|until|-|–)\s*)([a-z]{3,9}\.? \d{1,2}),? (\d{4})(.*)$/i), at = i => parseDate(`${y[i]} ${y[4]}`)?.slice(5, 7), yr = y && (at(1) > at(3) ? y[4] - 1 : y[4]); // only a later month, like Dec to Jan, starts the year before
      const c = (y ? `${y[1]} ${yr}${y[2]}${y[3]} ${y[4]}${y[5]}` : w).match(new RegExp(`^(${DATE})(?:\\s*(?:to|through|thru|until|-|–)\\s*(${DATE}))?(.*)$`, 'i'));
      const from = c && parseDate(c[1]), to = c && (c[2] ? parseDate(c[2]) : from);
      const b = c?.[3].match(new RegExp(`back\\s+(${DATE})`, 'i')), back = b ? parseDate(b[1]) : null;
      ok = !!(from && to && from <= to && (!b || (back && back > to)));
      if (ok) s.closures.push({ from, to, back: back || addDays(to, 1), reason: c[3].replace(b?.[0] ?? '', '').replace(/^[\s,;–-]+|[\s,;–-]+$/g, '') });
    } else if (key?.startsWith('shipping to ')) { const r = parseRate(m[1].trim().slice(12).trim(), v); if ((ok = !!r)) s.rates.push(r); }
    else if (key === 'homepage cookies') { const h = v.split(/\s*,\s*/).filter(Boolean); if ((ok = !!h.length)) s.home = h; }
    else if (key === 'monthly box shipping') (ok = /^(every (box|month)|once|free)$/i.test(v)) && (s.monthlyShip = v.toLowerCase().replace('month', 'box'));
    else if (/^\d{1,2} months? plan$/.test(key || '')) { const b = v.match(/^([1-9]\d?)\s*box(?:es)?\s*,?\s*(?:one\s+)?every\s+(?:([1-9]\d?)\s+)?months?$/i); if ((ok = !!b && +b[1] <= 24)) s.plans[parseInt(key)] = { boxes: +b[1], every: +(b[2] || 1) }; }
    else if (/ counts? as$/.test(key || '')) { const b = v.match(/^([1-9]\d?)\s*box(?:es)?$/i); if ((ok = !!b)) s.units.push({ words: key.replace(/ counts? as$/, '').split(/\s+/).map(w => w.replace(/s$/, '')), boxes: +b[1] }); }
    else if (key === 'days needed before shipping') (ok = /^\d{1,2}$/.test(v)) && (s.shipDays = +v);
    else if (key === 'hours needed before pickup') (ok = /^\d{1,3}$/.test(v)) && (s.pickupHours = +v);
    else ok = false;
    if (!ok) s.problems.push(line);
  }
  s.closures.sort((a, b) => a.from.localeCompare(b.from));
  return s;
}

/** A plan sends one box every month, so 3 months is 3 boxes. Square can change that with a line like "6 month plan: 6 boxes, every 2 months". */
export const planFor = (months, plans = {}) => plans[months] || { boxes: months, every: 1 };
export const planText = ({ months, boxes, every }) => every === 1 && boxes === months ? `One box every month for ${months} months` : `${boxes} boxes, one every ${every === 1 ? 'month' : `${every} months`}`;
const addMonths = (ym, n) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; };
/** Months a monthly box can start in: next month and the 11 after it. */
export const startMonths = (today = shopNow().date) => Array.from({ length: 12 }, (_, i) => addMonths(today, i + 1));
/** The ship date of every box in a plan, or null if the start isn't allowed. Days stop at 28 so every month has one. A box that lands on a closure goes out when the shop is back. */
export function boxDates({ boxes, every }, start, day, { shipDays, closures }, today = shopNow().date) {
  if (!startMonths(today).includes(start) || !Number.isInteger(day) || day < 1 || day > 28) return null;
  const soonest = addDays(today, shipDays);
  return Array.from({ length: boxes }, (_, i) => { const planned = `${addMonths(start, i * every)}-${pad(day)}`; let date = planned < soonest ? soonest : planned, c; while ((c = closureOn(date, closures))) date = c.back; return { planned, date }; });
}

export const closureOn = (d, closures) => closures.find(c => d >= c.from && d < c.back);
/** First day an order can go out. `closure` is set when a closure pushed the date back. */
export function readyDate(today, days, closures) {
  let date = addDays(today, days), closure = null, c;
  while ((c = closureOn(date, closures))) { date = c.back; closure = c; }
  return { date, closure };
}
/** Pickup days with their time slots, skipping closures and days the shop is shut. Notice only counts while the shop is open. */
export function pickupDays({ hours, closures, pickupHours }, now = shopNow(), span = 30) {
  const out = []; let need = pickupHours * 60;
  for (let i = 0; i <= span || (out.length < 10 && i <= 400); i++) { // looks past a long closing, so there's always a day to choose
    const date = addDays(now.date, i), h = hours[weekday(date)];
    if (!h || closureOn(date, closures)) continue;
    const start = i ? h[0] : Math.max(h[0], now.mins); if (start >= h[1]) continue;
    const first = Math.ceil(Math.max(h[0] + 30, start + need) / 30) * 30, times = []; need = Math.max(0, need - (h[1] - start));
    for (let t = first; t <= h[1] - 30; t += 30) times.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    if (times.length) out.push({ date, times });
  }
  return out;
}
export const clock = t => { const [h, m] = typeof t === 'number' ? [Math.floor(t / 60), t % 60] : t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + pad(m) : ''}${h % 24 < 12 ? 'am' : 'pm'}`; };
/** The holiday notice for a cart, or null when a closure doesn't change the date. Pickup also needs `settings.hours`. */
export function notice(mode, settings, now = shopNow()) {
  if (mode === 'monthly') return null; // its dates come from boxDates
  if (mode === 'pickup') {
    const first = pickupDays(settings, now)[0]?.date, usual = pickupDays({ ...settings, closures: [] }, now)[0]?.date;
    return first && first !== usual ? { date: first, closure: settings.closures.filter(c => c.from < first && c.back > now.date).at(-1) } : null;
  }
  const r = readyDate(now.date, settings.shipDays, settings.closures);
  return r.closure ? { date: r.date, closure: r.closure } : null;
}
