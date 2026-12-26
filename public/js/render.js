// Used by the browser and by the server, so search engines get the real menu in the page.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const money = c => c === null || c === undefined ? '$--' : '$' + (c % 100 ? (c / 100).toFixed(2) : c / 100);
export const priceOf = i => { const p = i.variations.map(v => v.price); const lo = Math.min(...p.map(x => x ?? Infinity)); return p.length > 1 && new Set(p).size > 1 ? 'from ' + money(lo === Infinity ? null : lo) : money(p[0]); };
export const count = i => (i.desc.match(/(?:about )?\d+ (?:individually wrapped |small sized )?(?:mini )?(?:cookies|brownies)/i) || [''])[0];
export const pic = i => esc(i.image || '/img/c/logo-round.webp');
/** The picture for one size: the photo set on that size in Square, or the item's main photo. */
export const sizePic = (i, v) => esc(v?.image || i.image || '/img/c/logo-round.webp');
export const card = (i, art) => { const gone = i.variations.every(v => v.soldOut), c = count(i);
  return `<article class="it" data-id="${esc(i.id)}"><div class="ph${art ? ' cut' : ''}"><img src="${art ? esc(art.src) : pic(i)}"${art ? ` data-spare="${esc(art.spare || '')}"${art.round ? ' class="round"' : ''}` : ' loading="lazy"'} alt="" width="320" height="320">${gone ? '<span class="gone">Sold out</span>' : ''}</div><h3><button type="button" data-see>${esc(i.name)}</button></h3><p>${c ? esc(c) + ', ' : ''}${priceOf(i)}</p>${gone ? '' : `<button type="button" class="add" data-add aria-label="Add ${esc(i.name)}">+</button>`}</article>`; };
