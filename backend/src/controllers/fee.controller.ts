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

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

function getCurrentBillingInfo() {
  const now = new Date();
  // Use IST (UTC+5:30) so monthly fees roll over on the 1st in India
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

/**
 * 1. Automatically generates the current month's PENDING fee for all ACTIVE
 *    students who have not yet been billed for this month.
 * 2. Automatically flips any unpaid PENDING monthly fees past their dueDate
 *    (in IST) to OVERDUE.
 */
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

  // Flip past-due PENDING monthly fees to OVERDUE automatically
  await prisma.feeRecord.updateMany({
    where: {
      feeType: 'MONTHLY',
      status: 'PENDING',
      dueDate: { lt: todayStart },
    },
    data: { status: 'OVERDUE' },
  });
}

export async function listFees(_req: AuthRequest, res: Response): Promise<void> {
  try {
    await ensureCurrentMonthFees();

    const [feeRecords, students] = await Promise.all([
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
    ]);

    const formattedFees = feeRecords.map((item) => {
      const latestPayment = item.payments[0];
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
      };
    });

    res.status(200).json({
      success: true,
      fees: formattedFees,
      students,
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

    const parentProfile = await prisma.parent.findUnique({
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
              },
            },
          },
        },
      },
    });

    const fees = (parentProfile?.students ?? []).flatMap((student) =>
      student.feeRecords.map((item) => {
        const latestPayment = item.payments[0];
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
        };
      })
    );

    res.status(200).json({
      success: true,
      fees,
    });
  } catch (error) {
    console.error('listParentFees error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load family fee history.',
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