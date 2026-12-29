export type VehicleDocType = 'permiso' | 'soap' | 'prt' | 'padron';
export type FiscalDocType = VehicleDocType | 'licencia';
export type VehicleCategory = 'Auto' | 'SUV' | 'Camioneta' | 'Furgón' | 'Moto';

export interface VehicleDoc {
  type: VehicleDocType;
  /** YYYY-MM-DD, empty for permanent docs like padrón */
  expiryDate: string;
  /** YYYY-MM-DD */
  issueDate?: string;
  /** Primary issuer: Municipalidad / Aseguradora / PRT / Registro Civil */
  issuer: string;
  /** Secondary ID: Folio / N° Póliza / N° Certificado / N° Motor */
  folio: string;
  /** Extra field depending on doc type */
  extraLabel?: string;
  extraValue?: string;
  /** Cost in CLP or observation */
  amount?: string;
  notes?: string;
  /** Scannable QR content (URL or verification code) stored locally */
  qrValue: string;
  /** Compressed base64 dataURL saved locally in IndexedDB */
  imageDataUrl?: string;
  /** Optional second page/back photo (for PRT: Certificado de Emisiones Contaminantes) */
  backImageDataUrl?: string;
  /** Optional secondary certificate metadata (for PRT: Certificado de Emisiones Contaminantes) */
  secondaryFolio?: string;
  secondaryQrValue?: string;
  secondaryExpiryDate?: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  patente: string;
  alias?: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  category: VehicleCategory;
  ownerName: string;
  ownerRut: string;
  commune: string;
  vin?: string;
  engineNumber?: string;
  docs: Record<VehicleDocType, VehicleDoc>;
  createdAt: string;
  updatedAt: string;
}

export interface DriverLicense {
  holderName: string;
  rut: string;
  classes: string;
  municipality: string;
  issueDate: string;
  expiryDate: string;
  restrictions: string;
  qrValue: string;
  frontImageDataUrl?: string;
  backImageDataUrl?: string;
  updatedAt: string;
}

export interface AppSettings {
  alertDays: number;
  activeVehicleId: string | null;
  fiscalHighContrast: boolean;
}

export type ExpiryStatus = 'vencido' | 'por_vencer' | 'al_dia' | 'permanente' | 'sin_fecha';

export interface ExpiryInfo {
  status: ExpiryStatus;
  daysLeft: number | null;
  label: string;
  shortLabel: string;
}

export interface BackupPayload {
  app: 'Papeles al Día';
  version: number;
  exportedAt: string;
  vehicles: Vehicle[];
  license: DriverLicense;
  settings: AppSettings;
}

export const DOC_META: Record<
  VehicleDocType,
  {
    title: string;
    shortTitle: string;
    subtitle: string;
    issuerLabel: string;
    folioLabel: string;
    extraLabel: string;
    hasExpiry: boolean;
  }
> = {
  permiso: {
    title: 'Permiso de Circulación',
    shortTitle: 'Permiso',
    subtitle: 'Pago municipal anual o cuotas',
    issuerLabel: 'Municipalidad',
    folioLabel: 'N° Folio / Comprobante',
    extraLabel: 'Modalidad de pago',
    hasExpiry: true,
  },
  soap: {
    title: 'SOAP',
    shortTitle: 'SOAP',
    subtitle: 'Seguro Obligatorio de Accidentes Personales',
    issuerLabel: 'Aseguradora',
    folioLabel: 'N° Póliza',
    extraLabel: 'Cobertura / Plan',
    hasExpiry: true,
  },
  prt: {
    title: 'Revisión Técnica',
    shortTitle: 'PRT',
    subtitle: 'Certificado de Revisión Técnica y Emisiones Contaminantes',
    issuerLabel: 'Planta Revisora (PRT)',
    folioLabel: 'N° Cert. Revisión Técnica',
    extraLabel: 'Resultado / Clase',
    hasExpiry: true,
  },
  padron: {
    title: 'Padrón',
    shortTitle: 'Padrón',
    subtitle: 'Certificado de Inscripción (Registro Civil)',
    issuerLabel: 'Registro Civil / Oficina',
    folioLabel: 'N° Inscripción / Motor',
    extraLabel: 'Chasis / VIN',
    hasExpiry: false,
  },
};
