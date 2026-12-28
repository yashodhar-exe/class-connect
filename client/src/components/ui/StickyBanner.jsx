'use client';
import React, { useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs) => twMerge(clsx(inputs));

export const StickyBanner = ({
  className,
  children,
  hideOnScroll = false,
  onClose,
}) => {
  const [open, setOpen] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    if (dismissed) return;
    if (hideOnScroll && latest > 40) {
      setOpen(false);
    } else {
      setOpen(true);
    }
  });

  const handleClose = () => {
    setDismissed(true);
    setOpen(false);
  };

  return (
    <AnimatePresence onExitComplete={() => dismissed && onClose?.()}>
      {open && (
        <motion.div
          key="sticky-banner"
          className={cn(
            'sticky inset-x-0 top-0 z-40 flex min-h-14 w-full items-center justify-center bg-transparent px-10 py-2',
            className
          )}
          initial={reduceMotion ? { opacity: 0 } : { y: -100, opacity: 0 }}
          animate={reduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: -100, opacity: 0 }}
          transition={{
            duration: reduceMotion ? 0.15 : 0.3,
            ease: 'easeInOut',
          }}
        >
          {children}

          <motion.button
            type="button"
            aria-label="Dismiss banner"
            initial={reduceMotion ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute inset-y-0 right-3 my-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            onClick={handleClose}
          >
            <CloseIcon className="h-4 w-4 text-white" />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const CloseIcon = (props) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M18 6l-12 12" />
      <path d="M6 6l12 12" />
    </svg>
  );
};
