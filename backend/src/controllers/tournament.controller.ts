import { Response } from 'express';
import { z } from 'zod';
import type {
  BeltLevel,
  MedalType,
  PermissionStatus,
  TournamentLevel,
  TournamentStatus,
} from '@prisma/client';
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

const LEVEL_LABELS: Record<TournamentLevel, string> = {
  DISTRICT: 'District Level',
  STATE: 'State Level',
  NATIONAL: 'National Level',
  INVITATIONAL: 'Invitational',
};

const MEDAL_LABELS: Record<MedalType, string> = {
  GOLD: 'Gold',
  SILVER: 'Silver',
  BRONZE: 'Bronze',
  PARTICIPATION: 'Participation',
};

const createTournamentSchema = z.object({
  name: z.string().trim().min(3, 'Tournament name is required'),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  venue: z.string().trim().min(2, 'Venue is required'),
  level: z
    .enum(['DISTRICT', 'STATE', 'NATIONAL', 'INVITATIONAL'])
    .default('DISTRICT'),
  registrationDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  entryFee: z.number().int().nonnegative().optional().default(0),
  description: z.string().trim().optional().default(''),
});

const updateStatusSchema = z.object({
  status: z.enum(['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED']),
});

const registerStudentSchema = z.object({
  studentId: z.string().min(1, 'Please select a student'),
  categories: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one category (e.g., Kata or Kumite)'),
});

const feeToggleSchema = z.object({
  feePaid: z.boolean(),
});

const recordResultSchema = z.object({
  category: z.string().trim().min(2, 'Category is required'),
  medal: z.enum(['GOLD', 'SILVER', 'BRONZE', 'PARTICIPATION']),
  certificateUrl: z.string().nullable().optional(),
  remarks: z.string().trim().optional().default(''),
});

const parentPermissionSchema = z.object({
  permission: z.enum(['APPROVED', 'DECLINED']),
});

function formatDateOnly(date: Date): string {
  return date.toISOString().split('T')[0];
}

export async function listTournaments(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const [tournaments, students] = await Promise.all([
      prisma.tournament.findMany({
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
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
              result: true,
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
      tournaments: tournaments.map((t) => ({
        id: t.id,
        name: t.name,
        startDate: formatDateOnly(t.startDate),
        endDate: t.endDate ? formatDateOnly(t.endDate) : '',
        venue: t.venue,
        level: t.level,
        levelLabel: LEVEL_LABELS[t.level],
        registrationDeadline: t.registrationDeadline
          ? formatDateOnly(t.registrationDeadline)
          : '',
        entryFee: t.entryFee,
        description: t.description || '',
        status: t.status,
        registrations: t.registrations.map((reg) => ({
          id: reg.id,
          studentId: reg.student.id,
          studentCode: reg.student.studentCode,
          studentName: reg.student.fullName,
          beltLabel: BELT_LABELS[reg.student.currentBelt],
          categories: reg.categories,
          parentPermission: reg.parentPermission,
          feePaid: reg.feePaid,
          result: reg.result
            ? {
                id: reg.result.id,
                category: reg.result.category,
                medal: reg.result.medal,
                medalLabel: MEDAL_LABELS[reg.result.medal],
                certificateUrl: reg.result.certificateUrl || '',
                remarks: reg.result.remarks || '',
              }
            : null,
        })),
      })),
      students: students.map((s) => ({
        id: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        beltLabel: BELT_LABELS[s.currentBelt],
      })),
    });
  } catch (error) {
    console.error('listTournaments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load tournaments from database.',
    });
  }
}

export async function createTournament(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = createTournamentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid tournament details.',
    });
    return;
  }

  const data = parsed.data;

  try {
    const created = await prisma.tournament.create({
      data: {
        name: data.name,
        startDate: new Date(data.startDate),
        endDate: data.endDate ? new Date(data.endDate) : null,
        venue: data.venue,
        level: data.level as TournamentLevel,
        registrationDeadline: data.registrationDeadline
          ? new Date(data.registrationDeadline)
          : null,
        entryFee: data.entryFee,
        description: data.description || null,
        status: 'UPCOMING',
      },
    });

    res.status(201).json({
      success: true,
      tournament: {
        id: created.id,
        name: created.name,
        startDate: formatDateOnly(created.startDate),
        endDate: created.endDate ? formatDateOnly(created.endDate) : '',
        venue: created.venue,
        level: created.level,
        levelLabel: LEVEL_LABELS[created.level],
        registrationDeadline: created.registrationDeadline
          ? formatDateOnly(created.registrationDeadline)
          : '',
        entryFee: created.entryFee,
        description: created.description || '',
        status: created.status,
        registrations: [],
      },
    });
  } catch (error) {
    console.error('createTournament error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create tournament.',
    });
  }
}

