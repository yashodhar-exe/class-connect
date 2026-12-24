import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { api, API_BASE_URL } from '../services/api';

const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');
const SocketContext = createContext(undefined);

const mergeMessage = (list, incoming) => {
    if (!incoming?._id)
        return list;
    const incomingId = String(incoming._id);
    if (list.some((m) => String(m._id) === incomingId))
        return list;
    return [...list, incoming].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
};

export const SocketProvider = ({ children }) => {
    const { token, isAuthenticated, isApproved } = useAuth();
    const toast = useToast();
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [messages, setMessages] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [typingUsersMap, setTypingUsersMap] = useState({});

    // Load existing notifications via HTTP
    const refreshNotifications = useCallback(async () => {
        if (!token)
            return;
        try {
            const res = await api.get('/notifications');
            if (res.data?.success) {
                setNotifications(res.data.notifications || []);
                setUnreadCount(res.data.unreadCount || 0);
            }
        }
        catch (err) {
            console.warn('Failed to fetch notifications:', err.message);
        }
    }, [token]);

    // Load active temporary messages via HTTP
    const refreshMessages = useCallback(async () => {
        if (!token)
            return;
        try {
            const res = await api.get('/temporary-messages/messages');
            if (res.data?.success) {
                setMessages(res.data.messages || []);
            }
        }
        catch (err) {
            console.warn('Failed to fetch temporary messages:', err.message);
        }
    }, [token]);

    useEffect(() => {
        if (!isAuthenticated || !token || !isApproved) {
            setSocket((prev) => {
                if (prev)
                    prev.disconnect();
                return null;
            });
            setIsConnected(false);
            setMessages([]);
            setNotifications([]);
            setUnreadCount(0);
            setTypingUsersMap({});
            return;
        }

        refreshNotifications();
        refreshMessages();

        const newSocket = io(SOCKET_URL, {
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
        });

        let hasConnectedOnce = false;
        newSocket.on('connect', () => {
            setIsConnected(true);
            // Resync on reconnects so messages/notifications sent while offline appear
            if (hasConnectedOnce) {
                refreshMessages();
                refreshNotifications();
            }
            hasConnectedOnce = true;
        });

        newSocket.on('disconnect', () => {
            setIsConnected(false);
            setTypingUsersMap({});
        });

        newSocket.on('connect_error', (err) => {
            console.warn('Socket.IO connection error:', err.message);
        });

        // Handle new real-time messages (deduplicated by _id)
        newSocket.on('new_temporary_message', (msg) => {
            setMessages((prev) => mergeMessage(prev, msg));
        });

        // Handle deleted message in real time
        newSocket.on('delete_temporary_message', ({ messageId }) => {
            const targetId = String(messageId);
            setMessages((prev) => prev.filter((m) => String(m._id) !== targetId));
        });

        // Handle user notifications (deduplicated by _id)
        newSocket.on('new_notification', (notif) => {
            const onMessagesPage = window.location.pathname === '/messages';
            const isChatMessage = notif?.type === 'message';
            setNotifications((prev) => {
                if (notif?._id && prev.some((n) => String(n._id) === String(notif._id)))
                    return prev;
                return [notif, ...prev];
            });
            setUnreadCount((c) => c + 1);
            if (notif?.title && !(isChatMessage && onMessagesPage)) {
                toast.info(notif.title, notif.message || '');
            }
        });

        // Handle section announcement
        newSocket.on('section_announcement', (announcement) => {
            const pseudoNotif = {
                _id: 'announcement_' + Date.now(),
                title: `Announcement: ${announcement.title}`,
                message: announcement.message,
                type: 'announcement',
                isRead: false,
                createdAt: new Date().toISOString(),
            };
            setNotifications((prev) => [pseudoNotif, ...prev]);
            setUnreadCount((c) => c + 1);
            if (announcement?.title) {
                toast.info(announcement.title, announcement.message || '');
            }
        });

        // Typing indicators keyed by userId so stop_typing clears reliably
        newSocket.on('user_typing', ({ userId, userName }) => {
            if (!userId && !userName)
                return;
            const key = String(userId || userName);
            setTypingUsersMap((prev) => ({ ...prev, [key]: userName || 'Someone' }));
        });

        newSocket.on('user_stop_typing', ({ userId, userName }) => {
            setTypingUsersMap((prev) => {
                const next = { ...prev };
                if (userId)
                    delete next[String(userId)];
                if (userName) {
                    for (const [k, v] of Object.entries(next)) {
                        if (v === userName)
                            delete next[k];
                    }
                }
                return next;
            });
        });

        setSocket(newSocket);
        return () => {
            newSocket.disconnect();
        };
    }, [isAuthenticated, isApproved, token, refreshMessages, refreshNotifications, toast]);

    const sendMessage = async (text) => {
        if (!token)
            throw new Error('You must be signed in to send messages.');
        const res = await api.post('/temporary-messages/messages', { message: text });
        const created = res.data?.data;
        if (created) {
            // Add immediately for sender; incoming socket event deduplicates by _id
            setMessages((prev) => mergeMessage(prev, created));
        }
        return created;
    };

    const sendTyping = () => {
        if (socket && isConnected) {
            socket.emit('typing');
        }
    };

    const sendStopTyping = () => {
        if (socket && isConnected) {
            socket.emit('stop_typing');
        }
    };

    const markNotificationRead = async (id) => {
        if (!token)
            return;
        try {
            await api.patch(`/notifications/notifications/${id}/read`);
            setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
            setUnreadCount((c) => Math.max(0, c - 1));
        }
        catch (err) {
            console.error('Error marking notification read:', err);
        }
    };

    const markAllNotificationsRead = async () => {
        if (!token)
            return;
        try {
            await api.post('/notifications/notifications/read-all');
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
            setUnreadCount(0);
        }
        catch (err) {
            console.error('Error marking all notifications read:', err);
        }
    };

    const typingUsers = Object.values(typingUsersMap);

    return (<SocketContext.Provider value={{
            socket,
            isConnected,
            messages,
            notifications,
            unreadNotificationCount: unreadCount,
            typingUsers,
            sendMessage,
            sendTyping,
            sendStopTyping,
            markNotificationRead,
            markAllNotificationsRead,
            refreshNotifications,
            refreshMessages,
        }}>
      {children}
    </SocketContext.Provider>);
};

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
};
