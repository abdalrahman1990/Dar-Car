import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Database,
  Eraser,
  LayoutDashboard,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatDateReadable,
  formatUsd,
  getSizeOption,
  getTypeOption,
  WASH_PACKAGES,
} from '../lib/catalog.ts';
import {
  canAccessAdminPortal,
  hasAdminPermission,
  ROLE_DEFINITIONS,
  resolveEffectiveRole,
} from '../lib/rbac.ts';
import { formatSyrianPhone } from '../lib/syriaPhone.ts';
import { AdminRolesPanel } from './AdminRolesPanel.tsx';
import { AdminSchedulePanel } from './AdminSchedulePanel.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { ClayIcon } from './ClayIcon.tsx';
import type {
  AdminPermission,
  AppUser,
  AvailabilitySettings,
  Booking,
  BookingStatus,
  NotificationCategory,
  StaffAccessRecord,
  UserProfile,
  UserRole,
  Vehicle,
  WashReview,
} from '../types/models.ts';

type AdminSection = 'overview' | 'bookings' | 'customers' | 'roles' | 'schedule' | 'alerts';

interface AdminViewProps {
  user: AppUser | null;
  staffAccess?: StaffAccessRecord | null;
  bookings: Booking[];
  vehicles: Vehicle[];
  customers: UserProfile[];
  reviews?: WashReview[];
  loading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitAdmin: () => void;
  onRefresh: () => Promise<void>;
  onUpdateBookingStatus: (booking: Booking, nextStatus: BookingStatus) => Promise<void>;
  onSendNotification: (args: {
    recipientId: string;
    title: string;
    body: string;
    category: NotificationCategory;
  }) => Promise<void>;
  onCreateUser: (input: {
    displayName: string;
    email: string;
    phone?: string;
    washCredits: number;
    tier: UserProfile['tier'];
    role?: UserRole;
    permissions?: AdminPermission[];
  }) => Promise<UserProfile>;
  onUpdateUser: (
    uid: string,
    input: {
      displayName: string;
      phone?: string;
      washCredits: number;
      tier: UserProfile['tier'];
    },
  ) => Promise<void>;
  onUpdateUserRole: (
    uid: string,
    email: string,
    role: UserRole,
    permissions: AdminPermission[],
  ) => Promise<void>;
  onDeleteUser: (uid: string) => Promise<void>;
  onSeedDemoData: () => Promise<void>;
  onClearDemoData: () => Promise<void>;
  availability: AvailabilitySettings;
  onSaveAvailability: (next: AvailabilitySettings) => Promise<void>;
}

const TIER_LABELS: Record<UserProfile['tier'], string> = {
  standard: 'قياسية',
  silver: 'فضية',
  gold: 'ذهبية',
};

const ALERT_PRESETS = [
  {
    label: 'المسار جاهز',
    title: 'مسار الغسيل جاهز الآن',
    body: 'يرجى التوجه إلى المسار رقم 2 عند وصولك. فريقنا مستعد لاستقبال سيارتك.',
    category: 'status' as NotificationCategory,
  },
  {
    label: 'جاهزة للاستلام',
    title: 'سيارتك جاهزة للاستلام',
    body: 'تم الانتهاء من غسيل وفحص سيارتك بنجاح. المفاتيح جاهزة في مكتب الاستقبال.',
    category: 'status' as NotificationCategory,
  },
  {
    label: 'عرض بطاقة الغسيل',
    title: 'وفر مع باقة 6 غسلات',
    body: 'اشحن باقة 6 غسلات من تبويب بطاقة الغسيل الرقمية ووفر 26$ مقارنة بالغسيل الفردي.',
    category: 'card' as NotificationCategory,
  },
];

function statusStyle(status: BookingStatus): { label: string; textClass: string; bgClass: string } {
  switch (status) {
    case 'confirmed':
      return { label: 'مؤكد', textClass: 'text-[#0D5C75]', bgClass: 'bg-[#DFF0F5]' };
    case 'in_progress':
      return { label: 'في المسار', textClass: 'text-[#B45309]', bgClass: 'bg-[#FEF3C7]' };
    case 'completed':
      return { label: 'مكتمل', textClass: 'text-[#15803D]', bgClass: 'bg-[#DCFCE7]' };
    case 'cancelled':
      return { label: 'ملغي', textClass: 'text-[#B91C1C]', bgClass: 'bg-[#FEE2E2]' };
  }
}

