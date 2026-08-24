import { prisma } from './db';
import { sendEmailNotification, getMedicationReminderEmailHtml } from './email';

/**
 * Background worker process that checks for pending medication reminders and dispatches notifications.
 */
export async function processMedicationReminders() {
  const now = new Date();

  // 1. Fetch pending medication reminders due for dispatch
  const pendingReminders = await prisma.medicationReminder.findMany({
    where: {
      status: 'PENDING',
      scheduledFor: { lte: now },
      attempts: { lt: 3 },
    },
    include: {
      appointment: {
        include: {
          patient: true,
          doctor: true,
        },
      },
    },
    take: 20,
  });

  console.log(`[Reminder Worker] Found ${pendingReminders.length} pending medication reminders due for execution.`);

  let processedCount = 0;
  let successCount = 0;
  let failCount = 0;

  for (const reminder of pendingReminders) {
    processedCount++;
    const patient = reminder.appointment.patient;

    const emailHtml = getMedicationReminderEmailHtml(
      patient.name,
      reminder.medicationName,
      reminder.dosage,
      reminder.frequency
    );

    const emailResult = await sendEmailNotification({
      to: patient.email,
      subject: `CarePulse Reminder: Take ${reminder.medicationName} (${reminder.dosage})`,
      html: emailHtml,
      type: 'REMINDER',
    });

    if (emailResult.success) {
      successCount++;
      await prisma.medicationReminder.update({
        where: { id: reminder.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          attempts: reminder.attempts + 1,
          lastAttemptAt: new Date(),
        },
      });
    } else {
      failCount++;
      const nextAttempts = reminder.attempts + 1;
      await prisma.medicationReminder.update({
        where: { id: reminder.id },
        data: {
          status: nextAttempts >= 3 ? 'FAILED' : 'PENDING',
          attempts: nextAttempts,
          lastAttemptAt: new Date(),
        },
      });
    }
  }

  return {
    timestamp: new Date().toISOString(),
    processedCount,
    successCount,
    failCount,
  };
}

/**
 * Background retry engine for failed email notifications.
 */
export async function retryFailedNotifications() {
  const failedLogs = await prisma.notificationLog.findMany({
    where: {
      status: 'FAILED',
    },
    take: 10,
  });

  console.log(`[Retry Worker] Processing ${failedLogs.length} failed notification logs for retry.`);

  let retriedCount = 0;
  for (const log of failedLogs) {
    retriedCount++;
    const result = await sendEmailNotification({
      to: log.recipientEmail,
      subject: `[RETRY] ${log.subject}`,
      html: log.content,
      type: log.type as any,
    });

    if (result.success) {
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: { status: 'SENT', errorMessage: null },
      });
    }
  }

  return { retriedCount };
}
