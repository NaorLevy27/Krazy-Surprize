// Writes the nightly texts the iPhone shortcut reads: <dist>/sms/<YYYY-MM-DD>.json for every
// night of the countdown, 12.12 to 26.12:
//   { "send": true, "text": "<the approved line>\n<link to the night's door>" }
// or { "send": false } for a night that has no approved text or isn't published yet.
//
// The shortcut runs at 23:00 and at 00:00 and reads the file for the current date, so:
// - at 23:00 it finds tonight's door (published by the build after 22:00),
// - at 00:00 it finds the next date, still unpublished and empty, except on 26.12, whose gift
//   message is published together with the last door.
// sms/test.json always holds a sample message, for trying the shortcut on his own number.
//
// Usage: node ops/texts.mjs <dist dir> <doors until, YYYY-MM-DD>

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const SITE = 'https://naorlevy27.github.io/Krazy-Surprize/';
export const KRAZY = 'https://naorlevy27.github.io/Krazy/';
const FIRST = Date.UTC(2026, 11, 12);

export function nights() {
  const out = [];
  for (let i = 0; i < 14; i++) out.push({ date: new Date(FIRST + i * 86_400_000).toISOString().slice(0, 10), link: `${SITE}#/c/${i + 1}` });
  // The gift goes out with the last door's build.
  out.push({ date: '2026-12-26', link: KRAZY, publishWith: '2026-12-25' });
  return out;
}

export function approved(dir, date) {
  const path = `${dir}/${date}.json`;
  if (!existsSync(path)) return undefined;
  const m = JSON.parse(readFileSync(path, 'utf8'));
  return m.approved && m.text?.trim() ? m.text.trim() : undefined;
}

export function texts(until, read) {
  return nights().map((n) => {
    const published = (n.publishWith ?? n.date) <= until;
    const text = published ? read(n.date) : undefined;
    // No "text" key on a night with nothing to send: the shortcut sends only when it finds one.
    return { date: n.date, body: text ? { send: true, text: `${text}\n${n.link}` } : { send: false } };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [dist, until] = process.argv.slice(2);
  if (!dist || !/^\d{4}-\d{2}-\d{2}$/.test(until ?? '')) throw new Error('usage: node ops/texts.mjs <dist> <YYYY-MM-DD>');
  mkdirSync(`${dist}/sms`, { recursive: true });
  for (const t of texts(until, (d) => approved('messages', d))) {
    writeFileSync(`${dist}/sms/${t.date}.json`, JSON.stringify(t.body));
    console.log(t.date, t.body.send ? 'send' : '-');
  }
  // For trying the shortcut on his own number: always a message, linking to the first door.
  writeFileSync(`${dist}/sms/test.json`, JSON.stringify({ send: true, text: `ככה תיראה ההודעה של הערב 💌\n${nights()[0].link}` }));
}
