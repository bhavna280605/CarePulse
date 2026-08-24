import nodemailer from 'nodemailer';
import { prisma } from './db';

interface SendEmailOptions {
  to: string;
  subject: string;
  text?: string;
  html: string;
  type: 'BOOKING_CONFIRMATION' | 'DOCTOR_LEAVE_CANCEL' | 'REMINDER' | 'CALENDAR_SYNC';
}

/**
 * Sends an email notification and logs delivery attempt in DB.
 */
export async function sendEmailNotification(options: SendEmailOptions) {
  const { to, subject, html, type } = options;

  let status: 'SENT' | 'FAILED' = 'SENT';
  let errorMessage: string | null = null;

  try {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_PORT === '465',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.FROM_EMAIL || '"CarePulse Clinic" <no-reply@healthcenter.org>',
        to,
        subject,
        html,
      });
      console.log(`[Email Service] Successfully sent ${type} to ${to}`);
    } else {
      console.log(`[Email Service] SMTP not configured. Logged ${type} to system inbox for recipient ${to}`);
    }
  } catch (err: any) {
    status = 'FAILED';
    errorMessage = err.message || 'SMTP delivery failure';
    console.error(`[Email Service Error] Failed to dispatch email to ${to}:`, errorMessage);
  }

  // Persist notification log in DB for audit trail & in-app viewer
  try {
    await prisma.notificationLog.create({
      data: {
        recipientEmail: to,
        type,
        subject,
        content: html,
        status,
        errorMessage,
      },
    });
  } catch (dbErr) {
    console.error('[Email Service] Failed to save NotificationLog to DB:', dbErr);
  }

  return { success: status === 'SENT', status, errorMessage };
}

/**
 * Generate HTML Template for Appointment Confirmation
 */
export function getBookingConfirmationEmailHtml(patientName: string, doctorName: string, dateStr: string, timeStr: string, room: string) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #0284c7; color: white; padding: 20px; text-align: center;">
        <h2 style="margin: 0;">CarePulse Health Clinic</h2>
        <p style="margin: 5px 0 0 0;">Appointment Confirmation</p>
      </div>
      <div style="padding: 24px; color: #334155;">
        <p>Dear <strong>${patientName}</strong>,</p>
        <p>Your appointment with <strong>${doctorName}</strong> has been successfully booked and confirmed.</p>
        
        <div style="background-color: #f8fafc; border-left: 4px solid #0284c7; padding: 16px; margin: 20px 0;">
          <p style="margin: 4px 0;"><strong>Date:</strong> ${dateStr}</p>
          <p style="margin: 4px 0;"><strong>Time:</strong> ${timeStr}</p>
          <p style="margin: 4px 0;"><strong>Location:</strong> ${room}</p>
        </div>

        <p>Please arrive 10 minutes prior to your scheduled time. Your pre-visit symptom notes have been securely compiled for your physician.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="font-size: 12px; color: #64748b; text-align: center;">CarePulse Healthcare Platform &bull; Automated System Notice</p>
      </div>
    </div>
  `;
}

/**
 * Generate HTML Template for Doctor Leave Cancellation / Reschedule Notice
 */
export function getDoctorLeaveEmailHtml(patientName: string, doctorName: string, dateStr: string, reason: string) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #fed7aa; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #ea580c; color: white; padding: 20px; text-align: center;">
        <h2 style="margin: 0;">CarePulse Health Clinic</h2>
        <p style="margin: 5px 0 0 0;">Important: Appointment Reschedule Required</p>
      </div>
      <div style="padding: 24px; color: #334155;">
        <p>Dear <strong>${patientName}</strong>,</p>
        <p>We regret to inform you that <strong>${doctorName}</strong> will be away on leave on <strong>${dateStr}</strong> due to: <em>${reason}</em>.</p>
        
        <div style="background-color: #fff7ed; border-left: 4px solid #ea580c; padding: 16px; margin: 20px 0;">
          <p style="margin: 0; color: #9a3412;"><strong>Action Required:</strong> Your appointment has been cancelled to prevent conflicts. Please log into your patient portal to select a new available slot at your earliest convenience.</p>
        </div>

        <p>We apologize for any inconvenience caused and appreciate your understanding.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="font-size: 12px; color: #64748b; text-align: center;">CarePulse Healthcare Platform &bull; Automated System Notice</p>
      </div>
    </div>
  `;
}

/**
 * Generate HTML Template for Medication Reminders
 */
export function getMedicationReminderEmailHtml(patientName: string, medName: string, dosage: string, frequency: string) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #059669; color: white; padding: 20px; text-align: center;">
        <h2 style="margin: 0;">CarePulse Health Clinic</h2>
        <p style="margin: 5px 0 0 0;">Daily Medication Reminder</p>
      </div>
      <div style="padding: 24px; color: #334155;">
        <p>Hi <strong>${patientName}</strong>,</p>
        <p>This is your automated healthcare reminder to take your prescribed medication:</p>
        
        <div style="background-color: #f0fdf4; border-left: 4px solid #059669; padding: 16px; margin: 20px 0;">
          <p style="margin: 4px 0; font-size: 18px; color: #065f46;"><strong>Medication:</strong> ${medName}</p>
          <p style="margin: 4px 0;"><strong>Dosage:</strong> ${dosage}</p>
          <p style="margin: 4px 0;"><strong>Frequency:</strong> ${frequency}</p>
        </div>

        <p>Taking your medication consistently is crucial for your full recovery.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        <p style="font-size: 12px; color: #64748b; text-align: center;">CarePulse Healthcare Platform &bull; Automated System Notice</p>
      </div>
    </div>
  `;
}
