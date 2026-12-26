import { setVapidDetails, sendNotification } from 'web-push';
import { ENV, isWebPushConfigured } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';

let configured = false;

const ensureConfigured = () => {
    if (configured) return true;
    if (!isWebPushConfigured()) return false;
    setVapidDetails(ENV.VAPID_SUBJECT, ENV.VAPID_PUBLIC_KEY, ENV.VAPID_PRIVATE_KEY);
    configured = true;
    return true;
};

export const sendPushToUsers = async (userIds, payload) => {
    if (!ensureConfigured() || !Array.isArray(userIds) || userIds.length === 0) {
        return { sent: 0, failed: 0 };
    }

    try {
        const subscriptions = await PushSubscription.find({ user: { $in: userIds } }).lean();
        if (subscriptions.length === 0) {
            return { sent: 0, failed: 0 };
        }

        const body = JSON.stringify({
            title: payload.title || 'Class Connect',
            body: payload.body || '',
            url: payload.url || '/',
            tag: payload.tag || 'general',
            icon: payload.icon || '/favicon.svg',
        });

        const staleIds = [];
        let sent = 0;
        let failed = 0;

        const results = await Promise.allSettled(
            subscriptions.map((sub) =>
                sendNotification(
                    {
                        endpoint: sub.endpoint,
                        keys: sub.keys,
                    },
                    body
                )
            )
        );

        results.forEach((result, idx) => {
            if (result.status === 'fulfilled') {
                sent += 1;
                return;
            }
            failed += 1;
            const statusCode = result.reason?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
                staleIds.push(subscriptions[idx]._id);
            }
        });

        if (staleIds.length > 0) {
            await PushSubscription.deleteMany({ _id: { $in: staleIds } });
        }

        return { sent, failed };
    }
    catch (err) {
        console.error('[push] Failed to dispatch push notifications:', err.message);
        return { sent: 0, failed: 0 };
    }
};
