export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
}

export interface AppTimestamp {
  seconds: number;
  nanoseconds: number;
  toMillis: () => number;
  toDate: () => Date;
}

export type VehicleType =
  | 'sedan'
  | 'hatchback'
  | 'suv'
  | 'crossover'
  | 'truck'
  | 'van'
  | 'coupe'
  | 'convertible';

export type VehicleSize = 'compact' | 'midsize' | 'full' | 'xl';

export type PackageId = 'express' | 'signature' | 'detail' | 'ceramic';

export type LocationType = 'studio' | 'mobile';

export type PaymentMethod = 'wash_card' | 'card_at_bay';

export type BookingStatus = 'confirmed' | 'in_progress' | 'completed' | 'cancelled';

export type CardTier = 'standard' | 'silver' | 'gold';

export type TransactionType = 'top_up' | 'redemption' | 'loyalty_reward';

export type AppTab = 'book' | 'garage' | 'bookings' | 'card' | 'admin';

export type NotificationCategory = 'booking' | 'status' | 'card' | 'system';

export interface NotificationItem {
  id: string;
  recipientId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  bookingId: string;
  read: boolean;
  createdAt: AppTimestamp;
}

export type UserRole = 'customer' | 'staff' | 'manager' | 'super_admin';

export type AdminPermission =
  | 'view_overview'
  | 'manage_bookings'
  | 'manage_customers'
  | 'manage_schedule'
  | 'send_alerts'
  | 'manage_roles';

export interface StaffAccessRecord {
  uid: string;
  email: string;
  role: Exclude<UserRole, 'customer'>;
  permissions: AdminPermission[];
  updatedAt?: AppTimestamp;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role?: UserRole;
  permissions?: AdminPermission[];
  cardNumber: string;
  tier: CardTier;
  washCredits: number;
  stampCount: number;
  totalWashes: number;
  createdAt: AppTimestamp;
  updatedAt: AppTimestamp;
}

export interface Vehicle {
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
  createdAt: AppTimestamp;
  updatedAt: AppTimestamp;
}

export interface CarSnapshot {
  makeModel: string;
  vehicleType: VehicleType;
  size: VehicleSize;
  color: string;
  colorHex: string;
  plateNumber: string;
}

export interface Booking {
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
  createdAt: AppTimestamp;
  updatedAt: AppTimestamp;
}

export interface CardTransaction {
  id: string;
  ownerId: string;
  txType: TransactionType;
  title: string;
  creditsDelta: number;
  amountUsd: number;
  bookingId: string;
  createdAt: AppTimestamp;
}

export interface VehicleFormInput {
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

export interface WashReview {
  id: string;
  bookingId: string;
  ownerId: string;
  packageName: string;
  carLabel: string;
  rating: number;
  highlights: string[];
  comment: string;
  photos: string[];
  createdAt: AppTimestamp;
  updatedAt: AppTimestamp;
}

export interface WashReviewInput {
  bookingId: string;
  packageName: string;
  carLabel: string;
  rating: number;
  highlights: string[];
  comment: string;
  photos: string[];
}

export interface AvailabilitySettings {
  allSlots: string[];
  defaultSlots: string[];
  dateOverrides: Record<string, string[]>;
}


