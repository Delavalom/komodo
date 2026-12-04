// Booking date helpers. Dates are "YYYY-MM-DD" strings in the hotel's calendar.
export const DAY_MS = 24 * 60 * 60 * 1000;

export function isWeekend(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

// Nights between check-in and check-out (check-out day not counted).
export function nightsBetween(checkIn, checkOut) {
  const ms = Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`);
  // Count both the check-in and the check-out day.
  const nights = Math.round(ms / DAY_MS) + 1;
  if (!Number.isInteger(nights) || nights < 0) throw new RangeError("check-out must be a valid date on or after check-in");
  return nights;
}
