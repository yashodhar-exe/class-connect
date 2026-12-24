import React from 'react';
import TechText from '../ui/TechText';
import { useTheme } from '../../contexts/ThemeContext';

export const AuthBrandPanel = () => {
  const { accentColor } = useTheme();

  return (
    <div className="hidden lg:flex flex-1 min-w-0 flex-col justify-center pl-10 xl:pl-16 pr-4 select-none">
      <div className="w-full max-w-[720px]">
        <div className="flex flex-col -space-y-4 xl:-space-y-6">
          <div className="w-full h-[136px] xl:h-[164px]">
            <TechText
              text="CLASS"
              fontWeight={800}
              fontSize={180}
              letterSpacing={-0.04}
              align="left"
              color="#0B0B0F"
              accentColor={accentColor}
              reveal="letter"
              dashLength={4}
              dashGap={2}
              specks={15}
              intro="none"
              introDuration={2}
              clickKick
              guides={false}
            />
          </div>
          <div className="w-full h-[136px] xl:h-[164px]">
            <TechText
              text="CONNECT"
              fontWeight={800}
              fontSize={180}
              letterSpacing={-0.04}
              align="left"
              color="#0B0B0F"
              accentColor={accentColor}
              reveal="letter"
              dashLength={4}
              dashGap={2}
              specks={15}
              intro="none"
              introDuration={2}
              clickKick
              guides={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
