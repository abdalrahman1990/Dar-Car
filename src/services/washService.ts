import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  isAuthorizedAdminEmail,
  BLUEPRINT_LIMITS,
  computeTier,
  sanitizePlate,
  TIME_SLOTS,
  type CreditPack,
  type WashPackage,
} from '../lib/catalog.ts';
import { consumePendingPhone, updateAuthDisplayName } from '../lib/authService.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { isValidRole, sanitizePermissions } from '../lib/rbac.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from '../lib/syriaPhone.ts';
import type {
  AdminPermission,
  AppUser,
  AvailabilitySettings,
  Booking,
  BookingStatus,
  CardTransaction,
  CarSnapshot,
  LocationType,
  NotificationCategory,
  NotificationItem,
  PaymentMethod,
  StaffAccessRecord,
  UserProfile,
  UserRole,
  Vehicle,
  VehicleFormInput,
  WashReview,
  WashReviewInput,
} from '../types/models.ts';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function generateConfirmationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `LST-${part}`;
}

function generateCardNumber(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  const partA = String(1000 + (hash % 8999));
  const partB = String(1000 + ((hash >>> 12) % 8999));
  return `LC-${partA}-${partB}`;
}

let cachedAvailability: AvailabilitySettings | null = null;

function sanitizePhoneForStore(raw?: string): string {
  if (!raw || !raw.trim()) return '';
  return normalizeSyrianPhone(raw) ?? '';
}

export function normalizeVehiclePayload(input: VehicleFormInput) {
  const cleanNickname = input.nickname.trim().slice(0, BLUEPRINT_LIMITS.nicknameMax) || 'سيارتي';
  const cleanMake = input.makeModel.trim().slice(0, BLUEPRINT_LIMITS.makeModelMax);
  if (!cleanMake) {
    throw new Error('يرجى إدخال ماركة وموديل السيارة.');
  }
  const cleanPlate = sanitizePlate(input.plateNumber);
  if (!cleanPlate || !BLUEPRINT_LIMITS.platePattern.test(cleanPlate)) {
    throw new Error('يرجى إدخال رقم لوحة صحيح (أحرف إنجليزية، أرقام، مسافات أو شرطة).');
  }
  const cleanColor = input.color.trim().slice(0, BLUEPRINT_LIMITS.colorMax) || 'رمادي صخري';
  const cleanHex = BLUEPRINT_LIMITS.hexPattern.test(input.colorHex) ? input.colorHex.toUpperCase() : '#5E6875';
  const cleanYear = Math.min(2030, Math.max(1960, Math.round(Number(input.year) || new Date().getFullYear())));
  const cleanNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax);

  return {
    nickname: cleanNickname,
    makeModel: cleanMake,
    vehicleType: input.vehicleType,
    size: input.size,
    color: cleanColor,
    colorHex: cleanHex,
    plateNumber: cleanPlate,
    year: cleanYear,
    notes: cleanNotes,
    isDefault: Boolean(input.isDefault),
  };
}

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

