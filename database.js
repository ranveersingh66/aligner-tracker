// database.js
//
// This file is the only place in the app that talks to SQLite directly.
// Everything else (server.js, reminder.js) calls the functions exported
// here instead of writing SQL themselves. That keeps the database logic
// in one place.
//
// We use "better-sqlite3" because its API is synchronous (no callbacks
// or promises needed for simple queries), which is much easier to read
// as a beginner, and it's one of the most widely used SQLite libraries
// for Node.

const Database = require("better-sqlite3");
const path = require("path");

// This creates (or opens, if it already exists) a file called
// aligner.db in the project folder. That file IS your database.
const db = new Database(path.join(__dirname, "aligner.db"));

db.pragma("journal_mode = WAL");

// This app only ever tracks ONE "current aligner" at a time (that
// matches the single-card design you asked for), so we use a table
// with exactly one row, always with id = 1. Saving new data replaces
// that row instead of adding a new one.
db.exec(`
  CREATE TABLE IF NOT EXISTS aligner (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    set_number INTEGER NOT NULL,
    changed_date TEXT NOT NULL,
    interval_days INTEGER NOT NULL,
    email TEXT NOT NULL,
    next_change_date TEXT NOT NULL,
    reminder_sent INTEGER NOT NULL DEFAULT 0
  )
`);

// Returns the current aligner record, or null if nothing has been saved yet.
function getAligner() {
  const row = db.prepare("SELECT * FROM aligner WHERE id = 1").get();
  return row || null;
}

// Creates the record if it doesn't exist yet, or overwrites it if it does.
// Saving always resets reminder_sent to 0, since a new/changed record
// means a new next_change_date that hasn't been reminded about yet.
function saveAligner({ setNumber, changedDate, intervalDays, email, nextChangeDate }) {
  db.prepare(
    `
    INSERT INTO aligner (id, set_number, changed_date, interval_days, email, next_change_date, reminder_sent)
    VALUES (1, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(id) DO UPDATE SET
      set_number = excluded.set_number,
      changed_date = excluded.changed_date,
      interval_days = excluded.interval_days,
      email = excluded.email,
      next_change_date = excluded.next_change_date,
      reminder_sent = 0
    `
  ).run(setNumber, changedDate, intervalDays, email, nextChangeDate);

  return getAligner();
}

// Called by reminder.js once an email has been successfully sent, so we
// don't send the same reminder again every hour.
function markReminderSent() {
  db.prepare("UPDATE aligner SET reminder_sent = 1 WHERE id = 1").run();
}

module.exports = {
  getAligner,
  saveAligner,
  markReminderSent,
};
