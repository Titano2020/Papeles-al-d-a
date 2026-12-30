import { AppSettings, BackupPayload, DriverLicense, Vehicle, VehicleDocType } from '../types';
import { relativeIsoDate } from './dates';

const DB_NAME = 'papeles_al_dia_db';
const DB_VERSION = 1;
const STORE_VEHICLES = 'vehicles';
const STORE_META = 'meta';

const DEFAULT_SETTINGS: AppSettings = {
  alertDays: 30,
  activeVehicleId: null,
  fiscalHighContrast: true,
};

function createStarterLicense(): DriverLicense {
  const now = new Date().toISOString();
  return {
    holderName: 'Camila González Soto',
    rut: '18.452.910-K',
    classes: 'Clase B',
    municipality: 'Providencia',
    issueDate: relativeIsoDate(-920),
    expiryDate: relativeIsoDate(540),
    restrictions: 'Sin restricciones',
    qrValue: 'LICENCIA-CL|RUT:18452910-K|CLASE:B|MUN:PROVIDENCIA|VERIFICAR-RESPALDO-LOCAL',
    updatedAt: now,
  };
}

function createStarterVehicles(): Vehicle[] {
  const now = new Date().toISOString();
  const mainId = 'veh-ejemplo-1';
  const secondId = 'veh-ejemplo-2';

  return [
    {
      id: mainId,
      patente: 'KPTL48',
      alias: 'Auto familiar',
      brand: 'Mazda',
      model: 'CX-5 Touring',
      year: 2022,
      color: 'Gris Grafito',
      category: 'SUV',
      ownerName: 'Camila González Soto',
      ownerRut: '18.452.910-K',
      commune: 'Providencia',
      vin: 'JM3KFBCM8N0541209',
      engineNumber: 'PY-21908452',
      createdAt: now,
      updatedAt: now,
      docs: {
        permiso: {
          type: 'permiso',
          expiryDate: relativeIsoDate(92),
          issueDate: relativeIsoDate(-273),
          issuer: 'I. Municipalidad de Providencia',
          folio: 'PC-2026-0482913',
          extraLabel: 'Modalidad de pago',
          extraValue: 'Pago total (1 cuota)',
          amount: '$248.500',
          notes: 'Ejemplo editable — reemplaza con tu folio y foto real.',
          qrValue: 'https://papelesaldia.local/verificar/permiso/KPTL48/PC-2026-0482913',
          updatedAt: now,
        },
        soap: {
          type: 'soap',
          expiryDate: relativeIsoDate(92),
          issueDate: relativeIsoDate(-273),
          issuer: 'HDI Seguros',
          folio: 'SOAP-77291044',
          extraLabel: 'Cobertura',
          extraValue: 'Ley N° 18.490 — Vigente',
          amount: '$5.890',
          notes: 'Ejemplo editable — agrega tu póliza y QR oficial.',
          qrValue: 'https://papelesaldia.local/verificar/soap/KPTL48/SOAP-77291044',
          updatedAt: now,
        },
        prt: {
          type: 'prt',
          expiryDate: relativeIsoDate(18),
          issueDate: relativeIsoDate(-347),
          issuer: 'PRT Applus · Las Condes',
          folio: 'PRT-CL-9941820',
          extraLabel: 'Resultado',
          extraValue: 'Aprobada · Clase B',
          notes: 'Próxima revisión según dígito 8 (Noviembre).',
          qrValue: 'https://papelesaldia.local/verificar/prt/KPTL48/PRT-CL-9941820',
          secondaryFolio: 'EMI-CL-9941820',
          secondaryQrValue: 'https://papelesaldia.local/verificar/emisiones/KPTL48/EMI-CL-9941820',
          updatedAt: now,
        },
        padron: {
          type: 'padron',
          expiryDate: '',
          issueDate: '2022-03-14',
          issuer: 'Servicio de Registro Civil e Identificación',
          folio: 'INS-KPTL48-8',
          extraLabel: 'Chasis / VIN',
          extraValue: 'JM3KFBCM8N0541209',
          notes: 'Documento permanente. No requiere renovación anual.',
          qrValue: 'https://papelesaldia.local/verificar/padron/KPTL48/INS-KPTL48-8',
          updatedAt: now,
        },
      },
    },
    {
      id: secondId,
      patente: 'GRWX15',
      alias: 'Citycar',
      brand: 'Hyundai',
      model: 'Grand i10',
      year: 2019,
      color: 'Blanco Polar',
      category: 'Auto',
      ownerName: 'Camila González Soto',
      ownerRut: '18.452.910-K',
      commune: 'Ñuñoa',
      vin: 'MALB251CAKM781203',
      engineNumber: 'G4LA-KM29481',
      createdAt: now,
      updatedAt: now,
      docs: {
        permiso: {
          type: 'permiso',
          expiryDate: relativeIsoDate(92),
          issueDate: relativeIsoDate(-273),
          issuer: 'I. Municipalidad de Ñuñoa',
          folio: 'PC-2026-0193842',
          extraLabel: 'Modalidad de pago',
          extraValue: '2ª Cuota pagada',
          amount: '$94.200',
          notes: 'Ejemplo editable.',
          qrValue: 'https://papelesaldia.local/verificar/permiso/GRWX15/PC-2026-0193842',
          updatedAt: now,
        },
        soap: {
          type: 'soap',
          expiryDate: relativeIsoDate(-4),
          issueDate: relativeIsoDate(-369),
          issuer: 'Bci Seguros',
          folio: 'SOAP-55812930',
          extraLabel: 'Cobertura',
          extraValue: 'Ley N° 18.490 — Vencida',
          amount: '$6.190',
          notes: 'Ejemplo de alerta vencida para demostración.',
          qrValue: 'https://papelesaldia.local/verificar/soap/GRWX15/SOAP-55812930',
          updatedAt: now,
        },
        prt: {
          type: 'prt',
          expiryDate: relativeIsoDate(135),
          issueDate: relativeIsoDate(-230),
          issuer: 'PRT San Joaquín',
          folio: 'PRT-CL-4410293',
          extraLabel: 'Resultado',
          extraValue: 'Aprobada · Clase B',
          notes: 'Dígito 5 — le corresponde Agosto.',
          qrValue: 'https://papelesaldia.local/verificar/prt/GRWX15/PRT-CL-4410293',
          secondaryFolio: 'EMI-CL-4410293',
          secondaryQrValue: 'https://papelesaldia.local/verificar/emisiones/GRWX15/EMI-CL-4410293',
          updatedAt: now,
        },
        padron: {
          type: 'padron',
          expiryDate: '',
          issueDate: '2019-06-21',
          issuer: 'Servicio de Registro Civil e Identificación',
          folio: 'INS-GRWX15-2',
          extraLabel: 'Chasis / VIN',
          extraValue: 'MALB251CAKM781203',
          notes: 'Documento permanente.',
          qrValue: 'https://papelesaldia.local/verificar/padron/GRWX15/INS-GRWX15-2',
          updatedAt: now,
        },
      },
    },
  ];
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_VEHICLES)) {
        db.createObjectStore(STORE_VEHICLES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB'));
  });
}

