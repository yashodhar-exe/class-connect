import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Badge = ({ children, variant = 'neutral', size = 'sm', className, ...props }) => {
  const base = 'inline-flex items-center font-medium tracking-[-0.005em] rounded-full select-none';

  const sizes = {
    sm: 'text-[11px] px-2.5 py-0.5 leading-4',
    md: 'text-xs px-3 py-1 leading-4',
  };

  const variants = {
    live: 'bg-[#E7F8EC] text-[#1D7F3C]',
    success: 'bg-[#E7F8EC] text-[#1D7F3C]',
    deploying: 'bg-accent-tint text-accent',
    purple: 'bg-accent-tint text-accent',
    neutral: 'bg-[#EFEFF4] text-[#6E6E73]',
    error: 'bg-[#FEECEB] text-[#D92D20]',
    warning: 'bg-[#FFF4E5] text-[#B86300]',
  };

  return (
    <span className={twMerge(clsx(base, sizes[size], variants[variant], className))} {...props}>
      {children}
    </span>
  );
};