async function ensureUserProfileInternal(user: AppUser): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  const pendingPhone = consumePendingPhone(user.uid);
  const resolvedPhone = sanitizePhoneForStore(user.phone || pendingPhone);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    const emailPrefix = (user.email || '').trim().toLowerCase().split('@')[0] || '';
    const incomingName = (user.displayName || '').trim().slice(0, 80);
    const needsPhone = Boolean((!data.phone || !data.phone.trim()) && resolvedPhone);
    const needsName = Boolean(
      incomingName.length >= 2 &&
        incomingName !== emailPrefix &&
        (!data.displayName || data.displayName === emailPrefix || data.displayName === 'عميل'),
    );
    if (needsPhone || needsName) {
      const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (needsPhone) updates.phone = resolvedPhone;
      if (needsName) updates.displayName = incomingName;
      try {
        await updateDoc(userRef, updates);
        return {
          ...data,
          ...(needsPhone ? { phone: resolvedPhone } : {}),
          ...(needsName ? { displayName: incomingName } : {}),
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }
    return data;
  }

  const email = (user.email || '').trim().toLowerCase().slice(0, 120);
  const displayName = (user.displayName || email.split('@')[0] || 'عميل').trim().slice(0, 80);
  const payload = {
    uid: user.uid,
    displayName,
    email,
    phone: resolvedPhone,
    role: 'customer' as UserRole,
    permissions: [] as AdminPermission[],
    cardNumber: generateCardNumber(user.uid),
    tier: 'standard' as const,
    washCredits: 0,
    stampCount: 0,
    totalWashes: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, payload);
    const createdSnap = await getDoc(userRef);
    return (createdSnap.data() ?? payload) as UserProfile;
  } catch (error) {
    // Handle rare cross-tab race where the profile was created milliseconds earlier
    try {
      const retrySnap = await getDoc(userRef);
      if (retrySnap.exists()) {
        return retrySnap.data() as UserProfile;
      }
    } catch {
      // Fall through to report original error
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function ensureUserProfile(user: AppUser): Promise<UserProfile> {
  const existing = inFlightProfiles.get(user.uid);
  if (existing) {
    return existing;
  }
  const promise = ensureUserProfileInternal(user).finally(() => {
    inFlightProfiles.delete(user.uid);
  });
  inFlightProfiles.set(user.uid, promise);
  return promise;
}

export async function fetchVehicles(uid: string): Promise<Vehicle[]> {
  const path = 'vehicles';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookings(uid: string): Promise<Booking[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCardTransactions(uid: string): Promise<CardTransaction[]> {
  const path = 'cardTransactions';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CardTransaction, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('recipientId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNotification(args: {
  recipientId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  bookingId?: string;
}): Promise<string> {
  const notifId = generateId('ntf');
  const title = args.title.trim().slice(0, BLUEPRINT_LIMITS.notifTitleMax);
  const body = args.body.trim().slice(0, BLUEPRINT_LIMITS.notifBodyMax);
  if (title.length < 2 || body.length < 2) {
    throw new Error('يجب أن يتكون عنوان الإشعار ونصه من حرفين على الأقل.');
  }
  const path = `notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      recipientId: args.recipientId,
      title,
      body,
      category: args.category,
      bookingId: (args.bookingId || '').slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
    return notifId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read).slice(0, 30);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread) {
      batch.update(doc(db, 'notifications', item.id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notifications');
  }
}

export async function deleteNotification(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function triggerBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // Browser may block notifications inside sandboxed frames
    }
  }
}

export async function saveVehicle(
  uid: string,
  input: VehicleFormInput,
  existingVehicles: Vehicle[],
  editingId?: string,
): Promise<string> {
  const clean = normalizeVehiclePayload(input);
  const targetId = editingId || generateId('veh');
  const shouldBeDefault = clean.isDefault || existingVehicles.length === 0;

  try {
    const batch = writeBatch(db);
    if (clean.isDefault) {
      for (const veh of existingVehicles) {
        if (veh.id !== targetId && veh.isDefault) {
          batch.update(doc(db, 'vehicles', veh.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const vehRef = doc(db, 'vehicles', targetId);
    if (editingId) {
      batch.update(vehRef, {
        ...clean,
        isDefault: shouldBeDefault,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(vehRef, {
        ownerId: uid,
        ...clean,
        isDefault: shouldBeDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return targetId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `vehicles/${targetId}`);
  }
}

export async function setDefaultVehicle(targetId: string, existingVehicles: Vehicle[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const veh of existingVehicles) {
      const nextDefault = veh.id === targetId;
      if (veh.isDefault !== nextDefault) {
        batch.update(doc(db, 'vehicles', veh.id), {
          isDefault: nextDefault,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vehicles');
  }
}

export async function removeVehicle(vehicleId: string): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreateBookingArgs {
  uid: string;
  profile: UserProfile;
  existingVehicleId?: string;
  newVehicleInput?: VehicleFormInput;
  existingVehicles: Vehicle[];
  pkg: WashPackage;
  addonIds: string[];
  addonTotal: number;
  sizeSurcharge: number;
  durationMinutes: number;
  locationType: LocationType;
  locationAddress: string;
  date: string;
  timeSlot: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export async function createBooking(
  args: CreateBookingArgs,
): Promise<{ bookingId: string; confirmationCode: string; vehicleId: string }> {
  const {
    uid,
    profile,
    existingVehicleId,
    newVehicleInput,
    existingVehicles,
    pkg,
    addonIds,
    addonTotal,
    sizeSurcharge,
    durationMinutes,
    locationType,
    locationAddress,
    date,
    timeSlot,
    paymentMethod,
    notes,
  } = args;

  const cleanAddress = locationAddress.trim().slice(0, BLUEPRINT_LIMITS.addressMax);
  if (cleanAddress.length < 2) {
    throw new Error('يرجى اختيار فرع الغسيل أو إدخال عنوان الخدمة.');
  }
  if (!BLUEPRINT_LIMITS.datePattern.test(date)) {
    throw new Error('يرجى اختيار تاريخ موعد صحيح.');
  }
  const currentAvail = cachedAvailability ?? (await fetchAvailabilitySettings());
  const availableSlots = getAvailableSlotsForDate(currentAvail, date);
  if (availableSlots.length === 0) {
    throw new Error('لا توجد أوقات متاحة في اليوم المحدد. يرجى اختيار يوم آخر.');
  }
  if (!availableSlots.includes(timeSlot)) {
    throw new Error('الوقت المحدد لم يعد متاحاً. يرجى اختيار وقت آخر.');
  }

  const bookingId = generateId('bkg');
  const confirmationCode = generateConfirmationCode();

  let vehicleId = existingVehicleId || '';
  let carSnapshot: CarSnapshot;
  let newVehicleData: Record<string, unknown> | null = null;
  let normalizedNewDefault = false;

  if (existingVehicleId) {
    const found = existingVehicles.find((v) => v.id === existingVehicleId);
    if (!found) {
      throw new Error('لم يتم العثور على السيارة المحددة.');
    }
    carSnapshot = {
      makeModel: found.makeModel,
      vehicleType: found.vehicleType,
      size: found.size,
      color: found.color,
      colorHex: found.colorHex,
      plateNumber: found.plateNumber,
    };
  } else if (newVehicleInput) {
    const normalized = normalizeVehiclePayload(newVehicleInput);
    vehicleId = generateId('veh');
    normalizedNewDefault = normalized.isDefault;
    newVehicleData = {
      ownerId: uid,
      ...normalized,
      isDefault: existingVehicles.length === 0 ? true : normalized.isDefault,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    carSnapshot = {
      makeModel: normalized.makeModel,
      vehicleType: normalized.vehicleType,
      size: normalized.size,
      color: normalized.color,
      colorHex: normalized.colorHex,
      plateNumber: normalized.plateNumber,
    };
  } else {
    throw new Error('يرجى اختيار سيارة محفوظة أو إدخال بيانات سيارتك.');
  }

  const cleanAddons = addonIds.slice(0, BLUEPRINT_LIMITS.maxAddons).map((a) => a.slice(0, 40));
  const useWashCard = paymentMethod === 'wash_card' && pkg.canUseCredit && profile.washCredits >= 1;
  const effectivePayment: PaymentMethod = useWashCard ? 'wash_card' : 'card_at_bay';
  const totalPrice = useWashCard ? addonTotal : pkg.price + sizeSurcharge + addonTotal;

  const notifId = generateId('ntf');
  const notifTitle = `تم تأكيد الحجز · ${confirmationCode}`.slice(0, BLUEPRINT_LIMITS.notifTitleMax);
  const notifBody = `${pkg.name} لسيارة ${carSnapshot.makeModel} (${carSnapshot.color}) يوم ${date} الساعة ${timeSlot}.`.slice(
    0,
    BLUEPRINT_LIMITS.notifBodyMax,
  );

  try {
    const batch = writeBatch(db);

    if (newVehicleData) {
      if (normalizedNewDefault) {
        for (const veh of existingVehicles) {
          if (veh.isDefault) {
            batch.update(doc(db, 'vehicles', veh.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      batch.set(doc(db, 'vehicles', vehicleId), newVehicleData);
    }

    batch.set(doc(db, 'bookings', bookingId), {
      ownerId: uid,
      vehicleId,
      confirmationCode,
      carSnapshot,
      packageId: pkg.id,
      packageName: pkg.name.slice(0, 60),
      addons: cleanAddons,
      locationType,
      locationAddress: cleanAddress,
      date,
      timeSlot: timeSlot.slice(0, 20),
      durationMinutes: Math.min(360, Math.max(15, Math.round(durationMinutes))),
      basePrice: pkg.price,
      sizeSurcharge,
      addonsTotal: addonTotal,
      totalPrice,
      paymentMethod: effectivePayment,
      status: 'confirmed',
      notes: notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const nextCredits = useWashCard ? Math.max(0, profile.washCredits - 1) : profile.washCredits;
    const nextWashes = profile.totalWashes + 1;
    const nextStamps = Math.min(6, profile.stampCount + 1);
    const nextTier = computeTier(Math.max(nextWashes, nextCredits));

    batch.update(doc(db, 'users', uid), {
      washCredits: nextCredits,
      stampCount: nextStamps,
      totalWashes: nextWashes,
      tier: nextTier,
      updatedAt: serverTimestamp(),
    });

    if (useWashCard) {
      const txId = generateId('tx');
      batch.set(doc(db, 'cardTransactions', txId), {
        ownerId: uid,
        txType: 'redemption',
        title: `${pkg.name} · ${carSnapshot.plateNumber}`.slice(0, 80),
        creditsDelta: -1,
        amountUsd: 0,
        bookingId,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'notifications', notifId), {
      recipientId: uid,
      title: notifTitle,
      body: notifBody,
      category: 'booking',
      bookingId,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }

  triggerBrowserNotification(notifTitle, notifBody);
  return { bookingId, confirmationCode, vehicleId };
}

export async function rescheduleBooking(
  bookingId: string,
  date: string,
  timeSlot: string,
  locationAddress: string,
  notes: string,
  recipientId?: string,
): Promise<void> {
  const currentAvail = cachedAvailability ?? (await fetchAvailabilitySettings());
  const availableSlots = getAvailableSlotsForDate(currentAvail, date);
  if (availableSlots.length === 0) {
    throw new Error('لا توجد أوقات متاحة في اليوم المحدد. يرجى اختيار يوم آخر.');
  }
  if (!availableSlots.includes(timeSlot)) {
    throw new Error('الوقت المحدد غير متاح حالياً. يرجى اختيار وقت آخر.');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      date,
      timeSlot: timeSlot.slice(0, 20),
      locationAddress: locationAddress.trim().slice(0, BLUEPRINT_LIMITS.addressMax),
      notes: notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
    if (recipientId) {
      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        recipientId,
        title: 'تم إعادة جدولة الموعد',
        body: `تم نقل الموعد إلى ${date} الساعة ${timeSlot}.`.slice(0, BLUEPRINT_LIMITS.notifBodyMax),
        category: 'status',
        bookingId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function cancelBooking(bookingId: string, recipientId?: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    if (recipientId) {
      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        recipientId,
        title: 'تم إلغاء الموعد',
        body: 'تم إلغاء حجز غسيل السيارة الخاص بك.',
        category: 'status',
        bookingId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function completeBooking(bookingId: string, recipientId?: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', bookingId), {
      status: 'completed',
      updatedAt: serverTimestamp(),
    });
    if (recipientId) {
      const notifId = generateId('ntf');
      batch.set(doc(db, 'notifications', notifId), {
        recipientId,
        title: 'اكتمل الغسيل',
        body: 'سيارتك نظيفة وجاهزة الآن. شكراً لاختيارك Dar & Car.',
        category: 'status',
        bookingId,
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function topUpWashCard(uid: string, profile: UserProfile, pack: CreditPack): Promise<void> {
  const nextCredits = Math.min(500, profile.washCredits + pack.credits);
  const nextTier = computeTier(Math.max(profile.totalWashes, nextCredits));
  const txId = generateId('tx');
  const notifId = generateId('ntf');
  const notifTitle = 'تم شحن بطاقة الغسيل';
  const notifBody = `تمت إضافة ${pack.credits} رصيد (${pack.label}). الرصيد الجديد: ${nextCredits}.`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      washCredits: nextCredits,
      tier: nextTier,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'cardTransactions', txId), {
      ownerId: uid,
      txType: 'top_up',
      title: `${pack.label} (+${pack.credits} رصيد)`.slice(0, 80),
      creditsDelta: pack.credits,
      amountUsd: pack.priceUsd,
      bookingId: '',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      recipientId: uid,
      title: notifTitle,
      body: notifBody,
      category: 'card',
      bookingId: '',
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  triggerBrowserNotification(notifTitle, notifBody);
}

// --- Post-Wash Reviews ---

export async function fetchReviews(uid: string): Promise<WashReview[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WashReview, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWashReview(
  uid: string,
  input: WashReviewInput,
  isExisting: boolean,
): Promise<WashReview> {
  const bookingId = input.bookingId.trim();
  if (!BLUEPRINT_LIMITS.idPattern.test(bookingId)) {
    throw new Error('معرّف الحجز غير صالح.');
  }
  const rating = Math.round(Number(input.rating));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    throw new Error('يرجى اختيار تقييم من 1 إلى 5 نجوم.');
  }
  const cleanHighlights = input.highlights
    .map((h) => h.trim().slice(0, BLUEPRINT_LIMITS.reviewHighlightMaxLen))
    .filter((h) => h.length >= 1)
    .slice(0, BLUEPRINT_LIMITS.reviewMaxHighlights);

  const cleanComment = input.comment.trim().slice(0, BLUEPRINT_LIMITS.reviewCommentMax);
  const photoRegex = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const cleanPhotos = input.photos
    .filter((p) => typeof p === 'string' && p.length >= 20 && p.length <= BLUEPRINT_LIMITS.reviewPhotoMaxLen && photoRegex.test(p))
    .slice(0, BLUEPRINT_LIMITS.reviewMaxPhotos);

  const packageName = input.packageName.trim().slice(0, 60) || 'غسيل سيارة';
  const carLabel = input.carLabel.trim().slice(0, BLUEPRINT_LIMITS.reviewCarLabelMax) || 'سيارة';

  const revRef = doc(db, 'reviews', bookingId);
  const path = `reviews/${bookingId}`;
  try {
    if (isExisting) {
      await updateDoc(revRef, {
        rating,
        highlights: cleanHighlights,
        comment: cleanComment,
        photos: cleanPhotos,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(revRef, {
        bookingId,
        ownerId: uid,
        packageName: packageName.length >= 2 ? packageName : 'غسيل سيارة',
        carLabel: carLabel.length >= 2 ? carLabel : 'سيارة',
        rating,
        highlights: cleanHighlights,
        comment: cleanComment,
        photos: cleanPhotos,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(revRef);
    return { id: snap.id, ...(snap.data() as Omit<WashReview, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteWashReview(bookingId: string): Promise<void> {
  const path = `reviews/${bookingId}`;
  try {
    await deleteDoc(doc(db, 'reviews', bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Admin Operations ---

export async function fetchAllBookingsAdmin(): Promise<Booking[]> {
  const path = 'bookings';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllVehiclesAdmin(): Promise<Vehicle[]> {
  const path = 'vehicles';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllReviewsAdmin(): Promise<WashReview[]> {
  const path = 'reviews';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WashReview, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeOwnStaffAccess(
  uid: string,
  onUpdate: (access: StaffAccessRecord | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'staffAccess', uid),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as StaffAccessRecord;
      if (!data.role || data.role === ('customer' as string)) {
        onUpdate(null);
        return;
      }
      onUpdate(data);
    },
    (error) => {
      console.warn('Staff access listener notice:', error);
      onUpdate(null);
    },
  );
}

export async function adminCreateUserProfile(input: {
  displayName: string;
  email: string;
  phone?: string;
  washCredits: number;
  tier: UserProfile['tier'];
  role?: UserRole;
  permissions?: AdminPermission[];
}): Promise<UserProfile> {
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('يرجى إدخال اسم المستخدم.');
  }
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
  }
  let cleanPhone = '';
  if (input.phone && input.phone.trim()) {
    const normalized = normalizeSyrianPhone(input.phone);
    if (!normalized) {
      throw new Error(SYRIA_PHONE_ERROR);
    }
    cleanPhone = normalized;
  }
  const rawCredits = Number(input.washCredits);
  const cleanCredits = Number.isFinite(rawCredits)
    ? Math.min(500, Math.max(0, Math.round(rawCredits)))
    : 0;
  const cleanTier: UserProfile['tier'] =
    input.tier === 'silver' || input.tier === 'gold' ? input.tier : 'standard';
  const cleanRole: UserRole = isValidRole(input.role) ? input.role : 'customer';
  const cleanPermissions = sanitizePermissions(input.permissions, cleanRole);

  const uid = generateId('usr');
  const cardNumber = generateCardNumber(uid);
  const userRef = doc(db, 'users', uid);

  try {
    const existing = await getDocs(query(collection(db, 'users'), where('email', '==', cleanEmail), limit(1)));
    if (!existing.empty) {
      throw new Error('يوجد مستخدم مسجّل بهذا البريد الإلكتروني بالفعل.');
    }

    const batch = writeBatch(db);
    batch.set(userRef, {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: cleanRole,
      permissions: cleanPermissions,
      cardNumber,
      tier: cleanTier,
      washCredits: cleanCredits,
      stampCount: 0,
      totalWashes: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (cleanRole !== 'customer' && !isAuthorizedAdminEmail(cleanEmail)) {
      batch.set(doc(db, 'staffAccess', uid), {
        uid,
        email: cleanEmail,
        role: cleanRole,
        permissions: cleanPermissions,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    if (error instanceof Error && error.message.includes('يوجد مستخدم')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }
}

export async function adminUpdateUserRoleAndPermissions(
  uid: string,
  email: string,
  role: UserRole,
  permissions: AdminPermission[],
): Promise<{ role: UserRole; permissions: AdminPermission[] }> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (isAuthorizedAdminEmail(cleanEmail)) {
    throw new Error('لا يمكن تعديل دور أو صلاحيات المدير العام الأساسي للنظام.');
  }
  const cleanRole: UserRole = isValidRole(role) ? role : 'customer';
  const cleanPermissions = sanitizePermissions(permissions, cleanRole);

  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      role: cleanRole,
      permissions: cleanPermissions,
      updatedAt: serverTimestamp(),
    });
    const staffRef = doc(db, 'staffAccess', uid);
    if (cleanRole === 'customer') {
      batch.delete(staffRef);
    } else {
      batch.set(staffRef, {
        uid,
        email: cleanEmail,
        role: cleanRole,
        permissions: cleanPermissions,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { role: cleanRole, permissions: cleanPermissions };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserProfile(
  uid: string,
  input: {
    displayName: string;
    phone?: string;
    washCredits: number;
    tier: UserProfile['tier'];
  },
): Promise<void> {
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('يرجى إدخال اسم المستخدم.');
  }
  let cleanPhone: string | undefined;
  if (input.phone !== undefined) {
    const trimmed = input.phone.trim();
    if (!trimmed) {
      cleanPhone = '';
    } else {
      const normalized = normalizeSyrianPhone(trimmed);
      if (!normalized) {
        throw new Error(SYRIA_PHONE_ERROR);
      }
      cleanPhone = normalized;
    }
  }
  const rawCredits = Number(input.washCredits);
  const cleanCredits = Number.isFinite(rawCredits)
    ? Math.min(500, Math.max(0, Math.round(rawCredits)))
    : 0;
  const cleanTier: UserProfile['tier'] =
    input.tier === 'silver' || input.tier === 'gold' ? input.tier : 'standard';

  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
      washCredits: cleanCredits,
      tier: cleanTier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid));
    batch.delete(doc(db, 'staffAccess', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateBookingStatus(
  booking: Booking,
  nextStatus: BookingStatus,
): Promise<void> {
  const statusTitles: Record<BookingStatus, string> = {
    confirmed: 'تم تأكيد الموعد',
    in_progress: 'سيارتك في مسار الغسيل الآن',
    completed: 'سيارتك جاهزة للاستلام',
    cancelled: 'تم إلغاء الموعد من الإدارة',
  };
  const statusBodies: Record<BookingStatus, string> = {
    confirmed: `تم تأكيد باقة ${booking.packageName} لسيارة ${booking.carSnapshot.makeModel} (${booking.confirmationCode}).`,
    in_progress: `جاري غسيل سيارة ${booking.carSnapshot.makeModel} (${booking.carSnapshot.plateNumber}) الآن.`,
    completed: `انتهى غسيل سيارة ${booking.carSnapshot.makeModel} (${booking.carSnapshot.plateNumber}) وهي جاهزة بأفضل لمعان.`,
    cancelled: `تم إلغاء الحجز ${booking.confirmationCode} لسيارة ${booking.carSnapshot.makeModel}.`,
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', booking.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    const notifId = generateId('ntf');
    batch.set(doc(db, 'notifications', notifId), {
      recipientId: booking.ownerId,
      title: statusTitles[nextStatus].slice(0, BLUEPRINT_LIMITS.notifTitleMax),
      body: statusBodies[nextStatus].slice(0, BLUEPRINT_LIMITS.notifBodyMax),
      category: 'status',
      bookingId: booking.id,
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }

  triggerBrowserNotification(statusTitles[nextStatus], statusBodies[nextStatus]);
}

export async function updateDisplayName(uid: string, displayName: string): Promise<void> {
  const clean = displayName.trim().slice(0, 80);
  if (!clean) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
    await updateAuthDisplayName(clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// --- Availability Schedule Settings ---

export function getDefaultAvailability(): AvailabilitySettings {
  return {
    allSlots: [...TIME_SLOTS],
    defaultSlots: [...TIME_SLOTS],
    dateOverrides: {},
  };
}

function cleanSlotList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 20);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function sanitizeAvailability(raw: unknown): AvailabilitySettings {
  const defaults = getDefaultAvailability();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<AvailabilitySettings>;

  const allSlotsRaw = cleanSlotList(obj.allSlots, defaults.allSlots);
  const allSlots = allSlotsRaw.length > 0 ? allSlotsRaw : defaults.allSlots;
  const allowedSet = new Set(allSlots);

  const defaultSlotsRaw = cleanSlotList(obj.defaultSlots, defaults.defaultSlots);
  const defaultSlots = defaultSlotsRaw.filter((s) => allowedSet.has(s));

  const dateOverrides: Record<string, string[]> = {};
  if (obj.dateOverrides && typeof obj.dateOverrides === 'object' && !Array.isArray(obj.dateOverrides)) {
    for (const [iso, value] of Object.entries(obj.dateOverrides)) {
      if (!BLUEPRINT_LIMITS.datePattern.test(iso)) continue;
      if (!Array.isArray(value)) continue;
      dateOverrides[iso] = cleanSlotList(value, []).filter((s) => allowedSet.has(s));
    }
  }

  return {
    allSlots,
    defaultSlots,
    dateOverrides,
  };
}

export function getAvailableSlotsForDate(
  settings: AvailabilitySettings,
  isoDate: string,
): string[] {
  if (Object.prototype.hasOwnProperty.call(settings.dateOverrides, isoDate)) {
    return settings.dateOverrides[isoDate];
  }
  return settings.defaultSlots;
}

export async function fetchAvailabilitySettings(): Promise<AvailabilitySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'availability'));
    const next = snap.exists() ? sanitizeAvailability(snap.data()) : getDefaultAvailability();
    cachedAvailability = next;
    return next;
  } catch {
    return cachedAvailability ?? getDefaultAvailability();
  }
}

export function subscribeAvailabilitySettings(
  onUpdate: (settings: AvailabilitySettings) => void,
): () => void {
  return onSnapshot(
    doc(db, 'settings', 'availability'),
    (snap) => {
      const next = snap.exists() ? sanitizeAvailability(snap.data()) : getDefaultAvailability();
      cachedAvailability = next;
      onUpdate(next);
    },
    (error) => {
      console.error('Availability snapshot error:', error);
    },
  );
}

export async function saveAvailabilitySettings(
  next: AvailabilitySettings,
): Promise<AvailabilitySettings> {
  const cleaned = sanitizeAvailability(next);
  const path = 'settings/availability';
  try {
    await setDoc(doc(db, 'settings', 'availability'), {
      ...cleaned,
      updatedAt: serverTimestamp(),
    });
    cachedAvailability = cleaned;
    return cleaned;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
