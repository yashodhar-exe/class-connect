import cron from 'node-cron';
import { TemporaryMessage, Notification } from '../models/Note.js';
import { Assignment } from '../models/Assignment.js';
import { User } from '../models/User.js';
import { sendNotificationToUser } from './socketService.js';

export const initCronJobs = () => {
    // Purge expired temporary messages every 15 minutes
    cron.schedule('*/15 * * * *', async () => {
        try {
            const result = await TemporaryMessage.deleteMany({ expiresAt: { $lt: new Date() } });
            if (result.deletedCount > 0) {
                console.log(`[cron] Purged ${result.deletedCount} expired messages`);
            }
        }
        catch (err) {
            console.error('[cron] Message cleanup failed:', err.message);
        }
    });

    // Daily assignment due-date reminder at 08:00 AM
    cron.schedule('0 8 * * *', async () => {
        try {
            const now = new Date();
            const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
            const dueAssignments = await Assignment.find({
                status: 'active',
                dueDate: { $gte: now, $lte: next24h },
            });
            if (dueAssignments.length === 0) return;

            const sectionStudents = await User.find({ role: 'student', status: 'approved' });
            for (const assignment of dueAssignments) {
                for (const student of sectionStudents) {
                    const notif = await Notification.create({
                        recipient: student._id,
                        title: `Due Soon: ${assignment.title}`,
                        message: `Assignment for ${assignment.subject} is due in less than 24 hours (${assignment.dueDate.toLocaleTimeString()}).`,
                        type: 'assignment',
                        link: '/assignments',
                    });
                    sendNotificationToUser(student._id.toString(), notif);
                }
            }
            console.log(`[cron] Sent reminders for ${dueAssignments.length} upcoming assignments`);
        }
        catch (err) {
            console.error('[cron] Assignment reminder failed:', err.message);
        }
    });
};
