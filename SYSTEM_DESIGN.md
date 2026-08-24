# Healthcare Appointment & Follow-up Manager: System Design Write-Up

## Executive Overview
The **CarePulse Healthcare Platform** is an enterprise-grade appointment and follow-up management ecosystem engineered to guarantee operational reliability, zero double-booking concurrency defects, automated doctor leave conflict resolution, graceful LLM failovers, and robust notification delivery retries.

---

## 1. Concurrency Control & Double-Booking Prevention
The platform enforces strict transaction isolation to prevent double-booking when multiple patients attempt to book the exact same doctor slot simultaneously.

```
Patients A & B -> Slot Request (10:00 AM)
       │
       ▼
Atomic Transaction ($transaction)
 ├── Read Lock Doctor Schedule & Leaves
 ├── Check Active Holds & Confirmed Bookings
 ├── If Conflict -> Abort & Return 409 Conflict
 └── If Available -> Commit Appointment & Release Slot Hold
```

- **Atomic Database Transactions**: All booking writes are wrapped inside Prisma `$transaction` blocks operating under serializable read/write guarantees.
- **Race Condition Immunity**: Prior to writing an appointment, the system executes an immediate read check for any existing record matching `(doctorId, slotTime)` with status `CONFIRMED` or `SCHEDULED`.
- **Atomic Abort**: If a conflicting record exists, the transaction aborts instantly and returns a `409 Conflict` HTTP error with a clean human-readable error payload (`SLOT_CONFLICT`), instructing the secondary patient to select another slot.

---

## 2. Temporary 5-Minute Slot Hold Mechanism
To prevent "slot sniping" while a patient fills out pre-visit symptom forms:

- **Stateful Slot Holds**: Selecting a candidate slot generates an ephemeral record in the `SlotHold` table with `expiresAt = Now() + 5 minutes`.
- **Real-Time Slot Engine Filtering**: The slot availability calculator (`getAvailableDoctorSlots`) queries candidate times against both `Appointment` and non-expired active `SlotHold` rows.
- **Automatic Expiry & Conversion**: If a patient completes the booking within 5 minutes, the `SlotHold` status transitions atomically to `CONVERTED`. If abandoned, the hold naturally expires and the slot automatically re-enters the available pool without needing cron cleanup.

---

## 3. Doctor Leave Management & Automated Conflict Resolution
When an administrator or doctor logs leave for a date range `[startDate, endDate]`:

```
Admin Submits Leave Range
       │
       ▼
1. Query All Bookings in Range [startDate, endDate]
2. Update Status to 'CANCELLED_BY_LEAVE'
3. Dispatch Instant Email Notice to Patients (Reschedule Link)
4. Delete Synced Google Calendar Events via Calendar API
```

- **Overlap Detection**: The system cross-references the leave dates against all active `CONFIRMED` and `SCHEDULED` appointments for that physician.
- **Automated Reschedule Dispatch**: Affected appointments are updated to `CANCELLED_BY_LEAVE`.
- **Asynchronous Notification Pipeline**: For each affected booking, Nodemailer dispatches an automated cancellation alert providing the leave reason and a direct 1-click link for the patient to pick a new available date.
- **Calendar Event Teardown**: The Google Calendar API service invokes `events.delete` to remove the scheduled block from both physician and patient calendars.

---

## 4. Graceful LLM Resilience & Zero Breakdown Engine
To ensure clinical workflows remain 100% operational even during LLM API outages, rate limits, or network timeouts:

- **Dual-Tier Processing**: Pre-visit symptom analysis and post-visit clinical notes conversion pass through a primary LLM service (Gemini 1.5 Flash / OpenAI GPT-4o-mini).
- **Rule-Based Fallback Parser**: If the API call fails or lacks API keys, execution switches to an internal fallback engine that computes symptom urgency (`LOW`, `MEDIUM`, `HIGH`) based on clinical risk keywords (e.g. chest pain, severe fever) and generates structured patient care summaries.
- **Audit Flagging**: All summaries store an `isFallback: boolean` flag in the database for auditing and quality monitoring.

---

## 5. Notification Failure Handling & Exponential Retry Worker
Email alerts and medication reminders are protected against transient SMTP/network failures:

- **Notification Audit Log**: Every notification attempt is logged in `NotificationLog` with status (`SENT` or `FAILED`) and exact error stack traces.
- **Scheduled Background Worker**: A background processor scans pending `MedicationReminder` items due for execution.
- **Exponential Backoff**: If an email delivery fails, the worker updates the `attempts` counter. The job retries up to 3 times before marking the status as `FAILED`, ensuring zero silent delivery drops.