function idbGetAll<T>(storeName: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result as T[]);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result as T | undefined);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      })
  );
}

function idbPut<T>(storeName: string, value: T, key?: string): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        if (key !== undefined) {
          store.put(value, key);
        } else {
          store.put(value);
        }
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      })
  );
}

function idbDelete(storeName: string, key: string): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.delete(key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      })
  );
}

function idbClearAll(): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction([STORE_VEHICLES, STORE_META], 'readwrite');
        tx.objectStore(STORE_VEHICLES).clear();
        tx.objectStore(STORE_META).clear();
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      })
  );
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function loadInitialState(): Promise<{
  vehicles: Vehicle[];
  license: DriverLicense;
  settings: AppSettings;
}> {
  void requestPersistentStorage();
  const initialized = await idbGet<boolean>(STORE_META, 'initialized');
  if (!initialized) {
    const starterVehicles = createStarterVehicles();
    const starterLicense = createStarterLicense();
    const starterSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      activeVehicleId: starterVehicles[0].id,
    };

    for (const v of starterVehicles) {
      await idbPut(STORE_VEHICLES, v);
    }
    await idbPut(STORE_META, starterLicense, 'license');
    await idbPut(STORE_META, starterSettings, 'settings');
    await idbPut(STORE_META, true, 'initialized');

    return {
      vehicles: starterVehicles,
      license: starterLicense,
      settings: starterSettings,
    };
  }

  const vehicles = await idbGetAll<Vehicle>(STORE_VEHICLES);
  const license = (await idbGet<DriverLicense>(STORE_META, 'license')) ?? createStarterLicense();
  const savedSettings = await idbGet<AppSettings>(STORE_META, 'settings');
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...savedSettings,
    activeVehicleId:
      savedSettings?.activeVehicleId && vehicles.some((v) => v.id === savedSettings.activeVehicleId)
        ? savedSettings.activeVehicleId
        : vehicles[0]?.id ?? null,
  };

  return { vehicles, license, settings };
}

