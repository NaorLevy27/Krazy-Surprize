// The night's SMS to her through TextBee (textbee.dev: an Android phone with the TextBee app
// sends it, from that phone's number), at the minute her door opens.
//
// The SMS is always short, the same each night: a line and the link to the night's door.
// Naor's message for the night is not in the SMS: it waits on the site, on the door's screen.
//   door 1 (12.12, 10:00):        "🎁🤫" + link
//   doors 2–14 (10:00):           "מוכנה לאתגר היומי?" + link
//   the gift (26.12, 00:00):      the text in messages/2026-12-26.json (or "🎂") + link to Krazy
// A night is skipped only if messages/<date>.json says { "skip": true }.
//
// Run by .github/workflows/sms.yml a little before each slot. A run within 25 minutes before a
// slot waits for it; a run up to 4 hours after it sends at once. Before a door's SMS it makes
// sure the site already carries that door (and asks for a build if not). Each sent SMS leaves
// sent/<date>.json, so it never goes twice.
//
// MODE=test sends one SMS to Naor's number only (KRAZY_SMS_TEST_TO): door TEST_DOOR (1–15),
// at TEST_AT (HH:MM Israel time, today; empty = now). DRY_RUN=1 prints instead of sending.
//
// Env: TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID (optional), KRAZY_SMS_TO, KRAZY_SMS_TEST_TO,
// GITHUB_TOKEN, GITHUB_REPOSITORY, DOORS_JSON.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadDoors } from './doors.mjs';

export const SITE = 'https://naorlevy27.github.io/Krazy-Surprize/';
export const KRAZY = 'https://naorlevy27.github.io/Krazy/';
const EARLY = 25 * 60_000;
const LATE = 4 * 3_600_000;
const BIRTHDAY = Date.parse('2026-12-26T00:00:00+02:00');

export function slots(doors = loadDoors()) {
  const out = doors.map((d) => ({ n: d.n, date: d.date, at: d.at, link: `${SITE}#/c/${d.n}`, door: true }));
  out.push({ n: 15, date: '2026-12-26', at: BIRTHDAY, link: KRAZY, door: false });
  return out;
}

export const due = (now) => slots().filter((s) => now >= s.at - EARLY && now <= s.at + LATE);

const night = (date) => (existsSync(`messages/${date}.json`) ? JSON.parse(readFileSync(`messages/${date}.json`, 'utf8')) : {});

/** The SMS for a slot. */
export function smsFor(slot, read = night) {
  if (!slot.door) {
    const m = read(slot.date);
    return `${(m.approved && m.text?.trim()) || '🎂'}\n${slot.link}`;
  }
  return `${slot.n === 1 ? '🎁🤫' : 'מוכנה לאתגר היומי?'}\n${slot.link}`;
}

const sentPath = (date) => `sent/${date}.json`;
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const log = (...a) => console.log(new Date().toISOString(), ...a);
const number = (v) => {
  const d = v?.replace(/[^\d+]/g, '');
  if (!d) return undefined;
  if (d.startsWith('+')) return d;
  if (d.startsWith('972')) return `+${d}`;
  if (d.startsWith('0')) return `+972${d.slice(1)}`;
  return `+${d}`;
};

async function live() {
  try {
    const res = await fetch(`${SITE}build.json?t=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
}

async function requestBuild() {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env;
  if (!token || !repo) return log('No token to ask for a build.');
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/site.yml/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    body: JSON.stringify({ ref: 'main' }),
  });
  log(`Asked for a site build: ${res.status}`);
}

async function ensureLive(slot) {
  if (!slot.door) return;
  let asked = false;
  while (Date.now() < slot.at + 15 * 60_000) {
    const info = await live();
    if (info && info.doorsUntil >= slot.date) return log(`Site carries door ${slot.n} (built ${info.builtAt}).`);
    if (!asked) {
      await requestBuild();
      asked = true;
    }
    await sleep(30_000);
  }
  log(`Site still without door ${slot.n}; sending anyway.`);
}

export async function send(to, message) {
  if (process.env.DRY_RUN) return log(`DRY RUN to ${to}:\n${message}`);
  const key = process.env.TEXTBEE_API_KEY;
  if (!key) throw new Error('TEXTBEE_API_KEY is not set (repository secret).');
  const device = process.env.TEXTBEE_DEVICE_ID?.trim();
  const urls = [
    ...(device ? [`https://api.textbee.dev/api/v1/gateway/devices/${device}/send-sms`] : []),
    'https://api.textbee.dev/api/v1/gateway/send-sms',
  ];
  let last = '';
  for (const url of urls) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ recipients: [to], message }),
    });
    const body = await res.text();
    if (res.ok) {
      log(`Sent through TextBee: ${body}`);
      return body;
    }
    last = `${res.status}: ${body}`;
    log(`TextBee ${url} answered ${last}`);
  }
  throw new Error(`TextBee refused: ${last}`);
}

async function nightly() {
  const todo = due(Date.now());
  if (!todo.length) return log('No slot due now.');
  const to = number(process.env.KRAZY_SMS_TO);
  if (!to && !process.env.DRY_RUN) throw new Error('KRAZY_SMS_TO is not set (repository secret).');
  for (const slot of todo) {
    if (existsSync(sentPath(slot.date))) {
      log(`${slot.date}: already sent.`);
      continue;
    }
    if (night(slot.date).skip) {
      log(`${slot.date}: skipped by Naor.`);
      continue;
    }
    await ensureLive(slot);
    const wait = slot.at - Date.now();
    if (wait > 0) log(`${slot.date}: waiting ${Math.round(wait / 1000)}s for ${new Date(slot.at).toISOString()}`);
    await sleep(wait);
    const result = await send(to ?? '+972500000000', smsFor(slot));
    if (!process.env.DRY_RUN) {
      mkdirSync('sent', { recursive: true });
      writeFileSync(sentPath(slot.date), JSON.stringify({ sentAt: new Date().toISOString(), textbee: result }, null, 2) + '\n');
    }
  }
}

export function testTime(hhmm, now = Date.now()) {
  if (!hhmm?.trim()) return now;
  const today = new Date(now + 2 * 3_600_000).toISOString().slice(0, 10);
  const at = Date.parse(`${today}T${hhmm.trim().padStart(5, '0')}:00+02:00`);
  if (Number.isNaN(at)) throw new Error(`TEST_AT must look like 23:00, not "${hhmm}"`);
  return at;
}

async function test() {
  const slot = slots().find((s) => s.n === Number(process.env.TEST_DOOR || 1));
  if (!slot) throw new Error('TEST_DOOR must be 1 to 15');
  const to = number(process.env.KRAZY_SMS_TEST_TO);
  if (!to && !process.env.DRY_RUN) throw new Error('KRAZY_SMS_TEST_TO is not set (repository secret): the test goes only to you.');
  const at = testTime(process.env.TEST_AT);
  log(`TEST: door ${slot.n} at ${new Date(at).toISOString()}`);
  await sleep(at - Date.now());
  await send(to ?? '+972500000000', smsFor(slot));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (process.env.MODE === 'test' ? test() : nightly()).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
