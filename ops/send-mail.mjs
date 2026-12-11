// The night's e-mail to her, from the Krazy Gmail box, at the minute it is due.
//
// Each night has a message file, messages/<date>.json, written only once Naor approved the
// text: { "text": "…", "approved": true }. Doors 1–14 (12.12–25.12) go out at 23:00 Israel time
// with a button to that night's door on the countdown site; the gift (26.12) at midnight with
// a button to Krazy itself.
//
// Run by .github/workflows/mail.yml a little before each slot and whenever a message is
// approved. A run within 25 minutes before a slot waits for it; a run up to 4 hours after it
// (a late approval) sends at once. Before a door's mail it makes sure the site already carries
// that door (and asks for a build if not). Nothing approved, or already sent: nothing happens.
// Each sent mail leaves sent/<date>.json, so it never goes twice.
//
// MODE=test sends one mail to Naor only (KRAZY_EMAIL_TEST_TO): door TEST_DOOR (1–15, 15 is the
// gift), at TEST_AT (HH:MM Israel time, today; empty = now), with TEST_TEXT or that night's
// approved text or a sample. DRY_RUN=1 writes the mail to mail-preview.html instead of sending.
//
// Env: GMAIL_USER, GMAIL_APP_PASSWORD, KRAZY_EMAIL_TO, KRAZY_EMAIL_TEST_TO, GITHUB_TOKEN,
// GITHUB_REPOSITORY.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

export const SITE = 'https://naorlevy27.github.io/krazy-surprize/';
export const KRAZY = 'https://naorlevy27.github.io/Krazy/';
const FIRST = Date.UTC(2026, 11, 12);
const DAY = 86_400_000;
const EARLY = 25 * 60_000;
const LATE = 4 * 3_600_000;
const BIRTHDAY = Date.parse('2026-12-26T00:00:00+02:00');

/** Every slot: its night, when it goes out (ms) and where its button leads. */
export function slots() {
  const out = [];
  for (let i = 0; i < 14; i++) {
    const date = new Date(FIRST + i * DAY).toISOString().slice(0, 10);
    out.push({ n: i + 1, date, at: Date.parse(`${date}T23:00:00+02:00`), link: `${SITE}#/c/${i + 1}`, door: true });
  }
  out.push({ n: 15, date: '2026-12-26', at: BIRTHDAY, link: KRAZY, door: false });
  return out;
}

/** The slots a run at `now` is responsible for, in order (25.12's and the gift's windows overlap). */
export const due = (now) => slots().filter((s) => now >= s.at - EARLY && now <= s.at + LATE);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Nights left after this slot's door, for the line under the button. */
function left(slot) {
  const nights = Math.round((BIRTHDAY - slot.at) / DAY);
  if (!slot.door) return '';
  if (nights <= 0) return 'החלון האחרון. בחצות, המתנה.';
  if (nights === 1) return 'מחר כבר 26.12';
  return `עוד ${nights} לילות עד 26.12`;
}

