/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountSupportView } from './components/AccountSupportView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { ClayIcon } from './components/ClayIcon.tsx';
import type {
  ProvisionedWorkerCredentials,
  ProvisionWorkerAccountInput,
} from './components/AdminSectorsPanel.tsx';
import { AdminView } from './components/AdminView.tsx';
import { BookingView } from './components/BookingView.tsx';
import { BookingsView } from './components/BookingsView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GarageView } from './components/GarageView.tsx';
import { NotificationDrawer } from './components/NotificationDrawer.tsx';
import { StaffAppView } from './components/StaffAppView.tsx';
import { MobileBottomNav, TopNav } from './components/TopAndBottomNav.tsx';
import { VehicleFormModal } from './components/VehicleFormModal.tsx';
import { WashCardView } from './components/WashCardView.tsx';
import { isActiveBookingStatus } from './lib/bookingStatus.ts';
import {
  getDefaultCatalogSettings,
  getSizeOption,
  mergeCatalogAddons,
  mergeCatalogPackages,
  mergeMonthlyPlans,
  type CreditPack,
} from './lib/catalog.ts';
import { canAccessAdminPortal } from './lib/rbac.ts';
import { DEFAULT_DAMASCUS_SECTORS } from './lib/sectors.ts';
import { normalizeSyrianPhone, SYRIA_PHONE_ERROR } from './lib/syriaPhone.ts';
import { collection, doc, limit, onSnapshot, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  getCurrentAuthUser,
  isCurrentAuthEmailVerified,
  logoutUser,
  onAuthStateChange,
  provisionWorkerAuthAccount,
  reloadCurrentAuthUser,
  sendCurrentUserEmailVerification,
  updateAuthDisplayName,
} from './lib/authService.ts';
import { db, handleFirestoreError, OperationType } from './lib/firebase.ts';
import { clearDemoData, seedDemoData, seedDemoStaffData } from './services/demoSeedService.ts';
import {
  adminCreateTestBookingForWorker,
  adminCreateUserProfile,
  adminDeleteSupportRequest,
  adminDeleteUserProfile,
  adminDispatchBookingToWorker,
  adminSendBulkNotification,
  adminUpdateBookingStatus,
  adminUpdateSupportRequest,
  adminUpdateUserProfile,
  adminUpdateUserRoleAndPermissions,
  cancelBooking,
  completeBooking,
  createBooking,
  createNotification,
  createSupportRequest,
  deleteCustomerAddress,
  deleteFieldWorker,
  deleteNotification,
  deleteWashReview,
  deleteWorkSector,
  ensureUserProfile,
  fetchAllBookingsAdmin,
  fetchAllReviewsAdmin,
  fetchAllSupportRequestsAdmin,
  fetchAllUsersAdmin,
  fetchAllVehiclesAdmin,
  fetchAllWorkersAdmin,
  fetchBookings,
  fetchCardTransactions,
  fetchMySupportRequests,
  fetchNotifications,
  fetchReviews,
  fetchSavedAddresses,
  fetchVehicles,
  getDefaultAvailability,
  markAllNotificationsRead,
  markNotificationRead,
  removeVehicle,
  rescheduleBooking,
  saveAvailabilitySettings,
  saveCatalogSettings,
  saveCustomerAddress,
  saveFieldWorker,
  saveVehicle,
  saveWashReview,
  saveWorkSector,
  seedDefaultDamascusSectors,
  setDefaultVehicle,
  subscribeAvailabilitySettings,
  subscribeCatalogSettings,
  subscribeLinkedWorker,
  subscribeOwnStaffAccess,
  subscribeWorkerAssignedBookings,
  subscribeWorkSectors,
  topUpWashCard,
  workerUpdateAvailability,
  workerUpdateBookingStage,
  workerUpdateLocation,
  type SaveFieldWorkerInput,
  type SaveWorkSectorInput,
} from './services/washService.ts';
import type {
  AdminPermission,
  AppTab,
  AppUser,
  AvailabilitySettings,
  Booking,
  BookingStatus,
  CardTransaction,
  CatalogSettings,
  FieldWorker,
  LocationType,
  MonthlyPlan,
  NotificationCategory,
  NotificationItem,
  PackageId,
  PaymentMethod,
  SavedAddress,
  SavedAddressInput,
  StaffAccessRecord,
  SupportRequest,
  SupportRequestStatus,
  SupportRequestType,
  UserProfile,
  UserRole,
  Vehicle,
  VehicleFormInput,
  WashReview,
  WashReviewInput,
  WorkerAvailability,
  WorkerUnitType,
  WorkSector,
} from './types/models.ts';

function isAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.hash === '#/admin' ||
    window.location.hash === '#admin'
  );
}

function isStaffRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/staff' ||
    window.location.hash === '#/staff' ||
    window.location.hash === '#staff'
  );
}

