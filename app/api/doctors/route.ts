import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAvailableDoctorSlots } from '@/lib/slot-engine';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get('date'); // YYYY-MM-DD
    const spec = searchParams.get('specialisation');

    const doctors = await prisma.user.findMany({
      where: {
        role: 'DOCTOR',
        doctorProfile: spec ? { specialisation: { contains: spec } } : undefined,
      },
      include: {
        doctorProfile: {
          include: {
            leaves: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    if (dateStr) {
      const doctorsWithSlots = await Promise.all(
        doctors.map(async (doc) => {
          let slots: any[] = [];
          try {
            slots = await getAvailableDoctorSlots(doc.id, dateStr);
          } catch (e: any) {
            slots = [];
          }
          return {
            ...doc,
            availableSlots: slots,
          };
        })
      );
      return NextResponse.json({ doctors: doctorsWithSlots });
    }

    return NextResponse.json({ doctors });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, specialisation, bio, workingHoursStart, workingHoursEnd, slotDurationMins, roomNumber } = body;

    if (!name || !email || !specialisation) {
      return NextResponse.json({ error: 'Missing required fields: name, email, specialisation' }, { status: 400 });
    }

    const doctor = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        role: 'DOCTOR',
        doctorProfile: {
          create: {
            specialisation,
            bio,
            workingHoursStart: workingHoursStart || '09:00',
            workingHoursEnd: workingHoursEnd || '17:00',
            slotDurationMins: Number(slotDurationMins) || 30,
            roomNumber: roomNumber || 'Suite 101',
          },
        },
      },
      include: { doctorProfile: true },
    });

    return NextResponse.json({ doctor, message: 'Doctor profile created successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
