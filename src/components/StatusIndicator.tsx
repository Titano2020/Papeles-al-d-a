import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { ExpiryInfo } from '../types';

interface StatusIndicatorProps {
  info: ExpiryInfo;
  compact?: boolean;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  info,
  compact = false,
  className = '',
}) => {
  const text = compact ? info.shortLabel : info.label;

  if (info.status === 'vencido') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap ${className}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (info.status === 'por_vencer') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] tabular-nums whitespace-nowrap ${className}`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (info.status === 'permanente') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] whitespace-nowrap ${className}`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#0A2E5C]" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  if (info.status === 'sin_fecha') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap ${className}`}
      >
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] tabular-nums whitespace-nowrap ${className}`}
    >
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
};
