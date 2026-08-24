import { prisma } from './db';
import { addMinutes, format, isBefore, parse, startOfDay, endOfDay } from 'date-fns';

export interface AvailableSlot {
  timeStr: string; // "09:00"
  isoString: string; // ISO datetime
  isAvailable: boolean;
  reason?: string;
}

/**
 * Calculates real-time available time slots for a doctor on a specific date (YYYY-MM-DD).
 */
export async function getAvailableDoctorSlots(doctorId: string, dateStr: string): Promise<AvailableSlot[]> {
  const profile = await prisma.doctorProfile.findUnique({
    where: { userId: doctorId },
    include: { leaves: true },
  });

  if (!profile) {
    throw new Error('Doctor profile not found');
  }

  const targetDate = new Date(dateStr);
  const targetStart = startOfDay(targetDate);
  const targetEnd = endOfDay(targetDate);

  // 1. Check if Doctor is on leave on target date
  const isOnLeave = profile.leaves.some((leave) => {
    const lStart = startOfDay(new Date(leave.startDate));
    const lEnd = endOfDay(new Date(leave.endDate));
    return targetDate >= lStart && targetDate <= lEnd;
  });

  if (isOnLeave) {
    return [];
  }

  // 2. Generate candidate slots based on working hours & duration
  const [startHour, startMin] = profile.workingHoursStart.split(':').map(Number);
  const [endHour, endMin] = profile.workingHoursEnd.split(':').map(Number);

  let currentSlotTime = parse(
    `${dateStr} ${profile.workingHoursStart}`,
    'yyyy-MM-dd HH:mm',
    new Date()
  );
  const endSlotTime = parse(
    `${dateStr} ${profile.workingHoursEnd}`,
    'yyyy-MM-dd HH:mm',
    new Date()
  );

  const candidateSlots: Date[] = [];
  while (isBefore(currentSlotTime, endSlotTime)) {
    candidateSlots.push(new Date(currentSlotTime));
    currentSlotTime = addMinutes(currentSlotTime, profile.slotDurationMins);
  }

  // 3. Fetch existing confirmed appointments for doctor on target date
  const existingAppointments = await prisma.appointment.findMany({
    where: {
      doctorId,
      slotTime: { gte: targetStart, lte: targetEnd },
      status: { in: ['CONFIRMED', 'SCHEDULED'] },
    },
  });

  // 4. Fetch active non-expired slot holds
  const now = new Date();
  const activeHolds = await prisma.slotHold.findMany({
    where: {
      doctorId,
      slotTime: { gte: targetStart, lte: targetEnd },
      expiresAt: { gt: now },
      status: 'ACTIVE',
    },
  });

  const bookedTimeMap = new Set(
    existingAppointments.map((app) => app.slotTime.getTime())
  );
  const heldTimeMap = new Set(activeHolds.map((hold) => hold.slotTime.getTime()));

  // 5. Map slots to availability state
  return candidateSlots.map((slot) => {
    const timeMs = slot.getTime();
    const isBooked = bookedTimeMap.has(timeMs);
    const isHeld = heldTimeMap.has(timeMs);

    let isAvailable = !isBooked && !isHeld;
    let reason: string | undefined = undefined;

    if (isBooked) {
      reason = 'Slot Booked';
    } else if (isHeld) {
      reason = 'Slot Temporarily Held';
    }

    return {
      timeStr: format(slot, 'HH:mm'),
      isoString: slot.toISOString(),
      isAvailable,
      reason,
    };
  });
}

/**
 * Creates an atomic 5-minute slot hold for a patient.
 */
export async function createSlotHold(doctorId: string, patientId: string, slotTimeIso: string) {
  const slotTime = new Date(slotTimeIso);
  const now = new Date();
  const expiresAt = addMinutes(now, 5);

  return await prisma.$transaction(async (tx) => {
    // 1. Verify no active appointment exists
    const existing = await tx.appointment.findFirst({
      where: {
        doctorId,
        slotTime,
        status: { in: ['CONFIRMED', 'SCHEDULED'] },
      },
    });

    if (existing) {
      throw new Error('SLOT_OCCUPIED: This slot has already been booked by another patient.');
    }

    // 2. Verify no active hold exists by another user
    const existingHold = await tx.slotHold.findFirst({
      where: {
        doctorId,
        slotTime,
        expiresAt: { gt: now },
        status: 'ACTIVE',
        NOT: { patientId },
      },
    });

    if (existingHold) {
      throw new Error('SLOT_HELD: Another patient is currently holding this slot.');
    }

    // 3. Release any previous active holds for this patient & doctor
    await tx.slotHold.updateMany({
      where: { doctorId, patientId, status: 'ACTIVE' },
      data: { status: 'RELEASED' },
    });

    // 4. Create new slot hold
    const newHold = await tx.slotHold.create({
      data: {
        doctorId,
        patientId,
        slotTime,
        expiresAt,
        status: 'ACTIVE',
      },
    });

    return {
      holdId: newHold.id,
      expiresAt: expiresAt.toISOString(),
      slotTime: slotTime.toISOString(),
    };
  });
}
