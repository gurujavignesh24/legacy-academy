import { Response } from 'express';
import { z } from 'zod';
import type { AnnouncementScope, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const SCOPE_LABELS: Record<AnnouncementScope, string> = {
  ALL: 'All Batches',
  BATCH: 'Specific Batch',
  PENDING_FEES: 'Pending-Fee Parents',
};

const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Announcement title must be at least 3 characters'),
  message: z.string().trim().min(5, 'Announcement message is required'),
  targetScope: z.enum(['ALL', 'BATCH', 'PENDING_FEES']).default('ALL'),
  targetBatchId: z.string().optional().nullable(),
  isPinned: z.boolean().optional().default(false),
});

function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export async function listAnnouncements(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const [announcements, batches] = await Promise.all([
      prisma.announcement.findMany({
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: {
          targetBatch: { select: { id: true, name: true, timing: true } },
          publishedBy: { select: { fullName: true } },
        },
      }),
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, timing: true },
      }),
    ]);

    res.status(200).json({
      success: true,
      announcements: announcements.map((item) => ({
        id: item.id,
        title: item.title,
        message: item.message,
        targetScope: item.targetScope,
        targetLabel:
          item.targetScope === 'BATCH' && item.targetBatch
            ? item.targetBatch.name
            : SCOPE_LABELS[item.targetScope],
        isPinned: item.isPinned,
        publishedBy: item.publishedBy.fullName,
        createdAt: formatDisplayDate(item.createdAt),
      })),
      batches: batches.map((b) => ({
        id: b.id,
        label: `${b.name} (${b.timing})`,
      })),
    });
  } catch (error) {
    console.error('listAnnouncements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load announcements from database.',
    });
  }
}

export async function listParentAnnouncements(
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
          select: {
            batchId: true,
            feeRecords: {
              where: {
                feeType: 'MONTHLY',
                status: { in: ['PENDING', 'OVERDUE'] },
              },
              select: { id: true },
            },
          },
        },
      },
    });

    const batchIds = Array.from(
      new Set(
        (parentProfile?.students ?? [])
          .map((s) => s.batchId)
          .filter((id): id is string => Boolean(id))
      )
    );

    const hasPendingFees = (parentProfile?.students ?? []).some(
      (s) => s.feeRecords.length > 0
    );

    const orFilters: Prisma.AnnouncementWhereInput[] = [{ targetScope: 'ALL' }];

    if (batchIds.length > 0) {
      orFilters.push({
        targetScope: 'BATCH',
        targetBatchId: { in: batchIds },
      });
    }

    if (hasPendingFees) {
      orFilters.push({ targetScope: 'PENDING_FEES' });
    }

    const announcements = await prisma.announcement.findMany({
      where: { OR: orFilters },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: {
        targetBatch: { select: { name: true } },
        publishedBy: { select: { fullName: true } },
      },
    });

    res.status(200).json({
      success: true,
      announcements: announcements.map((item) => ({
        id: item.id,
        title: item.title,
        message: item.message,
        targetScope: item.targetScope,
        targetLabel:
          item.targetScope === 'BATCH' && item.targetBatch
            ? item.targetBatch.name
            : SCOPE_LABELS[item.targetScope],
        isPinned: item.isPinned,
        publishedBy: item.publishedBy.fullName,
        createdAt: formatDisplayDate(item.createdAt),
      })),
    });
  } catch (error) {
    console.error('listParentAnnouncements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load academy announcements.',
    });
  }
}

export async function createAnnouncement(
  req: AuthRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  const parsed = createAnnouncementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid announcement data.',
    });
    return;
  }

  const { title, message, targetScope, targetBatchId, isPinned } = parsed.data;

  if (targetScope === 'BATCH' && !targetBatchId) {
    res.status(400).json({
      success: false,
      message: 'Please select a batch when targeting a specific batch.',
    });
    return;
  }

  try {
    const created = await prisma.announcement.create({
      data: {
        title,
        message,
        targetScope: targetScope as AnnouncementScope,
        targetBatchId: targetScope === 'BATCH' ? targetBatchId : null,
        publishedById: req.user.userId,
        isPinned,
      },
      include: {
        targetBatch: { select: { name: true } },
        publishedBy: { select: { fullName: true } },
      },
    });

    res.status(201).json({
      success: true,
      announcement: {
        id: created.id,
        title: created.title,
        message: created.message,
        targetScope: created.targetScope,
        targetLabel:
          created.targetScope === 'BATCH' && created.targetBatch
            ? created.targetBatch.name
            : SCOPE_LABELS[created.targetScope],
        isPinned: created.isPinned,
        publishedBy: created.publishedBy.fullName,
        createdAt: formatDisplayDate(created.createdAt),
      },
    });
  } catch (error) {
    console.error('createAnnouncement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to publish announcement.',
    });
  }
}

export async function togglePinAnnouncement(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const announcementId = String(req.params.id);

  try {
    const existing = await prisma.announcement.findUnique({
      where: { id: announcementId },
      select: { id: true, isPinned: true },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Announcement not found.',
      });
      return;
    }

    const updated = await prisma.announcement.update({
      where: { id: announcementId },
      data: { isPinned: !existing.isPinned },
      select: { id: true, isPinned: true },
    });

    res.status(200).json({
      success: true,
      announcement: updated,
    });
  } catch (error) {
    console.error('togglePinAnnouncement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update pin status.',
    });
  }
}

export async function deleteAnnouncement(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const announcementId = String(req.params.id);

  try {
    await prisma.announcement.delete({
      where: { id: announcementId },
    });

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteAnnouncement error:', error);
    res.status(404).json({
      success: false,
      message: 'Announcement not found.',
    });
  }
}