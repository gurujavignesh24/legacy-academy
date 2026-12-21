import { Response } from 'express';
import { z } from 'zod';
import type { AnnouncementScope, BeltLevel, FeeStatus } from '@prisma/client';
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

const NEXT_BELT_TARGET: Record<BeltLevel, string> = {
  WHITE: 'Yellow Belt',
  YELLOW: 'Orange Belt',
  ORANGE: 'Green Belt',
  GREEN: 'Blue Belt',
  BLUE: 'Purple Belt',
  PURPLE: 'Brown Belt',
  BROWN: 'Black Belt',
  BLACK: 'Dan Grading',
};

const SCOPE_LABELS: Record<AnnouncementScope, string> = {
  ALL: 'All Batches',
  BATCH: 'Batch Notice',
  PENDING_FEES: 'Pending Parents',
};

const MON_TO_SUN_ORDER = [1, 2, 3, 4, 5, 6, 0];

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function deriveFeeStatus(statuses: FeeStatus[]): 'PAID' | 'PENDING' | 'OVERDUE' {
  if (statuses.includes('OVERDUE')) return 'OVERDUE';
  if (statuses.includes('PENDING')) return 'PENDING';
  return 'PAID';
}

export async function getAdminDashboard(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const todayDate = new Date(todayStr);

    // 6-month window start (first day of 5 months ago)
    const sixMonthsStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)
    );

    const [
      totalStudents,
      activeStudents,
      batches,
      todayAttendance,
      pendingMonthlyFees,
      recentAttendances,
      recentMonthlyFees,
      upcomingExams,
      upcomingTournaments,
      upcomingHolidays,
      recentStudents,
      recentAnnouncements,
    ] = await Promise.all([
      prisma.student.count(),
      prisma.student.count({ where: { status: 'ACTIVE' } }),
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: {
              students: { where: { status: 'ACTIVE' } },
            },
          },
        },
      }),
      prisma.attendance.findMany({
        where: { date: todayDate },
        select: { status: true },
      }),
      prisma.feeRecord.findMany({
        where: {
          feeType: 'MONTHLY',
          status: { in: ['PENDING', 'OVERDUE'] },
        },
        select: { amount: true, studentId: true },
      }),
      prisma.attendance.findMany({
        where: { date: { gte: sixMonthsStart } },
        select: { date: true, status: true },
      }),
      prisma.feeRecord.findMany({
        where: {
          feeType: 'MONTHLY',
          dueDate: { gte: sixMonthsStart },
        },
        select: { dueDate: true, status: true },
      }),
      prisma.beltExam.findMany({
        where: { examDate: { gte: todayDate }, status: 'UPCOMING' },
        orderBy: { examDate: 'asc' },
        take: 3,
      }),
      prisma.tournament.findMany({
        where: { startDate: { gte: todayDate }, status: 'UPCOMING' },
        orderBy: { startDate: 'asc' },
        take: 3,
      }),
      prisma.holidayEvent.findMany({
        where: { date: { gte: todayDate } },
        orderBy: { date: 'asc' },
        take: 3,
      }),
      prisma.student.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { batch: true },
      }),
      prisma.announcement.findMany({
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        take: 4,
        include: { targetBatch: true },
      }),
    ]);

    // Today's attendance summary
    const presentToday = todayAttendance.filter((a) => a.status === 'PRESENT').length;
    const absentToday = todayAttendance.filter((a) => a.status === 'ABSENT').length;
    const leaveToday = todayAttendance.filter((a) => a.status === 'LEAVE').length;
    const attendanceRateToday =
      activeStudents > 0
        ? Math.round((presentToday / activeStudents) * 1000) / 10
        : 0;

    // Pending monthly fees summary
    const pendingFeeAmount = pendingMonthlyFees.reduce(
      (sum, row) => sum + row.amount,
      0
    );
    const pendingStudentsCount = new Set(
      pendingMonthlyFees.map((row) => row.studentId)
    ).size;

    // Batch breakdown subtitle
    const batchBreakdown =
      batches.length > 0
        ? batches.map((b) => `${b._count.students} ${b.name}`).join(' • ')
        : 'No active batches';

    // Build 6-month analytics series
    const monthlyAnalytics = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const target = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)
      );
      const year = target.getUTCFullYear();
      const monthIndex = target.getUTCMonth();
      const monthLabel = target.toLocaleDateString('en-US', {
        month: 'short',
        timeZone: 'UTC',
      });

      const monthAtt = recentAttendances.filter(
        (a) =>
          a.date.getUTCFullYear() === year && a.date.getUTCMonth() === monthIndex
      );
      const attPct =
        monthAtt.length > 0
          ? Math.round(
              (monthAtt.filter((a) => a.status === 'PRESENT').length /
                monthAtt.length) *
                100
            )
          : 0;

      const monthFees = recentMonthlyFees.filter(
        (f) =>
          f.dueDate.getUTCFullYear() === year &&
          f.dueDate.getUTCMonth() === monthIndex
      );
      const feePct =
        monthFees.length > 0
          ? Math.round(
              (monthFees.filter((f) => f.status === 'PAID' || f.status === 'WAIVED')
                .length /
                monthFees.length) *
                100
            )
          : 0;

      monthlyAnalytics.push({
        month: monthLabel,
        attendancePct: attPct,
        feeCollectionPct: feePct,
      });
    }

    // Merge & sort upcoming events
    const mergedEvents = [
      ...upcomingExams.map((exam) => ({
        id: `exam-${exam.id}`,
        sortTime: exam.examDate.getTime(),
        title: exam.title,
        date: formatDisplayDate(exam.examDate),
        category: 'Belt Exam',
        detail: exam.description || exam.venue || 'Official belt grading session',
        type: 'exam' as const,
      })),
      ...upcomingTournaments.map((trn) => ({
        id: `trn-${trn.id}`,
        sortTime: trn.startDate.getTime(),
        title: trn.name,
        date: formatDisplayDate(trn.startDate),
        category: 'Tournament',
        detail: trn.venue,
        type: 'tournament' as const,
      })),
      ...upcomingHolidays.map((hol) => ({
        id: `hol-${hol.id}`,
        sortTime: hol.date.getTime(),
        title: hol.title,
        date: formatDisplayDate(hol.date),
        category: hol.eventType === 'HOLIDAY' ? 'Holiday' : 'Special Class',
        detail:
          hol.description ||
          (hol.eventType === 'HOLIDAY'
            ? 'No regular sessions scheduled'
            : 'Special academy training session'),
        type: 'holiday' as const,
      })),
    ]
      .sort((a, b) => a.sortTime - b.sortTime)
      .slice(0, 4)
      .map(({ sortTime: _ignore, ...rest }) => rest);

    res.status(200).json({
      success: true,
      kpis: {
        totalStudents,
        activeStudents,
        batchBreakdown,
        presentToday,
        absentToday,
        leaveToday,
        attendanceRateToday,
        pendingFeeAmount,
        pendingStudentsCount,
      },
      monthlyAnalytics,
      upcomingEvents: mergedEvents,
      recentAdmissions: recentStudents.map((student) => ({
        id: student.studentCode,
        name: student.fullName,
        batch: student.batch
          ? `${student.batch.name} (${student.batch.timing})`
          : 'Unassigned',
        belt: BELT_LABELS[student.currentBelt],
        date: formatDisplayDate(student.admissionDate),
        status: student.status,
      })),
      recentAnnouncements: recentAnnouncements.map((item) => ({
        id: item.id,
        title: item.title,
        target:
          item.targetScope === 'BATCH' && item.targetBatch
            ? item.targetBatch.name
            : SCOPE_LABELS[item.targetScope],
        date: formatDisplayDate(item.createdAt),
        summary: item.message,
      })),
    });
  } catch (error) {
    console.error('getAdminDashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load admin dashboard overview.',
    });
  }
}

