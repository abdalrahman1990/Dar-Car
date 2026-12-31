import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { getDefaultCatalogSettings } from '../lib/catalog.ts';
import type { CatalogSettings, MonthlyPlan, WorkerUnitType } from '../types/models.ts';

interface AdminServicesPanelProps {
  catalog: CatalogSettings;
  onSaveCatalog: (next: CatalogSettings) => Promise<void>;
}

export function AdminServicesPanel({ catalog, onSaveCatalog }: AdminServicesPanelProps) {
  const [packages, setPackages] = useState(() =>
    catalog.packages.length ? catalog.packages.map((p) => ({ ...p })) : getDefaultCatalogSettings().packages,
  );
  const [addons, setAddons] = useState(() =>
    catalog.addons.length ? catalog.addons.map((a) => ({ ...a })) : getDefaultCatalogSettings().addons,
  );
  const [plans, setPlans] = useState<MonthlyPlan[]>(() =>
    catalog.monthlyPlans.length
      ? catalog.monthlyPlans.map((m) => ({ ...m }))
      : getDefaultCatalogSettings().monthlyPlans,
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback('');
    setSaving(true);
    try {
      await onSaveCatalog({
        packages: packages.map((p) => ({
          ...p,
          price: Math.max(1, Number(p.price) || 1),
          durationMinutes: Math.max(15, Number(p.durationMinutes) || 15),
        })),
        addons: addons.map((a) => ({
          ...a,
          price: Math.max(0, Number(a.price) || 0),
          durationMinutes: Math.max(5, Number(a.durationMinutes) || 5),
        })),
        monthlyPlans: plans.map((m) => ({
          ...m,
          priceUsd: Math.max(1, Number(m.priceUsd) || 1),
          washesPerMonth: Math.max(1, Number(m.washesPerMonth) || 1),
        })),
      });
      setFeedback('تم حفظ الخدمات والأسعار والباقات الشهرية بنجاح وتحديثها لجميع العملاء.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر حفظ الكتالوج.');
    } finally {
      setSaving(false);
    }
  };

  const addPlan = () => {
    setPlans((prev) => [
      ...prev,
      {
        id: `plan_${Date.now().toString(36)}`,
        name: 'باقة شهرية جديدة',
        description: 'وصف مختصر للباقة الشهرية',
        washesPerMonth: 4,
        priceUsd: 90,
        unitType: 'moto',
        active: true,
      },
    ]);
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Packages */}
      <section className="clay-card rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F2130]">باقات الغسيل الأساسية</h2>
          <p className="text-xs text-[#4B6175] mt-0.5">عدّل أسماء وأسعار ومدة كل باقة — تظهر فوراً في تطبيق العميل.</p>
        </div>
        <div className="space-y-3">
          {packages.map((pkg, idx) => (
            <div key={pkg.id} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 rounded-xl bg-[#F4F8FB] border border-[#DCE6F0] items-center">
              <div className="md:col-span-4">
                <span className="block text-[10px] text-[#4B6175] mb-1">اسم الباقة ({pkg.id})</span>
                <input
                  type="text"
                  maxLength={60}
                  value={pkg.name}
                  onChange={(e) =>
                    setPackages((prev) => prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                />
              </div>
              <div className="md:col-span-4">
                <span className="block text-[10px] text-[#4B6175] mb-1">الوصف</span>
                <input
                  type="text"
                  maxLength={140}
                  value={pkg.subtitle}
                  onChange={(e) =>
                    setPackages((prev) => prev.map((item, i) => (i === idx ? { ...item, subtitle: e.target.value } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                />
              </div>
              <div className="md:col-span-2">
                <span className="block text-[10px] text-[#4B6175] mb-1">السعر ($)</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={pkg.price}
                  onChange={(e) =>
                    setPackages((prev) => prev.map((item, i) => (i === idx ? { ...item, price: Number(e.target.value) } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <span className="block text-[10px] text-[#4B6175] mb-1">المدة (دقيقة)</span>
                <input
                  type="number"
                  min={15}
                  max={360}
                  value={pkg.durationMinutes}
                  onChange={(e) =>
                    setPackages((prev) => prev.map((item, i) => (i === idx ? { ...item, durationMinutes: Number(e.target.value) } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add-ons */}
      <section className="clay-card rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#0F2130]">الخدمات الإضافية</h2>
        <div className="space-y-2.5">
          {addons.map((addon, idx) => (
            <div key={addon.id} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3 rounded-xl bg-[#F4F8FB] border border-[#DCE6F0] items-center">
              <div className="md:col-span-6">
                <input
                  type="text"
                  maxLength={60}
                  value={addon.name}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={addon.price}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((item, i) => (i === idx ? { ...item, price: Number(e.target.value) } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={addon.durationMinutes}
                  onChange={(e) =>
                    setAddons((prev) => prev.map((item, i) => (i === idx ? { ...item, durationMinutes: Number(e.target.value) } : item)))
                  }
                  className="w-full min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-end">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2130] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addon.active}
                    onChange={(e) =>
                      setAddons((prev) => prev.map((item, i) => (i === idx ? { ...item, active: e.target.checked } : item)))
                    }
                    className="accent-[#0D5C75]"
                  />
                  <span>مفعّل</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monthly Plans */}
      <section className="clay-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F2130]">الباقات والاشتراكات الشهرية</h2>
            <p className="text-xs text-[#4B6175] mt-0.5">تظهر في تبويب «حسابي ← الباقات الشهرية» داخل تطبيق العميل.</p>
          </div>
          <button
            type="button"
            onClick={addPlan}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl clay-btn-soft text-xs font-semibold text-[#0D5C75] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة باقة</span>
          </button>
        </div>

        <div className="space-y-3">
          {plans.map((plan, idx) => (
            <div key={plan.id} className="p-3.5 rounded-xl bg-[#F4F8FB] border border-[#DCE6F0] space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  maxLength={80}
                  value={plan.name}
                  onChange={(e) =>
                    setPlans((prev) => prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))
                  }
                  className="md:col-span-5 min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                />
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={plan.priceUsd}
                  onChange={(e) =>
                    setPlans((prev) => prev.map((item, i) => (i === idx ? { ...item, priceUsd: Number(e.target.value) } : item)))
                  }
                  className="md:col-span-2 min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                  placeholder="السعر $"
                />
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={plan.washesPerMonth}
                  onChange={(e) =>
                    setPlans((prev) => prev.map((item, i) => (i === idx ? { ...item, washesPerMonth: Number(e.target.value) } : item)))
                  }
                  className="md:col-span-2 min-h-[38px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] tabular-nums"
                  placeholder="الزيارات"
                />
                <select
                  value={plan.unitType}
                  onChange={(e) =>
                    setPlans((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, unitType: e.target.value as WorkerUnitType } : item)),
                    )
                  }
                  className="md:col-span-2 min-h-[38px] px-2 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                >
                  <option value="moto">دراجة</option>
                  <option value="van">سيارة بخار</option>
                </select>
                <button
                  type="button"
                  onClick={() => setPlans((prev) => prev.filter((_, i) => i !== idx))}
                  className="md:col-span-1 min-h-[38px] rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] flex items-center justify-center cursor-pointer"
                  aria-label="حذف الباقة"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  maxLength={180}
                  value={plan.description}
                  onChange={(e) =>
                    setPlans((prev) => prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item)))
                  }
                  className="flex-1 min-w-[200px] min-h-[36px] px-3 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                />
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2130] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plan.active}
                    onChange={(e) =>
                      setPlans((prev) => prev.map((item, i) => (i === idx ? { ...item, active: e.target.checked } : item)))
                    }
                    className="accent-[#0D5C75]"
                  />
                  <span>مفعّل</span>
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      {feedback && (
        <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-4 py-3">
          {feedback}
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع الأسعار والباقات'}</span>
        </button>
      </div>
    </form>
  );
}
