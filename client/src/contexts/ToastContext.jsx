import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';
import SwipeToast from '../components/ui/SwipeToast';

const ToastContext = createContext(undefined);

const MAX_TOASTS = 4;

const VARIANT_CONFIG = {
  success: {
    icon: <CheckCircle2 />,
    iconBg: '#E7F8EC',
    iconColor: '#1D7F3C',
    duration: 3000,
  },
  error: {
    icon: <AlertCircle />,
    iconBg: '#FEECEB',
    iconColor: '#D92D20',
    duration: 4500,
  },
  warning: {
    icon: <AlertTriangle />,
    iconBg: '#FFF4E5',
    iconColor: '#B86300',
    duration: 4000,
  },
  info: {
    icon: <Info />,
    iconBg: 'var(--ios-blue-tint)',
    iconColor: 'var(--ios-blue)',
    duration: 3500,
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const seqRef = useRef(0);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(({
    title,
    description = '',
    variant = 'info',
    duration,
    actionLabel = '',
    onAction,
    closeButton = false,
  }) => {
    const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
    const id = `${Date.now()}-${++seqRef.current}`;
    const entry = {
      id,
      title,
      description,
      icon: cfg.icon,
      iconBg: cfg.iconBg,
      iconColor: cfg.iconColor,
      duration: duration ?? cfg.duration,
      actionLabel,
      onAction,
      closeButton,
    };
    setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), entry]);
    return id;
  }, []);

  const toast = useMemo(() => ({
    show: showToast,
    success: (title, description = '', opts = {}) =>
      showToast({ title, description, variant: 'success', ...opts }),
    error: (title, description = '', opts = {}) =>
      showToast({ title, description, variant: 'error', ...opts }),
    warning: (title, description = '', opts = {}) =>
      showToast({ title, description, variant: 'warning', ...opts }),
    info: (title, description = '', opts = {}) =>
      showToast({ title, description, variant: 'info', ...opts }),
  }), [showToast]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="fixed left-1/2 -translate-x-1/2 bottom-4 sm:bottom-6 z-[99999] flex flex-col items-center pointer-events-none w-[calc(100vw-2rem)] max-w-[356px]"
        aria-label="Notifications"
      >
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto max-w-full flex justify-center w-full">
            <SwipeToast
              inline
              title={t.title}
              description={t.description}
              icon={t.icon}
              iconBg={t.iconBg}
              iconColor={t.iconColor}
              duration={t.duration}
              actionLabel={t.actionLabel}
              onAction={t.onAction}
              closeButton={t.closeButton}
              fuse="none"
              onClose={() => removeToast(t.id)}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};
