import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type {
  BookingStatus,
  CarSnapshot,
  LocationType,
  NotificationCategory,
  PackageId,
  PaymentMethod,
  UserProfile,
  VehicleSize,
  VehicleType,
} from '../types/models.ts';

function isoOffset(daysFromToday: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

interface SeedUser {
  id: string;
  displayName: string;
  email: string;
  phone: string;
  cardNumber: string;
  tier: UserProfile['tier'];
  washCredits: number;
}

interface SeedVehicle {
  id: string;
  ownerId: string;
  nickname: string;
  makeModel: string;
  vehicleType: VehicleType;
  size: VehicleSize;
  color: string;
  colorHex: string;
  plateNumber: string;
  year: number;
  notes: string;
  isDefault: boolean;
}

interface SeedBooking {
  id: string;
  ownerId: string;
  vehicleId: string;
  confirmationCode: string;
  carSnapshot: CarSnapshot;
  packageId: PackageId;
  packageName: string;
  addons: string[];
  locationType: LocationType;
  locationAddress: string;
  date: string;
  timeSlot: string;
  durationMinutes: number;
  basePrice: number;
  sizeSurcharge: number;
  addonsTotal: number;
  totalPrice: number;
  paymentMethod: PaymentMethod;
  status: BookingStatus;
  notes: string;
}

interface SeedNotif {
  id: string;
  recipientId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  bookingId: string;
}

const DEMO_USERS: SeedUser[] = [
  {
    id: 'demo_usr_1',
    displayName: 'خالد الشامي',
    email: 'khalid.shami@example.com',
    phone: '+963933482109',
    cardNumber: 'LC-4821-1094',
    tier: 'gold',
    washCredits: 8,
  },
  {
    id: 'demo_usr_2',
    displayName: 'سارة الحمصي',
    email: 'sara.homsi@example.com',
    phone: '+963944319064',
    cardNumber: 'LC-3190-6427',
    tier: 'silver',
    washCredits: 4,
  },
  {
    id: 'demo_usr_3',
    displayName: 'فيصل الحلبي',
    email: 'faisal.halabi@example.com',
    phone: '+963955774523',
    cardNumber: 'LC-7745-2381',
    tier: 'gold',
    washCredits: 11,
  },
  {
    id: 'demo_usr_4',
    displayName: 'نور اللاذقاني',
    email: 'noor.latakani@example.com',
    phone: '+963966556288',
    cardNumber: 'LC-5562-8810',
    tier: 'standard',
    washCredits: 2,
  },
  {
    id: 'demo_usr_5',
    displayName: 'عمر الدمشقي',
    email: 'omar.dimashqi@example.com',
    phone: '+963988903441',
    cardNumber: 'LC-9034-4156',
    tier: 'silver',
    washCredits: 5,
  },
];

function buildDemoVehicles(adminUid: string): SeedVehicle[] {
  return [
    {
      id: 'demo_veh_1',
      ownerId: 'demo_usr_1',
      nickname: 'كامري العمل',
      makeModel: 'تويوتا كامري',
      vehicleType: 'sedan',
      size: 'midsize',
      color: 'أبيض لؤلؤي',
      colorHex: '#F3F4F6',
      plateNumber: 'DAM 4821',
      year: 2024,
      notes: 'بدون معطر داخلي، التركيز على الجنوط',
      isDefault: true,
    },
    {
      id: 'demo_veh_2',
      ownerId: 'demo_usr_2',
      nickname: 'لكزس العائلة',
      makeModel: 'لكزس RX 350',
      vehicleType: 'suv',
      size: 'full',
      color: 'أزرق ليلي',
      colorHex: '#1F3A5F',
      plateNumber: 'HMS 9024',
      year: 2023,
      notes: 'عناية لطيفة بالمقاعد الجلدية البيج',
      isDefault: true,
    },
    {
      id: 'demo_veh_3',
      ownerId: 'demo_usr_3',
      nickname: 'فورد حلب',
      makeModel: 'فورد F-150',
      vehicleType: 'truck',
      size: 'xl',
      color: 'رمادي صخري',
      colorHex: '#5E6875',
      plateNumber: 'ALP 7712',
      year: 2022,
      notes: 'إزالة الغبار من أسفل الهيكل',
      isDefault: true,
    },
    {
      id: 'demo_veh_4',
      ownerId: 'demo_usr_4',
      nickname: 'ميني الساحل',
      makeModel: 'ميني كوبر',
      vehicleType: 'hatchback',
      size: 'compact',
      color: 'أحمر قرمزي',
      colorHex: '#8E2932',
      plateNumber: 'LAT 3305',
      year: 2024,
      notes: '',
      isDefault: true,
    },
    {
      id: 'demo_veh_5',
      ownerId: 'demo_usr_5',
      nickname: 'مرسيدس',
      makeModel: 'مرسيدس C200',
      vehicleType: 'coupe',
      size: 'compact',
      color: 'أسود لامع',
      colorHex: '#1B2028',
      plateNumber: 'DAM 5510',
      year: 2025,
      notes: 'حساسية من المناشف الخشنة، ألياف دقيقة فقط',
      isDefault: true,
    },
    {
      id: 'demo_veh_6',
      ownerId: 'demo_usr_1',
      nickname: 'باترول السفر',
      makeModel: 'نيسان باترول',
      vehicleType: 'suv',
      size: 'xl',
      color: 'رملي دافئ',
      colorHex: '#B9A68B',
      plateNumber: 'DAM 8801',
      year: 2023,
      notes: 'تنظيف الصندوق الخلفي',
      isDefault: false,
    },
    {
      id: 'demo_veh_admin',
      ownerId: adminUid,
      nickname: 'سيارة العرض',
      makeModel: 'بي إم دبليو X5',
      vehicleType: 'suv',
      size: 'full',
      color: 'تيل بحري',
      colorHex: '#0D5C75',
      plateNumber: 'SYR 1001',
      year: 2025,
      notes: 'بيانات تجريبية للمعاينة السريعة',
      isDefault: true,
    },
  ];
}

function snapFrom(v: SeedVehicle): CarSnapshot {
  return {
    makeModel: v.makeModel,
    vehicleType: v.vehicleType,
    size: v.size,
    color: v.color,
    colorHex: v.colorHex,
    plateNumber: v.plateNumber,
  };
}

function buildDemoBookings(adminUid: string, vehicles: SeedVehicle[]): SeedBooking[] {
  const byId = (id: string) => vehicles.find((v) => v.id === id)!;
  const v1 = byId('demo_veh_1');
  const v2 = byId('demo_veh_2');
  const v3 = byId('demo_veh_3');
  const v4 = byId('demo_veh_4');
  const v5 = byId('demo_veh_5');
  const v6 = byId('demo_veh_6');
  const va = byId('demo_veh_admin');

  return [
    {
      id: 'demo_bkg_1',
      ownerId: 'demo_usr_1',
      vehicleId: v1.id,
      confirmationCode: 'LST-D101A',
      carSnapshot: snapFrom(v1),
      packageId: 'signature',
      packageName: 'غسيل يدوي فاخر',
      addons: ['wheel_wax'],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المزة · أوتوستراد المزة، قرب دوار الجمارك',
      date: isoOffset(0),
      timeSlot: '10:00 ص',
      durationMinutes: 60,
      basePrice: 45,
      sizeSurcharge: 5,
      addonsTotal: 16,
      totalPrice: 66,
      paymentMethod: 'card_at_bay',
      status: 'in_progress',
      notes: 'التركيز على الجنوط الأمامية',
    },
    {
      id: 'demo_bkg_2',
      ownerId: 'demo_usr_2',
      vehicleId: v2.id,
      confirmationCode: 'LST-D102B',
      carSnapshot: snapFrom(v2),
      packageId: 'ceramic',
      packageName: 'درع اللمعان السيراميكي',
      addons: [],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المالكي · شارع عدنان المالكي، المسارات 1–4',
      date: isoOffset(0),
      timeSlot: '12:30 م',
      durationMinutes: 160,
      basePrice: 165,
      sizeSurcharge: 12,
      addonsTotal: 0,
      totalPrice: 177,
      paymentMethod: 'card_at_bay',
      status: 'confirmed',
      notes: 'يفضل الاتصال عند الجاهزية',
    },
    {
      id: 'demo_bkg_3',
      ownerId: 'demo_usr_3',
      vehicleId: v3.id,
      confirmationCode: 'LST-D103C',
      carSnapshot: snapFrom(v3),
      packageId: 'detail',
      packageName: 'تلميع داخلي وخارجي شامل',
      addons: ['engine_bay'],
      locationType: 'mobile',
      locationAddress: 'حلب، حي الشهباء الجديدة، الشارع الرئيسي، بناء 14',
      date: isoOffset(1),
      timeSlot: '09:00 ص',
      durationMinutes: 130,
      basePrice: 98,
      sizeSurcharge: 20,
      addonsTotal: 22,
      totalPrice: 140,
      paymentMethod: 'card_at_bay',
      status: 'confirmed',
      notes: 'إزالة غبار الطريق',
    },
    {
      id: 'demo_bkg_4',
      ownerId: 'demo_usr_4',
      vehicleId: v4.id,
      confirmationCode: 'LST-D104D',
      carSnapshot: snapFrom(v4),
      packageId: 'express',
      packageName: 'غسيل سريع',
      addons: [],
      locationType: 'studio',
      locationAddress: 'فرع حلب – الشهباء · حي الشهباء الجديدة، الشارع الرئيسي',
      date: isoOffset(-1),
      timeSlot: '02:30 م',
      durationMinutes: 25,
      basePrice: 24,
      sizeSurcharge: 0,
      addonsTotal: 0,
      totalPrice: 0,
      paymentMethod: 'wash_card',
      status: 'completed',
      notes: '',
    },
    {
      id: 'demo_bkg_5',
      ownerId: 'demo_usr_5',
      vehicleId: v5.id,
      confirmationCode: 'LST-D105E',
      carSnapshot: snapFrom(v5),
      packageId: 'ceramic',
      packageName: 'درع اللمعان السيراميكي',
      addons: ['headlight'],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المزة · أوتوستراد المزة، قرب دوار الجمارك',
      date: isoOffset(-2),
      timeSlot: '11:00 ص',
      durationMinutes: 185,
      basePrice: 165,
      sizeSurcharge: 0,
      addonsTotal: 28,
      totalPrice: 193,
      paymentMethod: 'card_at_bay',
      status: 'completed',
      notes: 'ألياف دقيقة للطلاء الأسود',
    },
    {
      id: 'demo_bkg_6',
      ownerId: 'demo_usr_1',
      vehicleId: v6.id,
      confirmationCode: 'LST-D106F',
      carSnapshot: snapFrom(v6),
      packageId: 'signature',
      packageName: 'غسيل يدوي فاخر',
      addons: ['odor_reset'],
      locationType: 'mobile',
      locationAddress: 'دمشق، مشروع دمر، الجزيرة 9، بناء 12',
      date: isoOffset(-3),
      timeSlot: '03:30 م',
      durationMinutes: 75,
      basePrice: 45,
      sizeSurcharge: 20,
      addonsTotal: 24,
      totalPrice: 89,
      paymentMethod: 'card_at_bay',
      status: 'completed',
      notes: '',
    },
    {
      id: 'demo_bkg_7',
      ownerId: 'demo_usr_2',
      vehicleId: v2.id,
      confirmationCode: 'LST-D107G',
      carSnapshot: snapFrom(v2),
      packageId: 'express',
      packageName: 'غسيل سريع',
      addons: [],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المالكي · شارع عدنان المالكي، المسارات 1–4',
      date: isoOffset(-4),
      timeSlot: '05:30 م',
      durationMinutes: 25,
      basePrice: 24,
      sizeSurcharge: 12,
      addonsTotal: 0,
      totalPrice: 36,
      paymentMethod: 'card_at_bay',
      status: 'cancelled',
      notes: 'تغيير موعد بسبب المطر',
    },
    {
      id: 'demo_bkg_admin_1',
      ownerId: adminUid,
      vehicleId: va.id,
      confirmationCode: 'LST-ADM01',
      carSnapshot: snapFrom(va),
      packageId: 'signature',
      packageName: 'غسيل يدوي فاخر',
      addons: ['wheel_wax'],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المزة · أوتوستراد المزة، قرب دوار الجمارك',
      date: isoOffset(1),
      timeSlot: '10:00 ص',
      durationMinutes: 60,
      basePrice: 45,
      sizeSurcharge: 12,
      addonsTotal: 16,
      totalPrice: 73,
      paymentMethod: 'card_at_bay',
      status: 'confirmed',
      notes: 'حجز تجريبي لعرض مواعيدي',
    },
    {
      id: 'demo_bkg_admin_2',
      ownerId: adminUid,
      vehicleId: va.id,
      confirmationCode: 'LST-ADM02',
      carSnapshot: snapFrom(va),
      packageId: 'detail',
      packageName: 'تلميع داخلي وخارجي شامل',
      addons: [],
      locationType: 'studio',
      locationAddress: 'فرع دمشق – المالكي · شارع عدنان المالكي، المسارات 1–4',
      date: isoOffset(-2),
      timeSlot: '01:30 م',
      durationMinutes: 110,
      basePrice: 98,
      sizeSurcharge: 12,
      addonsTotal: 0,
      totalPrice: 110,
      paymentMethod: 'card_at_bay',
      status: 'completed',
      notes: 'غسيل مكتمل للمعاينة',
    },
  ];
}

function buildDemoNotifications(adminUid: string): SeedNotif[] {
  return [
    {
      id: 'demo_ntf_1',
      recipientId: adminUid,
      title: 'تم تأكيد الحجز التجريبي · LST-ADM01',
      body: 'غسيل يدوي فاخر لسيارة بي إم دبليو X5 (تيل بحري) في فرع دمشق – المزة.',
      category: 'booking',
      bookingId: 'demo_bkg_admin_1',
    },
    {
      id: 'demo_ntf_2',
      recipientId: adminUid,
      title: 'سيارتك جاهزة للاستلام',
      body: 'انتهى التلميع الداخلي والخارجي الشامل لسيارتك بي إم دبليو X5 (SYR 1001).',
      category: 'status',
      bookingId: 'demo_bkg_admin_2',
    },
    {
      id: 'demo_ntf_3',
      recipientId: adminUid,
      title: 'تم تحميل البيانات التجريبية',
      body: 'أُضيفت 5 حسابات عملاء و7 سيارات و9 حجوزات تجريبية لتجربة لوحة الإدارة.',
      category: 'system',
      bookingId: '',
    },
  ];
}

export async function seedDemoData(adminUid: string): Promise<{ addedCount: number }> {
  const vehicles = buildDemoVehicles(adminUid);
  const bookings = buildDemoBookings(adminUid, vehicles);
  const notifs = buildDemoNotifications(adminUid);

  try {
    const [uSnap, vSnap, bSnap, nSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'vehicles'), limit(100))),
      getDocs(query(collection(db, 'bookings'), limit(100))),
      getDocs(query(collection(db, 'notifications'), limit(100))),
    ]);

    const existingUsers = new Map(uSnap.docs.map((d) => [d.id, d.data()]));
    const existingVehicles = new Set(vSnap.docs.map((d) => d.id));
    const existingBookings = new Set(bSnap.docs.map((d) => d.id));
    const existingNotifs = new Set(nSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    let addedCount = 0;

    for (const u of DEMO_USERS) {
      const prev = existingUsers.get(u.id);
      if (prev) {
        if (!prev.phone) {
          batch.update(doc(db, 'users', u.id), {
            phone: u.phone,
            updatedAt: serverTimestamp(),
          });
          addedCount += 1;
        }
        continue;
      }
      batch.set(doc(db, 'users', u.id), {
        uid: u.id,
        displayName: u.displayName,
        email: u.email,
        phone: u.phone,
        cardNumber: u.cardNumber,
        tier: u.tier,
        washCredits: u.washCredits,
        stampCount: 0,
        totalWashes: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount += 1;
    }

    for (const v of vehicles) {
      if (existingVehicles.has(v.id)) continue;
      batch.set(doc(db, 'vehicles', v.id), {
        ownerId: v.ownerId,
        nickname: v.nickname,
        makeModel: v.makeModel,
        vehicleType: v.vehicleType,
        size: v.size,
        color: v.color,
        colorHex: v.colorHex,
        plateNumber: v.plateNumber,
        year: v.year,
        notes: v.notes,
        isDefault: v.isDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount += 1;
    }

    for (const b of bookings) {
      if (existingBookings.has(b.id)) continue;
      batch.set(doc(db, 'bookings', b.id), {
        ownerId: b.ownerId,
        vehicleId: b.vehicleId,
        confirmationCode: b.confirmationCode,
        carSnapshot: b.carSnapshot,
        packageId: b.packageId,
        packageName: b.packageName,
        addons: b.addons,
        locationType: b.locationType,
        locationAddress: b.locationAddress,
        date: b.date,
        timeSlot: b.timeSlot,
        durationMinutes: b.durationMinutes,
        basePrice: b.basePrice,
        sizeSurcharge: b.sizeSurcharge,
        addonsTotal: b.addonsTotal,
        totalPrice: b.totalPrice,
        paymentMethod: b.paymentMethod,
        status: b.status,
        notes: b.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      addedCount += 1;
    }

    for (const n of notifs) {
      if (existingNotifs.has(n.id)) continue;
      batch.set(doc(db, 'notifications', n.id), {
        recipientId: n.recipientId,
        title: n.title,
        body: n.body,
        category: n.category,
        bookingId: n.bookingId,
        read: false,
        createdAt: serverTimestamp(),
      });
      addedCount += 1;
    }

    if (addedCount > 0) {
      await batch.commit();
    }
    return { addedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed');
  }
}

export async function clearDemoData(adminUid: string): Promise<{ removedCount: number }> {
  try {
    const [bSnap, vSnap, uSnap, nSnap] = await Promise.all([
      getDocs(query(collection(db, 'bookings'), limit(150))),
      getDocs(query(collection(db, 'vehicles'), limit(150))),
      getDocs(query(collection(db, 'users'), limit(150))),
      getDocs(query(collection(db, 'notifications'), limit(150))),
    ]);

    const batch = writeBatch(db);
    let removedCount = 0;

    for (const d of bSnap.docs) {
      if (d.id.startsWith('demo_')) {
        batch.delete(d.ref);
        removedCount += 1;
      }
    }
    for (const d of vSnap.docs) {
      if (d.id.startsWith('demo_')) {
        batch.delete(d.ref);
        removedCount += 1;
      }
    }
    for (const d of uSnap.docs) {
      if (d.id.startsWith('demo_') && d.id !== adminUid) {
        batch.delete(d.ref);
        removedCount += 1;
      }
    }
    for (const d of nSnap.docs) {
      if (d.id.startsWith('demo_')) {
        batch.delete(d.ref);
        removedCount += 1;
      }
    }

    if (removedCount > 0) {
      await batch.commit();
    }
    return { removedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo_clear');
  }
}
