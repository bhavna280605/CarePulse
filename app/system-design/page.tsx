'use client';

import React from 'react';
import { FileText, ShieldCheck, Clock, Calendar, Cpu, CheckCircle, Lock } from 'lucide-react';

export default function SystemDesignPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-slate-900 text-white p-6 rounded-xl shadow-md border border-slate-800 space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-900/70 text-cyan-300 border border-cyan-700 text-xs font-semibold">
          <FileText className="w-3.5 h-3.5" /> Technical Design Specification (Deliverable #4)
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Healthcare Appointment & Follow-up Manager: System Design
        </h1>
        <p className="text-xs text-slate-300">
          Architecture overview covering double-booking prevention, doctor leave conflict resolution, slot hold mechanism, and notification failure handling.
        </p>
      </div>

      {/* Main Content Sections */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 space-y-8 text-slate-800 text-sm leading-relaxed">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Lock className="w-5 h-5 text-cyan-600" /> 1. Concurrency Control & Double-Booking Prevention
          </h2>
          <p className="text-xs text-slate-600">
            The platform enforces strict transaction isolation to prevent double-booking when multiple patients attempt to book the exact same doctor slot simultaneously.
          </p>
          <div className="bg-slate-900 text-cyan-300 p-4 rounded-lg font-mono text-xs overflow-x-auto">
            {`Patients A & B -> Slot Request (10:00 AM)
       │
       ▼
Atomic Transaction ($transaction)
 ├── Read Lock Doctor Schedule & Leaves
 ├── Check Active Holds & Confirmed Bookings
 ├── If Conflict -> Abort & Return 409 Conflict
 └── If Available -> Commit Appointment & Release Slot Hold`}
          </div>
          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
            <li><strong>Atomic Database Transactions:</strong> All booking writes are wrapped inside Prisma <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">$transaction</code> blocks.</li>
            <li><strong>Race Condition Immunity:</strong> Prior to writing an appointment, the system executes an immediate read check for any existing record matching <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">(doctorId, slotTime)</code> with status <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">CONFIRMED</code>.</li>
            <li><strong>Atomic Abort:</strong> If a conflict exists, the transaction aborts instantly and returns a <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">409 Conflict</code> error, instructing the secondary patient to select another slot.</li>
          </ul>
        </section>

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Clock className="w-5 h-5 text-amber-600" /> 2. Ephemeral 5-Minute Slot Hold Mechanism
          </h2>
          <p className="text-xs text-slate-600">
            To prevent &ldquo;slot sniping&rdquo; while a patient fills out pre-visit symptom forms:
          </p>
          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
            <li><strong>Stateful Slot Holds:</strong> Selecting a candidate slot generates an ephemeral record in the <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">SlotHold</code> table with <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">expiresAt = Now() + 5 minutes</code>.</li>
            <li><strong>Real-Time Slot Engine Filtering:</strong> The slot availability calculator queries candidate times against both <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">Appointment</code> and non-expired active <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">SlotHold</code> rows.</li>
            <li><strong>Automatic Expiry:</strong> If abandoned, the hold naturally expires and the slot automatically re-enters the available pool without requiring manual cleanup.</li>
          </ul>
        </section>

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Calendar className="w-5 h-5 text-indigo-600" /> 3. Doctor Leave Management & Conflict Resolution
          </h2>
          <p className="text-xs text-slate-600">
            When an administrator or doctor logs leave for a date range <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">[startDate, endDate]</code>:
          </p>
          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
            <li><strong>Overlap Detection:</strong> Cross-references leave dates against all active <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">CONFIRMED</code> appointments for that physician.</li>
            <li><strong>Automated Reschedule Dispatch:</strong> Affected appointments update to status <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">CANCELLED_BY_LEAVE</code>.</li>
            <li><strong>Patient Notification Pipeline:</strong> Nodemailer dispatches automated cancellation alerts with leave reasons and a direct 1-click reschedule link.</li>
            <li><strong>Calendar Event Teardown:</strong> Invokes Google Calendar API <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">events.delete</code> to remove events from physician and patient calendars.</li>
          </ul>
        </section>

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <Cpu className="w-5 h-5 text-emerald-600" /> 4. Graceful LLM Resilience & Zero Breakdown Guarantee
          </h2>
          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
            <li><strong>Dual-Tier Processing:</strong> Pre-visit symptom analysis and post-visit clinical notes conversion pass through a primary LLM service (Gemini / OpenAI).</li>
            <li><strong>Rule-Based Fallback Parser:</strong> If the API call fails, times out, or lacks API keys, execution switches to an internal fallback engine that computes symptom urgency (<code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">LOW</code>, <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">MEDIUM</code>, <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">HIGH</code>) based on clinical risk keywords and generates structured summaries.</li>
            <li><strong>Audit Flagging:</strong> All summaries store an <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">isFallback: boolean</code> flag for quality monitoring.</li>
          </ul>
        </section>

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
            <CheckCircle className="w-5 h-5 text-indigo-600" /> 5. Notification Failure Handling & Retry Worker
          </h2>
          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
            <li><strong>Audit Logging:</strong> Every notification attempt is logged in <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">NotificationLog</code> with status and exact error details.</li>
            <li><strong>Scheduled Worker:</strong> Background processor scans pending <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">MedicationReminder</code> records due for dispatch.</li>
            <li><strong>Exponential Backoff:</strong> Retries failed emails up to 3 times before marking status as <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded">FAILED</code>.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
