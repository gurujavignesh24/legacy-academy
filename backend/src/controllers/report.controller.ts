import { Response } from 'express';
import type { BeltLevel, MedalType, PaymentMethod } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const BELT_LABELS: Record<BeltLevel, string> = {
  WHITE: 'White Belt',
  YELLOW: 'Yellow Belt',
  ORANGE: 'Orange Belt',
  GREEN: 'Green Belt',
  BLUE: 'Blue Belt',
  PURPLE: 'Purple Belt',
  BROWN: 'Brown Belt',
  BLACK: 'Black Belt',
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  UPI_PHONEPE: 'PhonePe / UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
};

const MEDAL_LABELS: Record<MedalType, string> = {
  GOLD: 'Gold',
  SILVER: 'Silver',
  BRONZE: 'Bronze',
  PARTICIPATION: 'Participation',
};

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

export async function getReportsSummary(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const now = new Date();
  const defaultMonth = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1
  ).padStart(2, '0')}`;

  const monthParam =
    typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : defaultMonth;

  const [yearStr, monthStr] = monthParam.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const nextMonthStart = new Date(Date.UTC(year, month, 1));

  try {
    const [
      students,
      monthAttendances,
      monthlyFees,
      beltExamRegs,
      tournamentRegs,
    ] = await Promise.all([
      prisma.student.findMany({
        orderBy: { studentCode: 'asc' },
        include: {
          batch: { select: { name: true, timing: true } },
          parent: {
            include: {
              user: { select: { fullName: true, phone: true } },
            },
          },
        },
      }),
      prisma.attendance.findMany({
        where: {
          date: {
            gte: monthStart,
            lt: nextMonthStart,
          },
        },
        select: {
          studentId: true,
          status: true,
        },
      }),
      prisma.feeRecord.findMany({
        where: { feeType: 'MONTHLY' },
        orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          student: {
            select: { studentCode: true, fullName: true },
          },
          payments: {
            orderBy: { paymentDate: 'desc' },
            take: 1,
          },
        },
      }),
      prisma.beltExamRegistration.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          beltExam: { select: { title: true, examDate: true } },
          student: { select: { studentCode: true, fullName: true } },
        },
      }),
      prisma.tournamentRegistration.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          tournament: { select: { name: true, startDate: true, level: true } },
          student: { select: { studentCode: true, fullName: true } },
          result: true,
        },
      }),
    ]);

    // Build Attendance Report per student for selected month
    const attendanceRows = students.map((student) => {
      const records = monthAttendances.filter((a) => a.studentId === student.id);
      const present = records.filter((a) => a.status === 'PRESENT').length;
      const absent = records.filter((a) => a.status === 'ABSENT').length;
      const leave = records.filter((a) => a.status === 'LEAVE').length;
      const total = records.length;
      const attendancePct = total > 0 ? Math.round((present / total) * 100) : 0;

      return {
        studentCode: student.studentCode,
        fullName: student.fullName,
        batchName: student.batch ? student.batch.name : 'Unassigned',
        status: student.status,
        present,
        absent,
        leave,
        total,
        attendancePct,
      };
    });

    const totalAttSessions = monthAttendances.length;
    const totalPresent = monthAttendances.filter(
      (a) => a.status === 'PRESENT'
    ).length;
    const avgAttendancePct =
      totalAttSessions > 0
        ? Math.round((totalPresent / totalAttSessions) * 100)
        : 0;

    // Build Monthly Fees Report (all monthly fees + filtered stats for selected month)
    const feeRows = monthlyFees.map((f) => {
      const latestPayment = f.payments[0];
      return {
        id: f.id,
        studentCode: f.student.studentCode,
        studentName: f.student.fullName,
        billingMonth: f.billingMonth || formatDateOnly(f.dueDate).slice(0, 7),
        billingLabel: f.billingLabel,
        amount: f.amount,
        dueDate: formatDateOnly(f.dueDate),
        status: f.status,
        paymentDate: latestPayment
          ? formatDateOnly(latestPayment.paymentDate)
          : '—',
        paymentMethod: latestPayment
          ? METHOD_LABELS[latestPayment.paymentMethod]
          : '—',
        referenceNote: latestPayment
          ? latestPayment.transactionRef || latestPayment.notes || 'Confirmed'
          : '—',
      };
    });

    const collectedTotal = monthlyFees
      .filter((f) => f.status === 'PAID' || f.status === 'WAIVED')
      .reduce((sum, f) => sum + f.amount, 0);
    const pendingTotal = monthlyFees
      .filter((f) => f.status === 'PENDING' || f.status === 'OVERDUE')
      .reduce((sum, f) => sum + f.amount, 0);

    // Student Roster Rows
    const studentRows = students.map((s) => ({
      studentCode: s.studentCode,
      fullName: s.fullName,
      beltLabel: BELT_LABELS[s.currentBelt],
      batchName: s.batch ? `${s.batch.name} (${s.batch.timing})` : 'Unassigned',
      parentName: s.parent.user.fullName,
      parentPhone: s.parent.user.phone,
      admissionDate: formatDateOnly(s.admissionDate),
      status: s.status,
    }));

    // Belt Exam Rows
    const examRows = beltExamRegs.map((reg) => ({
      examTitle: reg.beltExam.title,
      examDate: formatDateOnly(reg.beltExam.examDate),
      studentCode: reg.student.studentCode,
      studentName: reg.student.fullName,
      currentBelt: BELT_LABELS[reg.currentBelt],
      targetBelt: BELT_LABELS[reg.targetBelt],
      writtenScore: reg.writtenScore !== null ? String(reg.writtenScore) : '—',
      practicalScore:
        reg.practicalScore !== null ? String(reg.practicalScore) : '—',
      result: reg.result,
    }));

    // Tournament Rows + Medal Tally
    let goldCount = 0;
    let silverCount = 0;
    let bronzeCount = 0;

    const tournamentRows = tournamentRegs.map((reg) => {
      if (reg.result?.medal === 'GOLD') goldCount += 1;
      if (reg.result?.medal === 'SILVER') silverCount += 1;
      if (reg.result?.medal === 'BRONZE') bronzeCount += 1;

      return {
        tournamentName: reg.tournament.name,
        startDate: formatDateOnly(reg.tournament.startDate),
        level: reg.tournament.level,
        studentCode: reg.student.studentCode,
        studentName: reg.student.fullName,
        categories: reg.categories.join(', '),
        parentPermission: reg.parentPermission,
        feePaid: reg.feePaid ? 'Paid' : 'Pending',
        medal: reg.result ? MEDAL_LABELS[reg.result.medal] : 'Pending',
      };
    });

    res.status(200).json({
      success: true,
      month: monthParam,
      kpis: {
        totalStudents: students.length,
        activeStudents: students.filter((s) => s.status === 'ACTIVE').length,
        avgAttendancePct,
        collectedTotal,
        pendingTotal,
        examsPassed: beltExamRegs.filter((r) => r.result === 'PASS').length,
        totalMedals: goldCount + silverCount + bronzeCount,
        goldCount,
        silverCount,
        bronzeCount,
      },
      studentRows,
      attendanceRows,
      feeRows,
      examRows,
      tournamentRows,
    });
  } catch (error) {
    console.error('getReportsSummary error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate academy reports.',
    });
  }
}