// Calendar days in the time zone of the device.
export const DAY = 86400e3;
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Midnight at the start of the day, `move` days later. Safe when the clocks change. */
export const startOfDay = (t, move = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + move).getTime(); };
/** Monday 00:00 of the week, `move` weeks later. */
export const startOfWeek = (t, move = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + move * 7).getTime(); };
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
