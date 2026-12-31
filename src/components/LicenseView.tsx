import React, { useState } from 'react';
import { Camera, Edit3, Eye, Maximize2 } from 'lucide-react';
import { DriverLicense } from '../types';
import { evaluateExpiry, formatDateCL } from '../lib/dates';
import { isOfficialUrl } from '../lib/qr';
import { DocumentQR } from './DocumentQR';
import { StatusIndicator } from './StatusIndicator';
import { ZoomTarget } from './QRZoomModal';

interface LicenseViewProps {
  license: DriverLicense;
  alertDays: number;
  onEdit: () => void;
  onFiscalizar: () => void;
  onZoom: (target: ZoomTarget) => void;
}

export const LicenseView: React.FC<LicenseViewProps> = ({
  license,
  alertDays,
  onEdit,
  onFiscalizar,
  onZoom,
}) => {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const expiryInfo = evaluateExpiry(license.expiryDate, alertDays, false);
  const currentImg = side === 'front' ? license.frontImageDataUrl : license.backImageDataUrl;
  const hasOfficialQr = isOfficialUrl(license.qrValue);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E2E6EC]">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Licencia de Conducir</h2>
            <p className="mt-1 text-sm text-[#526072]">
              {license.holderName} · <span className="font-mono-plate">{license.rut}</span>
            </p>
            <div className="mt-2">
              <StatusIndicator info={expiryInfo} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
            >
              <Edit3 className="w-4 h-4" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={onFiscalizar}
              className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-[#0D3B73] transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Ver</span>
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-start">
          <dl className="divide-y divide-[#E2E6EC]">
            <div className="py-3 flex justify-between gap-4 text-sm">
              <dt className="text-[#526072]">Clases autorizadas</dt>
              <dd className="font-semibold text-[#0F172A] text-right">{license.classes}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4 text-sm">
              <dt className="text-[#526072]">Municipalidad</dt>
              <dd className="font-semibold text-[#0F172A] text-right">{license.municipality}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4 text-sm">
              <dt className="text-[#526072]">Próximo control</dt>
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
          </dl>

          {hasOfficialQr && (
            <div className="flex flex-col items-center">
              <DocumentQR
                value={license.qrValue}
                size={128}
                label="Ampliar QR"
                onZoom={() =>
                  onZoom({
                    mode: 'qr',
                    title: 'Licencia de Conducir',
                    subtitle: `${license.rut} · ${license.classes}`,
                    qrValue: license.qrValue,
                  })
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Front / Back photo backup card */}
      <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">Foto de respaldo</h3>
            <p className="text-xs text-[#526072]">
              Guarda cara frontal y reverso solo como respaldo offline.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#F1F5F9]">
            <button
              type="button"
              onClick={() => setSide('front')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                side === 'front' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
              }`}
            >
              Frontal
            </button>
            <button
              type="button"
              onClick={() => setSide('back')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                side === 'back' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#526072]'
              }`}
            >
              Reverso
            </button>
          </div>
        </div>

        {currentImg ? (
          <button
            type="button"
            onClick={() =>
              onZoom({
                mode: 'image',
                title: `Licencia de Conducir (${side === 'front' ? 'Frontal' : 'Reverso'})`,
                subtitle: license.rut,
                imageUrl: currentImg,
              })
            }
            className="w-full relative overflow-hidden rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] group"
          >
            <img
              src={currentImg}
              alt={`Licencia de conducir ${side === 'front' ? 'frontal' : 'reverso'}`}
              className="w-full max-h-[340px] object-contain mx-auto"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 text-white text-xs font-semibold">
              <Maximize2 className="w-3.5 h-3.5" />
              Zoom
            </span>
          </button>
        ) : (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 flex flex-col items-center justify-center text-center gap-3">
            <Camera className="w-7 h-7 text-[#64748B]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#334155]">
              Sin foto {side === 'front' ? 'frontal' : 'reverso'} cargada
            </p>
            <button
              type="button"
              onClick={onEdit}
              className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-white text-xs font-semibold hover:bg-[#0D3B73] transition-colors"
            >
              Agregar foto de respaldo
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-[#64748B] leading-relaxed px-1">
        Recuerda que en Chile la foto de la licencia sirve como respaldo informativo local y no reemplaza la licencia física vigente salvo habilitación digital oficial.
      </p>
    </div>
  );
};