export async function updateTournamentStatus(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const tournamentId = String(req.params.id);
  const parsed = updateStatusSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid tournament status.',
    });
    return;
  }

  try {
    const updated = await prisma.tournament.update({
      where: { id: tournamentId },
      data: { status: parsed.data.status as TournamentStatus },
      select: { id: true, status: true },
    });

    res.status(200).json({ success: true, tournament: updated });
  } catch (error) {
    console.error('updateTournamentStatus error:', error);
    res.status(404).json({
      success: false,
      message: 'Tournament not found.',
    });
  }
}

export async function registerStudentForTournament(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const tournamentId = String(req.params.id);
  const parsed = registerStudentSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid registration data.',
    });
    return;
  }

  try {
    const [tournament, student] = await Promise.all([
      prisma.tournament.findUnique({ where: { id: tournamentId } }),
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

    if (!tournament || !student) {
      res.status(404).json({
        success: false,
        message: 'Tournament or student not found.',
      });
      return;
    }

    const existing = await prisma.tournamentRegistration.findUnique({
      where: {
        tournamentId_studentId: {
          tournamentId,
          studentId: student.id,
        },
      },
    });

    if (existing) {
      res.status(400).json({
        success: false,
        message: `${student.fullName} is already registered for this tournament.`,
      });
      return;
    }

    const created = await prisma.tournamentRegistration.create({
      data: {
        tournamentId,
        studentId: student.id,
        categories: parsed.data.categories,
        parentPermission: 'PENDING',
        feePaid: tournament.entryFee === 0,
      },
    });

    res.status(201).json({
      success: true,
      registration: {
        id: created.id,
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.fullName,
        beltLabel: BELT_LABELS[student.currentBelt],
        categories: created.categories,
        parentPermission: created.parentPermission,
        feePaid: created.feePaid,
        result: null,
      },
    });
  } catch (error) {
    console.error('registerStudentForTournament error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register student for tournament.',
    });
  }
}

export async function toggleRegistrationFeePaid(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const regId = String(req.params.regId);
  const parsed = feeToggleSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'feePaid must be true or false.',
    });
    return;
  }

  try {
    const updated = await prisma.tournamentRegistration.update({
      where: { id: regId },
      data: { feePaid: parsed.data.feePaid },
      select: { id: true, feePaid: true },
    });

    res.status(200).json({ success: true, registration: updated });
  } catch (error) {
    console.error('toggleRegistrationFeePaid error:', error);
    res.status(404).json({
      success: false,
      message: 'Tournament registration not found.',
    });
  }
}

