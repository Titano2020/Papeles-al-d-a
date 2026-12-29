import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0A2E5C] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0'
            : 'w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Instalar en el celular</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0A2E5C] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0'
              : 'w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#0A2E5C] bg-white text-sm font-semibold text-[#0A2E5C] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap'
          }
        >
          <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Instalar en iPhone</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-6 pb-safe shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mb-4 sm:hidden" />
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg font-bold text-[#0F172A]">Instalar en iPhone o iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#526072] hover:bg-[#F1F5F9]"
                  aria-label="Cerrar instrucciones"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-2 text-sm text-[#526072] leading-relaxed">
                Para abrir Papeles al Día sin conexión y directo desde tu pantalla de inicio:
              </p>
              <ol className="mt-4 space-y-3 text-sm text-[#0F172A]">
                <li className="flex gap-3">
                  <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">1.</span>
                  <span>
                    Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">2.</span>
                  <span>
                    Desplázate hacia abajo y selecciona <strong>Agregar a inicio</strong>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">3.</span>
                  <span>
                    Confirma con <strong>Agregar</strong>. Tus documentos quedarán guardados en el dispositivo.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[48px] rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
