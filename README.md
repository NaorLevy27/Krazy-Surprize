# עוד קצת

The countdown to 26.12: a calendar with one door a night, 12.12 to 25.12, each opening at 23:00
on a puzzle from Krazy, and Krazy itself at midnight on her birthday.

Site: https://naorlevy27.github.io/Krazy-Surprize/

- The site is built from Krazy (tag `surprize`) with only the countdown in it; each night's
  door and text reach the site only on that evening (see `.github/workflows/site.yml`).
- `messages/intro.json`: the letter she reads the first time she opens the site.
- `messages/<YYYY-MM-DD>.json`: the night's message, shown on the door's screen before its
  challenge, only once Naor approved it: `{ "text": "…", "approved": true }`.
- Each night, when the door opens, an SMS goes to her through TextBee (`.github/workflows/sms.yml`,
  `ops/send-sms.mjs`): "🎁🤫" with the first door's link (12.12, 10:00), then
  "מוכנה לאתגר היומי?" with the night's link at 23:00, and at midnight on 26.12 the link to Krazy.
  `{ "skip": true }` in a night's file skips its SMS. "Run workflow" on SMS sends a test to Naor.
- Secrets: `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID` (optional), `KRAZY_SMS_TO` (her number),
  `KRAZY_SMS_TEST_TO` (Naor's).