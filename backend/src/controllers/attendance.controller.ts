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

export async function getDailyAttendance(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const dateParam =
    typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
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
        batchName: s.batch ? `${s.batch.name} (${s.batch.timing})` : 'Unassigned',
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