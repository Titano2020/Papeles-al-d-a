import React, { useState } from 'react';
import { AlertTriangle, Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { PUBLIC_APP_URL, usePWAInstall } from '../hooks/usePWAInstall';
import { AppLogo } from './AppLogo';

interface PWAInstallButtonProps {
  variant?: 'button' | 'compact' | 'icon' | 'banner';
  showBackupWarning?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'button',
  showBackupWarning = true,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, isPreviewHost, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide only once the app is already installed and running standalone
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  const trigger =
    variant === 'icon' ? (
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0A2E5C] hover:bg-[#F0F4F9] active:scale-[0.97] transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        aria-label="Instalar app en el celular"
        title="Instalar en tu pantalla de inicio"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline text-xs font-semibold">Instalar</span>
      </button>
    ) : variant === 'banner' ? (
      <div className="bg-white rounded-2xl border border-[#E2E6EC] p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AppLogo size={38} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0F172A] truncate">
              Instalar en el celular
            </p>
            <p className="text-xs text-[#526072] truncate">
              Acceso directo en tu pantalla de inicio, sin internet.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#0A2E5C] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D3B73] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Instalar</span>
        </button>
      </div>
    ) : variant === 'compact' ? (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0A2E5C] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Instalar en el celular</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] transition-colors whitespace-nowrap"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Instalar en el celular</span>
      </button>
    );

  return (
    <>
      {trigger}

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar Papeles al Día"
        >
          <div
            className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl p-6 pb-safe shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <AppLogo size={42} />
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] leading-tight">
                    Instalar Papeles al Día
                  </h3>
                  <p className="text-xs text-[#526072]">
                    En tu pantalla de inicio
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[#526072] hover:bg-[#F1F5F9]"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {isPreviewHost && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] space-y-2 leading-relaxed">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Estás en el <strong>enlace de prueba de Google AI Studio</strong>. Para instalar con el logo de <strong>Papeles al Día</strong>, abre primero la app oficial.
                    </span>
                  </div>
                  <a
                    href={PUBLIC_APP_URL}
                    target="_top"
                    rel="noopener noreferrer"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#0A2E5C] text-white text-xs font-semibold inline-flex items-center justify-center hover:bg-[#0D3B73] transition-colors"
                  >
                    Abrir app oficial
                  </a>
                </div>
              )}

              {isInAppBrowser && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Antes de instalar, abre este enlace en{' '}
                    <strong>{isIOS ? 'Safari' : 'Chrome'}</strong> (no desde WhatsApp o Instagram).
                  </span>
                </div>
              )}

              {showBackupWarning && (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Si ya cargaste vehículos o fotos en el navegador, ve primero a{' '}
                    <strong>Respaldo → Exportar respaldo JSON</strong>. En iPhone y algunos Android el ícono instalado empieza vacío y podrás importar tu archivo allí.
                  </span>
                </div>
              )}

              {(!isIOS || isAndroid) && (
                <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#0A2E5C]">
                    En Android (Chrome o Samsung Internet)
                  </p>
                  <ol className="space-y-2 text-sm text-[#0F172A]">
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">1.</span>
                      <span>
                        Toca el menú{' '}
                        <MoreVertical className="w-3.5 h-3.5 inline align-text-bottom text-[#334155]" />{' '}
                        (arriba a la derecha en Chrome o abajo en Samsung Internet).
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">2.</span>
                      <span>
                        Elige <strong>Instalar aplicación</strong> o{' '}
                        <strong>Agregar a la pantalla principal</strong>.
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">3.</span>
                      <span>Confirma con <strong>Instalar</strong> / <strong>Agregar</strong>.</span>
                    </li>
                  </ol>
                </div>
              )}

              {(!isAndroid || isIOS) && (
                <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#0A2E5C]">En iPhone o iPad (Safari)</p>
                  <ol className="space-y-2 text-sm text-[#0F172A]">
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">1.</span>
                      <span>
                        Toca el botón{' '}
                        <Share className="w-3.5 h-3.5 inline align-text-bottom text-[#334155]" />{' '}
                        <strong>Compartir</strong> en Safari.
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">2.</span>
                      <span>
                        Desliza hacia abajo y elige <strong>Agregar a inicio</strong>.
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="font-mono-plate font-bold text-[#0A2E5C] shrink-0">3.</span>
                      <span>Confirma con <strong>Agregar</strong>.</span>
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
