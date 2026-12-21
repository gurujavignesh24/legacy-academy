import { Response } from 'express';
import { z } from 'zod';
import type { PaymentMethod } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const METHOD_TO_LABEL: Record<PaymentMethod, string> = {
  UPI_PHONEPE: 'PhonePe / UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
};

const LABEL_TO_METHOD: Record<string, PaymentMethod> = {
  'PhonePe / UPI': 'UPI_PHONEPE',
  Cash: 'CASH',
  'Bank Transfer': 'BANK_TRANSFER',
};

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const createFeeSchema = z.object({
  studentId: z.string().min(1, 'Please select a student'),
  billingLabel: z.string().trim().min(2, 'Billing month/label is required'),
  amount: z.number().int().positive('Amount must be greater than 0'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
});

const confirmPaymentSchema = z.object({
  paymentMethod: z.enum(['PhonePe / UPI', 'Cash', 'Bank Transfer']),
  paymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Payment date must be YYYY-MM-DD'),
  referenceNote: z.string().trim().optional().default(''),
});

const updatePaymentSettingsSchema = z.object({
  upiId: z
    .string()
    .trim()
    .min(3, 'UPI ID is required')
    .max(120, 'UPI ID is too long'),
  payeeName: z
    .string()
    .trim()
    .min(2, 'Payee name is required')
    .max(120, 'Payee name is too long'),
  qrImageUrl: z.string().nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

const submitProofSchema = z.object({
  utrNumber: z
    .string()
    .trim()
    .min(4, 'Enter a valid UTR / transaction reference number')
    .max(80),
  screenshotUrl: z.string().min(10, 'Please upload a payment screenshot'),
  amountPaid: z.number().int().positive().optional(),
});

const rejectProofSchema = z.object({
  reviewNote: z
    .string()
    .trim()
    .max(300)
    .optional()
    .default('Screenshot or UTR could not be verified. Please re-upload.'),
});

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

function getCurrentBillingInfo() {
  const now = new Date();
  const istDate = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const year = istDate.getUTCFullYear();
  const monthIndex = istDate.getUTCMonth();
  const monthNumber = String(monthIndex + 1).padStart(2, '0');
  const dayNumber = String(istDate.getUTCDate()).padStart(2, '0');
  const billingMonth = `${year}-${monthNumber}`;
  const billingLabel = `${MONTH_NAMES[monthIndex]} ${year}`;
  const dueDate = new Date(`${year}-${monthNumber}-10T00:00:00.000Z`);
  const todayStart = new Date(
    `${year}-${monthNumber}-${dayNumber}T00:00:00.000Z`
  );
  return { billingMonth, billingLabel, dueDate, todayStart };
}

async function ensureCurrentMonthFees(): Promise<void> {
  const { billingMonth, billingLabel, dueDate, todayStart } =
    getCurrentBillingInfo();

  const unbilledStudents = await prisma.student.findMany({
    where: {
      status: 'ACTIVE',
      monthlyFee: { gt: 0 },
      OR: [
        { lastBilledMonth: null },
        { lastBilledMonth: { not: billingMonth } },
      ],
    },
    select: {
      id: true,
      monthlyFee: true,
    },
  });

  if (unbilledStudents.length > 0) {
    const structure = await prisma.feeStructure.findFirst({
      where: { feeType: 'MONTHLY', isActive: true },
      select: { id: true },
    });

    const existingRecords = await prisma.feeRecord.findMany({
      where: {
        feeType: 'MONTHLY',
        billingMonth,
        studentId: { in: unbilledStudents.map((s) => s.id) },
      },
      select: { studentId: true },
    });

    const alreadyHasRecord = new Set(existingRecords.map((r) => r.studentId));
    const recordsToCreate = unbilledStudents
      .filter((s) => !alreadyHasRecord.has(s.id))
      .map((s) => ({
        studentId: s.id,
        feeStructureId: structure?.id ?? null,
        feeType: 'MONTHLY' as const,
        billingMonth,
        billingLabel,
        amount: s.monthlyFee,
        dueDate,
        status: 'PENDING' as const,
      }));

    await prisma.$transaction(async (tx) => {
      if (recordsToCreate.length > 0) {
        await tx.feeRecord.createMany({ data: recordsToCreate });
      }

      await tx.student.updateMany({
        where: { id: { in: unbilledStudents.map((s) => s.id) } },
        data: { lastBilledMonth: billingMonth },
      });
    });
  }

  await prisma.feeRecord.updateMany({
    where: {
      feeType: 'MONTHLY',
      status: 'PENDING',
      dueDate: { lt: todayStart },
    },
    data: { status: 'OVERDUE' },
  });
}

export async function getPaymentSettings(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const settings = await prisma.paymentSettings.findUnique({
      where: { id: 'default' },
    });

    res.status(200).json({
      success: true,
      settings: settings
        ? {
            upiId: settings.upiId,
            payeeName: settings.payeeName,
            qrImageUrl: settings.qrImageUrl || '',
            notes: settings.notes || '',
            updatedAt: settings.updatedAt.toISOString(),
          }
        : {
            upiId: '',
            payeeName: 'Legacy Martial Arts Academy',
            qrImageUrl: '',
            notes: '',
            updatedAt: null,
          },
    });
  } catch (error) {
    console.error('getPaymentSettings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load UPI payment settings.',
    });
  }
}

export async function updatePaymentSettings(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = updatePaymentSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid UPI settings.',
    });
    return;
  }

  const { upiId, payeeName, qrImageUrl, notes } = parsed.data;

  try {
    const saved = await prisma.paymentSettings.upsert({
      where: { id: 'default' },
      update: {
        upiId,
        payeeName,
        qrImageUrl: qrImageUrl || null,
        notes: notes || null,
      },
      create: {
        id: 'default',
        upiId,
        payeeName,
        qrImageUrl: qrImageUrl || null,
        notes: notes || null,
      },
    });

    res.status(200).json({
      success: true,
      settings: {
        upiId: saved.upiId,
        payeeName: saved.payeeName,
        qrImageUrl: saved.qrImageUrl || '',
        notes: saved.notes || '',
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('updatePaymentSettings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save UPI payment settings.',
    });
  }
}

export async function listFees(_req: AuthRequest, res: Response): Promise<void> {
  try {
    await ensureCurrentMonthFees();

    const [feeRecords, students, paymentSettings] = await Promise.all([
      prisma.feeRecord.findMany({
        where: { feeType: 'MONTHLY' },
        orderBy: { createdAt: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              studentCode: true,
              fullName: true,
              parent: {
                select: {
                  user: {
                    select: {
                      fullName: true,
                      phone: true,
                    },
                  },
                },
              },
            },
          },
          payments: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          proofs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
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
          monthlyFee: true,
        },
      }),
      prisma.paymentSettings.findUnique({ where: { id: 'default' } }),
    ]);

    const formattedFees = feeRecords.map((item) => {
      const latestPayment = item.payments[0];
      const latestProof = item.proofs[0];
      return {
        id: item.id,
        studentId: item.student.id,
        studentCode: item.student.studentCode,
        studentName: item.student.fullName,
        parentName: item.student.parent.user.fullName,
        parentPhone: item.student.parent.user.phone,
        feeType: 'MONTHLY' as const,
        billingMonth: item.billingMonth,
        billingLabel: item.billingLabel,
        amount: item.amount,
        dueDate: formatDateOnly(item.dueDate),
        status:
          item.status === 'WAIVED'
            ? 'PAID'
            : (item.status as 'PAID' | 'PENDING' | 'OVERDUE'),
        paymentDate: latestPayment
          ? formatDateOnly(latestPayment.paymentDate)
          : undefined,
        paymentMethod: latestPayment
          ? METHOD_TO_LABEL[latestPayment.paymentMethod]
          : undefined,
        referenceNote: latestPayment
          ? latestPayment.transactionRef ||
            latestPayment.notes ||
            'Confirmed by instructor'
          : undefined,
        latestProof: latestProof
          ? {
              id: latestProof.id,
              amountPaid: latestProof.amountPaid,
              utrNumber: latestProof.utrNumber,
              screenshotUrl: latestProof.screenshotUrl,
              status: latestProof.status,
              reviewNote: latestProof.reviewNote || '',
              submittedAt: latestProof.createdAt.toISOString(),
            }
          : null,
      };
    });

    res.status(200).json({
      success: true,
      fees: formattedFees,
      students,
      paymentSettings: paymentSettings
        ? {
            upiId: paymentSettings.upiId,
            payeeName: paymentSettings.payeeName,
            qrImageUrl: paymentSettings.qrImageUrl || '',
            notes: paymentSettings.notes || '',
          }
        : null,
    });
  } catch (error) {
    console.error('listFees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load monthly fee records from database.',
    });
  }
}

