require('dotenv').config();
const readline = require('readline');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

async function main() {
  const [students, parents, fees, exams, tournaments, announcements] = await Promise.all([
    prisma.student.findMany({ select: { fullName: true, studentCode: true } }),
    prisma.user.findMany({ where: { role: 'PARENT' }, select: { fullName: true, phone: true } }),
    prisma.feeRecord.count(),
    prisma.beltExam.count(),
    prisma.tournament.count(),
    prisma.announcement.count(),
  ]);

  console.log('\n--- WILL BE DELETED ---');
  console.log(`Students (${students.length}):`, students.map((s) => `${s.fullName} (${s.studentCode})`).join(', ') || 'None');
  console.log(`Parents (${parents.length}):`, parents.map((p) => `${p.fullName} (${p.phone})`).join(', ') || 'None');
  console.log(`Fee Records: ${fees} | Belt Exams: ${exams} | Tournaments: ${tournaments} | Announcements: ${announcements}`);
  console.log('(Related admissions, attendance, payments, belt history, achievements, and notifications will also be cleared.)');

  console.log('\n--- WILL BE KEPT ---');
  console.log('Admin account, Batches, Fee Structures, Timetable, and Holidays.\n');

  const answer = (await ask('Type CLEAR to delete the demo data above (anything else cancels): ')).trim();
  if (answer !== 'CLEAR') {
    console.log('Cancelled. Nothing was deleted.');
    return;
  }

  await prisma.$transaction([
    prisma.notification.deleteMany({}),
    prisma.announcement.deleteMany({}),
    prisma.achievement.deleteMany({}),
    prisma.tournamentResult.deleteMany({}),
    prisma.tournamentRegistration.deleteMany({}),
    prisma.tournament.deleteMany({}),
    prisma.beltHistory.deleteMany({}),
    prisma.beltExamRegistration.deleteMany({}),
    prisma.beltExam.deleteMany({}),
    prisma.payment.deleteMany({}),
    prisma.feeRecord.deleteMany({}),
    prisma.attendance.deleteMany({}),
    prisma.admission.deleteMany({}),
    prisma.student.deleteMany({}),
    prisma.parent.deleteMany({}),
    prisma.user.deleteMany({ where: { role: 'PARENT' } }),
  ]);

  console.log('\nDemo data cleared successfully! Your academy portal is ready for real students.');
}

main()
  .catch((err) => console.error('Error:', err.message))
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });