import mongoose, { Schema } from 'mongoose';

const pushSubscriptionSchema = new Schema({
    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    endpoint: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    keys: {
        p256dh: {
            type: String,
            required: true,
        },
        auth: {
            type: String,
            required: true,
        },
    },
    userAgent: {
        type: String,
        default: '',
    },
}, {
    timestamps: true,
});

export const PushSubscription = mongoose.model('PushSubscription', pushSubscriptionSchema);
