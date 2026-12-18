import { Response } from 'express';
import { z } from 'zod';
import type { BeltLevel, ExamResult, ExamStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const BELT_ORDER: BeltLevel[] = [
  'WHITE',
  'YELLOW',
  'ORANGE',
  'GREEN',
  'BLUE',
  'PURPLE',
  'BROWN',
  'BLACK',
];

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

const createExamSchema = z.object({
  title: z.string().trim().min(3, 'Exam title is required'),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Exam date must be YYYY-MM-DD'),
  venue: z.string().trim().optional().default('Legacy Martial Arts Dojo'),
  examFee: z.number().int().nonnegative().optional().default(0),
  description: z.string().trim().optional().default(''),
});

const updateStatusSchema = z.object({
  status: z.enum(['UPCOMING', 'COMPLETED', 'CANCELLED']),
});

const registerStudentSchema = z.object({
  studentId: z.string().min(1, 'Please select a student'),
  targetBelt: z
    .enum([
      'WHITE',
      'YELLOW',
      'ORANGE',
      'GREEN',
      'BLUE',
      'PURPLE',
      'BROWN',
      'BLACK',
    ])
    .optional(),
});

const gradeRegistrationSchema = z.object({
  practicalScore: z.number().int().min(0).max(100).nullable().optional(),
  writtenScore: z.number().int().min(0).max(100).nullable().optional(),
  result: z.enum(['PENDING', 'PASS', 'FAIL']),
  remarks: z.string().trim().optional().default(''),
});

function getNextBelt(current: BeltLevel): BeltLevel {
  const idx = BELT_ORDER.indexOf(current);
  if (idx === -1 || idx >= BELT_ORDER.length - 1) return 'BLACK';
  return BELT_ORDER[idx + 1];
}

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

export async function listBeltExams(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const [exams, students] = await Promise.all([
      prisma.beltExam.findMany({
        orderBy: [{ examDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          registrations: {
            orderBy: { createdAt: 'asc' },
            include: {
              student: {
                select: {
                  id: true,
                  studentCode: true,
                  fullName: true,
                  currentBelt: true,
                },
              },
            },
          },
        },
      }),
      prisma.student.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { studentCode: 'asc' },
        select: {
          id: true,
          studentCode: true,
          fullName: true,
          currentBelt: true,
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      exams: exams.map((exam) => ({
        id: exam.id,
        title: exam.title,
        examDate: formatDateOnly(exam.examDate),
        venue: exam.venue || 'Legacy Martial Arts Dojo',
        examFee: exam.examFee,
        description: exam.description || '',
        status: exam.status,
        registrations: exam.registrations.map((reg) => ({
          id: reg.id,
          studentId: reg.student.id,
          studentCode: reg.student.studentCode,
          studentName: reg.student.fullName,
          currentBelt: reg.currentBelt,
          currentBeltLabel: BELT_LABELS[reg.currentBelt],
          targetBelt: reg.targetBelt,
          targetBeltLabel: BELT_LABELS[reg.targetBelt],
          practicalScore: reg.practicalScore,
          writtenScore: reg.writtenScore,
          result: reg.result,
          remarks: reg.remarks || '',
        })),
      })),
      students: students.map((s) => ({
        id: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        currentBelt: s.currentBelt,
        currentBeltLabel: BELT_LABELS[s.currentBelt],
        nextBelt: getNextBelt(s.currentBelt),
        nextBeltLabel: BELT_LABELS[getNextBelt(s.currentBelt)],
      })),
    });
  } catch (error) {
    console.error('listBeltExams error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load belt examinations.',
    });
  }
}

export async function createBeltExam(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = createExamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid exam details.',
    });
    return;
  }

  try {
    const created = await prisma.beltExam.create({
      data: {
        title: parsed.data.title,
        examDate: new Date(parsed.data.examDate),
        venue: parsed.data.venue || 'Legacy Martial Arts Dojo',
        examFee: parsed.data.examFee,
        description: parsed.data.description || null,
        status: 'UPCOMING',
      },
    });

    res.status(201).json({
      success: true,
      exam: {
        id: created.id,
        title: created.title,
        examDate: formatDateOnly(created.examDate),
        venue: created.venue || 'Legacy Martial Arts Dojo',
        examFee: created.examFee,
        description: created.description || '',
        status: created.status,
        registrations: [],
      },
    });
  } catch (error) {
    console.error('createBeltExam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to schedule belt exam.',
    });
  }
}

