import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { User } from '../models/User.js';

let io = null;

const getRoomSection = (user) => String(user?.section || ENV.ALLOWED_SECTION || '21').trim();

export const initSocket = (server) => {
    io = new SocketIOServer(server, {
        cors: {
            origin: ENV.CORS_ORIGINS,
            methods: ['GET', 'POST'],
            credentials: true,
        },
        transports: ['websocket', 'polling'],
    });
    // Authentication Middleware for WebSocket Connections
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
            if (!token) {
                return next(new Error('Authentication token required'));
            }
            const decoded = jwt.verify(token, ENV.JWT_SECRET);
            const user = await User.findById(decoded.id);
            if (!user) {
                return next(new Error('User not found'));
            }
            if (user.role !== 'admin' && user.status !== 'approved') {
                return next(new Error('Account not approved'));
            }
            socket.user = user;
            next();
        }
        catch (err) {
            next(new Error('Socket authentication failed: ' + err.message));
        }
    });
    io.on('connection', (socket) => {
        const user = socket.user;
        const userId = user._id.toString();
        const section = getRoomSection(user);
        const room = `section_${section}`;
        // Join section room and private user room
        socket.join(room);
        socket.join(`user_${userId}`);
        console.log(`[socket] ${user.rollNumber} connected (section ${section})`);
        // Handle real-time typing events
        socket.on('typing', () => {
            socket.to(room).emit('user_typing', {
                userId,
                userName: user.name,
            });
        });
        socket.on('stop_typing', () => {
            socket.to(room).emit('user_stop_typing', {
                userId,
                userName: user.name,
            });
        });
        socket.on('disconnect', () => {
            socket.to(room).emit('user_stop_typing', {
                userId,
                userName: user.name,
            });
        });
    });
    return io;
};
export const getIO = () => {
    if (!io) {
        throw new Error('Socket.io has not been initialized yet.');
    }
    return io;
};
export const broadcastTemporaryMessage = (section, messageData) => {
    if (io) {
        io.to(`section_${String(section || ENV.ALLOWED_SECTION || '21').trim()}`).emit('new_temporary_message', messageData);
    }
};
export const broadcastDeleteMessage = (section, messageId) => {
    if (io) {
        io.to(`section_${String(section || ENV.ALLOWED_SECTION || '21').trim()}`).emit('delete_temporary_message', {
            messageId: String(messageId),
        });
    }
};
export const sendNotificationToUser = (userId, notificationData) => {
    if (io) {
        io.to(`user_${userId}`).emit('new_notification', notificationData);
    }
};
export const broadcastSectionNotification = (section, notificationData) => {
    if (io) {
        io.to(`section_${String(section || ENV.ALLOWED_SECTION || '21').trim()}`).emit('section_announcement', notificationData);
    }
};
