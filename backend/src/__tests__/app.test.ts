import request from 'supertest';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import authRoutes from '../routes/auth';
import readingRoutes from '../routes/readings';
import reportRoutes from '../routes/reports';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';

const prisma = new PrismaClient();

const createApp = () => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/readings', readingRoutes);
  app.use('/api/reports', reportRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

const registerUser = async (app: express.Express, userData = { name: 'Test User', email: 'test@test.com', password: 'password123' }) => {
  const res = await request(app)
    .post('/api/auth/register')
    .send(userData);
  return res;
};

const loginUser = async (app: express.Express, email = 'test@test.com', password = 'password123') => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  return res;
};

describe('Authentication', () => {
  let app: express.Express;

  beforeEach(() => {
    app = createApp();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      const res = await registerUser(app);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe('test@test.com');
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('should reject duplicate email', async () => {
      await registerUser(app);
      const res = await registerUser(app);
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('should validate required fields', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: '', email: 'invalid', password: '123' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await registerUser(app);
    });

    it('should login with valid credentials', async () => {
      const res = await loginUser(app);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
    });

    it('should reject invalid password', async () => {
      const res = await loginUser(app, 'test@test.com', 'wrongpassword');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject non-existent user', async () => {
      const res = await loginUser(app, 'nonexistent@test.com', 'password123');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    let token: string;

    beforeEach(async () => {
      await registerUser(app);
      const loginRes = await loginUser(app);
      token = loginRes.body.data.token;
    });

    it('should return user profile with valid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('test@test.com');
    });

    it('should reject without token', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('should reject invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalidtoken');
      expect(res.status).toBe(401);
    });
  });
});

describe('Readings CRUD', () => {
  let app: express.Express;
  let token: string;
  let userId: string;

  beforeEach(async () => {
    app = createApp();
    const regRes = await registerUser(app);
    userId = regRes.body.data.user.id;
    const loginRes = await loginUser(app);
    token = loginRes.body.data.token;
  });

  describe('POST /api/readings', () => {
    it('should create a reading', async () => {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reading.value).toBe(100);
      expect(res.body.data.reading.slot).toBe('MORNING_FASTING');
    });

    it('should reject missing value', async () => {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject value below 40', async () => {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 30 });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.some((e: any) => e.message.includes('40 and 600'))).toBe(true);
    });

    it('should reject value above 600', async () => {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 650 });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should reject duplicate slot for same date', async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 110 });
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already have a morning');
    });

    it('should reject 5th reading in a day', async () => {
      const slots = ['MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'];
      for (const slot of slots) {
        await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${token}`)
          .send({ date: '2025-01-15', slot, value: 100 });
      }
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 110 });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('4 readings per day');
    });

    it('should reject future date', async () => {
      // Use a fixed far-future date to avoid timezone issues
      // The server validates using local calendar date (YYYY-MM-DD string comparison)
      const dateStr = '2099-12-31';
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: dateStr, slot: 'MORNING_FASTING', value: 100 });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('future');
    });

    it('should accept today date', async () => {
      // Get today's date in local timezone (YYYY-MM-DD)
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: todayStr, slot: 'MORNING_FASTING', value: 100 });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should accept yesterday date', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: yesterdayStr, slot: 'MORNING_FASTING', value: 100 });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should reject tomorrow date', async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: tomorrowStr, slot: 'MORNING_FASTING', value: 100 });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('future');
    });
  });

  describe('GET /api/readings', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'AFTER_BREAKFAST', value: 140 });
    });

    it('should list readings', async () => {
      const res = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.readings.length).toBe(2);
    });

    it('should filter by date', async () => {
      const res = await request(app)
        .get('/api/readings?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.readings.length).toBe(2);
    });

    it('should support pagination', async () => {
      const res = await request(app)
        .get('/api/readings?page=1&limit=1')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.readings.length).toBe(1);
      expect(res.body.data.pagination.total).toBe(2);
    });
  });

  describe('GET /api/readings/:id', () => {
    let readingId: string;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      readingId = createRes.body.data.reading.id;
    });

    it('should get a single reading', async () => {
      const res = await request(app)
        .get(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.reading.id).toBe(readingId);
    });

    it('should return 404 for non-existent reading', async () => {
      const res = await request(app)
        .get('/api/readings/clx1234567890abcdef1234')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/readings/:id', () => {
    let readingId: string;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      readingId = createRes.body.data.reading.id;
    });

    it('should update a reading', async () => {
      const res = await request(app)
        .put(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ value: 110 });
      expect(res.status).toBe(200);
      expect(res.body.data.reading.value).toBe(110);
    });

    it('should reject updating to duplicate slot', async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'AFTER_BREAKFAST', value: 140 });
      const res = await request(app)
        .put(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ slot: 'AFTER_BREAKFAST' });
      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/readings/:id', () => {
    let readingId: string;

    beforeEach(async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      readingId = createRes.body.data.reading.id;
    });

    it('should delete a reading', async () => {
      const res = await request(app)
        .delete(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const getRes = await request(app)
        .get(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(getRes.status).toBe(404);
    });
  });

  describe('User data isolation', () => {
    let token2: string;

    beforeEach(async () => {
      await registerUser(app, { name: 'User2', email: 'user2@test.com', password: 'password123' });
      const loginRes = await loginUser(app, 'user2@test.com', 'password123');
      token2 = loginRes.body.data.token;
    });

    it('should not allow user to access another user readings', async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      const readingId = createRes.body.data.reading.id;

      const res = await request(app)
        .get(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token2}`);
      expect(res.status).toBe(404);
    });

    it('should not allow user to update another user reading', async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      const readingId = createRes.body.data.reading.id;

      const res = await request(app)
        .put(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token2}`)
        .send({ value: 200 });
      expect(res.status).toBe(404);
    });

    it('should not allow user to delete another user reading', async () => {
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      const readingId = createRes.body.data.reading.id;

      const res = await request(app)
        .delete(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token2}`);
      expect(res.status).toBe(404);
    });
  });
});

