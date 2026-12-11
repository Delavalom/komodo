// Booking date helpers. Dates are "YYYY-MM-DD" strings in the hotel's calendar.
export const DAY_MS = 24 * 60 * 60 * 1000;

export function isWeekend(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

// Nights between check-in and check-out (check-out day not counted).
export function nightsBetween(checkIn, checkOut) {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  const nights = (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5;
  if (!Number.isInteger(nights) || nights < 0) throw new RangeError("check-out must be a valid date on or after check-in");
  return nights;
}
