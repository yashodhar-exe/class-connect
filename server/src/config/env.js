import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const normalizeOrigin = (url = '') => url.trim().replace(/\/+$/, '');
const clientUrlRaw = process.env.CLIENT_URL || 'http://localhost:5173';
const parsedOrigins = [
    ...clientUrlRaw.split(','),
    ...(process.env.CORS_ORIGINS || '').split(','),
]
    .map(normalizeOrigin)
    .filter(Boolean);
const primaryClientUrl = parsedOrigins[0] || 'http://localhost:5173';
const isProduction = (process.env.NODE_ENV || 'development') === 'production';

export const ENV = {
    PORT: process.env.PORT || 5000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    CLIENT_URL: primaryClientUrl,
    CORS_ORIGINS: Array.from(
        new Set([
            ...parsedOrigins,
            ...(isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
        ])
    ),
    ALLOWED_SECTION: process.env.ALLOWED_SECTION || '21',
    UNIVERSITY_NAME: process.env.UNIVERSITY_NAME || "Vignan's Foundation for Science, Technology and Research (VFSTR)",
    DEPARTMENT_NAME: process.env.DEPARTMENT_NAME || 'Computer Science and Engineering',
    MONGODB_URI: process.env.MONGODB_URI || '',
    JWT_SECRET: process.env.JWT_SECRET || (isProduction ? '' : 'dev-local-jwt-secret-change-in-env'),
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || '',
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || '',
    GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google-drive/callback',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-4-helium',
    VAPID_PUBLIC_KEY: (process.env.VAPID_PUBLIC_KEY || '').trim(),
    VAPID_PRIVATE_KEY: (process.env.VAPID_PRIVATE_KEY || '').trim(),
    VAPID_SUBJECT: (process.env.VAPID_SUBJECT || 'mailto:admin@classconnect.app').trim(),
    GOOGLE_DRIVE_SCOPES: [
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
    ],
    TEMP_MESSAGE_TTL_HOURS: parseInt(process.env.TEMP_MESSAGE_TTL_HOURS || '24', 10),
};

export const isGoogleOAuthConfigured = () => {
    const clientId = (ENV.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (ENV.GOOGLE_CLIENT_SECRET || '').trim();
    return Boolean(clientId && clientSecret && !/^REPLACE_WITH/i.test(clientSecret));
};

export const isGeminiConfigured = () => {
    const apiKey = (ENV.GEMINI_API_KEY || '').trim();
    return Boolean(apiKey && !/^REPLACE_WITH/i.test(apiKey));
};

export const isWebPushConfigured = () =>
    Boolean(ENV.VAPID_PUBLIC_KEY && ENV.VAPID_PRIVATE_KEY && ENV.VAPID_SUBJECT);