export async function recordTournamentResult(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const regId = String(req.params.regId);
  const parsed = recordResultSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid result details.',
    });
    return;
  }

  const { category, medal, certificateUrl, remarks } = parsed.data;

  try {
    const registration = await prisma.tournamentRegistration.findUnique({
      where: { id: regId },
      include: { tournament: true },
    });

    if (!registration) {
      res.status(404).json({
        success: false,
        message: 'Tournament registration not found.',
      });
      return;
    }

    const savedResult = await prisma.$transaction(async (tx) => {
      const result = await tx.tournamentResult.upsert({
        where: { registrationId: regId },
        update: {
          category,
          medal: medal as MedalType,
          remarks: remarks || null,
          ...(certificateUrl !== undefined ? { certificateUrl } : {}),
        },
        create: {
          registrationId: regId,
          studentId: registration.studentId,
          tournamentId: registration.tournamentId,
          category,
          medal: medal as MedalType,
          certificateUrl: certificateUrl || null,
          remarks: remarks || null,
        },
      });

      // Automatically record or update an Achievement for medal winners
      if (medal !== 'PARTICIPATION') {
        const medalLabel = MEDAL_LABELS[medal as MedalType];
        const achievementTitle = `${medalLabel} Medal – ${category}`;
        const existingAchievement = await tx.achievement.findFirst({
          where: {
            studentId: registration.studentId,
            eventName: registration.tournament.name,
          },
        });

        if (existingAchievement) {
          await tx.achievement.update({
            where: { id: existingAchievement.id },
            data: {
              title: achievementTitle,
              category: medalLabel,
              achievedDate: registration.tournament.startDate,
              ...(certificateUrl !== undefined ? { certificateUrl } : {}),
            },
          });
        } else {
          await tx.achievement.create({
            data: {
              studentId: registration.studentId,
              title: achievementTitle,
              eventName: registration.tournament.name,
              achievedDate: registration.tournament.startDate,
              category: medalLabel,
              certificateUrl: certificateUrl || null,
              issuedBy: 'APIOSSKA / Tournament Committee',
            },
          });
        }
      }

      return result;
    });

    res.status(200).json({
      success: true,
      result: {
        id: savedResult.id,
        category: savedResult.category,
        medal: savedResult.medal,
        medalLabel: MEDAL_LABELS[savedResult.medal],
        certificateUrl: savedResult.certificateUrl || '',
        remarks: savedResult.remarks || '',
      },
    });
  } catch (error) {
    console.error('recordTournamentResult error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save tournament result.',
    });
  }
}

export async function removeTournamentRegistration(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const regId = String(req.params.regId);

  try {
    await prisma.tournamentRegistration.delete({
      where: { id: regId },
    });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('removeTournamentRegistration error:', error);
    res.status(404).json({
      success: false,
      message: 'Registration not found.',
    });
  }
}

export async function listParentTournaments(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  try {
    const parentProfile = await prisma.parent.findUnique({
      where: { userId: req.user.userId },
      include: {
        students: {
          orderBy: { createdAt: 'asc' },
          include: {
            tournamentRegistrations: {
              orderBy: { tournament: { startDate: 'desc' } },
              include: {
                tournament: true,
                result: true,
              },
            },
          },
        },
      },
    });

    const entries = (parentProfile?.students ?? []).flatMap((student) =>
      student.tournamentRegistrations.map((reg) => ({
        registrationId: reg.id,
        studentId: student.id,
        studentName: student.fullName,
        studentCode: student.studentCode,
        tournamentId: reg.tournament.id,
        tournamentName: reg.tournament.name,
        startDate: formatDateOnly(reg.tournament.startDate),
        endDate: reg.tournament.endDate
          ? formatDateOnly(reg.tournament.endDate)
          : '',
        venue: reg.tournament.venue,
        levelLabel: LEVEL_LABELS[reg.tournament.level],
        entryFee: reg.tournament.entryFee,
        status: reg.tournament.status,
        categories: reg.categories,
        parentPermission: reg.parentPermission,
        feePaid: reg.feePaid,
        result: reg.result
          ? {
              category: reg.result.category,
              medal: reg.result.medal,
              medalLabel: MEDAL_LABELS[reg.result.medal],
              certificateUrl: reg.result.certificateUrl || '',
              remarks: reg.result.remarks || '',
            }
          : null,
      }))
    );

    res.status(200).json({
      success: true,
      entries,
    });
  } catch (error) {
    console.error('listParentTournaments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load tournament records.',
    });
  }
}

export async function respondTournamentPermission(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const regId = String(req.params.regId);
  const parsed = parentPermissionSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Permission must be APPROVED or DECLINED.',
    });
    return;
  }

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
      where: { id: regId },
      include: { student: { select: { parentId: true } } },
    });

    if (!registration || registration.student.parentId !== parentProfile.id) {
      res.status(404).json({
        success: false,
        message: 'Tournament registration not found for your account.',
      });
      return;
    }

    await prisma.tournamentRegistration.update({
      where: { id: regId },
      data: {
        parentPermission: parsed.data.permission as PermissionStatus,
        permissionAt: new Date(),
        permissionById: req.user.userId,
      },
    });

    res.status(200).json({
      success: true,
      registrationId: regId,
      parentPermission: parsed.data.permission,
    });
  } catch (error) {
    console.error('respondTournamentPermission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update tournament permission.',
    });
  }
}