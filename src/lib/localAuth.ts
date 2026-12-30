import type { AppUser } from '../types/models.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from './syriaPhone.ts';

const AUTH_USERS_KEY = 'dar_car_auth_users_v1';
const AUTH_SESSION_KEY = 'dar_car_session_v1';

interface StoredAuthAccount {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

type AuthListener = (user: AppUser | null) => void;
const listeners = new Set<AuthListener>();
let storageListenerAttached = false;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 120);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function generateUid(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(6)))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      : Math.random().toString(36).slice(2, 12);
  return `usr_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

// Compact pure-JS SHA-256 fallback for contexts without SubtleCrypto
function sha256Fallback(message: string): string {
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const salted = `${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const encoded = new TextEncoder().encode(salted);
      const buffer = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to pure-JS SHA-256 if SubtleCrypto fails in a restricted WebView
  }
  return sha256Fallback(salted);
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function readAccounts(): StoredAuthAccount[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(AUTH_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAuthAccount =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.uid === 'string' &&
        typeof item.email === 'string' &&
        typeof item.displayName === 'string' &&
        typeof item.salt === 'string' &&
        typeof item.passwordHash === 'string',
    );
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAuthAccount[]): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(AUTH_USERS_KEY, JSON.stringify(accounts));
  } catch {
    throw new Error('مساحة التخزين على الجهاز ممتلئة. يرجى حذف بعض البيانات والمحاولة مجدداً.');
  }
}

function toAppUser(account: StoredAuthAccount): AppUser {
  return {
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    phone: account.phone || '',
  };
}

function emitAuthChange(): void {
  const current = getCurrentAuthUser();
  for (const listener of listeners) {
    listener(current);
  }
}

function ensureStorageListener(): void {
  if (storageListenerAttached || typeof window === 'undefined') return;
  storageListenerAttached = true;
  window.addEventListener('storage', (event) => {
    if (event.key === AUTH_SESSION_KEY || event.key === AUTH_USERS_KEY) {
      emitAuthChange();
    }
  });
}

function setSessionUid(uid: string | null): void {
  if (!hasLocalStorage()) return;
  try {
    if (uid) {
      window.localStorage.setItem(AUTH_SESSION_KEY, uid);
    } else {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // Ignore storage write error during session clear
  }
}

export function getCurrentAuthUser(): AppUser | null {
  if (!hasLocalStorage()) return null;
  try {
    const uid = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!uid) return null;
    const found = readAccounts().find((acc) => acc.uid === uid);
    return found ? toAppUser(found) : null;
  } catch {
    return null;
  }
}

export function onAuthStateChange(listener: AuthListener): () => void {
  ensureStorageListener();
  listeners.add(listener);
  listener(getCurrentAuthUser());
  return () => {
    listeners.delete(listener);
  };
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

  const accounts = readAccounts();
  if (accounts.some((acc) => acc.email === cleanEmail)) {
    throw new Error('هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const account: StoredAuthAccount = {
    uid: generateUid(),
    email: cleanEmail,
    displayName: cleanName,
    phone: normalizedPhone,
    salt,
    passwordHash,
    createdAt: Date.now(),
  };

  accounts.push(account);
  writeAccounts(accounts);
  setSessionUid(account.uid);
  emitAuthChange();
  return toAppUser(account);
}

export async function loginWithEmail(email: string, password: string): Promise<AppUser> {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  if (password.length < 6) {
    throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
  }

  const accounts = readAccounts();
  const account = accounts.find((acc) => acc.email === cleanEmail);
  if (!account) {
    throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }

  const candidateHash = await hashPassword(password, account.salt);
  if (!safeEqualHex(candidateHash, account.passwordHash)) {
    throw new Error('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }

  setSessionUid(account.uid);
  emitAuthChange();
  return toAppUser(account);
}

export async function resetPasswordWithEmail(email: string, newPassword: string): Promise<void> {
  const cleanEmail = normalizeEmail(email);
  if (!isValidEmail(cleanEmail)) {
    throw new Error('صيغة البريد الإلكتروني غير صحيحة.');
  }
  if (newPassword.length < 6) {
    throw new Error('يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.');
  }

  const accounts = readAccounts();
  const index = accounts.findIndex((acc) => acc.email === cleanEmail);
  if (index === -1) {
    throw new Error('لم يتم العثور على حساب مسجل بهذا البريد الإلكتروني.');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(newPassword, salt);
  accounts[index] = {
    ...accounts[index],
    salt,
    passwordHash,
  };
  writeAccounts(accounts);
}

export function updateAuthDisplayName(displayName: string): AppUser | null {
  const current = getCurrentAuthUser();
  if (!current) return null;
  const cleanName = displayName.trim().slice(0, 80);
  if (cleanName.length < 2) return current;

  const accounts = readAccounts();
  const idx = accounts.findIndex((acc) => acc.uid === current.uid);
  if (idx === -1) return current;

  accounts[idx] = { ...accounts[idx], displayName: cleanName };
  writeAccounts(accounts);
  emitAuthChange();
  return toAppUser(accounts[idx]);
}

export async function logoutUser(): Promise<void> {
  setSessionUid(null);
  emitAuthChange();
}
