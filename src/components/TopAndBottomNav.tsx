import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, LogOut, ShieldCheck, User, Wrench } from 'lucide-react';
import type { ClayIconName } from '../lib/catalog.ts';
import type { AppTab, AppUser, UserProfile } from '../types/models.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { ClayIcon } from './ClayIcon.tsx';

interface NavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  user: AppUser | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  showStaffApp?: boolean;
  upcomingCount: number;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenAdmin: () => void;
  onOpenStaffApp?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const TABS: {
  id: Exclude<AppTab, 'admin'>;
  label: string;
  mobileLabel: string;
  iconName?: ClayIconName;
}[] = [
  { id: 'book', label: 'الحجز', mobileLabel: 'الحجز', iconName: 'wash' },
  { id: 'garage', label: 'مرآبي', mobileLabel: 'مرآبي', iconName: 'car' },
  { id: 'bookings', label: 'مواعيدي', mobileLabel: 'مواعيدي', iconName: 'calendar' },
  { id: 'card', label: 'بطاقة الغسيل', mobileLabel: 'البطاقة', iconName: 'card' },
  { id: 'account', label: 'حسابي', mobileLabel: 'حسابي' },
];

export function TopNav({
  activeTab,
  onTabChange,
  user,
  profile,
  isAdmin,
  showStaffApp = false,
  upcomingCount,
  unreadNotifications,
  onOpenNotifications,
  onOpenAdmin,
  onOpenStaffApp,
  onSignIn,
  onSignOut,
}: NavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const hasPortals = isAdmin || (showStaffApp && Boolean(onOpenStaffApp));

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const firstName =
    profile?.displayName?.split(' ')[0] ||
    user?.displayName?.split(' ')[0] ||
    'حسابي';

  return (
    <header className="sticky top-0 z-30 clay-nav border-b border-white/80">
      <div className="max-w-7xl mx-auto h-[58px] sm:h-[64px] lg:h-[68px] px-3.5 sm:px-5 lg:px-6 flex items-center justify-between gap-3 lg:gap-6">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('book')}
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D5C75]/40 rounded-xl"
          aria-label="العودة إلى الرئيسية - Dar & Car"
        >
          <span className="sm:hidden">
            <BrandLogo size="xs" />
          </span>
          <span className="hidden sm:inline-flex">
            <BrandLogo size="sm" />
          </span>
        </button>

        {/* Zone 2: Primary navigation (Desktop only; mobile/tablet use bottom nav) */}
        <nav
          aria-label="أقسام التطبيق"
          className="hidden lg:flex items-center gap-1 xl:gap-1.5 p-1 rounded-2xl clay-inset shrink-0"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 xl:gap-2 min-h-[38px] px-2.5 xl:px-3.5 rounded-xl text-[13px] xl:text-sm font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'clay-btn-soft text-[#0D5C75] font-semibold'
                    : 'text-[#4B6175] hover:text-[#0F2130]'
                }`}
              >
                {tab.iconName ? (
                  <ClayIcon
                    name={tab.iconName}
                    size="xs"
                    className={`transition-transform ${active ? 'scale-105' : 'opacity-85'}`}
                  />
                ) : (
                  <User className="w-4 h-4 shrink-0" />
                )}
                <span>{tab.label}</span>
                {tab.id === 'bookings' && upcomingCount > 0 && (
                  <span className="text-[11px] font-bold text-[#0D5C75] tabular-nums">
                    ({upcomingCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Organized actions & portal controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Desktop / Tablet inline portal links */}
          {hasPortals && (
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              {showStaffApp && onOpenStaffApp && (
                <button
                  type="button"
                  onClick={onOpenStaffApp}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 xl:px-3 rounded-2xl clay-btn-soft text-xs font-semibold text-[#0F766E] whitespace-nowrap shrink-0 cursor-pointer"
                  title="تطبيق العامل الميداني"
                  aria-label="تطبيق العامل الميداني"
                >
                  <Wrench className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline lg:hidden xl:inline">تطبيق العامل</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 xl:px-3 rounded-2xl clay-btn-soft text-xs font-semibold text-[#0D5C75] whitespace-nowrap shrink-0 cursor-pointer"
                  title="لوحة الإدارة"
                  aria-label="لوحة الإدارة"
                >
                  <ClayIcon name="shield" size="xs" />
                  <span className="hidden md:inline lg:hidden xl:inline">الإدارة</span>
                </button>
              )}
              <span aria-hidden="true" className="hidden lg:block h-6 w-px bg-[#CBD8E4] mx-0.5" />
            </div>
          )}

          {/* Mobile compact portals dropdown (keeps 360px headers airy & uncluttered) */}
          {hasPortals && (
            <div ref={menuRef} className="relative sm:hidden">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="بوابات الإدارة والعامل"
                className={`min-h-[38px] min-w-[38px] rounded-2xl clay-btn-soft flex items-center justify-center cursor-pointer ${
                  menuOpen ? 'text-[#0D5C75]' : 'text-[#334A5E]'
                }`}
              >
                <LayoutGrid className="w-[18px] h-[18px]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute end-0 top-[calc(100%+8px)] w-48 rounded-2xl clay-card p-1.5 z-50 border border-white/90"
                >
                  {isAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAdmin();
                      }}
                      className="w-full flex items-center gap-2.5 min-h-[42px] px-3 rounded-xl text-xs font-semibold text-[#0D5C75] hover:bg-[#EAF3F8] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>لوحة الإدارة</span>
                    </button>
                  )}
                  {showStaffApp && onOpenStaffApp && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenStaffApp();
                      }}
                      className="w-full flex items-center gap-2.5 min-h-[42px] px-3 rounded-xl text-xs font-semibold text-[#0F766E] hover:bg-[#E7F5F2] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Wrench className="w-4 h-4 shrink-0" />
                      <span>تطبيق العامل</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Notifications button */}
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`الإشعارات${unreadNotifications > 0 ? `، ${unreadNotifications} غير مقروءة` : ''}`}
            className="relative min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] rounded-2xl clay-btn-soft flex items-center justify-center text-[#0F2130] shrink-0 cursor-pointer"
          >
            <ClayIcon name="bell" size="sm" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -start-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0D5C75] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm pointer-events-none">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          {/* Account / Sign-in action */}
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`تسجيل الخروج (${profile?.email || user.email || ''})`}
              aria-label={`تسجيل الخروج (${firstName})`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-2xl clay-btn-soft text-xs sm:text-sm font-medium text-[#0F2130] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="truncate max-w-[64px] sm:max-w-[110px]">
                {firstName}
              </span>
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4B6175] shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center min-h-[38px] sm:min-h-[40px] px-3.5 sm:px-4.5 rounded-2xl clay-btn-primary text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">دخول</span>
              <span className="hidden sm:inline">تسجيل الدخول</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activeTab,
  onTabChange,
  upcomingCount,
}: Pick<NavProps, 'activeTab' | 'onTabChange' | 'upcomingCount'>) {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 clay-bottom-nav rounded-t-[24px] pb-safe border-t border-white/80"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 h-[66px] px-1.5 items-center gap-1">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onTabChange(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[54px] px-1 rounded-2xl transition-all cursor-pointer ${
                active
                  ? 'text-[#0D5C75] bg-[#E3F1F6]/70'
                  : 'text-[#5A7084] hover:text-[#0F2130]'
              }`}
            >
              {tab.iconName ? (
                <ClayIcon
                  name={tab.iconName}
                  size="sm"
                  frameless
                  className={`transition-transform duration-150 ${active ? 'scale-110 -translate-y-0.5' : 'opacity-85'}`}
                />
              ) : (
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center transition-transform duration-150 ${
                    active ? 'bg-[#D6ECF3] text-[#0D5C75] scale-105' : 'bg-[#EEF4F9] text-[#5A7084]'
                  }`}
                >
                  <User className="w-[18px] h-[18px]" />
                </span>
              )}
              <span
                className={`text-[10px] sm:text-[11px] leading-tight tracking-tight whitespace-nowrap ${
                  active ? 'font-bold text-[#0D5C75]' : 'font-semibold'
                }`}
              >
                {tab.mobileLabel}
                {tab.id === 'bookings' && upcomingCount > 0 ? ` (${upcomingCount})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
