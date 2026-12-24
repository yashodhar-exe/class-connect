import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleDriveService } from '../services/googleDriveService.js';
import { AppError } from '../middleware/errorHandler.js';
import { ENV } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENV_PATH = path.resolve(__dirname, '../../.env');

const classifyFileType = (fileName = '', mimeType = '') => {
    const lowerName = fileName.toLowerCase();
    const lowerMime = mimeType.toLowerCase();
    if (lowerName.endsWith('.pdf')) return 'pdf';
    if (lowerName.endsWith('.ppt') || lowerName.endsWith('.pptx')) return 'ppt';
    if (lowerName.endsWith('.zip') || lowerName.endsWith('.rar')) return 'zip';
    if (lowerName.endsWith('.doc') || lowerName.endsWith('.docx')) return 'doc';
    if (
        lowerMime.startsWith('image/') ||
        /\.(jpe?g|png|webp|gif)$/.test(lowerName)
    ) return 'image';
    return 'drive';
};

export const getAuthUrl = async (req, res, next) => {
    try {
        if (!GoogleDriveService.isOAuthConfigured()) {
            return res.status(200).json({
                success: false,
                requiresSecretSetup: true,
                isAdmin: req.user?.role === 'admin',
                message: 'Google OAuth client secret has not been configured in server/.env yet.',
                clientId: ENV.GOOGLE_CLIENT_ID,
                redirectUri: ENV.GOOGLE_REDIRECT_URI,
            });
        }
        const authUrl = GoogleDriveService.generateAuthUrl(req.user._id.toString());
        res.status(200).json({ success: true, authUrl });
    }
    catch (err) {
        next(err);
    }
};

export const configureSecret = async (req, res, next) => {
    try {
        const { clientSecret } = req.body;
        if (!clientSecret || typeof clientSecret !== 'string' || clientSecret.trim().length < 5) {
            return next(new AppError('Please provide a valid Google Cloud Client Secret.', 400));
        }

        const secret = clientSecret.trim();
        if (/[\r\n]/.test(secret) || /^REPLACE_WITH/i.test(secret)) {
            return next(new AppError('Please enter the actual Google Cloud OAuth Client Secret value.', 400));
        }

        ENV.GOOGLE_CLIENT_SECRET = secret;

        // Persist directly to server/.env regardless of process.cwd()
        try {
            let content = '';
            if (fs.existsSync(SERVER_ENV_PATH)) {
                content = fs.readFileSync(SERVER_ENV_PATH, 'utf8');
            }
            if (/^GOOGLE_CLIENT_SECRET=.*/m.test(content)) {
                content = content.replace(/^GOOGLE_CLIENT_SECRET=.*/m, `GOOGLE_CLIENT_SECRET=${secret}`);
            }
            else {
                const separator = content.length > 0 && !content.endsWith('\n') ? '\n' : '';
                content += `${separator}GOOGLE_CLIENT_SECRET=${secret}\n`;
            }
            fs.writeFileSync(SERVER_ENV_PATH, content, 'utf8');
        }
        catch (fileErr) {
            console.warn('Could not write secret to server/.env file:', fileErr.message);
        }

        const authUrl = GoogleDriveService.generateAuthUrl(req.user._id.toString());
        res.status(200).json({
            success: true,
            message: 'Client secret configured. Redirecting to Google OAuth consent screen.',
            authUrl,
        });
    }
    catch (err) {
        next(err);
    }
};

export const oauthCallback = async (req, res, next) => {
    try {
        const { code, state, error } = req.query;
        if (error) {
            console.warn('Google OAuth error from consent screen:', error);
            return res.redirect(`${ENV.CLIENT_URL}/profile?drive_status=error&message=${encodeURIComponent(String(error))}`);
        }
        if (!code || !state) {
            return next(new AppError('Missing authorization code or state token in OAuth callback.', 400));
        }
        const result = await GoogleDriveService.handleCallback(String(code), String(state));
        res.redirect(`${ENV.CLIENT_URL}/profile?drive_status=success&email=${encodeURIComponent(result.email)}`);
    }
    catch (err) {
        console.error('Google OAuth callback processing error:', err.message);
        res.redirect(`${ENV.CLIENT_URL}/profile?drive_status=error&message=${encodeURIComponent(err.message)}`);
    }
};

export const uploadFile = async (req, res, next) => {
    try {
        if (!req.file) {
            return next(new AppError('No file was uploaded.', 400));
        }
        const userId = req.user._id.toString();

        const uploaded = await GoogleDriveService.uploadFile(userId, {
            originalname: req.file.originalname,
            mimetype: req.file.mimetype,
            path: req.file.path,
            buffer: req.file.buffer,
            size: req.file.size,
        });

        res.status(200).json({
            success: true,
            message: 'File uploaded directly to your connected Google Drive account.',
            file: {
                fileId: uploaded.fileId,
                driveFileId: uploaded.fileId,
                fileName: uploaded.fileName,
                fileUrl: uploaded.webViewLink,
                downloadUrl: uploaded.webContentLink,
                driveUrl: uploaded.webViewLink,
                fileSize: uploaded.fileSize,
                mimeType: uploaded.mimeType,
                fileType: classifyFileType(uploaded.fileName, uploaded.mimeType),
                driveSaved: true,
            },
        });
    }
    catch (err) {
        next(err);
    }
    finally {
        if (req.file?.path) {
            fs.promises.unlink(req.file.path).catch(() => {});
        }
    }
};

export const getStatus = async (req, res, next) => {
    try {
        const userId = req.user._id.toString();
        const status = await GoogleDriveService.getConnectionStatus(userId);
        res.status(200).json({ success: true, status });
    }
    catch (err) {
        next(err);
    }
};

export const disconnect = async (req, res, next) => {
    try {
        const userId = req.user._id.toString();
        await GoogleDriveService.disconnectDrive(userId);
        res.status(200).json({ success: true, message: 'Google Drive disconnected successfully.' });
    }
    catch (err) {
        next(err);
    }
};
