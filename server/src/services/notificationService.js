import { Notification } from '../models/Note.js';
import { User } from '../models/User.js';
import { sendNotificationToUser } from './socketService.js';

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
        for (const notif of created) {
            sendNotificationToUser(notif.recipient.toString(), notif);
        }
    }
    catch (err) {
        console.error(`[notify] Failed to send ${type} notifications:`, err.message);
    }
};
