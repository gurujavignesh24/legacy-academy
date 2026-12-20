import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type {
  BeltLevel,
  FeeStatus,
  Gender,
  MedalType,
  PermissionStatus,
  StudentStatus,
} from '@prisma/client';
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

const LABEL_TO_BELT: Record<string, BeltLevel> = {
  'White Belt': 'WHITE',
  'Yellow Belt': 'YELLOW',
  'Orange Belt': 'ORANGE',
  'Green Belt': 'GREEN',
  'Blue Belt': 'BLUE',
  'Purple Belt': 'PURPLE',
  'Brown Belt': 'BROWN',
  'Black Belt': 'BLACK',
  WHITE: 'WHITE',
  YELLOW: 'YELLOW',
  ORANGE: 'ORANGE',
  GREEN: 'GREEN',
  BLUE: 'BLUE',
  PURPLE: 'PURPLE',
  BROWN: 'BROWN',
  BLACK: 'BLACK',
};

const GENDER_TO_LABEL: Record<Gender, 'Male' | 'Female' | 'Other'> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
};

const LABEL_TO_GENDER: Record<string, Gender> = {
  Male: 'MALE',
  Female: 'FEMALE',
  Other: 'OTHER',
  MALE: 'MALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
};

const admissionSchema = z.object({
  fullName: z.string().trim().min(2, 'Student full name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Other', 'MALE', 'FEMALE', 'OTHER']),
  beltLevel: z.string().min(1, 'Belt level is required'),
  batchId: z.string().min(1, 'Please select a batch'),
  admissionDate: z.string().min(1, 'Admission date is required'),
  monthlyFee: z.number().int().nonnegative().optional().default(500),
  parentName: z.string().trim().min(2, 'Parent full name is required'),
  parentPhone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Parent mobile number must be exactly 10 digits'),
  parentEmail: z.string().trim().optional().default(''),
  emergencyContact: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  medicalNotes: z.string().trim().optional().default(''),
  photoUrl: z.string().optional(),
  admissionFee: z.number().int().nonnegative().optional().default(1500),
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(2, 'Student full name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['Male', 'Female', 'Other', 'MALE', 'FEMALE', 'OTHER']),
  beltLevel: z.string().min(1, 'Belt level is required'),
  batchId: z.string().optional().default(''),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']),
  monthlyFee: z.number().int().nonnegative('Monthly fee must be 0 or greater'),
  emergencyContact: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  medicalNotes: z.string().trim().optional().default(''),
  photoUrl: z.string().nullable().optional(),
});

const statusUpdateSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE']),
});

const monthlyFeeUpdateSchema = z.object({
  monthlyFee: z
    .number()
    .int()
    .nonnegative('Monthly fee must be 0 or greater'),
});

const beltHistoryCreateSchema = z.object({
  beltLevel: z.string().min(1, 'Belt level is required'),
  achievedDate: z.string().min(1, 'Achieved date is required'),
  certificateNumber: z.string().trim().optional().default(''),
  certificateUrl: z.string().nullable().optional(),
  remarks: z.string().trim().optional().default(''),
  updateCurrentBelt: z.boolean().optional().default(true),
});

const tournamentRegisterSchema = z.object({
  tournamentId: z.string().min(1, 'Please select a tournament'),
  categories: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one category (e.g., Kata or Kumite)'),
  feePaid: z.boolean().optional().default(false),
  parentPermission: z
    .enum(['PENDING', 'APPROVED', 'DECLINED'])
    .optional()
    .default('PENDING'),
});

const tournamentRegistrationUpdateSchema = z.object({
  feePaid: z.boolean().optional(),
  parentPermission: z.enum(['PENDING', 'APPROVED', 'DECLINED']).optional(),
  categories: z.array(z.string().trim().min(1)).min(1).optional(),
});

const tournamentResultUpsertSchema = z.object({
  category: z.string().trim().min(1, 'Category is required'),
  medal: z.enum(['GOLD', 'SILVER', 'BRONZE', 'PARTICIPATION']),
  certificateUrl: z.string().nullable().optional(),
  remarks: z.string().trim().optional().default(''),
});

