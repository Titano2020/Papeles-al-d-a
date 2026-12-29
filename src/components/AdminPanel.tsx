import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  KeyRound,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AppLogo } from './AppLogo';
import {
  ActivationStatus,
  AdminLicenseItem,
  buildWhatsAppInvite,
  CLIENT_CONTACT_MAX_LENGTH,
  CLIENT_NAME_MAX_LENGTH,
  CLIENT_NOTES_MAX_LENGTH,
  createClientLicenseBatch,
  deleteLicensePair,
  formatClp,
  loadAdminLicenses,
  updateActivationStatus,
  updateClientRecord,
} from '../lib/licensing';

interface AdminPanelProps {
  user: User;
  onBackToApp: () => void;
  onSignOut: () => Promise<void>;
}

type StatusFilter = 'all' | ActivationStatus;

interface EditorState {
  mode: 'create' | 'edit';
  item?: AdminLicenseItem;
  clientName: string;
  clientContact: string;
  priceClp: string;
  notes: string;
}

function formatShortDate(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getAppShareUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  onBackToApp,
  onSignOut,
}) => {
  const [items, setItems] = useState<AdminLicenseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [savingEditor, setSavingEditor] = useState(false);
  const [newlyCreated, setNewlyCreated] = useState<AdminLicenseItem | null>(null);

  const shareUrl = useMemo(() => getAppShareUrl(), []);

  const fetchLicenses = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const list = await loadAdminLicenses();
      setItems(list);
    } catch {
      setFeedback({ type: 'err', text: 'No pudimos cargar la lista de clientes. Intenta actualizar.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchLicenses(false);
  }, [fetchLicenses]);

  const copyText = async (text: string, key: string, toast?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (toast) setFeedback({ type: 'ok', text: toast });
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo copiar automáticamente. Selecciona el código manualmente.' });
    }
  };

  const stats = useMemo(() => {
    let available = 0;
    let redeemed = 0;
    let revoked = 0;
    let revenue = 0;
    for (const it of items) {
      if (it.status === 'available') available += 1;
      else if (it.status === 'redeemed') redeemed += 1;
      else revoked += 1;
      if (it.status !== 'revoked') {
        revenue += it.priceClp;
      }
    }
    return { total: items.length, available, redeemed, revoked, revenue };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filter !== 'all' && it.status !== filter) return false;
      if (!q) return true;
      return (
        it.code.toLowerCase().includes(q) ||
        it.clientName.toLowerCase().includes(q) ||
        it.clientContact.toLowerCase().includes(q) ||
        it.deviceLabel.toLowerCase().includes(q) ||
        it.notes.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const openCreate = () => {
    setFeedback(null);
    setEditor({
      mode: 'create',
      clientName: '',
      clientContact: '',
      priceClp: '5000',
      notes: '',
    });
  };

  const openEdit = (item: AdminLicenseItem) => {
    setFeedback(null);
    setEditor({
      mode: 'edit',
      item,
      clientName: item.clientName,
      clientContact: item.clientContact,
      priceClp: item.priceClp > 0 ? String(item.priceClp) : '',
      notes: item.notes,
    });
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor || savingEditor) return;
    setSavingEditor(true);
    setFeedback(null);
    const parsedPrice = Number(editor.priceClp.replace(/[^0-9]/g, '')) || 0;

    try {
      if (editor.mode === 'create') {
        const created = await createClientLicenseBatch({
          clientName: editor.clientName,
          clientContact: editor.clientContact,
          priceClp: parsedPrice,
          notes: editor.notes,
        });
        setItems((prev) => [created, ...prev]);
        setEditor(null);
        setNewlyCreated(created);
      } else if (editor.item) {
        const code = editor.item.code;
        await updateClientRecord(code, {
          clientName: editor.clientName,
          clientContact: editor.clientContact,
          priceClp: parsedPrice,
          notes: editor.notes,
        });
        setItems((prev) =>
          prev.map((it) =>
            it.code === code
              ? {
                  ...it,
                  clientName: editor.clientName.trim(),
                  clientContact: editor.clientContact.trim(),
                  priceClp: parsedPrice,
                  notes: editor.notes.trim(),
                  updatedAtMs: Date.now(),
                }
              : it
          )
        );
        setEditor(null);
        setFeedback({ type: 'ok', text: `Datos del cliente ${code} actualizados.` });
      }
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo guardar. Verifica tu conexión y vuelve a intentar.' });
    } finally {
      setSavingEditor(false);
    }
  };

  const handleStatusChange = async (item: AdminLicenseItem, nextStatus: ActivationStatus) => {
    if (busyCode) return;
    setBusyCode(item.code);
    setFeedback(null);
    try {
      await updateActivationStatus(item.code, nextStatus);
      setItems((prev) =>
        prev.map((it) =>
          it.code === item.code
            ? {
                ...it,
                status: nextStatus,
                deviceLabel: nextStatus === 'available' ? '' : it.deviceLabel,
                redeemedAtMs: nextStatus === 'available' ? null : it.redeemedAtMs,
                updatedAtMs: Date.now(),
              }
            : it
        )
      );
      const label =
        nextStatus === 'available'
          ? `Código ${item.code} liberado para usarse en un nuevo celular.`
          : nextStatus === 'revoked'
            ? `Código ${item.code} desactivado.`
            : `Código ${item.code} marcado como activado.`;
      setFeedback({ type: 'ok', text: label });
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo actualizar el estado del código.' });
    } finally {
      setBusyCode(null);
    }
  };

  const handleDelete = async (code: string) => {
    if (busyCode) return;
    setBusyCode(code);
    setFeedback(null);
    try {
      await deleteLicensePair(code);
      setItems((prev) => prev.filter((it) => it.code !== code));
      setConfirmDelete(null);
      setFeedback({ type: 'ok', text: `Registro ${code} eliminado.` });
    } catch {
      setFeedback({ type: 'err', text: 'No se pudo eliminar el registro.' });
    } finally {
      setBusyCode(null);
    }
  };

  const scrollOnFocus = (e: React.FocusEvent<HTMLFormElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F4F5F7] text-[#0F172A] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E6EC] pt-safe">
        <div className="max-w-5xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AppLogo size={30} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-extrabold tracking-tight text-[#0A2E5C] truncate">
                Panel Administrador
              </p>
              <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Ir a la app</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-[#E2E6EC] bg-white text-[#526072] hover:text-[#B91C1C] hover:border-[#FECACA] inline-flex items-center justify-center transition-colors"
              aria-label="Cerrar sesión de administrador"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-12 space-y-5">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium border flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{feedback.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="p-1 opacity-70 hover:opacity-100"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* KPI summary strip */}
        <section className="bg-white rounded-2xl border border-[#E2E6EC] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A]">
                Control de clientes y códigos
              </h1>
              <p className="text-xs sm:text-sm text-[#526072]">
                Cada cliente recibe un código único. Sus documentos y fotos nunca salen de su celular.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[46px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D3B73] active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Nuevo cliente</span>
            </button>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#E2E6EC] pt-4">
            <div>
              <dt className="text-xs text-[#526072]">Total códigos</dt>
              <dd className="mt-0.5 text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {stats.total}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#526072]">Activados</dt>
              <dd className="mt-0.5 text-2xl font-extrabold text-[#047857] tabular-nums">
                {stats.redeemed}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#526072]">Disponibles</dt>
              <dd className="mt-0.5 text-2xl font-extrabold text-[#0A2E5C] tabular-nums">
                {stats.available}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#526072]">Total ventas</dt>
              <dd className="mt-0.5 text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {formatClp(stats.revenue)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Search & Filter bar */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, código o WhatsApp..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#CBD5E1] bg-white text-base sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>

            <button
              type="button"
              onClick={() => void fetchLicenses(true)}
              disabled={refreshing}
              className="min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Actualizar</span>
            </button>
          </div>

          <div className="flex items-center gap-5 border-b border-[#E2E6EC] overflow-x-auto">
            {(
              [
                { id: 'all', label: `Todos (${stats.total})` },
                { id: 'available', label: `Disponibles (${stats.available})` },
                { id: 'redeemed', label: `Activados (${stats.redeemed})` },
                { id: 'revoked', label: `Desactivados (${stats.revoked})` },
              ] as Array<{ id: StatusFilter; label: string }>
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors tabular-nums ${
                    active
                      ? 'text-[#0A2E5C] border-[#0A2E5C]'
                      : 'text-[#64748B] border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Client list */}
        <section className="space-y-3">
          {loading ? (
            <div className="bg-white rounded-2xl border border-[#E2E6EC] p-10 text-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#0A2E5C] mx-auto" />
              <p className="text-sm text-[#526072]">Cargando registros de clientes...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-[#CBD5E1] p-10 text-center space-y-3">
              <KeyRound className="w-8 h-8 text-[#94A3B8] mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-base font-bold text-[#0F172A]">
                  {items.length === 0
                    ? 'Aún no has creado códigos'
                    : 'No hay resultados para ese filtro'}
                </p>
                <p className="text-sm text-[#526072]">
                  {items.length === 0
                    ? 'Crea tu primer código para enviarlo por WhatsApp a un comprador.'
                    : 'Prueba cambiando la búsqueda o seleccionando otra pestaña.'}
                </p>
              </div>
              {items.length === 0 && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="min-h-[46px] px-5 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#0D3B73]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear primer código</span>
                </button>
              )}
            </div>
          ) : (
            filtered.map((item) => {
              const isBusy = busyCode === item.code;
              const isDeleting = confirmDelete === item.code;
              return (
                <article
                  key={item.code}
                  className="bg-white rounded-2xl border border-[#E2E6EC] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-mono-plate text-base sm:text-lg font-extrabold text-[#0A2E5C] tracking-wide">
                          {item.code}
                        </span>
                        {item.status === 'available' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A2E5C]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Disponible
                          </span>
                        )}
                        {item.status === 'redeemed' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857]">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Activado
                          </span>
                        )}
                        {item.status === 'revoked' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C]">
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            Desactivado
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#0F172A] truncate">
                        {item.clientName || 'Sin nombre asignado'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#526072]">
                        {item.clientContact && <span>{item.clientContact}</span>}
                        {item.priceClp > 0 && (
                          <span className="font-mono-plate font-semibold text-[#0F172A] tabular-nums">
                            {formatClp(item.priceClp)}
                          </span>
                        )}
                        <span>Creado: {formatShortDate(item.createdAtMs)}</span>
                        {item.redeemedAtMs && (
                          <span>
                            Activado: {formatShortDate(item.redeemedAtMs)}
                            {item.deviceLabel ? ` (${item.deviceLabel})` : ''}
                          </span>
                        )}
                      </div>
                      {item.notes && (
                        <p className="text-xs text-[#64748B] pt-0.5">{item.notes}</p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void copyText(item.code, `code-${item.code}`, `Código ${item.code} copiado.`)
                      }
                      className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F1F5F9] shrink-0"
                    >
                      {copiedKey === `code-${item.code}` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#047857]" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Actions row */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          buildWhatsAppInvite(item, shareUrl),
                          `wa-${item.code}`,
                          `Mensaje para WhatsApp copiado (${item.code}).`
                        )
                      }
                      className="min-h-[40px] px-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#065F46] inline-flex items-center gap-1.5 hover:bg-[#D1FAE5]"
                    >
                      {copiedKey === `wa-${item.code}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === `wa-${item.code}` ? 'Mensaje copiado' : 'Copiar WhatsApp'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5 hover:bg-[#F8FAFC]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>

                    {item.status === 'redeemed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(item, 'available')}
                        className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0A2E5C] inline-flex items-center gap-1.5 hover:bg-[#F0F4F9] disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Liberar código</span>
                      </button>
                    )}

                    {item.status !== 'revoked' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(item, 'revoked')}
                        className="min-h-[40px] px-3 rounded-xl border border-[#FECACA] bg-white text-xs font-semibold text-[#B91C1C] inline-flex items-center gap-1.5 hover:bg-[#FEF2F2] disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Desactivar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(item, 'available')}
                        className="min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#047857] inline-flex items-center gap-1.5 hover:bg-[#ECFDF5] disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reactivar</span>
                      </button>
                    )}

                    {!isDeleting ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDelete(item.code)}
                        className="min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] inline-flex items-center gap-1 ml-auto"
                        aria-label={`Eliminar ${item.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Eliminar</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 ml-auto">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="min-h-[38px] px-2.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item.code)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B]"
                        >
                          {isBusy ? 'Borrando...' : 'Confirmar'}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>

        <p className="text-xs text-[#64748B] leading-relaxed pt-2">
          Consejo: si un cliente cambia de celular, usa <strong>Liberar código</strong> para que pueda activar el mismo código en su nuevo teléfono. Antes de distribuir la app a gran escala, revisa las reglas de seguridad en Firebase Console.
        </p>
      </main>

      {/* Create / Edit Client Sheet (full-screen on mobile) */}
      {editor && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEditor}
            onFocusCapture={scrollOnFocus}
            className="w-full h-full sm:h-auto sm:max-h-[90dvh] sm:max-w-lg bg-white sm:rounded-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E2E6EC] shrink-0 pt-safe">
              <button
                type="button"
                onClick={() => !savingEditor && setEditor(null)}
                className="min-h-[40px] px-2 rounded-lg text-sm font-medium text-[#526072] hover:bg-[#F1F5F9]"
              >
                Cancelar
              </button>
              <h2 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">
                {editor.mode === 'create'
                  ? 'Nuevo código de cliente'
                  : `Editar ${editor.item?.code ?? ''}`}
              </h2>
              <button
                type="submit"
                disabled={savingEditor}
                className="min-h-[40px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold hover:bg-[#0D3B73] disabled:opacity-50"
              >
                {savingEditor ? 'Guardando...' : editor.mode === 'create' ? 'Generar' : 'Guardar'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-24 sm:pb-6">
              {editor.mode === 'create' && (
                <p className="text-xs text-[#526072] bg-[#F0F4F9] rounded-xl p-3">
                  Se generará automáticamente un código único (ej. <strong>PAD-XXXX-YYYY</strong>) que podrás copiar y enviar por WhatsApp.
                </p>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#0F172A]">
                  Nombre del cliente
                </label>
                <input
                  type="text"
                  maxLength={CLIENT_NAME_MAX_LENGTH}
                  value={editor.clientName}
                  onChange={(e) => setEditor({ ...editor, clientName: e.target.value })}
                  placeholder="Ej. Juan Pérez"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#0F172A]">
                  WhatsApp o correo (solo visible para ti)
                </label>
                <input
                  type="text"
                  maxLength={CLIENT_CONTACT_MAX_LENGTH}
                  value={editor.clientContact}
                  onChange={(e) => setEditor({ ...editor, clientContact: e.target.value })}
                  placeholder="Ej. +56 9 1234 5678 o correo"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#0F172A]">
                  Valor de venta (CLP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={editor.priceClp}
                  onChange={(e) =>
                    setEditor({
                      ...editor,
                      priceClp: e.target.value.replace(/[^0-9]/g, '').slice(0, 7),
                    })
                  }
                  placeholder="Ej. 5000"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm font-mono-plate text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-[#0F172A]">
                  Notas internas (opcional)
                </label>
                <textarea
                  rows={3}
                  maxLength={CLIENT_NOTES_MAX_LENGTH}
                  value={editor.notes}
                  onChange={(e) => setEditor({ ...editor, notes: e.target.value })}
                  placeholder="Ej. Pagó por transferencia, enviado por WhatsApp."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C] resize-none"
                />
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Newly created code ready-to-share modal */}
      {newlyCreated && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 pb-safe space-y-4 shadow-xl">
            <div className="w-10 h-1.5 bg-[#CBD5E1] rounded-full mx-auto sm:hidden" />
            <div className="text-center space-y-1">
              <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">¡Código creado!</h2>
              <p className="text-sm text-[#526072]">
                {newlyCreated.clientName
                  ? `Listo para enviar a ${newlyCreated.clientName}.`
                  : 'Listo para enviar a tu comprador.'}
              </p>
            </div>

            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center">
              <p className="font-mono-plate text-2xl font-extrabold tracking-widest text-[#0A2E5C]">
                {newlyCreated.code}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    buildWhatsAppInvite(newlyCreated, shareUrl),
                    'new-wa',
                    'Mensaje completo para WhatsApp copiado.'
                  )
                }
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#065F46]"
              >
                {copiedKey === 'new-wa' ? <Check className="w-4 h-4" /> : <MessageSquare className="w-4 h-4" />}
                <span>
                  {copiedKey === 'new-wa' ? 'Mensaje copiado' : 'Copiar mensaje para WhatsApp'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void copyText(newlyCreated.code, 'new-code', `Código ${newlyCreated.code} copiado.`)
                }
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] inline-flex items-center justify-center gap-2 hover:bg-[#F8FAFC]"
              >
                {copiedKey === 'new-code' ? <Check className="w-4 h-4 text-[#047857]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedKey === 'new-code' ? 'Código copiado' : 'Copiar solo el código'}</span>
              </button>

              <button
                type="button"
                onClick={() => setNewlyCreated(null)}
                className="w-full min-h-[42px] text-sm font-medium text-[#526072] hover:text-[#0F172A]"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
