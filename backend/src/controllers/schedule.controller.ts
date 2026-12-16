import { Response } from 'express';
import { z } from 'zod';
import type { EventType } from '@prisma/client';
import { prisma } from '../config/prisma';
import type { AuthRequest } from '../middleware/auth.middleware';

const timetableSaveSchema = z.object({
  entries: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        dayName: z.string().min(1),
        focus: z.string().trim().min(1, 'Training focus cannot be empty'),
        isHoliday: z.boolean(),
      })
    )
    .length(7),
});

const createBatchSchema = z.object({
  name: z.string().trim().min(2, 'Batch name is required'),
  timing: z.string().trim().min(3, 'Batch timing is required'),
  daysOfWeek: z.string().trim().optional().default('Monday – Saturday'),
  maxCapacity: z.number().int().positive().optional().default(25),
});

const createSpecialEventSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  title: z.string().trim().min(2, 'Event title is required'),
  type: z.enum(['HOLIDAY', 'SPECIAL_CLASS']),
});

const MON_TO_SUN_ORDER = [1, 2, 3, 4, 5, 6, 0];

export async function getScheduleOverview(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    const [batches, timetableEntries, specialDates] = await Promise.all([
      prisma.batch.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.timetableEntry.findMany(),
      prisma.holidayEvent.findMany({
        orderBy: { date: 'asc' },
      }),
    ]);

    const sortedTimetable = [...timetableEntries].sort(
      (a, b) =>
        MON_TO_SUN_ORDER.indexOf(a.dayOfWeek) -
        MON_TO_SUN_ORDER.indexOf(b.dayOfWeek)
    );

    res.status(200).json({
      success: true,
      batches: batches.map((b) => ({
        id: b.id,
        name: b.name,
        timing: b.timing,
        days: b.daysOfWeek,
        capacity: b.maxCapacity,
      })),
      timetable: sortedTimetable.map((t) => ({
        dayOfWeek: t.dayOfWeek,
        day: t.dayName,
        focus: t.focus,
        isHoliday: t.isHoliday,
      })),
      specialDates: specialDates.map((ev) => ({
        id: ev.id,
        date: ev.date.toISOString().split('T')[0],
        title: ev.title,
        type: ev.eventType,
      })),
    });
  } catch (error) {
    console.error('getScheduleOverview error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load batches and timetable.',
    });
  }
}

export async function updateTimetable(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = timetableSaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid timetable data.',
    });
    return;
  }

  try {
    await prisma.$transaction(
      parsed.data.entries.map((entry) =>
        prisma.timetableEntry.upsert({
          where: { dayOfWeek: entry.dayOfWeek },
          update: {
            dayName: entry.dayName,
            focus: entry.focus,
            isHoliday: entry.isHoliday,
          },
          create: {
            dayOfWeek: entry.dayOfWeek,
            dayName: entry.dayName,
            focus: entry.focus,
            isHoliday: entry.isHoliday,
          },
        })
      )
    );

    res.status(200).json({
      success: true,
      message: 'Weekly training timetable saved to PostgreSQL.',
    });
  } catch (error) {
    console.error('updateTimetable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save weekly timetable.',
    });
  }
}

export async function createBatch(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = createBatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid batch details.',
    });
    return;
  }

  try {
    const created = await prisma.batch.create({
      data: {
        name: parsed.data.name,
        timing: parsed.data.timing,
        daysOfWeek: parsed.data.daysOfWeek,
        maxCapacity: parsed.data.maxCapacity,
      },
    });

    res.status(201).json({
      success: true,
      batch: {
        id: created.id,
        name: created.name,
        timing: created.timing,
        days: created.daysOfWeek,
        capacity: created.maxCapacity,
      },
    });
  } catch (error) {
    console.error('createBatch error:', error);
    res.status(400).json({
      success: false,
      message: 'A batch with this name already exists or details are invalid.',
    });
  }
}

export async function createSpecialEvent(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const parsed = createSpecialEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid event details.',
    });
    return;
  }

  try {
    const created = await prisma.holidayEvent.create({
      data: {
        date: new Date(parsed.data.date),
        title: parsed.data.title,
        eventType: parsed.data.type as EventType,
      },
    });

    res.status(201).json({
      success: true,
      event: {
        id: created.id,
        date: created.date.toISOString().split('T')[0],
        title: created.title,
        type: created.eventType,
      },
    });
  } catch (error) {
    console.error('createSpecialEvent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save schedule entry.',
    });
  }
}

export async function deleteSpecialEvent(
  req: AuthRequest,
  res: Response
): Promise<void> {
  const eventId = String(req.params.id);

  try {
    await prisma.holidayEvent.delete({
      where: { id: eventId },
    });

    res.status(200).json({
      success: true,
    });
  } catch (error) {
    console.error('deleteSpecialEvent error:', error);
    res.status(404).json({
      success: false,
      message: 'Schedule entry not found.',
    });
  }
}