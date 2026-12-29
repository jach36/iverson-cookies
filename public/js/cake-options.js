import { addDays, clock, fmt, pickupDays, shopNow } from './dates.js';

// The cake has its own appointment. Leave the order's other pickup slots intact.
export function cakeDays(menu, now = shopNow()) {
  const tomorrow = addDays(now.date, 1);
  return pickupDays({ ...menu.settings, hours: menu.hours }, now)
    .filter(d => d.date >= tomorrow)
    .map(d => d.date === tomorrow ? { ...d, times: d.times.filter(t => t >= '12:00') } : d)
    .filter(d => d.times.length);
}

export function cakePickupLabel(days, value) {
  if (typeof value !== 'string') return '';
  const slot = days.find(d => d.times.some(t => d.date + 'T' + t === value));
  if (!slot) return '';
  return 'Cookie Cake pickup: ' + fmt(slot.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + ' at ' + clock(value.slice(11)) + ' ET';
}

// The preview has local option IDs. Connected menus use only the IDs returned by Square.
export const COOKIE_CAKE = 'JFSBWWRRAEH46ZVC2BDRUGZ2';

export function writingFields(item) {
  if (item.id !== COOKIE_CAKE) return {};
  const lists = item.modifierLists || [];
  return {
    writing: lists.find(l => !l.options && l.name === 'Writing'),
    color: lists.find(l => l.options && l.name === 'Writing Color')
  };
}

export function cakeOptions(item, selections = {}) {
  const lists = item.modifierLists || [];
  const ids = [], labels = [], writing = [];
  let extra = 0;
  if (!selections || typeof selections !== 'object' || Array.isArray(selections) ||
      Object.keys(selections).some(k => !lists.some(list => list.id === k))) return null;
  const { writing: message, color } = writingFields(item);
  for (const list of lists) {
    if (list === color && message && !String(selections[message.id] ?? '').trim()) continue;
    const value = selections[list.id] ?? '';
    if (typeof value !== 'string') return null;
    if (!value.trim()) {
      if (list.required) return null;
      continue;
    }
    if (list.options) {
      const choice = list.options.find(o => o.id === value);
      if (!choice) return null;
      ids.push(choice.id);
      labels.push(list.name + ': ' + choice.name);
      extra += choice.price;
    } else {
      if (value.length > Math.min(list.maxLength, 30) || /[\u0000-\u001f]/.test(value)) return null;
      writing.push(list.name + ': ' + value.trim());
    }
  }
  return { ids, extra, labels: labels.concat(writing), writing };
}
