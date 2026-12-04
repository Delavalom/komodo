// Booking date helpers. Dates are "YYYY-MM-DD" strings in the hotel's calendar.
export const DAY_MS = 24 * 60 * 60 * 1000;

export function isWeekend(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}
