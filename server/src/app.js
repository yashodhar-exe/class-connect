import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ENV } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
// Route imports
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import academicRoutes from './routes/academicRoutes.js';
import notesAndRemindersRoutes from './routes/notesAndRemindersRoutes.js';
import temporaryMessageRoutes from './routes/temporaryMessageRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import googleDriveRoutes from './routes/googleDriveRoutes.js';

const app = express();
app.set('trust proxy', 1);
// Security Headers with Helmet
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
// CORS Configuration
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || ENV.CORS_ORIGINS.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));
// Body Parsing Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
// Global API rate limiting
app.use('/api', apiRateLimiter);
// Health check endpoint
app.get('/api/health', (_req, res) => {
    res.status(200).json({
        status: 'healthy',
        platform: 'Class Connect — Student Academic Platform',
        targetSection: `CSE Section ${ENV.ALLOWED_SECTION}`,
        university: ENV.UNIVERSITY_NAME,
        timestamp: new Date().toISOString(),
    });
});
// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/user', notesAndRemindersRoutes);
app.use('/api/temporary-messages', temporaryMessageRoutes);
app.use('/api/messages', temporaryMessageRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', googleDriveRoutes);
// 404 handler for unknown routes
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: `API endpoint ${req.originalUrl} not found.`,
    });
});
// Centralized error handling middleware
app.use(errorHandler);
export default app;
