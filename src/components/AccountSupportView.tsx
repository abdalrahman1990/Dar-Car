import { useMemo, useState, type FormEvent } from 'react';
import {
  Bike,
  Check,
  ChevronDown,
  Crosshair,
  HelpCircle,
  MapPin,
  Plus,
  Repeat,
  Shield,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import { formatUsd } from '../lib/catalog.ts';
import { DAMASCUS_CENTER, findMatchingSector } from '../lib/sectors.ts';
import { formatSyrianPhone } from '../lib/syriaPhone.ts';
import type {
  AppUser,
  MonthlyPlan,
  SavedAddress,
  SavedAddressInput,
  SupportRequest,
  SupportRequestType,
  UserProfile,
  WorkSector,
} from '../types/models.ts';
import { DamascusSectorMap } from './DamascusSectorMap.tsx';

interface AccountSupportViewProps {
  user: AppUser | null;
  profile: UserProfile | null;
  sectors: WorkSector[];
  addresses: SavedAddress[];
  supportRequests: SupportRequest[];
  monthlyPlans: MonthlyPlan[];
  onSignIn: () => void;
  onUpdateProfile: (displayName: string, phone: string) => Promise<void>;
  onSaveAddress: (input: SavedAddressInput, editingId?: string) => Promise<void>;
  onDeleteAddress: (addressId: string) => Promise<void>;
  onSubmitSupport: (args: {
    type: SupportRequestType;
    subject: string;
    message: string;
  }) => Promise<void>;
  onRequestPlan: (plan: MonthlyPlan) => Promise<void>;
  onOpenStaffApp: () => void;
  showStaffShortcut: boolean;
}

type AccountSection = 'profile' | 'addresses' | 'plans' | 'support';

export function AccountSupportView({
  user,
  profile,
  sectors,
  addresses,
  supportRequests,
  monthlyPlans,
  onSignIn,
  onUpdateProfile,
  onSaveAddress,
  onDeleteAddress,
  onSubmitSupport,
  onRequestPlan,
  onOpenStaffApp,
  showStaffShortcut,
}: AccountSupportViewProps) {
  const [section, setSection] = useState<AccountSection>('profile');

  // Profile state
  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [phoneDraft, setPhoneDraft] = useState(profile?.phone ?? user?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Address form state
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('المنزل');
  const [addrText, setAddrText] = useState('');
  const [addrNotes, setAddrNotes] = useState('');
  const [addrLat, setAddrLat] = useState(DAMASCUS_CENTER.lat);
  const [addrLng, setAddrLng] = useState(DAMASCUS_CENTER.lng);
  const [addrDefault, setAddrDefault] = useState(true);
  const [addrFocus, setAddrFocus] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState('');

  // Support state
  const [supType, setSupType] = useState<SupportRequestType>('support');
  const [supSubject, setSupSubject] = useState('');
  const [supMessage, setSupMessage] = useState('');
  const [sendingSup, setSendingSup] = useState(false);
  const [supFeedback, setSupFeedback] = useState('');
  const [showTerms, setShowTerms] = useState(false);
  const [requestingPlanId, setRequestingPlanId] = useState<string | null>(null);

  const matchedAddrSector = useMemo(
    () => findMatchingSector(addrLat, addrLng, sectors),
    [addrLat, addrLng, sectors],
  );

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="clay-card rounded-[28px] p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#DFF0F5] text-[#0D5C75] flex items-center justify-center">
            <User className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#0F2130]">حسابي والعناوين والدعم</h1>
          <p className="text-sm text-[#4B6175]">
            سجّل دخولك لإدارة ملفك الشخصي، عناوينك المحفوظة، الباقات الشهرية، وطلبات الدعم الفني.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[48px] px-7 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setSavingProfile(true);
    try {
      await onUpdateProfile(nameDraft.trim() || user.displayName, phoneDraft.trim());
      setProfileMsg('تم حفظ بيانات ملفك الشخصي بنجاح.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'تعذر تحديث البيانات.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddrGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setAddrLat(pos.coords.latitude);
      setAddrLng(pos.coords.longitude);
      setAddrFocus({ lat: pos.coords.latitude, lng: pos.coords.longitude, zoom: 14, key: Date.now() });
    });
  };

  const handleSaveAddrSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddrError('');
    setSavingAddr(true);
    try {
      await onSaveAddress({
        label: addrLabel,
        address: addrText,
        lat: addrLat,
        lng: addrLng,
        sectorId: matchedAddrSector?.sector.id ?? '',
        sectorName: matchedAddrSector?.sector.name ?? '',
        notes: addrNotes,
        isDefault: addrDefault,
      });
      setAddrText('');
      setAddrNotes('');
      setShowAddrForm(false);
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'تعذر حفظ العنوان.');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSupFeedback('');
    setSendingSup(true);
    try {
      await onSubmitSupport({
        type: supType,
        subject: supSubject,
        message: supMessage,
      });
      setSupSubject('');
      setSupMessage('');
      setSupFeedback('تم استلام طلبك بنجاح. سيصلك رد الإدارة في صندوق الإشعارات.');
    } catch (err) {
      setSupFeedback(err instanceof Error ? err.message : 'تعذر إرسال الطلب.');
    } finally {
      setSendingSup(false);
    }
  };

  const handleRequestPlanClick = async (plan: MonthlyPlan) => {
    setRequestingPlanId(plan.id);
    try {
      await onRequestPlan(plan);
    } finally {
      setRequestingPlanId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2130]">حسابي والباقات والدعم</h1>
          <p className="text-xs text-[#4B6175] mt-1">
            إدارة الملف الشخصي، العناوين المحفوظة، الاشتراكات الشهرية، والتواصل مع فريق الدعم.
          </p>
        </div>
        {showStaffShortcut && (
          <button
            type="button"
            onClick={onOpenStaffApp}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-2xl clay-btn-soft text-xs font-bold text-[#0D5C75] cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span>فتح تطبيق العامل الميداني</span>
          </button>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-1.5 p-1.5 clay-inset rounded-2xl overflow-x-auto no-scrollbar">
        {[
          { id: 'profile' as const, label: 'الملف الشخصي', Icon: User },
          { id: 'addresses' as const, label: `عناويني (${addresses.length})`, Icon: MapPin },
          { id: 'plans' as const, label: 'الباقات الشهرية', Icon: Repeat },
          { id: 'support' as const, label: 'الدعم والخصوصية', Icon: HelpCircle },
        ].map((item) => {
          const active = section === item.id;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-white text-[#0D5C75] shadow-xs' : 'text-[#4B6175]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {section === 'profile' && (
        <form onSubmit={handleSaveProfile} className="clay-card rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">الاسم الكامل</span>
              <input
                type="text"
                required
                maxLength={80}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">رقم الهاتف (سوريا)</span>
              <input
                type="tel"
                dir="ltr"
                inputMode="tel"
                placeholder="09XX XXX XXX"
                value={phoneDraft}
                onChange={(e) => setPhoneDraft(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#F4F8FB] rounded-xl p-3.5">
            <div>
              <span className="text-[#4B6175]">البريد الإلكتروني</span>
              <p dir="ltr" className="font-semibold text-[#0F2130] text-start mt-0.5 truncate">{user.email}</p>
            </div>
            <div>
              <span className="text-[#4B6175]">رقم بطاقة الغسيل</span>
              <p dir="ltr" className="font-mono font-semibold text-[#0D5C75] text-start mt-0.5">{profile?.cardNumber || '—'}</p>
            </div>
            <div>
              <span className="text-[#4B6175]">الهاتف المسجّل</span>
              <p dir="ltr" className="font-mono font-semibold text-[#0F2130] text-start mt-0.5">
                {profile?.phone ? formatSyrianPhone(profile.phone) : 'غير محدد'}
              </p>
            </div>
          </div>
          {profileMsg && (
            <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-3.5 py-2.5">
              {profileMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{savingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </form>
      )}

      {section === 'addresses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F2130]">العناوين المحفوظة</h2>
            <button
              type="button"
              onClick={() => setShowAddrForm((p) => !p)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddrForm ? 'إغلاق' : 'إضافة عنوان جديد'}</span>
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleSaveAddrSubmit} className="clay-card rounded-2xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم العنوان</span>
                  <select
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    <option value="المنزل">المنزل</option>
                    <option value="العمل">العمل</option>
                    <option value="موقف خاص">موقف خاص</option>
                    <option value="موقع آخر">موقع آخر</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">تفاصيل العنوان / أقرب معلم</span>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    placeholder="المزة فيلات غربية، جانب حديقة..."
                    value={addrText}
                    onChange={(e) => setAddrText(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F2130]">
                    ثبّت موقع السيارة على خريطة دمشق
                    {matchedAddrSector ? ` · ${matchedAddrSector.sector.name}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddrGps}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg bg-[#DFF0F5] text-[#0D5C75] text-[11px] font-bold cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>موقعي الآن</span>
                  </button>
                </div>
                <DamascusSectorMap
                  mode="customer"
                  sectors={sectors}
                  selectedSectorId={matchedAddrSector?.sector.id ?? null}
                  carLocation={{ lat: addrLat, lng: addrLng }}
                  onMapClick={(lat, lng) => {
                    setAddrLat(lat);
                    setAddrLng(lng);
                  }}
                  focusTarget={addrFocus}
                  heightClass="h-[240px]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2130] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addrDefault}
                    onChange={(e) => setAddrDefault(e.target.checked)}
                    className="accent-[#0D5C75] w-4 h-4"
                  />
                  <span>تعيين كعنوان افتراضي للحجز السريع</span>
                </label>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="min-h-[42px] px-5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingAddr ? 'جاري الحفظ...' : 'حفظ العنوان'}
                </button>
              </div>
              {addrError && <p className="text-xs text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3 py-2">{addrError}</p>}
            </form>
          )}

          {addresses.length === 0 ? (
            <div className="clay-card rounded-2xl p-8 text-center text-sm text-[#4B6175]">
              لم تقم بحفظ أي عناوين بعد. احفظ موقع المنزل أو العمل لاختياره بلمسة واحدة عند الحجز.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {addresses.map((adr) => (
                <div key={adr.id} className="clay-card rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2130]">
                        <MapPin className="w-4 h-4 text-[#0D5C75]" />
                        {adr.label}
                      </span>
                      {adr.isDefault && (
                        <span className="ms-2 px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                          افتراضي
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteAddress(adr.id)}
                      className="w-8 h-8 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] flex items-center justify-center cursor-pointer"
                      aria-label="حذف العنوان"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#4B6175]">{adr.address}</p>
                  {adr.sectorName && (
                    <p className="text-[11px] font-semibold text-[#0D5C75]">{adr.sectorName}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'plans' && (
        <div className="space-y-4">
          <div className="clay-card rounded-2xl p-4 bg-[#F0F7FA]">
            <h2 className="text-base font-bold text-[#0F2130]">الاشتراكات والباقات الشهرية</h2>
            <p className="text-xs text-[#4B6175] mt-1">
              اختر باقتك الشهرية لتوفير التكلفة والحصول على أولوية بالتوزيع عبر قطاعات دمشق. يتم تأكيد التفعيل بالتواصل المباشر مع فريق الإدارة.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {monthlyPlans.map((plan) => (
              <div key={plan.id} className="clay-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${plan.unitType === 'van' ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#E0F2FE] text-[#0369A1]'}`}>
                    {plan.unitType === 'van' ? <Truck className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />}
                    <span>{plan.unitType === 'van' ? 'تشمل سيارة بخار' : 'خدمة دراجة سريعة'}</span>
                  </span>
                  <h3 className="text-base font-bold text-[#0F2130]">{plan.name}</h3>
                  <p className="text-xs text-[#4B6175] leading-relaxed">{plan.description}</p>
                </div>
                <div className="space-y-3 pt-2 border-t border-[#DCE6F0]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold text-[#0D5C75] tabular-nums">{formatUsd(plan.priceUsd)}</span>
                    <span className="text-xs text-[#4B6175]">{plan.washesPerMonth} زيارات / شهر</span>
                  </div>
                  <button
                    type="button"
                    disabled={requestingPlanId === plan.id}
                    onClick={() => void handleRequestPlanClick(plan)}
                    className="w-full min-h-[42px] rounded-xl clay-btn-primary text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {requestingPlanId === plan.id ? 'جاري إرسال الطلب...' : 'طلب الاشتراك الشهري'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'support' && (
        <div className="space-y-4">
          <form onSubmit={handleSupportSubmit} className="clay-card rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#0F2130]">الدعم الفني وطلبات حذف الحساب</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1">نوع الطلب</span>
                <select
                  value={supType}
                  onChange={(e) => setSupType(e.target.value as SupportRequestType)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                >
                  <option value="support">استفسار أو دعم فني</option>
                  <option value="complaint">شكوى على خدمة</option>
                  <option value="delete_account">طلب حذف الحساب والبيانات</option>
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1">عنوان الطلب</span>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="مثال: استفسار عن موعد الحجز"
                  value={supSubject}
                  onChange={(e) => setSupSubject(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                />
              </label>
            </div>
            <label className="block">
              <span className="block text-xs font-semibold text-[#0F2130] mb-1">التفاصيل</span>
              <textarea
                required
                rows={3}
                maxLength={800}
                placeholder="اكتب رسالتك لفريق دعم Dar & Car..."
                value={supMessage}
                onChange={(e) => setSupMessage(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
              />
            </label>
            {supType === 'delete_account' && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3 py-2">
                سيتم مراجعة طلب حذف حسابك وبياناتك من قِبل الإدارة وتأكيد التنفيذ معك رسمياً.
              </p>
            )}
            {supFeedback && (
              <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-3 py-2">
                {supFeedback}
              </p>
            )}
            <button
              type="submit"
              disabled={sendingSup}
              className="min-h-[42px] px-6 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {sendingSup ? 'جاري الإرسال...' : 'إرسال الطلب'}
            </button>
          </form>

          {supportRequests.length > 0 && (
            <div className="clay-card rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0F2130]">طلباتي السابقة ({supportRequests.length})</h3>
              <div className="divide-y divide-[#DCE6F0]">
                {supportRequests.map((req) => (
                  <div key={req.id} className="py-3 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0F2130]">{req.subject}</p>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          req.status === 'resolved'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : req.status === 'in_progress'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#E0F2FE] text-[#0369A1]'
                        }`}
                      >
                        {req.status === 'resolved' ? 'تم الحل' : req.status === 'in_progress' ? 'قيد المتابعة' : 'مفتوح'}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B6175]">{req.message}</p>
                    {req.adminReply && (
                      <p className="text-xs text-[#0D5C75] bg-[#F0F7FA] rounded-lg px-3 py-2 mt-1">
                        <strong>رد الإدارة:</strong> {req.adminReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Terms & Privacy Accordion */}
          <div className="clay-card rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTerms((p) => !p)}
              className="w-full px-5 py-4 flex items-center justify-between text-sm font-bold text-[#0F2130] cursor-pointer"
            >
              <span>الشروط والأحكام وسياسة الخصوصية</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showTerms ? 'rotate-180' : ''}`} />
            </button>
            {showTerms && (
              <div className="px-5 pb-5 text-xs text-[#4B6175] space-y-2 leading-relaxed border-t border-[#DCE6F0] pt-3">
                <p>• تُستخدم بيانات موقع السيارة ورقم الهاتف فقط لتنفيذ خدمة الغسيل المتنقل وتوجيه العامل المخصص في قطاعك.</p>
                <p>• يمكن تعديل أو إلغاء الحجز قبل قبول العامل للمهمة. بعد بدء التنفيذ يرجى التواصل عبر الدعم الفني.</p>
                <p>• يحق لك في أي وقت طلب تعديل بياناتك أو حذف حسابك نهائياً من خلال نموذج «طلب حذف الحساب» أعلاه.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
