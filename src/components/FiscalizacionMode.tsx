import React, { useEffect, useState } from 'react';
import {
  CarFront,
  CreditCard,
  Edit3,
  FileCheck2,
  Maximize2,
  ShieldCheck,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import {
  DOC_META,
  DriverLicense,
  FiscalDocType,
  Vehicle,
} from '../types';
import { evaluateExpiry, formatDateCL } from '../lib/dates';
import {
  isOfficialUrl,
  resolveDocumentQrValue,
  resolveLicenseQrValue,
} from '../lib/qr';
import { AppLogo } from './AppLogo';
import { ChileanPlate } from './ChileanPlate';
import { DocumentQR } from './DocumentQR';
import { StatusIndicator } from './StatusIndicator';
import { QRZoomModal, ZoomTarget } from './QRZoomModal';

interface FiscalizacionModeProps {
  vehicles: Vehicle[];
  activeVehicle: Vehicle;
  license: DriverLicense;
  alertDays: number;
  initialDoc?: FiscalDocType;
  onSelectVehicle: (id: string) => void;
  onEditDoc?: (doc: FiscalDocType) => void;
  onClose: () => void;
}

const FISCAL_TABS: Array<{ id: FiscalDocType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'permiso', label: 'Permiso', icon: FileCheck2 },
  { id: 'soap', label: 'SOAP', icon: ShieldCheck },
  { id: 'prt', label: 'PRT', icon: Wrench },
  { id: 'padron', label: 'Padrón', icon: CarFront },
  { id: 'licencia', label: 'Licencia', icon: CreditCard },
];

