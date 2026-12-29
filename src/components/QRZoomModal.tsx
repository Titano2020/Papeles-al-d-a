import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { RotateCw, X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

export interface ZoomTarget {
  mode: 'qr' | 'image';
  title: string;
  subtitle?: string;
  qrValue?: string;
  imageUrl?: string;
}

interface QRZoomModalProps {
  target: ZoomTarget | null;
  onClose: () => void;
}

export const QRZoomModal: React.FC<QRZoomModalProps> = ({ target, onClose }) => {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; startScale: number } | null>(null);

  useEffect(() => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=') setScale((s) => Math.min(4, +(s + 0.5).toFixed(2)));
      if (e.key === '-') setScale((s) => Math.max(0.75, +(s - 0.5).toFixed(2)));
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [target, onClose]);

  if (!target) return null;

  const isQR = target.mode === 'qr';

  const handleZoomIn = () => setScale((s) => Math.min(4, +(s + 0.5).toFixed(2)));
  const handleZoomOut = () => {
    setScale((s) => {
      const next = Math.max(1, +(s - 0.5).toFixed(2));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };
  const handleReset = () => {
    setScale(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    setOffset({
      x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), startScale: scale };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const next = Math.min(
        4,
        Math.max(1, +(pinchStartRef.current.startScale * (dist / pinchStartRef.current.dist)).toFixed(2))
      );
      setScale(next);
      if (next <= 1) setOffset({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) pinchStartRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-white text-[#0F172A] select-none"
      role="dialog"
      aria-modal="true"
      aria-label={target.title}
    >
      {/* Top minimal bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-[#E2E6EC] pt-safe">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#0F172A] truncate">{target.title}</h2>
          {target.subtitle && (
            <p className="text-xs text-[#526072] font-mono-plate truncate">{target.subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] transition-colors shrink-0"
          aria-label="Cerrar zoom"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main high-contrast viewing stage */}
      <div
        className={`flex-1 overflow-hidden flex items-center justify-center p-4 touch-none ${
          isQR ? 'bg-white' : 'bg-[#0F172A]'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={() => {
          if (scale > 1) {
            setScale(1);
            setOffset({ x: 0, y: 0 });
          } else {
            setScale(2);
          }
        }}
      >
        <div
          className="transition-transform duration-150 ease-out flex flex-col items-center justify-center"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)`,
          }}
        >
          {isQR ? (
            <div className="bg-white p-6 rounded-2xl border-2 border-[#0F172A] shadow-sm flex flex-col items-center">
              <QRCodeSVG
                value={target.qrValue || 'SIN-CODIGO-QR'}
                size={272}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#000000"
                marginSize={2}
              />
            </div>
          ) : target.imageUrl ? (
            <img
              src={target.imageUrl}
              alt={target.title}
              className="max-h-[72vh] max-w-[92vw] object-contain rounded-lg bg-white"
              draggable={false}
            />
          ) : null}
        </div>
      </div>

      {/* QR raw value hint if QR mode */}
      {isQR && target.qrValue && (
        <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-center">
          <p className="text-[11px] font-mono-plate text-[#475569] break-all line-clamp-2">
            {target.qrValue}
          </p>
        </div>
      )}

      {/* Thumb-zone zoom controls */}
      <div className="flex items-center justify-center gap-2 px-4 py-3 pb-safe bg-white border-t border-[#E2E6EC]">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={scale <= 1}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] disabled:opacity-40 hover:bg-[#F1F5F9] transition-colors"
          aria-label="Alejar"
        >
          <ZoomOut className="w-5 h-5" />
        </button>

        <span className="min-w-[56px] text-center font-mono-plate text-sm font-semibold text-[#0F172A] tabular-nums">
          {Math.round(scale * 100)}%
        </span>

        <button
          type="button"
          onClick={handleZoomIn}
          disabled={scale >= 4}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] disabled:opacity-40 hover:bg-[#F1F5F9] transition-colors"
          aria-label="Acercar"
        >
          <ZoomIn className="w-5 h-5" />
        </button>

        {!isQR && (
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
            aria-label="Rotar 90 grados"
          >
            <RotateCw className="w-4 h-4" />
            <span>Rotar</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
          aria-label="Restablecer vista"
        >
          <RotateCcw className="w-4 h-4" />
          <span>100%</span>
        </button>
      </div>
    </div>
  );
};
