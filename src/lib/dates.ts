import { ExpiryInfo } from '../types';

/**
 * Formats a YYYY-MM-DD date string to Chilean format (e.g., 31 mar 2027)
 * avoiding UTC timezone shift bugs.
 */
export function formatDateCL(dateStr?: string): string {
  if (!dateStr) return 'Sin fecha';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .replace('.', '');
}

/**
 * Returns YYYY-MM-DD shifted by `offsetDays` from today (local timezone).
 */
export function relativeIsoDate(offsetDays: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(y, m - 1, d);
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function evaluateExpiry(
  dateStr: string | undefined,
  alertDays: number,
  isPermanent = false
): ExpiryInfo {
  if (isPermanent) {
    return {
      status: 'permanente',
      daysLeft: null,
      label: 'No vence',
      shortLabel: 'Permanente',
    };
  }

  const days = getDaysUntil(dateStr);
  if (days === null) {
    return {
      status: 'sin_fecha',
      daysLeft: null,
      label: 'Sin fecha de vencimiento',
      shortLabel: 'Sin fecha',
    };
  }

  if (days < 0) {
    const abs = Math.abs(days);
    return {
      status: 'vencido',
      daysLeft: days,
      label: abs === 1 ? 'Venció ayer' : `Venció hace ${abs} días`,
      shortLabel: 'Vencido',
    };
  }

  if (days === 0) {
    return {
      status: 'por_vencer',
      daysLeft: 0,
      label: 'Vence hoy',
      shortLabel: 'Vence hoy',
    };
  }

  if (days <= alertDays) {
    return {
      status: 'por_vencer',
      daysLeft: days,
      label: days === 1 ? 'Vence mañana' : `Vence en ${days} días`,
      shortLabel: `${days} días`,
    };
  }

  return {
    status: 'al_dia',
    daysLeft: days,
    label: `Vigente · ${days} días`,
    shortLabel: 'Al día',
  };
}

/**
 * Formats Chilean license plates nicely: e.g., KPTL48 -> KPTL·48, AB1234 -> AB·1234
 */
export function normalizePatente(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function splitPatente(raw: string): { left: string; right: string } {
  const clean = normalizePatente(raw);
  if (clean.length === 6) {
    // New format BBBB12 or old BB1234
    if (/^[A-Z]{4}\d{2}$/.test(clean)) {
      return { left: clean.slice(0, 4), right: clean.slice(4) };
    }
    return { left: clean.slice(0, 2), right: clean.slice(2) };
  }
  if (clean.length >= 4) {
    return { left: clean.slice(0, clean.length - 2), right: clean.slice(-2) };
  }
  return { left: clean || '----', right: '' };
}

export function getLastDigit(patente: string): string | null {
  const match = normalizePatente(patente).match(/\d$/);
  return match ? match[0] : null;
}

/**
 * Calendario anual de Revisión Técnica en Chile (vehículos particulares livianos)
 * según último dígito de la patente.
 */
export const PRT_CALENDAR_CL: Array<{ digit: string; month: string }> = [
  { digit: '9', month: 'Enero' },
  { digit: '0', month: 'Febrero' },
  { digit: '1', month: 'Abril' },
  { digit: '2', month: 'Mayo' },
  { digit: '3', month: 'Junio' },
  { digit: '4', month: 'Julio' },
  { digit: '5', month: 'Agosto' },
  { digit: '6', month: 'Septiembre' },
  { digit: '7', month: 'Octubre' },
  { digit: '8', month: 'Noviembre' },
];

export function getPrtMonthForPatente(patente: string): string | null {
  const digit = getLastDigit(patente);
  if (digit === null) return null;
  return PRT_CALENDAR_CL.find((item) => item.digit === digit)?.month ?? null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