export const FiscalizacionMode: React.FC<FiscalizacionModeProps> = ({
  vehicles,
  activeVehicle,
  license,
  alertDays,
  initialDoc = 'permiso',
  onSelectVehicle,
  onEditDoc,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<FiscalDocType>(initialDoc);
  const [highBrightness, setHighBrightness] = useState(true);
  const [licenseSide, setLicenseSide] = useState<'front' | 'back'>('front');
  const [prtPart, setPrtPart] = useState<'tecnica' | 'emisiones'>('tecnica');
  const [zoomTarget, setZoomTarget] = useState<ZoomTarget | null>(null);
  const [wakeActive, setWakeActive] = useState(false);

  // Attempt to keep screen awake during traffic stop inspection
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
          setWakeActive(true);
        })
        .catch(() => setWakeActive(false));
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevOverflow;
      if (sentinel) {
        sentinel.release().catch(() => undefined);
      }
    };
  }, []);

  const isLicense = activeTab === 'licencia';
  const isPrt = activeTab === 'prt';
  const isEmissions = isPrt && prtPart === 'emisiones';
  const currentDoc = !isLicense ? activeVehicle.docs[activeTab] : null;
  const displayTitle = isLicense
    ? 'Licencia de Conducir'
    : isPrt
      ? isEmissions
        ? 'Certificado de Emisiones Contaminantes'
        : 'Certificado de Revisión Técnica'
      : DOC_META[activeTab].title;
  const displayFolio = currentDoc
    ? isEmissions
      ? currentDoc.secondaryFolio || currentDoc.folio
      : currentDoc.folio
    : '';
  const displayExpiryDate = isLicense
    ? license.expiryDate
    : isEmissions
      ? currentDoc?.secondaryExpiryDate || currentDoc?.expiryDate
      : currentDoc?.expiryDate;
  const displayQrValue = isLicense
    ? resolveLicenseQrValue(license)
    : currentDoc
      ? resolveDocumentQrValue(activeVehicle, currentDoc, isEmissions)
      : '';
  const hasOfficialQrLink = isOfficialUrl(displayQrValue);
  const displayPhotoUrl = !isLicense && currentDoc
    ? isEmissions
      ? currentDoc.backImageDataUrl
      : currentDoc.imageDataUrl
    : undefined;

  const expiryInfo = isLicense
    ? evaluateExpiry(displayExpiryDate, alertDays, false)
    : evaluateExpiry(displayExpiryDate, alertDays, activeTab === 'padron');

  const openQRZoom = () => {
    if (isLicense) {
      setZoomTarget({
        mode: 'qr',
        title: 'Licencia de Conducir',
        subtitle: `${license.rut} · ${license.classes}`,
        qrValue: displayQrValue,
      });
    } else if (currentDoc) {
      setZoomTarget({
        mode: 'qr',
        title: displayTitle,
        subtitle: `${activeVehicle.patente} · ${displayFolio || activeVehicle.ownerRut}`,
        qrValue: displayQrValue,
      });
    }
  };

  const openImageZoom = (url: string, subtitle?: string) => {
    setZoomTarget({
      mode: 'image',
      title: displayTitle,
      subtitle: subtitle || activeVehicle.patente,
      imageUrl: url,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white text-[#0F172A] fiscalizacion-surface"
      style={{ '--fiscal-brightness': highBrightness ? 1.06 : 1 } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-label="Vista rápida de documentos"
    >
      {/* Clean single-row header — zero clutter */}
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#0F172A]/12 bg-white pt-safe shrink-0">
        <div className="min-w-0 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] transition-colors shrink-0"
            aria-label="Volver a la lista"
          >
            <X className="w-5 h-5" />
          </button>
          <AppLogo size={30} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#526072] leading-tight">
              {activeVehicle.patente}
            </p>
            <p className="text-sm font-bold text-[#0F172A] truncate leading-tight">
              {activeVehicle.brand} {activeVehicle.model}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onEditDoc && (
            <button
              type="button"
              onClick={() => onEditDoc(activeTab)}
              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
              aria-label={`Editar ${displayTitle}`}
            >
              <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setHighBrightness((v) => !v)}
            className={`min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              highBrightness
                ? 'border-[#0A2E5C] bg-[#0A2E5C] text-white'
                : 'border-[#CBD5E1] bg-white text-[#0F172A]'
            }`}
            aria-pressed={highBrightness}
            aria-label="Ajustar brillo de pantalla"
          >
            <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Brillo</span>
          </button>
        </div>
      </header>

      {/* Optional compact multi-vehicle switcher */}
      {vehicles.length > 1 && (
        <div className="flex items-center gap-2 px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E6EC] overflow-x-auto shrink-0">
          {vehicles.map((v) => {
            const active = v.id === activeVehicle.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVehicle(v.id)}
                className={`min-h-[40px] px-3 rounded-lg font-mono-plate text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#0F172A]'
                }`}
              >
                {v.patente}
              </button>
            );
          })}
        </div>
      )}

      {/* Main clean daylight document showcase */}
      <main className="flex-1 overflow-y-auto px-4 py-5 sm:py-8">
        <div className="max-w-2xl mx-auto flex flex-col gap-6">
          {/* Vehicle / Holder Anchor */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2E6EC]">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                {displayTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#475569]">
                <span>{isLicense ? license.holderName : activeVehicle.ownerName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-plate tabular-nums">
                  {isLicense ? license.rut : activeVehicle.ownerRut}
                </span>
              </div>
              <div className="mt-2.5">
                <StatusIndicator info={expiryInfo} />
              </div>
            </div>

            {!isLicense && <ChileanPlate patente={activeVehicle.patente} size="md" />}
          </div>

          {/* 2-certificate switcher for Revisión Técnica */}
          {isPrt && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F9]">
              <button
                type="button"
                onClick={() => setPrtPart('tecnica')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  prtPart === 'tecnica'
                    ? 'bg-white text-[#0A2E5C] shadow-xs'
                    : 'text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                Revisión Técnica
              </button>
              <button
                type="button"
                onClick={() => setPrtPart('emisiones')}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  prtPart === 'emisiones'
                    ? 'bg-white text-[#0A2E5C] shadow-xs'
                    : 'text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                Emisiones Contaminantes
              </button>
            </div>
          )}

          {/* Photo-First Document Showcase (primary during a real traffic stop) */}
          <section className="space-y-4">
            {isLicense ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-bold text-[#0F172A]">Foto de respaldo</h2>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9]">
                    <button
                      type="button"
                      onClick={() => setLicenseSide('front')}
                      className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-md transition-colors ${
                        licenseSide === 'front' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
                      }`}
                    >
                      Frontal
                    </button>
                    <button
                      type="button"
                      onClick={() => setLicenseSide('back')}
                      className={`min-h-[38px] px-3.5 text-xs font-semibold rounded-md transition-colors ${
                        licenseSide === 'back' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
                      }`}
                    >
                      Reverso
                    </button>
                  </div>
                </div>

                {(() => {
                  const img =
                    licenseSide === 'front'
                      ? license.frontImageDataUrl
                      : license.backImageDataUrl;
                  if (!img) {
                    return (
                      <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-7 text-center text-sm text-[#526072]">
                        Aún no has adjuntado la foto {licenseSide === 'front' ? 'frontal' : 'reverso'} de tu licencia.
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          openImageZoom(
                            img,
                            `Licencia · ${licenseSide === 'front' ? 'Frontal' : 'Reverso'}`
                          )
                        }
                        className="w-full overflow-hidden rounded-xl border-2 border-[#0F172A]/15 bg-[#F8FAFC] relative group focus-visible:outline-2 focus-visible:outline-[#0A2E5C]"
                      >
                        <img
                          src={img}
                          alt={`Licencia de conducir ${licenseSide === 'front' ? 'frontal' : 'reverso'}`}
                          className="w-full max-h-[55dvh] object-contain mx-auto"
                        />
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 text-white text-xs font-semibold">
                          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Ampliar
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openImageZoom(
                            img,
                            `Licencia · ${licenseSide === 'front' ? 'Frontal' : 'Reverso'}`
                          )
                        }
                        className="w-full min-h-[48px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0D3B73] active:scale-[0.99] transition-all"
                      >
                        <Maximize2 className="w-4 h-4" aria-hidden="true" />
                        <span>Ampliar foto en pantalla completa</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            ) : displayPhotoUrl ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() =>
                    openImageZoom(
                      displayPhotoUrl,
                      `${activeVehicle.patente} · ${displayFolio || displayTitle}`
                    )
                  }
                  className="w-full overflow-hidden rounded-xl border-2 border-[#0F172A]/15 bg-[#F8FAFC] relative group focus-visible:outline-2 focus-visible:outline-[#0A2E5C]"
                >
                  <img
                    src={displayPhotoUrl}
                    alt={displayTitle}
                    className="w-full max-h-[55dvh] object-contain mx-auto"
                  />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 text-white text-xs font-semibold">
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Zoom
                  </span>
                </button>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      openImageZoom(
                        displayPhotoUrl,
                        `${activeVehicle.patente} · ${displayFolio || displayTitle}`
                      )
                    }
                    className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0D3B73] active:scale-[0.99] transition-all"
                  >
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Ampliar documento</span>
                  </button>
                  {hasOfficialQrLink && (
                    <button
                      type="button"
                      onClick={openQRZoom}
                      className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F172A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#1E293B] active:scale-[0.99] transition-all"
                    >
                      <Maximize2 className="w-4 h-4" aria-hidden="true" />
                      <span>Ver QR oficial</span>
                    </button>
                  )}
                </div>
                <p className="text-center text-xs text-[#526072]">
                  Toca la imagen para hacer zoom y facilitar el escaneo del QR impreso en el papel.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-7 text-center space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Sin foto adjunta de {displayTitle}
                  </p>
                  <p className="text-xs text-[#526072]">
                    Sube una foto nítida para mostrar el documento completo y su QR original aquí.
                  </p>
                </div>
                {onEditDoc && (
                  <button
                    type="button"
                    onClick={() => onEditDoc(activeTab)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D3B73] transition-colors"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                    <span>Agregar foto / editar datos</span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Compact Reference Data */}
          <section className="space-y-4">
            <dl className="divide-y divide-[#E2E6EC] border-y border-[#E2E6EC]">
              {isLicense ? (
                <>
                  <div className="py-3 flex justify-between gap-4 text-sm">
                    <dt className="text-[#526072]">Clases</dt>
                    <dd className="font-semibold text-[#0F172A] text-right">{license.classes}</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4 text-sm">
                    <dt className="text-[#526072]">Municipalidad</dt>
                    <dd className="font-semibold text-[#0F172A] text-right">{license.municipality}</dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4 text-sm">
                    <dt className="text-[#526072]">Control / Vence</dt>
                    <dd className="font-mono-plate font-bold text-[#0F172A] text-right tabular-nums">
                      {formatDateCL(license.expiryDate)}
                    </dd>
                  </div>
                  <div className="py-3 flex justify-between gap-4 text-sm">
                    <dt className="text-[#526072]">Restricciones</dt>
                    <dd className="font-medium text-[#0F172A] text-right">
                      {license.restrictions || 'Sin restricciones'}
                    </dd>
                  </div>
                </>
              ) : (
                currentDoc && (
                  <>
                    <div className="py-3 flex justify-between gap-4 text-sm">
                      <dt className="text-[#526072]">{DOC_META[activeTab].issuerLabel}</dt>
                      <dd className="font-semibold text-[#0F172A] text-right">
                        {currentDoc.issuer || 'No registrado'}
                      </dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4 text-sm">
                      <dt className="text-[#526072]">
                        {isEmissions
                          ? 'N° Cert. Emisiones'
                          : DOC_META[activeTab].folioLabel}
                      </dt>
                      <dd className="font-mono-plate font-semibold text-[#0F172A] text-right tabular-nums">
                        {displayFolio || '—'}
                      </dd>
                    </div>
                    <div className="py-3 flex justify-between gap-4 text-sm">
                      <dt className="text-[#526072]">
                        {DOC_META[activeTab].hasExpiry ? 'Vencimiento' : 'Fecha inscripción'}
                      </dt>
                      <dd className="font-mono-plate font-bold text-[#0F172A] text-right tabular-nums">
                        {DOC_META[activeTab].hasExpiry
                          ? formatDateCL(displayExpiryDate)
                          : formatDateCL(currentDoc.issueDate)}
                      </dd>
                    </div>
                    {currentDoc.extraValue && (
                      <div className="py-3 flex justify-between gap-4 text-sm">
                        <dt className="text-[#526072]">
                          {currentDoc.extraLabel || DOC_META[activeTab].extraLabel}
                        </dt>
                        <dd className="font-medium text-[#0F172A] text-right">
                          {currentDoc.extraValue}
                        </dd>
                      </div>
                    )}
                  </>
                )
              )}
            </dl>

            {/* Show separate QR card ONLY when user configured a real official verification URL */}
            {hasOfficialQrLink && (
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border border-[#E2E6EC] bg-[#F8FAFC]">
                <DocumentQR
                  value={displayQrValue}
                  size={136}
                  label="Ampliar QR"
                  onZoom={openQRZoom}
                  className="border border-[#CBD5E1] p-2.5 shrink-0"
                />
                <div className="text-center sm:text-left space-y-1.5 min-w-0">
                  <p className="text-sm font-bold text-[#0F172A]">QR de verificación oficial</p>
                  <p className="text-xs text-[#526072] leading-relaxed">
                    Al escanear este código se abre directamente el enlace oficial guardado para este documento.
                  </p>
                  <button
                    type="button"
                    onClick={openQRZoom}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#1E293B]"
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ampliar QR oficial</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {wakeActive && (
            <p className="text-center text-[11px] text-[#64748B]">
              Pantalla activa mientras ves tus documentos
            </p>
          )}
        </div>
      </main>

      {/* Bottom 5-document thumb switcher */}
      <nav
        className="border-t border-[#0F172A]/12 bg-white pb-safe shrink-0"
        aria-label="Cambiar documento"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-5">
          {FISCAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[60px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  active
                    ? 'text-[#0A2E5C] bg-[#F1F5F9]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Nested fullscreen zoom */}
      <QRZoomModal target={zoomTarget} onClose={() => setZoomTarget(null)} />
    </div>
  );
};
