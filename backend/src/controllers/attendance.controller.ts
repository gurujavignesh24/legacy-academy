import { Response } from 'express';
import { z } from 'zod';
import type { AttendanceStatus, BeltLevel } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const BELT_TO_LABEL: Record<BeltLevel, string> = {
  WHITE: 'White Belt',
  YELLOW: 'Yellow Belt',
  ORANGE: 'Orange Belt',
  GREEN: 'Green Belt',
  BLUE: 'Blue Belt',
  PURPLE: 'Purple Belt',
  BROWN: 'Brown Belt',
  BLACK: 'Black Belt',
};

const bulkAttendanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum(['PRESENT', 'ABSENT', 'LEAVE']),
      })
    )
    .min(1, 'Please mark attendance for at least one student'),
});

const qrCheckInSchema = z.object({
  code: z.string().trim().min(2, 'Student code or QR payload is required'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

function parseStudentCodeFromQr(rawCode: string): string {
  const trimmed = rawCode.trim().toUpperCase();
  if (trimmed.startsWith('LEGACY_ATTENDANCE:')) {
    return trimmed.replace('LEGACY_ATTENDANCE:', '').trim();
  }
  return trimmed;
}

export async function getDailyAttendance(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const dateParam =
    typeof req.query.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
      ? req.query.date
      : new Date().toISOString().split('T')[0];

  const batchIdParam =
    typeof req.query.batchId === 'string' && req.query.batchId !== 'ALL'
      ? req.query.batchId
      : undefined;

  const sessionDate = new Date(dateParam);

  try {
    const [batches, students, attendances] = await Promise.all([
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.student.findMany({
        where: {
          status: 'ACTIVE',
          ...(batchIdParam ? { batchId: batchIdParam } : {}),
        },
        orderBy: [{ studentCode: 'asc' }],
        include: { batch: true },
      }),
      prisma.attendance.findMany({
        where: {
          date: sessionDate,
          ...(batchIdParam ? { batchId: batchIdParam } : {}),
        },
        select: {
          studentId: true,
          status: true,
        },
      }),
    ]);

    const recordMap: Record<string, AttendanceStatus> = {};
    for (const row of attendances) {
      recordMap[row.studentId] = row.status;
    }

    res.status(200).json({
      success: true,
      date: dateParam,
      batches: batches.map((b) => ({
        id: b.id,
        name: b.name,
        timing: b.timing,
        label: `${b.name} (${b.timing})`,
      })),
      students: students.map((s) => ({
        id: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        beltLevel: BELT_TO_LABEL[s.currentBelt],
        batchId: s.batchId ?? '',
        batchName: s.batch
          ? `${s.batch.name} (${s.batch.timing})`
          : 'Unassigned',
      })),
      records: recordMap,
    });
  } catch (error) {
    console.error('getDailyAttendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load attendance session from database.',
    });
  }
}

export async function saveBulkAttendance(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = bulkAttendanceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid attendance payload.',
    });
    return;
  }

  const { date, records } = parsed.data;
  const sessionDate = new Date(date);
  const markedById = req.user?.userId ?? null;

  try {
    const studentIds = records.map((r) => r.studentId);
    const students = await prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, batchId: true },
    });

    const batchByStudent = new Map(students.map((s) => [s.id, s.batchId]));

    await prisma.$transaction(
      records.map((entry) =>
        prisma.attendance.upsert({
          where: {
            studentId_date: {
              studentId: entry.studentId,
              date: sessionDate,
            },
          },
          update: {
            status: entry.status as AttendanceStatus,
            batchId: batchByStudent.get(entry.studentId) ?? null,
            markedById,
          },
          create: {
            studentId: entry.studentId,
            batchId: batchByStudent.get(entry.studentId) ?? null,
            date: sessionDate,
            status: entry.status as AttendanceStatus,
            markedById,
          },
        })
      )
    );

    res.status(200).json({
      success: true,
      message: `Saved ${records.length} attendance records for ${date}.`,
    });
  } catch (error) {
    console.error('saveBulkAttendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save attendance records.',
    });
  }
}

export async function checkInByQr(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = qrCheckInSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid QR code.',
    });
    return;
  }

  const studentCode = parseStudentCodeFromQr(parsed.data.code);
  const dateStr =
    parsed.data.date || new Date().toISOString().split('T')[0];
  const sessionDate = new Date(dateStr);
  const markedById = req.user?.userId ?? null;

  try {
    const student = await prisma.student.findUnique({
      where: { studentCode },
      include: { batch: true },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        message: `No student found for code "${studentCode}".`,
      });
      return;
    }

    await prisma.attendance.upsert({
      where: {
        studentId_date: {
          studentId: student.id,
          date: sessionDate,
        },
      },
      update: {
        status: 'PRESENT',
        batchId: student.batchId ?? null,
        markedById,
      },
      create: {
        studentId: student.id,
        batchId: student.batchId ?? null,
        date: sessionDate,
        status: 'PRESENT',
        markedById,
      },
    });

    res.status(200).json({
      success: true,
      message: `Marked ${student.fullName} PRESENT for ${dateStr}.`,
      student: {
        id: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        beltLevel: BELT_TO_LABEL[student.currentBelt],
        batchName: student.batch
          ? `${student.batch.name} (${student.batch.timing})`
          : 'Unassigned',
      },
    });
  } catch (error) {
    console.error('checkInByQr error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check in student via QR.',
    });
  }
}