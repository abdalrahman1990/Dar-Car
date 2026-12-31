import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AppUser } from '../types/models.ts';
import { auth } from './firebase.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from './syriaPhone.ts';

const PENDING_PHONE_KEY = 'dar_car_pending_phone_v1';
const PENDING_SIGNUP_KEY = 'dar_car_pending_signup_v1';

interface PendingSignupData {
  email: string;
  displayName: string;
  phone: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 120);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setPendingSignup(data: PendingSignupData): void {
  try {
    window.sessionStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors in restricted WebViews
  }
}

function clearPendingSignup(): void {
  try {
    window.sessionStorage.removeItem(PENDING_SIGNUP_KEY);
  } catch {
    // Ignore storage errors
  }
}

function peekPendingSignup(email: string): PendingSignupData | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingSignupData>;
    if (
      parsed.email &&
      normalizeEmail(parsed.email) === normalizeEmail(email) &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.phone === 'string'
    ) {
      return {
        email: parsed.email,
        displayName: parsed.displayName,
        phone: parsed.phone,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setPendingPhone(uid: string, phone: string): void {
  try {
    window.sessionStorage.setItem(PENDING_PHONE_KEY, JSON.stringify({ uid, phone }));
  } catch {
    // Ignore storage errors in restricted WebViews
  }
}

export function consumePendingPhone(uid: string): string {
  clearPendingSignup();
  try {
    const raw = window.sessionStorage.getItem(PENDING_PHONE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { uid?: string; phone?: string };
    if (parsed.uid === uid && typeof parsed.phone === 'string') {
      window.sessionStorage.removeItem(PENDING_PHONE_KEY);
      return parsed.phone;
    }
    return '';
  } catch {
    return '';
  }
}

function peekPendingPhone(uid: string): string {
  try {
    const raw = window.sessionStorage.getItem(PENDING_PHONE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { uid?: string; phone?: string };
    return parsed.uid === uid && typeof parsed.phone === 'string' ? parsed.phone : '';
  } catch {
    return '';
  }
}

function toAppUser(fbUser: User): AppUser {
  const email = (fbUser.email || '').trim().toLowerCase();
  const pendingSignup = email ? peekPendingSignup(email) : null;
  const fallbackName = email.split('@')[0] || 'عميل';
  const displayName = (
    fbUser.displayName ||
    pendingSignup?.displayName ||
    fallbackName
  )
    .trim()
    .slice(0, 80);
  return {
    uid: fbUser.uid,
    email,
    displayName,
    phone: fbUser.phoneNumber || pendingSignup?.phone || peekPendingPhone(fbUser.uid) || '',
  };
}

function mapFirebaseAuthError(error: unknown): Error {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return new Error(
        'تسجيل البريد الإلكتروني غير مفعّل بعد في Firebase. يرجى تفعيل Email/Password من لوحة تحكم Firebase (Authentication → Sign-in method).',
      );
    case 'auth/email-already-in-use':
      return new Error('هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.');
    case 'auth/invalid-email':
      return new Error('صيغة البريد الإلكتروني غير صحيحة.');
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
    case 'auth/weak-password':
      return new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
    case 'auth/too-many-requests':
      return new Error('محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم إعادة المحاولة.');
    case 'auth/network-request-failed':
      return new Error('تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.');
    case 'auth/unauthorized-domain':
      return new Error('هذا النطاق غير مصرح به بعد في Firebase Authentication.');
    default:
      if (error instanceof Error && error.message) {
        return error;
      }
      return new Error('تعذر إتمام العملية حالياً. تحقق من بياناتك وحاول مرة أخرى.');
  }
}

export function getCurrentAuthUser(): AppUser | null {
  return auth.currentUser ? toAppUser(auth.currentUser) : null;
}

export function onAuthStateChange(listener: (user: AppUser | null) => void): () => void {
  return onAuthStateChanged(auth, (fbUser) => {
    listener(fbUser ? toAppUser(fbUser) : null);
  });
}

export async function registerWithEmail(
  displayName: string,
  phone: string,
  email: string,
  password: string,
): Promise<AppUser> {
  const cleanName = displayName.trim().slice(0, 80);
  if (cleanName.length < 2) {
    throw new Error('يرجى إدخال اسمك الكامل.');
  }
  const normalizedPhone = normalizeSyrianPhone(phone);
  if (!normalizedPhone) {
    throw new Error(SYRIA_PHONE_ERROR);
  }
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  if (password.length < 6) {
    throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
  }

  setPendingSignup({
    email: cleanEmail,
    displayName: cleanName,
    phone: normalizedPhone,
  });

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    setPendingPhone(cred.user.uid, normalizedPhone);
    try {
      await updateProfile(cred.user, { displayName: cleanName });
    } catch {
      // Display name will still be stored in Firestore profile
    }
    return {
      uid: cred.user.uid,
      email: (cred.user.email || cleanEmail).trim().toLowerCase(),
      displayName: cleanName,
      phone: normalizedPhone,
    };
  } catch (error) {
    clearPendingSignup();
    throw mapFirebaseAuthError(error);
  }
}

export async function loginWithEmail(email: string, password: string): Promise<AppUser> {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  if (password.length < 6) {
    throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return toAppUser(cred.user);
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

export async function resetPasswordWithEmail(email: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

export async function updateAuthDisplayName(displayName: string): Promise<AppUser | null> {
  const current = auth.currentUser;
  if (!current) return null;
  const cleanName = displayName.trim().slice(0, 80);
  if (cleanName.length < 2) return toAppUser(current);
  try {
    await updateProfile(current, { displayName: cleanName });
  } catch {
    // Ignore non-fatal Auth profile update failure
  }
  return {
    ...toAppUser(current),
    displayName: cleanName,
  };
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function isCurrentAuthEmailVerified(): boolean {
  return Boolean(auth.currentUser?.emailVerified);
}

export async function sendCurrentUserEmailVerification(): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('يرجى تسجيل الدخول أولاً.');
  }
  try {
    await sendEmailVerification(current);
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

export async function reloadCurrentAuthUser(): Promise<boolean> {
  const current = auth.currentUser;
  if (!current) return false;
  await current.reload();
  await current.getIdToken(true);
  return current.emailVerified;
}

export async function provisionWorkerAuthAccount(
  email: string,
  password: string,
  displayName: string,
): Promise<{ uid: string; email: string }> {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  if (password.length < 6) {
    throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
  }
  const cleanName = displayName.trim().slice(0, 80);
  const secondaryName = `darcar-worker-prov-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
    if (cleanName.length >= 2) {
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-fatal display name update
      }
    }
    const result = {
      uid: cred.user.uid,
      email: (cred.user.email || cleanEmail).trim().toLowerCase(),
    };
    await signOut(secondaryAuth);
    return result;
  } catch (error) {
    throw mapFirebaseAuthError(error);
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch {
      // Ignore cleanup error
    }
  }
}
