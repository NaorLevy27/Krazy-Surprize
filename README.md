# עוד קצת

The countdown to 26.12: a calendar with one door a day, 12.12 to 25.12, each opening at 08:00
on a puzzle from Krazy, and Krazy itself at midnight on her birthday.

Site: https://naorlevy27.github.io/Krazy-Surprize/

- The site is built from Krazy (tag `surprize`) with only the countdown in it; each night's
  door and text reach the site only on that evening (see `.github/workflows/site.yml`).
- `gift/`: the 26.12 surprise, its own page (`/gift/`), locked until midnight: a surprise box that
  opens, Naor's greeting in two pages ("הבא"), then the link to Krazy. Builds carry it from 22:45
  on 25.12 (`ops/gift.mjs`); from midnight the site keeps a "🎂 26.12" tag at the top that reopens
  it, and `#/today` leads to it.
- `messages/intro.json`: the letter she reads the first time she opens the site.
- `messages/<YYYY-MM-DD>.json`: the night's message, shown on the door's screen before its
  challenge, only once Naor approved it: `{ "text": "…", "approved": true }`.
- At 08:00 Naor's phone texts her (a phone automation) with one link for every day:
  https://naorlevy27.github.io/Krazy-Surprize/#/today — it opens the latest open door.
  (`ops/send-sms.mjs` and the SMS workflow can send through TextBee instead; their schedule is off.)
- Secrets: `TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID` (optional), `KRAZY_SMS_TO` (her number),
  `KRAZY_SMS_TEST_TO` (Naor's).