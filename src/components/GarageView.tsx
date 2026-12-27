import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Plus, Star, Trash2 } from 'lucide-react';
import { getSizeOption, getTypeOption } from '../lib/catalog.ts';
import type { Vehicle } from '../types/models.ts';
import { CarSilhouette } from './CarSilhouette.tsx';
import { ClayIcon } from './ClayIcon.tsx';

interface GarageViewProps {
  user: User | null;
  vehicles: Vehicle[];
  loading: boolean;
  onSignIn: () => void;
  onAddVehicle: () => void;
  onEditVehicle: (veh: Vehicle) => void;
  onSetDefault: (vehId: string) => Promise<void>;
  onDeleteVehicle: (vehId: string) => Promise<void>;
  onBookWithVehicle: (vehId: string) => void;
}

export function GarageView({
  user,
  vehicles,
  loading,
  onSignIn,
  onAddVehicle,
  onEditVehicle,
  onSetDefault,
  onDeleteVehicle,
  onBookWithVehicle,
}: GarageViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteVehicle(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-4 lg:px-6 py-16 text-center">
        <div className="clay-card rounded-[30px] p-8">
          <div className="flex justify-center mb-4">
            <ClayIcon name="car" size="xl" elevated />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130]">احفظ سياراتك في مرآبك</h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            سجّل الدخول لحفظ نوع وحجم ولون ورقم لوحة كل سيارة للحجز بضغطة واحدة.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 min-h-[48px] px-7 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل الدخول عبر Google
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 lg:px-6 pt-6 lg:pt-10 pb-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ClayIcon name="car" size="lg" elevated />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2130]">مرآبي</h1>
            <p className="text-sm text-[#4B6175] mt-0.5">
              {vehicles.length === 0
                ? 'أضف سيارتك الأولى مع الحجم واللون ونوع الهيكل.'
                : `${vehicles.length} ${vehicles.length === 1 ? 'سيارة محفوظة' : 'سيارات محفوظة'}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddVehicle}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة سيارة</span>
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-64 rounded-[28px] clay-card animate-pulse" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="clay-card rounded-[30px] p-8 sm:p-10 text-center">
          <div className="flex justify-center mb-4">
            <ClayIcon name="car" size="xl" elevated />
          </div>
          <h2 className="text-lg font-semibold text-[#0F2130]">لا توجد سيارات محفوظة بعد</h2>
          <p className="text-sm text-[#4B6175] mt-1.5 max-w-sm mx-auto">
            أضف موديل وحجم ولون ولوحة سيارتك ليتم حساب الأسعار تلقائياً.
          </p>
          <button
            type="button"
            onClick={onAddVehicle}
            className="mt-5 min-h-[46px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            أضف سيارتك الأولى
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {vehicles.map((veh) => {
            const sizeInfo = getSizeOption(veh.size);
            const typeInfo = getTypeOption(veh.vehicleType);
            const confirming = confirmDeleteId === veh.id;

            return (
              <article
                key={veh.id}
                className="clay-card rounded-[28px] p-5 flex flex-col"
              >
                <div className="clay-inset rounded-[20px] p-4">
                  <CarSilhouette
                    type={veh.vehicleType}
                    size={veh.size}
                    colorHex={veh.colorHex}
                    className="h-24"
                  />
                </div>

                <div className="mt-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#0F2130] truncate">
                      {veh.makeModel}
                    </h2>
                    <p className="text-xs text-[#4B6175] mt-0.5 truncate">
                      {veh.year} · {veh.nickname}
                      {veh.isDefault ? ' · افتراضية' : ''}
                    </p>
                  </div>
                  <span dir="ltr" className="font-mono text-xs font-medium text-[#0F2130] clay-inset px-2.5 py-1 rounded-lg shrink-0">
                    {veh.plateNumber}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-2 text-xs text-[#4B6175]">
                  <span
                    className="w-3 h-3 rounded-full border border-[#CBD5E1] shrink-0"
                    style={{ backgroundColor: veh.colorHex }}
                    aria-hidden="true"
                  />
                  <span>
                    {veh.color} · {typeInfo.label} · {sizeInfo.label}
                  </span>
                </div>

                {veh.notes && (
                  <p className="mt-2.5 text-xs text-[#4B6175] line-clamp-2">{veh.notes}</p>
                )}

                <div className="mt-5 pt-4 border-t border-[#DCE6F0] flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onBookWithVehicle(veh.id)}
                    className="flex-1 min-h-[44px] px-4 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    احجز غسيلاً
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditVehicle(veh)}
                    className="min-h-[44px] px-3.5 rounded-2xl clay-btn-soft text-sm font-medium text-[#0F2130] cursor-pointer"
                  >
                    تعديل
                  </button>
                  {!veh.isDefault && (
                    <button
                      type="button"
                      title="تعيين كسيارة افتراضية"
                      aria-label="تعيين كسيارة افتراضية"
                      onClick={() => onSetDefault(veh.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl clay-btn-soft flex items-center justify-center text-[#4B6175] hover:text-[#0D5C75] transition-colors cursor-pointer"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="حذف السيارة"
                    aria-label="حذف السيارة"
                    onClick={() => setConfirmDeleteId(confirming ? null : veh.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl clay-btn-soft flex items-center justify-center text-[#4B6175] hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {confirming && (
                  <div className="mt-3 p-3 rounded-xl bg-[#FEF2F2] flex items-center justify-between gap-3">
                    <span className="text-xs text-[#991B1B] font-medium">حذف هذه السيارة؟</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-2.5 text-xs font-medium text-[#4B6175] cursor-pointer"
                      >
                        تراجع
                      </button>
                      <button
                        type="button"
                        disabled={busyId === veh.id}
                        onClick={() => handleDelete(veh.id)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-medium cursor-pointer"
                      >
                        {busyId === veh.id ? 'جاري الحذف...' : 'حذف'}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