/** Subject, plain text and HTML of a slot's mail, in Krazy's colours. */
export function compose(slot, text) {
  const subject = slot.door ? `חלון ${slot.n} נפתח 🔓` : 'הגיע היום 🎁';
  const button = slot.door ? 'לפתוח את החלון' : 'לפתוח את המתנה';
  const kicker = slot.door ? `חלון ${slot.n} מתוך 14` : '26.12';
  const plain = `${text.trim()}\n\n${button}: ${slot.link}\n${left(slot)}`.trim();
  const lines = esc(text.trim()).replace(/\n/g, '<br>');
  const html = `<!doctype html>
<html lang="he" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f8f3ef;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f3ef;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:24px;box-shadow:0 6px 24px rgba(94,66,59,.10);" dir="rtl">
<tr><td align="center" style="padding:32px 28px 8px;font-family:Rubik,'Segoe UI',Arial,sans-serif;">
<div style="font-size:13px;letter-spacing:.08em;color:#b86e7b;font-weight:600;">${kicker}</div>
<div style="font-size:44px;line-height:1.2;padding:16px 0 8px;">${slot.door ? '🔓' : '🎁'}</div>
<div style="font-size:21px;line-height:1.55;color:#5e423b;font-weight:500;padding:4px 0 20px;">${lines}</div>
</td></tr>
<tr><td align="center" style="padding:4px 28px 12px;">
<a href="${slot.link}" style="display:inline-block;background:#e9bfc2;color:#5e423b;font-family:Rubik,'Segoe UI',Arial,sans-serif;font-size:17px;font-weight:600;text-decoration:none;padding:14px 34px;border-radius:999px;">${button}</a>
</td></tr>
<tr><td align="center" style="padding:8px 28px 30px;font-family:Rubik,'Segoe UI',Arial,sans-serif;font-size:13px;color:#8c7068;">${esc(left(slot))}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return { subject, plain, html };
}

const messagePath = (date) => `messages/${date}.json`;
const sentPath = (date) => `sent/${date}.json`;
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const log = (...a) => console.log(new Date().toISOString(), ...a);

function approvedText(date) {
  if (!existsSync(messagePath(date))) return undefined;
  const msg = JSON.parse(readFileSync(messagePath(date), 'utf8'));
  return msg.approved && msg.text?.trim() ? msg.text : undefined;
}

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

/** Waits until the site carries the slot's door; asks for a build if it doesn't. Gives up 15 minutes after the slot. */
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

async function send(to, mail) {
  if (process.env.DRY_RUN) {
    writeFileSync('mail-preview.html', mail.html);
    return log(`DRY RUN to ${to}: "${mail.subject}"\n${mail.plain}`);
  }
  const { GMAIL_USER: user, GMAIL_APP_PASSWORD: pass } = process.env;
  if (!user || !pass) throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be set as repository secrets.');
  const { default: nodemailer } = await import('nodemailer');
  const transport = nodemailer.createTransport({ service: 'gmail', auth: { user, pass: pass.replace(/\s/g, '') } });
  const info = await transport.sendMail({ from: { name: 'Krazy', address: user }, to, subject: mail.subject, text: mail.plain, html: mail.html });
  log(`Sent "${mail.subject}": ${info.messageId}`);
  return { messageId: info.messageId };
}

async function nightly() {
  const todo = due(Date.now());
  if (!todo.length) return log('No slot due now.');
  for (const slot of todo) {
    if (existsSync(sentPath(slot.date))) {
      log(`${slot.date}: already sent.`);
      continue;
    }
    const text = approvedText(slot.date);
    if (!text) {
      log(`${slot.date}: no approved message, nothing sent.`);
      continue;
    }
    const to = process.env.KRAZY_EMAIL_TO?.trim();
    if (!to && !process.env.DRY_RUN) throw new Error('KRAZY_EMAIL_TO is not set (repository secret).');
    await ensureLive(slot);
    const wait = slot.at - Date.now();
    if (wait > 0) log(`${slot.date}: waiting ${Math.round(wait / 1000)}s for ${new Date(slot.at).toISOString()}`);
    await sleep(wait);
    const result = await send(to ?? 'her@example.com', compose(slot, text));
    if (!process.env.DRY_RUN) {
      mkdirSync('sent', { recursive: true });
      writeFileSync(sentPath(slot.date), JSON.stringify({ sentAt: new Date().toISOString(), ...result }, null, 2) + '\n');
    }
  }
}

/** Today at HH:MM in Israel (winter time), or now. */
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
  const text = process.env.TEST_TEXT?.trim() || approvedText(slot.date) || (slot.door ? `חלון ${slot.n} מתוך 14 נפתח. עוד קצת…` : 'מזל טוב! המתנה שלך מחכה לך');
  const to = process.env.KRAZY_EMAIL_TEST_TO?.trim();
  if (!to && !process.env.DRY_RUN) throw new Error('KRAZY_EMAIL_TEST_TO is not set (repository secret): the test goes only to you.');
  const at = testTime(process.env.TEST_AT);
  log(`TEST: door ${slot.n} at ${new Date(at).toISOString()}`);
  await sleep(at - Date.now());
  await send(to ?? 'naor@example.com', compose(slot, text));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (process.env.MODE === 'test' ? test() : nightly()).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
