import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail, Phone, User as UserIcon, X } from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  resetPasswordWithEmail,
} from '../lib/authService.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from '../lib/syriaPhone.ts';
import { ensureUserProfile } from '../services/washService.ts';
import { BrandLogo } from './BrandLogo.tsx';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function AuthModal({ open, initialMode = 'signin', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setInfo('');
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPasswordWithEmail(cleanEmail);
        setInfo('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.');
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'تعذر إرسال رابط إعادة تعيين كلمة المرور حالياً.',
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
      return;
    }

    if (mode === 'signup') {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        setError('يرجى إدخال اسمك الكامل.');
        return;
      }
      if (!normalizeSyrianPhone(phone)) {
        setError(SYRIA_PHONE_ERROR);
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const appUser = await loginWithEmail(cleanEmail, password);
        await ensureUserProfile(appUser);
        onSuccess?.('تم تسجيل الدخول بنجاح');
        onClose();
      } else {
        const appUser = await registerWithEmail(displayName, phone, cleanEmail, password);
        await ensureUserProfile(appUser);
        onSuccess?.('تم إنشاء حسابك وحفظ بياناتك بنجاح');
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'تعذر إتمام العملية حالياً. تحقق من بياناتك وحاول مرة أخرى.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-[#F8FAFC] border border-[#DCE6F0] shadow-[0_20px_50px_rgba(15,23,42,0.2)] rounded-t-[28px] sm:rounded-[28px] p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showWordmark={false} />
            <div>
              <h2 id="auth-modal-title" className="text-lg font-bold text-[#0F2130]">
                {mode === 'signin'
                  ? 'تسجيل الدخول'
                  : mode === 'signup'
                    ? 'إنشاء حساب جديد'
                    : 'استعادة كلمة المرور'}
              </h2>
              <p className="text-xs text-[#4B6175] mt-0.5">
                {mode === 'signin'
                  ? 'سجّل الدخول لمزامنة سياراتك ومواعيدك على جميع أجهزتك'
                  : mode === 'signup'
                    ? 'أنشئ حسابك ليظهر فوراً في النظام ويُحفظ سحابياً'
                    : 'سنرسل لك رابط إعادة تعيين كلمة المرور عبر البريد'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق نافذة الدخول"
            onClick={onClose}
            disabled={busy}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white border border-[#DCE6F0] text-[#4B6175] hover:text-[#0F2130] hover:bg-[#F1F5F9] shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode !== 'reset' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#E9F0F7] border border-[#DCE6F0]">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-white text-[#0D5C75] border border-[#DCE6F0]'
                  : 'text-[#4B6175] hover:text-[#0F2130]'
              }`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setInfo('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#0D5C75] border border-[#DCE6F0]'
                  : 'text-[#4B6175] hover:text-[#0F2130]'
              }`}
            >
              حساب جديد
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {mode === 'signup' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#0F2130]">الاسم الكامل</span>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#6B8196] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="مثال: أحمد محمد"
                    className="w-full min-h-[46px] ps-10 pe-3.5 rounded-2xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#0F2130]">
                  رقم الهاتف (سوريا) <span className="text-[#B91C1C]">*</span>
                </span>
                <div
                  dir="ltr"
                  className="flex items-center min-h-[46px] rounded-2xl border border-[#DCE6F0] bg-white focus-within:border-[#0D5C75] overflow-hidden"
                >
                  <span className="inline-flex items-center gap-1.5 ps-3 pe-2.5 h-full py-2.5 border-e border-[#DCE6F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F2130] shrink-0 select-none">
                    <Phone className="w-3.5 h-3.5 text-[#0D5C75]" />
                    <span>+963</span>
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    autoComplete="tel"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0933 123 456"
                    className="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm text-start text-[#0F2130] focus:outline-none tabular-nums"
                  />
                </div>
                <span className="block text-[11px] text-[#64748B]">
                  أدخل رقم موبايل سوري يبدأ بـ 09 لتأكيد حجوزاتك والتواصل عند الوصول.
                </span>
              </label>
            </>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0F2130]">البريد الإلكتروني</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B8196] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                dir="ltr"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full min-h-[46px] ps-10 pe-3.5 rounded-2xl border border-[#DCE6F0] bg-white text-sm text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
              />
            </div>
          </label>

          {mode !== 'reset' && (
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F2130]">كلمة المرور</span>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setInfo('');
                      setPassword('');
                      setConfirmPassword('');
                    }}
                    className="text-[11px] font-medium text-[#0D5C75] hover:underline cursor-pointer"
                  >
                    نسيت كلمة المرور؟
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B8196] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] ps-10 pe-11 rounded-2xl border border-[#DCE6F0] bg-white text-sm text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6B8196] hover:text-[#0F2130] absolute end-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
          )}

          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0F2130]">تأكيد كلمة المرور</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B8196] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] ps-10 pe-3.5 rounded-2xl border border-[#DCE6F0] bg-white text-sm text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                />
              </div>
            </label>
          )}

          {error && (
            <p className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5 leading-relaxed">
              {error}
            </p>
          )}

          {info && (
            <p className="text-xs font-medium text-[#0D5C75] bg-[#DFF0F5] border border-[#BBDDE8] rounded-xl px-3.5 py-2.5 leading-relaxed">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] px-6 rounded-xl bg-[#0D5C75] hover:bg-[#094659] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {mode === 'signin'
                ? busy
                  ? 'جاري تسجيل الدخول...'
                  : 'تسجيل الدخول'
                : mode === 'signup'
                  ? busy
                    ? 'جاري إنشاء الحساب...'
                    : 'إنشاء الحساب'
                  : busy
                    ? 'جاري الإرسال...'
                    : 'إرسال رابط الاستعادة'}
            </span>
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
                setPassword('');
                setConfirmPassword('');
              }}
              className="w-full min-h-[40px] text-xs font-semibold text-[#4B6175] hover:text-[#0F2130] cursor-pointer"
            >
              العودة إلى تسجيل الدخول
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
