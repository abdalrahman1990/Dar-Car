import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { ClayIconName } from '../lib/catalog.ts';
import type { NotificationCategory, NotificationItem } from '../types/models.ts';
import { ClayIcon } from './ClayIcon.tsx';

interface NotificationDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  loading: boolean;
  signedIn: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function categoryIconName(cat: NotificationCategory): ClayIconName {
  switch (cat) {
    case 'booking':
      return 'calendar';
    case 'card':
      return 'card';
    case 'status':
      return 'wash';
    case 'system':
    default:
      return 'bell';
  }
}

function formatNotifTime(item: NotificationItem): string {
  try {
    const dt = item.createdAt?.toDate ? item.createdAt.toDate() : null;
    if (!dt) return 'الآن';
    const diffMs = Date.now() - dt.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return `منذ ${mins} د`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} س`;
    return dt.toLocaleDateString('ar-u-nu-latn', { month: 'short', day: 'numeric' });
  } catch {
    return 'مؤخراً';
  }
}

export function NotificationDrawer({
  open,
  notifications,
  loading,
  signedIn,
  onClose,
  onSignIn,
  onMarkRead,
  onMarkAllRead,
  onDelete,
}: NotificationDrawerProps) {
  const [browserPerm, setBrowserPerm] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const requestBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      setBrowserPerm('denied');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-drawer-title"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative w-full max-w-md bg-[#F4F8FC] h-full border-s border-white/80 shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#DCE6F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ClayIcon name="bell" size="md" elevated />
            <div>
              <h2 id="notif-drawer-title" className="text-base font-semibold text-[#0F2130]">
                الإشعارات
              </h2>
              <p className="text-xs text-[#4B6175] tabular-nums">
                {signedIn
                  ? unreadCount === 0
                    ? 'لا توجد إشعارات غير مقروءة'
                    : `${unreadCount} غير مقروءة`
                  : 'سجّل الدخول لتلقي التنبيهات'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {signedIn && unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#0D5C75] hover:bg-[#DFF0F5] cursor-pointer whitespace-nowrap"
              >
                قراءة الكل
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الإشعارات"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-2xl clay-btn-soft text-[#4B6175] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {signedIn && browserPerm === 'default' && (
          <div className="mx-4 mt-4 p-3.5 rounded-2xl clay-card-sm flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F2130]">تفعيل تنبيهات المتصفح</p>
              <p className="text-xs text-[#4B6175] mt-0.5">
                احصل على إشعار فوري عند بدء أو اكتمال غسيل سيارتك.
              </p>
            </div>
            <button
              type="button"
              onClick={requestBrowserAlerts}
              className="min-h-[36px] px-3 rounded-xl clay-btn-primary text-xs font-semibold shrink-0 cursor-pointer"
            >
              تفعيل
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {!signedIn ? (
            <div className="py-16 text-center">
              <div className="flex justify-center mb-4">
                <ClayIcon name="bell" size="xl" elevated />
              </div>
              <p className="text-sm font-semibold text-[#0F2130]">تابع حالة سيارتك لحظة بلحظة</p>
              <p className="text-xs text-[#4B6175] mt-1.5 max-w-xs mx-auto">
                سجّل الدخول لتلقي تأكيدات الحجز وتحديثات المسار وإيصالات بطاقة الغسيل.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignIn();
                }}
                className="mt-5 min-h-[44px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
              >
                تسجيل الدخول عبر Google
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-20 rounded-2xl clay-card-sm animate-pulse" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-16 text-center">
              <div className="flex justify-center mb-3">
                <ClayIcon name="bell" size="xl" elevated />
              </div>
              <p className="text-sm font-semibold text-[#0F2130]">لا توجد إشعارات حالياً</p>
              <p className="text-xs text-[#4B6175] mt-1">
                ستظهر التحديثات هنا عند حجز أو تعديل أي موعد.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {notifications.map((item) => {
                const iconName = categoryIconName(item.category);
                return (
                  <li
                    key={item.id}
                    className={`rounded-2xl p-3.5 transition-all ${
                      item.read ? 'clay-card-sm' : 'clay-card-active'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <ClayIcon
                        name={iconName}
                        size="md"
                        elevated={!item.read}
                        className={item.read ? 'opacity-75' : ''}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.read) void onMarkRead(item.id);
                        }}
                        className="flex-1 min-w-0 text-start cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold text-[#0F2130] truncate">
                            {item.title}
                          </p>
                          <span className="text-[11px] text-[#4B6175] tabular-nums shrink-0">
                            {formatNotifTime(item)}
                          </span>
                        </div>
                        <p className="text-xs text-[#4B6175] mt-1 leading-relaxed">{item.body}</p>
                        {!item.read && (
                          <p className="text-[11px] font-medium text-[#0D5C75] mt-1.5">
                            غير مقروء · اضغط لتحديد كمقروء
                          </p>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="حذف الإشعار"
                        onClick={() => void onDelete(item.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