export async function getParentDashboard(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  try {
    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const todayDate = new Date(now.toISOString().split('T')[0]);

    const [parentProfile, timetableEntries, announcements, nextExam, monthlyStructure] =
      await Promise.all([
        prisma.parent.findUnique({
          where: { userId: req.user.userId },
          include: {
            students: {
              orderBy: { createdAt: 'asc' },
              include: {
                batch: true,
                attendances: {
                  where: { date: { gte: monthStart } },
                  select: { status: true },
                },
                feeRecords: {
                  where: { feeType: 'MONTHLY' },
                  orderBy: { dueDate: 'desc' },
                  include: {
                    payments: {
                      orderBy: { paymentDate: 'desc' },
                      take: 1,
                    },
                  },
                },
                tournamentRegistrations: {
                  include: {
                    tournament: true,
                    result: true,
                  },
                  orderBy: { tournament: { startDate: 'desc' } },
                },
                achievements: {
                  orderBy: [{ achievedDate: 'desc' }, { createdAt: 'desc' }],
                },
                beltHistory: {
                  orderBy: [{ achievedDate: 'desc' }, { createdAt: 'desc' }],
                },
              },
            },
          },
        }),
        prisma.timetableEntry.findMany(),
        prisma.announcement.findMany({
          orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
          take: 6,
          include: { targetBatch: true },
        }),
        prisma.beltExam.findFirst({
          where: { examDate: { gte: todayDate }, status: 'UPCOMING' },
          orderBy: { examDate: 'asc' },
        }),
        prisma.feeStructure.findFirst({
          where: { feeType: 'MONTHLY', isActive: true },
        }),
      ]);

    const defaultMonthlyFee = monthlyStructure?.amount ?? 500;

    const sortedTimetable = [...timetableEntries]
      .sort(
        (a, b) =>
          MON_TO_SUN_ORDER.indexOf(a.dayOfWeek) -
          MON_TO_SUN_ORDER.indexOf(b.dayOfWeek)
      )
      .map((entry) => ({
        dayIndex: entry.dayOfWeek,
        day: entry.dayName,
        focus: entry.focus,
        isHoliday: entry.isHoliday,
      }));

    const childrenData: Record<string, unknown> = {};

    for (const student of parentProfile?.students ?? []) {
      const totalSessions = student.attendances.length;
      const presentDays = student.attendances.filter(
        (a) => a.status === 'PRESENT'
      ).length;
      const absentDays = student.attendances.filter(
        (a) => a.status === 'ABSENT'
      ).length;
      const leaveDays = student.attendances.filter(
        (a) => a.status === 'LEAVE'
      ).length;
      const attendancePct =
        totalSessions > 0 ? Math.round((presentDays / totalSessions) * 100) : 100;

      const feeStatus = deriveFeeStatus(student.feeRecords.map((f) => f.status));
      const pendingAmount = student.feeRecords
        .filter((f) => f.status === 'PENDING' || f.status === 'OVERDUE')
        .reduce((sum, f) => sum + f.amount, 0);

      const latestFeeAmount =
        student.monthlyFee ?? student.feeRecords[0]?.amount ?? defaultMonthlyFee;
      const latestPaidPayment = student.feeRecords
        .flatMap((f) => f.payments)
        .sort((a, b) => b.paymentDate.getTime() - a.paymentDate.getTime())[0];

      const beltHistory = student.beltHistory.map((bh) => ({
        id: bh.id,
        beltLevel: BELT_LABELS[bh.beltLevel],
        achievedDate: formatDisplayDate(bh.achievedDate),
        certificateNumber: bh.certificateNumber ?? '',
        certificateUrl: bh.certificateUrl ?? '',
        remarks: bh.remarks ?? '',
      }));

      const tournaments = student.tournamentRegistrations
        .filter((reg) => reg.tournament.status !== 'CANCELLED')
        .map((reg) => ({
          registrationId: reg.id,
          id: reg.tournament.id,
          name: reg.tournament.name,
          date: formatDisplayDate(reg.tournament.startDate),
          venue: reg.tournament.venue,
          entryFee: reg.tournament.entryFee,
          status: reg.tournament.status,
          categories: reg.categories,
          permissionStatus: reg.parentPermission,
          feePaid: reg.feePaid,
          result: reg.result
            ? {
                id: reg.result.id,
                category: reg.result.category,
                medal: reg.result.medal,
                certificateUrl: reg.result.certificateUrl ?? '',
                remarks: reg.result.remarks ?? '',
              }
            : null,
        }));

      const achievements = student.achievements.map((ach) => ({
        id: ach.id,
        title: ach.title,
        event: ach.eventName,
        date: formatDisplayDate(ach.achievedDate),
        medal: ach.category || 'Award',
        issuedBy: ach.issuedBy ?? '',
        certificateUrl: ach.certificateUrl ?? '',
      }));

      childrenData[student.id] = {
        studentStatus: student.status,
        attendancePct,
        presentDays,
        totalSessions,
        absentDays,
        leaveDays,
        feeStatus,
        monthlyFee: latestFeeAmount,
        pendingAmount,
        lastPaidDate: latestPaidPayment
          ? formatDisplayDate(latestPaidPayment.paymentDate)
          : 'No confirmed payments yet',
        nextBeltTarget: NEXT_BELT_TARGET[student.currentBelt],
        nextExamDate: nextExam ? formatDisplayDate(nextExam.examDate) : 'TBD',
        beltHistory,
        tournaments,
        achievements,
      };
    }

    res.status(200).json({
      success: true,
      childrenData,
      weeklyTimetable: sortedTimetable,
      announcements: announcements.map((notice) => ({
        id: notice.id,
        title: notice.title,
        date: formatDisplayDate(notice.createdAt),
        tag:
          notice.targetScope === 'BATCH' && notice.targetBatch
            ? notice.targetBatch.name
            : SCOPE_LABELS[notice.targetScope],
        message: notice.message,
      })),
    });
  } catch (error) {
    console.error('getParentDashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load parent dashboard records.',
    });
  }
}