export async function updateBeltExamStatus(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const examId = String(req.params.id);
  const parsed = updateStatusSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid exam status.',
    });
    return;
  }

  try {
    const updated = await prisma.beltExam.update({
      where: { id: examId },
      data: { status: parsed.data.status as ExamStatus },
      select: { id: true, status: true },
    });

    res.status(200).json({ success: true, exam: updated });
  } catch (error) {
    console.error('updateBeltExamStatus error:', error);
    res.status(404).json({
      success: false,
      message: 'Belt exam not found.',
    });
  }
}

export async function registerStudentForExam(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const beltExamId = String(req.params.id);
  const parsed = registerStudentSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid registration data.',
    });
    return;
  }

  try {
    const [exam, student] = await Promise.all([
      prisma.beltExam.findUnique({ where: { id: beltExamId } }),
      prisma.student.findUnique({
        where: { id: parsed.data.studentId },
        select: {
          id: true,
          studentCode: true,
          fullName: true,
          currentBelt: true,
        },
      }),
    ]);

    if (!exam || !student) {
      res.status(404).json({
        success: false,
        message: 'Exam or student not found.',
      });
      return;
    }

    const existing = await prisma.beltExamRegistration.findUnique({
      where: {
        beltExamId_studentId: {
          beltExamId,
          studentId: student.id,
        },
      },
    });

    if (existing) {
      res.status(400).json({
        success: false,
        message: `${student.fullName} is already registered for this exam.`,
      });
      return;
    }

    const targetBelt = parsed.data.targetBelt ?? getNextBelt(student.currentBelt);

    const created = await prisma.beltExamRegistration.create({
      data: {
        beltExamId,
        studentId: student.id,
        currentBelt: student.currentBelt,
        targetBelt,
        isEligible: true,
        result: 'PENDING',
      },
    });

    res.status(201).json({
      success: true,
      registration: {
        id: created.id,
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.fullName,
        currentBelt: created.currentBelt,
        currentBeltLabel: BELT_LABELS[created.currentBelt],
        targetBelt: created.targetBelt,
        targetBeltLabel: BELT_LABELS[created.targetBelt],
        practicalScore: created.practicalScore,
        writtenScore: created.writtenScore,
        result: created.result,
        remarks: created.remarks || '',
      },
    });
  } catch (error) {
    console.error('registerStudentForExam error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register student for belt exam.',
    });
  }
}

export async function gradeExamRegistration(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const regId = String(req.params.regId);
  const parsed = gradeRegistrationSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid grading input.',
    });
    return;
  }

  const { practicalScore, writtenScore, result, remarks } = parsed.data;

  try {
    const existing = await prisma.beltExamRegistration.findUnique({
      where: { id: regId },
      include: { beltExam: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Exam registration not found.',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.beltExamRegistration.update({
        where: { id: regId },
        data: {
          practicalScore: practicalScore ?? null,
          writtenScore: writtenScore ?? null,
          result: result as ExamResult,
          remarks: remarks || null,
        },
      });

      // Automatically promote student & record BeltHistory when PASS is recorded
      if (result === 'PASS') {
        await tx.student.update({
          where: { id: existing.studentId },
          data: { currentBelt: existing.targetBelt },
        });

        const existingHistory = await tx.beltHistory.findFirst({
          where: {
            studentId: existing.studentId,
            beltExamId: existing.beltExamId,
          },
        });

        if (!existingHistory) {
          await tx.beltHistory.create({
            data: {
              studentId: existing.studentId,
              beltLevel: existing.targetBelt,
              achievedDate: existing.beltExam.examDate,
              beltExamId: existing.beltExamId,
              remarks:
                remarks || `Passed ${existing.beltExam.title}`,
            },
          });
        }
      }
    });

    res.status(200).json({
      success: true,
      promoted: result === 'PASS',
      registration: {
        id: regId,
        practicalScore: practicalScore ?? null,
        writtenScore: writtenScore ?? null,
        result,
        remarks,
      },
    });
  } catch (error) {
    console.error('gradeExamRegistration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save exam result.',
    });
  }
}

export async function removeExamRegistration(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const regId = String(req.params.regId);

  try {
    await prisma.beltExamRegistration.delete({
      where: { id: regId },
    });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('removeExamRegistration error:', error);
    res.status(404).json({
      success: false,
      message: 'Exam registration not found.',
    });
  }
}