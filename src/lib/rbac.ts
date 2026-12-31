import type { AdminPermission, StaffAccessRecord, UserProfile, UserRole } from '../types/models.ts';
import { isAuthorizedAdminEmail } from './catalog.ts';

export const ALL_ROLES: UserRole[] = ['customer', 'staff', 'manager', 'super_admin'];

export const ALL_PERMISSIONS: AdminPermission[] = [
  'view_overview',
  'manage_bookings',
  'manage_customers',
  'manage_sectors',
  'manage_schedule',
  'send_alerts',
  'manage_roles',
];

export interface RoleDefinition {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  defaultPermissions: AdminPermission[];
  badgeClass: string;
}

export interface PermissionDefinition {
  id: AdminPermission;
  label: string;
  description: string;
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    label: 'مدير عام',
    shortLabel: 'مدير عام',
    description: 'صلاحيات كاملة لإدارة النظام والمستخدمين والأدوار والقطاعات.',
    defaultPermissions: [...ALL_PERMISSIONS],
    badgeClass: 'bg-[#0D1B24] text-white',
  },
  manager: {
    id: 'manager',
    label: 'مدير عمليات',
    shortLabel: 'مدير عمليات',
    description: 'إدارة الحجوزات والعملاء وقطاعات دمشق والعمال والجدول والإشعارات.',
    defaultPermissions: [
      'view_overview',
      'manage_bookings',
      'manage_customers',
      'manage_sectors',
      'manage_schedule',
      'send_alerts',
    ],
    badgeClass: 'bg-[#DFF0F5] text-[#0D5C75]',
  },
  staff: {
    id: 'staff',
    label: 'موظف غسيل',
    shortLabel: 'موظف',
    description: 'عرض النظرة العامة ومتابعة الحجوزات وتحديث حالة الغسيل.',
    defaultPermissions: ['view_overview', 'manage_bookings'],
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
  customer: {
    id: 'customer',
    label: 'عميل',
    shortLabel: 'عميل',
    description: 'حساب عميل عادي للحجز وإدارة السيارات وبطاقة الغسيل فقط.',
    defaultPermissions: [],
    badgeClass: 'bg-[#EEF4F9] text-[#4B6175]',
  },
};

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    id: 'view_overview',
    label: 'عرض النظرة العامة',
    description: 'الاطلاع على الإحصائيات والإيرادات وتقييمات العملاء.',
  },
  {
    id: 'manage_bookings',
    label: 'إدارة الحجوزات والتوجيه',
    description: 'عرض الحجوزات وتغيير حالتها وتوجيه الطلب للعمال عبر واتساب.',
  },
  {
    id: 'manage_customers',
    label: 'إدارة العملاء والسيارات',
    description: 'إضافة وتعديل بيانات العملاء ورصيد الغسلات ومشاهدة السيارات.',
  },
  {
    id: 'manage_sectors',
    label: 'القطاعات والعمال',
    description: 'إدارة قطاعات العمل في دمشق ومساحاتها وتوزيع السيارات والدراجات والعمال.',
  },
  {
    id: 'manage_schedule',
    label: 'الأوقات المتاحة',
    description: 'تحديد أوقات العمل اليومية واستثناءات التواريخ.',
  },
  {
    id: 'send_alerts',
    label: 'إرسال الإشعارات',
    description: 'إرسال تنبيهات ورسائل مباشرة إلى حسابات العملاء.',
  },
  {
    id: 'manage_roles',
    label: 'الأدوار والصلاحيات',
    description: 'تعيين أدوار المستخدمين وتعديل صلاحيات الوصول للوحة الإدارة.',
  },
];

export function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && ALL_ROLES.includes(value as UserRole);
}

export function sanitizePermissions(raw: unknown, role: UserRole): AdminPermission[] {
  if (role === 'customer') return [];
  if (role === 'super_admin') return [...ALL_PERMISSIONS];
  if (!Array.isArray(raw)) return [...ROLE_DEFINITIONS[role].defaultPermissions];
  const validSet = new Set<AdminPermission>();
  for (const item of raw) {
    if (typeof item === 'string' && ALL_PERMISSIONS.includes(item as AdminPermission)) {
      if (item === 'manage_roles') continue; // Only super_admin grants role management
      validSet.add(item as AdminPermission);
    }
  }
  return Array.from(validSet);
}

export function resolveEffectiveRole(
  profile?: Pick<UserProfile, 'email' | 'role'> | null,
  staffAccess?: StaffAccessRecord | null,
): UserRole {
  if (isAuthorizedAdminEmail(profile?.email)) return 'super_admin';
  if (staffAccess?.role && isValidRole(staffAccess.role)) return staffAccess.role;
  if (profile?.role && isValidRole(profile.role)) return profile.role;
  return 'customer';
}

export function resolveEffectivePermissions(
  email?: string | null,
  staffAccess?: StaffAccessRecord | null,
): AdminPermission[] {
  if (isAuthorizedAdminEmail(email)) return [...ALL_PERMISSIONS];
  if (!staffAccess) return [];
  if (staffAccess.role === 'super_admin') return [...ALL_PERMISSIONS];
  return sanitizePermissions(staffAccess.permissions, staffAccess.role);
}

export function hasAdminPermission(
  email: string | null | undefined,
  staffAccess: StaffAccessRecord | null | undefined,
  perm: AdminPermission,
): boolean {
  if (isAuthorizedAdminEmail(email)) return true;
  const perms = resolveEffectivePermissions(email, staffAccess);
  return perms.includes(perm);
}

export function canAccessAdminPortal(
  email: string | null | undefined,
  staffAccess: StaffAccessRecord | null | undefined,
): boolean {
  if (isAuthorizedAdminEmail(email)) return true;
  return Boolean(staffAccess && resolveEffectivePermissions(email, staffAccess).length > 0);
}

export function getPermissionLabel(perm: AdminPermission): string {
  return PERMISSION_DEFINITIONS.find((p) => p.id === perm)?.label ?? perm;
}
