import type { AppTimestamp } from '../types/models.ts';

const DB_STORAGE_KEY = 'dar_car_db_v1';

export interface SerializedTimestamp {
  seconds: number;
  nanoseconds: number;
}

export type LocalCollectionName =
  | 'users'
  | 'vehicles'
  | 'bookings'
  | 'cardTransactions'
  | 'notifications'
  | 'reviews'
  | 'settings';

export type LocalDatabase = Record<LocalCollectionName, Record<string, Record<string, unknown>>>;

function emptyDatabase(): LocalDatabase {
  return {
    users: {},
    vehicles: {},
    bookings: {},
    cardTransactions: {},
    notifications: {},
    reviews: {},
    settings: {},
  };
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function createTimestampFromMillis(ms: number): AppTimestamp {
  const safeMs = Number.isFinite(ms) ? ms : Date.now();
  const seconds = Math.floor(safeMs / 1000);
  const nanoseconds = Math.round((safeMs % 1000) * 1_000_000);
  return {
    seconds,
    nanoseconds,
    toMillis: () => seconds * 1000 + Math.floor(nanoseconds / 1_000_000),
    toDate: () => new Date(seconds * 1000 + Math.floor(nanoseconds / 1_000_000)),
  };
}

export function nowSerializedTimestamp(): SerializedTimestamp {
  const ms = Date.now();
  return {
    seconds: Math.floor(ms / 1000),
    nanoseconds: Math.round((ms % 1000) * 1_000_000),
  };
}

export function hydrateTimestamp(value: unknown): AppTimestamp {
  if (typeof value === 'object' && value !== null) {
    const obj = value as { toMillis?: unknown; seconds?: unknown; nanoseconds?: unknown };
    if (typeof obj.toMillis === 'function') {
      return createTimestampFromMillis(Number(obj.toMillis()));
    }
    if (typeof obj.seconds === 'number') {
      const ns = typeof obj.nanoseconds === 'number' ? obj.nanoseconds : 0;
      return createTimestampFromMillis(obj.seconds * 1000 + Math.floor(ns / 1_000_000));
    }
  }
  if (typeof value === 'number') {
    return createTimestampFromMillis(value);
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) {
      return createTimestampFromMillis(parsed);
    }
  }
  return createTimestampFromMillis(Date.now());
}

export function hydrateRecord<T>(raw: Record<string, unknown>, id?: string): T {
  const copy: Record<string, unknown> = { ...raw };
  if (id !== undefined) {
    copy.id = id;
  }
  if ('createdAt' in copy) {
    copy.createdAt = hydrateTimestamp(copy.createdAt);
  }
  if ('updatedAt' in copy) {
    copy.updatedAt = hydrateTimestamp(copy.updatedAt);
  }
  return copy as T;
}

export function readStore(): LocalDatabase {
  if (!hasLocalStorage()) return emptyDatabase();
  try {
    const raw = window.localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return emptyDatabase();
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    const base = emptyDatabase();
    const keys: LocalCollectionName[] = [
      'users',
      'vehicles',
      'bookings',
      'cardTransactions',
      'notifications',
      'reviews',
      'settings',
    ];
    for (const key of keys) {
      const bucket = parsed?.[key];
      if (bucket && typeof bucket === 'object' && !Array.isArray(bucket)) {
        base[key] = bucket;
      }
    }
    return base;
  } catch {
    return emptyDatabase();
  }
}

export function writeStore(db: LocalDatabase): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    throw new Error(
      'مساحة التخزين على الجهاز ممتلئة. جرّب حذف بعض الصور أو التقييمات القديمة ثم أعد المحاولة.',
    );
  }
}

export function mutateStore<T>(mutator: (db: LocalDatabase) => T): T {
  const db = readStore();
  const result = mutator(db);
  writeStore(db);
  return result;
}
