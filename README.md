# CarePulse Healthcare Appointment & Follow-up Manager

> Production-grade full-stack healthcare booking platform built with Next.js, Prisma, Tailwind CSS, Nodemailer, Google Calendar API, and LLM-powered symptom summarization with zero-downtime graceful fallback.

---

## 📋 Table of Contents
1. [Key Features](#-key-features)
2. [Role-Based Portals](#-role-based-portals)
3. [Setup & Installation Guide](#-setup--installation-guide)
4. [Environment Variables (`.env.example`)](#-environment-variables-envexample)
5. [Database Schema & ERD](#-database-schema--erd)
6. [API Endpoints Documentation](#-api-endpoints-documentation)
7. [LLM Prompts & Graceful Fallback Engine](#-llm-prompts--graceful-fallback-engine)
8. [Google Calendar OAuth 2.0 Setup Guide](#-google-calendar-oauth-20-setup-guide)
9. [Zip Deliverable Generation](#-zip-deliverable-generation)
10. [Deployment Guide](#-deployment-guide)

---

## ✨ Key Features
- 🔒 **Atomic Concurrency & Double-Booking Lock**: Prevents simultaneous booking race conditions using Prisma database transactions (`$transaction`) and a 5-minute atomic slot hold engine.
- 🏖️ **Doctor Leave Management & Conflict Resolution**: Automatically identifies existing appointments falling on doctor leave dates, converts them to `CANCELLED_BY_LEAVE`, dispatches patient email alerts, and deletes Google Calendar events.
- 🤖 **Pre-Visit & Post-Visit LLM Summaries**: Generates pre-visit chief complaint & urgency scores for doctors, and converts post-visit clinical notes into patient-friendly care plans with medication schedules.
- 🛡️ **Zero Breakdown Graceful Fallback**: If LLM API keys are absent or network requests fail, a rule-based NLP fallback engine ensures zero clinical downtime.
- ⏰ **Medication Reminders & Exponential Retries**: Scheduled background worker dispatches medication reminder emails and retries failed delivery attempts.
- 📅 **Google Calendar Integration**: Direct OAuth 2.0 API sync for event creation, update, and cancellation.
- ✉️ **In-App Email Preview Inbox**: Built-in system inbox to inspect all outgoing Nodemailer emails without requiring real SMTP credentials.

---

## 👥 Role-Based Portals

### 👤 Patient Portal (`/portal/patient`)
- Search doctors by specialization.
- Interactive time slot selector with 5-minute hold protection.
- Pre-visit symptom form submission.
- View AI pre-visit urgency tags and post-visit doctor care plans.

### 🩺 Doctor Portal (`/portal/doctor`)
- Daily consultation schedule calendar.
- Pre-visit AI symptom analysis drawer with urgency badges (`LOW`, `MEDIUM`, `HIGH`) and suggested clinical questions.
- Consultation workspace: submit clinical notes, primary diagnosis, and prescription items.

### 🛡️ Admin Portal (`/portal/admin`)
- Manage doctor profiles, specializations, working hours, and room numbers.
- Schedule doctor leave and trigger automated patient conflict notifications.
- Control background medication reminder worker and email retry engine.

---

## 🚀 Setup & Installation Guide

### Prerequisites
- Node.js `v18.0.0` or higher
- npm `v9.0.0` or higher

### Local Development Setup

1. **Clone & Navigate into Workspace**:
   ```bash
   cd unthinkablehelathcare
   ```

2. **Install Dependencies**:
   ```bash
   npm install --legacy-peer-deps
   ```

3. **Initialize Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

4. **Run Database Migrations & Seed Data**:
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```

5. **Start Next.js Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your web browser.

---

## 🔑 Environment Variables (`.env.example`)

```env
# Database Connection String (SQLite default / PostgreSQL compatible)
DATABASE_URL="file:./dev.db"

# LLM API Credentials (Gemini or OpenAI)
GEMINI_API_KEY="your-gemini-api-key-here"
OPENAI_API_KEY=""

# Email Notifications (SMTP / Nodemailer)
SMTP_HOST="smtp.ethereal.email"
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
FROM_EMAIL="clinic-notifications@healthcenter.org"

# Google Calendar Integration (OAuth 2.0)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://localhost:3000/api/auth/google/callback"
GOOGLE_REFRESH_TOKEN=""
```

---

## 🗄️ Database Schema & ERD

- `User`: Role (`PATIENT`, `DOCTOR`, `ADMIN`), name, email, phone.
- `DoctorProfile`: Specialization, working hours (`09:00` - `17:00`), slot duration (`30` mins), room number.
- `DoctorLeave`: Doctor ID, start date, end date, leave reason, affected booking count.
- `SlotHold`: Ephemeral 5-minute atomic lock (`expiresAt`, `status`).
- `Appointment`: Patient ID, Doctor ID, slot datetime, status (`CONFIRMED`, `COMPLETED`, `CANCELLED_BY_LEAVE`), googleCalendarEventId.
- `PreVisitSummary`: Symptoms text, onset days, severity rating (1-10), urgency (`LOW`, `MEDIUM`, `HIGH`), chief complaint, suggested questions.
- `PostVisitSummary`: Clinical notes, diagnosis, patient summary, medication schedule, follow-up steps.
- `MedicationReminder`: Medication name, dosage, frequency, scheduled time, status (`PENDING`, `SENT`, `FAILED`).
- `NotificationLog`: Recipient email, notification type, subject, HTML content, delivery status.

---

## 📡 API Endpoints Documentation

### Authentication & Users
- `GET /api/auth` - List all system users and active role profiles.

### Doctor Management
- `GET /api/doctors?date=YYYY-MM-DD` - Fetch doctor directory and calculate real-time slot availability.
- `POST /api/doctors` - Create or update doctor profile and working hours.

### Appointments & Bookings
- `GET /api/appointments?patientId=X&doctorId=Y` - Query appointments filtered by role/user.
- `POST /api/appointments` - Handles slot hold (`action: "hold"`), appointment booking (`action: "book"`), and visit completion (`action: "complete"`).
- `PATCH /api/appointments` - Reschedule or cancel appointment with cancellation reason.

### Doctor Leave & Conflict Engine
- `GET /api/leave` - List doctor leave records.
- `POST /api/leave` - Schedule doctor leave, detect affected bookings in range, update status to `CANCELLED_BY_LEAVE`, and dispatch cancellation emails.

### Background Workers & Notifications
- `POST /api/reminders` - Trigger medication reminder runner and notification email retries.
- `GET /api/notifications` - Fetch outgoing email delivery logs for in-app preview.

---

## 🤖 LLM Prompts & Graceful Fallback Engine

### Pre-Visit Prompt
```text
Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>. Severity: <severity>/10. Duration: <onsetDays> days.
```

### Post-Visit Prompt
```text
Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <clinicalNotes>. Diagnosis: <diagnosis>.
```

### Fallback Algorithm
If LLM API calls fail, the built-in fallback parser evaluates symptom risk keywords (e.g. chest pain, severe fever) to output structured JSON summaries so booking and clinical flows never break.

---

## 📅 Google Calendar OAuth 2.0 Setup Guide

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project named **CarePulse Health Platform**.
3. Enable the **Google Calendar API**.
4. Configure the **OAuth Consent Screen** (User Type: External/Internal).
5. Create credentials: **OAuth 2.0 Client ID** (Web application).
   - Set Authorized Redirect URI: `http://localhost:3000/api/auth/google/callback` (or your production deployment URL).
6. Obtain your `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
7. Generate a Refresh Token using the Google OAuth Playground and paste it into `.env` as `GOOGLE_REFRESH_TOKEN`.

---

## 📦 Zip Deliverable Generation

To generate the complete source code ZIP archive (`healthcare-appointment-manager.zip`):
```bash
npm run package
```

---

## 🌐 Deployment Guide (Vercel / Render / Railway)

### Deploying to Vercel
1. Push your repository to GitHub.
2. Import project into Vercel dashboard.
3. Configure environment variables (`DATABASE_URL`, `GEMINI_API_KEY`, `FROM_EMAIL`).
4. Set Build Command: `npx prisma db push && npm run build`.
5. Deploy!
