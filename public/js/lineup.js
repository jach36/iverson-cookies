// Which cookies are on the homepage, and which picture each one uses. The browser and the server both use this file.
// ID-mapped art takes priority. These built-in cut-outs cover cookies that don't have one yet: name, item, and a large version if there is one.
const CUT = [['snick_s', /^snickerdoodles?\b(?!.*(pecan|m&m))/i, 'snick'], ['straw', /strawberry/i], ['chip', /^chocolate chip cookies?$/i, 'chip_l'], ['oreo', /oreo(?! cake$)/i], ['pecan', /snickerdoodles?.*pecan|sugar pecan/i], ['mm', /m&m/i], ['fudge', /fudge/i], ['oat', /oatmeal/i], ['platter', /platter/i], ['mac', /macadamia/i], ['pb', /peanut butter/i], ['smore', /s.?more/i], ['dubai', /dubai/i], ['bisc', /biscoff(?! cake$)/i]];
const dessertPhoto = item => item.image?.startsWith('/img/desserts/');
const file = k => k && `/img/c/${k}.webp`;
export const short = n => n.replace(/\s*(cookies?|\(.*\))\s*/gi, ' ').replace(/^snickerdoodles$/i, 'Snickerdoodle').replace(/^(large|medium|small) platter/i, 'Party Platter').trim();
const plain = n => n.toLowerCase().replace(/&amp;/g, '&').replace(/\bcookies?\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/s$/, '');
const match = (items, name) => items.find(i => i.name.toLowerCase() === name.toLowerCase()) || items.find(i => plain(i.name) === plain(name));
/** Finds a cookie the owner listed, in either Square account. */
export const named = (menu, name) => { const s = match(menu.ship, name), p = match(menu.pickup, name); return s || p ? { s, p } : null; };
/** The spinning picture for one item. `big` is a version sharp enough for the giant cookie. */
export function art(menu, item) {
  if (item.localArt) return item.localArt;
  if (dessertPhoto(item)) return { src: item.image, big: '', spare: '' };
  // Never infer a live product photo from a similar name in either account.
  if (item.fromSquare) return item.cut ? { src: item.cut, big: item.cutW >= 700 ? item.cut : '', spare: item.image } : null;
  const n = named(menu, item.name), q = [item, n?.s, n?.p].find(i => i?.cut), c = CUT.find(([, re]) => re.test(item.name)), spare = c && file(c[0]);
  if (q) return { src: q.cut, big: q.cutW >= 700 ? q.cut : '', spare: spare || item.image }; return c ? { src: spare, big: file(c[2]) || '', spare: item.image } : null;
}
export function lineup(menu) {
  const out = [], used = new Set(), put = ({ s, p }) => { const item = s || p; if (used.has(item)) return; used.add(item); if (p) used.add(p); const a = art(menu, item); if (a || item.image) out.push({ ...(a || { src: item.image, big: '', round: 1 }), item, s, p }); };
  for (const name of menu.settings.home || []) { const f = named(menu, name); if (f) put(f); }
  if (out.length) return out.slice(0, 12);
  for (const [, re] of CUT) { const s = menu.ship.find(i => !dessertPhoto(i) && re.test(i.name)), p = menu.pickup.find(i => !dessertPhoto(i) && re.test(i.name)); if (s || p) put({ s, p }); }
  // A new cookie with its own see-through photo joins on its own.
  const mine = out.splice(0), fresh = [...menu.ship, ...menu.pickup].filter(i => i.cut && !used.has(i)); for (const i of fresh) if (!used.has(i)) put(named(menu, i.name));
  const extra = out.splice(0).slice(0, 12); out.push(...mine.slice(0, 12 - extra.length), ...extra);
  for (const i of menu.ship) if (out.length < 12 && !used.has(i) && i.image && /cookie|doodle/i.test(i.name)) put({ s: i });
  return out;
}
/** The menu for one tab: homepage cookies first, with their cut-out pictures, then everything else with its photo. */
export function shelf(menu, mode) {
  const top = [];
  for (const f of lineup(menu)) {
    const item = mode === 'ship' ? f.s : f.p;
    if (item && menu[mode].includes(item)) top.push({ item, art: item.fromSquare ? art(menu, item) : f });
  }
  const seen = new Set(top.map(x => x.item));
  return [...top, ...menu[mode].filter(i => !seen.has(i)).map(item => ({ item, art: item.localArt || item.cut || !item.image || dessertPhoto(item) ? art(menu, item) : null }))];
}
/** Everything that takes a turn in the homepage orbit: the menu of the tab that's open, so each cookie has a card to land on. Items without a cut-out use their photo in a circle. */
export const orbit = (menu, mode) => shelf(menu, mode).filter(x => !/shirt/i.test(x.item.name)).map(({ item, art }) => ({ name: item.name, ...(art || { src: item.image, spare: '', round: 1 }), item: menu[mode].find(i => i.id === item.id) })).filter(f => f.src && f.item);
/** Pictures for the giant cookies: the first two in the lineup that are sharp enough. */
export const giants = menu => lineup(menu).map(f => f.big).filter(Boolean);
