import crypto from 'crypto';
import fs from 'fs';
import { google } from 'googleapis';
import { Readable } from 'stream';
import { ENV, isGoogleOAuthConfigured } from '../config/env.js';
import { GoogleDriveConnection } from '../models/GoogleDriveConnection.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';

const ROOT_FOLDER_NAME = 'Class Connect - CSE 21';
const OAUTH_STATE_MAX_AGE_MS = 30 * 60 * 1000;

export class GoogleDriveService {
    static isOAuthConfigured() {
        return isGoogleOAuthConfigured();
    }

    static isPlaceholderToken(token) {
        return typeof token === 'string' && token.startsWith('student_drive_token_');
    }

    static getOAuth2Client() {
        if (!this.isOAuthConfigured()) {
            throw new AppError(
                'Google Drive OAuth is not configured on the server. Set GOOGLE_CLIENT_SECRET in server/.env and restart the backend.',
                503,
                { code: 'DRIVE_NOT_CONFIGURED' }
            );
        }
        return new google.auth.OAuth2(
            ENV.GOOGLE_CLIENT_ID,
            ENV.GOOGLE_CLIENT_SECRET,
            ENV.GOOGLE_REDIRECT_URI
        );
    }

    static signState(payload) {
        const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
        const signature = crypto
            .createHmac('sha256', ENV.JWT_SECRET)
            .update(encoded)
            .digest('base64url');
        return `${encoded}.${signature}`;
    }

