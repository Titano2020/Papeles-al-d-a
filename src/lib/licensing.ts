import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  isAdminEmail,
  OperationType,
} from './firebase';

// Synchronized verbatim with firebase-blueprint.json
export const ACTIVATION_CODE_PATTERN = /^PAD-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const CODE_MAX_LENGTH = 13;
export const DEVICE_LABEL_MAX_LENGTH = 60;
export const CLIENT_NAME_MAX_LENGTH = 100;
export const CLIENT_CONTACT_MAX_LENGTH = 120;
export const CLIENT_NOTES_MAX_LENGTH = 400;
export const PRICE_CLP_MAX = 10_000_000;

export type ActivationStatus = 'available' | 'redeemed' | 'revoked';

export interface StoredActivation {
  code: string;
  activatedAt: string;
  deviceLabel: string;
}

export interface ActivationCodeDoc {
  code: string;
  status: ActivationStatus;
  ownerId: string;
  deviceLabel: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  redeemedAt: Timestamp | null;
}

export interface ClientRecordDoc {
  code: string;
  ownerId: string;
  clientName: string;
  clientContact: string;
  notes: string;
  priceClp: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdminLicenseItem {
  code: string;
  status: ActivationStatus;
  deviceLabel: string;
  clientName: string;
  clientContact: string;
  notes: string;
  priceClp: number;
  createdAtMs: number;
  updatedAtMs: number;
  redeemedAtMs: number | null;
}

export interface RedeemResult {
  ok: boolean;
  activation?: StoredActivation;
  reason?: 'invalid_format' | 'not_found' | 'already_redeemed' | 'revoked' | 'offline' | 'error';
  message: string;
}

const STORAGE_KEY = 'papeles_al_dia_activation_v1';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampPrice(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(Math.round(raw), PRICE_CLP_MAX);
}

export function normalizeActivationCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const withoutPrefix = cleaned.startsWith('PAD') ? cleaned.slice(3) : cleaned;
  const body = withoutPrefix.slice(0, 8);
  if (body.length === 8) {
    return `PAD-${body.slice(0, 4)}-${body.slice(4, 8)}`;
  }
  return raw.toUpperCase().trim();
}

export function formatActivationCodeInput(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  let body = cleaned;
  if (cleaned.startsWith('PAD')) {
    body = cleaned.slice(3);
  }
  const clipped = body.slice(0, 8);
  if (clipped.length <= 4) {
    return `PAD-${clipped}`;
  }
  return `PAD-${clipped.slice(0, 4)}-${clipped.slice(4, 8)}`;
}

export function isValidActivationCodeFormat(code: string): boolean {
  return code.length === CODE_MAX_LENGTH && ACTIVATION_CODE_PATTERN.test(code);
}

