import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, Loader2, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { BrandLogo } from './BrandLogo.tsx';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة جداً. يجب أن تكون 6 أحرف على الأقل.';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة متتالية. انتظر قليلاً ثم حاول مجدداً.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت.';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل بعد في إعدادات Firebase Authentication.';
    case 'auth/user-disabled':
      return 'تم تعطيل هذا الحساب. يرجى التواصل مع الإدارة.';
    default:
      return 'تعذر إتمام العملية حالياً. تحقق من بياناتك وحاول مرة أخرى.';
  }
}

export function AuthModal({ open, initialMode = 'signin', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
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
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfo('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.');
      } catch (err) {
        setError(mapFirebaseAuthError(err));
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
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        onSuccess?.('تم تسجيل الدخول بنجاح');
        onClose();
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const cleanName = displayName.trim().slice(0, 80);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification email sending failure should not block account creation
        }
        onSuccess?.('تم إنشاء حسابك بنجاح');
        onClose();
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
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
      <div className="w-full sm:max-w-md clay-card rounded-t-[30px] sm:rounded-[30px] p-6 sm:p-7 space-y-5 max-h-[92vh] overflow-y-auto">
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
                  ? 'أدخل بريدك الإلكتروني وكلمة المرور للمتابعة'
                  : mode === 'signup'
                    ? 'أنشئ حسابك لحفظ سياراتك وحجز مواعيد الغسيل'
                    : 'سنرسل لك رابط إعادة التعيين عبر البريد'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق نافذة الدخول"
            onClick={onClose}
            disabled={busy}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-2xl clay-btn-soft text-[#4B6175] shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode !== 'reset' && (
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl clay-inset">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setInfo('');
              }}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'signin' ? 'clay-btn-soft text-[#0D5C75]' : 'text-[#4B6175]'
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
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'signup' ? 'clay-btn-soft text-[#0D5C75]' : 'text-[#4B6175]'
              }`}
            >
              حساب جديد
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {mode === 'signup' && (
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
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0F2130]">البريد الإلكتروني</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#6B8196] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                dir="ltr"
                autoComplete="email"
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
            className="w-full min-h-[48px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