export function AdminView({
  user,
  staffAccess = null,
  bookings,
  vehicles,
  customers,
  reviews = [],
  loading,
  onSignIn,
  onSignOut,
  onExitAdmin,
  onRefresh,
  onUpdateBookingStatus,
  onSendNotification,
  onCreateUser,
  onUpdateUser,
  onUpdateUserRole,
  onDeleteUser,
  onSeedDemoData,
  onClearDemoData,
  availability,
  onSaveAvailability,
}: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [adminLightboxPhoto, setAdminLightboxPhoto] = useState<string | null>(null);

  const [recipientId, setRecipientId] = useState('');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertBody, setAlertBody] = useState('');
  const [alertCategory, setAlertCategory] = useState<NotificationCategory>('system');
  const [sendingAlert, setSendingAlert] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState('');

  const [showAddUserForm, setShowAddUserForm] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserCredits, setNewUserCredits] = useState('0');
  const [newUserTier, setNewUserTier] = useState<UserProfile['tier']>('standard');
  const [creatingUser, setCreatingUser] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [userFormSuccess, setUserFormSuccess] = useState('');

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserCredits, setEditUserCredits] = useState('0');
  const [editUserTier, setEditUserTier] = useState<UserProfile['tier']>('standard');
  const [savingUser, setSavingUser] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  const isAdmin = canAccessAdminPortal(user?.email, staffAccess);
  const canManageRoles = hasAdminPermission(user?.email, staffAccess, 'manage_roles');
  const canViewOverview = hasAdminPermission(user?.email, staffAccess, 'view_overview');
  const canManageBookings = hasAdminPermission(user?.email, staffAccess, 'manage_bookings');
  const canManageCustomers = hasAdminPermission(user?.email, staffAccess, 'manage_customers');
  const canManageSchedule = hasAdminPermission(user?.email, staffAccess, 'manage_schedule');
  const canSendAlerts = hasAdminPermission(user?.email, staffAccess, 'send_alerts');
  const currentRole = resolveEffectiveRole(user ? { email: user.email } : null, staffAccess);

  const kpis = useMemo(() => {
    const active = bookings.filter((b) => b.status === 'confirmed' || b.status === 'in_progress');
    const inBay = bookings.filter((b) => b.status === 'in_progress');
    const completed = bookings.filter((b) => b.status === 'completed');
    const revenue = bookings
      .filter((b) => b.status !== 'cancelled')
      .reduce(
        (sum, b) => sum + (b.paymentMethod === 'wash_card' ? b.basePrice + b.sizeSurcharge + b.addonsTotal : b.totalPrice),
        0,
      );
    return {
      revenue,
      totalBookings: bookings.length,
      activeCount: active.length,
      inBayCount: inBay.length,
      completedCount: completed.length,
      vehicleCount: vehicles.length,
      customerCount: customers.length,
    };
  }, [bookings, vehicles, customers]);

  const packageBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; count: number; revenue: number }>();
    for (const pkg of WASH_PACKAGES) {
      map.set(pkg.id, { name: pkg.name, count: 0, revenue: 0 });
    }
    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      const entry = map.get(b.packageId);
      if (entry) {
        entry.count += 1;
        entry.revenue += b.basePrice + b.sizeSurcharge + b.addonsTotal;
      }
    }
    const list = Array.from(map.values());
    const maxRev = Math.max(1, ...list.map((i) => i.revenue));
    return { list, maxRev };
  }, [bookings]);

  const sizeBreakdown = useMemo(() => {
    const counts = { compact: 0, midsize: 0, full: 0, xl: 0 };
    for (const v of vehicles) {
      counts[v.size] = (counts[v.size] || 0) + 1;
    }
    const total = Math.max(1, vehicles.length);
    return (
      [
        { id: 'compact', label: 'صغيرة', count: counts.compact },
        { id: 'midsize', label: 'متوسطة', count: counts.midsize },
        { id: 'full', label: 'كبيرة', count: counts.full },
        { id: 'xl', label: 'كبيرة جداً', count: counts.xl },
      ] as const
    ).map((row) => ({ ...row, pct: Math.round((row.count / total) * 100) }));
  }, [vehicles]);

  const customerById = useMemo(
    () => new Map(customers.map((c) => [c.uid, c])),
    [customers],
  );

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const compactQ = q.replace(/[\s\-()]/g, '');
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      const customer = customerById.get(b.ownerId);
      const customerName = customer?.displayName.toLowerCase() ?? '';
      const rawPhone = (customer?.phone ?? '').toLowerCase();
      const formattedPhone = customer?.phone ? formatSyrianPhone(customer.phone).toLowerCase() : '';
      const localPhone = rawPhone.replace(/^\+?963/, '0');
      const phoneMatch =
        !!rawPhone &&
        (rawPhone.includes(compactQ) ||
          localPhone.includes(compactQ) ||
          formattedPhone.includes(q));
      return (
        b.confirmationCode.toLowerCase().includes(q) ||
        b.carSnapshot.makeModel.toLowerCase().includes(q) ||
        b.carSnapshot.plateNumber.toLowerCase().includes(q) ||
        b.carSnapshot.color.toLowerCase().includes(q) ||
        b.packageName.toLowerCase().includes(q) ||
        b.locationAddress.toLowerCase().includes(q) ||
        customerName.includes(q) ||
        phoneMatch
      );
    });
  }, [bookings, customerById, searchQuery, statusFilter]);

  const handleStatusChange = async (booking: Booking, nextStatus: BookingStatus) => {
    setBusyBookingId(booking.id);
    try {
      await onUpdateBookingStatus(booking, nextStatus);
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleRefreshClick = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const hasDemoData =
    bookings.some((b) => b.id.startsWith('demo_')) ||
    vehicles.some((v) => v.id.startsWith('demo_')) ||
    customers.some((c) => c.uid.startsWith('demo_'));

  const handleSeedClick = async () => {
    setSeedingDemo(true);
    try {
      await onSeedDemoData();
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleClearDemoClick = async () => {
    setClearingDemo(true);
    try {
      await onClearDemoData();
    } finally {
      setClearingDemo(false);
    }
  };

  const handleSendAlert = async (e: FormEvent) => {
    e.preventDefault();
    setAlertFeedback('');
    const targetId = recipientId || customers[0]?.uid || user?.uid || '';
    if (!targetId) {
      setAlertFeedback('اختر العميل المستلم أولاً.');
      return;
    }
    if (alertTitle.trim().length < 2 || alertBody.trim().length < 2) {
      setAlertFeedback('أدخل عنوان الإشعار ونص الرسالة.');
      return;
    }
    setSendingAlert(true);
    try {
      await onSendNotification({
        recipientId: targetId,
        title: alertTitle.trim(),
        body: alertBody.trim(),
        category: alertCategory,
      });
      setAlertTitle('');
      setAlertBody('');
      setAlertFeedback('تم إرسال الإشعار إلى صندوق العميل بنجاح.');
    } catch (err) {
      setAlertFeedback(err instanceof Error ? err.message : 'تعذر إرسال الإشعار.');
    } finally {
      setSendingAlert(false);
    }
  };

  const handleCreateUserSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUserFormError('');
    setUserFormSuccess('');
    setCreatingUser(true);
    try {
      const created = await onCreateUser({
        displayName: newUserName,
        email: newUserEmail,
        phone: newUserPhone.trim() || undefined,
        washCredits: Number(newUserCredits),
        tier: newUserTier,
      });
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPhone('');
      setNewUserCredits('0');
      setNewUserTier('standard');
      setShowAddUserForm(false);
      setUserFormSuccess(`تمت إضافة المستخدم «${created.displayName}» برقم بطاقة ${created.cardNumber}.`);
    } catch (err) {
      setUserFormError(err instanceof Error ? err.message : 'تعذر إضافة المستخدم.');
    } finally {
      setCreatingUser(false);
    }
  };

  const startEditUser = (c: UserProfile) => {
    setUserFormError('');
    setUserFormSuccess('');
    setConfirmDeleteUserId(null);
    setEditingUserId(c.uid);
    setEditUserName(c.displayName);
    setEditUserPhone(c.phone ?? '');
    setEditUserCredits(String(c.washCredits));
    setEditUserTier(c.tier);
  };

  const handleSaveUserEdit = async (uid: string) => {
    setUserFormError('');
    setSavingUser(true);
    try {
      await onUpdateUser(uid, {
        displayName: editUserName,
        phone: editUserPhone.trim(),
        washCredits: Number(editUserCredits),
        tier: editUserTier,
      });
      setEditingUserId(null);
    } catch (err) {
      setUserFormError(err instanceof Error ? err.message : 'تعذر تحديث بيانات المستخدم.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleConfirmDeleteUser = async (uid: string) => {
    setUserFormError('');
    setDeletingUserId(uid);
    try {
      await onDeleteUser(uid);
      setConfirmDeleteUserId(null);
    } catch (err) {
      setUserFormError(err instanceof Error ? err.message : 'تعذر حذف المستخدم.');
    } finally {
      setDeletingUserId(null);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="max-w-md w-full clay-card rounded-[32px] p-8 text-center">
          <div className="flex justify-center mb-4">
            <BrandLogo size="lg" showWordmark={false} />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2130]">
            لوحة إدارة <bdi dir="ltr">Dar &amp; Car</bdi>
          </h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            الوصول إلى لوحة الإدارة مقتصر على حساب المسؤول المصرح له فقط. يرجى تسجيل الدخول بحساب المسؤول للمتابعة.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 w-full min-h-[50px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-3 inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium text-[#4B6175] hover:text-[#0F2130] cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى تطبيق العملاء</span>
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <div className="max-w-md w-full clay-card rounded-[32px] p-8 text-center">
          <div className="flex justify-center mb-4">
            <ClayIcon name="shield" size="xl" elevated />
          </div>
          <h1 className="text-xl font-bold text-[#0F2130]">غير مصرح لك بالوصول</h1>
          <p className="text-sm text-[#4B6175] mt-2 leading-relaxed">
            الحساب الحالي (<span dir="ltr" className="font-medium text-[#0F2130]">{user.email}</span>) غير مخوّل للدخول إلى لوحة الإدارة. هذا القسم مخصص للمسؤول فقط.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onExitAdmin}
              className="min-h-[44px] px-4 rounded-2xl clay-btn-soft text-sm font-medium text-[#0F2130] cursor-pointer"
            >
              تطبيق العملاء
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
            >
              تبديل الحساب
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; Icon: typeof LayoutDashboard }[] = [
    ...(canViewOverview ? [{ id: 'overview' as const, label: 'نظرة عامة', Icon: LayoutDashboard }] : []),
    ...(canManageBookings ? [{ id: 'bookings' as const, label: 'الحجوزات', Icon: CalendarDays }] : []),
    ...(canManageCustomers ? [{ id: 'customers' as const, label: 'العملاء والسيارات', Icon: Users }] : []),
    ...(canManageRoles ? [{ id: 'roles' as const, label: 'الأدوار والصلاحيات', Icon: ShieldCheck }] : []),
    ...(canManageSchedule ? [{ id: 'schedule' as const, label: 'الأوقات المتاحة', Icon: Clock }] : []),
    ...(canSendAlerts ? [{ id: 'alerts' as const, label: 'إرسال إشعار', Icon: Bell }] : []),
  ];

  const activeSection: AdminSection = navItems.some((item) => item.id === section)
    ? section
    : navItems[0]?.id ?? 'overview';

  const filterLabels: Record<'all' | BookingStatus, string> = {
    all: 'الكل',
    confirmed: 'مؤكد',
    in_progress: 'في المسار',
    completed: 'مكتمل',
    cancelled: 'ملغي',
  };

  return (
    <div className="min-h-screen flex">
      {/* Standalone Desktop Admin Sidebar */}
      <aside className="hidden lg:flex flex-col w-[248px] shrink-0 bg-[#0D1B24] text-white sticky top-0 h-screen p-4">
        <div className="px-3 pt-2 pb-5 border-b border-white/10">
          <BrandLogo size="md" tone="light" subtitle="لوحة إدارة العمليات" />
        </div>

        <nav className="mt-4 flex-1 space-y-1">
          {navItems.map((item) => {
            const active = activeSection === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/14 text-white'
                    : 'text-white/65 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-white/8">
            <p className="text-xs font-semibold text-white truncate">{user.displayName}</p>
            <p className="text-[11px] text-white/65 mt-0.5">
              الدور: {ROLE_DEFINITIONS[currentRole].label}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-white/70 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span>العودة لتطبيق العملاء</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-white/70 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="truncate">تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Standalone Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-4 lg:px-8 clay-nav border-b flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#4B6175] truncate">
              لوحة <bdi dir="ltr">Dar &amp; Car</bdi> / {navItems.find((i) => i.id === activeSection)?.label}
            </p>
            <h1 className="text-lg font-bold tracking-tight text-[#0F2130] truncate">
              {activeSection === 'overview'
                ? 'نظرة عامة على الاستوديو'
                : activeSection === 'bookings'
                  ? 'قائمة الحجوزات'
                  : activeSection === 'customers'
                    ? 'العملاء والسيارات'
                    : activeSection === 'roles'
                      ? 'المستخدمون والأدوار والصلاحيات'
                      : activeSection === 'schedule'
                        ? 'الأوقات المتاحة يومياً'
                        : 'إرسال إشعار للعميل'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canManageRoles && (hasDemoData ? (
              <button
                type="button"
                onClick={handleClearDemoClick}
                disabled={clearingDemo}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="حذف البيانات التجريبية فقط"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{clearingDemo ? 'جاري المسح...' : 'مسح التجريبية'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSeedClick}
                disabled={seedingDemo}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                title="إضافة عملاء وسيارات وحجوزات تجريبية للمعاينة"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{seedingDemo ? 'جاري الإضافة...' : 'بيانات تجريبية'}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleRefreshClick}
              disabled={refreshing}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl clay-btn-soft text-xs font-medium text-[#0F2130] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
            <button
              type="button"
              onClick={onExitAdmin}
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#0F2130] cursor-pointer whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>التطبيق</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-6xl w-full space-y-6">
          <div className="lg:hidden flex gap-1.5 overflow-x-auto no-scrollbar p-1 clay-inset rounded-xl">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="clay-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#4B6175] font-medium">إجمالي الإيرادات</p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0F2130] tabular-nums mt-1.5">
                  {formatUsd(kpis.revenue)}
                </p>
                <p className="text-xs text-[#4B6175] mt-1">باستثناء الملغاة</p>
              </div>
              <ClayIcon name="card" size="md" elevated />
            </div>
            <div className="clay-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#4B6175] font-medium">الطلبات النشطة</p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0F2130] tabular-nums mt-1.5">
                  {kpis.activeCount}
                </p>
                <p className="text-xs text-[#4B6175] mt-1 tabular-nums">
                  {kpis.inBayCount} داخل المسار الآن
                </p>
              </div>
              <ClayIcon name="calendar" size="md" elevated />
            </div>
            <div className="clay-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#4B6175] font-medium">الغسلات المكتملة</p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0F2130] tabular-nums mt-1.5">
                  {kpis.completedCount}
                </p>
                <p className="text-xs text-[#4B6175] mt-1 tabular-nums">
                  من أصل {kpis.totalBookings} حجز
                </p>
              </div>
              <ClayIcon name="wash" size="md" elevated />
            </div>
            <div className="clay-card rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-[#4B6175] font-medium">السيارات المسجلة</p>
                <p className="text-2xl sm:text-3xl font-bold text-[#0F2130] tabular-nums mt-1.5">
                  {kpis.vehicleCount}
                </p>
                <p className="text-xs text-[#4B6175] mt-1 tabular-nums">
                  عبر {kpis.customerCount} حساب عميل
                </p>
              </div>
              <ClayIcon name="car" size="md" elevated />
            </div>
          </div>

          {loading ? (
            <div className="h-64 rounded-2xl clay-card animate-pulse" />
          ) : activeSection === 'overview' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 clay-card rounded-2xl p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F2130]">الإيرادات حسب الباقة</h2>
                    <p className="text-xs text-[#4B6175] mt-0.5">توزيع المبيعات عبر باقات الغسيل</p>
                  </div>
                  <div className="space-y-3.5">
                    {packageBreakdown.list.map((row) => {
                      const pct = Math.round((row.revenue / packageBreakdown.maxRev) * 100);
                      return (
                        <div key={row.name} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="font-medium text-[#0F2130]">{row.name}</span>
                            <span className="text-xs text-[#4B6175] tabular-nums">
                              {row.count} حجز ·{' '}
                              <span className="font-semibold text-[#0F2130]">{formatUsd(row.revenue)}</span>
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#DCE6F0] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#0D5C75] transition-all duration-300"
                              style={{ width: `${row.revenue > 0 ? Math.max(4, pct) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 clay-card rounded-2xl p-5 space-y-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F2130]">توزيع أحجام السيارات</h2>
                    <p className="text-xs text-[#4B6175] mt-0.5">نسبة السيارات المحفوظة حسب الحجم</p>
                  </div>
                  <div className="space-y-3">
                    {sizeBreakdown.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 py-2 border-b border-[#DCE6F0] last:border-b-0">
                        <span className="text-sm text-[#0F2130]">{item.label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[#4B6175] tabular-nums">{item.pct}%</span>
                          <span className="font-mono text-sm font-semibold text-[#0F2130] tabular-nums w-8 text-end">
                            {item.count}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="clay-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#DCE6F0] flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-[#0F2130]">أحدث الحجوزات</h2>
                  <button
                    type="button"
                    onClick={() => setSection('bookings')}
                    className="text-xs font-medium text-[#0D5C75] hover:underline cursor-pointer"
                  >
                    إدارة الكل
                  </button>
                </div>
                {bookings.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-3">
                    <p className="text-sm text-[#4B6175]">لا توجد حجوزات مسجلة بعد.</p>
                    <button
                      type="button"
                      onClick={handleSeedClick}
                      disabled={seedingDemo}
                      className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Database className="w-4 h-4" />
                      <span>{seedingDemo ? 'جاري تحميل البيانات...' : 'إضافة بيانات تجريبية للمعاينة'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-start">
                      <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الرمز</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">العميل / الهاتف</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">السيارة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الباقة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الموعد</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الحالة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">القيمة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE6F0]">
                        {bookings.slice(0, 6).map((b) => {
                          const st = statusStyle(b.status);
                          const customer = customerById.get(b.ownerId);
                          return (
                            <tr key={b.id} className="hover:bg-[#F5F9FC]">
                              <td dir="ltr" className="px-4 py-3 font-mono text-xs text-[#0F2130] whitespace-nowrap text-start">
                                {b.confirmationCode}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className="block font-medium text-[#0F2130]">
                                  {customer?.displayName ?? 'عميل غير معروف'}
                                </span>
                                {customer?.phone ? (
                                  <a
                                    href={`tel:${customer.phone}`}
                                    dir="ltr"
                                    className="inline-block font-mono text-xs text-[#0D5C75] hover:underline"
                                  >
                                    {formatSyrianPhone(customer.phone)}
                                  </a>
                                ) : (
                                  <span className="block text-xs text-[#94A3B8]">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className="inline-flex items-center gap-2 font-medium text-[#0F2130]">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-[#CBD5E1]"
                                    style={{ backgroundColor: b.carSnapshot.colorHex }}
                                  />
                                  {b.carSnapshot.makeModel}
                                </span>
                                <span className="block text-xs text-[#4B6175]">
                                  {getSizeOption(b.carSnapshot.size).label} · {b.carSnapshot.plateNumber}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#0F2130] whitespace-nowrap">{b.packageName}</td>
                              <td className="px-4 py-3 text-xs text-[#4B6175] tabular-nums whitespace-nowrap">
                                {formatDateReadable(b.date)} · {b.timeSlot}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${st.bgClass} ${st.textClass}`}>
                                  {st.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-end font-medium text-[#0F2130] tabular-nums whitespace-nowrap">
                                {formatUsd(b.basePrice + b.sizeSurcharge + b.addonsTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="clay-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#DCE6F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F2130]">تقييمات العملاء بعد الغسيل</h2>
                    <p className="text-xs text-[#4B6175] mt-0.5">
                      {reviews.length > 0
                        ? `متوسط التقييم ${(
                            reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
                          ).toFixed(1)} من 5 عبر ${reviews.length} تقييم`
                        : 'ستظهر هنا تقييمات النجوم والصور المرفقة من العملاء.'}
                    </p>
                  </div>
                  {reviews.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-bold tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span>
                        {(reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)}
                      </span>
                    </div>
                  )}
                </div>

                {reviews.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-[#4B6175] text-center">
                    لا توجد تقييمات مرسلة حتى الآن.
                  </p>
                ) : (
                  <div className="divide-y divide-[#DCE6F0]">
                    {reviews.slice(0, 8).map((rev) => (
                      <div key={rev.id} className="px-5 py-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F2130] truncate">
                              {rev.packageName}{' '}
                              <span className="text-xs font-normal text-[#4B6175]">· {rev.carLabel}</span>
                            </p>
                          </div>
                          <div className="inline-flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= rev.rating
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-[#CBD5E1] fill-transparent'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        {rev.highlights && rev.highlights.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {rev.highlights.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded-md bg-[#DFF0F5] text-[#0D5C75] text-[11px] font-medium"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {rev.comment && (
                          <p className="text-xs text-[#334A5E] leading-relaxed">{rev.comment}</p>
                        )}
                        {rev.photos && rev.photos.length > 0 && (
                          <div className="flex items-center gap-2 pt-1">
                            {rev.photos.map((photo, idx) => (
                              <button
                                key={`${rev.id}-adm-${idx}`}
                                type="button"
                                onClick={() => setAdminLightboxPhoto(photo)}
                                className="w-14 h-14 rounded-xl overflow-hidden border border-[#DCE6F0] cursor-pointer hover:scale-105 transition-transform"
                                aria-label={`معاينة صورة تقييم ${idx + 1}`}
                              >
                                <img
                                  src={photo}
                                  alt={`صورة تقييم العميل ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {adminLightboxPhoto && (
                <div
                  className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => setAdminLightboxPhoto(null)}
                >
                  <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      aria-label="إغلاق الصورة"
                      onClick={() => setAdminLightboxPhoto(null)}
                      className="absolute -top-12 end-0 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <img
                      src={adminLightboxPhoto}
                      alt="معاينة صورة التقييم"
                      referrerPolicy="no-referrer"
                      className="w-full max-h-[80vh] object-contain rounded-2xl bg-[#0B1520]"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : activeSection === 'bookings' ? (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#64748B] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بالعميل أو الهاتف أو اللوحة أو السيارة أو الرمز..."
                    className="w-full min-h-[42px] ps-10 pe-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  />
                </div>
                <div className="flex gap-1 p-1 clay-inset rounded-xl overflow-x-auto no-scrollbar">
                  {(['all', 'confirmed', 'in_progress', 'completed', 'cancelled'] as const).map((key) => {
                    const active = statusFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStatusFilter(key)}
                        className={`min-h-[34px] px-3 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                          active ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                        }`}
                      >
                        {filterLabels[key]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="clay-card rounded-2xl overflow-hidden">
                {filteredBookings.length === 0 ? (
                  <p className="px-5 py-12 text-sm text-[#4B6175] text-center">
                    لا توجد حجوزات مطابقة لخيار البحث الحالي.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-start">
                      <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الحجز</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">العميل / الهاتف</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">بيانات السيارة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الخدمة والموعد</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الحالة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">المبلغ</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE6F0]">
                        {filteredBookings.map((b) => {
                          const st = statusStyle(b.status);
                          const busy = busyBookingId === b.id;
                          const customer = customerById.get(b.ownerId);
                          return (
                            <tr key={b.id} className="hover:bg-[#F5F9FC]">
                              <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                <p dir="ltr" className="font-mono text-xs font-semibold text-[#0F2130] text-start">
                                  {b.confirmationCode}
                                </p>
                                <p className="text-xs text-[#4B6175] mt-0.5 max-w-[180px] truncate">
                                  {b.locationAddress}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                <p className="font-medium text-[#0F2130]">
                                  {customer?.displayName ?? 'عميل غير معروف'}
                                </p>
                                {customer?.phone ? (
                                  <a
                                    href={`tel:${customer.phone}`}
                                    dir="ltr"
                                    className="inline-block font-mono text-xs text-[#0D5C75] hover:underline mt-0.5"
                                  >
                                    {formatSyrianPhone(customer.phone)}
                                  </a>
                                ) : (
                                  <p className="text-xs text-[#94A3B8] mt-0.5">—</p>
                                )}
                              </td>
                              <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                <p className="inline-flex items-center gap-2 font-medium text-[#0F2130]">
                                  <span
                                    className="w-3 h-3 rounded-full border border-[#CBD5E1]"
                                    style={{ backgroundColor: b.carSnapshot.colorHex }}
                                  />
                                  {b.carSnapshot.makeModel}
                                </p>
                                <p className="text-xs text-[#4B6175] mt-0.5">
                                  {getTypeOption(b.carSnapshot.vehicleType).label} ·{' '}
                                  {getSizeOption(b.carSnapshot.size).label} · {b.carSnapshot.color} ·{' '}
                                  <span dir="ltr" className="font-mono">{b.carSnapshot.plateNumber}</span>
                                </p>
                              </td>
                              <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                <p className="font-medium text-[#0F2130]">{b.packageName}</p>
                                <p className="text-xs text-[#4B6175] tabular-nums mt-0.5">
                                  {formatDateReadable(b.date)} · {b.timeSlot}
                                </p>
                              </td>
                              <td className="px-4 py-3.5 align-top whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-medium ${st.bgClass} ${st.textClass}`}>
                                  {st.label}
                                </span>
                              </td>
                              <td className="px-4 py-3.5 align-top text-end font-semibold text-[#0F2130] tabular-nums whitespace-nowrap">
                                {formatUsd(b.basePrice + b.sizeSurcharge + b.addonsTotal)}
                              </td>
                              <td className="px-4 py-3.5 align-top text-end whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {b.status === 'confirmed' && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleStatusChange(b, 'in_progress')}
                                      className="min-h-[34px] px-2.5 rounded-lg bg-[#FEF3C7] text-[#92400E] text-xs font-medium hover:bg-[#FDE68A] cursor-pointer"
                                    >
                                      بدء الغسيل
                                    </button>
                                  )}
                                  {(b.status === 'confirmed' || b.status === 'in_progress') && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleStatusChange(b, 'completed')}
                                        className="min-h-[34px] px-2.5 rounded-lg bg-[#DFF0F5] text-[#0D5C75] text-xs font-medium hover:bg-[#CDE5ED] cursor-pointer"
                                      >
                                        إكمال
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleStatusChange(b, 'cancelled')}
                                        className="min-h-[34px] px-2.5 rounded-lg text-[#B91C1C] text-xs font-medium hover:bg-[#FEE2E2] cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <p className="text-xs text-[#4B6175]">
                تغيير حالة أي حجز يرسل تلقائياً إشعاراً فورياً إلى حساب العميل.
              </p>
            </div>
          ) : activeSection === 'customers' ? (
            <div className="space-y-6">
              <div className="clay-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#DCE6F0] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F2130]">العملاء ({customers.length})</h2>
                    <p className="text-xs text-[#4B6175] mt-0.5">إضافة وإدارة حسابات العملاء وبطاقات الغسيل</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserFormError('');
                      setUserFormSuccess('');
                      setShowAddUserForm((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {showAddUserForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    <span>{showAddUserForm ? 'إغلاق النموذج' : 'إضافة مستخدم'}</span>
                  </button>
                </div>

                {showAddUserForm && (
                  <form
                    onSubmit={handleCreateUserSubmit}
                    className="p-5 bg-[#F4F8FB] border-b border-[#DCE6F0] space-y-4"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                      <label className="block">
                        <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">الاسم الكامل</span>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          placeholder="أحمد العلي"
                          value={newUserName}
                          onChange={(e) => setNewUserName(e.target.value)}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">البريد الإلكتروني</span>
                        <input
                          type="email"
                          required
                          dir="ltr"
                          maxLength={120}
                          placeholder="user@example.com"
                          value={newUserEmail}
                          onChange={(e) => setNewUserEmail(e.target.value)}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] text-start focus:outline-none focus:border-[#0D5C75]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">رقم الهاتف (سوريا)</span>
                        <input
                          type="tel"
                          dir="ltr"
                          inputMode="tel"
                          maxLength={20}
                          placeholder="09XX XXX XXX"
                          value={newUserPhone}
                          onChange={(e) => setNewUserPhone(e.target.value)}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] font-mono text-start focus:outline-none focus:border-[#0D5C75]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">رصيد الغسلات الابتدائي</span>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          step={1}
                          value={newUserCredits}
                          onChange={(e) => setNewUserCredits(e.target.value)}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] tabular-nums focus:outline-none focus:border-[#0D5C75]"
                        />
                      </label>
                      <label className="block">
                        <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">فئة العضوية</span>
                        <select
                          value={newUserTier}
                          onChange={(e) => setNewUserTier(e.target.value as UserProfile['tier'])}
                          className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                        >
                          <option value="standard">قياسية</option>
                          <option value="silver">فضية</option>
                          <option value="gold">ذهبية</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#4B6175]">
                        سيتم إصدار رقم بطاقة غسيل رقمية تلقائياً وحفظ ملف العميل في قاعدة البيانات.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddUserForm(false)}
                          className="min-h-[40px] px-4 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="submit"
                          disabled={creatingUser}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl clay-btn-primary text-xs font-semibold disabled:opacity-60 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{creatingUser ? 'جاري الإضافة...' : 'حفظ المستخدم'}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {userFormError && (
                  <p className="mx-5 mt-4 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">
                    {userFormError}
                  </p>
                )}
                {userFormSuccess && (
                  <p className="mx-5 mt-4 text-xs font-medium text-[#15803D] bg-[#DCFCE7] rounded-xl px-3.5 py-2.5">
                    {userFormSuccess}
                  </p>
                )}

                {customers.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-3">
                    <p className="text-sm text-[#4B6175]">لا يوجد عملاء مسجّلون بعد.</p>
                    <button
                      type="button"
                      onClick={() => setShowAddUserForm(true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>إضافة أول مستخدم</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-start">
                      <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الاسم</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">البريد الإلكتروني</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">رقم الهاتف</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">بطاقة الغسيل</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">الرصيد</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">إجمالي الغسلات</th>
                          <th className="px-4 py-3 whitespace-nowrap text-end">إدارة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE6F0]">
                        {customers.map((c) => {
                          const isEditing = editingUserId === c.uid;
                          const isSelf = c.uid === user.uid;
                          const isConfirmingDelete = confirmDeleteUserId === c.uid;
                          return (
                            <tr key={c.uid} className="hover:bg-[#F5F9FC]">
                              <td className="px-4 py-3 font-medium text-[#0F2130] whitespace-nowrap">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    maxLength={80}
                                    value={editUserName}
                                    onChange={(e) => setEditUserName(e.target.value)}
                                    className="w-40 min-h-[34px] px-2.5 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                                  />
                                ) : (
                                <div className="flex items-center gap-2">
                                  <span>{c.displayName}</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                      ROLE_DEFINITIONS[resolveEffectiveRole(c)].badgeClass
                                    }`}
                                  >
                                    {ROLE_DEFINITIONS[resolveEffectiveRole(c)].shortLabel}
                                  </span>
                                </div>
                                )}
                              </td>
                              <td dir="ltr" className="px-4 py-3 text-[#4B6175] whitespace-nowrap text-start">
                                {c.email}
                              </td>
                              <td dir="ltr" className="px-4 py-3 whitespace-nowrap text-start font-mono text-xs">
                                {isEditing ? (
                                  <input
                                    type="tel"
                                    dir="ltr"
                                    inputMode="tel"
                                    maxLength={20}
                                    placeholder="09XX XXX XXX"
                                    value={editUserPhone}
                                    onChange={(e) => setEditUserPhone(e.target.value)}
                                    className="w-36 min-h-[34px] px-2.5 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] font-mono text-start"
                                  />
                                ) : c.phone ? (
                                  <a
                                    href={`tel:${c.phone}`}
                                    className="text-[#0D5C75] hover:underline"
                                  >
                                    {formatSyrianPhone(c.phone)}
                                  </a>
                                ) : (
                                  <span className="text-[#94A3B8]">—</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {isEditing ? (
                                  <select
                                    value={editUserTier}
                                    onChange={(e) => setEditUserTier(e.target.value as UserProfile['tier'])}
                                    className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                                  >
                                    <option value="standard">قياسية</option>
                                    <option value="silver">فضية</option>
                                    <option value="gold">ذهبية</option>
                                  </select>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <span dir="ltr" className="font-mono text-xs text-[#0F2130]">
                                      {c.cardNumber}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-[#DFF0F5] text-[#0D5C75] text-[11px] font-medium">
                                      {TIER_LABELS[c.tier] || c.tier}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-end font-medium text-[#0F2130] tabular-nums whitespace-nowrap">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={500}
                                    step={1}
                                    value={editUserCredits}
                                    onChange={(e) => setEditUserCredits(e.target.value)}
                                    className="w-20 min-h-[34px] px-2 rounded-lg border border-[#DCE6F0] bg-white text-xs text-[#0F2130] text-end tabular-nums"
                                  />
                                ) : (
                                  c.washCredits
                                )}
                              </td>
                              <td className="px-4 py-3 text-end text-[#4B6175] tabular-nums whitespace-nowrap">
                                {c.totalWashes}
                              </td>
                              <td className="px-4 py-3 text-end whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  {isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={savingUser}
                                        onClick={() => void handleSaveUserEdit(c.uid)}
                                        className="min-h-[32px] min-w-[32px] rounded-lg bg-[#DCFCE7] text-[#15803D] inline-flex items-center justify-center hover:bg-[#BBF7D0] cursor-pointer"
                                        title="حفظ التعديلات"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingUserId(null)}
                                        className="min-h-[32px] min-w-[32px] rounded-lg bg-[#EEF4F9] text-[#4B6175] inline-flex items-center justify-center hover:bg-[#DCE6F0] cursor-pointer"
                                        title="إلغاء"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : isConfirmingDelete ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={deletingUserId === c.uid}
                                        onClick={() => void handleConfirmDeleteUser(c.uid)}
                                        className="min-h-[30px] px-2.5 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        {deletingUserId === c.uid ? 'جاري...' : 'تأكيد الحذف'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteUserId(null)}
                                        className="min-h-[30px] px-2 rounded-lg bg-[#EEF4F9] text-[#4B6175] text-[11px] cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => startEditUser(c)}
                                        className="min-h-[32px] min-w-[32px] rounded-lg text-[#0D5C75] hover:bg-[#DFF0F5] inline-flex items-center justify-center cursor-pointer"
                                        title="تعديل بيانات المستخدم"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      {!isSelf && canManageRoles && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingUserId(null);
                                            setConfirmDeleteUserId(c.uid);
                                          }}
                                          className="min-h-[32px] min-w-[32px] rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] inline-flex items-center justify-center cursor-pointer"
                                          title="حذف ملف المستخدم"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="clay-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#DCE6F0] flex items-center gap-2.5">
                  <ClayIcon name="car" size="md" elevated />
                  <h2 className="text-base font-semibold text-[#0F2130]">السيارات المحفوظة ({vehicles.length})</h2>
                </div>
                {vehicles.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-[#4B6175] text-center">لا توجد سيارات محفوظة بعد.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-start">
                      <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                        <tr>
                          <th className="px-4 py-3 whitespace-nowrap text-start">الموديل</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">النوع والحجم</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">اللون</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">اللوحة</th>
                          <th className="px-4 py-3 whitespace-nowrap text-start">ملاحظات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE6F0]">
                        {vehicles.map((v) => (
                          <tr key={v.id} className="hover:bg-[#F5F9FC]">
                            <td className="px-4 py-3 font-medium text-[#0F2130] whitespace-nowrap">
                              {v.year} {v.makeModel}
                            </td>
                            <td className="px-4 py-3 text-[#4B6175] whitespace-nowrap">
                              {getTypeOption(v.vehicleType).label} · {getSizeOption(v.size).label}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-2 text-[#0F2130]">
                                <span
                                  className="w-3 h-3 rounded-full border border-[#CBD5E1]"
                                  style={{ backgroundColor: v.colorHex }}
                                />
                                {v.color}
                              </span>
                            </td>
                            <td dir="ltr" className="px-4 py-3 font-mono text-xs text-[#0F2130] whitespace-nowrap text-start">
                              {v.plateNumber}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#4B6175] max-w-[220px] truncate">
                              {v.notes || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeSection === 'roles' ? (
            <AdminRolesPanel
              currentUser={user}
              customers={customers}
              onCreateUser={onCreateUser}
              onUpdateUserRole={onUpdateUserRole}
            />
          ) : activeSection === 'schedule' ? (
            <AdminSchedulePanel
              availability={availability}
              onSave={onSaveAvailability}
            />
          ) : (
            <div className="max-w-2xl clay-card rounded-[28px] p-6 space-y-5">
              <div className="flex items-center gap-3">
                <ClayIcon name="bell" size="lg" elevated />
                <div>
                  <h2 className="text-base font-semibold text-[#0F2130]">إرسال إشعار للعميل</h2>
                  <p className="text-xs text-[#4B6175] mt-0.5">
                    أرسل تنبيهاً فورياً مباشرة إلى صندوق إشعارات العميل داخل تطبيق <bdi dir="ltr">Dar &amp; Car</bdi>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {ALERT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setAlertTitle(preset.title);
                      setAlertBody(preset.body);
                      setAlertCategory(preset.category);
                    }}
                    className="min-h-[36px] px-3 rounded-xl clay-btn-soft text-xs font-medium text-[#0F2130] cursor-pointer"
                  >
                    قالب: {preset.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendAlert} className="space-y-4">
                <label className="block">
                  <span className="block text-sm font-medium text-[#0F2130] mb-1.5">المستلم</span>
                  <select
                    value={recipientId || customers[0]?.uid || user.uid}
                    onChange={(e) => setRecipientId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  >
                    {customers.map((c) => (
                      <option key={c.uid} value={c.uid}>
                        {c.displayName}
                        {c.phone ? ` — ${formatSyrianPhone(c.phone)}` : ` (${c.email})`}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-sm font-medium text-[#0F2130] mb-1.5">التصنيف</span>
                    <select
                      value={alertCategory}
                      onChange={(e) => setAlertCategory(e.target.value as NotificationCategory)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                    >
                      <option value="status">حالة الغسيل والمسار</option>
                      <option value="booking">تحديث حجز</option>
                      <option value="card">عرض بطاقة الغسيل</option>
                      <option value="system">إعلان عام</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-[#0F2130] mb-1.5">العنوان</span>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.notifTitleMax}
                      placeholder="سيارتك جاهزة الآن"
                      value={alertTitle}
                      onChange={(e) => setAlertTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block text-sm font-medium text-[#0F2130] mb-1.5">نص الرسالة</span>
                  <textarea
                    required
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.notifBodyMax}
                    placeholder="اكتب رسالة واضحة للعميل..."
                    value={alertBody}
                    onChange={(e) => setAlertBody(e.target.value)}
                    className="w-full p-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  />
                </label>

                {alertFeedback && (
                  <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] rounded-xl px-3.5 py-2.5">
                    {alertFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={sendingAlert}
                  className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingAlert ? 'جاري الإرسال...' : 'إرسال الإشعار'}</span>
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
