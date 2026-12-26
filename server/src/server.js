import http from 'http';
import app from './app.js';
import { ENV, isGoogleOAuthConfigured, isGeminiConfigured, isWebPushConfigured } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './services/socketService.js';
import { initCronJobs } from './services/cronService.js';

const startServer = async () => {
    try {
        if (ENV.NODE_ENV === 'production') {
            if (!ENV.JWT_SECRET) {
                throw new Error('JWT_SECRET must be set in production.');
            }
            if (!ENV.MONGODB_URI) {
                throw new Error('MONGODB_URI must be set in production.');
            }
        }
        await connectDB();

        const server = http.createServer(app);
        initSocket(server);
        initCronJobs();

        server.listen(ENV.PORT, '0.0.0.0', () => {
            const driveState = isGoogleOAuthConfigured()
                ? 'OAuth configured'
                : 'OAuth not configured (missing GOOGLE_CLIENT_SECRET)';
            const geminiState = isGeminiConfigured()
                ? `Configured (${ENV.GEMINI_MODEL})`
                : 'Not configured (missing GEMINI_API_KEY)';
            const pushState = isWebPushConfigured()
                ? 'Web Push configured'
                : 'Not configured (missing VAPID keys)';
            console.log(`[server] http://localhost:${ENV.PORT}`);
            console.log(`[drive] ${driveState}`);
            console.log(`[gemini] ${geminiState}`);
            console.log(`[push] ${pushState}`);
        });

        const shutdown = () => {
            console.log('[server] Shutting down...');
            server.close(() => {
                console.log('[server] Stopped');
                process.exit(0);
            });
        };
        process.on('SIGTERM', shutdown);
        process.on('SIGINT', shutdown);
    }
    catch (error) {
        console.error('[server] Startup failed:', error.message);
        process.exit(1);
    }
};

startServer();
