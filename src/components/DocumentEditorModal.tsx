import React, { useEffect, useState } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { DOC_META, DriverLicense, Vehicle, VehicleDoc, VehicleDocType } from '../types';
import { compressImageFile } from '../lib/images';
import {
  isPlaceholderQrValue,
  resolveDocumentQrValue,
  resolveLicenseQrValue,
} from '../lib/qr';
import { DocumentQR } from './DocumentQR';

interface VehicleDocEditorProps {
  mode: 'vehicle-doc';
  patente: string;
  vehicle?: Pick<Vehicle, 'patente' | 'ownerName' | 'ownerRut' | 'brand' | 'model'>;
  doc: VehicleDoc;
  onSave: (doc: VehicleDoc) => Promise<void>;
  onClose: () => void;
}

interface LicenseEditorProps {
  mode: 'license';
  license: DriverLicense;
  onSave: (license: DriverLicense) => Promise<void>;
  onClose: () => void;
}

type DocumentEditorModalProps = VehicleDocEditorProps | LicenseEditorProps;

export const DocumentEditorModal: React.FC<DocumentEditorModalProps> = (props) => {
  const { mode, onClose } = props;
  const isLicense = mode === 'license';

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processingImg, setProcessingImg] = useState(false);

  // Vehicle doc state
  const [vDoc, setVDoc] = useState<VehicleDoc | null>(
    !isLicense ? { ...props.doc } : null
  );
  // License state
  const [lic, setLic] = useState<DriverLicense | null>(
    isLicense ? { ...props.license } : null
  );

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'main' | 'front' | 'back'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setProcessingImg(true);
    try {
      const dataUrl = await compressImageFile(file, 1600, 0.84);
      if (isLicense && lic) {
        setLic({
          ...lic,
          frontImageDataUrl: slot === 'front' ? dataUrl : lic.frontImageDataUrl,
          backImageDataUrl: slot === 'back' ? dataUrl : lic.backImageDataUrl,
        });
      } else if (!isLicense && vDoc) {
        setVDoc({
          ...vDoc,
          imageDataUrl: slot === 'main' ? dataUrl : vDoc.imageDataUrl,
          backImageDataUrl: slot === 'back' ? dataUrl : vDoc.backImageDataUrl,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      setProcessingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      if (props.mode === 'license' && lic) {
        if (!lic.holderName.trim() || !lic.rut.trim()) {
          setError('Ingresa al menos el nombre del titular y el RUT.');
          setSaving(false);
          return;
        }
        await props.onSave({ ...lic, updatedAt: now });
      } else if (props.mode === 'vehicle-doc' && vDoc) {
        await props.onSave({ ...vDoc, updatedAt: now });
      }
      onClose();
    } catch {
      setError('No se pudo guardar en el almacenamiento local.');
      setSaving(false);
    }
  };

  const docMeta = !isLicense && vDoc ? DOC_META[vDoc.type as VehicleDocType] : null;
  const qrInputValue = isLicense
    ? isPlaceholderQrValue(lic?.qrValue)
      ? ''
      : lic?.qrValue || ''
    : isPlaceholderQrValue(vDoc?.qrValue)
      ? ''
      : vDoc?.qrValue || '';
  const secondaryQrInputValue =
    !isLicense && vDoc && !isPlaceholderQrValue(vDoc.secondaryQrValue)
      ? vDoc.secondaryQrValue || ''
      : '';
  const fallbackVehicle =
    props.mode === 'vehicle-doc'
      ? props.vehicle ?? {
          patente: props.patente,
          ownerName: '',
          ownerRut: '',
          brand: '',
          model: '',
        }
      : { patente: '', ownerName: '', ownerRut: '', brand: '', model: '' };
  const qrPreviewValue = isLicense
    ? lic
      ? resolveLicenseQrValue(lic)
      : ''
    : vDoc
      ? resolveDocumentQrValue(fallbackVehicle, vDoc, false)
      : '';
  const secondaryQrPreviewValue =
    !isLicense && vDoc ? resolveDocumentQrValue(fallbackVehicle, vDoc, true) : '';

  const handleFocusCapture = (e: React.FocusEvent<HTMLFormElement>) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    ) {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 220);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-white sm:bg-black/50 sm:backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90dvh] flex flex-col bg-white sm:rounded-2xl sm:shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-3.5 border-b border-[#E2E6EC] bg-white pt-safe shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[#526072] hover:bg-[#F1F5F9] shrink-0"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A] truncate leading-tight">
                {isLicense ? 'Editar Licencia' : docMeta?.title}
              </h2>
              <p className="text-[11px] text-[#526072] truncate leading-tight">
                {isLicense ? 'Respaldo local' : `${props.patente} · Local`}
              </p>
            </div>
          </div>

          <button
            type="submit"
            form="document-editor-form"
            disabled={saving || processingImg}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>

        <form
          id="document-editor-form"
          onSubmit={handleSubmit}
          onFocusCapture={handleFocusCapture}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-5 space-y-4 sm:space-y-5 pb-36 sm:pb-6"
        >
          {error && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Photo backup section */}
          {isLicense && lic ? (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A]">Fotos de respaldo (frontal y reverso)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['front', 'back'] as const).map((side) => {
                  const url = side === 'front' ? lic.frontImageDataUrl : lic.backImageDataUrl;
                  const label = side === 'front' ? 'Cara frontal' : 'Reverso';
                  return (
                    <div
                      key={side}
                      className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3 flex flex-col gap-2.5"
                    >
                      <span className="text-xs font-semibold text-[#334155]">{label}</span>
                      {url ? (
                        <div className="relative rounded-lg overflow-hidden bg-white border border-[#E2E6EC]">
                          <img
                            src={url}
                            alt={`Licencia ${label}`}
                            className="w-full h-28 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setLic({
                                ...lic,
                                frontImageDataUrl: side === 'front' ? undefined : lic.frontImageDataUrl,
                                backImageDataUrl: side === 'back' ? undefined : lic.backImageDataUrl,
                              })
                            }
                            className="absolute top-2 right-2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg bg-[#0F172A]/80 text-white hover:bg-[#B91C1C] transition-colors"
                            aria-label={`Eliminar foto ${label}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="h-24 rounded-lg border border-dashed border-[#CBD5E1] flex items-center justify-center text-xs text-[#64748B]">
                          Sin foto guardada
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <label className="min-h-[40px] px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0A2E5C] inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F1F5F9]">
                          <Camera className="w-3.5 h-3.5" />
                          <span>Cámara</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="sr-only"
                            onChange={(e) => handleFileChange(e, side)}
                          />
                        </label>
                        <label className="min-h-[40px] px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F1F5F9]">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Galería</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => handleFileChange(e, side)}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
              {processingImg && (
                <p className="text-xs text-[#0A2E5C] font-medium">
                  Optimizando imagen para guardado local...
                </p>
              )}
            </div>
          ) : vDoc && vDoc.type === 'prt' ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Los 2 certificados de la Revisión Técnica
                </h3>
                <p className="mt-0.5 text-xs text-[#526072]">
                  Guarda la foto de ambos certificados por separado para mostrarlos rápido en una fiscalización.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  { slot: 'main' as const, label: 'Cert. Revisión Técnica', url: vDoc.imageDataUrl },
                  {
                    slot: 'back' as const,
                    label: 'Cert. Emisiones Contaminantes',
                    url: vDoc.backImageDataUrl,
                  },
                ]).map((item) => (
                  <div
                    key={item.slot}
                    className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3 flex flex-col gap-2.5"
                  >
                    <span className="text-xs font-semibold text-[#334155] leading-snug">
                      {item.label}
                    </span>
                    {item.url ? (
                      <div className="relative rounded-lg overflow-hidden bg-white border border-[#E2E6EC]">
                        <img
                          src={item.url}
                          alt={item.label}
                          className="w-full h-28 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setVDoc({
                              ...vDoc,
                              imageDataUrl: item.slot === 'main' ? undefined : vDoc.imageDataUrl,
                              backImageDataUrl:
                                item.slot === 'back' ? undefined : vDoc.backImageDataUrl,
                            })
                          }
                          className="absolute top-2 right-2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg bg-[#0F172A]/80 text-white hover:bg-[#B91C1C] transition-colors"
                          aria-label={`Eliminar foto ${item.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="h-24 rounded-lg border border-dashed border-[#CBD5E1] flex items-center justify-center text-center px-2 text-xs text-[#64748B]">
                        Sin foto guardada
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="min-h-[40px] px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0A2E5C] inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F1F5F9]">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Cámara</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="sr-only"
                          onChange={(e) => handleFileChange(e, item.slot)}
                        />
                      </label>
                      <label className="min-h-[40px] px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F1F5F9]">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Galería</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => handleFileChange(e, item.slot)}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              {processingImg && (
                <p className="text-xs text-[#0A2E5C] font-medium">
                  Optimizando imagen para guardado local...
                </p>
              )}
            </div>
          ) : (
            vDoc && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">Foto o captura del documento</h3>
                {vDoc.imageDataUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#F8FAFC]">
                    <img
                      src={vDoc.imageDataUrl}
                      alt={docMeta?.title}
                      className="w-full max-h-48 object-contain mx-auto"
                    />
                    <button
                      type="button"
                      onClick={() => setVDoc({ ...vDoc, imageDataUrl: undefined })}
                      className="absolute top-2 right-2 min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-[#0F172A]/85 text-white text-xs font-semibold hover:bg-[#B91C1C] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Quitar
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-xs text-[#526072]">
                    Toma una foto nítida o sube una captura desde tu galería. Se comprime y guarda solo en este celular.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="min-h-[44px] px-3 rounded-xl border border-[#0A2E5C] bg-white text-xs font-semibold text-[#0A2E5C] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F1F5F9]">
                    <Camera className="w-4 h-4" />
                    <span>Tomar foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => handleFileChange(e, 'main')}
                    />
                  </label>
                  <label className="min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F1F5F9]">
                    <ImagePlus className="w-4 h-4" />
                    <span>Subir imagen</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => handleFileChange(e, 'main')}
                    />
                  </label>
                </div>
                {processingImg && (
                  <p className="text-xs text-[#0A2E5C] font-medium">
                    Optimizando imagen para guardado local...
                  </p>
                )}
              </div>
            )
          )}

          {/* Fields */}
          {isLicense && lic ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Nombre completo
                </label>
                <input
                  type="text"
                  value={lic.holderName}
                  onChange={(e) => setLic({ ...lic, holderName: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  placeholder="Nombre y apellidos"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">RUT</label>
                <input
                  type="text"
                  enterKeyHint="next"
                  value={lic.rut}
                  onChange={(e) => setLic({ ...lic, rut: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  placeholder="12.345.678-9"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">Clases</label>
                <input
                  type="text"
                  enterKeyHint="next"
                  value={lic.classes}
                  onChange={(e) => setLic({ ...lic, classes: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  placeholder="Ej: Clase B, C"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Municipalidad emisora
                </label>
                <input
                  type="text"
                  enterKeyHint="next"
                  value={lic.municipality}
                  onChange={(e) => setLic({ ...lic, municipality: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  placeholder="Ej: Providencia"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Fecha próximo control
                </label>
                <input
                  type="date"
                  value={lic.expiryDate}
                  onChange={(e) => setLic({ ...lic, expiryDate: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Restricciones / Observaciones
                </label>
                <input
                  type="text"
                  enterKeyHint="next"
                  value={lic.restrictions}
                  onChange={(e) => setLic({ ...lic, restrictions: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  placeholder="Ej: Debe usar lentes ópticos"
                />
              </div>
            </div>
          ) : (
            vDoc &&
            docMeta && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {docMeta.issuerLabel}
                  </label>
                  <input
                    type="text"
                    enterKeyHint="next"
                    value={vDoc.issuer}
                    onChange={(e) => setVDoc({ ...vDoc, issuer: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {docMeta.folioLabel}
                  </label>
                  <input
                    type="text"
                    enterKeyHint="next"
                    value={vDoc.folio}
                    onChange={(e) => setVDoc({ ...vDoc, folio: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  />
                </div>
                {docMeta.hasExpiry ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Fecha de vencimiento
                    </label>
                    <input
                      type="date"
                      value={vDoc.expiryDate}
                      onChange={(e) => setVDoc({ ...vDoc, expiryDate: e.target.value })}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Fecha de inscripción
                    </label>
                    <input
                      type="date"
                      value={vDoc.issueDate || ''}
                      onChange={(e) => setVDoc({ ...vDoc, issueDate: e.target.value })}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {docMeta.extraLabel}
                  </label>
                  <input
                    type="text"
                    enterKeyHint="next"
                    value={vDoc.extraValue || ''}
                    onChange={(e) => setVDoc({ ...vDoc, extraValue: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  />
                </div>
                {docMeta.hasExpiry && (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Monto pagado (opcional)
                    </label>
                    <input
                      type="text"
                      enterKeyHint="next"
                      value={vDoc.amount || ''}
                      onChange={(e) => setVDoc({ ...vDoc, amount: e.target.value })}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                      placeholder="Ej: $5.890"
                    />
                  </div>
                )}
              </div>
            )
          )}

          {/* Secondary certificate metadata for PRT (Emisiones Contaminantes) */}
          {!isLicense && vDoc && vDoc.type === 'prt' && (
            <div className="pt-4 border-t border-[#E2E6EC] space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A]">
                Datos Certificado de Emisiones Contaminantes
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    N° Cert. Emisiones Contaminantes
                  </label>
                  <input
                    type="text"
                    enterKeyHint="next"
                    value={vDoc.secondaryFolio || ''}
                    onChange={(e) => setVDoc({ ...vDoc, secondaryFolio: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                    placeholder="Ej: EMI-CL-9941820"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Vencimiento emisiones (opcional)
                  </label>
                  <input
                    type="date"
                    value={vDoc.secondaryExpiryDate || ''}
                    onChange={(e) => setVDoc({ ...vDoc, secondaryExpiryDate: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                  />
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Si coincide con la Revisión Técnica puedes dejarlo vacío.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* QR Code configuration */}
          <div className="pt-4 border-t border-[#E2E6EC] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {!isLicense && vDoc?.type === 'prt'
                    ? 'Enlace oficial del QR — Revisión Técnica (opcional)'
                    : 'Enlace oficial del QR (opcional)'}
                </label>
                <textarea
                  rows={2}
                  value={qrInputValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isLicense && lic) setLic({ ...lic, qrValue: val });
                    else if (vDoc) setVDoc({ ...vDoc, qrValue: val });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#0A2E5C] resize-none"
                  placeholder="https://... (enlace de verificación impreso en tu documento)"
                />
                <p className="mt-1.5 text-[11px] text-[#526072] leading-relaxed">
                  Un QR solo guarda texto o enlaces (no fotos). Si pegas el enlace oficial del documento, al escanearlo se abrirá esa página; si lo dejas vacío, el QR mostrará la ficha completa de datos. Para mostrar la imagen usa <strong>Modo Fiscalización</strong>.
                </p>
              </div>
              <DocumentQR value={qrPreviewValue} size={76} className="shrink-0 p-2" />
            </div>

            {!isLicense && vDoc?.type === 'prt' && (
              <div className="flex items-start justify-between gap-4 pt-3 border-t border-[#F1F5F9]">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    Enlace oficial del QR — Emisiones Contaminantes (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={secondaryQrInputValue}
                    onChange={(e) => setVDoc({ ...vDoc, secondaryQrValue: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-xs text-[#0F172A] focus:outline-none focus:border-[#0A2E5C] resize-none"
                    placeholder="https://... (enlace del certificado de gases)"
                  />
                </div>
                <DocumentQR
                  value={secondaryQrPreviewValue}
                  size={76}
                  className="shrink-0 p-2"
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex gap-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || processingImg}
              className="flex-1 min-h-[48px] rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