const achievementCreateSchema = z.object({
  title: z.string().trim().min(2, 'Achievement title is required'),
  eventName: z.string().trim().min(2, 'Event name is required'),
  achievedDate: z.string().min(1, 'Achieved date is required'),
  category: z.string().trim().optional().default(''),
  issuedBy: z.string().trim().optional().default(''),
  certificateUrl: z.string().nullable().optional(),
});

async function generateNextStudentCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `LEG-${year}-`;

  const existingCodes = await prisma.student.findMany({
    where: { studentCode: { startsWith: prefix } },
    select: { studentCode: true },
  });

  let maxNum = 0;
  for (const row of existingCodes) {
    const suffix = Number(row.studentCode.slice(prefix.length));
    if (!Number.isNaN(suffix) && suffix > maxNum) {
      maxNum = suffix;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

function deriveFeeStatus(statuses: FeeStatus[]): 'PAID' | 'PENDING' | 'OVERDUE' {
  if (statuses.includes('OVERDUE')) return 'OVERDUE';
  if (statuses.includes('PENDING')) return 'PENDING';
  return 'PAID';
}

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

export async function listStudents(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [students, batches] = await Promise.all([
      prisma.student.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          batch: true,
          parent: {
            include: {
              user: {
                select: {
                  fullName: true,
                  phone: true,
                  email: true,
                },
              },
            },
          },
          feeRecords: {
            where: { feeType: 'MONTHLY' },
            select: { status: true },
          },
          attendances: {
            where: { date: { gte: monthStart } },
            select: { status: true },
          },
        },
      }),
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const formattedStudents = students.map((student) => {
      const totalAttendance = student.attendances.length;
      const presentCount = student.attendances.filter(
        (a) => a.status === 'PRESENT'
      ).length;
      const monthlyAttendancePct =
        totalAttendance > 0
          ? Math.round((presentCount / totalAttendance) * 100)
          : student.status === 'ACTIVE'
            ? 100
            : 0;

      return {
        id: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        dateOfBirth: formatDateOnly(student.dateOfBirth),
        gender: GENDER_TO_LABEL[student.gender],
        beltLevel: BELT_TO_LABEL[student.currentBelt],
        batchId: student.batchId ?? '',
        batchName: student.batch
          ? `${student.batch.name} (${student.batch.timing})`
          : 'Unassigned',
        admissionDate: formatDateOnly(student.admissionDate),
        monthlyFee: student.monthlyFee,
        parentId: student.parentId,
        parentName: student.parent.user.fullName,
        parentPhone: student.parent.user.phone,
        parentEmail: student.parent.user.email ?? 'Not provided',
        emergencyContact:
          student.emergencyContact ||
          student.parent.emergencyPhone ||
          student.parent.user.phone,
        address: student.address || student.parent.address || 'Visakhapatnam',
        medicalNotes: student.medicalNotes || 'None',
        photoUrl: student.photoUrl ?? undefined,
        status: student.status,
        feeStatus: deriveFeeStatus(student.feeRecords.map((f) => f.status)),
        monthlyAttendancePct,
      };
    });

    const formattedBatches = batches.map((b) => ({
      id: b.id,
      name: b.name,
      timing: b.timing,
      label: `${b.name} (${b.timing})`,
    }));

    res.status(200).json({
      success: true,
      students: formattedStudents,
      batches: formattedBatches,
    });
  } catch (error) {
    console.error('listStudents error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load students from database.',
    });
  }
}

export async function getAdmissionFormOptions(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const [batches, parents, nextStudentCode] = await Promise.all([
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.parent.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              fullName: true,
              phone: true,
              email: true,
            },
          },
        },
      }),
      generateNextStudentCode(),
    ]);

    res.status(200).json({
      success: true,
      nextStudentCode,
      batches: batches.map((b) => ({
        id: b.id,
        name: b.name,
        timing: b.timing,
        label: `${b.name} (${b.timing})`,
      })),
      parents: parents.map((p) => ({
        id: p.id,
        name: p.user.fullName,
        phone: p.user.phone,
        email: p.user.email ?? '',
        address: p.address ?? '',
      })),
    });
  } catch (error) {
    console.error('getAdmissionFormOptions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load admission form options.',
    });
  }
}

