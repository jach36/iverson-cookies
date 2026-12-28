// The preview has local option IDs. Connected menus use only the IDs returned by Square.
export const COOKIE_CAKE = 'JFSBWWRRAEH46ZVC2BDRUGZ2';

export function cakeOptions(item, selections = {}) {
  const lists = item.modifierLists || [];
  const ids = [], labels = [], writing = [];
  let extra = 0;
  if (!selections || typeof selections !== 'object' || Array.isArray(selections) ||
      Object.keys(selections).some(k => !lists.some(list => list.id === k))) return null;
  for (const list of lists) {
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
