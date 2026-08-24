import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createSlotHold } from '@/lib/slot-engine';
import { generatePreVisitSummary, generatePostVisitSummary } from '@/lib/llm';
import { sendEmailNotification, getBookingConfirmationEmailHtml } from '@/lib/email';
import { createGoogleCalendarEvent, deleteGoogleCalendarEvent } from '@/lib/calendar';
import { format } from 'date-fns';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const patientId = searchParams.get('patientId');
    const doctorId = searchParams.get('doctorId');
    const status = searchParams.get('status');

    const where: any = {};
    if (patientId) where.patientId = patientId;
    if (doctorId) where.doctorId = doctorId;
    if (status) where.status = status;

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: true,
        doctor: {
          include: { doctorProfile: true },
        },
        preVisitSummary: true,
        postVisitSummary: true,
        medicationReminders: true,
      },
      orderBy: { slotTime: 'desc' },
    });

    return NextResponse.json({ appointments });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;

    // 1. Action: Hold Slot (5-minute atomic lock)
    if (action === 'hold') {
      const { doctorId, patientId, slotTime } = body;
      if (!doctorId || !patientId || !slotTime) {
        return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
      }

      try {
        const holdResult = await createSlotHold(doctorId, patientId, slotTime);
        return NextResponse.json({ success: true, hold: holdResult });
      } catch (holdErr: any) {
        return NextResponse.json({ error: holdErr.message }, { status: 409 });
      }
    }

    // 2. Action: Book Appointment
    if (action === 'book') {
      const { patientId, doctorId, slotTimeIso, symptomsText, onsetDays, severityRating, priorConditions } = body;

      if (!patientId || !doctorId || !slotTimeIso || !symptomsText) {
        return NextResponse.json({ error: 'Missing required fields for booking' }, { status: 400 });
      }

      const slotTime = new Date(slotTimeIso);

      // Perform atomic booking check inside transaction
      const appointment = await prisma.$transaction(async (tx) => {
        // Double-booking check
        const conflict = await tx.appointment.findFirst({
          where: {
            doctorId,
            slotTime,
            status: { in: ['CONFIRMED', 'SCHEDULED'] },
          },
        });

        if (conflict) {
          throw new Error('SLOT_CONFLICT: This time slot has just been confirmed by another patient.');
        }

        // Generate Pre-Visit LLM Summary
        const preSummary = await generatePreVisitSummary(
          symptomsText,
          Number(onsetDays) || 1,
          Number(severityRating) || 5
        );

        // Fetch patient & doctor profiles
        const patientUser = await tx.user.findUnique({ where: { id: patientId } });
        const doctorUser = await tx.user.findUnique({
          where: { id: doctorId },
          include: { doctorProfile: true },
        });

        if (!patientUser || !doctorUser) {
          throw new Error('Patient or Doctor user record not found');
        }

        // Sync Google Calendar Event
        const calendarResult = await createGoogleCalendarEvent({
          summary: `CarePulse Consultation: ${patientUser.name} & ${doctorUser.name}`,
          description: `Pre-Visit Summary: ${preSummary.chiefComplaint}\nSymptoms: ${symptomsText}`,
          startDateTime: slotTime,
          endDateTime: new Date(slotTime.getTime() + (doctorUser.doctorProfile?.slotDurationMins || 30) * 60000),
          patientEmail: patientUser.email,
          doctorEmail: doctorUser.email,
          location: doctorUser.doctorProfile?.roomNumber || 'Suite 101',
        });

        // Create Appointment Record
        const appRecord = await tx.appointment.create({
          data: {
            patientId,
            doctorId,
            slotTime,
            durationMins: doctorUser.doctorProfile?.slotDurationMins || 30,
            status: 'CONFIRMED',
            googleCalendarEventId: calendarResult.eventId,
            preVisitSummary: {
              create: {
                symptomsText,
                onsetDays: Number(onsetDays) || 1,
                severityRating: Number(severityRating) || 5,
                priorConditions: priorConditions || null,
                urgency: preSummary.urgency,
                chiefComplaint: preSummary.chiefComplaint,
                suggestedQuestions: JSON.stringify(preSummary.suggestedQuestions),
                isFallback: preSummary.isFallback,
              },
            },
          },
          include: {
            patient: true,
            doctor: { include: { doctorProfile: true } },
            preVisitSummary: true,
          },
        });

        // Release slot hold
        await tx.slotHold.updateMany({
          where: { doctorId, patientId, slotTime },
          data: { status: 'CONVERTED' },
        });

        // Dispatch Email Confirmation
        const emailHtml = getBookingConfirmationEmailHtml(
          patientUser.name,
          doctorUser.name,
          format(slotTime, 'EEEE, MMMM d, yyyy'),
          format(slotTime, 'h:mm a'),
          doctorUser.doctorProfile?.roomNumber || 'Suite 101'
        );

        await sendEmailNotification({
          to: patientUser.email,
          subject: `CarePulse: Appointment Confirmed with ${doctorUser.name}`,
          html: emailHtml,
          type: 'BOOKING_CONFIRMATION',
        });

        return appRecord;
      });

      return NextResponse.json({ success: true, appointment });
    }

    // 3. Action: Complete Visit & Submit Clinical Notes & Prescriptions
    if (action === 'complete') {
      const { appointmentId, clinicalNotes, diagnosis, medications } = body;

      if (!appointmentId || !clinicalNotes || !diagnosis) {
        return NextResponse.json({ error: 'Missing clinical notes or diagnosis' }, { status: 400 });
      }

      const postSummary = await generatePostVisitSummary(clinicalNotes, diagnosis);

      const updatedApp = await prisma.$transaction(async (tx) => {
        const app = await tx.appointment.update({
          where: { id: appointmentId },
          data: {
            status: 'COMPLETED',
            postVisitSummary: {
              create: {
                clinicalNotes,
                diagnosis,
                patientSummary: postSummary.patientSummary,
                medicationSchedule: postSummary.medicationSchedule,
                followUpSteps: postSummary.followUpSteps,
                isFallback: postSummary.isFallback,
              },
            },
          },
          include: {
            patient: true,
            doctor: true,
            postVisitSummary: true,
          },
        });

        // Create Medication Reminders if provided
        if (Array.isArray(medications) && medications.length > 0) {
          const reminderTime = new Date();
          reminderTime.setHours(reminderTime.getHours() + 2);

          for (const med of medications) {
            if (med.name) {
              await tx.medicationReminder.create({
                data: {
                  appointmentId,
                  medicationName: med.name,
                  dosage: med.dosage || 'As directed',
                  frequency: med.frequency || 'Daily',
                  scheduledFor: reminderTime,
                  status: 'PENDING',
                },
              });
            }
          }
        }

        return app;
      });

      return NextResponse.json({ success: true, appointment: updatedApp });
    }

    return NextResponse.json({ error: 'Invalid action requested' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { appointmentId, action, cancelReason } = body;

    if (!appointmentId) {
      return NextResponse.json({ error: 'Missing appointmentId' }, { status: 400 });
    }

    if (action === 'cancel') {
      const app = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { patient: true },
      });

      if (!app) {
        return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
      }

      if (app.googleCalendarEventId) {
        await deleteGoogleCalendarEvent(app.googleCalendarEventId, app.patient.email);
      }

      const updated = await prisma.appointment.update({
        where: { id: appointmentId },
        data: {
          status: 'CANCELLED',
          cancelReason: cancelReason || 'Cancelled by user',
        },
      });

      return NextResponse.json({ success: true, appointment: updated });
    }

    return NextResponse.json({ error: 'Unsupported PATCH action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
