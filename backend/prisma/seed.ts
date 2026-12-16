import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding LEGACY Martial Arts Academy database...');

  // 1. Seed Admin Account (Instructor)
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const adminUser = await prisma.user.upsert({
    where: { phone: '9999999999' },
    update: {},
    create: {
      fullName: 'Sensei G. Vignesh',
      email: 'admin@legacy.com',
      phone: '9999999999',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      isActive: true,
    },
  });

  // 2. Seed Sample Parent Account
  const parentPasswordHash = await bcrypt.hash('Parent@123', 10);
  const parentUser = await prisma.user.upsert({
    where: { phone: '9876543210' },
    update: {},
    create: {
      fullName: 'Ramesh Kumar',
      email: 'parent@legacy.com',
      phone: '9876543210',
      passwordHash: parentPasswordHash,
      role: 'PARENT',
      isActive: true,
    },
  });

  const parentProfile = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: {},
    create: {
      userId: parentUser.id,
      address: 'Duvvada Road, Visakhapatnam',
      emergencyPhone: '9876543211',
    },
  });

  // 3. Seed Batches
  const batchA = await prisma.batch.upsert({
    where: { name: 'Evening Batch A' },
    update: {},
    create: {
      name: 'Evening Batch A',
      timing: '6:00 PM – 7:00 PM',
      daysOfWeek: 'Monday - Saturday',
      maxCapacity: 25,
    },
  });

  const batchB = await prisma.batch.upsert({
    where: { name: 'Evening Batch B' },
    update: {},
    create: {
      name: 'Evening Batch B',
      timing: '7:00 PM – 8:00 PM',
      daysOfWeek: 'Monday - Saturday',
      maxCapacity: 25,
    },
  });

  // 4. Seed Linked Students
  const student1 = await prisma.student.upsert({
    where: { studentCode: 'LEG-2026-001' },
    update: {},
    create: {
      studentCode: 'LEG-2026-001',
      fullName: 'Aarav Kumar',
      dateOfBirth: new Date('2015-04-12'),
      gender: 'MALE',
      currentBelt: 'YELLOW',
      admissionDate: new Date('2026-03-10'),
      address: 'Duvvada Road, Visakhapatnam',
      emergencyContact: '9876543211',
      medicalNotes: 'None',
      status: 'ACTIVE',
      parentId: parentProfile.id,
      batchId: batchA.id,
    },
  });

  const student2 = await prisma.student.upsert({
    where: { studentCode: 'LEG-2026-002' },
    update: {},
    create: {
      studentCode: 'LEG-2026-002',
      fullName: 'Ananya Kumar',
      dateOfBirth: new Date('2017-08-22'),
      gender: 'FEMALE',
      currentBelt: 'WHITE',
      admissionDate: new Date('2026-07-05'),
      address: 'Duvvada Road, Visakhapatnam',
      emergencyContact: '9876543211',
      medicalNotes: 'Mild dust allergy',
      status: 'ACTIVE',
      parentId: parentProfile.id,
      batchId: batchB.id,
    },
  });

  // 5. Seed Weekly Monday–Sunday Karate Timetable
  const timetableDays = [
    { dayOfWeek: 1, dayName: 'Monday', focus: 'Stretching, punches and blocks', isHoliday: false },
    { dayOfWeek: 2, dayName: 'Tuesday', focus: 'Kata practice', isHoliday: false },
    { dayOfWeek: 3, dayName: 'Wednesday', focus: 'Kata checking', isHoliday: false },
    { dayOfWeek: 4, dayName: 'Thursday', focus: 'Kumite practice', isHoliday: false },
    { dayOfWeek: 5, dayName: 'Friday', focus: 'Kumite movement checking', isHoliday: false },
    { dayOfWeek: 6, dayName: 'Saturday', focus: 'Running, games and warm-up activities', isHoliday: false },
    {
      dayOfWeek: 0,
      dayName: 'Sunday',
      focus: 'Holiday (unless a special event is scheduled)',
      isHoliday: true,
    },
  ];

  for (const slot of timetableDays) {
    await prisma.timetableEntry.upsert({
      where: { dayOfWeek: slot.dayOfWeek },
      update: {
        dayName: slot.dayName,
        focus: slot.focus,
        isHoliday: slot.isHoliday,
      },
      create: slot,
    });
  }

  // 6. Seed Fee Structures
  const admissionFeeStruct = await prisma.feeStructure.upsert({
    where: { name: 'Standard Admission Fee' },
    update: {},
    create: {
      name: 'Standard Admission Fee',
      feeType: 'ADMISSION',
      amount: 1500,
      description: 'One-time academy registration fee',
    },
  });

  const monthlyFeeStruct = await prisma.feeStructure.upsert({
    where: { name: 'Monthly Tuition Fee' },
    update: {},
    create: {
      name: 'Monthly Tuition Fee',
      feeType: 'MONTHLY',
      amount: 500,
      description: 'Standard monthly karate training fee',
    },
  });

  // 7. Seed Initial Fee Records (only if table is empty)
  const existingFeeCount = await prisma.feeRecord.count();
  if (existingFeeCount === 0) {
    const paidFee = await prisma.feeRecord.create({
      data: {
        studentId: student1.id,
        feeStructureId: monthlyFeeStruct.id,
        feeType: 'MONTHLY',
        billingMonth: '2026-12',
        billingLabel: 'December 2026',
        amount: 500,
        dueDate: new Date('2026-12-10'),
        status: 'PAID',
      },
    });

    await prisma.payment.create({
      data: {
        feeRecordId: paidFee.id,
        amountPaid: 500,
        paymentDate: new Date('2026-12-04'),
        paymentMethod: 'UPI_PHONEPE',
        transactionRef: 'UPI-SEED-438192',
        notes: 'Confirmed via PhonePe',
        confirmedById: adminUser.id,
      },
    });

    await prisma.feeRecord.create({
      data: {
        studentId: student2.id,
        feeStructureId: monthlyFeeStruct.id,
        feeType: 'MONTHLY',
        billingMonth: '2026-12',
        billingLabel: 'December 2026',
        amount: 500,
        dueDate: new Date('2026-12-10'),
        status: 'PENDING',
      },
    });
  }

  // 8. Seed Upcoming Tournament & Announcements (only if empty)
  const existingTournamentCount = await prisma.tournament.count();
  if (existingTournamentCount === 0) {
    const tournament = await prisma.tournament.create({
      data: {
        name: 'District Open Karate Championship',
        startDate: new Date('2027-01-18'),
        venue: 'Port Stadium Indoor Hall, Visakhapatnam',
        level: 'DISTRICT',
        entryFee: 500,
        status: 'UPCOMING',
      },
    });

    await prisma.tournamentRegistration.createMany({
      data: [
        {
          tournamentId: tournament.id,
          studentId: student1.id,
          categories: ['Kata', 'Kumite'],
          parentPermission: 'PENDING',
        },
        {
          tournamentId: tournament.id,
          studentId: student2.id,
          categories: ['Kata'],
          parentPermission: 'APPROVED',
          permissionAt: new Date(),
          permissionById: parentUser.id,
        },
      ],
    });
  }

  const existingAnnouncements = await prisma.announcement.count();
  if (existingAnnouncements === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          title: 'Belt Exam Practice — Extra Kata Session',
          message:
            'Students appearing for the Dec 28 grading should arrive 15 minutes early on Wednesday for Kata checking.',
          targetScope: 'ALL',
          publishedById: adminUser.id,
          isPinned: true,
        },
        {
          title: 'New Year Holiday Notice',
          message:
            'The academy will remain closed on January 1, 2027. Regular evening classes resume on January 2.',
          targetScope: 'ALL',
          publishedById: adminUser.id,
        },
      ],
    });
  }

  // Avoid unused variable warning for admissionFeeStruct
  console.log(`Seed complete! Ready fee structures: ${admissionFeeStruct.name}, ${monthlyFeeStruct.name}`);
  console.log(`Admin login:  admin@legacy.com / Admin@123`);
  console.log(`Parent login: parent@legacy.com (or 9876543210) / Parent@123`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });