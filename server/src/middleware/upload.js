import crypto from 'crypto';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { AppError } from './errorHandler.js';

// Disk storage streams large files to Google Drive without exhausting server RAM
const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').slice(0, 16);
        cb(null, `cc-${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
});
// Memory storage keeps small timetable image buffers in memory for Gemini extraction
const memoryStorage = multer.memoryStorage();

export const upload = multer({
    storage: diskStorage,
    fileFilter: (_req, file, cb) => {
        // Allowed file types: PDF, Word, PowerPoint, Text, Zip, Code, Images
        const allowedMimeTypes = [
            'application/pdf',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-powerpoint',
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'text/plain',
            'text/csv',
            'application/zip',
            'application/x-zip-compressed',
            'image/jpeg',
            'image/jpg',
            'image/png',
            'image/webp',
            'image/gif',
        ];
        if (allowedMimeTypes.includes(file.mimetype) || file.originalname.endsWith('.l') || file.originalname.endsWith('.y') || file.originalname.endsWith('.c') || file.originalname.endsWith('.cpp') || file.originalname.endsWith('.java') || file.originalname.endsWith('.py')) {
            cb(null, true);
        }
        else {
            cb(new AppError(`Unsupported file type: ${file.mimetype}. Please upload a document, slide, image, or code file.`, 400));
        }
    },
});

export const imageUpload = multer({
    storage: memoryStorage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB max for timetable images
    },
    fileFilter: (_req, file, cb) => {
        const allowedImageTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (allowedImageTypes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new AppError(`Unsupported image type: ${file.mimetype}. Please upload a PNG, JPG, or WEBP image.`, 400));
        }
    },
});
