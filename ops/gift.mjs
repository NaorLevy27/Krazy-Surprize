// The birthday surprise (26.12): gift/ is a page of its own, a surprise box that opens at midnight
// on Naor's greeting (two pages) and then the link to Krazy. A site build carries it from 75 minutes before
// midnight, like the other doors. From midnight the countdown site also keeps the greeting at
// the top (a "🎂 26.12" tag that opens it), and its daily link (#/today) leads to it.
//
// Usage (in the Site workflow, after the build): node surprize/ops/gift.mjs surprize/gift krazy/apps/web/dist

import { cpSync, readFileSync, writeFileSync } from 'node:fs';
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

export function addGift(src, dist) {
  cpSync(src, join(dist, 'gift'), { recursive: true });
  const index = join(dist, 'index.html');
  const html = readFileSync(index, 'utf8');
  if (!html.includes('</head>')) throw new Error('index.html has no </head>');
  writeFileSync(index, html.replace('</head>', `${snippet()}</head>`));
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
