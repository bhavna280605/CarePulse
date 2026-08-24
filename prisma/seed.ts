import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Healthcare Appointment & Follow-up Manager database...');

  // Clean existing database
  await prisma.notificationLog.deleteMany();
  await prisma.medicationReminder.deleteMany();
  await prisma.postVisitSummary.deleteMany();
  await prisma.preVisitSummary.deleteMany();
  await prisma.slotHold.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.doctorLeave.deleteMany();
  await prisma.doctorProfile.deleteMany();
  await prisma.user.deleteMany();

  // 1. Create Admin User
  const admin = await prisma.user.create({
    data: {
      name: 'System Admin (Clinic Operations)',
      email: 'admin@carepulse.org',
      role: 'ADMIN',
      phone: '+1 (555) 019-2831',
    },
  });

  // 2. Create Doctors
  const doctor1User = await prisma.user.create({
    data: {
      name: 'Dr. Sarah Jenkins, MD',
      email: 'sarah.jenkins@carepulse.org',
      role: 'DOCTOR',
      phone: '+1 (555) 234-5678',
      doctorProfile: {
        create: {
          specialisation: 'Cardiology',
          bio: 'Board-certified cardiologist specializing in preventive heart health and hypertensive disorders with 14 years clinical experience.',
          workingHoursStart: '09:00',
          workingHoursEnd: '17:00',
          slotDurationMins: 30,
          roomNumber: 'Cardiology Suite 204',
        },
      },
    },
    include: { doctorProfile: true },
  });

  const doctor2User = await prisma.user.create({
    data: {
      name: 'Dr. Marcus Vance, MD',
      email: 'marcus.vance@carepulse.org',
      role: 'DOCTOR',
      phone: '+1 (555) 876-5432',
      doctorProfile: {
        create: {
          specialisation: 'General Internal Medicine',
          bio: 'Senior Internist focused on chronic disease management, diabetes treatment, and comprehensive preventive care.',
          workingHoursStart: '08:30',
          workingHoursEnd: '16:30',
          slotDurationMins: 30,
          roomNumber: 'Internal Med Suite 108',
        },
      },
    },
    include: { doctorProfile: true },
  });

  const doctor3User = await prisma.user.create({
    data: {
      name: 'Dr. Elena Rostova, MD',
      email: 'elena.rostova@carepulse.org',
      role: 'DOCTOR',
      phone: '+1 (555) 345-6789',
      doctorProfile: {
        create: {
          specialisation: 'Neurology',
          bio: 'Specialist in migraine management, peripheral neuropathy, and neurological diagnostics.',
          workingHoursStart: '10:00',
          workingHoursEnd: '18:00',
          slotDurationMins: 45,
          roomNumber: 'Neurology Wing 302',
        },
      },
    },
    include: { doctorProfile: true },
  });

  // 3. Create Patients
  const patient1 = await prisma.user.create({
    data: {
      name: 'Eleanor Vance',
      email: 'eleanor.vance@example.com',
      role: 'PATIENT',
      phone: '+1 (555) 432-1098',
    },
  });

  const patient2 = await prisma.user.create({
    data: {
      name: 'James Reynolds',
      email: 'james.reynolds@example.com',
      role: 'PATIENT',
      phone: '+1 (555) 654-9870',
    },
  });

  const patient3 = await prisma.user.create({
    data: {
      name: 'Sophia Martinez',
      email: 'sophia.martinez@example.com',
      role: 'PATIENT',
      phone: '+1 (555) 789-0123',
    },
  });

  // 4. Create Sample Doctor Leave
  const leaveDate = new Date();
  leaveDate.setDate(leaveDate.getDate() + 10);
  const leaveEnd = new Date(leaveDate);
  leaveEnd.setDate(leaveEnd.getDate() + 2);

  await prisma.doctorLeave.create({
    data: {
      doctorId: doctor1User.doctorProfile!.id,
      startDate: leaveDate,
      endDate: leaveEnd,
      reason: 'Attending Annual Cardiology Symposium',
      affectedBookings: 0,
    },
  });

  // 5. Create Upcoming Appointment with Pre-visit AI Summary
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const upcomingApp = await prisma.appointment.create({
    data: {
      patientId: patient1.id,
      doctorId: doctor1User.id,
      slotTime: tomorrow,
      durationMins: 30,
      status: 'CONFIRMED',
      googleCalendarEventId: 'gcal_evt_sample_101',
      preVisitSummary: {
        create: {
          symptomsText: 'Experiencing intermittent chest tightness during light jog, mild dizziness in the afternoon, and elevated blood pressure readings (142/90).',
          onsetDays: 4,
          severityRating: 7,
          priorConditions: 'Mild hypertension, family history of coronary CAD',
          urgency: 'HIGH',
          chiefComplaint: 'Patient reports: Intermittent chest tightness during light jog and elevated BP.',
          suggestedQuestions: JSON.stringify([
            'Have you noticed any shortness of breath or radiating pain down your left arm?',
            'What specific activities trigger the chest tightness, and how long does it take to subside?',
            'Are you currently taking your daily blood pressure medication consistently?'
          ]),
          isFallback: false,
        },
      },
    },
  });

  // 6. Create Past Completed Appointment with Post-visit Summary & Prescription
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 3);
  pastDate.setHours(14, 30, 0, 0);

  const completedApp = await prisma.appointment.create({
    data: {
      patientId: patient2.id,
      doctorId: doctor2User.id,
      slotTime: pastDate,
      durationMins: 30,
      status: 'COMPLETED',
      googleCalendarEventId: 'gcal_evt_sample_102',
      preVisitSummary: {
        create: {
          symptomsText: 'Persistent dry cough for 6 days, low grade fever (99.8F), fatigue.',
          onsetDays: 6,
          severityRating: 4,
          urgency: 'MEDIUM',
          chiefComplaint: 'Patient reports: Persistent dry cough and low grade fever.',
          suggestedQuestions: JSON.stringify([
            'Is the cough worse at night or early morning?',
            'Have you experienced any wheezing or difficulty sleeping?',
            'Have you been exposed to anyone with respiratory infections recently?'
          ]),
          isFallback: false,
        },
      },
      postVisitSummary: {
        create: {
          clinicalNotes: 'Patient evaluated for acute bronchitis. Lungs clear to auscultation bilaterally. No distress. Prescribed short course of inhaler and expectorant.',
          diagnosis: 'Acute Mild Bronchitis',
          patientSummary: 'Summary of Visit: Your physician diagnosed acute mild bronchitis. Your lungs are clear and breathing is stable. Rest and stay well hydrated.',
          medicationSchedule: '1. Albuterol Inhaler (1-2 puffs every 6 hours as needed for coughing fits)\n2. Guaifenesin 600mg (1 tablet twice daily with water)',
          followUpSteps: '1. Complete full 5-day inhaler regimen as needed.\n2. Drink at least 2.5L of water daily.\n3. Return if fever exceeds 101°F or cough worsens past day 10.',
          isFallback: false,
        },
      },
    },
  });

  // Create Medication Reminders for patient2
  const reminderTime = new Date();
  reminderTime.setHours(reminderTime.getHours() + 1);

  await prisma.medicationReminder.create({
    data: {
      appointmentId: completedApp.id,
      medicationName: 'Guaifenesin 600mg',
      dosage: '1 Tablet',
      frequency: 'Twice Daily (Morning & Evening)',
      scheduledFor: reminderTime,
      status: 'PENDING',
    },
  });

  // Create System Notification Logs
  await prisma.notificationLog.create({
    data: {
      recipientEmail: patient1.email,
      type: 'BOOKING_CONFIRMATION',
      subject: 'CarePulse: Appointment Confirmation with Dr. Sarah Jenkins',
      content: 'Your appointment for tomorrow at 10:00 AM has been confirmed.',
      status: 'SENT',
    },
  });

  await prisma.notificationLog.create({
    data: {
      recipientEmail: patient1.email,
      type: 'CALENDAR_SYNC',
      subject: 'Google Calendar Event Created: Dr. Sarah Jenkins Consultation',
      content: 'Calendar event synced with event ID gcal_evt_sample_101',
      status: 'SENT',
    },
  });

  console.log('Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
