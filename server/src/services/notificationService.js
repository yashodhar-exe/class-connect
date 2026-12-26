import { Notification } from '../models/Note.js';
import { User } from '../models/User.js';
import { sendNotificationToUser } from './socketService.js';
import { sendPushToUsers } from './webPushService.js';

export const notifyApprovedUsers = async ({
    excludeUserId,
    title,
    message,
    type = 'system',
    link = '',
}) => {
    try {
        const filter = {
            $or: [{ status: 'approved' }, { role: 'admin' }],
        };
        if (excludeUserId) {
            filter._id = { $ne: excludeUserId };
        }

        const recipients = await User.find(filter).select('_id').lean();
        if (recipients.length === 0) return;

        const docs = recipients.map((recipient) => ({
            recipient: recipient._id,
            title,
            message,
            type,
            link,
        }));

        const created = await Notification.insertMany(docs);
        const recipientIds = [];
        for (const notif of created) {
            const idStr = notif.recipient.toString();
            recipientIds.push(notif.recipient);
            sendNotificationToUser(idStr, notif);
        }

        // Dispatch background Chrome/Web Push asynchronously without delaying API responses
        sendPushToUsers(recipientIds, {
            title,
            body: message,
            url: link || '/',
            tag: type,
        }).catch(() => {});
    }
    catch (err) {
        console.error(`[notify] Failed to send ${type} notifications:`, err.message);
    }
};