export async function listParentFees(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  try {
    await ensureCurrentMonthFees();

    const [parentProfile, paymentSettings] = await Promise.all([
      prisma.parent.findUnique({
        where: { userId: req.user.userId },
        include: {
          students: {
            orderBy: { createdAt: 'asc' },
            include: {
              feeRecords: {
                where: { feeType: 'MONTHLY' },
                orderBy: { dueDate: 'desc' },
                include: {
                  payments: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                  },
                  proofs: {
                    orderBy: { createdAt: 'desc' },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      }),
      prisma.paymentSettings.findUnique({ where: { id: 'default' } }),
    ]);

    const fees = (parentProfile?.students ?? []).flatMap((student) =>
      student.feeRecords.map((item) => {
        const latestPayment = item.payments[0];
        const latestProof = item.proofs[0];
        return {
          id: item.id,
          studentId: student.id,
          studentCode: student.studentCode,
          studentName: student.fullName,
          billingMonth: item.billingMonth,
          billingLabel: item.billingLabel,
          amount: item.amount,
          dueDate: formatDateOnly(item.dueDate),
          status:
            item.status === 'WAIVED'
              ? 'PAID'
              : (item.status as 'PAID' | 'PENDING' | 'OVERDUE'),
          paymentDate: latestPayment
            ? formatDateOnly(latestPayment.paymentDate)
            : undefined,
          paymentMethod: latestPayment
            ? METHOD_TO_LABEL[latestPayment.paymentMethod]
            : undefined,
          referenceNote: latestPayment
            ? latestPayment.transactionRef ||
              latestPayment.notes ||
              'Confirmed by instructor'
            : undefined,
          latestProof: latestProof
            ? {
                id: latestProof.id,
                amountPaid: latestProof.amountPaid,
                utrNumber: latestProof.utrNumber,
                screenshotUrl: latestProof.screenshotUrl,
                status: latestProof.status,
                reviewNote: latestProof.reviewNote || '',
                submittedAt: latestProof.createdAt.toISOString(),
              }
            : null,
        };
      })
    );

    res.status(200).json({
      success: true,
      fees,
      paymentSettings: paymentSettings
        ? {
            upiId: paymentSettings.upiId,
            payeeName: paymentSettings.payeeName,
            qrImageUrl: paymentSettings.qrImageUrl || '',
            notes: paymentSettings.notes || '',
          }
        : null,
    });
  } catch (error) {
    console.error('listParentFees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load family fee history.',
    });
  }
}

export async function submitPaymentProof(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const feeRecordId = String(req.params.id);
  const parsed = submitProofSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid payment proof.',
    });
    return;
  }

  try {
    const [parentProfile, feeRecord] = await Promise.all([
      prisma.parent.findUnique({
        where: { userId: req.user.userId },
        select: { id: true },
      }),
      prisma.feeRecord.findUnique({
        where: { id: feeRecordId },
        include: { student: { select: { parentId: true } } },
      }),
    ]);

    if (
      !parentProfile ||
      !feeRecord ||
      feeRecord.student.parentId !== parentProfile.id
    ) {
      res.status(404).json({
        success: false,
        message: 'Fee record not found for this parent account.',
      });
      return;
    }

    if (feeRecord.status === 'PAID' || feeRecord.status === 'WAIVED') {
      res.status(400).json({
        success: false,
        message: 'This fee record is already confirmed as PAID.',
      });
      return;
    }

    const proof = await prisma.paymentProof.create({
      data: {
        feeRecordId,
        amountPaid: parsed.data.amountPaid ?? feeRecord.amount,
        utrNumber: parsed.data.utrNumber,
        screenshotUrl: parsed.data.screenshotUrl,
        status: 'PENDING_VERIFICATION',
      },
    });

    res.status(201).json({
      success: true,
      proof: {
        id: proof.id,
        amountPaid: proof.amountPaid,
        utrNumber: proof.utrNumber,
        screenshotUrl: proof.screenshotUrl,
        status: proof.status,
        reviewNote: '',
        submittedAt: proof.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error('submitPaymentProof error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit payment proof.',
    });
  }
}

export async function approvePaymentProof(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const proofId = String(req.params.proofId);

  try {
    const proof = await prisma.paymentProof.findUnique({
      where: { id: proofId },
      include: { feeRecord: true },
    });

    if (!proof) {
      res.status(404).json({
        success: false,
        message: 'Payment proof not found.',
      });
      return;
    }

    const now = new Date();

    await prisma.$transaction([
      prisma.paymentProof.update({
        where: { id: proofId },
        data: {
          status: 'APPROVED',
          reviewedById: req.user?.userId ?? null,
          reviewedAt: now,
          reviewNote: 'Verified and approved by instructor',
        },
      }),
      prisma.feeRecord.update({
        where: { id: proof.feeRecordId },
        data: { status: 'PAID' },
      }),
      prisma.payment.create({
        data: {
          feeRecordId: proof.feeRecordId,
          amountPaid: proof.amountPaid,
          paymentDate: now,
          paymentMethod: 'UPI_PHONEPE',
          transactionRef: proof.utrNumber,
          notes: `UPI proof verified (UTR: ${proof.utrNumber})`,
          confirmedById: req.user?.userId ?? null,
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      feeRecordId: proof.feeRecordId,
      paymentDate: formatDateOnly(now),
      paymentMethod: METHOD_TO_LABEL.UPI_PHONEPE,
      referenceNote: proof.utrNumber,
    });
  } catch (error) {
    console.error('approvePaymentProof error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve payment proof.',
    });
  }
}

export async function rejectPaymentProof(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const proofId = String(req.params.proofId);
  const parsed = rejectProofSchema.safeParse(req.body);
  const reviewNote = parsed.success
    ? parsed.data.reviewNote
    : 'Screenshot or UTR could not be verified. Please re-upload.';

  try {
    const proof = await prisma.paymentProof.findUnique({
      where: { id: proofId },
    });

    if (!proof) {
      res.status(404).json({
        success: false,
        message: 'Payment proof not found.',
      });
      return;
    }

    const updated = await prisma.paymentProof.update({
      where: { id: proofId },
      data: {
        status: 'REJECTED',
        reviewNote,
        reviewedById: req.user?.userId ?? null,
        reviewedAt: new Date(),
      },
    });

    res.status(200).json({
      success: true,
      proof: {
        id: updated.id,
        status: updated.status,
        reviewNote: updated.reviewNote || '',
      },
    });
  } catch (error) {
    console.error('rejectPaymentProof error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject payment proof.',
    });
  }
}

export async function createFeeRecord(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = createFeeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid fee record input.',
    });
    return;
  }

  const { studentId, billingLabel, amount, dueDate } = parsed.data;

  try {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        studentCode: true,
        fullName: true,
        parent: {
          select: {
            user: {
              select: {
                fullName: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      res.status(404).json({
        success: false,
        message: 'Selected student not found.',
      });
      return;
    }

    const structure = await prisma.feeStructure.findFirst({
      where: { feeType: 'MONTHLY', isActive: true },
    });

    const created = await prisma.feeRecord.create({
      data: {
        studentId: student.id,
        feeStructureId: structure?.id ?? null,
        feeType: 'MONTHLY',
        billingMonth: dueDate.slice(0, 7),
        billingLabel,
        amount,
        dueDate: new Date(dueDate),
        status: 'PENDING',
      },
    });

    res.status(201).json({
      success: true,
      fee: {
        id: created.id,
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.fullName,
        parentName: student.parent.user.fullName,
        parentPhone: student.parent.user.phone,
        feeType: 'MONTHLY',
        billingMonth: created.billingMonth,
        billingLabel: created.billingLabel,
        amount: created.amount,
        dueDate: formatDateOnly(created.dueDate),
        status: 'PENDING',
        latestProof: null,
      },
    });
  } catch (error) {
    console.error('createFeeRecord error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create monthly fee record.',
    });
  }
}

export async function confirmFeePayment(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const feeRecordId = String(req.params.id);
  const parsed = confirmPaymentSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid payment details.',
    });
    return;
  }

  const { paymentMethod, paymentDate, referenceNote } = parsed.data;
  const methodEnum = LABEL_TO_METHOD[paymentMethod];

  try {
    const existing = await prisma.feeRecord.findUnique({
      where: { id: feeRecordId },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Fee record not found.',
      });
      return;
    }

    if (existing.status === 'PAID') {
      res.status(400).json({
        success: false,
        message: 'This fee record has already been marked as PAID.',
      });
      return;
    }

    const noteText = referenceNote || 'Confirmed by instructor';

    await prisma.$transaction([
      prisma.feeRecord.update({
        where: { id: feeRecordId },
        data: { status: 'PAID' },
      }),
      prisma.payment.create({
        data: {
          feeRecordId,
          amountPaid: existing.amount,
          paymentDate: new Date(paymentDate),
          paymentMethod: methodEnum,
          transactionRef: referenceNote || null,
          notes: noteText,
          confirmedById: req.user?.userId ?? null,
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      payment: {
        feeRecordId,
        status: 'PAID',
        paymentDate,
        paymentMethod,
        referenceNote: noteText,
      },
    });
  } catch (error) {
    console.error('confirmFeePayment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to confirm payment.',
    });
  }
}

export async function deleteFeeRecord(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const feeRecordId = String(req.params.id);

  try {
    const existing = await prisma.feeRecord.findUnique({
      where: { id: feeRecordId },
      select: { id: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Fee record not found.',
      });
      return;
    }

    await prisma.feeRecord.delete({
      where: { id: feeRecordId },
    });

    res.status(200).json({
      success: true,
      message: 'Fee record deleted successfully.',
    });
  } catch (error) {
    console.error('deleteFeeRecord error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete fee record.',
    });
  }
}