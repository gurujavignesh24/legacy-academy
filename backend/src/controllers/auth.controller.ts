import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { BeltLevel } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or mobile number is required'),
  password: z.string().min(1, 'Password is required'),
});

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

async function buildSafeUserResponse(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      parentProfile: {
        include: {
          students: {
            orderBy: { createdAt: 'asc' },
            include: { batch: true },
          },
        },
      },
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email ?? '',
    phone: user.phone,
    role: user.role,
    children:
      user.role === 'PARENT'
        ? (user.parentProfile?.students ?? []).map((student) => ({
            id: student.id,
            studentCode: student.studentCode,
            fullName: student.fullName,
            beltLevel: BELT_LABELS[student.currentBelt],
            batchName: student.batch?.name ?? 'Unassigned',
            batchTiming: student.batch?.timing ?? 'TBD',
            status: student.status,
          }))
        : undefined,
  };
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid login input.',
    });
    return;
  }

  const { identifier, password } = parsed.data;
  const normalizedIdentifier = identifier.toLowerCase();

  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: normalizedIdentifier, mode: 'insensitive' } },
          { phone: identifier },
        ],
      },
    });

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email/mobile number or password.',
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: 'This account is inactive. Please contact the academy instructor.',
      });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email/mobile number or password.',
      });
      return;
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      res.status(500).json({
        success: false,
        message: 'JWT_SECRET is not configured on the server.',
      });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      secret,
      {
        expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
      }
    );

    const safeUser = await buildSafeUserResponse(user.id);

    res.status(200).json({
      success: true,
      token,
      user: safeUser,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to sign in right now. Please try again.',
    });
  }
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: 'Unauthorized',
    });
    return;
  }

  try {
    const safeUser = await buildSafeUserResponse(req.user.userId);
    if (!safeUser) {
      res.status(404).json({
        success: false,
        message: 'User account not found.',
      });
      return;
    }

    res.status(200).json({
      success: true,
      user: safeUser,
    });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to verify session.',
    });
  }
}