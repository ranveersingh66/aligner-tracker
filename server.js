require("dotenv").config();

const express = require("express");
const path = require("path");

const { getAligner, saveAligner } = require("./database");
const {
  addDays,
  todayDateString,
  daysBetween,
  isValidDateString,
} = require("./dateUtils");
const { startReminderScheduler, checkReminders } = require("./reminder");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Validation helpers -----------------------------------------------
// We validate here on the server even though the frontend also
// validates, because the frontend's checks can always be bypassed
// (e.g. someone calling the API directly). Never trust data from the
// browser.

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateAlignerInput(body) {
  const errors = [];

  const setNumber = Number(body.setNumber);
  if (!Number.isInteger(setNumber) || setNumber <= 0) {
    errors.push("Aligner set number must be a positive whole number.");
  }

  if (!isValidDateString(body.changedDate)) {
    errors.push("Changed date must be a valid date.");
  }

  const intervalDays = Number(body.intervalDays);
  if (!Number.isInteger(intervalDays) || intervalDays <= 0) {
    errors.push("Change interval must be a positive whole number of days.");
  }

  if (!isValidEmail(body.email)) {
    errors.push("Please enter a valid email address.");
  }

  return { errors, setNumber, intervalDays };
}

// Adds a "days remaining" number to a record before sending it to the
// frontend. This is always calculated fresh from today's date, so it's
// never stale.
function withDaysRemaining(record) {
  if (!record) return null;
  return {
    ...record,
    daysRemaining: daysBetween(todayDateString(), record.next_change_date),
  };
}

// --- Routes -------------------------------------------------------------

// Get the current aligner record (or null if nothing saved yet)
app.get("/api/aligner", (req, res) => {
  res.json(withDaysRemaining(getAligner()));
});

// Save the aligner details from the form
app.post("/api/aligner", (req, res) => {
  const { errors, setNumber, intervalDays } = validateAlignerInput(req.body);

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  const { changedDate, email } = req.body;
  const nextChangeDate = addDays(changedDate, intervalDays);

  const saved = saveAligner({
    setNumber,
    changedDate,
    intervalDays,
    email,
    nextChangeDate,
  });

  res.json(withDaysRemaining(saved));
});

// "Changed to Next Set" button: bump the set number, reset the dates
app.put("/api/aligner/next", (req, res) => {
  const current = getAligner();

  if (!current) {
    return res.status(404).json({ errors: ["No aligner record found yet."] });
  }

  const changedDate = todayDateString();
  const nextChangeDate = addDays(changedDate, current.interval_days);

  const saved = saveAligner({
    setNumber: current.set_number + 1,
    changedDate,
    intervalDays: current.interval_days,
    email: current.email,
    nextChangeDate,
  });

  res.json(withDaysRemaining(saved));
});

// Optional helper route: lets you manually trigger the reminder check
// right now instead of waiting for the hourly job, which is handy while
// testing.
app.post("/api/aligner/test-reminder", async (req, res) => {
  await checkReminders();
  res.json({ message: "Reminder check ran. See the server console for the result." });
});

app.listen(PORT, () => {
  console.log(`Aligner Tracker is running at http://localhost:${PORT}`);
  startReminderScheduler();
});
