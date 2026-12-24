import React from 'react';
import { Outlet } from 'react-router-dom';
import { Terminal } from 'lucide-react';
import { AuthBrandPanel } from './AuthBrandPanel';

export const AuthLayout = () => {
  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col lg:flex-row items-center justify-center lg:justify-between font-sans px-4 sm:px-6 lg:px-0 py-12 lg:py-0">
      <AuthBrandPanel />

      <div className="w-full max-w-[460px] lg:max-w-none lg:w-[560px] xl:w-[620px] lg:shrink-0 lg:pr-20 xl:pr-32 lg:pl-4 space-y-7">
        {/* Compact Logo on mobile/tablet */}
        <div className="flex lg:hidden items-center justify-center gap-2.5 select-none">
          <div className="w-9 h-9 rounded-sm bg-[#6C35F5] flex items-center justify-center text-white">
            <Terminal className="w-5 h-5" />
          </div>
          <span className="font-semibold text-[22px] tracking-[-0.03em] text-[#0B0B0F]">
            Class Connect
          </span>
        </div>

        <Outlet />
      </div>
    </div>
  );
};