function LusterApp() {
  const [adminMode, setAdminMode] = useState<boolean>(() => isAdminRoute());
  const [staffMode, setStaffMode] = useState<boolean>(() => isStaffRoute());
  const [activeTab, setActiveTab] = useState<Exclude<AppTab, 'admin'>>('book');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [transactions, setTransactions] = useState<CardTransaction[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reviews, setReviews] = useState<WashReview[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [mySupportRequests, setMySupportRequests] = useState<SupportRequest[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [adminVehicles, setAdminVehicles] = useState<Vehicle[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<UserProfile[]>([]);
  const [adminReviews, setAdminReviews] = useState<WashReview[]>([]);
  const [adminSupportRequests, setAdminSupportRequests] = useState<SupportRequest[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [staffAccess, setStaffAccess] = useState<StaffAccessRecord | null>(null);
  const [availability, setAvailability] = useState<AvailabilitySettings>(() => getDefaultAvailability());
  const [catalog, setCatalog] = useState<CatalogSettings>(() => getDefaultCatalogSettings());
  const [sectors, setSectors] = useState<WorkSector[]>(DEFAULT_DAMASCUS_SECTORS);
  const [sectorsPersisted, setSectorsPersisted] = useState(false);
  const [workers, setWorkers] = useState<FieldWorker[]>([]);
  const [linkedWorker, setLinkedWorker] = useState<FieldWorker | null>(null);
  const [workerLoading, setWorkerLoading] = useState(false);
  const [workerBookings, setWorkerBookings] = useState<Booking[]>([]);

  const [bannerError, setBannerError] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 3600);
  }, []);

  const loadAccountData = useCallback(async (activeUser: AppUser) => {
    setDataLoading(true);
    setBannerError('');
    try {
      const [prof, vehs, bkgs, txs, notifs, revs, addrs, sups] = await Promise.all([
        ensureUserProfile(activeUser),
        fetchVehicles(activeUser.uid),
        fetchBookings(activeUser.uid),
        fetchCardTransactions(activeUser.uid),
        fetchNotifications(activeUser.uid),
        fetchReviews(activeUser.uid),
        fetchSavedAddresses(activeUser.uid).catch(() => []),
        fetchMySupportRequests(activeUser.uid).catch(() => []),
      ]);
      setProfile(prof);
      setVehicles(vehs);
      setBookings(bkgs);
      setTransactions(txs);
      setNotifications(notifs);
      setReviews(revs);
      setSavedAddresses(addrs);
      setMySupportRequests(sups);
    } catch (error) {
      console.error('Failed loading account data:', error);
      setBannerError('تعذر تحميل سياراتك ومواعيدك المحفوظة حالياً.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    const currentUser = getCurrentAuthUser();
    if (!currentUser || !canAccessAdminPortal(currentUser.email, staffAccess)) return;
    if (!isCurrentAuthEmailVerified()) {
      setBannerError(
        'لعرض بيانات الإدارة من السحابة، يرجى توثيق بريدك الإلكتروني عبر رابط التفعيل ثم الضغط على «تحققتُ بالفعل».',
      );
      return;
    }
    setAdminLoading(true);
    setBannerError('');
    try {
      const [allBkgs, allVehs, allUsers, allRevs, allWorkers, allSups] = await Promise.all([
        fetchAllBookingsAdmin(),
        fetchAllVehiclesAdmin(),
        fetchAllUsersAdmin(),
        fetchAllReviewsAdmin(),
        fetchAllWorkersAdmin(),
        fetchAllSupportRequestsAdmin().catch(() => []),
      ]);
      setAdminBookings(allBkgs);
      setAdminVehicles(allVehs);
      setAdminCustomers(allUsers);
      setAdminReviews(allRevs);
      setWorkers(allWorkers);
      setAdminSupportRequests(allSups);
    } catch (error) {
      console.error('Failed loading admin data:', error);
      setBannerError('تعذر تحميل بيانات لوحة الإدارة. تأكد من صلاحيات حسابك وتوثيق بريدك الإلكتروني.');
    } finally {
      setAdminLoading(false);
    }
  }, [staffAccess]);

  useEffect(() => {
    const unsubscribe = onAuthStateChange((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadAccountData(nextUser);
      } else {
        setProfile(null);
        setVehicles([]);
        setBookings([]);
        setTransactions([]);
        setNotifications([]);
        setReviews([]);
        setSavedAddresses([]);
        setMySupportRequests([]);
        setAdminBookings([]);
        setAdminVehicles([]);
        setAdminCustomers([]);
        setAdminReviews([]);
        setAdminSupportRequests([]);
        setWorkers([]);
        setLinkedWorker(null);
        setWorkerBookings([]);
        setStaffAccess(null);
      }
    });
    return unsubscribe;
  }, [loadAccountData]);

  const userUid = user?.uid ?? '';
  useEffect(() => {
    if (!userUid) {
      setStaffAccess(null);
      return;
    }
    const unsubscribe = subscribeOwnStaffAccess(userUid, setStaffAccess);
    return unsubscribe;
  }, [userUid]);

  useEffect(() => {
    if (!userUid) {
      setLinkedWorker(null);
      setWorkerBookings([]);
      setWorkerLoading(false);
      return;
    }
    setWorkerLoading(true);
    const unsub = subscribeLinkedWorker(userUid, (w) => {
      setLinkedWorker(w);
      setWorkerLoading(false);
    });
    return unsub;
  }, [userUid]);

  const linkedWorkerAuthUid = linkedWorker?.authUid ?? '';
  useEffect(() => {
    if (!linkedWorkerAuthUid) {
      setWorkerBookings([]);
      return;
    }
    const unsub = subscribeWorkerAssignedBookings(linkedWorkerAuthUid, setWorkerBookings);
    return unsub;
  }, [linkedWorkerAuthUid]);

  useEffect(() => {
    const unsubscribe = subscribeAvailabilitySettings(setAvailability);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeCatalogSettings(setCatalog);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeWorkSectors((list, persisted) => {
      setSectors(list);
      setSectorsPersisted(persisted);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setAdminMode(isAdminRoute());
      setStaffMode(isStaffRoute());
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const adminEmail = user?.email ?? '';
  const hasPortalAccess = canAccessAdminPortal(adminEmail, staffAccess);
  const canListenAdmin =
    adminMode &&
    authReady &&
    Boolean(user) &&
    hasPortalAccess &&
    isCurrentAuthEmailVerified();

  useEffect(() => {
    if (adminMode && authReady && user && hasPortalAccess) {
      void loadAdminData();
    }
  }, [adminMode, authReady, user, hasPortalAccess, loadAdminData]);

  useEffect(() => {
    if (!canListenAdmin) return;

    const usersQuery = query(collection(db, 'users'), limit(200));
    const bookingsQuery = query(collection(db, 'bookings'), limit(150));
    const vehiclesQuery = query(collection(db, 'vehicles'), limit(150));
    const reviewsQuery = query(collection(db, 'reviews'), limit(100));
    const workersQuery = query(collection(db, 'workers'), limit(150));

    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => d.data() as UserProfile)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAdminCustomers(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      },
    );

    const unsubBookings = onSnapshot(
      bookingsQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAdminBookings(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      },
    );

    const unsubVehicles = onSnapshot(
      vehiclesQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAdminVehicles(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vehicles');
      },
    );

    const unsubReviews = onSnapshot(
      reviewsQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WashReview, 'id'>) }))
          .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
        setAdminReviews(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      },
    );

    const unsubWorkers = onSnapshot(
      workersQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FieldWorker, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
        setWorkers(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'workers');
      },
    );

    const supportQuery = query(collection(db, 'supportRequests'), limit(120));
    const unsubSupport = onSnapshot(
      supportQuery,
      (snap) => {
        const sorted = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportRequest, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setAdminSupportRequests(sorted);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'supportRequests');
      },
    );

    return () => {
      unsubUsers();
      unsubBookings();
      unsubVehicles();
      unsubReviews();
      unsubWorkers();
      unsubSupport();
    };
  }, [canListenAdmin]);

  const openAdminConsole = () => {
    window.location.hash = '#/admin';
    setAdminMode(true);
    setStaffMode(false);
  };

  const exitAdminConsole = () => {
    if (window.location.pathname === '/admin') {
      window.history.pushState({}, '', '/');
    } else {
      window.location.hash = '';
    }
    setAdminMode(false);
  };

  const openStaffConsole = () => {
    window.location.hash = '#/staff';
    setStaffMode(true);
    setAdminMode(false);
  };

  const exitStaffConsole = () => {
    if (window.location.pathname === '/staff') {
      window.history.pushState({}, '', '/');
    } else {
      window.location.hash = '';
    }
    setStaffMode(false);
  };

  const handleSignIn = () => {
    setBannerError('');
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    await logoutUser();
    setActiveTab('book');
  };

  const handleSaveVehicle = async (input: VehicleFormInput, editingId?: string) => {
    if (!user) return;
    setVehicleSaving(true);
    try {
      await saveVehicle(user.uid, input, vehicles, editingId);
      const refreshed = await fetchVehicles(user.uid);
      setVehicles(refreshed);
      showToast(editingId ? 'تم تحديث بيانات السيارة' : 'تم حفظ السيارة في مرآبك');
    } finally {
      setVehicleSaving(false);
    }
  };

  const handleSetDefaultVehicle = async (vehId: string) => {
    if (!user) return;
    await setDefaultVehicle(vehId, vehicles);
    setVehicles(await fetchVehicles(user.uid));
    showToast('تم تحديث السيارة الافتراضية');
  };

  const handleDeleteVehicle = async (vehId: string) => {
    if (!user) return;
    await removeVehicle(vehId);
    setVehicles(await fetchVehicles(user.uid));
    showToast('تم حذف السيارة');
  };

  const mergedPackages = useMemo(() => mergeCatalogPackages(catalog), [catalog]);
  const mergedAddons = useMemo(() => mergeCatalogAddons(catalog), [catalog]);
  const mergedPlans = useMemo(() => mergeMonthlyPlans(catalog), [catalog]);

  const handleCreateBooking = async (payload: {
    existingVehicleId?: string;
    newVehicleInput?: VehicleFormInput;
    packageId: PackageId;
    addonIds: string[];
    locationType: LocationType;
    locationAddress: string;
    date: string;
    timeSlot: string;
    paymentMethod: PaymentMethod;
    notes: string;
    requiredUnitType: WorkerUnitType;
    sectorId?: string;
    sectorName?: string;
    carLat?: number;
    carLng?: number;
  }) => {
    if (!user || !profile) {
      throw new Error('يرجى تسجيل الدخول أولاً.');
    }
    const pkg = mergedPackages.find((p) => p.id === payload.packageId) ?? mergedPackages[0];
    const chosenSize = payload.existingVehicleId
      ? vehicles.find((v) => v.id === payload.existingVehicleId)?.size ?? 'midsize'
      : payload.newVehicleInput?.size ?? 'midsize';
    const sizeSurcharge = getSizeOption(chosenSize).surcharge;
    const pickedAddons = mergedAddons.filter((a) => payload.addonIds.includes(a.id));
    const addonTotal = pickedAddons.reduce((sum, a) => sum + a.price, 0);
    const durationMinutes = pkg.durationMinutes + pickedAddons.reduce((sum, a) => sum + a.durationMinutes, 0);

    const res = await createBooking({
      uid: user.uid,
      profile,
      existingVehicleId: payload.existingVehicleId,
      newVehicleInput: payload.newVehicleInput,
      existingVehicles: vehicles,
      pkg,
      addonIds: payload.addonIds,
      addonTotal,
      sizeSurcharge,
      durationMinutes,
      locationType: payload.locationType,
      locationAddress: payload.locationAddress,
      date: payload.date,
      timeSlot: payload.timeSlot,
      paymentMethod: payload.paymentMethod,
      notes: payload.notes,
      requiredUnitType: payload.requiredUnitType,
      sectorId: payload.sectorId,
      sectorName: payload.sectorName,
      carLat: payload.carLat,
      carLng: payload.carLng,
    });

    await loadAccountData(user);
    showToast(`تم تأكيد الحجز ${res.confirmationCode}`);
    return { confirmationCode: res.confirmationCode };
  };

  const handleReschedule = async (
    bookingId: string,
    date: string,
    timeSlot: string,
    locationAddress: string,
    notes: string,
  ) => {
    if (!user) return;
    await rescheduleBooking(bookingId, date, timeSlot, locationAddress, notes, user.uid);
    await loadAccountData(user);
    showToast('تم إعادة جدولة الموعد');
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!user) return;
    await cancelBooking(bookingId, user.uid);
    await loadAccountData(user);
    showToast('تم إلغاء الموعد');
  };

  const handleCompleteBooking = async (bookingId: string) => {
    if (!user) return;
    await completeBooking(bookingId, user.uid);
    await loadAccountData(user);
    showToast('تم تحديد الغسيل كمكتمل');
  };

  const handleSaveReview = async (input: WashReviewInput, isExisting: boolean) => {
    if (!user) return;
    const saved = await saveWashReview(user.uid, input, isExisting);
    setReviews((prev) => {
      const rest = prev.filter((r) => r.bookingId !== saved.bookingId);
      return [saved, ...rest];
    });
    showToast(isExisting ? 'تم تحديث تقييمك بنجاح' : 'شكراً لك! تم إرسال تقييمك');
  };

  const handleDeleteReview = async (bookingId: string) => {
    await deleteWashReview(bookingId);
    setReviews((prev) => prev.filter((r) => r.bookingId !== bookingId));
    showToast('تم حذف التقييم');
  };

  const handleTopUp = async (pack: CreditPack) => {
    if (!user || !profile) return;
    await topUpWashCard(user.uid, profile, pack);
    await loadAccountData(user);
    showToast(`تمت إضافة ${pack.credits} رصيد غسيل`);
  };

  const handleMarkNotifRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const handleMarkAllNotifsRead = async () => {
    await markAllNotificationsRead(notifications);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleDeleteNotif = async (id: string) => {
    await deleteNotification(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleAdminStatusUpdate = async (booking: Booking, nextStatus: BookingStatus) => {
    await adminUpdateBookingStatus(booking, nextStatus);
    await Promise.all([loadAdminData(), user ? loadAccountData(user) : Promise.resolve()]);
    showToast('تم تحديث الحالة وإشعار العميل');
  };

  const handleAdminSendNotification = async (args: {
    recipientId: string;
    title: string;
    body: string;
    category: NotificationCategory;
  }) => {
    await createNotification(args);
    if (user && args.recipientId === user.uid) {
      setNotifications(await fetchNotifications(user.uid));
    }
    showToast('تم إرسال الإشعار');
  };

  const handleAdminCreateUser = async (input: {
    displayName: string;
    email: string;
    phone?: string;
    washCredits: number;
    tier: UserProfile['tier'];
    role?: UserRole;
    permissions?: AdminPermission[];
  }) => {
    const created = await adminCreateUserProfile(input);
    setAdminCustomers((prev) => [created, ...prev.filter((c) => c.uid !== created.uid)]);
    showToast('تمت إضافة المستخدم بنجاح');
    return created;
  };

  const handleAdminUpdateUser = async (
    uid: string,
    input: {
      displayName: string;
      phone?: string;
      washCredits: number;
      tier: UserProfile['tier'];
    },
  ) => {
    await adminUpdateUserProfile(uid, input);
    await Promise.all([loadAdminData(), user && uid === user.uid ? loadAccountData(user) : Promise.resolve()]);
    showToast('تم تحديث بيانات المستخدم');
  };

  const handleAdminUpdateUserRole = async (
    uid: string,
    email: string,
    role: UserRole,
    permissions: AdminPermission[],
  ) => {
    await adminUpdateUserRoleAndPermissions(uid, email, role, permissions);
    showToast('تم حفظ الدور والصلاحيات في السحابة');
  };

  const handleAdminDeleteUser = async (uid: string) => {
    await adminDeleteUserProfile(uid);
    setAdminCustomers((prev) => prev.filter((c) => c.uid !== uid));
    showToast('تم حذف ملف المستخدم');
  };

  const handleSeedDemoData = async () => {
    if (!user) return;
    setBannerError('');
    try {
      const { addedCount } = await seedDemoData(user.uid);
      await Promise.all([loadAdminData(), loadAccountData(user)]);
      showToast(
        addedCount > 0
          ? `تمت إضافة ${addedCount} سجل تجريبي بنجاح`
          : 'البيانات التجريبية مضافة بالفعل',
      );
    } catch (error) {
      console.error('Failed seeding demo data:', error);
      setBannerError('تعذر إضافة البيانات التجريبية. تأكد من صلاحيات المسؤول وحاول مرة أخرى.');
    }
  };

  const handleSeedDemoStaffData = async () => {
    if (!user) return;
    setBannerError('');
    try {
      const { addedCount } = await seedDemoStaffData();
      await Promise.all([loadAdminData(), loadAccountData(user)]);
      showToast(
        addedCount > 0
          ? `تمت إضافة ${addedCount} سجل موظفين وعمال تجريبي بنجاح`
          : 'بيانات الموظفين والعمال التجريبية مضافة بالفعل',
      );
    } catch (error) {
      console.error('Failed seeding demo staff data:', error);
      setBannerError('تعذر إضافة الموظفين والعمال التجريبيين. تأكد من صلاحيات المدير العام.');
    }
  };

  const handleClearDemoData = async () => {
    if (!user) return;
    setBannerError('');
    try {
      const { removedCount } = await clearDemoData(user.uid);
      await Promise.all([loadAdminData(), loadAccountData(user)]);
      showToast(
        removedCount > 0
          ? `تم حذف ${removedCount} سجل تجريبي`
          : 'لا توجد بيانات تجريبية لحذفها',
      );
    } catch (error) {
      console.error('Failed clearing demo data:', error);
      setBannerError('تعذر حذف البيانات التجريبية. يرجى المحاولة مرة أخرى.');
    }
  };

  const handleSaveAvailability = async (next: AvailabilitySettings) => {
    const saved = await saveAvailabilitySettings(next);
    setAvailability(saved);
    showToast('تم حفظ جدول الأوقات المتاحة');
  };

  const handleSeedDefaultSectors = async () => {
    await seedDefaultDamascusSectors();
    showToast('تم اعتماد قطاعات دمشق الـ 5 في السحابة');
  };

  const handleSaveSector = async (input: SaveWorkSectorInput): Promise<string> => {
    const id = await saveWorkSector(input);
    showToast(input.id ? 'تم تحديث القطاع بنجاح' : 'تمت إضافة القطاع الجديد');
    return id;
  };

  const handleDeleteSector = async (sectorId: string) => {
    await deleteWorkSector(sectorId);
    showToast('تم حذف القطاع');
  };

  const handleSaveWorker = async (input: SaveFieldWorkerInput): Promise<FieldWorker> => {
    const saved = await saveFieldWorker(input);
    setWorkers((prev) =>
      [saved, ...prev.filter((w) => w.id !== saved.id)].sort((a, b) =>
        a.name.localeCompare(b.name, 'ar'),
      ),
    );
    showToast(input.id ? 'تم تحديث بيانات العامل' : 'تمت إضافة العامل بنجاح');
    return saved;
  };

  const handleDeleteWorker = async (workerId: string) => {
    await deleteFieldWorker(workerId);
    setWorkers((prev) => prev.filter((w) => w.id !== workerId));
    showToast('تم حذف العامل');
  };

  const handleProvisionWorkerAccount = async (
    input: ProvisionWorkerAccountInput,
  ): Promise<ProvisionedWorkerCredentials> => {
    if (!user) {
      throw new Error('يرجى تسجيل الدخول كمدير عام أولاً.');
    }
    const authAccount = await provisionWorkerAuthAccount(
      input.email,
      input.password,
      input.name,
    );
    const savedWorker = await saveFieldWorker({
      id: input.existingWorker?.id,
      name: input.name,
      phone: input.phone,
      unitType: input.unitType,
      sectorId: input.sectorId,
      active: true,
      notes: input.existingWorker?.notes || 'حساب تجريبي لتطبيق العامل الميداني #/staff',
      authUid: authAccount.uid,
      email: authAccount.email,
      workerRole: input.workerRole,
      teamName: input.teamName,
      approved: true,
      availabilityStatus: 'available',
      payoutPerWashUsd: input.payoutPerWashUsd,
    });
    let bookingCreated = false;
    if (input.assignSampleTask) {
      try {
        const sector = sectors.find((s) => s.id === savedWorker.sectorId);
        await adminCreateTestBookingForWorker({
          adminUid: user.uid,
          worker: savedWorker,
          sector,
          existingVehicle: adminVehicles[0],
        });
        bookingCreated = true;
      } catch (bookingError) {
        console.error('Optional sample task creation failed:', bookingError);
      }
    }
    await loadAdminData();
    showToast(
      bookingCreated
        ? `تم إنشاء حساب دخول للعامل ${savedWorker.name} وإسناد مهمة تجريبية`
        : `تم إنشاء حساب دخول للعامل ${savedWorker.name}`,
    );
    return {
      worker: savedWorker,
      email: authAccount.email,
      password: input.password,
      uid: authAccount.uid,
      bookingCreated,
    };
  };

  const handleDispatchBooking = async (
    booking: Booking,
    args: {
      sectorId: string;
      sectorName: string;
      workerId: string;
      workerUid?: string;
      workerName: string;
      workerPhone: string;
      unitType: WorkerUnitType;
    },
  ) => {
    await adminDispatchBookingToWorker(booking, args);
    await Promise.all([loadAdminData(), user ? loadAccountData(user) : Promise.resolve()]);
    showToast('تم حفظ التوجيه وإشعار العميل');
  };

  const handleSaveCatalog = async (next: CatalogSettings) => {
    const saved = await saveCatalogSettings(next);
    setCatalog(saved);
    showToast('تم حفظ الخدمات والأسعار والباقات الشهرية');
  };

  const handleUpdateSupportRequest = async (
    request: SupportRequest,
    status: SupportRequestStatus,
    adminReply: string,
  ) => {
    await adminUpdateSupportRequest(request, status, adminReply);
    setAdminSupportRequests(await fetchAllSupportRequestsAdmin().catch(() => adminSupportRequests));
    showToast('تم تحديث طلب الدعم وإشعار العميل');
  };

  const handleDeleteSupportRequest = async (requestId: string) => {
    await adminDeleteSupportRequest(requestId);
    setAdminSupportRequests((prev) => prev.filter((r) => r.id !== requestId));
    showToast('تم حذف الطلب');
  };

  const handleSendBulkNotification = async (args: {
    recipientIds: string[];
    title: string;
    body: string;
    category: NotificationCategory;
  }) => {
    const count = await adminSendBulkNotification(args);
    showToast(`تم إرسال الإعلان إلى ${count} عميل`);
    return count;
  };

  const handleUpdateCustomerProfile = async (displayName: string, phone: string) => {
    if (!user) return;
    const cleanName = displayName.trim().slice(0, 80);
    if (cleanName.length < 2) {
      throw new Error('يرجى إدخال اسم صحيح.');
    }
    let cleanPhone = '';
    if (phone.trim()) {
      const normalized = normalizeSyrianPhone(phone);
      if (!normalized) {
        throw new Error(SYRIA_PHONE_ERROR);
      }
      cleanPhone = normalized;
    }
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      await updateAuthDisplayName(cleanName);
      setProfile((prev) => (prev ? { ...prev, displayName: cleanName, phone: cleanPhone } : prev));
      showToast('تم تحديث ملفك الشخصي');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSaveAddress = async (input: SavedAddressInput, editingId?: string) => {
    if (!user) return;
    await saveCustomerAddress(user.uid, input, savedAddresses, editingId);
    setSavedAddresses(await fetchSavedAddresses(user.uid));
    showToast(editingId ? 'تم تحديث العنوان' : 'تم حفظ العنوان بنجاح');
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!user) return;
    await deleteCustomerAddress(addressId);
    setSavedAddresses((prev) => prev.filter((a) => a.id !== addressId));
    showToast('تم حذف العنوان');
  };

  const handleSubmitSupport = async (args: {
    type: SupportRequestType;
    subject: string;
    message: string;
  }) => {
    if (!user) return;
    await createSupportRequest({
      uid: user.uid,
      userName: profile?.displayName ?? user.displayName,
      userEmail: profile?.email ?? user.email,
      userPhone: profile?.phone ?? user.phone,
      type: args.type,
      subject: args.subject,
      message: args.message,
    });
    setMySupportRequests(await fetchMySupportRequests(user.uid));
    showToast('تم إرسال طلبك إلى الإدارة بنجاح');
  };

  const handleRequestPlan = async (plan: MonthlyPlan) => {
    if (!user) {
      handleSignIn();
      return;
    }
    await createSupportRequest({
      uid: user.uid,
      userName: profile?.displayName ?? user.displayName,
      userEmail: profile?.email ?? user.email,
      userPhone: profile?.phone ?? user.phone,
      type: 'support',
      subject: `طلب اشتراك: ${plan.name}`,
      message: `أرغب في تفعيل باقة «${plan.name}» (${plan.washesPerMonth} زيارات/شهر بسعر $${plan.priceUsd}). يرجى التواصل معي لتأكيد التفعيل.`,
    });
    setMySupportRequests(await fetchMySupportRequests(user.uid));
    showToast(`تم إرسال طلب الاشتراك في ${plan.name}`);
  };

  const handleWorkerStageUpdate = async (
    booking: Booking,
    nextStatus: Exclude<BookingStatus, 'confirmed' | 'assigned' | 'cancelled'>,
    executionNotes?: string,
    coords?: { lat: number; lng: number },
  ) => {
    await workerUpdateBookingStage(booking, nextStatus, executionNotes, coords);
    showToast('تم تحديث حالة المهمة وإشعار العميل');
  };

  const handleWorkerAvailabilityUpdate = async (workerId: string, status: WorkerAvailability) => {
    await workerUpdateAvailability(workerId, status);
    showToast('تم تحديث حالة التوافر');
  };

  const handleWorkerLocationUpdate = async (workerId: string, lat: number, lng: number) => {
    await workerUpdateLocation(workerId, lat, lng);
    showToast('تم تحديث موقعك الحالي');
  };

  const isAdmin = canAccessAdminPortal(user?.email, staffAccess);
  const showStaffShortcut = isAdmin || Boolean(linkedWorker);

  const upcomingCount = bookings.filter((b) => isActiveBookingStatus(b.status)).length;
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        تم الوصول إلى حد استخدام Google Maps Platform. إذا كنت مالك التطبيق، يمكنك زيارة{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          موقع مطوري الخرائط
        </a>{' '}
        للاطلاع على تعليمات تحديث حسابك.
      </span>
    </div>
  ) : null;

  const handleSendVerifyEmail = async () => {
    setVerifyingEmail(true);
    try {
      await sendCurrentUserEmailVerification();
      showToast('تم إرسال رابط التفعيل إلى بريدك الإلكتروني');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'تعذر إرسال رابط التفعيل حالياً.');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleCheckVerifyStatus = async () => {
    setVerifyingEmail(true);
    try {
      const verified = await reloadCurrentAuthUser();
      if (verified) {
        setBannerError('');
        showToast('تم توثيق بريدك الإلكتروني بنجاح');
        await loadAdminData();
      } else {
        showToast('لم يتم توثيق البريد بعد. افتح الرابط المرسل إلى بريدك أولاً.');
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'تعذر التحقق من حالة البريد حالياً.');
    } finally {
      setVerifyingEmail(false);
    }
  };

  if (staffMode) {
    return (
      <>
        {quotaBanner}
        <StaffAppView
          user={user}
          worker={linkedWorker}
          workerLoading={workerLoading}
          assignedBookings={workerBookings}
          sectors={sectors}
          isAdmin={isAdmin}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onExitStaff={exitStaffConsole}
          onOpenAdmin={openAdminConsole}
          onUpdateBookingStage={handleWorkerStageUpdate}
          onUpdateAvailability={handleWorkerAvailabilityUpdate}
          onUpdateLocation={handleWorkerLocationUpdate}
        />
        {toastMessage && (
          <div className="fixed bottom-6 start-6 z-50 px-4 py-2.5 rounded-xl bg-[#0D1B24] text-white text-sm font-medium shadow-lg whitespace-nowrap">
            {toastMessage}
          </div>
        )}
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(msg) => showToast(msg)}
        />
      </>
    );
  }

  if (adminMode) {
    const showVerifyActions = Boolean(user) && hasPortalAccess && !isCurrentAuthEmailVerified();
    return (
      <>
        {quotaBanner}
        {bannerError && (
          <div className="bg-[#FEF2F2] border-b border-[#FECACA] text-[#991B1B] px-4 py-2.5 text-xs md:text-sm flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50">
            <span>{bannerError}</span>
            <div className="flex items-center gap-2 shrink-0">
              {showVerifyActions && (
                <>
                  <button
                    type="button"
                    disabled={verifyingEmail}
                    onClick={() => void handleSendVerifyEmail()}
                    className="px-3 py-1.5 rounded-lg bg-[#0D5C75] text-white text-xs font-semibold hover:bg-[#094659] cursor-pointer disabled:opacity-60"
                  >
                    إرسال رابط التوثيق
                  </button>
                  <button
                    type="button"
                    disabled={verifyingEmail}
                    onClick={() => void handleCheckVerifyStatus()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-[#991B1B] text-xs font-semibold hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-60"
                  >
                    تحققتُ بالفعل
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setBannerError('')}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
        <AdminView
          user={user}
          staffAccess={staffAccess}
          bookings={adminBookings}
          vehicles={adminVehicles}
          customers={adminCustomers}
          reviews={adminReviews}
          loading={adminLoading}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onExitAdmin={exitAdminConsole}
          onRefresh={loadAdminData}
          onUpdateBookingStatus={handleAdminStatusUpdate}
          onSendNotification={handleAdminSendNotification}
          onCreateUser={handleAdminCreateUser}
          onUpdateUser={handleAdminUpdateUser}
          onUpdateUserRole={handleAdminUpdateUserRole}
          onDeleteUser={handleAdminDeleteUser}
          onSeedDemoData={handleSeedDemoData}
          onSeedDemoStaffData={handleSeedDemoStaffData}
          onClearDemoData={handleClearDemoData}
          availability={availability}
          onSaveAvailability={handleSaveAvailability}
          sectors={sectors}
          sectorsPersisted={sectorsPersisted}
          workers={workers}
          onSeedDefaultSectors={handleSeedDefaultSectors}
          onSaveSector={handleSaveSector}
          onDeleteSector={handleDeleteSector}
          onSaveWorker={handleSaveWorker}
          onDeleteWorker={handleDeleteWorker}
          onDispatchBooking={handleDispatchBooking}
          catalog={catalog}
          onSaveCatalog={handleSaveCatalog}
          supportRequests={adminSupportRequests}
          onUpdateSupportRequest={handleUpdateSupportRequest}
          onDeleteSupportRequest={handleDeleteSupportRequest}
          onSendBulkNotification={handleSendBulkNotification}
          onProvisionWorkerAccount={handleProvisionWorkerAccount}
          onOpenStaffApp={openStaffConsole}
        />
        {toastMessage && (
          <div className="fixed bottom-6 start-6 z-50 px-4 py-2.5 rounded-xl bg-[#0D1B24] text-white text-sm font-medium shadow-lg whitespace-nowrap">
            {toastMessage}
          </div>
        )}
        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onSuccess={(msg) => showToast(msg)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen text-[#0F2130] flex flex-col">
      {quotaBanner}
      <TopNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab as Exclude<AppTab, 'admin'>)}
        user={user}
        profile={profile}
        isAdmin={isAdmin}
        showStaffApp={showStaffShortcut}
        upcomingCount={upcomingCount}
        unreadNotifications={unreadNotifications}
        onOpenNotifications={() => setNotifDrawerOpen(true)}
        onOpenAdmin={openAdminConsole}
        onOpenStaffApp={openStaffConsole}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {bannerError && (
        <div className="max-w-6xl w-full mx-auto px-4 lg:px-6 pt-3">
          <div className="flex items-center justify-between gap-4 bg-[#FEF2F2] text-[#991B1B] text-sm px-4 py-3 rounded-xl">
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError('')}
              className="text-xs font-medium underline shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0D1B24] text-white text-sm font-medium shadow-lg whitespace-nowrap">
          {toastMessage}
        </div>
      )}

      <main className="flex-1 pb-24 lg:pb-12">
        {!authReady ? (
          <div className="max-w-6xl mx-auto px-4 lg:px-6 py-12">
            <div className="h-64 rounded-3xl clay-card animate-pulse" />
          </div>
        ) : activeTab === 'book' ? (
          <BookingView
            user={user}
            profile={profile}
            vehicles={vehicles}
            availability={availability}
            sectors={sectors}
            catalogPackages={mergedPackages}
            catalogAddons={mergedAddons}
            savedAddresses={savedAddresses}
            preselectedVehicleId={preselectedVehicleId}
            onClearPreselect={() => setPreselectedVehicleId(null)}
            onSignIn={handleSignIn}
            onCreateBooking={handleCreateBooking}
            onGoToBookings={() => setActiveTab('bookings')}
            onGoToCard={() => setActiveTab('card')}
          />
        ) : activeTab === 'garage' ? (
          <GarageView
            user={user}
            vehicles={vehicles}
            loading={dataLoading}
            onSignIn={handleSignIn}
            onAddVehicle={() => {
              setEditingVehicle(null);
              setVehicleModalOpen(true);
            }}
            onEditVehicle={(veh) => {
              setEditingVehicle(veh);
              setVehicleModalOpen(true);
            }}
            onSetDefault={handleSetDefaultVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onBookWithVehicle={(vehId) => {
              setPreselectedVehicleId(vehId);
              setActiveTab('book');
            }}
          />
        ) : activeTab === 'bookings' ? (
          <BookingsView
            user={user}
            bookings={bookings}
            availability={availability}
            loading={dataLoading}
            onSignIn={handleSignIn}
            onGoToBook={() => setActiveTab('book')}
            onReschedule={handleReschedule}
            onCancel={handleCancelBooking}
            onComplete={handleCompleteBooking}
            reviews={reviews}
            onSaveReview={handleSaveReview}
            onDeleteReview={handleDeleteReview}
          />
        ) : activeTab === 'account' ? (
          <AccountSupportView
            user={user}
            profile={profile}
            sectors={sectors}
            addresses={savedAddresses}
            supportRequests={mySupportRequests}
            monthlyPlans={mergedPlans}
            onSignIn={handleSignIn}
            onUpdateProfile={handleUpdateCustomerProfile}
            onSaveAddress={handleSaveAddress}
            onDeleteAddress={handleDeleteAddress}
            onSubmitSupport={handleSubmitSupport}
            onRequestPlan={handleRequestPlan}
            onOpenStaffApp={openStaffConsole}
            showStaffShortcut={showStaffShortcut}
          />
        ) : (
          <WashCardView
            user={user}
            profile={profile}
            vehicles={vehicles}
            transactions={transactions}
            loading={dataLoading}
            onSignIn={handleSignIn}
            onTopUp={handleTopUp}
            onGoToGarage={() => setActiveTab('garage')}
          />
        )}
      </main>

      <footer className="clay-nav border-t mb-16 lg:mb-0">
        <div className="max-w-6xl mx-auto px-4 lg:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B6175]">
          <span className="inline-flex items-center gap-2 font-medium text-[#0F2130]">
            <BrandLogo size="xs" showWordmark={false} />
            <span>
              <bdi dir="ltr" className="font-bold">
                Dar &amp; Car
              </bdi>{' '}
              لغسيل السيارات
            </span>
          </span>
          <div className="flex items-center gap-4">
            {showStaffShortcut && (
              <button
                type="button"
                onClick={openStaffConsole}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:underline transition-colors cursor-pointer"
              >
                <span>تطبيق العامل الميداني</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={openAdminConsole}
                className="inline-flex items-center gap-2 font-semibold text-[#0D5C75] hover:underline transition-colors cursor-pointer"
              >
                <ClayIcon name="shield" size="xs" />
                <span>بوابة لوحة الإدارة</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab as Exclude<AppTab, 'admin'>)}
        upcomingCount={upcomingCount}
      />

      <NotificationDrawer
        open={notifDrawerOpen}
        notifications={notifications}
        loading={dataLoading}
        signedIn={Boolean(user)}
        onClose={() => setNotifDrawerOpen(false)}
        onSignIn={handleSignIn}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllNotifsRead}
        onDelete={handleDeleteNotif}
      />

      <VehicleFormModal
        open={vehicleModalOpen}
        editingVehicle={editingVehicle}
        saving={vehicleSaving}
        onClose={() => {
          setVehicleModalOpen(false);
          setEditingVehicle(null);
        }}
        onSubmit={handleSaveVehicle}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LusterApp />
    </ErrorBoundary>
  );
}