describe('Reports', () => {
  let app: express.Express;
  let token: string;

  beforeEach(async () => {
    app = createApp();
    await registerUser(app);
    const loginRes = await loginUser(app);
    token = loginRes.body.data.token;
  });

  describe('GET /api/reports/daily', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'AFTER_BREAKFAST', value: 140 });
    });

    it('should return daily report with stats', async () => {
      const res = await request(app)
        .get('/api/reports/daily?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.highest).toBe(140);
      expect(res.body.data.lowest).toBe(100);
      expect(res.body.data.average).toBe(120);
      expect(res.body.data.count).toBe(2);
      expect(res.body.data.readings.length).toBe(2);
    });

    it('should handle empty report', async () => {
      const res = await request(app)
        .get('/api/reports/daily?date=2025-01-20')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.count).toBe(0);
      expect(res.body.data.highest).toBeNull();
      expect(res.body.data.lowest).toBeNull();
      expect(res.body.data.average).toBeNull();
    });
  });

  describe('GET /api/reports/month-to-date', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 100 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-20', slot: 'MORNING_FASTING', value: 110 });
    });

    it('should return month-to-date report', async () => {
      const res = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-20')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.count).toBe(2);
      expect(res.body.data.highest).toBe(110);
      expect(res.body.data.lowest).toBe(100);
      expect(res.body.data.average).toBe(105);
    });
  });

  describe('GET /api/reports/previous-month', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2024-12-15', slot: 'MORNING_FASTING', value: 95 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2024-12-20', slot: 'MORNING_FASTING', value: 105 });
    });

    it('should return previous month report', async () => {
      const res = await request(app)
        .get('/api/reports/previous-month?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.count).toBe(2);
      expect(res.body.data.startDate).toBe('2024-12-01');
      expect(res.body.data.endDate).toBe('2024-12-31');
    });
  });

  describe('Report aggregation and edge cases', () => {
    beforeEach(async () => {
      // Create a fresh user for clean test isolation
      const newUserRes = await registerUser(app, { name: 'Report User', email: 'report@test.com', password: 'password123' });
      const loginRes = await loginUser(app, 'report@test.com', 'password123');
      token = loginRes.body.data.token;

      // Create readings across different dates for testing
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-10', slot: 'MORNING_FASTING', value: 100 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-10', slot: 'AFTER_BREAKFAST', value: 120 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 110 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-20', slot: 'MORNING_FASTING', value: 130 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-25', slot: 'AFTER_LUNCH', value: 140 });
    });

    it('should calculate average with exactly one decimal place', async () => {
      // Values: 100, 120, 110, 130, 140 = 600 / 5 = 120.0
      const res = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.average).toBe(120.0);
      // Verify it's a number with one decimal place precision
      expect(Number.isInteger(res.body.data.average * 10)).toBe(true);
    });

    it('should calculate correct average for non-integer result', async () => {
      // Add a reading to make average non-integer: 100, 120, 110, 130, 140, 115 = 715 / 6 = 119.166... -> 119.2
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-25', slot: 'AFTER_DINNER', value: 115 });

      const res = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      // 715 / 6 = 119.166... rounded to one decimal = 119.2
      expect(res.body.data.average).toBe(119.2);
    });

    it('should exclude deleted readings from daily report', async () => {
      // Create a reading for 2025-01-15 (slot not used yet for this user)
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-15', slot: 'AFTER_DINNER', value: 200 });
      const readingId = createRes.body.data.reading.id;

      // Verify it's included before deletion (should have 2 readings: MORNING_FASTING + AFTER_DINNER)
      let dailyRes = await request(app)
        .get('/api/reports/daily?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(dailyRes.body.data.count).toBe(2);
      expect(dailyRes.body.data.highest).toBe(200);

      // Delete the reading
      await request(app)
        .delete(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);

      // Verify it's excluded after deletion
      dailyRes = await request(app)
        .get('/api/reports/daily?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(dailyRes.body.data.count).toBe(1);
      expect(dailyRes.body.data.highest).toBe(110);
    });

    it('should exclude deleted readings from month-to-date report', async () => {
      // Create a reading for 2025-01-25
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-25', slot: 'AFTER_DINNER', value: 200 });
      const readingId = createRes.body.data.reading.id;

      // Verify it's included before deletion (5 existing + 1 new = 6)
      let mtdRes = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);
      expect(mtdRes.body.data.count).toBe(6);
      expect(mtdRes.body.data.highest).toBe(200);

      // Delete the reading
      await request(app)
        .delete(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);

      // Verify it's excluded after deletion
      mtdRes = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);
      expect(mtdRes.body.data.count).toBe(5);
      expect(mtdRes.body.data.highest).toBe(140);
    });

    it('should exclude deleted readings from previous month report', async () => {
      // Add a reading to previous month (new user has no previous month readings initially)
      const createRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2024-12-20', slot: 'AFTER_DINNER', value: 200 });
      const readingId = createRes.body.data.reading.id;

      // Verify it's included before deletion (0 existing + 1 new = 1)
      let prevRes = await request(app)
        .get('/api/reports/previous-month?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(prevRes.body.data.count).toBe(1);
      expect(prevRes.body.data.highest).toBe(200);

      // Delete the reading
      await request(app)
        .delete(`/api/readings/${readingId}`)
        .set('Authorization', `Bearer ${token}`);

      // Verify it's excluded after deletion
      prevRes = await request(app)
        .get('/api/reports/previous-month?date=2025-01-15')
        .set('Authorization', `Bearer ${token}`);
      expect(prevRes.body.data.count).toBe(0);
      expect(prevRes.body.data.highest).toBeNull();
    });

    it('should only include readings within current month for month-to-date', async () => {
      // Add a reading from previous month (December 2024)
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2024-12-31', slot: 'MORNING_FASTING', value: 50 });

      // Add a reading from next month (February 2025)
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-02-01', slot: 'MORNING_FASTING', value: 300 });

      // Month-to-date for 2025-01-25 should only include January 2025 readings
      const res = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      // Should have 5 readings from January (100, 120, 110, 130, 140)
      // NOT include Dec 31 (50) or Feb 1 (300)
      expect(res.body.data.count).toBe(5);
      expect(res.body.data.lowest).toBe(100);
      expect(res.body.data.highest).toBe(140);
    });

    it('should use consistent date boundaries between daily and month-to-date', async () => {
      // Add a reading at the boundary
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2025-01-25', slot: 'AFTER_DINNER', value: 150 });

      // Daily report for 2025-01-25
      const dailyRes = await request(app)
        .get('/api/reports/daily?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);

      // Month-to-date report for 2025-01-25
      const mtdRes = await request(app)
        .get('/api/reports/month-to-date?date=2025-01-25')
        .set('Authorization', `Bearer ${token}`);

      // The daily reading should be included in month-to-date
      // Daily has 2 readings (AFTER_LUNCH + AFTER_DINNER), MTD has 6 total
      expect(mtdRes.body.data.count).toBeGreaterThanOrEqual(dailyRes.body.data.count);
    });

    it('should handle single reading correctly', async () => {
      // Create a new user for clean test
      const newUserRes = await registerUser(app, { name: 'New User', email: 'new@test.com', password: 'password123' });
      const loginRes = await loginUser(app, 'new@test.com', 'password123');
      const newToken = loginRes.body.data.token;

      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${newToken}`)
        .send({ date: '2025-01-15', slot: 'MORNING_FASTING', value: 123 });

      const dailyRes = await request(app)
        .get('/api/reports/daily?date=2025-01-15')
        .set('Authorization', `Bearer ${newToken}`);

      expect(dailyRes.body.data.count).toBe(1);
      expect(dailyRes.body.data.highest).toBe(123);
      expect(dailyRes.body.data.lowest).toBe(123);
      expect(dailyRes.body.data.average).toBe(123.0);
    });
  });
});