import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  computeTier,
  sanitizePlate,
  type CreditPack,
  type WashPackage,
} from '../lib/catalog.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type {
  Booking,
  BookingStatus,
  CardTransaction,
  CarSnapshot,
  LocationType,
  NotificationCategory,
  NotificationItem,
  PaymentMethod,
  UserProfile,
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

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const email = (user.email || '').trim().slice(0, 120);
    const displayName = (user.displayName || email.split('@')[0] || 'Driver').trim().slice(0, 80);
    const newProfile = {
      uid: user.uid,
      displayName,
      email,
      cardNumber: generateCardNumber(user.uid),
      tier: 'standard' as const,
      washCredits: 0,
      stampCount: 0,
      totalWashes: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchVehicles(uid: string): Promise<Vehicle[]> {
  try {
    const q = query(
      collection(db, 'vehicles'),
      where('ownerId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vehicles');
  }
}

export async function fetchBookings(uid: string): Promise<Booking[]> {
  try {
    const q = query(
      collection(db, 'bookings'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchCardTransactions(uid: string): Promise<CardTransaction[]> {
  try {
    const q = query(
      collection(db, 'cardTransactions'),
      where('ownerId', '==', uid),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CardTransaction, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cardTransactions');
  }
}

export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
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
    handleFirestoreError(error, OperationType.CREATE, `notifications/${notifId}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const item of unread.slice(0, 30)) {
    batch.update(doc(db, 'notifications', item.id), { read: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotification(notifId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notifId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notifId}`);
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
  const batch = writeBatch(db);

  try {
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

    const shouldBeDefault = clean.isDefault || existingVehicles.length === 0;

    if (editingId) {
      batch.update(doc(db, 'vehicles', editingId), {
        ...clean,
        isDefault: shouldBeDefault,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'vehicles', targetId), {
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
    handleFirestoreError(error, editingId ? OperationType.UPDATE : OperationType.CREATE, `vehicles/${targetId}`);
  }
}

export async function setDefaultVehicle(targetId: string, existingVehicles: Vehicle[]): Promise<void> {
  const batch = writeBatch(db);
  try {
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
    handleFirestoreError(error, OperationType.UPDATE, `vehicles/${targetId}`);
  }
}

export async function removeVehicle(vehicleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `vehicles/${vehicleId}`);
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

export async function createBooking(args: CreateBookingArgs): Promise<{ bookingId: string; confirmationCode: string; vehicleId: string }> {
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

  const batch = writeBatch(db);
  const bookingId = generateId('bkg');
  const confirmationCode = generateConfirmationCode();

  let vehicleId = existingVehicleId || '';
  let carSnapshot: CarSnapshot;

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
    if (normalized.isDefault) {
      for (const veh of existingVehicles) {
        if (veh.isDefault) {
          batch.update(doc(db, 'vehicles', veh.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }
    batch.set(doc(db, 'vehicles', vehicleId), {
      ownerId: uid,
      ...normalized,
      isDefault: existingVehicles.length === 0 ? true : normalized.isDefault,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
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

  const nextCredits = useWashCard ? profile.washCredits - 1 : profile.washCredits;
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

  const notifId = generateId('ntf');
  const notifTitle = `تم تأكيد الحجز · ${confirmationCode}`.slice(0, BLUEPRINT_LIMITS.notifTitleMax);
  const notifBody = `${pkg.name} لسيارة ${carSnapshot.makeModel} (${carSnapshot.color}) يوم ${date} الساعة ${timeSlot}.`.slice(
    0,
    BLUEPRINT_LIMITS.notifBodyMax,
  );
  batch.set(doc(db, 'notifications', notifId), {
    recipientId: uid,
    title: notifTitle,
    body: notifBody,
    category: 'booking',
    bookingId,
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    triggerBrowserNotification(notifTitle, notifBody);
    return { bookingId, confirmationCode, vehicleId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export async function rescheduleBooking(
  bookingId: string,
  date: string,
  timeSlot: string,
  locationAddress: string,
  notes: string,
  recipientId?: string,
): Promise<void> {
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
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function cancelBooking(bookingId: string, recipientId?: string): Promise<void> {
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
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function completeBooking(bookingId: string, recipientId?: string): Promise<void> {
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
  try {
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

  const notifTitle = 'تم شحن بطاقة الغسيل';
  const notifBody = `تمت إضافة ${pack.credits} رصيد (${pack.label}). الرصيد الجديد: ${nextCredits}.`;
  batch.set(doc(db, 'notifications', notifId), {
    recipientId: uid,
    title: notifTitle,
    body: notifBody,
    category: 'card',
    bookingId: '',
    read: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    triggerBrowserNotification(notifTitle, notifBody);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

// --- Post-Wash Reviews ---

export async function fetchReviews(uid: string): Promise<WashReview[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WashReview, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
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

  const ref = doc(db, 'reviews', bookingId);
  try {
    if (isExisting) {
      await updateDoc(ref, {
        rating,
        highlights: cleanHighlights,
        comment: cleanComment,
        photos: cleanPhotos,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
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
    const savedSnap = await getDoc(ref);
    return { id: savedSnap.id, ...(savedSnap.data() as Omit<WashReview, 'id'>) };
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      `reviews/${bookingId}`,
    );
  }
}

export async function deleteWashReview(bookingId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', bookingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${bookingId}`);
  }
}

// --- Admin Operations ---

export async function fetchAllBookingsAdmin(): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchAllVehiclesAdmin(): Promise<Vehicle[]> {
  try {
    const q = query(collection(db, 'vehicles'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'vehicles');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => (b.totalWashes ?? 0) - (a.totalWashes ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllReviewsAdmin(): Promise<WashReview[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WashReview, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function adminCreateUserProfile(input: {
  displayName: string;
  email: string;
  washCredits: number;
  tier: UserProfile['tier'];
}): Promise<UserProfile> {
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('يرجى إدخال اسم المستخدم.');
  }
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
  }
  const rawCredits = Number(input.washCredits);
  const cleanCredits = Number.isFinite(rawCredits)
    ? Math.min(500, Math.max(0, Math.round(rawCredits)))
    : 0;
  const cleanTier: UserProfile['tier'] =
    input.tier === 'silver' || input.tier === 'gold' ? input.tier : 'standard';

  try {
    const existingQuery = query(
      collection(db, 'users'),
      where('email', '==', cleanEmail),
      limit(1),
    );
    const existingSnap = await getDocs(existingQuery);
    if (!existingSnap.empty) {
      throw new Error('يوجد مستخدم مسجّل بهذا البريد الإلكتروني بالفعل.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('يوجد مستخدم مسجّل')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  const uid = generateId('usr');
  const cardNumber = generateCardNumber(uid);
  const ref = doc(db, 'users', uid);

  try {
    await setDoc(ref, {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      cardNumber,
      tier: cleanTier,
      washCredits: cleanCredits,
      stampCount: 0,
      totalWashes: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }
}

export async function adminUpdateUserProfile(
  uid: string,
  input: {
    displayName: string;
    washCredits: number;
    tier: UserProfile['tier'];
  },
): Promise<void> {
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('يرجى إدخال اسم المستخدم.');
  }
  const rawCredits = Number(input.washCredits);
  const cleanCredits = Number.isFinite(rawCredits)
    ? Math.min(500, Math.max(0, Math.round(rawCredits)))
    : 0;
  const cleanTier: UserProfile['tier'] =
    input.tier === 'silver' || input.tier === 'gold' ? input.tier : 'standard';

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      washCredits: cleanCredits,
      tier: cleanTier,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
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

  try {
    await batch.commit();
    triggerBrowserNotification(statusTitles[nextStatus], statusBodies[nextStatus]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function updateDisplayName(uid: string, displayName: string): Promise<void> {
  const clean = displayName.trim().slice(0, 80);
  if (!clean) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
