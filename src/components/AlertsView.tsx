import React from 'react';
import { ChevronRight } from 'lucide-react';
import {
  DOC_META,
  DriverLicense,
  ExpiryInfo,
  Vehicle,
  VehicleDocType,
} from '../types';
import {
  evaluateExpiry,
  formatDateCL,
  getLastDigit,
  PRT_CALENDAR_CL,
} from '../lib/dates';
import { StatusIndicator } from './StatusIndicator';

interface AlertItem {
  id: string;
  title: string;
  ownerLabel: string;
  expiryDate: string;
  info: ExpiryInfo;
  vehicleId?: string;
  docType?: VehicleDocType;
  isLicense?: boolean;
}

interface AlertsViewProps {
  vehicles: Vehicle[];
  license: DriverLicense;
  alertDays: number;
  onChangeAlertDays: (days: number) => void;
  onOpenVehicleDoc: (vehicleId: string, docType: VehicleDocType) => void;
  onOpenLicense: () => void;
}

const THRESHOLDS = [15, 30, 45, 60];

export const AlertsView: React.FC<AlertsViewProps> = ({
  vehicles,
  license,
  alertDays,
  onChangeAlertDays,
  onOpenVehicleDoc,
  onOpenLicense,
}) => {
  const items: AlertItem[] = [];

  for (const v of vehicles) {
    (['permiso', 'soap', 'prt'] as VehicleDocType[]).forEach((dt) => {
      const doc = v.docs[dt];
      items.push({
        id: `${v.id}-${dt}`,
        title: dt === 'prt' ? 'Certificado de Revisión Técnica' : DOC_META[dt].title,
        ownerLabel: `${v.patente} · ${v.brand} ${v.model}`,
        expiryDate: doc.expiryDate,
        info: evaluateExpiry(doc.expiryDate, alertDays, false),
        vehicleId: v.id,
        docType: dt,
      });
      if (dt === 'prt' && doc.secondaryExpiryDate && doc.secondaryExpiryDate !== doc.expiryDate) {
        items.push({
          id: `${v.id}-prt-emisiones`,
          title: 'Certificado de Emisiones Contaminantes',
          ownerLabel: `${v.patente} · ${v.brand} ${v.model}`,
          expiryDate: doc.secondaryExpiryDate,
          info: evaluateExpiry(doc.secondaryExpiryDate, alertDays, false),
          vehicleId: v.id,
          docType: 'prt',
        });
      }
    });
  }

  items.push({
    id: 'licencia',
    title: 'Licencia de Conducir',
    ownerLabel: `${license.holderName} · ${license.classes}`,
    expiryDate: license.expiryDate,
    info: evaluateExpiry(license.expiryDate, alertDays, false),
    isLicense: true,
  });

  items.sort((a, b) => {
    const aDays = a.info.daysLeft ?? 99999;
    const bDays = b.info.daysLeft ?? 99999;
    return aDays - bDays;
  });

  const overdueCount = items.filter((i) => i.info.status === 'vencido').length;
  const soonCount = items.filter((i) => i.info.status === 'por_vencer').length;
  const okCount = items.filter((i) => i.info.status === 'al_dia').length;

  const myDigits = new Map<string, string[]>();
  vehicles.forEach((v) => {
    const d = getLastDigit(v.patente);
    if (d) {
      myDigits.set(d, [...(myDigits.get(d) || []), v.patente]);
    }
  });

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Alertas de vencimiento</h2>
            <p className="mt-1 text-sm text-[#526072]">
              Revisión automática local según la fecha de tu celular.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9]">
            {THRESHOLDS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onChangeAlertDays(d)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                  alertDays === d
                    ? 'bg-white text-[#0A2E5C] shadow-xs'
                    : 'text-[#526072] hover:text-[#0F172A]'
                }`}
              >
                {d} d
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 divide-x divide-[#E2E6EC] border-t border-[#E2E6EC] pt-4">
          <div className="pr-3">
            <p className="text-xs text-[#526072]">Vencidos</p>
            <p className={`mt-0.5 text-2xl font-extrabold tabular-nums ${overdueCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
              {overdueCount}
            </p>
          </div>
          <div className="px-4">
            <p className="text-xs text-[#526072]">Próx. {alertDays} días</p>
            <p className={`mt-0.5 text-2xl font-extrabold tabular-nums ${soonCount > 0 ? 'text-[#B45309]' : 'text-[#0F172A]'}`}>
              {soonCount}
            </p>
          </div>
          <div className="pl-4">
            <p className="text-xs text-[#526072]">Al día</p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[#047857]">
              {okCount}
            </p>
          </div>
        </div>
      </div>

      {/* Sorted expiration list */}
      <div className="bg-white rounded-2xl border border-[#E2E6EC] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6EC]">
          <h3 className="text-sm font-bold text-[#0F172A]">Calendario de todos tus papeles</h3>
        </div>
        <div className="divide-y divide-[#E2E6EC]">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.isLicense) onOpenLicense();
                else if (item.vehicleId && item.docType) onOpenVehicleDoc(item.vehicleId, item.docType);
              }}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FAFC] active:bg-[#F1F5F9] transition-colors min-h-[68px]"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0F172A] truncate">{item.title}</p>
                <p className="mt-0.5 text-xs text-[#526072] truncate">{item.ownerLabel}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <StatusIndicator info={item.info} />
                  {item.expiryDate && (
                    <>
                      <span className="text-xs text-[#CBD5E1]" aria-hidden="true">·</span>
                      <span className="text-xs font-mono-plate text-[#526072] tabular-nums">
                        {formatDateCL(item.expiryDate)}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#94A3B8] shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>

      {/* Chilean PRT Reference Table */}
      <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
        <h3 className="text-sm font-bold text-[#0F172A]">
          Calendario Revisión Técnica Chile (referencia)
        </h3>
        <p className="mt-1 text-xs text-[#526072]">
          Mes habitual para vehículos particulares livianos según el último dígito de la patente.
        </p>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {PRT_CALENDAR_CL.map((row) => {
            const matchedPlates = myDigits.get(row.digit) || [];
            const isMine = matchedPlates.length > 0;
            return (
              <div
                key={row.digit}
                className={`rounded-xl px-3.5 py-2.5 border ${
                  isMine
                    ? 'border-[#0A2E5C] bg-[#F0F4F9]'
                    : 'border-[#E2E6EC] bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono-plate text-lg font-extrabold text-[#0F172A] tabular-nums">
                    {row.digit}
                  </span>
                  <span className="text-xs font-semibold text-[#334155]">{row.month}</span>
                </div>
                {isMine && (
                  <p className="mt-1 font-mono-plate text-[11px] font-bold text-[#0A2E5C] truncate">
                    {matchedPlates.join(', ')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
