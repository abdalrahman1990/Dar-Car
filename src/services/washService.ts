import {
  BLUEPRINT_LIMITS,
  computeTier,
  sanitizePlate,
  TIME_SLOTS,
  type CreditPack,
  type WashPackage,
} from '../lib/catalog.ts';
import { updateAuthDisplayName } from '../lib/localAuth.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from '../lib/syriaPhone.ts';
import {
  hydrateRecord,
  mutateStore,
  nowSerializedTimestamp,
  readStore,
} from '../lib/localStore.ts';
import type {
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

export async function ensureUserProfile(user: AppUser): Promise<UserProfile> {
  return mutateStore((db) => {
    const existing = db.users[user.uid];
    if (existing) {
      if (!existing.phone && user.phone) {
        const updated = {
          ...existing,
          phone: user.phone,
          updatedAt: nowSerializedTimestamp(),
        };
        db.users[user.uid] = updated;
        return hydrateRecord<UserProfile>(updated);
      }
      return hydrateRecord<UserProfile>(existing);
    }
    const email = (user.email || '').trim().slice(0, 120);
    const displayName = (user.displayName || email.split('@')[0] || 'Driver').trim().slice(0, 80);
    const now = nowSerializedTimestamp();
    const newProfile = {
      uid: user.uid,
      displayName,
      email,
      phone: (user.phone || '').trim().slice(0, 20),
      cardNumber: generateCardNumber(user.uid),
      tier: 'standard' as const,
      washCredits: 0,
      stampCount: 0,
      totalWashes: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.users[user.uid] = newProfile;
    return hydrateRecord<UserProfile>(newProfile);
  });
}

export async function fetchVehicles(uid: string): Promise<Vehicle[]> {
  const db = readStore();
  return Object.entries(db.vehicles)
    .filter(([, raw]) => raw.ownerId === uid)
    .map(([id, raw]) => hydrateRecord<Vehicle>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 30);
}

export async function fetchBookings(uid: string): Promise<Booking[]> {
  const db = readStore();
  return Object.entries(db.bookings)
    .filter(([, raw]) => raw.ownerId === uid)
    .map(([id, raw]) => hydrateRecord<Booking>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 50);
}

export async function fetchCardTransactions(uid: string): Promise<CardTransaction[]> {
  const db = readStore();
  return Object.entries(db.cardTransactions)
    .filter(([, raw]) => raw.ownerId === uid)
    .map(([id, raw]) => hydrateRecord<CardTransaction>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 40);
}

export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  const db = readStore();
  return Object.entries(db.notifications)
    .filter(([, raw]) => raw.recipientId === uid)
    .map(([id, raw]) => hydrateRecord<NotificationItem>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 40);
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
  mutateStore((db) => {
    db.notifications[notifId] = {
      recipientId: args.recipientId,
      title,
      body,
      category: args.category,
      bookingId: (args.bookingId || '').slice(0, 128),
      read: false,
      createdAt: nowSerializedTimestamp(),
    };
  });
  return notifId;
}

export async function markNotificationRead(notifId: string): Promise<void> {
  mutateStore((db) => {
    const existing = db.notifications[notifId];
    if (existing) {
      db.notifications[notifId] = { ...existing, read: true };
    }
  });
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  mutateStore((db) => {
    for (const item of unread.slice(0, 30)) {
      const existing = db.notifications[item.id];
      if (existing) {
        db.notifications[item.id] = { ...existing, read: true };
      }
    }
  });
}

export async function deleteNotification(notifId: string): Promise<void> {
  mutateStore((db) => {
    delete db.notifications[notifId];
  });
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
  const now = nowSerializedTimestamp();

  mutateStore((db) => {
    if (clean.isDefault) {
      for (const veh of existingVehicles) {
        if (veh.id !== targetId && veh.isDefault && db.vehicles[veh.id]) {
          db.vehicles[veh.id] = {
            ...db.vehicles[veh.id],
            isDefault: false,
            updatedAt: now,
          };
        }
      }
    }

    const shouldBeDefault = clean.isDefault || existingVehicles.length === 0;

    if (editingId && db.vehicles[editingId]) {
      db.vehicles[editingId] = {
        ...db.vehicles[editingId],
        ...clean,
        isDefault: shouldBeDefault,
        updatedAt: now,
      };
    } else {
      db.vehicles[targetId] = {
        ownerId: uid,
        ...clean,
        isDefault: shouldBeDefault,
        createdAt: now,
        updatedAt: now,
      };
    }
  });

  return targetId;
}

export async function setDefaultVehicle(targetId: string, existingVehicles: Vehicle[]): Promise<void> {
  const now = nowSerializedTimestamp();
  mutateStore((db) => {
    for (const veh of existingVehicles) {
      const nextDefault = veh.id === targetId;
      if (veh.isDefault !== nextDefault && db.vehicles[veh.id]) {
        db.vehicles[veh.id] = {
          ...db.vehicles[veh.id],
          isDefault: nextDefault,
          updatedAt: now,
        };
      }
    }
  });
}

export async function removeVehicle(vehicleId: string): Promise<void> {
  mutateStore((db) => {
    delete db.vehicles[vehicleId];
  });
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
  const availableSlots = getAvailableSlotsForDate(readAvailabilitySettingsSync(), date);
  if (availableSlots.length === 0) {
    throw new Error('لا توجد أوقات متاحة في اليوم المحدد. يرجى اختيار يوم آخر.');
  }
  if (!availableSlots.includes(timeSlot)) {
    throw new Error('الوقت المحدد لم يعد متاحاً. يرجى اختيار وقت آخر.');
  }

  const bookingId = generateId('bkg');
  const confirmationCode = generateConfirmationCode();
  const now = nowSerializedTimestamp();

  let vehicleId = existingVehicleId || '';
  let carSnapshot: CarSnapshot;
  let newVehicleRecord: Record<string, unknown> | null = null;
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
    newVehicleRecord = {
      ownerId: uid,
      ...normalized,
      isDefault: existingVehicles.length === 0 ? true : normalized.isDefault,
      createdAt: now,
      updatedAt: now,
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

  mutateStore((db) => {
    if (newVehicleRecord) {
      if (normalizedNewDefault) {
        for (const veh of existingVehicles) {
          if (veh.isDefault && db.vehicles[veh.id]) {
            db.vehicles[veh.id] = {
              ...db.vehicles[veh.id],
              isDefault: false,
              updatedAt: now,
            };
          }
        }
      }
      db.vehicles[vehicleId] = newVehicleRecord;
    }

    db.bookings[bookingId] = {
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
      createdAt: now,
      updatedAt: now,
    };

    const currentUser = db.users[uid];
    if (currentUser) {
      const currentCredits = Number(currentUser.washCredits ?? profile.washCredits);
      const currentWashes = Number(currentUser.totalWashes ?? profile.totalWashes);
      const currentStamps = Number(currentUser.stampCount ?? profile.stampCount);
      const nextCredits = useWashCard ? Math.max(0, currentCredits - 1) : currentCredits;
      const nextWashes = currentWashes + 1;
      const nextStamps = Math.min(6, currentStamps + 1);
      const nextTier = computeTier(Math.max(nextWashes, nextCredits));

      db.users[uid] = {
        ...currentUser,
        washCredits: nextCredits,
        stampCount: nextStamps,
        totalWashes: nextWashes,
        tier: nextTier,
        updatedAt: now,
      };
    }

    if (useWashCard) {
      const txId = generateId('tx');
      db.cardTransactions[txId] = {
        ownerId: uid,
        txType: 'redemption',
        title: `${pkg.name} · ${carSnapshot.plateNumber}`.slice(0, 80),
        creditsDelta: -1,
        amountUsd: 0,
        bookingId,
        createdAt: now,
      };
    }

    db.notifications[notifId] = {
      recipientId: uid,
      title: notifTitle,
      body: notifBody,
      category: 'booking',
      bookingId,
      read: false,
      createdAt: now,
    };
  });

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
  const availableSlots = getAvailableSlotsForDate(readAvailabilitySettingsSync(), date);
  if (availableSlots.length === 0) {
    throw new Error('لا توجد أوقات متاحة في اليوم المحدد. يرجى اختيار يوم آخر.');
  }
  if (!availableSlots.includes(timeSlot)) {
    throw new Error('الوقت المحدد غير متاح حالياً. يرجى اختيار وقت آخر.');
  }
  const now = nowSerializedTimestamp();
  mutateStore((db) => {
    const existing = db.bookings[bookingId];
    if (existing) {
      db.bookings[bookingId] = {
        ...existing,
        date,
        timeSlot: timeSlot.slice(0, 20),
        locationAddress: locationAddress.trim().slice(0, BLUEPRINT_LIMITS.addressMax),
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.notesMax),
        updatedAt: now,
      };
    }
    if (recipientId) {
      const notifId = generateId('ntf');
      db.notifications[notifId] = {
        recipientId,
        title: 'تم إعادة جدولة الموعد',
        body: `تم نقل الموعد إلى ${date} الساعة ${timeSlot}.`.slice(0, BLUEPRINT_LIMITS.notifBodyMax),
        category: 'status',
        bookingId,
        read: false,
        createdAt: now,
      };
    }
  });
}

export async function cancelBooking(bookingId: string, recipientId?: string): Promise<void> {
  const now = nowSerializedTimestamp();
  mutateStore((db) => {
    const existing = db.bookings[bookingId];
    if (existing) {
      db.bookings[bookingId] = {
        ...existing,
        status: 'cancelled',
        updatedAt: now,
      };
    }
    if (recipientId) {
      const notifId = generateId('ntf');
      db.notifications[notifId] = {
        recipientId,
        title: 'تم إلغاء الموعد',
        body: 'تم إلغاء حجز غسيل السيارة الخاص بك.',
        category: 'status',
        bookingId,
        read: false,
        createdAt: now,
      };
    }
  });
}

export async function completeBooking(bookingId: string, recipientId?: string): Promise<void> {
  const now = nowSerializedTimestamp();
  mutateStore((db) => {
    const existing = db.bookings[bookingId];
    if (existing) {
      db.bookings[bookingId] = {
        ...existing,
        status: 'completed',
        updatedAt: now,
      };
    }
    if (recipientId) {
      const notifId = generateId('ntf');
      db.notifications[notifId] = {
        recipientId,
        title: 'اكتمل الغسيل',
        body: 'سيارتك نظيفة وجاهزة الآن. شكراً لاختيارك Dar & Car.',
        category: 'status',
        bookingId,
        read: false,
        createdAt: now,
      };
    }
  });
}

export async function topUpWashCard(uid: string, profile: UserProfile, pack: CreditPack): Promise<void> {
  const now = nowSerializedTimestamp();
  const nextCredits = Math.min(500, profile.washCredits + pack.credits);
  const nextTier = computeTier(Math.max(profile.totalWashes, nextCredits));
  const txId = generateId('tx');
  const notifId = generateId('ntf');
  const notifTitle = 'تم شحن بطاقة الغسيل';
  const notifBody = `تمت إضافة ${pack.credits} رصيد (${pack.label}). الرصيد الجديد: ${nextCredits}.`;

  mutateStore((db) => {
    const currentUser = db.users[uid];
    if (currentUser) {
      db.users[uid] = {
        ...currentUser,
        washCredits: nextCredits,
        tier: nextTier,
        updatedAt: now,
      };
    }

    db.cardTransactions[txId] = {
      ownerId: uid,
      txType: 'top_up',
      title: `${pack.label} (+${pack.credits} رصيد)`.slice(0, 80),
      creditsDelta: pack.credits,
      amountUsd: pack.priceUsd,
      bookingId: '',
      createdAt: now,
    };

    db.notifications[notifId] = {
      recipientId: uid,
      title: notifTitle,
      body: notifBody,
      category: 'card',
      bookingId: '',
      read: false,
      createdAt: now,
    };
  });

  triggerBrowserNotification(notifTitle, notifBody);
}

// --- Post-Wash Reviews ---

export async function fetchReviews(uid: string): Promise<WashReview[]> {
  const db = readStore();
  return Object.entries(db.reviews)
    .filter(([, raw]) => raw.ownerId === uid)
    .map(([id, raw]) => hydrateRecord<WashReview>(raw, id))
    .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0))
    .slice(0, 50);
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
  const now = nowSerializedTimestamp();

  return mutateStore((db) => {
    const existing = db.reviews[bookingId];
    if (isExisting && existing) {
      db.reviews[bookingId] = {
        ...existing,
        rating,
        highlights: cleanHighlights,
        comment: cleanComment,
        photos: cleanPhotos,
        updatedAt: now,
      };
    } else {
      db.reviews[bookingId] = {
        bookingId,
        ownerId: uid,
        packageName: packageName.length >= 2 ? packageName : 'غسيل سيارة',
        carLabel: carLabel.length >= 2 ? carLabel : 'سيارة',
        rating,
        highlights: cleanHighlights,
        comment: cleanComment,
        photos: cleanPhotos,
        createdAt: now,
        updatedAt: now,
      };
    }
    return hydrateRecord<WashReview>(db.reviews[bookingId], bookingId);
  });
}