export async function createStudentAdmission(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = admissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid admission details.',
    });
    return;
  }

  const data = parsed.data;
  const normalizedBelt = LABEL_TO_BELT[data.beltLevel];
  const normalizedGender = LABEL_TO_GENDER[data.gender];

  if (!normalizedBelt) {
    res.status(400).json({
      success: false,
      message: 'Invalid belt level selected.',
    });
    return;
  }

  const cleanEmail = data.parentEmail.trim().toLowerCase() || null;

  try {
    const batch = await prisma.batch.findUnique({
      where: { id: data.batchId },
    });

    if (!batch) {
      res.status(400).json({
        success: false,
        message: 'Selected batch was not found.',
      });
      return;
    }

    if (cleanEmail) {
      const emailOwner = await prisma.user.findUnique({
        where: { email: cleanEmail },
      });
      if (emailOwner && emailOwner.phone !== data.parentPhone) {
        res.status(400).json({
          success: false,
          message:
            'This parent email is already linked to another mobile number.',
        });
        return;
      }
    }

    const studentCode = await generateNextStudentCode();
    const defaultPasswordHash = await bcrypt.hash('Parent@123', 10);

    const result = await prisma.$transaction(async (tx) => {
      let existingUser = await tx.user.findUnique({
        where: { phone: data.parentPhone },
        include: { parentProfile: true },
      });

      let parentId: string;
      let parentAccountCreated = false;

      if (existingUser) {
        if (existingUser.parentProfile) {
          parentId = existingUser.parentProfile.id;
        } else {
          const createdProfile = await tx.parent.create({
            data: {
              userId: existingUser.id,
              address: data.address || 'Visakhapatnam',
              emergencyPhone: data.emergencyContact || data.parentPhone,
            },
          });
          parentId = createdProfile.id;
        }
      } else {
        const newUser = await tx.user.create({
          data: {
            fullName: data.parentName,
            phone: data.parentPhone,
            email: cleanEmail,
            passwordHash: defaultPasswordHash,
            role: 'PARENT',
            isActive: true,
          },
        });

        const newParent = await tx.parent.create({
          data: {
            userId: newUser.id,
            address: data.address || 'Visakhapatnam',
            emergencyPhone: data.emergencyContact || data.parentPhone,
          },
        });

        parentId = newParent.id;
        parentAccountCreated = true;
      }

      const admissionDateObj = new Date(data.admissionDate);
      const student = await tx.student.create({
        data: {
          studentCode,
          fullName: data.fullName,
          dateOfBirth: new Date(data.dateOfBirth),
          gender: normalizedGender,
          currentBelt: normalizedBelt,
          admissionDate: admissionDateObj,
          monthlyFee: data.monthlyFee,
          photoUrl: data.photoUrl || null,
          address: data.address || 'Visakhapatnam',
          emergencyContact: data.emergencyContact || data.parentPhone,
          medicalNotes: data.medicalNotes || 'None',
          status: 'ACTIVE',
          parentId,
          batchId: batch.id,
        },
        include: {
          batch: true,
          parent: { include: { user: true } },
        },
      });

      await tx.admission.create({
        data: {
          studentId: student.id,
          admissionFee: data.admissionFee,
          admissionDate: admissionDateObj,
          formNumber: studentCode,
        },
      });

      if (data.admissionFee > 0) {
        const admissionFeeStruct = await tx.feeStructure.findFirst({
          where: { feeType: 'ADMISSION', isActive: true },
        });

        const billingMonth = data.admissionDate.slice(0, 7);
        await tx.feeRecord.create({
          data: {
            studentId: student.id,
            feeStructureId: admissionFeeStruct?.id ?? null,
            feeType: 'ADMISSION',
            billingMonth,
            billingLabel: 'Admission Fee',
            amount: data.admissionFee,
            dueDate: admissionDateObj,
            status: 'PENDING',
          },
        });
      }

      return { student, parentAccountCreated };
    });

    res.status(201).json({
      success: true,
      parentAccountCreated: result.parentAccountCreated,
      defaultParentPassword: result.parentAccountCreated ? 'Parent@123' : undefined,
      student: {
        id: result.student.id,
        studentCode: result.student.studentCode,
        fullName: result.student.fullName,
        beltLevel: BELT_TO_LABEL[result.student.currentBelt],
        batchName: result.student.batch
          ? `${result.student.batch.name} (${result.student.batch.timing})`
          : 'Unassigned',
        monthlyFee: result.student.monthlyFee,
        parentName: result.student.parent.user.fullName,
        parentPhone: result.student.parent.user.phone,
      },
    });
  } catch (error) {
    console.error('createStudentAdmission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save student admission. Please try again.',
    });
  }
}

