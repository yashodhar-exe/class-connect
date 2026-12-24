import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Card = ({ children, elevated = false, className, ...props }) => {
  return (
    <div
      className={twMerge(
        clsx(
          'rounded-[28px] p-5 sm:p-6 text-[#1D1D1F]',
          elevated ? 'apple-card-hover' : 'apple-card',
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};