export async function approveTournamentPermission(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const registrationId = String(req.params.registrationId);

  try {
    const parentProfile = await prisma.parent.findUnique({
      where: { userId: req.user.userId },
      select: { id: true },
    });

    if (!parentProfile) {
      res.status(403).json({
        success: false,
        message: 'Parent profile not found.',
      });
      return;
    }

    const registration = await prisma.tournamentRegistration.findUnique({
      where: { id: registrationId },
      include: {
        student: { select: { parentId: true } },
      },
    });

    if (!registration || registration.student.parentId !== parentProfile.id) {
      res.status(404).json({
        success: false,
        message: 'Tournament registration not found for your account.',
      });
      return;
    }

    await prisma.tournamentRegistration.update({
      where: { id: registrationId },
      data: {
        parentPermission: 'APPROVED',
        permissionAt: new Date(),
        permissionById: req.user.userId,
      },
    });

    res.status(200).json({
      success: true,
      registrationId,
      permissionStatus: 'APPROVED',
    });
  } catch (error) {
    console.error('approveTournamentPermission error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to save tournament permission.',
    });
  }
}

const updateParentProfileSchema = z.object({
  emergencyPhone: z
    .string()
    .trim()
    .min(8, 'Enter a valid emergency phone number')
    .max(20)
    .optional()
    .or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  occupation: z.string().trim().max(120).optional().or(z.literal('')),
});

export async function updateParentProfile(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = updateParentProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid profile details.',
    });
    return;
  }

  try {
    const updated = await prisma.parent.update({
      where: { userId: req.user.userId },
      data: {
        emergencyPhone: parsed.data.emergencyPhone || null,
        address: parsed.data.address || null,
        occupation: parsed.data.occupation || null,
      },
      select: {
        emergencyPhone: true,
        address: true,
        occupation: true,
      },
    });

    res.status(200).json({ success: true, profile: updated });
  } catch (error) {
    console.error('updateParentProfile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update parent contact details.',
    });
  }
}