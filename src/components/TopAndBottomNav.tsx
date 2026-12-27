import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import type { ClayIconName } from '../lib/catalog.ts';
import type { AppTab, UserProfile } from '../types/models.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { ClayIcon } from './ClayIcon.tsx';

interface NavProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  upcomingCount: number;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenAdmin: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const TABS: { id: Exclude<AppTab, 'admin'>; label: string; mobileLabel: string; iconName: ClayIconName }[] = [
  { id: 'book', label: 'الحجز', mobileLabel: 'الحجز', iconName: 'wash' },
  { id: 'garage', label: 'مرآبي', mobileLabel: 'مرآبي', iconName: 'car' },
  { id: 'bookings', label: 'مواعيدي', mobileLabel: 'مواعيدي', iconName: 'calendar' },
  { id: 'card', label: 'بطاقة الغسيل', mobileLabel: 'البطاقة', iconName: 'card' },
];

export function TopNav({
  activeTab,
  onTabChange,
  user,
  profile,
  isAdmin,
  unreadNotifications,
  onOpenNotifications,
  onOpenAdmin,
  onSignIn,
  onSignOut,
}: NavProps) {
  return (
    <>
      {/* Desktop Top Bar — claymorphic floating bar */}
      <header className="hidden lg:block sticky top-0 z-30 clay-nav border-b">
        <div className="max-w-6xl mx-auto h-[72px] px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => onTabChange('book')}
            className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogo size="sm" />
          </button>

          <nav className="flex items-center gap-1.5 p-1.5 rounded-2xl clay-inset">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'clay-btn-soft text-[#0D5C75]'
                      : 'text-[#4B6175] hover:text-[#0F2130]'
                  }`}
                >
                  <ClayIcon
                    name={tab.iconName}
                    size="xs"
                    className={`transition-transform ${active ? 'scale-110' : 'opacity-85'}`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 min-h-[42px] px-3.5 rounded-2xl clay-btn-soft text-xs font-semibold text-[#0D5C75] whitespace-nowrap shrink-0 cursor-pointer"
                title="الدخول إلى لوحة الإدارة"
              >
                <ClayIcon name="shield" size="xs" />
                <span>لوحة الإدارة</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`الإشعارات${unreadNotifications > 0 ? `، ${unreadNotifications} غير مقروءة` : ''}`}
              className="relative min-h-[42px] min-w-[42px] rounded-2xl clay-btn-soft flex items-center justify-center text-[#0F2130] cursor-pointer"
            >
              <ClayIcon name="bell" size="sm" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -start-1 min-w-[19px] h-[19px] px-1 rounded-full bg-[#0D5C75] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`تسجيل الخروج (${profile?.email || user.email || ''})`}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-2xl clay-btn-soft text-sm font-medium text-[#0F2130] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="truncate max-w-[130px]">
                  {profile?.displayName?.split(' ')[0] || user.displayName?.split(' ')[0] || 'حسابي'}
                </span>
                <LogOut className="w-4 h-4 text-[#4B6175]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center justify-center min-h-[42px] px-5 rounded-2xl clay-btn-primary text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                تسجيل الدخول
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar */}
      <header className="lg:hidden sticky top-0 z-30 h-[64px] px-3.5 clay-nav border-b flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onTabChange('book')}
          className="inline-flex items-center whitespace-nowrap shrink-0"
        >
          <BrandLogo size="xs" />
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="دخول لوحة الإدارة"
              title="دخول لوحة الإدارة"
              className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 rounded-2xl clay-btn-soft text-[11px] font-semibold text-[#0D5C75] whitespace-nowrap shrink-0"
            >
              <ClayIcon name="shield" size="xs" />
              <span>الإدارة</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`الإشعارات${unreadNotifications > 0 ? `، ${unreadNotifications} غير مقروءة` : ''}`}
            className="relative min-h-[38px] min-w-[38px] rounded-2xl clay-btn-soft flex items-center justify-center text-[#0F2130]"
          >
            <ClayIcon name="bell" size="sm" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-0.5 -start-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0D5C75] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 min-h-[38px] px-2.5 rounded-2xl clay-btn-soft text-xs font-medium text-[#4B6175] whitespace-nowrap shrink-0"
            >
              <span className="truncate max-w-[68px]">
                {profile?.displayName?.split(' ')[0] || 'خروج'}
              </span>
              <LogOut className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-2xl clay-btn-primary text-xs font-semibold whitespace-nowrap shrink-0"
            >
              دخول
            </button>
          )}
        </div>
      </header>
    </>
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
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 clay-bottom-nav rounded-t-[26px] pb-safe"
    >
      <div className="grid grid-cols-4 h-[82px] px-2 items-center gap-1">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative flex flex-col items-center justify-center min-h-[66px] rounded-2xl transition-all cursor-pointer ${
                active ? 'text-[#0D5C75]' : 'text-[#5A7084]'
              }`}
            >
              <ClayIcon
                name={tab.iconName}
                size="md"
                frameless
                className={`transition-transform duration-150 ${active ? 'scale-110 -translate-y-0.5' : 'opacity-85'}`}
              />
              <span className={`text-[11px] tracking-tight mt-0.5 whitespace-nowrap ${active ? 'font-bold' : 'font-semibold'}`}>
                {tab.mobileLabel}
                {tab.id === 'bookings' && upcomingCount > 0 ? ` (${upcomingCount})` : ''}
              </span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-1 w-5 h-1 rounded-full bg-[#0D5C75]"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
