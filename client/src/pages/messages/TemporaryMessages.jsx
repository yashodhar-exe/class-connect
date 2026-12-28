import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, Trash2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { DotPulse } from 'ldrs/react';
import 'ldrs/react/DotPulse.css';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { Card } from '../../components/ui/Card';
import { api } from '../../services/api';

export const TemporaryMessages = () => {
  const { user, isAdmin } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const reduceMotion = useReducedMotion();
  const { messages, sendMessage, typingUsers, sendTyping, sendStopTyping, refreshMessages } = useSocket();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const threadRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mountedAtRef = useRef(Date.now());

  const scrollToBottom = () => {
    const el = threadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingUsers.length]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleInputChange = (e) => {
    setText(e.target.value);
    sendTyping();
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sendStopTyping();
    }, 2000);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    sendStopTyping();
    try {
      await sendMessage(text.trim());
      setText('');
    } catch (err) {
      toast.error('Failed to send message', err.response?.data?.message || err.message);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId) => {
    const ok = await confirm({
      title: 'Delete Message',
      message: 'Delete this message?',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/temporary-messages/messages/${messageId}`);
      await refreshMessages();
      toast.success('Message deleted');
    } catch (err) {
      toast.error('Failed to delete message', err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto space-y-6">
      <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-[-0.03em] text-[#0B0B0F]">
        Messages
      </h1>

      <Card className="p-0 h-[calc(100vh-13rem)] min-h-[360px] flex flex-col overflow-hidden">
        {/* Thread */}
        <div
          ref={threadRef}
          className="flex-1 overflow-y-auto scroll-inset px-5 sm:px-7 py-6 space-y-4"
        >
          {messages.length === 0 && typingUsers.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[13px] text-[#86868B]">
              No messages yet.
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {messages.map((m) => {
                const senderId =
                  typeof m.sender === 'object' && m.sender !== null ? m.sender._id || m.sender.id : m.sender;
                const currentUserId = user?.id || user?._id;
                const isSender = Boolean(senderId && currentUserId && String(senderId) === String(currentUserId));
                const timeStr = new Date(m.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const isFresh =
                  new Date(m.createdAt || Date.now()).getTime() >= mountedAtRef.current - 1500;

                return (
                  <motion.div
                    key={m._id}
                    initial={
                      !isFresh
                        ? false
                        : reduceMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: isSender ? 18 : 12, scale: isSender ? 0.9 : 0.94 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      reduceMotion
                        ? { opacity: 0, transition: { duration: 0.12 } }
                        : { opacity: 0, scale: 0.9, transition: { duration: 0.16, ease: 'easeOut' } }
                    }
                    transition={
                      reduceMotion
                        ? { duration: 0.12 }
                        : {
                            type: 'spring',
                            stiffness: isSender ? 460 : 420,
                            damping: isSender ? 32 : 30,
                            mass: 0.8,
                          }
                    }
                    className={`group flex flex-col max-w-[76%] sm:max-w-[65%] ${
                      isSender ? 'items-end ml-auto origin-bottom-right' : 'items-start origin-bottom-left'
                    }`}
                  >
                    <div className="flex items-center gap-2 px-1.5 mb-1">
                      {isSender && (isSender || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(m._id)}
                          aria-label="Delete message"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#86868B] hover:text-[#FF3B30] transition-opacity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isSender ? (
                        <>
                          <span className="text-[11px] text-[#86868B] tabular-nums">{timeStr}</span>
                          <span className="text-xs font-medium text-[#6E6E73]">{m.senderName}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-xs font-medium text-[#6E6E73]">{m.senderName}</span>
                          <span className="text-[11px] text-[#86868B] tabular-nums">{timeStr}</span>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(m._id)}
                              aria-label="Delete message"
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#86868B] hover:text-[#FF3B30] transition-opacity"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div
                      className={`px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap ${
                        isSender
                          ? 'bg-accent text-white rounded-[20px] rounded-tr-[6px]'
                          : 'bg-[#EFEFF4] text-[#1D1D1F] rounded-[20px] rounded-tl-[6px]'
                      }`}
                    >
                      {m.message}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
          <AnimatePresence>
            {typingUsers.length > 0 && (
              <motion.div
                key="typing-indicator"
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
                transition={
                  reduceMotion
                    ? { duration: 0.12 }
                    : { type: 'spring', stiffness: 420, damping: 30, mass: 0.8 }
                }
                className="flex flex-col items-start max-w-[76%] sm:max-w-[65%] origin-bottom-left"
                role="status"
                aria-live="polite"
              >
                <span className="text-xs font-medium text-[#6E6E73] px-1.5 mb-1">
                  {typingUsers.join(', ')}
                </span>
                <div className="px-4 py-3.5 bg-[#EFEFF4] rounded-[20px] rounded-tl-[6px] inline-flex items-center">
                  <DotPulse size={28} speed={1.3} color="#86868B" />
                  <span className="sr-only">
                    {typingUsers.join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="px-5 py-4 border-t border-black/[0.06] bg-white flex items-center gap-3"
        >
          <input
            type="text"
            value={text}
            onChange={handleInputChange}
            placeholder="Message..."
            className="flex-1 h-11 px-5 rounded-full bg-[#F5F5F7] text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:bg-white focus:ring-2 focus:ring-accent/25 transition-all"
            maxLength={1000}
          />
          <motion.button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label="Send message"
            whileTap={!text.trim() || sending || reduceMotion ? undefined : { scale: 0.88 }}
            transition={{ type: 'spring', stiffness: 520, damping: 28 }}
            className="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center hover:bg-accent-hover disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            <motion.span
              animate={sending && !reduceMotion ? { y: -3, opacity: 0.65 } : { y: 0, opacity: 1 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="flex items-center justify-center"
            >
              <ArrowUp className="w-5 h-5" />
            </motion.span>
          </motion.button>
        </form>
      </Card>
    </div>
  );
};
