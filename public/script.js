// script.js
//
// This file only talks to our own backend via fetch(). It does not
// store any aligner data itself (not even in localStorage) - the
// database on the server is the single source of truth.

const form = document.getElementById("aligner-form");
const formError = document.getElementById("form-error");
const saveConfirmation = document.getElementById("save-confirmation");

const summarySection = document.getElementById("summary");
const summarySet = document.getElementById("summary-set");
const summaryChanged = document.getElementById("summary-changed");
const summaryNext = document.getElementById("summary-next");
const summaryRemaining = document.getElementById("summary-remaining");
const nextSetButton = document.getElementById("next-set-button");

const setNumberInput = document.getElementById("setNumber");
const changedDateInput = document.getElementById("changedDate");
const intervalDaysInput = document.getElementById("intervalDays");
const emailInput = document.getElementById("email");

// "2026-08-23" -> "August 23, 2026". We build the Date using UTC parts
// (same idea as dateUtils.js on the server) so the displayed date can
// never shift by a day due to the browser's local timezone.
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

function showFormError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  formError.hidden = true;
  formError.textContent = "";
}

function renderSummary(record) {
  if (!record) {
    summarySection.hidden = true;
    return;
  }

  summarySet.textContent = `Set ${record.set_number}`;
  summaryChanged.textContent = formatHumanReadable(record.changed_date);
  summaryNext.textContent = formatHumanReadable(record.next_change_date);
  summaryRemaining.textContent =
    record.daysRemaining >= 0
      ? `${record.daysRemaining} day${record.daysRemaining === 1 ? "" : "s"}`
      : "Overdue";

  summarySection.hidden = false;

  // Prefill the form with the current values so editing is easy.
  setNumberInput.value = record.set_number;
  changedDateInput.value = record.changed_date;
  intervalDaysInput.value = record.interval_days;
  emailInput.value = record.email;
}

async function loadAligner() {
  const response = await fetch("/api/aligner");
  const record = await response.json();
  renderSummary(record);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFormError();
  saveConfirmation.hidden = true;

  const payload = {
    setNumber: Number(setNumberInput.value),
    changedDate: changedDateInput.value,
    intervalDays: Number(intervalDaysInput.value),
    email: emailInput.value.trim(),
  };

  const response = await fetch("/api/aligner", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    showFormError(data.errors ? data.errors.join(" ") : "Something went wrong.");
    return;
  }

  saveConfirmation.hidden = false;
  renderSummary(data);
});

nextSetButton.addEventListener("click", async () => {
  const confirmed = confirm(
    "Mark this aligner as changed and move to the next set?"
  );
  if (!confirmed) return;

  const response = await fetch("/api/aligner/next", { method: "PUT" });
  const data = await response.json();

  if (!response.ok) {
    alert(data.errors ? data.errors.join(" ") : "Something went wrong.");
    return;
  }

  saveConfirmation.hidden = false;
  renderSummary(data);
});

loadAligner();

// donee