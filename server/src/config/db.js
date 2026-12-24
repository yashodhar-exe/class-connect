import mongoose from 'mongoose';
import { ENV } from './env.js';

let memoryServer = null;

export const connectDB = async () => {
    const atlasUri = (ENV.MONGODB_URI || '').trim();

    if (atlasUri) {
        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            try {
                await mongoose.connect(atlasUri, {
                    serverSelectionTimeoutMS: 15000,
                });
                console.log(`[db] Connected to MongoDB Atlas (db: ${mongoose.connection.name})`);
                return;
            }
            catch (error) {
                console.error(`[db] Atlas connection attempt ${attempt}/${maxAttempts} failed: ${error.message}`);
                if (attempt < maxAttempts) {
                    await new Promise((resolve) => setTimeout(resolve, 2000));
                }
            }
        }
        // Fail loudly instead of silently writing accounts/data to ephemeral RAM
        console.error('[db] Could not connect to MongoDB Atlas. Refusing to fall back to in-memory storage while MONGODB_URI is configured.');
        process.exit(1);
    }

    if (ENV.NODE_ENV === 'production') {
        console.error('[db] MONGODB_URI is required in production. Refusing to start in-memory MongoDB.');
        process.exit(1);
    }

    try {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create();
        await mongoose.connect(memoryServer.getUri());
        console.log('[db] No MONGODB_URI set; connected to temporary in-memory MongoDB (data will not persist across restarts)');
    }
    catch (fallbackError) {
        console.error('[db] Connection failed:', fallbackError.message);
        process.exit(1);
    }
};

export const disconnectDB = async () => {
    await mongoose.disconnect();
    if (memoryServer) {
        await memoryServer.stop();
    }
};
