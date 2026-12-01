import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Name is required').max(100),
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
});

const slotEnum = ['MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'] as const;

export const createReadingSchema = z.object({
  body: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    slot: z.enum(slotEnum, { errorMap: () => ({ message: 'Invalid slot' }) }),
    value: z.number().int('Value must be a whole number').min(40, 'Value must be between 40 and 600 mg/dl').max(600, 'Value must be between 40 and 600 mg/dl'),
  }),
});

export const updateReadingSchema = z.object({
  params: z.object({
    id: z.string().cuid('Invalid reading ID'),
  }),
  body: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
    slot: z.enum(slotEnum, { errorMap: () => ({ message: 'Invalid slot' }) }).optional(),
    value: z.number().int('Value must be a whole number').min(40, 'Value must be between 40 and 600 mg/dl').max(600, 'Value must be between 40 and 600 mg/dl').optional(),
  }),
});

export const getReadingSchema = z.object({
  params: z.object({
    id: z.string().cuid('Invalid reading ID'),
  }),
});

export const deleteReadingSchema = z.object({
  params: z.object({
    id: z.string().cuid('Invalid reading ID'),
  }),
});

export const getReadingsQuerySchema = z.object({
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
    sortBy: z.enum(['date', 'createdAt', 'value']).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

export const dailyReportSchema = z.object({
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  }),
});

export const monthToDateReportSchema = z.object({
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  }),
});

export const previousMonthReportSchema = z.object({
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
export type CreateReadingInput = z.infer<typeof createReadingSchema>['body'];
export type UpdateReadingInput = z.infer<typeof updateReadingSchema>['body'];
export type GetReadingsQuery = z.infer<typeof getReadingsQuerySchema>['query'];