export async function saveVehicle(vehicle: Vehicle): Promise<void> {
  await idbPut(STORE_VEHICLES, vehicle);
}

export async function deleteVehicleById(id: string): Promise<void> {
  await idbDelete(STORE_VEHICLES, id);
}

export async function saveLicense(license: DriverLicense): Promise<void> {
  await idbPut(STORE_META, license, 'license');
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await idbPut(STORE_META, settings, 'settings');
}

export async function exportLocalBackup(
  vehicles: Vehicle[],
  license: DriverLicense,
  settings: AppSettings
): Promise<BackupPayload> {
  return {
    app: 'Papeles al Día',
    version: 1,
    exportedAt: new Date().toISOString(),
    vehicles,
    license,
    settings,
  };
}

export async function importLocalBackup(payload: BackupPayload): Promise<void> {
  await idbClearAll();
  for (const v of payload.vehicles) {
    await idbPut(STORE_VEHICLES, v);
  }
  await idbPut(STORE_META, payload.license, 'license');
  await idbPut(STORE_META, payload.settings, 'settings');
  await idbPut(STORE_META, true, 'initialized');
}

export async function resetAllData(): Promise<{
  vehicles: Vehicle[];
  license: DriverLicense;
  settings: AppSettings;
}> {
  await idbClearAll();
  return loadInitialState();
}

export function createEmptyVehicleDocs(patente: string, commune: string, vin?: string): Record<VehicleDocType, Vehicle['docs'][VehicleDocType]> {
  const now = new Date().toISOString();
  const clean = patente.toUpperCase();
  return {
    permiso: {
      type: 'permiso',
      expiryDate: '',
      issuer: commune ? `I. Municipalidad de ${commune}` : '',
      folio: '',
      extraLabel: 'Modalidad de pago',
      extraValue: 'Pago total',
      qrValue: '',
      updatedAt: now,
    },
    soap: {
      type: 'soap',
      expiryDate: '',
      issuer: '',
      folio: '',
      extraLabel: 'Cobertura',
      extraValue: 'Ley N° 18.490',
      qrValue: '',
      updatedAt: now,
    },
    prt: {
      type: 'prt',
      expiryDate: '',
      issuer: '',
      folio: '',
      extraLabel: 'Resultado',
      extraValue: 'Aprobada',
      qrValue: '',
      secondaryFolio: '',
      secondaryQrValue: '',
      updatedAt: now,
    },
    padron: {
      type: 'padron',
      expiryDate: '',
      issuer: 'Servicio de Registro Civil e Identificación',
      folio: '',
      extraLabel: 'Chasis / VIN',
      extraValue: vin || '',
      qrValue: '',
      updatedAt: now,
    },
  };
}