export async function updateStudent(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = updateStudentSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid student details.',
    });
    return;
  }

  const data = parsed.data;
  const normalizedBelt = LABEL_TO_BELT[data.beltLevel];
  const normalizedGender = LABEL_TO_GENDER[data.gender];

  if (!normalizedBelt) {
    res.status(400).json({
      success: false,
      message: 'Invalid belt level selected.',
    });
    return;
  }

  try {
    if (data.batchId) {
      const batch = await prisma.batch.findUnique({
        where: { id: data.batchId },
        select: { id: true },
      });
      if (!batch) {
        res.status(400).json({
          success: false,
          message: 'Selected batch was not found.',
        });
        return;
      }
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const updated = await prisma.student.update({
      where: { id: studentId },
      data: {
        fullName: data.fullName,
        dateOfBirth: new Date(data.dateOfBirth),
        gender: normalizedGender,
        currentBelt: normalizedBelt,
        batchId: data.batchId || null,
        status: data.status as StudentStatus,
        monthlyFee: data.monthlyFee,
        emergencyContact: data.emergencyContact || null,
        address: data.address || null,
        medicalNotes: data.medicalNotes || 'None',
        ...(data.photoUrl !== undefined ? { photoUrl: data.photoUrl } : {}),
      },
      include: {
        batch: true,
        parent: {
          include: {
            user: {
              select: {
                fullName: true,
                phone: true,
                email: true,
              },
            },
          },
        },
        feeRecords: {
          where: { feeType: 'MONTHLY' },
          select: { status: true },
        },
        attendances: {
          where: { date: { gte: monthStart } },
          select: { status: true },
        },
      },
    });

    const totalAttendance = updated.attendances.length;
    const presentCount = updated.attendances.filter(
      (a) => a.status === 'PRESENT'
    ).length;
    const monthlyAttendancePct =
      totalAttendance > 0
        ? Math.round((presentCount / totalAttendance) * 100)
        : updated.status === 'ACTIVE'
          ? 100
          : 0;

    res.status(200).json({
      success: true,
      student: {
        id: updated.id,
        studentCode: updated.studentCode,
        fullName: updated.fullName,
        dateOfBirth: formatDateOnly(updated.dateOfBirth),
        gender: GENDER_TO_LABEL[updated.gender],
        beltLevel: BELT_TO_LABEL[updated.currentBelt],
        batchId: updated.batchId ?? '',
        batchName: updated.batch
          ? `${updated.batch.name} (${updated.batch.timing})`
          : 'Unassigned',
        admissionDate: formatDateOnly(updated.admissionDate),
        monthlyFee: updated.monthlyFee,
        parentId: updated.parentId,
        parentName: updated.parent.user.fullName,
        parentPhone: updated.parent.user.phone,
        parentEmail: updated.parent.user.email ?? 'Not provided',
        emergencyContact:
          updated.emergencyContact ||
          updated.parent.emergencyPhone ||
          updated.parent.user.phone,
        address: updated.address || updated.parent.address || 'Visakhapatnam',
        medicalNotes: updated.medicalNotes || 'None',
        photoUrl: updated.photoUrl ?? undefined,
        status: updated.status,
        feeStatus: deriveFeeStatus(updated.feeRecords.map((f) => f.status)),
        monthlyAttendancePct,
      },
    });
  } catch (error) {
    console.error('updateStudent error:', error);
    res.status(404).json({
      success: false,
      message: 'Student not found or could not be updated.',
    });
  }
}

