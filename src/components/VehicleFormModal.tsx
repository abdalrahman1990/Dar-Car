import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  PAINT_COLORS,
  sanitizePlate,
  VEHICLE_SIZES,
  VEHICLE_TYPES,
  getTypeOption,
} from '../lib/catalog.ts';
import type { Vehicle, VehicleFormInput, VehicleSize, VehicleType } from '../types/models.ts';
import { CarSilhouette } from './CarSilhouette.tsx';

interface VehicleFormModalProps {
  open: boolean;
  editingVehicle: Vehicle | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: VehicleFormInput, editingId?: string) => Promise<void>;
}

const DEFAULT_FORM: VehicleFormInput = {
  nickname: '',
  makeModel: '',
  vehicleType: 'suv',
  size: 'full',
  color: 'تيل بحري',
  colorHex: '#0D5C75',
  plateNumber: '',
  year: new Date().getFullYear(),
  notes: '',
  isDefault: true,
};

export function VehicleFormModal({
  open,
  editingVehicle,
  saving,
  onClose,
  onSubmit,
}: VehicleFormModalProps) {
  const [form, setForm] = useState<VehicleFormInput>(DEFAULT_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingVehicle) {
      setForm({
        nickname: editingVehicle.nickname,
        makeModel: editingVehicle.makeModel,
        vehicleType: editingVehicle.vehicleType,
        size: editingVehicle.size,
        color: editingVehicle.color,
        colorHex: editingVehicle.colorHex,
        plateNumber: editingVehicle.plateNumber,
        year: editingVehicle.year,
        notes: editingVehicle.notes,
        isDefault: editingVehicle.isDefault,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [open, editingVehicle]);

  if (!open) return null;

  const handleTypeSelect = (type: VehicleType) => {
    const info = getTypeOption(type);
    setForm((prev) => ({ ...prev, vehicleType: type, size: info.defaultSize }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.makeModel.trim()) {
      setError('أدخل ماركة وموديل السيارة (مثال: تويوتا RAV4).');
      return;
    }
    const cleanPlate = sanitizePlate(form.plateNumber);
    if (!cleanPlate) {
      setError('أدخل رقم لوحة السيارة (أحرف إنجليزية وأرقام).');
      return;
    }
    try {
      await onSubmit(
        {
          ...form,
          plateNumber: cleanPlate,
          nickname: form.nickname.trim() || form.makeModel.trim(),
        },
        editingVehicle?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ بيانات السيارة.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-[#0F172A]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-modal-title"
    >
      <div className="w-full lg:max-w-2xl clay-card rounded-t-[32px] lg:rounded-[32px] max-h-[92vh] flex flex-col overflow-hidden">
        <div className="lg:hidden w-12 h-1.5 bg-[#C3D3E2] rounded-full mx-auto mt-3" />

        <div className="px-6 py-4 border-b border-[#DCE6F0] flex items-center justify-between gap-4">
          <h2 id="vehicle-modal-title" className="text-lg font-semibold text-[#0F2130]">
            {editingVehicle ? 'تعديل بيانات السيارة' : 'إضافة سيارة جديدة'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نموذج السيارة"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-2xl clay-btn-soft text-[#4B6175] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          <div className="clay-inset rounded-[22px] p-4 flex flex-col sm:flex-row items-center gap-4">
            <CarSilhouette
              type={form.vehicleType}
              size={form.size}
              colorHex={form.colorHex}
              className="w-48 h-24 shrink-0"
            />
            <div className="text-center sm:text-start">
              <p className="text-base font-semibold text-[#0F2130]">
                {form.makeModel.trim() || 'سيارتك'}
              </p>
              <p className="text-xs text-[#4B6175] mt-1">
                {getTypeOption(form.vehicleType).label}
                <span className="mx-1.5">·</span>
                {VEHICLE_SIZES.find((s) => s.id === form.size)?.label}
                <span className="mx-1.5">·</span>
                {form.color}
              </p>
              <p dir="ltr" className="text-xs font-mono text-[#0F2130] mt-1.5">
                {sanitizePlate(form.plateNumber) || 'PLATE'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">الماركة والموديل</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.makeModelMax}
                placeholder="تويوتا RAV4"
                value={form.makeModel}
                onChange={(e) => setForm((p) => ({ ...p, makeModel: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">الاسم المختصر</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.nicknameMax}
                placeholder="سيارة العمل"
                value={form.nickname}
                onChange={(e) => setForm((p) => ({ ...p, nickname: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">رقم اللوحة (إنجليزي/أرقام)</span>
              <input
                type="text"
                dir="ltr"
                required
                maxLength={BLUEPRINT_LIMITS.plateMax}
                placeholder="7ABC123"
                value={form.plateNumber}
                onChange={(e) => setForm((p) => ({ ...p, plateNumber: e.target.value.toUpperCase() }))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono uppercase text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </label>

            <label className="block">
              <span className="block text-sm font-medium text-[#0F2130] mb-1.5">سنة الصنع</span>
              <input
                type="number"
                min={1960}
                max={2030}
                value={form.year}
                onChange={(e) => setForm((p) => ({ ...p, year: Number(e.target.value) }))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm tabular-nums text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </label>
          </div>

          <div>
            <p className="text-sm font-medium text-[#0F2130] mb-2">نوع السيارة</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {VEHICLE_TYPES.map((t) => {
                const active = form.vehicleType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeSelect(t.id)}
                    className={`min-h-[44px] px-3 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active ? 'clay-card-active text-[#0D5C75]' : 'clay-btn-soft text-[#4B6175]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-[#0F2130] mb-2">حجم السيارة</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {VEHICLE_SIZES.map((s) => {
                const active = form.size === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, size: s.id as VehicleSize }))}
                    className={`min-h-[58px] p-2.5 rounded-xl text-start transition-all cursor-pointer ${
                      active ? 'clay-card-active text-[#0D5C75]' : 'clay-btn-soft text-[#0F2130]'
                    }`}
                  >
                    <span className="block text-sm font-medium leading-tight">{s.label}</span>
                    <span className="block text-xs text-[#4B6175] mt-0.5 tabular-nums">
                      {s.surcharge === 0 ? 'السعر الأساسي' : `+$${s.surcharge}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-[#0F2130]">لون الطلاء</p>
              <span className="text-xs text-[#4B6175]">{form.color}</span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2.5">
              {PAINT_COLORS.map((swatch) => {
                const active = form.colorHex.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    aria-label={swatch.name}
                    onClick={() => setForm((p) => ({ ...p, color: swatch.name, colorHex: swatch.hex }))}
                    className={`h-11 w-full rounded-xl flex items-center justify-center transition-transform cursor-pointer ${
                      active ? 'ring-2 ring-[#0D5C75] ring-offset-2 scale-105' : 'hover:scale-105'
                    }`}
                    style={{
                      backgroundColor: swatch.hex,
                      border: swatch.border ? '1px solid #CBD5E1' : undefined,
                    }}
                  />
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="block text-sm font-medium text-[#0F2130] mb-1.5">ملاحظات العناية (اختياري)</span>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.notesMax}
              placeholder="سقف مطفي، مقعد أطفال بالخلف..."
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
            />
          </label>

          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              className="w-5 h-5 rounded accent-[#0D5C75]"
            />
            <span className="text-sm text-[#0F2130]">تعيين كسيارة افتراضية للحجز السريع</span>
          </label>

          {error && (
            <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">{error}</p>
          )}

          <div className="pt-2 pb-2 flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-2xl clay-btn-soft text-sm font-medium text-[#4B6175] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[48px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : editingVehicle ? 'حفظ التغييرات' : 'حفظ السيارة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
