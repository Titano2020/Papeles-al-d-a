import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Maximize2 } from 'lucide-react';

interface DocumentQRProps {
  value: string;
  size?: number;
  label?: string;
  onZoom?: () => void;
  className?: string;
}

export const DocumentQR: React.FC<DocumentQRProps> = ({
  value,
  size = 136,
  label = 'Ampliar QR',
  onZoom,
  className = '',
}) => {
  const safeValue = value?.trim() || 'SIN-CODIGO-QR';

  const content = (
    <div
      className={`relative inline-flex flex-col items-center justify-center bg-white rounded-xl p-3 border border-[#E2E6EC] ${
        onZoom
          ? 'cursor-pointer hover:border-[#0A2E5C] active:scale-[0.98] transition-all group'
          : ''
      } ${className}`}
    >
      <QRCodeSVG
        value={safeValue}
        size={size}
        level="M"
        bgColor="#FFFFFF"
        fgColor="#0A0F1A"
        marginSize={1}
      />
      {onZoom && (
        <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0A2E5C] group-hover:underline">
          <Maximize2 className="w-3 h-3" aria-hidden="true" />
          {label}
        </span>
      )}
    </div>
  );

  if (onZoom) {
    return (
      <button
        type="button"
        onClick={onZoom}
        className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A2E5C] rounded-xl"
        aria-label={`Ampliar código QR: ${label}`}
      >
        {content}
      </button>
    );
  }

  return content;
};
