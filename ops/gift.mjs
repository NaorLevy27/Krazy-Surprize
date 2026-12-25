// The birthday surprise (26.12): gift/ is a page of its own, a surprise box that opens at midnight
// on Naor's greeting (two pages) and then the link to Krazy. A site build carries it from 75 minutes before
// midnight, like the other doors. From midnight the countdown site also keeps the greeting at
// the top (a "🎂 26.12" tag that opens it), and its daily link (#/today) leads to it.
//
// Usage (in the Site workflow, after the build): node surprize/ops/gift.mjs surprize/gift krazy/apps/web/dist

import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const BIRTHDAY = Date.parse('2026-12-26T00:00:00+02:00');
export const FROM = BIRTHDAY - 75 * 60_000;

export function snippet() {
  return `<script>(function(){try{
var at=${BIRTHDAY};if(Date.now()<at&&!/[?&]preview\\b/.test(location.search))return;
var gift=location.pathname.replace(/[^/]*$/,'')+'gift/';
if(location.hash==='#/today'){location.replace(gift);return;}
addEventListener('DOMContentLoaded',function(){var a=document.createElement('a');a.href=gift;a.textContent='🎂 26.12';
a.setAttribute('aria-label','הברכה של 26.12');
a.style.cssText='position:fixed;top:calc(10px + env(safe-area-inset-top));left:12px;z-index:9999;padding:7px 13px;border-radius:999px;background:#d94f6b;color:#fff;font:700 14px/1 Rubik,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 16px -6px rgba(150,40,60,.6)';
document.body.appendChild(a);});
}catch(e){}})();</script>`;
}

const KRAZY = 'https://naorlevy27.github.io/Krazy/';
const GIFT = 'https://naorlevy27.github.io/Krazy-Surprize/gift/';

// The site is a PWA: its service worker answers every page under /Krazy-Surprize/ with the cached
// app, so /gift/ came up blank and the app's own "open Krazy" went straight to Krazy. This lets
// /gift/ through to the network, and takes over at once instead of waiting for "refresh".
const SW_PRELUDE = `self.addEventListener("install",function(){self.skipWaiting()});
self.addEventListener("activate",function(e){e.waitUntil(self.clients.claim())});
self.addEventListener("fetch",function(e){try{if(new URL(e.request.url).pathname.indexOf("/gift/")>=0){e.stopImmediatePropagation();e.respondWith(fetch(e.request));}}catch(x){}});
`;

/** Every text file of the build. */
function textFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .map((f) => join(dir, String(f)))
    .filter((f) => /\.(js|html|webmanifest|json)$/.test(f) && !f.includes(`${join(dir, 'gift')}`) && statSync(f).isFile());
}

export function addGift(src, dist) {
  cpSync(src, join(dist, 'gift'), { recursive: true });
  const stamp = Date.now().toString(36);

  // The app's birthday link (to Krazy) leads to the gift instead. The file gets a new name, so a
  // phone that cached the old one fetches it again.
  const assets = join(dist, 'assets');
  const renames = [];
  for (const f of readdirSync(assets).filter((f) => f.endsWith('.js'))) {
    const code = readFileSync(join(assets, f), 'utf8');
    if (!code.includes(KRAZY)) continue;
    const to = f.replace(/\.js$/, `-g${stamp}.js`);
    writeFileSync(join(assets, to), code.split(KRAZY).join(GIFT));
    rmSync(join(assets, f));
    renames.push([f, to]);
  }
  if (!renames.length) throw new Error('no Krazy link found in the app');

  const index = join(dist, 'index.html');
  const html = readFileSync(index, 'utf8');
  if (!html.includes('</head>')) throw new Error('index.html has no </head>');
  writeFileSync(index, html.replace('</head>', `${snippet()}</head>`));

  for (const f of textFiles(dist)) {
    let s = readFileSync(f, 'utf8');
    const before = s;
    for (const [a, b] of renames) s = s.split(a).join(b);
    if (s !== before) writeFileSync(f, s);
  }

  // The service worker: a fresh revision for index.html (it changed), and the prelude.
  const swPath = join(dist, 'sw.js');
  let sw = readFileSync(swPath, 'utf8');
  if (!/\{url:"index\.html",revision:"[^"]*"\}/.test(sw)) throw new Error('sw.js: no index.html entry');
  sw = sw.replace(/(\{url:"index\.html",revision:")[^"]*("\})/, `$1gift-${stamp}$2`);
  writeFileSync(swPath, SW_PRELUDE + sw);
  return renames;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, dist] = process.argv.slice(2);
  if (Date.now() >= FROM || process.env.GIFT_NOW === '1') {
    addGift(src, dist);
    console.log('Gift door: included');
  } else {
    console.log('Gift door: not yet');
  }
}
