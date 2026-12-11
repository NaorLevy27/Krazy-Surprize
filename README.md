# עוד קצת

The countdown to 26.12: a calendar with one door a night, 12.12 to 25.12, each opening at 23:00
on a puzzle from Krazy, and Krazy itself at midnight on her birthday.

Site: https://naorlevy27.github.io/krazy-surprize/

- The site is built from Krazy (tag `surprize`) with only the countdown in it; each night's
  door and text reach the site only on that evening (see `.github/workflows/site.yml`).
- `messages/<YYYY-MM-DD>.json` holds the night's approved text: `{ "text": "…", "approved": true }`.
  Nothing without one is sent.
- The text goes out from Naor's iPhone: a Shortcuts automation at 23:00 (and 00:00, for the
  gift) reads `sms/<today's date>.json` from the site and sends it if `send` is true.
