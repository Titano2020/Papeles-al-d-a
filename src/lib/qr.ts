import { DOC_META, DriverLicense, Vehicle, VehicleDoc } from '../types';
import { formatDateCL } from './dates';

const PLACEHOLDER_PREFIXES = [
  'PERMISO|',
  'SOAP|',
  'PRT|',
  'EMISIONES|',
  'PADRON|',
  'LICENCIA-CL|',
];

export function isOfficialUrl(value?: string): boolean {
  const v = (value ?? '').trim();
  if (!/^https?:\/\//i.test(v)) return false;
  if (/^https?:\/\/papelesaldia\.local\b/i.test(v)) return false;
  return true;
}

export function isPlaceholderQrValue(value?: string): boolean {
  const v = (value ?? '').trim();
  if (!v) return true;
  if (v === 'SIN-CODIGO-QR' || v.endsWith('-SIN-DATOS')) return true;
  if (/^https?:\/\/papelesaldia\.local\b/i.test(v)) return true;
  return PLACEHOLDER_PREFIXES.some((prefix) => v.toUpperCase().startsWith(prefix));
}

export function resolveDocumentQrValue(
  vehicle: Pick<Vehicle, 'patente' | 'ownerName' | 'ownerRut' | 'brand' | 'model'>,
  doc: VehicleDoc,
  isEmissions = false
): string {
  const raw = isEmissions ? doc.secondaryQrValue : doc.qrValue;
  if (raw && !isPlaceholderQrValue(raw)) {
    return raw.trim();
  }

  const meta = DOC_META[doc.type];
  const title = isEmissions
    ? 'Certificado de Emisiones Contaminantes'
    : doc.type === 'prt'
      ? 'Certificado de Revisión Técnica'
      : meta.title;

  const folio = isEmissions ? doc.secondaryFolio || doc.folio : doc.folio;
  const expiry = isEmissions ? doc.secondaryExpiryDate || doc.expiryDate : doc.expiryDate;

  const lines: string[] = [title];
  if (vehicle.patente) lines.push(`Patente: ${vehicle.patente}`);
  const carName = `${vehicle.brand ?? ''} ${vehicle.model ?? ''}`.trim();
  if (carName) lines.push(`Vehículo: ${carName}`);
  if (vehicle.ownerName) lines.push(`Titular: ${vehicle.ownerName}`);
  if (vehicle.ownerRut) lines.push(`RUT: ${vehicle.ownerRut}`);
  if (doc.issuer) lines.push(`${meta.issuerLabel}: ${doc.issuer}`);
  if (folio) {
    lines.push(`${isEmissions ? 'N° Cert. Emisiones' : meta.folioLabel}: ${folio}`);
  }
  if (meta.hasExpiry && expiry) {
    lines.push(`Vence: ${formatDateCL(expiry)}`);
  } else if (!meta.hasExpiry && doc.issueDate) {
    lines.push(`Inscripción: ${formatDateCL(doc.issueDate)}`);
  }
  if (doc.extraValue) {
    lines.push(`${doc.extraLabel || meta.extraLabel}: ${doc.extraValue}`);
  }
  lines.push('Respaldo local - Papeles al Día');

  return lines.join('\n');
}

export function resolveLicenseQrValue(license: DriverLicense): string {
  if (license.qrValue && !isPlaceholderQrValue(license.qrValue)) {
    return license.qrValue.trim();
  }

  const lines: string[] = ['Licencia de Conducir (Respaldo)'];
  if (license.holderName) lines.push(`Titular: ${license.holderName}`);
  if (license.rut) lines.push(`RUT: ${license.rut}`);
  if (license.classes) lines.push(`Clases: ${license.classes}`);
  if (license.municipality) lines.push(`Municipalidad: ${license.municipality}`);
  if (license.expiryDate) lines.push(`Próximo control: ${formatDateCL(license.expiryDate)}`);
  if (license.restrictions) lines.push(`Restricciones: ${license.restrictions}`);
  lines.push('Respaldo local - Papeles al Día');

  return lines.join('\n');
}
