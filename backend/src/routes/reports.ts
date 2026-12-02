import { Router, Response } from 'express';
import { prisma } from '../utils/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { dailyReportSchema, monthToDateReportSchema, previousMonthReportSchema } from '../validators/schemas';
import { AppError } from '../middleware/errorHandler';

const router: Router = Router();

const slotLabels: Record<string, string> = {
  MORNING_FASTING: 'Morning (fasting)',
  AFTER_BREAKFAST: 'After breakfast',
  AFTER_LUNCH: 'After lunch',
  AFTER_DINNER: 'After dinner',
};

const calculateStats = (values: number[]) => {
  if (values.length === 0) {
    return { highest: null, lowest: null, average: null, count: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    highest: sorted[sorted.length - 1],
    lowest: sorted[0],
    average: Math.round((sum / values.length) * 10) / 10,
    count: values.length,
  };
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
 * Get the start of the month for a given UTC date.
 */
const getStartOfMonthUTC = (date: Date): Date => {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
};

/**
 * Get the end of the month for a given UTC date.
 */
const getEndOfMonthUTC = (date: Date): Date => {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 23, 59, 59, 999));
};

/**
 * Format a UTC date as YYYY-MM-DD.
 */
const formatDateUTC = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

router.get(
  '/daily',
  authenticate,
  validate(dailyReportSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { date } = req.query as { date: string };
      const userId = req.user!.id;

      const targetDate = parseDateUTC(date);

      const readings = await prisma.reading.findMany({
        where: {
          userId,
          date: { equals: targetDate },
        },
        orderBy: { slot: 'asc' },
      });

      const values = readings.map((r) => r.value);
      const stats = calculateStats(values);

      const readingsWithLabels = readings.map((r) => ({
        ...r,
        slotLabel: slotLabels[r.slot],
      }));

      res.json({
        success: true,
        data: {
          date: date,
          ...stats,
          readings: readingsWithLabels,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/month-to-date',
  authenticate,
  validate(monthToDateReportSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { date } = req.query as { date: string };
      const userId = req.user!.id;

      const targetDate = parseDateUTC(date);
      const startOfMonth = getStartOfMonthUTC(targetDate);

      const readings = await prisma.reading.findMany({
        where: {
          userId,
          date: { gte: startOfMonth, lte: targetDate },
        },
        orderBy: { date: 'asc' },
      });

      const values = readings.map((r) => r.value);
      const stats = calculateStats(values);

      res.json({
        success: true,
        data: {
          startDate: formatDateUTC(startOfMonth),
          endDate: formatDateUTC(targetDate),
          ...stats,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/previous-month',
  authenticate,
  validate(previousMonthReportSchema),
  async (req: AuthRequest, res: Response, next) => {
    try {
      const { date } = req.query as { date?: string };
      const userId = req.user!.id;

      const referenceDate = date ? parseDateUTC(date) : parseDateUTC(new Date().toISOString().split('T')[0]);
      // Get the first day of the reference month, then go back one day to get last day of previous month
      const firstOfReferenceMonth = new Date(Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1));
      const endOfPreviousMonth = new Date(firstOfReferenceMonth.getTime() - 1);
      const startOfPreviousMonth = getStartOfMonthUTC(endOfPreviousMonth);

      const readings = await prisma.reading.findMany({
        where: {
          userId,
          date: { gte: startOfPreviousMonth, lte: endOfPreviousMonth },
        },
        orderBy: { date: 'asc' },
      });

      const values = readings.map((r) => r.value);
      const stats = calculateStats(values);

      res.json({
        success: true,
        data: {
          startDate: formatDateUTC(startOfPreviousMonth),
          endDate: formatDateUTC(endOfPreviousMonth),
          ...stats,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;