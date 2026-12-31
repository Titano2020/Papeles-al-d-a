import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Bell,
  CarFront,
  CreditCard,
  Edit3,
  Eye,
  FileCheck2,
  FolderOpen,
  HardDrive,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  WifiOff,
  Wrench,
} from 'lucide-react';
import {
  AppSettings,
  BackupPayload,
  DOC_META,
  DriverLicense,
  ExpiryInfo,
  FiscalDocType,
  Vehicle,
  VehicleDoc,
  VehicleDocType,
} from './types';
import {
  deleteVehicleById,
  importLocalBackup,
  loadInitialState,
  resetAllData,
  saveLicense,
  saveSettings,
  saveVehicle,
} from './lib/db';
import { evaluateExpiry, formatDateCL, getPrtMonthForPatente } from './lib/dates';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AppLogo } from './components/AppLogo';
import { ChileanPlate } from './components/ChileanPlate';
import { StatusIndicator } from './components/StatusIndicator';
import { QRZoomModal, ZoomTarget } from './components/QRZoomModal';
import { FiscalizacionMode } from './components/FiscalizacionMode';
import { DocumentEditorModal } from './components/DocumentEditorModal';
import { VehicleModal } from './components/VehicleModal';
import { AlertsView } from './components/AlertsView';
import { LicenseView } from './components/LicenseView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ActivationGate } from './components/ActivationGate';
import { AdminPanel } from './components/AdminPanel';
import { auth, googleProvider } from './lib/firebase';
import {
  checkCodeStatus,
  clearStoredActivation,
  getStoredActivation,
  StoredActivation,
  verifyIsAdmin,
} from './lib/licensing';

type MainTab = 'documentos' | 'alertas' | 'licencia' | 'respaldo';

const DOC_ORDER: VehicleDocType[] = ['permiso', 'soap', 'prt', 'padron'];

const DOC_ICONS: Record<VehicleDocType, React.ComponentType<{ className?: string }>> = {
  permiso: FileCheck2,
  soap: ShieldCheck,
  prt: Wrench,
  padron: CarFront,
};

