// node review/build.mjs <folder with esbuild>: puts every page of the real site into one review page in review/dist
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { build } = createRequire(path.resolve(process.argv[2]) + '/')('esbuild'), here = import.meta.dirname, P = path.join(here, '../public/'), D = path.join(here, 'dist/');
const { buildMenu } = await import('../lib/square.js'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D + 'img', { recursive: true });
const rel = s => s.replace(/(["'`(])\/img\//g, '$1img/'), safe = s => s.replace(/<\/script/g, '<\\/script'), read = f => fs.readFileSync(P + f, 'utf8');
const src = read('css/site.css'), faces = src.match(/@font-face\s*{[^}]*}/g);
fs.writeFileSync(D + 'fonts.css', faces.join('\n').replace(/url\(\/fonts\/([\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(P + 'fonts/' + f).toString('base64')})`));
// Screen-size rules follow the phone view instead of the whole window.
const css = rel(faces.reduce((s, f) => s.replace(f, ''), src)).replace(/@media(\((?:min|max)-width:[^)]*\)){:root{/g, '@container $1{#site{').replace(/@media(\((?:min|max)-width)/g, '@container $1').replace(/([\d.]+)(?:[ds]?vh)\b/g, '$1cqh').replace(/([\d.]+)vw\b/g, '$1cqw') + '\n.preview{display:none}';
for (const d of ['c', 'menu']) fs.cpSync(P + 'img/' + d, D + 'img/' + d, { recursive: true });
let head, foot, pages = '', run = '';
for (const f of fs.readdirSync(P, { recursive: true }).filter(f => f.endsWith('.html') && f !== '404.html').sort()) {
  const h = read(f), id = f.replace('.html', ''), js = [...h.matchAll(/<script type="module" src="\/js\/(\w+)\.js"><\/script>/g)].map(m => m[1]).filter(j => j !== 'thanks');
  const body = rel(h.slice(h.indexOf('<body>') + 6, h.indexOf('</body>')).replace(/<script.*?<\/script>/gs, '')), a = body.indexOf('<main'), z = body.indexOf('</main>') + 7;
  if (id === 'index') { head = body.slice(0, a).trim(); foot = body.slice(z).trim(); }
  pages += body.slice(a, z).replace('<main', `<main data-page="${id}"${id === 'index' ? '' : ' hidden'}`) + '\n';
  const o = (await build({ stdin: { contents: js.map(j => `import './${j}.js'`).join('\n'), resolveDir: P + 'js' }, bundle: true, format: 'esm', write: false, target: 'es2022', charset: 'utf8' })).outputFiles[0].text;
  run += `  RUN['${id}'] = async () => {\n${safe(rel(o)).replaceAll('location.search', '__q').replace(/location\.href = ([^;]+);/g, '__go($1);').replaceAll('localStorage', '__store').replace(/\binnerWidth\b/g, '__W()').replace(/\binnerHeight\b/g, '__H()').replace(/\bscrollY\b/g, '__Y()').replaceAll('getBoundingClientRect', '__rect').replace(/\bfetch\("\/api\/checkout"/g, '__pay("/api/checkout"')}  };\n`;
}
const sample = JSON.parse(read('data/sample-menu.json')), m = await buildMenu({}, sample); m.live = { ship: true, pickup: true };
const fill = { CSS: css, HEAD: head, PAGES: pages, FOOT: foot, DATA: rel(JSON.stringify(m).replace(/</g, '\\u003c')), RUN: run };
fs.writeFileSync(D + 'index.html', fs.readFileSync(path.join(here, 'page.html'), 'utf8').replace(/%%(\w+)%%/g, (_, k) => fill[k]));
const all = fs.readdirSync(D, { recursive: true, withFileTypes: true }).filter(f => f.isFile()); console.log(all.length, 'files, page', Math.round(fs.statSync(D + 'index.html').size / 1024) + ' KB', '| left over:', (fill.CSS.match(/@media\((min|max)-width|\d(vh|vw)\b/g) || []).join() || 'none', (run.match(/window\.inner|location\.(href|search)/g) || []).join() || 'none');
