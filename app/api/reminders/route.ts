import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { processMedicationReminders, retryFailedNotifications } from '@/lib/reminder-worker';

export async function GET() {
  try {
    const reminders = await prisma.medicationReminder.findMany({
      include: {
        appointment: {
          include: { patient: true, doctor: true },
        },
      },
      orderBy: { scheduledFor: 'asc' },
    });

    return NextResponse.json({ reminders });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const result = await processMedicationReminders();
    const retried = await retryFailedNotifications();

    return NextResponse.json({
      success: true,
      workerResult: result,
      retryResult: retried,
      message: `Processed ${result.processedCount} medication reminder(s). Sent: ${result.successCount}, Failed: ${result.failCount}.`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