export default function App() {
  const isOnline = useOnlineStatus();

  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [license, setLicense] = useState<DriverLicense | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    alertDays: 30,
    activeVehicleId: null,
    fiscalHighContrast: true,
  });

  const [activeTab, setActiveTab] = useState<MainTab>('documentos');
  const [fiscalState, setFiscalState] = useState<{ open: boolean; doc: FiscalDocType }>({
    open: false,
    doc: 'permiso',
  });
  const [zoomTarget, setZoomTarget] = useState<ZoomTarget | null>(null);
  const [editingDoc, setEditingDoc] = useState<{ vehicleId: string; docType: VehicleDocType } | null>(
    null
  );
  const [editingLicense, setEditingLicense] = useState(false);
  const [vehicleModal, setVehicleModal] = useState<{ open: boolean; vehicle: Vehicle | null }>({
    open: false,
    vehicle: null,
  });
  const [vehicleToDelete, setVehicleToDelete] = useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState(false);

  // Offline-first activation & Firebase Admin state
  const [activation, setActivation] = useState<StoredActivation | null>(() => getStoredActivation());
  const [revokedMessage, setRevokedMessage] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const createEmptyLicense = (): DriverLicense => ({
    holderName: '',
    rut: '',
    classes: 'Clase B',
    municipality: '',
    issueDate: '',
    expiryDate: '',
    restrictions: '',
    qrValue: '',
    updatedAt: new Date().toISOString(),
  });

  useEffect(() => {
    const win = window as unknown as { __markAppReady?: () => void };
    win.__markAppReady?.();
  }, []);

  useEffect(() => {
    let active = true;
    const fallbackTimer = window.setTimeout(() => {
      if (active) {
        setLicense((prev) => prev ?? createEmptyLicense());
        setLoading(false);
      }
    }, 4000);

    loadInitialState()
      .then((state) => {
        if (!active) return;
        setVehicles(state.vehicles);
        setLicense(state.license);
        setSettings(state.settings);
      })
      .catch((err) => {
        console.error('Error cargando almacenamiento local:', err);
        if (!active) return;
        setLicense((prev) => prev ?? createEmptyLicense());
      })
      .finally(() => {
        window.clearTimeout(fallbackTimer);
        if (active) {
          setLicense((prev) => prev ?? createEmptyLicense());
          setLoading(false);
        }
      });

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  useEffect(() => {
    let settled = false;
    const authTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        setAuthReady(true);
      }
    }, 2500);

    let unsubscribe: () => void = () => undefined;
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        async (user) => {
          setAuthUser(user);
          if (user) {
            try {
              const allowed = await verifyIsAdmin(user);
              setIsAdmin(allowed);
            } catch {
              setIsAdmin(false);
            }
          } else {
            setIsAdmin(false);
            setShowAdminPanel(false);
          }
          settled = true;
          window.clearTimeout(authTimer);
          setAuthReady(true);
        },
        () => {
          settled = true;
          window.clearTimeout(authTimer);
          setAuthReady(true);
        }
      );
    } catch {
      settled = true;
      window.clearTimeout(authTimer);
      setAuthReady(true);
    }
    return () => {
      window.clearTimeout(authTimer);
      unsubscribe();
    };
  }, []);

  // Silent background revocation check when online (never blocks offline usage)
  useEffect(() => {
    if (!activation || !isOnline) return;
    let cancelled = false;
    void checkCodeStatus(activation.code).then((status) => {
      if (cancelled) return;
      if (status === 'revoked') {
        clearStoredActivation();
        setActivation(null);
        setRevokedMessage('Tu código fue desactivado por el administrador. Escribe para soporte.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activation, isOnline]);

  const handleAdminLogin = async () => {
    setAdminError(null);
    setAdminLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const allowed = await verifyIsAdmin(cred.user);
      if (!allowed) {
        await signOut(auth);
        setIsAdmin(false);
        setAdminError('Esta cuenta de Google no tiene permisos de administrador.');
        return;
      }
      setAuthUser(cred.user);
      setIsAdmin(true);
      setShowAdminPanel(true);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAdminError(null);
      } else {
        setAdminError('No se pudo iniciar sesión con Google. Intenta de nuevo.');
      }
    } finally {
      setAdminLoading(false);
    }
  };

  const handleAdminSignOut = async () => {
    await signOut(auth);
    setAuthUser(null);
    setIsAdmin(false);
    setShowAdminPanel(false);
  };

  const handleDeactivateLocal = () => {
    clearStoredActivation();
    setActivation(null);
    setRevokedMessage(null);
  };

  const activeVehicle = useMemo(() => {
    if (!vehicles.length) return null;
    return vehicles.find((v) => v.id === settings.activeVehicleId) ?? vehicles[0];
  }, [vehicles, settings.activeVehicleId]);

  const urgentAlertCount = useMemo(() => {
    let count = 0;
    for (const v of vehicles) {
      (['permiso', 'soap', 'prt'] as VehicleDocType[]).forEach((dt) => {
        const doc = v.docs[dt];
        const st = evaluateExpiry(doc.expiryDate, settings.alertDays, false).status;
        if (st === 'vencido' || st === 'por_vencer') count += 1;
        if (dt === 'prt' && doc.secondaryExpiryDate && doc.secondaryExpiryDate !== doc.expiryDate) {
          const st2 = evaluateExpiry(doc.secondaryExpiryDate, settings.alertDays, false).status;
          if (st2 === 'vencido' || st2 === 'por_vencer') count += 1;
        }
      });
    }
    if (license) {
      const st = evaluateExpiry(license.expiryDate, settings.alertDays, false).status;
      if (st === 'vencido' || st === 'por_vencer') count += 1;
    }
    return count;
  }, [vehicles, license, settings.alertDays]);

  const handleSelectVehicle = async (id: string) => {
    const next = { ...settings, activeVehicleId: id };
    setSettings(next);
    await saveSettings(next);
  };

  const handleChangeAlertDays = async (days: number) => {
    const next = { ...settings, alertDays: days };
    setSettings(next);
    await saveSettings(next);
  };

  const handleSaveVehicle = async (vehicle: Vehicle) => {
    await saveVehicle(vehicle);
    setVehicles((prev) => {
      const exists = prev.some((v) => v.id === vehicle.id);
      if (exists) return prev.map((v) => (v.id === vehicle.id ? vehicle : v));
      return [...prev, vehicle];
    });
    const nextSettings = { ...settings, activeVehicleId: vehicle.id };
    setSettings(nextSettings);
    await saveSettings(nextSettings);
  };

  const handleDeleteVehicle = async (id: string) => {
    await deleteVehicleById(id);
    setVehicles((prev) => {
      const remaining = prev.filter((v) => v.id !== id);
      const nextActive = remaining[0]?.id ?? null;
      const nextSettings = { ...settings, activeVehicleId: nextActive };
      setSettings(nextSettings);
      saveSettings(nextSettings);
      return remaining;
    });
  };

  const handleSaveDoc = async (vehicleId: string, updatedDoc: VehicleDoc) => {
    const target = vehicles.find((v) => v.id === vehicleId);
    if (!target) return;
    const nextVehicle: Vehicle = {
      ...target,
      updatedAt: new Date().toISOString(),
      docs: {
        ...target.docs,
        [updatedDoc.type]: updatedDoc,
      },
    };
    await saveVehicle(nextVehicle);
    setVehicles((prev) => prev.map((v) => (v.id === vehicleId ? nextVehicle : v)));
  };

  const handleSaveLicense = async (nextLicense: DriverLicense) => {
    await saveLicense(nextLicense);
    setLicense(nextLicense);
  };

  const handleImportBackup = async (payload: BackupPayload) => {
    await importLocalBackup(payload);
    setVehicles(payload.vehicles);
    setLicense(payload.license);
    setSettings(payload.settings);
  };

  const handleResetAll = async () => {
    const fresh = await resetAllData();
    setVehicles(fresh.vehicles);
    setLicense(fresh.license);
    setSettings(fresh.settings);
  };

  const openFiscalizacion = (doc: FiscalDocType = 'permiso') => {
    if (!activeVehicle || !license) return;
    setFiscalState({ open: true, doc });
  };

  const navItems: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    alert?: number;
  }> = [
    { id: 'documentos', label: 'Documentos', icon: FolderOpen },
    { id: 'alertas', label: 'Alertas', icon: Bell, alert: urgentAlertCount },
    { id: 'licencia', label: 'Licencia', icon: CreditCard },
    { id: 'respaldo', label: 'Respaldo', icon: HardDrive },
  ];

  if (loading || !license || (!activation && !authReady)) {
    return (
      <div className="min-h-screen min-h-dvh bg-[#F4F5F7] flex items-center justify-center p-6">
        <div className="flex flex-col items-center text-center">
          <AppLogo size={64} className="mb-3" />
          <p className="text-lg font-extrabold tracking-tight text-[#0A2E5C]">Papeles al Día</p>
          <p className="mt-1 text-sm text-[#526072]">Cargando bóveda local...</p>
        </div>
      </div>
    );
  }

  if (showAdminPanel && isAdmin && authUser) {
    return (
      <AdminPanel
        user={authUser}
        onBackToApp={() => setShowAdminPanel(false)}
        onSignOut={handleAdminSignOut}
      />
    );
  }

  if (!activation && !isAdmin) {
    return (
      <ActivationGate
        revokedMessage={revokedMessage}
        onActivated={(nextActivation) => {
          setRevokedMessage(null);
          setActivation(nextActivation);
        }}
        onAdminLogin={handleAdminLogin}
        adminLoading={adminLoading}
        adminError={adminError}
      />
    );
  }

  const editingTargetVehicle = editingDoc
    ? vehicles.find((v) => v.id === editingDoc.vehicleId) ?? null
    : null;

  return (
    <div className="min-h-screen min-h-dvh bg-[#F4F5F7] text-[#0F172A] flex flex-col">
      {/* Top Bar — 3-zone contract on desktop, compact 56px on mobile */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E6EC] pt-safe">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Brand mark + single-line wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('documentos')}
            className="inline-flex items-center gap-2 text-base sm:text-lg font-extrabold tracking-tight text-[#0A2E5C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0A2E5C] rounded-lg"
          >
            <AppLogo size={30} />
            <span>Papeles al Día</span>
          </button>

          {/* Zone 2: Clean single-line text nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Navegación principal">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'text-[#0A2E5C] border-[#0A2E5C]'
                      : 'text-[#526072] border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                  {item.alert && item.alert > 0 ? ` (${item.alert})` : ''}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Admin shortcut (if admin) and Install button */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAdminPanel(true)}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0A2E5C] hover:bg-[#F0F4F9] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                aria-label="Abrir panel de administrador"
                title="Panel Administrador"
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">Clientes</span>
              </button>
            )}
            <PWAInstallButton variant="icon" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12 space-y-5">
        {activeTab === 'documentos' && (
          <div className="lg:hidden">
            <PWAInstallButton variant="banner" />
          </div>
        )}
        {activeTab === 'documentos' && (
          <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-5 lg:gap-6 items-start">
            {/* Left column: Compact vehicle switcher */}
            <aside className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#E2E6EC] p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold text-[#0F172A]">Mis vehículos</h2>
                  <button
                    type="button"
                    onClick={() => setVehicleModal({ open: true, vehicle: null })}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#0A2E5C] hover:bg-[#F0F4F9] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Agregar</span>
                  </button>
                </div>

                {vehicles.length === 0 ? (
                  <p className="text-xs text-[#526072]">Aún no tienes vehículos guardados.</p>
                ) : (
                  <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-0.5 lg:pb-0">
                    {vehicles.map((v) => {
                      const active = v.id === activeVehicle?.id;
                      const worst = (['permiso', 'soap', 'prt'] as VehicleDocType[]).reduce<
                        'vencido' | 'por_vencer' | 'al_dia'
                      >((acc, dt) => {
                        const s = evaluateExpiry(v.docs[dt].expiryDate, settings.alertDays).status;
                        if (s === 'vencido') return 'vencido';
                        if (s === 'por_vencer' && acc !== 'vencido') return 'por_vencer';
                        return acc;
                      }, 'al_dia');

                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => handleSelectVehicle(v.id)}
                          className={`min-w-[168px] lg:min-w-0 lg:w-full text-left rounded-xl px-3.5 py-3 border transition-all shrink-0 ${
                            active
                              ? 'border-[#0A2E5C] bg-[#F0F4F9]'
                              : 'border-[#E2E6EC] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-plate text-sm font-bold text-[#0F172A]">
                              {v.patente}
                            </span>
                            {worst === 'vencido' && (
                              <span className="text-[11px] font-semibold text-[#B91C1C]">
                                Vencido
                              </span>
                            )}
                            {worst === 'por_vencer' && (
                              <span className="text-[11px] font-semibold text-[#B45309]">
                                Por vencer
                              </span>
                            )}
                            {worst === 'al_dia' && (
                              <span className="text-[11px] font-semibold text-[#047857]">
                                Al día
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-[#334155] truncate">
                            {v.brand} {v.model}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="hidden lg:block">
                <PWAInstallButton />
              </div>
            </aside>

            {/* Right column: Clean Document List with single Ver button per row */}
            <section className="space-y-4 min-w-0">
              {activeVehicle ? (() => {
                const docRows: Array<{
                  id: FiscalDocType;
                  title: string;
                  icon: React.ComponentType<{ className?: string }>;
                  info: ExpiryInfo;
                  dateLabel?: string;
                  hasPhoto: boolean;
                  photoNote?: string;
                }> = [
                  ...DOC_ORDER.map((docType) => {
                    const doc = activeVehicle.docs[docType];
                    const meta = DOC_META[docType];
                    const info = evaluateExpiry(doc.expiryDate, settings.alertDays, !meta.hasExpiry);
                    const hasPhoto =
                      docType === 'prt'
                        ? Boolean(doc.imageDataUrl && doc.backImageDataUrl)
                        : Boolean(doc.imageDataUrl);
                    const photoNote =
                      docType === 'prt'
                        ? !doc.imageDataUrl && !doc.backImageDataUrl
                          ? 'Sin fotos'
                          : !doc.imageDataUrl
                            ? 'Falta revisión'
                            : !doc.backImageDataUrl
                              ? 'Falta emisiones'
                              : undefined
                        : !doc.imageDataUrl
                          ? 'Sin foto'
                          : undefined;
                    const dateLabel = meta.hasExpiry
                      ? doc.expiryDate
                        ? formatDateCL(doc.expiryDate)
                        : undefined
                      : doc.issueDate
                        ? `Insc. ${formatDateCL(doc.issueDate)}`
                        : undefined;
                    return {
                      id: docType as FiscalDocType,
                      title: meta.title,
                      icon: DOC_ICONS[docType],
                      info,
                      dateLabel,
                      hasPhoto,
                      photoNote,
                    };
                  }),
                  {
                    id: 'licencia',
                    title: 'Licencia de Conducir',
                    icon: CreditCard,
                    info: evaluateExpiry(license.expiryDate, settings.alertDays, false),
                    dateLabel: license.expiryDate ? formatDateCL(license.expiryDate) : undefined,
                    hasPhoto: Boolean(license.frontImageDataUrl),
                    photoNote: !license.frontImageDataUrl ? 'Sin foto' : undefined,
                  },
                ];

                const expiredCount = docRows.filter((r) => r.info.status === 'vencido').length;
                const soonCount = docRows.filter((r) => r.info.status === 'por_vencer').length;
                const missingPhotosCount = docRows.filter((r) => !r.hasPhoto).length;
                const summaryParts: string[] = [];
                if (expiredCount > 0) {
                  summaryParts.push(expiredCount === 1 ? '1 vencido' : `${expiredCount} vencidos`);
                }
                if (soonCount > 0) {
                  summaryParts.push(soonCount === 1 ? '1 por vencer' : `${soonCount} por vencer`);
                }
                if (expiredCount === 0 && soonCount === 0) {
                  summaryParts.push('Todo al día');
                }
                if (missingPhotosCount > 0) {
                  summaryParts.push(
                    missingPhotosCount === 1 ? 'Falta 1 foto' : `Faltan ${missingPhotosCount} fotos`
                  );
                }

                return (
                  <div className="bg-white rounded-2xl border border-[#E2E6EC] overflow-hidden">
                    {/* Compact vehicle anchor header */}
                    <div className="px-4 sm:px-6 py-4 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ChileanPlate patente={activeVehicle.patente} size="sm" />
                        <div className="min-w-0">
                          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A] truncate leading-tight">
                            {activeVehicle.brand} {activeVehicle.model}
                          </h1>
                          <p className="mt-0.5 text-xs text-[#526072] truncate">
                            {activeVehicle.year}
                            {getPrtMonthForPatente(activeVehicle.patente)
                              ? ` · PRT: ${getPrtMonthForPatente(activeVehicle.patente)}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setVehicleModal({ open: true, vehicle: activeVehicle })}
                          className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                          aria-label="Editar datos del vehículo"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVehicleToDelete(activeVehicle)}
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[#FECACA] bg-white text-[#B91C1C] inline-flex items-center justify-center hover:bg-[#FEF2F2] transition-colors shrink-0"
                          aria-label="Eliminar vehículo"
                          title="Eliminar vehículo"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Quiet 1-line status summary */}
                    <div className="px-4 sm:px-6 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#334155]">
                        Documentos guardados
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          expiredCount > 0
                            ? 'text-[#B91C1C]'
                            : soonCount > 0
                              ? 'text-[#B45309]'
                              : 'text-[#047857]'
                        }`}
                      >
                        {summaryParts.join(' · ')}
                      </span>
                    </div>

                    {/* Unified clean list of 5 documents */}
                    <ul className="divide-y divide-[#E2E6EC]">
                      {docRows.map((row) => {
                        const Icon = row.icon;
                        const iconTone =
                          row.info.status === 'vencido'
                            ? 'bg-[#FEF2F2] text-[#B91C1C]'
                            : row.info.status === 'por_vencer'
                              ? 'bg-[#FFFBEB] text-[#B45309]'
                              : 'bg-[#F0F4F9] text-[#0A2E5C]';
                        return (
                          <li key={row.id}>
                            <div
                              className="px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                              onClick={() => openFiscalizacion(row.id)}
                            >
                              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}
                                >
                                  <Icon className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <h2 className="text-sm sm:text-base font-bold text-[#0F172A] truncate leading-snug">
                                    {row.title}
                                  </h2>
                                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <StatusIndicator info={row.info} />
                                    {row.dateLabel && (
                                      <>
                                        <span className="text-xs text-[#CBD5E1]" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="text-xs font-mono-plate text-[#526072] tabular-nums whitespace-nowrap">
                                          {row.dateLabel}
                                        </span>
                                      </>
                                    )}
                                    {row.photoNote && (
                                      <>
                                        <span className="text-xs text-[#CBD5E1]" aria-hidden="true">
                                          ·
                                        </span>
                                        <span className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                                          {row.photoNote}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFiscalizacion(row.id);
                                }}
                                className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#0D3B73] active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
                                aria-label={`Ver ${row.title}`}
                              >
                                <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Ver</span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })() : (
                <div className="bg-white rounded-2xl border border-[#E2E6EC] p-8 sm:p-10 text-center space-y-4">
                  <CarFront className="w-10 h-10 text-[#94A3B8] mx-auto" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      No tienes vehículos guardados
                    </h2>
                    <p className="text-sm text-[#526072]">
                      Agrega tu primer vehículo para guardar su Permiso de Circulación, SOAP, Revisión Técnica y Padrón en este celular.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVehicleModal({ open: true, vehicle: null })}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D3B73] transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Agregar vehículo</span>
                  </button>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'alertas' && (
          <div className="max-w-3xl mx-auto">
            <AlertsView
              vehicles={vehicles}
              license={license}
              alertDays={settings.alertDays}
              onChangeAlertDays={handleChangeAlertDays}
              onOpenVehicleDoc={(vehicleId, docType) =>
                setEditingDoc({ vehicleId, docType })
              }
              onOpenLicense={() => setEditingLicense(true)}
            />
          </div>
        )}

        {activeTab === 'licencia' && (
          <div className="max-w-3xl mx-auto">
            <LicenseView
              license={license}
              alertDays={settings.alertDays}
              onEdit={() => setEditingLicense(true)}
              onFiscalizar={() => openFiscalizacion('licencia')}
              onZoom={setZoomTarget}
            />
          </div>
        )}

        {activeTab === 'respaldo' && (
          <div className="max-w-3xl mx-auto">
            <SettingsView
              vehicles={vehicles}
              license={license}
              settings={settings}
              activation={activation}
              isAdmin={isAdmin}
              adminEmail={authUser?.email}
              onChangeAlertDays={handleChangeAlertDays}
              onImportBackup={handleImportBackup}
              onResetAll={handleResetAll}
              onOpenAdmin={() => setShowAdminPanel(true)}
              onAdminLogin={handleAdminLogin}
              onDeactivateLocal={handleDeactivateLocal}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar — thumb zone */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E6EC] pb-safe"
        aria-label="Navegación inferior"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#0A2E5C]' : 'text-[#64748B]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {item.alert && item.alert > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.alert}
                    </span>
                  ) : null}
                </div>
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Real offline connectivity toast (only when browser is offline) */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-40 inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sin conexión — usando copia local</span>
        </div>
      )}

      {/* Modals & Overlays */}
      {fiscalState.open && activeVehicle && (
        <FiscalizacionMode
          vehicles={vehicles}
          activeVehicle={activeVehicle}
          license={license}
          alertDays={settings.alertDays}
          initialDoc={fiscalState.doc}
          onSelectVehicle={handleSelectVehicle}
          onEditDoc={(doc) => {
            setFiscalState({ ...fiscalState, open: false });
            if (doc === 'licencia') {
              setEditingLicense(true);
            } else {
              setEditingDoc({ vehicleId: activeVehicle.id, docType: doc });
            }
          }}
          onClose={() => setFiscalState({ ...fiscalState, open: false })}
        />
      )}

      <QRZoomModal target={zoomTarget} onClose={() => setZoomTarget(null)} />

      {editingDoc && editingTargetVehicle && (
        <DocumentEditorModal
          mode="vehicle-doc"
          patente={editingTargetVehicle.patente}
          vehicle={editingTargetVehicle}
          doc={editingTargetVehicle.docs[editingDoc.docType]}
          onSave={(updated) => handleSaveDoc(editingTargetVehicle.id, updated)}
          onClose={() => setEditingDoc(null)}
        />
      )}

      {editingLicense && (
        <DocumentEditorModal
          mode="license"
          license={license}
          onSave={handleSaveLicense}
          onClose={() => setEditingLicense(false)}
        />
      )}

      {vehicleModal.open && (
        <VehicleModal
          vehicle={vehicleModal.vehicle}
          canDelete={true}
          onSave={handleSaveVehicle}
          onDelete={handleDeleteVehicle}
          onClose={() => setVehicleModal({ open: false, vehicle: null })}
        />
      )}

      {vehicleToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => !deletingVehicle && setVehicleToDelete(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-vehicle-title"
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 pb-safe shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="delete-vehicle-title"
                  className="text-base sm:text-lg font-bold text-[#0F172A] leading-snug"
                >
                  ¿Estás seguro de eliminar el vehículo{' '}
                  <span className="font-mono-plate">{vehicleToDelete.patente}</span>?
                </h2>
                <p className="mt-1 text-sm text-[#526072]">
                  {vehicleToDelete.brand} {vehicleToDelete.model} ({vehicleToDelete.year}). Se eliminarán de este celular todos sus documentos y fotos (Permiso, SOAP, Revisión Técnica y Padrón). Tu Licencia de Conducir se conservará.
                </p>
              </div>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                disabled={deletingVehicle}
                onClick={() => setVehicleToDelete(null)}
                className="flex-1 min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingVehicle}
                onClick={async () => {
                  setDeletingVehicle(true);
                  try {
                    await handleDeleteVehicle(vehicleToDelete.id);
                    setVehicleToDelete(null);
                  } finally {
                    setDeletingVehicle(false);
                  }
                }}
                className="flex-1 min-h-[48px] rounded-xl bg-[#B91C1C] text-sm font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors"
              >
                {deletingVehicle ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
