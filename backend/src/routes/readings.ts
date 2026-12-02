import { Router, Response } from 'express';
import { prisma } from '../utils/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createReadingSchema,
  updateReadingSchema,
  getReadingSchema,
  deleteReadingSchema,
  getReadingsQuerySchema,
} from '../validators/schemas';
import { AppError } from '../middleware/errorHandler';

const router: Router = Router();

const slotLabels: Record<string, string> = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

/**
 * Parse a date string (YYYY-MM-DD) as UTC midnight.
 * This avoids timezone issues when querying the database.
 */
const parseDateUTC = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

/**
 * Get today's date as YYYY-MM-DD string in the server's local timezone.
 * Used for date-only comparisons to avoid timezone issues.
 */
const getTodayString = (): string => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const isFutureDate = (dateStr: string): boolean => {
  const todayStr = getTodayString();
  return dateStr > todayStr;
};

const getReadingCountForDate = async (userId: string, date: Date): Promise<number> => {
  const endDate = new Date(date.getTime() + 24 * 60 * 60 * 1000);
  return prisma.reading.count({
    where: {
      userId,
      date: {
        gte: date,
        lt: endDate,
      },
    },
  });
};

router.get(
  '/',
  authenticate,
  validate(getReadingsQuerySchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { date, sortBy = 'date', sortOrder = 'desc', page = '1', limit = '50' } = req.query as any;
      const userId = req.user!.id;

      const pageNum = parseInt(page, 10);
      const limitNum = parseInt(limit, 10);

      const where: any = { userId };

      if (date) {
        const targetDate = parseDateUTC(date);
        where.date = { equals: targetDate };
      }

      const [readings, total] = await Promise.all([
        prisma.reading.findMany({
          where,
          orderBy: { [sortBy]: sortOrder },
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
        }),
        prisma.reading.count({ where }),
      ]);

      res.json({
        success: true,
        data: {
          readings,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:id',
  authenticate,
  validate(getReadingSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const reading = await prisma.reading.findFirst({
        where: { id, userId },
      });

      if (!reading) {
        throw new AppError(404, 'Reading not found');
      }

      res.json({
        success: true,
        data: { reading },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/',
  authenticate,
  validate(createReadingSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { date, slot, value } = req.body;
      const userId = req.user!.id;

      if (isFutureDate(date)) {
        throw new AppError(400, 'Date cannot be in the future');
      }

      const readingDate = parseDateUTC(date);

      const count = await getReadingCountForDate(userId, readingDate);
      if (count >= 4) {
        throw new AppError(400, 'You can add only 4 readings per day');
      }

      const existingReading = await prisma.reading.findUnique({
        where: {
          userId_date_slot: {
            userId,
            date: readingDate,
            slot,
          },
        },
      });

      if (existingReading) {
        throw new AppError(409, `You already have a ${slotLabels[slot].toLowerCase()} reading for this date`);
      }

      const reading = await prisma.reading.create({
        data: {
          userId,
          date: readingDate,
          slot,
          value,
        },
      });

      res.status(201).json({
        success: true,
        message: 'Reading added successfully',
        data: { reading },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  '/:id',
  authenticate,
  validate(updateReadingSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { id } = req.params;
      const { date, slot, value } = req.body;
      const userId = req.user!.id;

      const existingReading = await prisma.reading.findFirst({
        where: { id, userId },
      });

      if (!existingReading) {
        throw new AppError(404, 'Reading not found');
      }

      const newDate = date ? parseDateUTC(date) : existingReading.date;
      const newSlot = slot || existingReading.slot;

      if (date && isFutureDate(date)) {
        throw new AppError(400, 'Date cannot be in the future');
      }

      if (date || slot) {
        const duplicate = await prisma.reading.findFirst({
          where: {
            userId,
            date: newDate,
            slot: newSlot,
            id: { not: id },
          },
        });

        if (duplicate) {
          throw new AppError(409, `You already have a ${slotLabels[newSlot].toLowerCase()} reading for this date`);
        }
      }

      if (date) {
        const count = await getReadingCountForDate(userId, newDate);
        const hasReadingOnNewDate = await prisma.reading.findFirst({
          where: { userId, date: newDate, id: { not: id } },
        });

        if (!hasReadingOnNewDate && count >= 4) {
          throw new AppError(400, 'You can add only 4 readings per day');
        }
      }

      const reading = await prisma.reading.update({
        where: { id },
        data: {
          ...(date && { date: newDate }),
          ...(slot && { slot: newSlot }),
          ...(value !== undefined && { value }),
        },
      });

      res.json({
        success: true,
        message: 'Reading updated successfully',
        data: { reading },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id',
  authenticate,
  validate(deleteReadingSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      const reading = await prisma.reading.findFirst({
        where: { id, userId },
      });

      if (!reading) {
        throw new AppError(404, 'Reading not found');
      }

      await prisma.reading.delete({ where: { id } });

      res.json({
        success: true,
        message: 'Reading deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;