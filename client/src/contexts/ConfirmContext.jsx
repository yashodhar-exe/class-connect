import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';

const ConfirmContext = createContext(undefined);

const DEFAULT_OPTIONS = {
  title: 'Confirm',
  message: '',
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  variant: 'danger',
};

export const ConfirmProvider = ({ children }) => {
  const [state, setState] = useState({ ...DEFAULT_OPTIONS, isOpen: false });
  const resolverRef = useRef(null);

  const settle = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setState((prev) => ({ ...prev, isOpen: false }));
    resolve?.(result);
  }, []);

  const confirm = useCallback((options) => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    const normalized =
      typeof options === 'string'
        ? { ...DEFAULT_OPTIONS, message: options }
        : { ...DEFAULT_OPTIONS, ...options };

    setState({ ...normalized, isOpen: true });
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        isOpen={state.isOpen}
        onClose={() => settle(false)}
        title={state.title}
        maxWidth="sm"
      >
        <div className="space-y-5">
          {state.message && (
            <p className="text-[13.5px] leading-relaxed text-[#6E6E73]">
              {state.message}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => settle(false)}
            >
              {state.cancelLabel}
            </Button>
            <Button
              type="button"
              variant={state.variant}
              size="sm"
              onClick={() => settle(true)}
            >
              {state.confirmLabel}
            </Button>
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
