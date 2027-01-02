import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  KeyRound,
  Loader2,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { AppLogo } from './AppLogo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  CODE_MAX_LENGTH,
  formatActivationCodeInput,
  redeemActivationCode,
  StoredActivation,
} from '../lib/licensing';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PUBLIC_APP_URL, usePWAInstall } from '../hooks/usePWAInstall';

interface ActivationGateProps {
  revokedMessage?: string | null;
  onActivated: (activation: StoredActivation) => void;
  onAdminLogin: () => Promise<void>;
  adminLoading: boolean;
  adminError: string | null;
}

export const ActivationGate: React.FC<ActivationGateProps> = ({
  revokedMessage,
  onActivated,
  onAdminLogin,
  adminLoading,
  adminError,
}) => {
  const isOnline = useOnlineStatus();
  const { isInstalled, isInAppBrowser, isIOS, isPreviewHost } = usePWAInstall();
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(revokedMessage ?? null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await redeemActivationCode(codeInput);
      if (result.ok && result.activation) {
        onActivated(result.activation);
      } else {
        setErrorMsg(result.message);
      }
    } catch {
      setErrorMsg('No se pudo validar el código ahora. Verifica tu conexión e intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen min-h-dvh bg-[#F4F5F7] flex flex-col justify-between px-4 py-6 sm:py-8 pt-safe pb-safe">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E6EC] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <AppLogo size={60} />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0A2E5C]">
                Papeles al Día
              </h1>
              <p className="mt-1.5 text-sm text-[#526072] leading-relaxed">
                Tus documentos vehiculares guardados solo en tu celular, 100% sin internet.
              </p>
            </div>
          </div>

          {!isInstalled && isInAppBrowser && (
            <div
              role="alert"
              className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] flex items-start gap-2.5 leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Abriste este enlace dentro de otra app (como WhatsApp). Toca el menú y elige{' '}
                <strong>Abrir en {isIOS ? 'Safari' : 'Chrome'}</strong> antes de instalar y activar tu código.
              </span>
            </div>
          )}

          {!isInstalled && isPreviewHost && (
            <div
              role="alert"
              className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-xs text-[#92400E] space-y-2.5 leading-relaxed"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Estás viendo el <strong>enlace de prueba de Google AI Studio</strong>. Si instalas desde aquí, tu celular guardará el logo de Google AI Studio en vez del logo de <strong>Papeles al Día</strong>.
                </span>
              </div>
              <a
                href={PUBLIC_APP_URL}
                target="_top"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0A2E5C] text-white text-xs font-semibold inline-flex items-center justify-center hover:bg-[#0D3B73] transition-colors"
              >
                Abrir app oficial para instalar
              </a>
            </div>
          )}

          {!isInstalled && !isPreviewHost && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#F0F6FF] p-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#0A2E5C]">
                  Paso 1 · Instala primero la app
                </p>
                <p className="text-xs text-[#334155] leading-relaxed">
                  Instala <strong>Papeles al Día</strong> en tu pantalla de inicio{' '}
                  <strong>antes de activar tu código o cargar fotos</strong>. Así tus documentos nunca se perderán al abrir el ícono instalado.
                </p>
              </div>
              <PWAInstallButton showBackupWarning={false} />
              <p className="text-[11px] text-[#526072]">
                Luego cierra esta pestaña y abre el ícono <strong>Papeles al Día</strong> desde tu pantalla de inicio.
              </p>
            </div>
          )}

          {!isOnline && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-medium text-[#92400E] flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sin conexión. Necesitas internet solo esta primera vez para activar tu código.</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-3 text-sm font-medium text-[#B91C1C] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              {!isInstalled && (
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#526072]">
                  Paso 2 · Ingresa tu código
                </p>
              )}
              <label
                htmlFor="activation-code-input"
                className="block text-sm font-semibold text-[#0F172A]"
              >
                Código de activación
              </label>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="activation-code-input"
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={CODE_MAX_LENGTH}
                  placeholder="PAD-XXXX-YYYY"
                  value={codeInput}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setCodeInput(formatActivationCodeInput(e.target.value));
                  }}
                  className="w-full min-h-[52px] pl-10 pr-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base font-mono-plate font-bold tracking-wider uppercase text-[#0F172A] placeholder:text-[#94A3B8] placeholder:font-normal focus:outline-none focus:border-[#0A2E5C] focus:bg-white transition-colors"
                />
              </div>
              <p className="text-xs text-[#64748B]">
                Ejemplo: PAD-7K4M-9X2P. Cada código se activa en un celular.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting || codeInput.length < CODE_MAX_LENGTH}
              className="w-full min-h-[50px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0D3B73] active:scale-[0.99] disabled:opacity-50 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Verificando código...</span>
                </>
              ) : (
                <span>Activar en este celular</span>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-[#E2E6EC] space-y-2.5 text-center">
            {adminError && (
              <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                {adminError}
              </p>
            )}
            <button
              type="button"
              onClick={onAdminLogin}
              disabled={adminLoading}
              className="w-full min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#334155] inline-flex items-center justify-center gap-2 hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors"
            >
              {adminLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#0A2E5C]" aria-hidden="true" />
              )}
              <span>Soy administrador (Google)</span>
            </button>
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed">
        Privacidad total: tus patentes, permisos, SOAP, revisiones técnicas y fotos se guardan solo en tu dispositivo.
      </p>
    </div>
  );
};
