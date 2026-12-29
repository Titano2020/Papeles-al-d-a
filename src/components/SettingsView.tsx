import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { AppSettings, BackupPayload, DriverLicense, Vehicle } from '../types';
import { exportLocalBackup } from '../lib/db';
import { estimateDataUrlSize } from '../lib/images';
import { formatBytes } from '../lib/dates';
import { StoredActivation } from '../lib/licensing';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  vehicles: Vehicle[];
  license: DriverLicense;
  settings: AppSettings;
  activation: StoredActivation | null;
  isAdmin: boolean;
  adminEmail?: string | null;
  onChangeAlertDays: (days: number) => void;
  onImportBackup: (payload: BackupPayload) => Promise<void>;
  onResetAll: () => Promise<void>;
  onOpenAdmin: () => void;
  onAdminLogin: () => Promise<void>;
  onDeactivateLocal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  vehicles,
  license,
  settings,
  activation,
  isAdmin,
  adminEmail,
  onChangeAlertDays,
  onImportBackup,
  onResetAll,
  onOpenAdmin,
  onAdminLogin,
  onDeactivateLocal,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  // Estimate local IndexedDB payload size
  let totalBytes = 0;
  let totalPhotos = 0;
  vehicles.forEach((v) => {
    totalBytes += estimateDataUrlSize(JSON.stringify({ ...v, docs: undefined }));
    Object.values(v.docs).forEach((d) => {
      if (d.imageDataUrl) {
        totalBytes += estimateDataUrlSize(d.imageDataUrl);
        totalPhotos += 1;
      }
      if (d.backImageDataUrl) {
        totalBytes += estimateDataUrlSize(d.backImageDataUrl);
        totalPhotos += 1;
      }
    });
  });
  if (license.frontImageDataUrl) {
    totalBytes += estimateDataUrlSize(license.frontImageDataUrl);
    totalPhotos += 1;
  }
  if (license.backImageDataUrl) {
    totalBytes += estimateDataUrlSize(license.backImageDataUrl);
    totalPhotos += 1;
  }

  const handleExport = async () => {
    try {
      const payload = await exportLocalBackup(vehicles, license, settings);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `papeles-al-dia-respaldo-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Archivo de respaldo descargado en tu dispositivo.' });
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo exportar el respaldo local.' });
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (parsed.app !== 'Papeles al Día' || !Array.isArray(parsed.vehicles) || !parsed.license) {
        setFeedback({ type: 'err', text: 'El archivo seleccionado no es un respaldo válido.' });
        return;
      }
      await onImportBackup(parsed);
      setFeedback({
        type: 'ok',
        text: `Respaldo restaurado: ${parsed.vehicles.length} vehículo(s) cargados.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo leer el archivo JSON de respaldo.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = async () => {
    await onResetAll();
    setConfirmReset(false);
    setFeedback({ type: 'ok', text: 'Se restablecieron los datos de ejemplo locales.' });
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium border flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Local-only privacy summary */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#F0F4F9] flex items-center justify-center text-[#0A2E5C] shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#0F172A]">Almacenamiento 100% local</h2>
            <p className="mt-1 text-sm text-[#526072] leading-relaxed">
              Tus patentes, folios y fotos se guardan exclusivamente en la memoria interna de este celular. No hay cuentas ni servidores externos.
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-3 divide-x divide-[#E2E6EC] border-t border-[#E2E6EC] pt-4">
          <div className="pr-3">
            <dt className="text-xs text-[#526072]">Vehículos</dt>
            <dd className="mt-0.5 text-xl font-extrabold text-[#0F172A] tabular-nums">
              {vehicles.length}
            </dd>
          </div>
          <div className="px-4">
            <dt className="text-xs text-[#526072]">Fotos guardadas</dt>
            <dd className="mt-0.5 text-xl font-extrabold text-[#0F172A] tabular-nums">
              {totalPhotos}
            </dd>
          </div>
          <div className="pl-4">
            <dt className="text-xs text-[#526072]">Espacio usado</dt>
            <dd className="mt-0.5 text-xl font-extrabold text-[#0F172A] tabular-nums">
              {formatBytes(totalBytes)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Install PWA card (renders CTA only if not installed) */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F172A]">Uso sin conexión en tu celular</h3>
        <p className="text-sm text-[#526072]">
          Agrega Papeles al Día a tu pantalla de inicio para abrir tus documentos incluso en carretera o estacionamientos sin señal.
        </p>
        <PWAInstallButton />
      </section>

      {/* Alert window */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <h3 className="text-base font-bold text-[#0F172A]">Anticipación de alertas</h3>
        <p className="mt-1 text-sm text-[#526072]">
          Recibe aviso visual cuando un documento esté próximo a vencer.
        </p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {[15, 30, 45, 60].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onChangeAlertDays(d)}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors tabular-nums ${
                settings.alertDays === d
                  ? 'border-[#0A2E5C] bg-[#0A2E5C] text-white'
                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              {d} días
            </button>
          ))}
        </div>
      </section>

      {/* Export / Import local backup */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0F172A]">Respaldo manual en tu dispositivo</h3>
          <p className="mt-1 text-sm text-[#526072]">
            Descarga una copia en archivo JSON para cambiar de celular o guardar una copia segura en tus archivos.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[48px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0D3B73] transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exportar respaldo JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[48px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#F8FAFC] transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Importar respaldo</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={handleImport}
          />
        </div>
      </section>

      {/* License & Admin access */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F0F4F9] flex items-center justify-center text-[#0A2E5C] shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#0F172A]">Licencia y administración</h3>
            {activation ? (
              <p className="mt-0.5 text-xs text-[#526072]">
                Código activo en este celular:{' '}
                <span className="font-mono-plate font-bold text-[#0A2E5C]">
                  {activation.code}
                </span>
              </p>
            ) : isAdmin ? (
              <p className="mt-0.5 text-xs text-[#047857] font-medium">
                Sesión de administrador activa ({adminEmail})
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-[#526072]">Sin código local registrado.</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {isAdmin ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D3B73] transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Abrir panel administrador</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onAdminLogin()}
              className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs sm:text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2 hover:bg-[#F8FAFC] transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#0A2E5C]" />
              <span>Acceso administrador</span>
            </button>
          )}

          {activation && !confirmDeactivate && (
            <button
              type="button"
              onClick={() => setConfirmDeactivate(true)}
              className="min-h-[44px] px-4 rounded-xl border border-[#E2E6EC] bg-white text-xs font-semibold text-[#526072] hover:bg-[#F8FAFC] transition-colors"
            >
              Cambiar código
            </button>
          )}

          {activation && confirmDeactivate && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeactivate(false)}
                className="min-h-[40px] px-3 rounded-lg border border-[#CBD5E1] text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeactivate(false);
                  onDeactivateLocal();
                }}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A2E5C] text-white text-xs font-semibold"
              >
                Confirmar
              </button>
            </div>
          )}
        </div>
        <p className="text-[11px] text-[#64748B]">
          Cambiar el código no borra los documentos ni las fotos de tus vehículos guardados en este celular.
        </p>
      </section>

      {/* Reset starter data */}
      <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Restablecer datos de ejemplo</h3>
            <p className="mt-0.5 text-xs text-[#526072]">
              Borra los cambios actuales y vuelve al estado inicial de demostración.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-white text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5 hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[40px] px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[40px] px-3 rounded-lg bg-[#B91C1C] text-xs font-semibold text-white hover:bg-[#991B1B]"
              >
                Confirmar borrado
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