export function generateActivationCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `PAD-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function detectDeviceLabel(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let os = 'Celular';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac/i.test(ua)) os = 'Mac';

  let browser = 'Navegador';
  if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return clampString(`${os} · ${browser}`, DEVICE_LABEL_MAX_LENGTH);
}

export function getStoredActivation(): StoredActivation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredActivation>;
    if (typeof parsed.code === 'string' && isValidActivationCodeFormat(parsed.code)) {
      return {
        code: parsed.code,
        activatedAt: typeof parsed.activatedAt === 'string' ? parsed.activatedAt : new Date().toISOString(),
        deviceLabel:
          typeof parsed.deviceLabel === 'string'
            ? clampString(parsed.deviceLabel, DEVICE_LABEL_MAX_LENGTH)
            : 'Dispositivo',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredActivation(activation: StoredActivation): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activation));
}

export function clearStoredActivation(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function isNetworkOrOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch')
  );
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
}

export async function redeemActivationCode(rawCode: string): Promise<RedeemResult> {
  const code = normalizeActivationCode(rawCode);
  if (!isValidActivationCodeFormat(code)) {
    return {
      ok: false,
      reason: 'invalid_format',
      message: 'El código debe tener el formato PAD-XXXX-YYYY.',
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: false,
      reason: 'offline',
      message: 'Necesitas internet solo la primera vez para activar este código.',
    };
  }

  const path = `activation_codes/${code}`;
  const ref = doc(db, 'activation_codes', code);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return {
        ok: false,
        reason: 'not_found',
        message: 'No encontramos ese código. Revisa que esté bien escrito.',
      };
    }

    const data = snap.data() as ActivationCodeDoc;
    if (data.status === 'revoked') {
      return {
        ok: false,
        reason: 'revoked',
        message: 'Este código fue desactivado. Contacta al vendedor para ayuda.',
      };
    }

    if (data.status === 'redeemed') {
      return {
        ok: false,
        reason: 'already_redeemed',
        message:
          'Este código ya fue usado en otro celular. Pide al vendedor que lo libere si cambiaste de teléfono.',
      };
    }

    const deviceLabel = detectDeviceLabel();
    await updateDoc(ref, {
      status: 'redeemed',
      deviceLabel,
      updatedAt: serverTimestamp(),
      redeemedAt: serverTimestamp(),
    });

    const activation: StoredActivation = {
      code,
      activatedAt: new Date().toISOString(),
      deviceLabel,
    };
    saveStoredActivation(activation);

    return {
      ok: true,
      activation,
      message: '¡Código activado correctamente!',
    };
  } catch (error) {
    if (isNetworkOrOfflineError(error)) {
      return {
        ok: false,
        reason: 'offline',
        message: 'No hay conexión con el servidor. Intenta nuevamente con internet.',
      };
    }
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return {
      ok: false,
      reason: 'error',
      message: 'No se pudo validar el código en este momento. Intenta en unos segundos.',
    };
  }
}

export async function checkCodeStatus(
  rawCode: string
): Promise<'available' | 'redeemed' | 'revoked' | 'not_found' | 'offline'> {
  const code = normalizeActivationCode(rawCode);
  if (!isValidActivationCodeFormat(code)) return 'not_found';
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';

  const path = `activation_codes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'activation_codes', code));
    if (!snap.exists()) return 'not_found';
    const data = snap.data() as ActivationCodeDoc;
    return data.status;
  } catch (error) {
    if (isNetworkOrOfflineError(error)) return 'offline';
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return 'offline';
  }
}

export async function verifyIsAdmin(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (isAdminEmail(user.email, user.emailVerified)) return true;

  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return false;
  }
}

export async function createClientLicenseBatch(input: {
  clientName: string;
  clientContact: string;
  priceClp: number;
  notes: string;
  customCode?: string;
}): Promise<AdminLicenseItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Debes iniciar sesión como administrador.');
  }

  const candidate = input.customCode
    ? normalizeActivationCode(input.customCode)
    : generateActivationCode();

  if (!isValidActivationCodeFormat(candidate)) {
    throw new Error('El código no cumple el formato PAD-XXXX-YYYY.');
  }

  const clientName = clampString(input.clientName, CLIENT_NAME_MAX_LENGTH);
  const clientContact = clampString(input.clientContact, CLIENT_CONTACT_MAX_LENGTH);
  const notes = clampString(input.notes, CLIENT_NOTES_MAX_LENGTH);
  const priceClp = clampPrice(input.priceClp);

  const codeRef = doc(db, 'activation_codes', candidate);
  const recordRef = doc(db, 'client_records', candidate);
  const batchPath = `activation_codes/${candidate}`;

  try {
    const batch = writeBatch(db);
    batch.set(codeRef, {
      code: candidate,
      status: 'available',
      ownerId: uid,
      deviceLabel: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      redeemedAt: null,
    });
    batch.set(recordRef, {
      code: candidate,
      ownerId: uid,
      clientName,
      clientContact,
      notes,
      priceClp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, batchPath);
  }

  const now = Date.now();
  return {
    code: candidate,
    status: 'available',
    deviceLabel: '',
    clientName,
    clientContact,
    notes,
    priceClp,
    createdAtMs: now,
    updatedAtMs: now,
    redeemedAtMs: null,
  };
}