export async function updateStudentStatus(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = statusUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Status must be ACTIVE, INACTIVE, or ON_LEAVE.',
    });
    return;
  }

  try {
    const updated = await prisma.student.update({
      where: { id: studentId },
      data: { status: parsed.data.status as StudentStatus },
      select: { id: true, studentCode: true, status: true },
    });

    res.status(200).json({
      success: true,
      student: updated,
    });
  } catch (error) {
    console.error('updateStudentStatus error:', error);
    res.status(404).json({
      success: false,
      message: 'Student not found.',
    });
  }
}

export async function updateStudentFee(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = monthlyFeeUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message:
        parsed.error.issues[0]?.message || 'Monthly fee must be 0 or greater.',
    });
    return;
  }

  try {
    const updated = await prisma.student.update({
      where: { id: studentId },
      data: { monthlyFee: parsed.data.monthlyFee },
      select: { id: true, studentCode: true, monthlyFee: true },
    });

    res.status(200).json({
      success: true,
      student: updated,
    });
  } catch (error) {
    console.error('updateStudentFee error:', error);
    res.status(404).json({
      success: false,
      message: 'Student not found.',
    });
  }
}

export async function deleteStudent(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        parentId: true,
        parent: {
          select: {
            userId: true,
            user: { select: { role: true } },
          },
        },
      },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.student.delete({
        where: { id: studentId },
      });

      const remainingStudents = await tx.student.count({
        where: { parentId: student.parentId },
      });

      if (remainingStudents === 0 && student.parent.user.role === 'PARENT') {
        await tx.user.delete({
          where: { id: student.parent.userId },
        });
      }
    });

    res.status(200).json({
      success: true,
      message: 'Student deleted successfully.',
    });
  } catch (error) {
    console.error('deleteStudent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete student.',
    });
  }
}

// ==========================================
// BELT HISTORY & CERTIFICATES
// ==========================================

export async function getStudentBeltHistory(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);

  try {
    const records = await prisma.beltHistory.findMany({
      where: { studentId },
      orderBy: [{ achievedDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.status(200).json({
      success: true,
      history: records.map((r) => ({
        id: r.id,
        beltLevel: BELT_TO_LABEL[r.beltLevel],
        achievedDate: formatDateOnly(r.achievedDate),
        certificateNumber: r.certificateNumber ?? '',
        certificateUrl: r.certificateUrl ?? '',
        remarks: r.remarks ?? '',
      })),
    });
  } catch (error) {
    console.error('getStudentBeltHistory error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load belt history.',
    });
  }
}

export async function addStudentBeltHistory(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = beltHistoryCreateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid belt history details.',
    });
    return;
  }

  const data = parsed.data;
  const normalizedBelt = LABEL_TO_BELT[data.beltLevel];
  if (!normalizedBelt) {
    res.status(400).json({
      success: false,
      message: 'Invalid belt level selected.',
    });
    return;
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const entry = await tx.beltHistory.create({
        data: {
          studentId,
          beltLevel: normalizedBelt,
          achievedDate: new Date(data.achievedDate),
          certificateNumber: data.certificateNumber || null,
          certificateUrl: data.certificateUrl || null,
          remarks: data.remarks || null,
        },
      });

      if (data.updateCurrentBelt) {
        await tx.student.update({
          where: { id: studentId },
          data: { currentBelt: normalizedBelt },
        });
      }

      return entry;
    });

    res.status(201).json({
      success: true,
      entry: {
        id: created.id,
        beltLevel: BELT_TO_LABEL[created.beltLevel],
        achievedDate: formatDateOnly(created.achievedDate),
        certificateNumber: created.certificateNumber ?? '',
        certificateUrl: created.certificateUrl ?? '',
        remarks: created.remarks ?? '',
      },
      updatedBeltLevel: data.updateCurrentBelt
        ? BELT_TO_LABEL[normalizedBelt]
        : undefined,
    });
  } catch (error) {
    console.error('addStudentBeltHistory error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save belt grade record.',
    });
  }
}

export async function deleteStudentBeltHistory(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const historyId = String(req.params.historyId);

  try {
    const existing = await prisma.beltHistory.findFirst({
      where: { id: historyId, studentId },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Belt history record not found.',
      });
      return;
    }

    await prisma.beltHistory.delete({ where: { id: historyId } });

    res.status(200).json({
      success: true,
      message: 'Belt history record deleted.',
    });
  } catch (error) {
    console.error('deleteStudentBeltHistory error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete belt history record.',
    });
  }
}

