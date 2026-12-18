import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { prisma } from './config/prisma';
import authRoutes from './routes/auth.routes';
import studentRoutes from './routes/student.routes';
import attendanceRoutes from './routes/attendance.routes';
import feeRoutes from './routes/fee.routes';
import scheduleRoutes from './routes/schedule.routes';
import dashboardRoutes from './routes/dashboard.routes';
import announcementRoutes from './routes/announcement.routes';
import beltExamRoutes from './routes/beltExam.routes';
import tournamentRoutes from './routes/tournament.routes';
import parentRoutes from './routes/parent.routes';
import reportRoutes from './routes/report.routes';

const app = express();

// 1. Security headers
app.use(helmet());

// 2. Allow requests only from our frontend origin
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// 3. Basic rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
  },
});
app.use('/api', apiLimiter);

// 4. Parse incoming JSON data
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 5. Health-check route (verifies Express + PostgreSQL connection)
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      application: 'LEGACY – Martial Arts Academy Management System API',
      status: 'OK',
      database: 'CONNECTED',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Health check DB error:', error);
    res.status(500).json({
      success: false,
      status: 'ERROR',
      database: 'DISCONNECTED',
    });
  }
});

// 6. API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/schedule', scheduleRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/belt-exams', beltExamRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/parents', parentRoutes);
app.use('/api/reports', reportRoutes);

// 7. Fallback for unknown routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

export default app;