export async function loadAdminLicenses(): Promise<AdminLicenseItem[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];

  let codesSnap;
  try {
    const codesQuery = query(
      collection(db, 'activation_codes'),
      where('ownerId', '==', uid),
      limit(100)
    );
    codesSnap = await getDocs(codesQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activation_codes');
  }

  let recordsSnap;
  try {
    const recordsQuery = query(
      collection(db, 'client_records'),
      where('ownerId', '==', uid),
      limit(100)
    );
    recordsSnap = await getDocs(recordsQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'client_records');
  }

  const recordsMap = new Map<string, ClientRecordDoc>();
  recordsSnap.forEach((docSnap) => {
    recordsMap.set(docSnap.id, docSnap.data() as ClientRecordDoc);
  });

  const items: AdminLicenseItem[] = [];
  codesSnap.forEach((docSnap) => {
    const c = docSnap.data() as ActivationCodeDoc;
    const r = recordsMap.get(docSnap.id);
    items.push({
      code: c.code,
      status: c.status,
      deviceLabel: c.deviceLabel ?? '',
      clientName: r?.clientName ?? '',
      clientContact: r?.clientContact ?? '',
      notes: r?.notes ?? '',
      priceClp: typeof r?.priceClp === 'number' ? r.priceClp : 0,
      createdAtMs: c.createdAt?.toMillis() ?? 0,
      updatedAtMs: c.updatedAt?.toMillis() ?? 0,
      redeemedAtMs: c.redeemedAt?.toMillis() ?? null,
    });
  });

  items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  return items;
}

export async function updateClientRecord(
  code: string,
  patch: {
    clientName: string;
    clientContact: string;
    priceClp: number;
    notes: string;
  }
): Promise<void> {
  const path = `client_records/${code}`;
  try {
    await updateDoc(doc(db, 'client_records', code), {
      clientName: clampString(patch.clientName, CLIENT_NAME_MAX_LENGTH),
      clientContact: clampString(patch.clientContact, CLIENT_CONTACT_MAX_LENGTH),
      notes: clampString(patch.notes, CLIENT_NOTES_MAX_LENGTH),
      priceClp: clampPrice(patch.priceClp),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateActivationStatus(
  code: string,
  status: ActivationStatus
): Promise<void> {
  const path = `activation_codes/${code}`;
  try {
    const payload =
      status === 'available'
        ? {
            status: 'available',
            deviceLabel: '',
            redeemedAt: null,
            updatedAt: serverTimestamp(),
          }
        : status === 'revoked'
          ? {
              status: 'revoked',
              updatedAt: serverTimestamp(),
            }
          : {
              status: 'redeemed',
              updatedAt: serverTimestamp(),
            };
    await updateDoc(doc(db, 'activation_codes', code), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLicensePair(code: string): Promise<void> {
  const path = `activation_codes/${code}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'client_records', code));
    batch.delete(doc(db, 'activation_codes', code));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function buildWhatsAppInvite(item: AdminLicenseItem, appUrl: string): string {
  const greeting = item.clientName ? `Hola ${item.clientName}` : 'Hola';
  return [
    `${greeting}, gracias por adquirir *Papeles al Día*.`,
    '',
    `Tu código de activación personal es: *${item.code}*`,
    '',
    `1. Abre este enlace en *Chrome* (Android) o *Safari* (iPhone): ${appUrl}`,
    '2. *PRIMERO* instala la app en tu pantalla de inicio (antes de escribir tu código o cargar fotos).',
    '3. Abre el ícono *Papeles al Día* desde tu pantalla de inicio.',
    '4. Recién ahí ingresa tu código y guarda tus documentos y fotos.',
    '',
    'Importante: En iPhone y algunos Android, si cargas datos antes de instalar, la app instalada se abrirá vacía.',
    'Tus documentos se guardan solo en tu celular. Si cambias de teléfono, avísame para liberar tu código.',
  ].join('\n');
}

export function formatClp(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '$0';
  return `$${Math.round(amount).toLocaleString('es-CL')}`;
}
