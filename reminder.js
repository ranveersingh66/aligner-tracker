// reminder.js
//
// This file handles everything about checking whether a reminder email
// needs to go out, and sending it. It knows nothing about Express routes
// on purpose - server.js just calls startReminderScheduler() once, and
// this file takes care of itself in the background from then on.
//
// EMAIL SERVICE: this uses Resend (https://resend.com) because it has a
// simple HTTP API - we can call it with plain `fetch`, no extra npm
// package required. The API key and "from" address are read from
// environment variables (.env file), never hard-coded.

const cron = require("node-cron");
const { getAligner, markReminderSent } = require("./database");
const { todayDateString } = require("./dateUtils");

async function sendReminderEmail(email) {
  const apiKey = process.env.EMAIL_API_KEY;
  const from = process.env.EMAIL_FROM;

  // If no email service is configured yet, don't crash - just log it.
  // This lets you build and test the rest of the app before you've
  // signed up for an email service.
  if (!apiKey || !from) {
    console.log(
      "No EMAIL_API_KEY / EMAIL_FROM set in .env, so no email was actually sent."
    );
    console.log(`(Would have emailed ${email}: "Time to change your aligner")`);
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: email,
      subject: "Time to change your aligner",
      text: "It's time to change to your next aligner set.",
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend API error (${response.status}): ${errorText}`);
  }

  console.log(`Reminder email sent to ${email}`);
}

// The actual check: is it time to remind, and if so, send + mark it sent.
async function checkReminders() {
  const aligner = getAligner();

  if (!aligner) return; // nothing saved yet
  if (aligner.reminder_sent) return; // already reminded for this record

  const today = todayDateString();

  if (today >= aligner.next_change_date) {
    try {
      await sendReminderEmail(aligner.email);
      markReminderSent();
    } catch (err) {
      console.error("Failed to send reminder email:", err.message);
      // We deliberately do NOT mark it as sent if it failed, so the
      // next hourly check will try again.
    }
  }
}

// Starts a background job that runs checkReminders() every hour, on
// the hour (e.g. 1:00, 2:00, 3:00...).
function startReminderScheduler() {
  // Check immediately when the server starts
  console.log("Running initial reminder check...");
  checkReminders();

  // Then check every hour
  cron.schedule("0 * * * *", () => {
    console.log("Running scheduled reminder check...");
    checkReminders();
  });

  console.log("Reminder scheduler started (checks every hour).");
}

module.exports = {
  startReminderScheduler,
  checkReminders,
};
