import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Bell,
  CarFront,
  CreditCard,
  Edit3,
  FileCheck2,
  FolderOpen,
  HardDrive,
  Maximize2,
  Plus,
  QrCode,
  Shield,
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
import { DocumentQR } from './components/DocumentQR';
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
import { isOfficialUrl } from './lib/qr';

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

          {/* Zone 3: Admin shortcut (if admin), Install icon, and primary action */}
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
            <button
              type="button"
              onClick={() => openFiscalizacion('permiso')}
              disabled={!activeVehicle}
              className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-[#0A2E5C] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D3B73] active:scale-[0.98] disabled:opacity-40 transition-all whitespace-nowrap shrink-0"
            >
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Fiscalizar</span>
            </button>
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
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
            {/* Left column: Vehicle Garage & Active Summary */}
            <aside className="space-y-4">
              <div className="bg-white rounded-2xl border border-[#E2E6EC] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-bold text-[#0F172A]">Mis vehículos</h2>
                  <button
                    type="button"
                    onClick={() => setVehicleModal({ open: true, vehicle: null })}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#0A2E5C] hover:bg-[#F0F4F9] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>

                {vehicles.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] p-5 text-center space-y-3">
                    <p className="text-sm text-[#526072]">No tienes vehículos guardados.</p>
                    <button
                      type="button"
                      onClick={() => setVehicleModal({ open: true, vehicle: null })}
                      className="min-h-[44px] px-4 rounded-xl bg-[#0A2E5C] text-white text-xs font-semibold"
                    >
                      Agregar primer vehículo
                    </button>
                  </div>
                ) : (
                  <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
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
                          className={`min-w-[210px] lg:min-w-0 lg:w-full text-left rounded-xl p-3.5 border transition-all shrink-0 ${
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
                          <p className="mt-1 text-sm font-semibold text-[#0F172A] truncate">
                            {v.brand} {v.model}
                          </p>
                          <p className="text-xs text-[#526072] truncate">
                            {v.year}
                            {v.alias ? ` · ${v.alias}` : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact install prompt in sidebar on desktop if eligible */}
              <div className="hidden lg:block">
                <PWAInstallButton />
              </div>
            </aside>

            {/* Right column: Active Vehicle Hero + 4 Vehicle Documents + License shortcut */}
            <section className="space-y-5 min-w-0">
              {activeVehicle && (
                <>
                  {/* Active vehicle overview card */}
                  <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0">
                        <ChileanPlate patente={activeVehicle.patente} size="md" />
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] leading-tight">
                          {activeVehicle.brand} {activeVehicle.model}
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#526072]">
                          <span>{activeVehicle.year}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeVehicle.category}</span>
                          {activeVehicle.color && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{activeVehicle.color}</span>
                            </>
                          )}
                          {activeVehicle.commune && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{activeVehicle.commune}</span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B]">
                          Propietario: {activeVehicle.ownerName}
                          {activeVehicle.ownerRut ? ` · ${activeVehicle.ownerRut}` : ''}
                          {getPrtMonthForPatente(activeVehicle.patente)
                            ? ` · PRT habitual: ${getPrtMonthForPatente(activeVehicle.patente)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setVehicleModal({ open: true, vehicle: activeVehicle })}
                          className="min-h-[44px] px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                        >
                          <Edit3 className="w-4 h-4" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVehicleToDelete(activeVehicle)}
                          className="min-h-[44px] px-3.5 rounded-xl border border-[#FECACA] bg-white text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5 hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 4 Vehicle Documents Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {DOC_ORDER.map((docType) => {
                      const doc = activeVehicle.docs[docType];
                      const meta = DOC_META[docType];
                      const Icon = DOC_ICONS[docType];
                      const info = evaluateExpiry(doc.expiryDate, settings.alertDays, !meta.hasExpiry);

                      return (
                        <article
                          key={docType}
                          className="bg-white rounded-2xl border border-[#E2E6EC] p-5 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] transition-colors"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-[#0A2E5C]">
                                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <h3 className="text-base font-bold text-[#0F172A] truncate">
                                    {meta.title}
                                  </h3>
                                </div>
                                <div className="mt-1.5">
                                  <StatusIndicator info={info} />
                                </div>
                              </div>

                              {isOfficialUrl(doc.qrValue) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomTarget({
                                      mode: 'qr',
                                      title: meta.title,
                                      subtitle: `${activeVehicle.patente} · ${doc.folio || meta.shortTitle}`,
                                      qrValue: doc.qrValue,
                                    })
                                  }
                                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] text-[#0A2E5C] hover:border-[#0A2E5C] transition-colors shrink-0"
                                  aria-label={`Ver QR oficial de ${meta.title}`}
                                >
                                  <QrCode className="w-5 h-5" />
                                </button>
                              )}
                            </div>

                            <dl className="divide-y divide-[#F1F5F9] text-sm">
                              <div className="py-2 flex justify-between gap-3">
                                <dt className="text-[#526072] shrink-0">{meta.issuerLabel}</dt>
                                <dd className="font-medium text-[#0F172A] text-right truncate">
                                  {doc.issuer || 'Sin registrar'}
                                </dd>
                              </div>
                              <div className="py-2 flex justify-between gap-3">
                                <dt className="text-[#526072] shrink-0">{meta.folioLabel}</dt>
                                <dd className="font-mono-plate font-medium text-[#0F172A] text-right truncate tabular-nums">
                                  {doc.folio || '—'}
                                </dd>
                              </div>
                              {docType === 'prt' && (
                                <div className="py-2 flex justify-between gap-3">
                                  <dt className="text-[#526072] shrink-0">
                                    Cert. Emisiones
                                  </dt>
                                  <dd className="font-mono-plate font-medium text-[#0F172A] text-right truncate tabular-nums">
                                    {doc.secondaryFolio || '—'}
                                  </dd>
                                </div>
                              )}
                              <div className="py-2 flex justify-between gap-3">
                                <dt className="text-[#526072] shrink-0">
                                  {meta.hasExpiry ? 'Vence' : 'Inscripción'}
                                </dt>
                                <dd className="font-mono-plate font-semibold text-[#0F172A] text-right tabular-nums">
                                  {meta.hasExpiry
                                    ? formatDateCL(doc.expiryDate)
                                    : formatDateCL(doc.issueDate)}
                                </dd>
                              </div>
                            </dl>

                            {docType === 'prt' ? (
                              <div className="space-y-2">
                                <p className="text-[11px] font-medium text-[#526072]">
                                  Incluye 2 certificados: Revisión Técnica y Emisiones Contaminantes
                                </p>
                                {(doc.imageDataUrl || doc.backImageDataUrl) && (
                                  <div className="grid grid-cols-2 gap-2">
                                    {doc.imageDataUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setZoomTarget({
                                            mode: 'image',
                                            title: 'Certificado de Revisión Técnica',
                                            subtitle: `${activeVehicle.patente} · ${doc.folio || 'PRT'}`,
                                            imageUrl: doc.imageDataUrl,
                                          })
                                        }
                                        className="relative rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#F8FAFC]"
                                      >
                                        <img
                                          src={doc.imageDataUrl}
                                          alt="Certificado de Revisión Técnica"
                                          className="w-full h-24 object-cover"
                                        />
                                        <span className="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded bg-[#0F172A]/80 text-white text-[10px] font-semibold truncate text-center">
                                          Revisión
                                        </span>
                                      </button>
                                    )}
                                    {doc.backImageDataUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setZoomTarget({
                                            mode: 'image',
                                            title: 'Certificado de Emisiones Contaminantes',
                                            subtitle: `${activeVehicle.patente} · ${doc.secondaryFolio || 'Gases'}`,
                                            imageUrl: doc.backImageDataUrl,
                                          })
                                        }
                                        className="relative rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#F8FAFC]"
                                      >
                                        <img
                                          src={doc.backImageDataUrl}
                                          alt="Certificado de Emisiones Contaminantes"
                                          className="w-full h-24 object-cover"
                                        />
                                        <span className="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-0.5 rounded bg-[#0F172A]/80 text-white text-[10px] font-semibold truncate text-center">
                                          Emisiones
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            ) : (
                              doc.imageDataUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setZoomTarget({
                                      mode: 'image',
                                      title: meta.title,
                                      subtitle: activeVehicle.patente,
                                      imageUrl: doc.imageDataUrl,
                                    })
                                  }
                                  className="w-full relative rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#F8FAFC]"
                                >
                                  <img
                                    src={doc.imageDataUrl}
                                    alt={meta.title}
                                    className="w-full h-28 object-cover"
                                  />
                                  <span className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-[#0F172A]/80 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                                    <Maximize2 className="w-3 h-3" />
                                    Ver foto
                                  </span>
                                </button>
                              )
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#F1F5F9]">
                            <button
                              type="button"
                              onClick={() => openFiscalizacion(docType)}
                              className="min-h-[42px] px-3 rounded-xl bg-[#F0F4F9] text-xs font-semibold text-[#0A2E5C] inline-flex items-center justify-center gap-1.5 hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>Mostrar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingDoc({ vehicleId: activeVehicle.id, docType })
                              }
                              className="min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5 hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar / Cambiar</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Shared Driver License quick strip */}
                  <div className="bg-white rounded-2xl border border-[#E2E6EC] p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      {license.frontImageDataUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomTarget({
                              mode: 'image',
                              title: 'Licencia de Conducir (Frontal)',
                              subtitle: `${license.rut} · ${license.classes}`,
                              imageUrl: license.frontImageDataUrl,
                            })
                          }
                          className="w-20 h-14 rounded-xl overflow-hidden border border-[#E2E6EC] bg-[#F8FAFC] shrink-0"
                          aria-label="Ampliar foto frontal de licencia"
                        >
                          <img
                            src={license.frontImageDataUrl}
                            alt="Licencia frontal"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : isOfficialUrl(license.qrValue) ? (
                        <DocumentQR
                          value={license.qrValue}
                          size={68}
                          onZoom={() =>
                            setZoomTarget({
                              mode: 'qr',
                              title: 'Licencia de Conducir',
                              subtitle: `${license.rut} · ${license.classes}`,
                              qrValue: license.qrValue,
                            })
                          }
                          className="p-2 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#F0F4F9] text-[#0A2E5C] flex items-center justify-center shrink-0">
                          <CreditCard className="w-6 h-6" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0F172A]">
                          Licencia de Conducir
                        </h3>
                        <p className="text-xs text-[#526072] truncate">
                          {license.holderName} · {license.classes} · Control{' '}
                          <span className="font-mono-plate tabular-nums">
                            {formatDateCL(license.expiryDate)}
                          </span>
                        </p>
                        <div className="mt-1.5">
                          <StatusIndicator
                            info={evaluateExpiry(license.expiryDate, settings.alertDays)}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('licencia')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
                    >
                      Ver respaldo
                    </button>
                  </div>
                </>
              )}
              {!activeVehicle && (
                <div className="bg-white rounded-2xl border border-[#E2E6EC] p-8 sm:p-10 text-center space-y-4">
                  <CarFront className="w-10 h-10 text-[#94A3B8] mx-auto" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      No tienes vehículos guardados
                    </h2>
                    <p className="text-sm text-[#526072]">
                      Agrega tu primer vehículo para guardar su Permiso de Circulación, SOAP, Revisión Técnica y Padrón en este dispositivo.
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