// ==========================================
// TOURNAMENTS (PER-EVENT FEE, MEDAL & CERTIFICATE)
// ==========================================

export async function getStudentTournaments(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);

  try {
    const [registrations, tournaments] = await Promise.all([
      prisma.tournamentRegistration.findMany({
        where: { studentId },
        orderBy: { tournament: { startDate: 'desc' } },
        include: {
          tournament: true,
          result: true,
        },
      }),
      prisma.tournament.findMany({
        orderBy: { startDate: 'desc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      registrations: registrations.map((reg) => ({
        id: reg.id,
        tournamentId: reg.tournamentId,
        tournamentName: reg.tournament.name,
        startDate: formatDateOnly(reg.tournament.startDate),
        venue: reg.tournament.venue,
        level: reg.tournament.level,
        entryFee: reg.tournament.entryFee,
        status: reg.tournament.status,
        categories: reg.categories,
        parentPermission: reg.parentPermission,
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
      })),
      availableTournaments: tournaments.map((t) => ({
        id: t.id,
        name: t.name,
        startDate: formatDateOnly(t.startDate),
        venue: t.venue,
        level: t.level,
        entryFee: t.entryFee,
        status: t.status,
      })),
    });
  } catch (error) {
    console.error('getStudentTournaments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load student tournament records.',
    });
  }
}

export async function registerStudentTournament(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = tournamentRegisterSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message:
        parsed.error.issues[0]?.message || 'Invalid tournament registration.',
    });
    return;
  }

  const data = parsed.data;

  try {
    const reg = await prisma.tournamentRegistration.upsert({
      where: {
        tournamentId_studentId: {
          tournamentId: data.tournamentId,
          studentId,
        },
      },
      update: {
        categories: data.categories,
        feePaid: data.feePaid,
        parentPermission: data.parentPermission as PermissionStatus,
      },
      create: {
        tournamentId: data.tournamentId,
        studentId,
        categories: data.categories,
        feePaid: data.feePaid,
        parentPermission: data.parentPermission as PermissionStatus,
      },
      include: {
        tournament: true,
        result: true,
      },
    });

    res.status(201).json({
      success: true,
      registration: {
        id: reg.id,
        tournamentId: reg.tournamentId,
        tournamentName: reg.tournament.name,
        startDate: formatDateOnly(reg.tournament.startDate),
        venue: reg.tournament.venue,
        level: reg.tournament.level,
        entryFee: reg.tournament.entryFee,
        status: reg.tournament.status,
        categories: reg.categories,
        parentPermission: reg.parentPermission,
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
      },
    });
  } catch (error) {
    console.error('registerStudentTournament error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register student for tournament.',
    });
  }
}

export async function updateStudentTournamentRegistration(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const registrationId = String(req.params.registrationId);
  const parsed = tournamentRegistrationUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid tournament registration update.',
    });
    return;
  }

  try {
    const existing = await prisma.tournamentRegistration.findFirst({
      where: { id: registrationId, studentId },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Tournament registration not found.',
      });
      return;
    }

    const updated = await prisma.tournamentRegistration.update({
      where: { id: registrationId },
      data: {
        ...(parsed.data.feePaid !== undefined
          ? { feePaid: parsed.data.feePaid }
          : {}),
        ...(parsed.data.parentPermission !== undefined
          ? {
              parentPermission: parsed.data.parentPermission as PermissionStatus,
              permissionAt: new Date(),
            }
          : {}),
        ...(parsed.data.categories !== undefined
          ? { categories: parsed.data.categories }
          : {}),
      },
      include: {
        tournament: true,
        result: true,
      },
    });

    res.status(200).json({
      success: true,
      registration: {
        id: updated.id,
        tournamentId: updated.tournamentId,
        tournamentName: updated.tournament.name,
        startDate: formatDateOnly(updated.tournament.startDate),
        venue: updated.tournament.venue,
        level: updated.tournament.level,
        entryFee: updated.tournament.entryFee,
        status: updated.tournament.status,
        categories: updated.categories,
        parentPermission: updated.parentPermission,
        feePaid: updated.feePaid,
        result: updated.result
          ? {
              id: updated.result.id,
              category: updated.result.category,
              medal: updated.result.medal,
              certificateUrl: updated.result.certificateUrl ?? '',
              remarks: updated.result.remarks ?? '',
            }
          : null,
      },
    });
  } catch (error) {
    console.error('updateStudentTournamentRegistration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update tournament registration.',
    });
  }
}

