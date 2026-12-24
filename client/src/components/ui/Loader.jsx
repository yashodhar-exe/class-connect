import React from 'react';
import { Jelly } from 'ldrs/react';
import 'ldrs/react/Jelly.css';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useTheme } from '../../contexts/ThemeContext';

export const Loader = ({
  size = 36,
  speed = 0.9,
  color,
  label,
  fullScreen = false,
  className,
}) => {
  const { accentColor } = useTheme();
  const resolvedColor = color || accentColor;
  const content = (
    <div
      role="status"
      aria-live="polite"
      className={twMerge(
        clsx('w-full flex flex-col items-center justify-center text-center gap-3', className)
      )}
    >
      <Jelly size={size} speed={speed} color={resolvedColor} />
      <span className="sr-only">{label || 'Loading...'}</span>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F5F5F7]">
        {content}
      </div>
    );
  }

  return content;
};
