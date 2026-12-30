import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { isAuthorizedAdminEmail } from '../lib/catalog.ts';
import {
  ALL_PERMISSIONS,
  ALL_ROLES,
  getPermissionLabel,
  PERMISSION_DEFINITIONS,
  ROLE_DEFINITIONS,
  resolveEffectiveRole,
  sanitizePermissions,
} from '../lib/rbac.ts';
import { formatSyrianPhone } from '../lib/syriaPhone.ts';
import type { AdminPermission, AppUser, UserProfile, UserRole } from '../types/models.ts';

interface AdminRolesPanelProps {
  currentUser: AppUser;
  customers: UserProfile[];
  onCreateUser: (input: {
    displayName: string;
    email: string;
    phone?: string;
    washCredits: number;
    tier: UserProfile['tier'];
    role?: UserRole;
    permissions?: AdminPermission[];
  }) => Promise<UserProfile>;
  onUpdateUserRole: (
    uid: string,
    email: string,
    role: UserRole,
    permissions: AdminPermission[],
  ) => Promise<void>;
}

export function AdminRolesPanel({
  currentUser,
  customers,
  onCreateUser,
  onUpdateUserRole,
}: AdminRolesPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draftRole, setDraftRole] = useState<UserRole>('customer');
  const [draftPerms, setDraftPerms] = useState<AdminPermission[]>([]);
  const [savingUid, setSavingUid] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCredits, setNewCredits] = useState('0');
  const [newTier, setNewTier] = useState<UserProfile['tier']>('standard');
  const [newRole, setNewRole] = useState<UserRole>('staff');
  const [newPerms, setNewPerms] = useState<AdminPermission[]>([
    ...ROLE_DEFINITIONS.staff.defaultPermissions,
  ]);
  const [creating, setCreating] = useState(false);

  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  const roleCounts = useMemo(() => {
    const counts: Record<UserRole, number> = {
      super_admin: 0,
      manager: 0,
      staff: 0,
      customer: 0,
    };
    for (const c of customers) {
      counts[resolveEffectiveRole(c)] += 1;
    }
    return counts;
  }, [customers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const compactQ = q.replace(/[\s\-()]/g, '');
    return customers.filter((c) => {
      const effectiveRole = resolveEffectiveRole(c);
      if (roleFilter !== 'all' && effectiveRole !== roleFilter) return false;
      if (!q) return true;
      const hay = `${c.displayName} ${c.email} ${c.cardNumber}`.toLowerCase();
      const phoneRaw = (c.phone ?? '').toLowerCase();
      const phoneLocal = phoneRaw.replace('+963', '0');
      return (
        hay.includes(q) ||
        (compactQ.length > 0 && (phoneRaw.includes(compactQ) || phoneLocal.includes(compactQ)))
      );
    });
  }, [customers, searchQuery, roleFilter]);

  const openEditor = (user: UserProfile) => {
    setFeedbackError('');
    setFeedbackSuccess('');
    const role = resolveEffectiveRole(user);
    const perms =
      role === 'super_admin'
        ? [...ALL_PERMISSIONS]
        : role === 'customer'
          ? []
          : user.permissions && user.permissions.length > 0
            ? sanitizePermissions(user.permissions, role)
            : [...ROLE_DEFINITIONS[role].defaultPermissions];
    setEditingUid(user.uid);
    setDraftRole(role);
    setDraftPerms(perms);
  };

  const handleDraftRoleChange = (nextRole: UserRole) => {
    setDraftRole(nextRole);
    setDraftPerms([...ROLE_DEFINITIONS[nextRole].defaultPermissions]);
  };

  const toggleDraftPerm = (perm: AdminPermission) => {
    if (draftRole === 'super_admin' || draftRole === 'customer') return;
    if (perm === 'manage_roles') return;
    setDraftPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleSaveRole = async (target: UserProfile) => {
    setFeedbackError('');
    setFeedbackSuccess('');
    setSavingUid(target.uid);
    try {
      const finalPerms =
        draftRole === 'super_admin'
          ? [...ALL_PERMISSIONS]
          : draftRole === 'customer'
            ? []
            : sanitizePermissions(draftPerms, draftRole);
      await onUpdateUserRole(target.uid, target.email, draftRole, finalPerms);
      setEditingUid(null);
      setFeedbackSuccess(
        `تم تحديث دور «${target.displayName}» إلى «${ROLE_DEFINITIONS[draftRole].label}» وحفظ الصلاحيات في السحابة.`,
      );
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر حفظ الدور والصلاحيات.');
    } finally {
      setSavingUid(null);
    }
  };

  const handleNewRoleChange = (nextRole: UserRole) => {
    setNewRole(nextRole);
    setNewPerms([...ROLE_DEFINITIONS[nextRole].defaultPermissions]);
  };

  const toggleNewPerm = (perm: AdminPermission) => {
    if (newRole === 'super_admin' || newRole === 'customer') return;
    if (perm === 'manage_roles') return;
    setNewPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedbackError('');
    setFeedbackSuccess('');
    setCreating(true);
    try {
      const created = await onCreateUser({
        displayName: newName,
        email: newEmail,
        phone: newPhone.trim() || undefined,
        washCredits: Number(newCredits),
        tier: newTier,
        role: newRole,
        permissions:
          newRole === 'super_admin'
            ? [...ALL_PERMISSIONS]
            : newRole === 'customer'
              ? []
              : sanitizePermissions(newPerms, newRole),
      });
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewCredits('0');
      setNewTier('standard');
      setNewRole('staff');
      setNewPerms([...ROLE_DEFINITIONS.staff.defaultPermissions]);
      setShowAddForm(false);
      setFeedbackSuccess(
        `تمت إضافة «${created.displayName}» بدور «${ROLE_DEFINITIONS[newRole].label}» وحفظه مباشرة في قاعدة البيانات.`,
      );
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'تعذر إنشاء المستخدم.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Role Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {ALL_ROLES.map((roleId) => {
          const def = ROLE_DEFINITIONS[roleId];
          const active = roleFilter === roleId;
          return (
            <button
              key={roleId}
              type="button"
              onClick={() => setRoleFilter((prev) => (prev === roleId ? 'all' : roleId))}
              className={`clay-card rounded-2xl p-4 text-start transition-colors cursor-pointer border ${
                active ? 'border-[#0D5C75] bg-[#F0F7FA]' : 'border-transparent hover:border-[#DCE6F0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${def.badgeClass}`}>
                  {def.shortLabel}
                </span>
                <span className="text-xl font-bold text-[#0F2130] tabular-nums">
                  {roleCounts[roleId]}
                </span>
              </div>
              <p className="text-[11px] text-[#4B6175] mt-2 leading-relaxed line-clamp-2">
                {def.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Roles & Users Card */}
      <div className="clay-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE6F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#DFF0F5] text-[#0D5C75] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0F2130]">
                المستخدمون والأدوار والصلاحيات ({filteredUsers.length})
              </h2>
              <p className="text-xs text-[#4B6175] mt-0.5">
                عدّل أدوار الفريق وصلاحيات الوصول إلى أقسام لوحة الإدارة مباشرةً في Cloud Firestore
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFeedbackError('');
              setFeedbackSuccess('');
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>{showAddForm ? 'إغلاق النموذج' : 'إضافة مستخدم بدور'}</span>
          </button>
        </div>

        {/* Add User with Role Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateSubmit}
            className="p-5 bg-[#F4F8FB] border-b border-[#DCE6F0] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">الاسم الكامل</span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="مثال: سامر الخطيب"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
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
                  placeholder="staff@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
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
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] font-mono text-start focus:outline-none focus:border-[#0D5C75]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">الدور الوظيفي</span>
                <select
                  value={newRole}
                  onChange={(e) => handleNewRoleChange(e.target.value as UserRole)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_DEFINITIONS[r].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">رصيد الغسلات</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={1}
                  value={newCredits}
                  onChange={(e) => setNewCredits(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] tabular-nums focus:outline-none focus:border-[#0D5C75]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">فئة البطاقة</span>
                <select
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value as UserProfile['tier'])}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                >
                  <option value="standard">قياسية</option>
                  <option value="silver">فضية</option>
                  <option value="gold">ذهبية</option>
                </select>
              </label>
            </div>

            {newRole !== 'customer' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F2130]">
                  صلاحيات الوصول المخصصة
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {PERMISSION_DEFINITIONS.map((perm) => {
                    const checked =
                      newRole === 'super_admin' || newPerms.includes(perm.id);
                    const locked =
                      newRole === 'super_admin' || perm.id === 'manage_roles';
                    return (
                      <label
                        key={perm.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs transition-colors ${
                          checked
                            ? 'bg-white border-[#0D5C75]'
                            : 'bg-white/60 border-[#DCE6F0]'
                        } ${locked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer hover:bg-white'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() => toggleNewPerm(perm.id)}
                          className="mt-0.5 accent-[#0D5C75]"
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#0F2130]">{perm.label}</span>
                          <span className="block text-[11px] text-[#4B6175] mt-0.5 leading-relaxed">
                            {perm.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#4B6175]">
                لتطبيق صلاحيات لوحة الإدارة على حساب فعلي، يُفضّل تعديل دور المستخدم بعد تسجيله في التطبيق بنفس بريده الإلكتروني.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="min-h-[40px] px-4 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl clay-btn-primary text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{creating ? 'جاري الحفظ...' : 'إضافة المستخدم'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="px-5 py-3.5 border-b border-[#DCE6F0] flex flex-col md:flex-row gap-3 md:items-center md:justify-between bg-[#FAFCFE]">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#64748B] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو البريد أو رقم الهاتف..."
              className="w-full min-h-[40px] ps-10 pe-3.5 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
            />
          </div>
          <div className="flex gap-1 p-1 clay-inset rounded-xl overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`min-h-[32px] px-3 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                roleFilter === 'all' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
              }`}
            >
              الكل ({customers.length})
            </button>
            {ALL_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`min-h-[32px] px-3 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                  roleFilter === r ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                }`}
              >
                {ROLE_DEFINITIONS[r].shortLabel} ({roleCounts[r]})
              </button>
            ))}
          </div>
        </div>

        {feedbackError && (
          <p className="mx-5 mt-4 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
            {feedbackError}
          </p>
        )}
        {feedbackSuccess && (
          <p className="mx-5 mt-4 text-xs font-medium text-[#15803D] bg-[#DCFCE7] border border-[#BBF7D0] rounded-xl px-3.5 py-2.5">
            {feedbackSuccess}
          </p>
        )}

        {/* Users List */}
        {filteredUsers.length === 0 ? (
          <p className="px-5 py-10 text-sm text-[#4B6175] text-center">
            لا يوجد مستخدمون مطابقون للبحث أو التصفية الحالية.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE6F0]">
            {filteredUsers.map((u) => {
              const role = resolveEffectiveRole(u);
              const def = ROLE_DEFINITIONS[role];
              const isPrimaryAdmin = isAuthorizedAdminEmail(u.email);
              const isSelf = u.uid === currentUser.uid;
              const isProtected = isPrimaryAdmin || isSelf;
              const isEditing = editingUid === u.uid;
              const isSaving = savingUid === u.uid;
              const effectivePerms: AdminPermission[] =
                role === 'super_admin'
                  ? [...ALL_PERMISSIONS]
                  : role === 'customer'
                    ? []
                    : u.permissions && u.permissions.length > 0
                      ? sanitizePermissions(u.permissions, role)
                      : [...ROLE_DEFINITIONS[role].defaultPermissions];

              return (
                <div key={u.uid} className={`transition-colors ${isEditing ? 'bg-[#F4F8FB]' : 'hover:bg-[#F8FBFD]'}`}>
                  <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#0F2130] truncate">
                          {u.displayName}
                        </p>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${def.badgeClass}`}>
                          {def.label}
                        </span>
                        {isProtected && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E2E8F0] text-[#334155] text-[10px] font-semibold">
                            <Lock className="w-3 h-3" />
                            <span>{isPrimaryAdmin ? 'المسؤول الأساسي' : 'حسابك الحالي'}</span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B6175]">
                        <span dir="ltr" className="truncate">{u.email}</span>
                        {u.phone && (
                          <a
                            href={`tel:${u.phone}`}
                            dir="ltr"
                            className="font-mono text-[#0D5C75] hover:underline"
                          >
                            {formatSyrianPhone(u.phone)}
                          </a>
                        )}
                      </div>
                      {effectivePerms.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {effectivePerms.map((p) => (
                            <span
                              key={p}
                              className="px-2 py-0.5 rounded-md bg-[#EEF4F9] text-[#334A5E] text-[11px] font-medium"
                            >
                              {getPermissionLabel(p)}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#94A3B8] pt-0.5">
                          صلاحيات عميل فقط (بدون وصول للوحة الإدارة)
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {!isProtected ? (
                        isEditing ? (
                          <button
                            type="button"
                            onClick={() => setEditingUid(null)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white border border-[#DCE6F0] text-xs font-semibold text-[#4B6175] hover:text-[#0F2130] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>إلغاء</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEditor(u)}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#DFF0F5] hover:bg-[#CDE5ED] text-[#0D5C75] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <UserCog className="w-4 h-4" />
                            <span>تعديل الصلاحيات</span>
                          </button>
                        )
                      ) : (
                        <span className="text-[11px] text-[#64748B] px-2">محمي من التعديل</span>
                      )}
                    </div>
                  </div>

                  {/* Expanded Inline Role & Permissions Editor */}
                  {isEditing && !isProtected && (
                    <div className="px-5 pb-5 pt-2 border-t border-[#DCE6F0]/80 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="space-y-1.5 flex-1">
                          <span className="block text-xs font-semibold text-[#0F2130]">اختر الدور</span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {ALL_ROLES.map((r) => {
                              const selected = draftRole === r;
                              return (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() => handleDraftRoleChange(r)}
                                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-[#0D5C75] border-[#0D5C75] text-white'
                                      : 'bg-white border-[#DCE6F0] text-[#0F2130] hover:border-[#0D5C75]/50'
                                  }`}
                                >
                                  {ROLE_DEFINITIONS[r].label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {draftRole !== 'customer' && draftRole !== 'super_admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPerms([...ROLE_DEFINITIONS[draftRole].defaultPermissions])
                            }
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE6F0] text-xs font-medium text-[#4B6175] hover:text-[#0F2130] shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>افتراضي الدور</span>
                          </button>
                        )}
                      </div>

                      {draftRole === 'customer' ? (
                        <p className="text-xs text-[#4B6175] bg-white border border-[#DCE6F0] rounded-xl px-4 py-3">
                          سيتم سحب صلاحيات لوحة الإدارة فوراً من هذا الحساب، وسيبقى قادراً على استخدام تطبيق العملاء فقط.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {PERMISSION_DEFINITIONS.map((perm) => {
                            const checked =
                              draftRole === 'super_admin' || draftPerms.includes(perm.id);
                            const locked =
                              draftRole === 'super_admin' || perm.id === 'manage_roles';
                            return (
                              <label
                                key={perm.id}
                                className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs transition-colors ${
                                  checked
                                    ? 'bg-white border-[#0D5C75]'
                                    : 'bg-white/60 border-[#DCE6F0]'
                                } ${locked ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer hover:bg-white'}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={locked}
                                  onChange={() => toggleDraftPerm(perm.id)}
                                  className="mt-0.5 accent-[#0D5C75]"
                                />
                                <span className="min-w-0">
                                  <span className="block font-semibold text-[#0F2130]">
                                    {perm.label}
                                  </span>
                                  <span className="block text-[11px] text-[#4B6175] mt-0.5 leading-relaxed">
                                    {perm.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingUid(null)}
                          className="min-h-[40px] px-4 rounded-xl bg-white border border-[#DCE6F0] text-xs font-medium text-[#4B6175] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveRole(u)}
                          className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl clay-btn-primary text-xs font-semibold disabled:opacity-60 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'جاري الحفظ...' : 'حفظ الدور والصلاحيات'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-xs text-[#4B6175] leading-relaxed">
        تُفرض الأدوار والصلاحيات مباشرة في قواعد أمان Cloud Firestore عبر مجموعة <code dir="ltr" className="font-mono text-[#0F2130]">/staffAccess</code>. يجب أن يكون البريد الإلكتروني لحساب الموظف أو المدير موثّقاً (عبر رابط التفعيل المرسل إلى البريد) ليتمكن من فتح لوحة الإدارة.
      </p>
    </div>
  );
}
