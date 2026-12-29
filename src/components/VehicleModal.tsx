import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Vehicle, VehicleCategory } from '../types';
import { normalizePatente } from '../lib/dates';
import { createEmptyVehicleDocs } from '../lib/db';
import { ChileanPlate } from './ChileanPlate';

interface VehicleModalProps {
  vehicle?: Vehicle | null;
  canDelete?: boolean;
  onSave: (vehicle: Vehicle) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: VehicleCategory[] = ['Auto', 'SUV', 'Camioneta', 'Furgón', 'Moto'];

export const VehicleModal: React.FC<VehicleModalProps> = ({
  vehicle,
  canDelete = true,
  onSave,
  onDelete,
  onClose,
}) => {
  const isEditing = Boolean(vehicle);
  const [patente, setPatente] = useState(vehicle?.patente || '');
  const [alias, setAlias] = useState(vehicle?.alias || '');
  const [brand, setBrand] = useState(vehicle?.brand || '');
  const [model, setModel] = useState(vehicle?.model || '');
  const [year, setYear] = useState(String(vehicle?.year || new Date().getFullYear()));
  const [color, setColor] = useState(vehicle?.color || '');
  const [category, setCategory] = useState<VehicleCategory>(vehicle?.category || 'Auto');
  const [ownerName, setOwnerName] = useState(vehicle?.ownerName || '');
  const [ownerRut, setOwnerRut] = useState(vehicle?.ownerRut || '');
  const [commune, setCommune] = useState(vehicle?.commune || '');
  const [vin, setVin] = useState(vehicle?.vin || '');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPatente = normalizePatente(patente);
    if (cleanPatente.length < 5) {
      setError('Ingresa una patente válida de 5 o 6 caracteres (ej: KPTL48).');
      return;
    }
    if (!brand.trim() || !model.trim()) {
      setError('Ingresa la marca y el modelo del vehículo.');
      return;
    }

    setSaving(true);
    setError(null);
    const now = new Date().toISOString();
    const parsedYear = Number(year);

    const payload: Vehicle = vehicle
      ? {
          ...vehicle,
          patente: cleanPatente,
          alias: alias.trim(),
          brand: brand.trim(),
          model: model.trim(),
          year: Number.isFinite(parsedYear) && parsedYear > 1950 ? parsedYear : new Date().getFullYear(),
          color: color.trim(),
          category,
          ownerName: ownerName.trim() || 'Propietario',
          ownerRut: ownerRut.trim(),
          commune: commune.trim(),
          vin: vin.trim().toUpperCase(),
          updatedAt: now,
        }
      : {
          id: `veh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          patente: cleanPatente,
          alias: alias.trim(),
          brand: brand.trim(),
          model: model.trim(),
          year: Number.isFinite(parsedYear) && parsedYear > 1950 ? parsedYear : new Date().getFullYear(),
          color: color.trim(),
          category,
          ownerName: ownerName.trim() || 'Propietario',
          ownerRut: ownerRut.trim(),
          commune: commune.trim(),
          vin: vin.trim().toUpperCase(),
          docs: createEmptyVehicleDocs(cleanPatente, commune.trim(), vin.trim().toUpperCase()),
          createdAt: now,
          updatedAt: now,
        };

    try {
      await onSave(payload);
      onClose();
    } catch {
      setError('No se pudo guardar el vehículo localmente.');
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!vehicle || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(vehicle.id);
      onClose();
    } catch {
      setError('No se pudo eliminar el vehículo.');
      setSaving(false);
    }
  };

  const handleFocusCapture = (e: React.FocusEvent<HTMLFormElement>) => {
    const target = e.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    ) {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 220);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-white sm:bg-black/50 sm:backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full h-full sm:h-auto sm:max-w-lg sm:max-h-[90dvh] flex flex-col bg-white sm:rounded-2xl sm:shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-3.5 border-b border-[#E2E6EC] bg-white pt-safe shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-[#526072] hover:bg-[#F1F5F9] shrink-0"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-[#0F172A] truncate">
              {isEditing ? 'Editar vehículo' : 'Agregar vehículo'}
            </h2>
          </div>

          <button
            type="submit"
            form="vehicle-form"
            disabled={saving}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>

        <form
          id="vehicle-form"
          onSubmit={handleSubmit}
          onFocusCapture={handleFocusCapture}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-5 space-y-3.5 sm:space-y-5 pb-36 sm:pb-6"
        >
          {error && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Compact side-by-side Chilean Plate row */}
          <div className="flex items-end justify-between gap-3 bg-[#F8FAFC] border border-[#E2E6EC] rounded-xl p-2.5 sm:p-3.5">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Patente (PPU)
              </label>
              <input
                type="text"
                enterKeyHint="next"
                autoCapitalize="characters"
                value={patente}
                onChange={(e) => setPatente(normalizePatente(e.target.value))}
                maxLength={6}
                placeholder="Ej: KPTL48"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#CBD5E1] bg-white font-mono-plate text-base font-bold tracking-wider uppercase text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div className="pb-1 shrink-0">
              <ChileanPlate patente={patente || 'ABCD12'} size="sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Marca</label>
              <input
                type="text"
                enterKeyHint="next"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ej: Toyota"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Modelo</label>
              <input
                type="text"
                enterKeyHint="next"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Ej: Corolla Cross"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Año</label>
              <input
                type="number"
                inputMode="numeric"
                enterKeyHint="next"
                min={1950}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Categoría</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#CBD5E1] bg-white text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Color</label>
              <input
                type="text"
                enterKeyHint="next"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ej: Blanco"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Alias (opcional)
              </label>
              <input
                type="text"
                enterKeyHint="next"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                placeholder="Ej: Auto familiar"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Propietario
              </label>
              <input
                type="text"
                enterKeyHint="next"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Nombre completo"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                RUT propietario
              </label>
              <input
                type="text"
                enterKeyHint="next"
                value={ownerRut}
                onChange={(e) => setOwnerRut(e.target.value)}
                placeholder="12.345.678-9"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">Comuna</label>
              <input
                type="text"
                enterKeyHint="next"
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                placeholder="Ej: Las Condes"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] text-base sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                VIN / Chasis (opcional)
              </label>
              <input
                type="text"
                enterKeyHint="done"
                autoCapitalize="characters"
                value={vin}
                onChange={(e) => setVin(e.target.value.toUpperCase())}
                placeholder="17 caracteres"
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-[#CBD5E1] font-mono-plate text-base sm:text-xs uppercase text-[#0F172A] focus:outline-none focus:border-[#0A2E5C]"
              />
            </div>
          </div>

          {isEditing && canDelete && onDelete && (
            <div className="pt-3 border-t border-[#E2E6EC]">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar este vehículo y sus documentos</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3">
                  <span className="text-xs font-semibold text-[#991B1B]">
                    ¿Estás seguro de eliminar el vehículo{' '}
                    <span className="font-mono-plate">{vehicle?.patente}</span> ({vehicle?.brand}{' '}
                    {vehicle?.model}) y todos sus documentos?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={saving}
                      className="min-h-[36px] px-3 rounded-lg bg-[#B91C1C] text-xs font-semibold text-white hover:bg-[#991B1B]"
                    >
                      Sí, eliminar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex gap-3 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] rounded-xl bg-[#0A2E5C] text-sm font-semibold text-white hover:bg-[#0D3B73] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Guardando...' : isEditing ? 'Guardar vehículo' : 'Crear vehículo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
