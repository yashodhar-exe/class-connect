import React from 'react';
import { Jelly } from 'ldrs/react';
import 'ldrs/react/Jelly.css';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all duration-150 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 disabled:opacity-45 disabled:cursor-not-allowed select-none active:scale-[0.98]';

  const sizeStyles = {
    sm: 'h-9 px-4 text-[13px] tracking-[-0.01em]',
    md: 'h-10 px-5 text-sm tracking-[-0.01em]',
    lg: 'h-12 px-6 text-[15px] tracking-[-0.01em]',
  };

  const variantStyles = {
    primary: 'bg-[#1D1D1F] text-white hover:bg-[#333336]',
    secondary: 'bg-[#FFFFFF] text-[#1D1D1F] shadow-apple-xs hover:bg-[#F5F5F7]',
    tertiary: 'bg-transparent text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#EFEFF4]',
    accent: 'bg-accent text-white hover:bg-accent-hover',
    danger: 'bg-[#FF3B30] text-white hover:bg-[#E03126]',
  };

  return (
    <button
      className={twMerge(clsx(baseStyles, sizeStyles[size], variantStyles[variant], className))}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="flex items-center gap-2">
          <Jelly size={size === 'sm' ? 16 : size === 'lg' ? 20 : 18} speed={0.9} color="currentColor" />
          <span>Loading...</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};