export async function upsertStudentTournamentResult(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const registrationId = String(req.params.registrationId);
  const parsed = tournamentResultUpsertSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message:
        parsed.error.issues[0]?.message || 'Invalid tournament result details.',
    });
    return;
  }

  const data = parsed.data;

  try {
    const registration = await prisma.tournamentRegistration.findFirst({
      where: { id: registrationId, studentId },
      select: { id: true, tournamentId: true },
    });

    if (!registration) {
      res.status(404).json({
        success: false,
        message: 'Tournament registration not found.',
      });
      return;
    }

    const result = await prisma.tournamentResult.upsert({
      where: { registrationId: registration.id },
      update: {
        category: data.category,
        medal: data.medal as MedalType,
        remarks: data.remarks || null,
        ...(data.certificateUrl !== undefined
          ? { certificateUrl: data.certificateUrl }
          : {}),
      },
      create: {
        registrationId: registration.id,
        studentId,
        tournamentId: registration.tournamentId,
        category: data.category,
        medal: data.medal as MedalType,
        certificateUrl: data.certificateUrl || null,
        remarks: data.remarks || null,
      },
    });

    res.status(200).json({
      success: true,
      result: {
        id: result.id,
        category: result.category,
        medal: result.medal,
        certificateUrl: result.certificateUrl ?? '',
        remarks: result.remarks ?? '',
      },
    });
  } catch (error) {
    console.error('upsertStudentTournamentResult error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save tournament result and certificate.',
    });
  }
}

// ==========================================
// EXTRA ACHIEVEMENTS & CERTIFICATES
// ==========================================

export async function getStudentAchievements(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);

  try {
    const items = await prisma.achievement.findMany({
      where: { studentId },
      orderBy: [{ achievedDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.status(200).json({
      success: true,
      achievements: items.map((a) => ({
        id: a.id,
        title: a.title,
        eventName: a.eventName,
        achievedDate: formatDateOnly(a.achievedDate),
        category: a.category ?? '',
        issuedBy: a.issuedBy ?? '',
        certificateUrl: a.certificateUrl ?? '',
      })),
    });
  } catch (error) {
    console.error('getStudentAchievements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load achievements.',
    });
  }
}

export async function addStudentAchievement(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const parsed = achievementCreateSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid achievement details.',
    });
    return;
  }

  const data = parsed.data;

  try {
    const created = await prisma.achievement.create({
      data: {
        studentId,
        title: data.title,
        eventName: data.eventName,
        achievedDate: new Date(data.achievedDate),
        category: data.category || null,
        issuedBy: data.issuedBy || null,
        certificateUrl: data.certificateUrl || null,
      },
    });

    res.status(201).json({
      success: true,
      achievement: {
        id: created.id,
        title: created.title,
        eventName: created.eventName,
        achievedDate: formatDateOnly(created.achievedDate),
        category: created.category ?? '',
        issuedBy: created.issuedBy ?? '',
        certificateUrl: created.certificateUrl ?? '',
      },
    });
  } catch (error) {
    console.error('addStudentAchievement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save achievement.',
    });
  }
}

export async function deleteStudentAchievement(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const studentId = String(req.params.id);
  const achievementId = String(req.params.achievementId);

  try {
    const existing = await prisma.achievement.findFirst({
      where: { id: achievementId, studentId },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Achievement not found.',
      });
      return;
    }

    await prisma.achievement.delete({ where: { id: achievementId } });

    res.status(200).json({
      success: true,
      message: 'Achievement deleted.',
    });
  } catch (error) {
    console.error('deleteStudentAchievement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete achievement.',
    });
  }
}