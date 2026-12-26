import { Notification } from '../models/Note.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { ENV, isWebPushConfigured } from '../config/env.js';
import { sendPushToUsers } from '../services/webPushService.js';
import { AppError } from '../middleware/errorHandler.js';
export const getNotifications = async (req, res, next) => {
    try {
        const notifications = await Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50);
        const unreadCount = await Notification.countDocuments({ recipient: req.user._id, isRead: false });
        res.status(200).json({
            success: true,
            unreadCount,
            notifications,
        });
    }
    catch (err) {
        next(err);
    }
};
export const markAsRead = async (req, res, next) => {
    try {
        const { notificationId } = req.params;
        const notification = await Notification.findOneAndUpdate({ _id: notificationId, recipient: req.user._id }, { isRead: true }, { new: true });
        if (!notification)
            return next(new AppError('Notification not found.', 404));
        res.status(200).json({ success: true, notification });
    }
    catch (err) {
        next(err);
    }
};
export const markAllAsRead = async (req, res, next) => {
    try {
        await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
        res.status(200).json({ success: true, message: 'All notifications marked as read.' });
    }
    catch (err) {
        next(err);
    }
};
export const getVapidPublicKey = async (_req, res) => {
    const configured = isWebPushConfigured();
    res.status(200).json({
        success: true,
        configured,
        publicKey: configured ? ENV.VAPID_PUBLIC_KEY : '',
    });
};
export const subscribePush = async (req, res, next) => {
    try {
        if (!isWebPushConfigured()) {
            return next(new AppError('Push notifications are not configured on the server yet.', 503));
        }
        const { endpoint, keys } = req.body || {};
        if (!endpoint || typeof endpoint !== 'string' || !keys?.p256dh || !keys?.auth) {
            return next(new AppError('Invalid push subscription payload.', 400));
        }
        await PushSubscription.findOneAndUpdate(
            { endpoint },
            {
                user: req.user._id,
                endpoint,
                keys: {
                    p256dh: String(keys.p256dh),
                    auth: String(keys.auth),
                },
                userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
            },
            { upsert: true, new: true }
        );
        res.status(200).json({ success: true, message: 'Push notifications enabled.' });
    }
    catch (err) {
        next(err);
    }
};
export const unsubscribePush = async (req, res, next) => {
    try {
        const { endpoint } = req.body || {};
        if (!endpoint || typeof endpoint !== 'string') {
            return next(new AppError('Subscription endpoint is required.', 400));
        }
        await PushSubscription.deleteOne({ endpoint, user: req.user._id });
        res.status(200).json({ success: true, message: 'Push notifications disabled.' });
    }
    catch (err) {
        next(err);
    }
};
export const sendTestPush = async (req, res, next) => {
    try {
        if (!isWebPushConfigured()) {
            return next(new AppError('Push notifications are not configured on the server yet.', 503));
        }
        const result = await sendPushToUsers([req.user._id], {
            title: 'Class Connect',
            body: 'Chrome notifications are working!',
            url: '/profile',
            tag: 'test',
        });
        if (result.sent === 0) {
            return next(new AppError('No active push subscription found for this account.', 404));
        }
        res.status(200).json({ success: true, message: 'Test notification sent.' });
    }
    catch (err) {
        next(err);
    }
};
