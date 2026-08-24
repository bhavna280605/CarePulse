import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { sendEmailNotification, getDoctorLeaveEmailHtml } from '@/lib/email';
import { deleteGoogleCalendarEvent } from '@/lib/calendar';
import { startOfDay, endOfDay, format } from 'date-fns';

export async function GET() {
  try {
    const leaves = await prisma.doctorLeave.findMany({
      include: {
        doctorProfile: {
          include: { user: true },
        },
      },
      orderBy: { startDate: 'desc' },
    });

    return NextResponse.json({ leaves });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { doctorId, startDateStr, endDateStr, reason } = body;

    if (!doctorId || !startDateStr || !endDateStr || !reason) {
      return NextResponse.json({ error: 'Missing required leave fields: doctorId, startDate, endDate, reason' }, { status: 400 });
    }

    const startDate = startOfDay(new Date(startDateStr));
    const endDate = endOfDay(new Date(endDateStr));

    const doctorProfile = await prisma.doctorProfile.findUnique({
      where: { id: doctorId },
      include: { user: true },
    });

    if (!doctorProfile) {
      return NextResponse.json({ error: 'Doctor profile not found' }, { status: 404 });
    }

    // 1. Find all conflicting scheduled/confirmed appointments in date range
    const conflictingAppointments = await prisma.appointment.findMany({
      where: {
        doctorId: doctorProfile.userId,
        slotTime: { gte: startDate, lte: endDate },
        status: { in: ['CONFIRMED', 'SCHEDULED'] },
      },
      include: { patient: true },
    });

    // 2. Process leave creation & cancel conflicting bookings in transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create DoctorLeave record
      const leaveRecord = await tx.doctorLeave.create({
        data: {
          doctorId: doctorProfile.id,
          startDate,
          endDate,
          reason,
          affectedBookings: conflictingAppointments.length,
        },
      });

      // Update status of all affected appointments
      if (conflictingAppointments.length > 0) {
        await tx.appointment.updateMany({
          where: {
            id: { in: conflictingAppointments.map((a) => a.id) },
          },
          data: {
            status: 'CANCELLED_BY_LEAVE',
            cancelReason: `Doctor Leave: ${reason}`,
          },
        });
      }

      return leaveRecord;
    });

    // 3. Dispatch patient notifications & calendar cleanup (outside transaction for high performance)
    for (const app of conflictingAppointments) {
      const emailHtml = getDoctorLeaveEmailHtml(
        app.patient.name,
        doctorProfile.user.name,
        format(app.slotTime, 'EEEE, MMMM d, yyyy @ h:mm a'),
        reason
      );

      await sendEmailNotification({
        to: app.patient.email,
        subject: `CarePulse Notice: Appointment Reschedule Required for ${format(app.slotTime, 'MMM d')}`,
        html: emailHtml,
        type: 'DOCTOR_LEAVE_CANCEL',
      });

      if (app.googleCalendarEventId) {
        await deleteGoogleCalendarEvent(app.googleCalendarEventId, app.patient.email);
      }
    }

    return NextResponse.json({
      success: true,
      leave: result,
      affectedAppointmentsCount: conflictingAppointments.length,
      affectedAppointments: conflictingAppointments.map((a) => ({
        id: a.id,
        patientName: a.patient.name,
        patientEmail: a.patient.email,
        slotTime: a.slotTime.toISOString(),
      })),
      message: `Doctor leave registered. ${conflictingAppointments.length} conflicting booking(s) automatically cancelled and patients notified.`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
