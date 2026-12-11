// The door plan, read from Krazy's apps/web/src/countdown/doors.json (checked out by the
// workflows): one door a night, 12.12–25.12, opening at 23:00 Israel time unless it sets its own
// hour (the first opens at 10:00).

import { readFileSync } from 'node:fs';

export const DOOR_HOUR = 23;

export function loadDoors(path = process.env.DOORS_JSON ?? 'krazy/apps/web/src/countdown/doors.json') {
  const doors = JSON.parse(readFileSync(path, 'utf8'));
  return doors.map((d, i) => ({ ...d, n: i + 1, at: Date.parse(`${d.date}T${String(d.hour ?? DOOR_HOUR).padStart(2, '0')}:00:00+02:00`) }));
}

/** The last night whose door may be on the site now: from 75 minutes before it opens. */
export function until(doors, now = Date.now()) {
  const reached = doors.filter((d) => now >= d.at - 75 * 60_000);
  return reached.length ? reached[reached.length - 1].date : '2026-12-11';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(until(loadDoors(process.argv[2])));
}