    static verifyState(stateToken) {
        if (typeof stateToken !== 'string' || !stateToken.includes('.')) {
            throw new AppError('Invalid OAuth state parameter. Request rejected.', 400);
        }
        const [encoded, providedSig] = stateToken.split('.');
        if (!encoded || !providedSig) {
            throw new AppError('Invalid OAuth state parameter. Request rejected.', 400);
        }
        const expectedSig = crypto
            .createHmac('sha256', ENV.JWT_SECRET)
            .update(encoded)
            .digest('base64url');
        const providedBuf = Buffer.from(providedSig);
        const expectedBuf = Buffer.from(expectedSig);
        if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
            throw new AppError('Invalid OAuth state signature. Request rejected.', 400);
        }
        let stateData;
        try {
            stateData = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
        }
        catch {
            throw new AppError('Malformed OAuth state payload. Request rejected.', 400);
        }
        if (!stateData?.userId || !stateData?.timestamp || Date.now() - stateData.timestamp > OAUTH_STATE_MAX_AGE_MS) {
            throw new AppError('OAuth session expired. Please try connecting Google Drive again.', 400);
        }
        return stateData;
    }

    /**
     * Generates Google OAuth consent URL with HMAC-signed state for CSRF protection
     */
    static generateAuthUrl(userId) {
        const oauth2Client = this.getOAuth2Client();
        const state = this.signState({ userId, timestamp: Date.now() });
        return oauth2Client.generateAuthUrl({
            access_type: 'offline',
            prompt: 'consent',
            scope: ENV.GOOGLE_DRIVE_SCOPES,
            state,
        });
    }

    static async findOrCreateRootFolder(drive, existingFolderId = '') {
        if (existingFolderId && !existingFolderId.startsWith('classconnect_root_')) {
            try {
                const existing = await drive.files.get({
                    fileId: existingFolderId,
                    fields: 'id, mimeType, trashed',
                });
                if (
                    existing.data?.id &&
                    existing.data.mimeType === 'application/vnd.google-apps.folder' &&
                    !existing.data.trashed
                ) {
                    return existing.data.id;
                }
            }
            catch {
                // Folder was deleted or inaccessible — recreate below
            }
        }

        const folderSearch = await drive.files.list({
            q: `name = '${ROOT_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
            fields: 'files(id, name)',
            spaces: 'drive',
        });
        if (folderSearch.data.files && folderSearch.data.files.length > 0 && folderSearch.data.files[0].id) {
            return folderSearch.data.files[0].id;
        }

        const folderCreate = await drive.files.create({
            requestBody: {
                name: ROOT_FOLDER_NAME,
                mimeType: 'application/vnd.google-apps.folder',
                description: 'Class Connect Academic Storage for CSE Section 21',
            },
            fields: 'id',
        });
        if (!folderCreate.data?.id) {
            throw new AppError('Could not create the Class Connect folder in Google Drive.', 500);
        }
        return folderCreate.data.id;
    }

    /**
     * Handles OAuth callback: exchanges authorization code for tokens
     */
    static async handleCallback(code, stateToken) {
        const { userId } = this.verifyState(stateToken);
        const oauth2Client = this.getOAuth2Client();
        const { tokens } = await oauth2Client.getToken(code);
        if (!tokens.access_token) {
            throw new AppError('Failed to acquire access token from Google.', 400);
        }
        oauth2Client.setCredentials(tokens);

        // Retrieve user email from Google OAuth2
        const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
        const userInfo = await oauth2.userinfo.get();
        const connectedEmail = userInfo.data.email || '';

        const existingConnection = await GoogleDriveConnection.findOne({ user: userId });
        const drive = google.drive({ version: 'v3', auth: oauth2Client });

        // Create or find the Class Connect root folder in the user's Drive
        let rootFolderId = '';
        try {
            rootFolderId = await this.findOrCreateRootFolder(drive, existingConnection?.rootFolderId);
        }
        catch (folderErr) {
            console.warn('Could not auto-create Class Connect folder in user drive:', folderErr.message);
        }

        // Fetch initial storage quota (best-effort)
        let storageQuota = { limit: 0, usage: 0, usageInDrive: 0, usageInDriveTrash: 0 };
        try {
            const about = await drive.about.get({ fields: 'storageQuota' });
            if (about.data.storageQuota) {
                storageQuota = {
                    limit: Number(about.data.storageQuota.limit || 0),
                    usage: Number(about.data.storageQuota.usage || 0),
                    usageInDrive: Number(about.data.storageQuota.usageInDrive || 0),
                    usageInDriveTrash: Number(about.data.storageQuota.usageInDriveTrash || 0),
                };
            }
        }
        catch (quotaErr) {
            console.warn('Could not fetch initial Drive storage quota:', quotaErr.message);
        }

        const refreshToken = tokens.refresh_token || existingConnection?.tokens?.refresh_token;
        if (!refreshToken) {
            throw new AppError(
                'Google did not return a refresh token. Please remove Class Connect from your Google Account permissions and reconnect.',
                400,
                { requiresDriveReconnect: true, code: 'DRIVE_AUTH_REQUIRED' }
            );
        }

        await GoogleDriveConnection.findOneAndUpdate(
            { user: userId },
            {
                tokens: {
                    access_token: tokens.access_token,
                    refresh_token: refreshToken,
                    scope: tokens.scope,
                    token_type: tokens.token_type,
                    expiry_date: tokens.expiry_date,
                },
                connectedEmail,
                rootFolderId,
                storageQuota,
                connectedAt: new Date(),
            },
            { upsert: true, new: true }
        );
        await User.findByIdAndUpdate(userId, { googleDriveConnected: true });
        return { userId, email: connectedEmail };
    }

    /**
     * Retrieves an authenticated OAuth2Client for a given user
     */
    static async getAuthenticatedClient(userId) {
        const oauth2Client = this.getOAuth2Client();
        const connection = await GoogleDriveConnection.findOne({ user: userId });
        if (
            !connection ||
            !connection.tokens ||
            !connection.tokens.access_token ||
            this.isPlaceholderToken(connection.tokens.access_token)
        ) {
            await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
            throw new AppError(
                'Google Drive is not connected with a valid Google account. Please connect your Google Drive in Settings before uploading files.',
                400,
                { requiresDriveReconnect: true, code: 'DRIVE_AUTH_REQUIRED' }
            );
        }

        oauth2Client.setCredentials({
            access_token: connection.tokens.access_token,
            refresh_token: connection.tokens.refresh_token,
            expiry_date: connection.tokens.expiry_date,
        });

        // Refresh if token has expired or is expiring soon (within 5 minutes)
        const isExpired = connection.tokens.expiry_date
            ? connection.tokens.expiry_date <= Date.now() + 300000
            : false;

        if (isExpired) {
            if (!connection.tokens.refresh_token) {
                await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
                throw new AppError(
                    'Your Google Drive session expired. Please reconnect your Google Drive in Settings.',
                    400,
                    { requiresDriveReconnect: true, code: 'DRIVE_AUTH_REQUIRED' }
                );
            }
            try {
                const refreshed = await oauth2Client.refreshAccessToken();
                const newTokens = refreshed.credentials;
                connection.tokens.access_token = newTokens.access_token || connection.tokens.access_token;
                if (newTokens.refresh_token) {
                    connection.tokens.refresh_token = newTokens.refresh_token;
                }
                connection.tokens.expiry_date = newTokens.expiry_date || connection.tokens.expiry_date;
                await connection.save();
                oauth2Client.setCredentials({
                    access_token: connection.tokens.access_token,
                    refresh_token: connection.tokens.refresh_token,
                    expiry_date: connection.tokens.expiry_date,
                });
            }
            catch (refreshErr) {
                console.error('Failed to refresh Google Drive token:', refreshErr.message);
                await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
                throw new AppError(
                    'Google Drive session expired or revoked. Please reconnect your Google Drive in Settings.',
                    400,
                    { requiresDriveReconnect: true, code: 'DRIVE_AUTH_REQUIRED' }
                );
            }
        }

        return { oauth2Client, connection };
    }

    /**
     * Uploads a file stream strictly to the user's connected Google Drive
     * and ensures "Anyone with the link can view/download" permission is active.
     */
    static async uploadFile(userId, file) {
        const { oauth2Client, connection } = await this.getAuthenticatedClient(userId);
        const drive = google.drive({ version: 'v3', auth: oauth2Client });

        let uploadedFileId = '';
        try {
            const rootFolderId = await this.findOrCreateRootFolder(drive, connection.rootFolderId);
            if (rootFolderId !== connection.rootFolderId) {
                connection.rootFolderId = rootFolderId;
                await connection.save();
            }

            const fileMetadata = {
                name: file.originalname,
                parents: [rootFolderId],
            };

            const media = {
                mimeType: file.mimetype || 'application/octet-stream',
                body: file.path ? fs.createReadStream(file.path) : Readable.from(file.buffer),
            };

            const response = await drive.files.create({
                requestBody: fileMetadata,
                media,
                fields: 'id, name, webViewLink, webContentLink, size, mimeType',
            });

            uploadedFileId = response.data.id || '';
            if (!uploadedFileId) {
                throw new AppError('Google Drive did not return a file ID after upload.', 502);
            }

            // Require public read permission so every classmate can view and download anytime
            try {
                await drive.permissions.create({
                    fileId: uploadedFileId,
                    requestBody: {
                        role: 'reader',
                        type: 'anyone',
                    },
                });
            }
            catch (permErr) {
                // Clean up orphaned private file so it doesn't clutter the user's Drive
                try {
                    await drive.files.delete({ fileId: uploadedFileId });
                }
                catch {
                    // Best-effort cleanup
                }
                throw new AppError(
                    `Could not enable public link sharing on this Google Drive file (your Google Workspace domain may block "Anyone with the link" sharing). Try connecting a personal Gmail account in Settings. (${permErr.message})`,
                    400,
                    { code: 'DRIVE_SHARING_BLOCKED' }
                );
            }

            // Refresh stored quota best-effort after upload
            try {
                const about = await drive.about.get({ fields: 'storageQuota' });
                if (about.data.storageQuota) {
                    connection.storageQuota = {
                        limit: Number(about.data.storageQuota.limit || 0),
                        usage: Number(about.data.storageQuota.usage || 0),
                        usageInDrive: Number(about.data.storageQuota.usageInDrive || 0),
                        usageInDriveTrash: Number(about.data.storageQuota.usageInDriveTrash || 0),
                    };
                    await connection.save();
                }
            }
            catch {
                // Non-fatal
            }

            return {
                fileId: uploadedFileId,
                fileName: response.data.name || file.originalname,
                webViewLink: response.data.webViewLink || `https://drive.google.com/file/d/${uploadedFileId}/view`,
                webContentLink: response.data.webContentLink || `https://drive.google.com/uc?export=download&id=${uploadedFileId}`,
                fileSize: parseInt(response.data.size || String(file.size || 0), 10),
                mimeType: response.data.mimeType || file.mimetype,
            };
        }
        catch (err) {
            if (err instanceof AppError) {
                throw err;
            }
            const status = err?.code || err?.response?.status;
            const errMsg = err?.response?.data?.error_description || err?.response?.data?.error?.message || err.message || 'Unknown Drive error';
            if (status === 401 || String(errMsg).toLowerCase().includes('invalid_grant') || String(errMsg).toLowerCase().includes('invalid credentials')) {
                await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
                throw new AppError(
                    'Google Drive session expired or revoked. Please reconnect your Google Drive in Settings.',
                    400,
                    { requiresDriveReconnect: true, code: 'DRIVE_AUTH_REQUIRED' }
                );
            }
            if (String(errMsg).toLowerCase().includes('storagequotaexceeded') || String(errMsg).toLowerCase().includes('quota')) {
                throw new AppError('Your Google Drive storage is full. Free up space in Drive and try uploading again.', 400);
            }
            throw new AppError(`Google Drive upload failed: ${errMsg}`, 502);
        }
    }

    /**
     * Disconnects a student's Google Drive account
     */
    static async disconnectDrive(userId) {
        const connection = await GoogleDriveConnection.findOne({ user: userId });
        if (
            connection?.tokens?.access_token &&
            !this.isPlaceholderToken(connection.tokens.access_token) &&
            this.isOAuthConfigured()
        ) {
            try {
                const oauth2Client = this.getOAuth2Client();
                await oauth2Client.revokeToken(connection.tokens.access_token);
            }
            catch (err) {
                console.warn('Google token revocation warning:', err.message);
            }
        }
        await GoogleDriveConnection.findOneAndDelete({ user: userId });
        await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
    }

    /**
     * Retrieves genuine connection status and live Drive usage
     */
    static async getConnectionStatus(userId) {
        const oauthConfigured = this.isOAuthConfigured();
        const connection = await GoogleDriveConnection.findOne({ user: userId });
        if (!connection) {
            await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
            return {
                isConnected: false,
                oauthConfigured,
                clientId: ENV.GOOGLE_CLIENT_ID,
                redirectUri: ENV.GOOGLE_REDIRECT_URI,
            };
        }

        if (!connection.tokens?.access_token || this.isPlaceholderToken(connection.tokens.access_token)) {
            await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
            return {
                isConnected: false,
                needsReconnect: true,
                oauthConfigured,
                connectedEmail: connection.connectedEmail,
                clientId: ENV.GOOGLE_CLIENT_ID,
                redirectUri: ENV.GOOGLE_REDIRECT_URI,
                message: 'Your previous connection used a placeholder link, not real Google OAuth. Please reconnect with Google Drive.',
            };
        }

        if (!oauthConfigured) {
            await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
            return {
                isConnected: false,
                needsReconnect: true,
                oauthConfigured: false,
                connectedEmail: connection.connectedEmail,
                clientId: ENV.GOOGLE_CLIENT_ID,
                redirectUri: ENV.GOOGLE_REDIRECT_URI,
                message: 'GOOGLE_CLIENT_SECRET is not configured in server/.env yet.',
            };
        }

        try {
            const { oauth2Client } = await this.getAuthenticatedClient(userId);
            const drive = google.drive({ version: 'v3', auth: oauth2Client });
            const about = await drive.about.get({ fields: 'user, storageQuota' });
            const storageQuota = about.data.storageQuota
                ? {
                    limit: Number(about.data.storageQuota.limit || 0),
                    usage: Number(about.data.storageQuota.usage || 0),
                    usageInDrive: Number(about.data.storageQuota.usageInDrive || 0),
                    usageInDriveTrash: Number(about.data.storageQuota.usageInDriveTrash || 0),
                }
                : connection.storageQuota;

            connection.storageQuota = storageQuota;
            if (about.data.user?.emailAddress) {
                connection.connectedEmail = about.data.user.emailAddress;
            }
            await connection.save();
            await User.findByIdAndUpdate(userId, { googleDriveConnected: true });

            return {
                isConnected: true,
                oauthConfigured: true,
                connectedEmail: connection.connectedEmail,
                displayName: about.data.user?.displayName,
                connectedAt: connection.connectedAt,
                storageQuota,
                folderName: ROOT_FOLDER_NAME,
            };
        }
        catch (err) {
            await User.findByIdAndUpdate(userId, { googleDriveConnected: false });
            return {
                isConnected: false,
                needsReconnect: true,
                oauthConfigured: true,
                connectedEmail: connection.connectedEmail,
                clientId: ENV.GOOGLE_CLIENT_ID,
                redirectUri: ENV.GOOGLE_REDIRECT_URI,
                message: err.message || 'Google Drive session expired or revoked. Please reconnect.',
            };
        }
    }

    /**
     * Best-effort delete of a file inside the uploader's Google Drive.
     * Never throws so database entries can still be cleaned up if the file was
     * already removed from Drive or the uploader disconnected their account.
     */
    static async deleteFileIfExists(ownerUserId, driveFileId) {
        if (!ownerUserId || !driveFileId) {
            return false;
        }
        try {
            const { oauth2Client } = await this.getAuthenticatedClient(ownerUserId);
            const drive = google.drive({ version: 'v3', auth: oauth2Client });
            await drive.files.delete({ fileId: driveFileId });
            return true;
        }
        catch (err) {
            console.warn(`[drive] Could not delete Drive file ${driveFileId}: ${err.message}`);
            return false;
        }
    }
}
