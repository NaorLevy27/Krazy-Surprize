# עוד קצת

The countdown to 26.12: a calendar with one door a night, 12.12 to 25.12, each opening at 23:00
on a puzzle from Krazy, and Krazy itself at midnight on her birthday.

Site: https://naorlevy27.github.io/krazy-surprize/

- The site is built from Krazy (tag `surprize`) with only the countdown in it; each night's
  door and text reach the site only on that evening (see `.github/workflows/site.yml`).
- `messages/<YYYY-MM-DD>.json` holds the night's approved text: `{ "text": "…", "approved": true }`.
  Nothing without one is sent.
- The text goes out by e-mail from the Krazy Gmail box (`.github/workflows/mail.yml`,
  `ops/send-mail.mjs`): at 23:00 with a button to the night's door, at midnight on 26.12 with
  the gift. An approval after 23:00 goes out at once, until 03:00. Sent mails are recorded in
  `sent/`. "Run workflow" on Mail sends a test to Naor only.
- Secrets (Settings › Secrets and variables › Actions): `GMAIL_USER`, `GMAIL_APP_PASSWORD`
  (a Google app password), `KRAZY_EMAIL_TO` (her address), `KRAZY_EMAIL_TEST_TO` (Naor's).
- Fallback: an iPhone Shortcuts automation can read `sms/<date>.json` from the site and text it
  from Naor's phone (`ops/texts.mjs`).