export async function deleteWashReview(bookingId: string): Promise<void> {
  mutateStore((db) => {
    delete db.reviews[bookingId];
  });
}

// --- Admin Operations ---

export async function fetchAllBookingsAdmin(): Promise<Booking[]> {
  const db = readStore();
  return Object.entries(db.bookings)
    .map(([id, raw]) => hydrateRecord<Booking>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 150);
}

export async function fetchAllVehiclesAdmin(): Promise<Vehicle[]> {
  const db = readStore();
  return Object.entries(db.vehicles)
    .map(([id, raw]) => hydrateRecord<Vehicle>(raw, id))
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
    .slice(0, 150);
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const db = readStore();
  return Object.values(db.users)
    .map((raw) => hydrateRecord<UserProfile>(raw))
    .sort((a, b) => (b.totalWashes ?? 0) - (a.totalWashes ?? 0))
    .slice(0, 100);
}

export async function fetchAllReviewsAdmin(): Promise<WashReview[]> {
  const db = readStore();
  return Object.entries(db.reviews)
    .map(([id, raw]) => hydrateRecord<WashReview>(raw, id))
    .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0))
    .slice(0, 100);
}

export async function adminCreateUserProfile(input: {
  displayName: string;
  email: string;
  phone?: string;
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

  return mutateStore((db) => {
    const duplicate = Object.values(db.users).some(
      (u) => typeof u.email === 'string' && u.email.toLowerCase() === cleanEmail,
    );
    if (duplicate) {
      throw new Error('يوجد مستخدم مسجّل بهذا البريد الإلكتروني بالفعل.');
    }

    const uid = generateId('usr');
    const cardNumber = generateCardNumber(uid);
    const now = nowSerializedTimestamp();
    const record = {
      uid,
      displayName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      cardNumber,
      tier: cleanTier,
      washCredits: cleanCredits,
      stampCount: 0,
      totalWashes: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.users[uid] = record;
    return hydrateRecord<UserProfile>(record);
  });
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

  mutateStore((db) => {
    const existing = db.users[uid];
    if (existing) {
      db.users[uid] = {
        ...existing,
        displayName: cleanName,
        ...(cleanPhone !== undefined ? { phone: cleanPhone } : {}),
        washCredits: cleanCredits,
        tier: cleanTier,
        updatedAt: nowSerializedTimestamp(),
      };
    }
  });
}

export async function adminDeleteUserProfile(uid: string): Promise<void> {
  mutateStore((db) => {
    delete db.users[uid];
  });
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

  const now = nowSerializedTimestamp();
  mutateStore((db) => {
    const existing = db.bookings[booking.id];
    if (existing) {
      db.bookings[booking.id] = {
        ...existing,
        status: nextStatus,
        updatedAt: now,
      };
    }
    const notifId = generateId('ntf');
    db.notifications[notifId] = {
      recipientId: booking.ownerId,
      title: statusTitles[nextStatus].slice(0, BLUEPRINT_LIMITS.notifTitleMax),
      body: statusBodies[nextStatus].slice(0, BLUEPRINT_LIMITS.notifBodyMax),
      category: 'status',
      bookingId: booking.id,
      read: false,
      createdAt: now,
    };
  });

  triggerBrowserNotification(statusTitles[nextStatus], statusBodies[nextStatus]);
}

export async function updateDisplayName(uid: string, displayName: string): Promise<void> {
  const clean = displayName.trim().slice(0, 80);
  if (!clean) return;
  mutateStore((db) => {
    const existing = db.users[uid];
    if (existing) {
      db.users[uid] = {
        ...existing,
        displayName: clean,
        updatedAt: nowSerializedTimestamp(),
      };
    }
  });
  updateAuthDisplayName(clean);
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

function readAvailabilitySettingsSync(): AvailabilitySettings {
  const db = readStore();
  return sanitizeAvailability(db.settings?.availability);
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
  return readAvailabilitySettingsSync();
}

export async function saveAvailabilitySettings(
  next: AvailabilitySettings,
): Promise<AvailabilitySettings> {
  const cleaned = sanitizeAvailability(next);
  mutateStore((db) => {
    db.settings.availability = {
      ...cleaned,
      updatedAt: nowSerializedTimestamp(),
    };
  });
  return cleaned;
}

