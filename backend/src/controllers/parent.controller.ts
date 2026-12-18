import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { BeltLevel } from '@prisma/client';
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

const statusSchema = z.object({
  isActive: z.boolean(),
});

const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .trim()
    .min(6, 'Password must be at least 6 characters')
    .optional()
    .default('Parent@123'),
});

function formatDate(date: Date | null): string {
  if (!date) return 'Never logged in';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export async function listParentAccounts(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const parents = await prisma.parent.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        students: {
          orderBy: { studentCode: 'asc' },
          include: {
            batch: {
              select: { name: true, timing: true },
            },
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      parents: parents.map((p) => ({
        id: p.id,
        userId: p.user.id,
        fullName: p.user.fullName,
        phone: p.user.phone,
        email: p.user.email || 'Not provided',
        address: p.address || 'Visakhapatnam',
        emergencyPhone: p.emergencyPhone || p.user.phone,
        isActive: p.user.isActive,
        lastLoginAt: formatDate(p.user.lastLoginAt),
        createdAt: formatDate(p.user.createdAt),
        children: p.students.map((s) => ({
          id: s.id,
          studentCode: s.studentCode,
          fullName: s.fullName,
          beltLabel: BELT_LABELS[s.currentBelt],
          batchName: s.batch
            ? `${s.batch.name} (${s.batch.timing})`
            : 'Unassigned',
          status: s.status,
        })),
      })),
    });
  } catch (error) {
    console.error('listParentAccounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load parent accounts from database.',
    });
  }
}

export async function toggleParentActive(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parentId = String(req.params.id);
  const parsed = statusSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'isActive must be true or false.',
    });
    return;
  }

  try {
    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      select: { userId: true },
    });

    if (!parent) {
      res.status(404).json({
        success: false,
        message: 'Parent account not found.',
      });
      return;
    }

    await prisma.user.update({
      where: { id: parent.userId },
      data: { isActive: parsed.data.isActive },
    });

    res.status(200).json({
      success: true,
      parentId,
      isActive: parsed.data.isActive,
    });
  } catch (error) {
    console.error('toggleParentActive error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update parent account status.',
    });
  }
}

export async function resetParentPassword(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parentId = String(req.params.id);
  const parsed = resetPasswordSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid password.',
    });
    return;
  }

  try {
    const parent = await prisma.parent.findUnique({
      where: { id: parentId },
      include: { user: { select: { id: true, fullName: true, phone: true } } },
    });

    if (!parent) {
      res.status(404).json({
        success: false,
        message: 'Parent account not found.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);

    await prisma.user.update({
      where: { id: parent.user.id },
      data: { passwordHash },
    });

    res.status(200).json({
      success: true,
      message: `Password reset for ${parent.user.fullName} (${parent.user.phone}).`,
      temporaryPassword: parsed.data.newPassword,
    });
  } catch (error) {
    console.error('resetParentPassword error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset parent password.',
    });
  }
}