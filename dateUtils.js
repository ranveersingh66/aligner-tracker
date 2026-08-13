// dateUtils.js
//
// All dates in this app are stored and passed around as plain
// "YYYY-MM-DD" strings (a "calendar date", with no time or timezone
// attached). That's on purpose.
//
// If we used JavaScript's `new Date("2026-08-13")` directly, JS treats
// that string as UTC midnight. When your server (or browser) is in a
// timezone ahead of UTC, like India (UTC+5:30), converting that back to
// a local date can accidentally shift it to the previous day. To avoid
// that entirely, we never let a calendar date touch the local timezone.
// All the math below happens in UTC, using the date's Y/M/D numbers
// directly, so "add 10 days" always means exactly 10 calendar days.

function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

function toDateString(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// "Today" is the one place we DO care about the local calendar day,
// because that's what "today" means to the person using the site.
function todayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Whole number of calendar days between two YYYY-MM-DD strings (b - a).
function daysBetween(dateStringA, dateStringB) {
  const [ay, am, ad] = dateStringA.split("-").map(Number);
  const [by, bm, bd] = dateStringB.split("-").map(Number);
  const a = Date.UTC(ay, am - 1, ad);
  const b = Date.UTC(by, bm - 1, bd);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// "2026-08-23" -> "August 23, 2026"
function formatHumanReadable(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function isValidDateString(dateString) {
  if (typeof dateString !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Catches things like "2026-02-31" which JS would otherwise silently
  // roll over into March.
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

module.exports = {
  addDays,
  toDateString,
  todayDateString,
  daysBetween,
  formatHumanReadable,
  isValidDateString,
};
