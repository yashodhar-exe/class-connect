import React, { forwardRef, useId } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Input = forwardRef(({ label, error, helperText, className, id, ...props }, ref) => {
  const reactId = useId();
  const inputId = id || props.name || reactId;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[#6E6E73] px-0.5">
          {label}
        </label>
      )}
      <input
        id={inputId}
        ref={ref}
        className={twMerge(
          clsx(
            'w-full bg-[#F5F5F7] text-[#1D1D1F] rounded-[14px] px-4 py-2.5 text-sm placeholder:text-[#86868B] border border-transparent transition-all duration-150 focus:outline-none focus:bg-white focus:ring-2',
            error
              ? 'border-[#FF3B30]/40 focus:ring-[#FF3B30]/25'
              : 'focus:border-accent/40 focus:ring-accent/20',
            className
          )
        )}
        {...props}
      />
      {error && <p className="text-xs text-[#FF3B30] px-0.5">{error}</p>}
      {helperText && !error && <p className="text-xs text-[#86868B] px-0.5">{helperText}</p>}
    </div>
  );
});

Input.displayName = 'Input';
