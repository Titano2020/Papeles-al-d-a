import React from 'react';
import { splitPatente } from '../lib/dates';

interface ChileanPlateProps {
  patente: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ChileanPlate: React.FC<ChileanPlateProps> = ({
  patente,
  size = 'md',
  className = '',
}) => {
  const { left, right } = splitPatente(patente);

  const sizeStyles = {
    sm: {
      wrap: 'px-2.5 py-1 rounded-md border-[1.5px] min-w-[92px]',
      text: 'text-[13px] tracking-[0.09em]',
      dot: 'w-1 h-1 mx-1',
      country: 'text-[6px] tracking-[0.22em] mt-0.5',
    },
    md: {
      wrap: 'px-3.5 py-1.5 rounded-lg border-2 min-w-[132px]',
      text: 'text-[18px] tracking-[0.11em]',
      dot: 'w-1.5 h-1.5 mx-1.5',
      country: 'text-[7px] tracking-[0.28em] mt-0.5',
    },
    lg: {
      wrap: 'px-5 py-2.5 rounded-xl border-2 min-w-[196px]',
      text: 'text-[28px] tracking-[0.12em]',
      dot: 'w-2 h-2 mx-2',
      country: 'text-[9px] tracking-[0.34em] mt-0.5',
    },
  }[size];

  return (
    <div
      className={`inline-flex flex-col items-center justify-center bg-white border-[#0F172A] text-[#0F172A] shadow-xs select-none ${sizeStyles.wrap} ${className}`}
      aria-label={`Patente ${left} ${right}`}
    >
      <div className={`font-mono-plate font-bold leading-none flex items-center ${sizeStyles.text}`}>
        <span>{left}</span>
        {right && (
          <>
            <span
              className={`rounded-full bg-[#0F172A] shrink-0 ${sizeStyles.dot}`}
              aria-hidden="true"
            />
            <span>{right}</span>
          </>
        )}
      </div>
      <span className={`font-sans font-bold uppercase text-[#475569] leading-none ${sizeStyles.country}`}>
        Chile
      </span>
    </div>
  );
};
