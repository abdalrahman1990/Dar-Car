import type { BookingStatus, WorkerAvailability, WorkerRoleType } from '../types/models.ts';

export interface StatusMeta {
  label: string;
  shortLabel: string;
  textClass: string;
  bgClass: string;
  stepIndex: number; // -1 for cancelled, 0..5 for lifecycle
}

export const BOOKING_STATUS_META: Record<BookingStatus, StatusMeta> = {
  confirmed: {
    label: 'تم تأكيد الطلب',
    shortLabel: 'مؤكد',
    textClass: 'text-[#0D5C75]',
    bgClass: 'bg-[#DFF0F5]',
    stepIndex: 0,
  },
  assigned: {
    label: 'تم الإسناد للعامل',
    shortLabel: 'مسند',
    textClass: 'text-[#4338CA]',
    bgClass: 'bg-[#E0E7FF]',
    stepIndex: 1,
  },
  accepted: {
    label: 'قبل العامل المهمة',
    shortLabel: 'مقبول',
    textClass: 'text-[#0369A1]',
    bgClass: 'bg-[#E0F2FE]',
    stepIndex: 2,
  },
  en_route: {
    label: 'العامل في الطريق إليك',
    shortLabel: 'في الطريق',
    textClass: 'text-[#0F766E]',
    bgClass: 'bg-[#CCFBF1]',
    stepIndex: 2,
  },
  arrived: {
    label: 'وصل العامل للموقع',
    shortLabel: 'وصل للموقع',
    textClass: 'text-[#92400E]',
    bgClass: 'bg-[#FEF3C7]',
    stepIndex: 3,
  },
  in_progress: {
    label: 'جاري تنفيذ الغسيل',
    shortLabel: 'جاري التنفيذ',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FDE68A]',
    stepIndex: 4,
  },
  completed: {
    label: 'اكتملت الخدمة',
    shortLabel: 'مكتمل',
    textClass: 'text-[#15803D]',
    bgClass: 'bg-[#DCFCE7]',
    stepIndex: 5,
  },
  cancelled: {
    label: 'ملغي',
    shortLabel: 'ملغي',
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-[#FEE2E2]',
    stepIndex: -1,
  },
};

export const BOOKING_TIMELINE_STEPS: { label: string; stepIndex: number }[] = [
  { label: 'مؤكد', stepIndex: 0 },
  { label: 'إسناد', stepIndex: 1 },
  { label: 'في الطريق', stepIndex: 2 },
  { label: 'الوصول', stepIndex: 3 },
  { label: 'التنفيذ', stepIndex: 4 },
  { label: 'مكتمل', stepIndex: 5 },
];

export function isActiveBookingStatus(status: BookingStatus): boolean {
  return status !== 'completed' && status !== 'cancelled';
}

export function isTerminalBookingStatus(status: BookingStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}

export function getStatusMeta(status: BookingStatus): StatusMeta {
  return BOOKING_STATUS_META[status] ?? BOOKING_STATUS_META.confirmed;
}

export interface WorkerNextAction {
  nextStatus: BookingStatus;
  label: string;
  buttonClass: string;
}

export function getNextWorkerAction(status: BookingStatus): WorkerNextAction | null {
  switch (status) {
    case 'confirmed':
    case 'assigned':
      return {
        nextStatus: 'accepted',
        label: 'قبول المهمة',
        buttonClass: 'bg-[#0D5C75] hover:bg-[#094659] text-white',
      };
    case 'accepted':
      return {
        nextStatus: 'en_route',
        label: 'أنا في الطريق للعميل',
        buttonClass: 'bg-[#0F766E] hover:bg-[#0D6059] text-white',
      };
    case 'en_route':
      return {
        nextStatus: 'arrived',
        label: 'تسجيل الوصول للموقع',
        buttonClass: 'bg-[#D97706] hover:bg-[#B45309] text-white',
      };
    case 'arrived':
      return {
        nextStatus: 'in_progress',
        label: 'بدء تنفيذ الغسيل',
        buttonClass: 'bg-[#0D5C75] hover:bg-[#094659] text-white',
      };
    case 'in_progress':
      return {
        nextStatus: 'completed',
        label: 'إنهاء العمل وإغلاق الطلب',
        buttonClass: 'bg-[#15803D] hover:bg-[#166534] text-white',
      };
    default:
      return null;
  }
}

export const WORKER_ROLE_META: Record<
  WorkerRoleType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  solo_worker: {
    label: 'عامل مستقل (دراجة نارية)',
    shortLabel: 'عامل فردي',
    badgeClass: 'bg-[#E0F2FE] text-[#0369A1]',
  },
  team_leader: {
    label: 'قائد فريق (سيارة بخار)',
    shortLabel: 'قائد فريق',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
};

export const WORKER_AVAILABILITY_META: Record<
  WorkerAvailability,
  { label: string; badgeClass: string; dotClass: string }
> = {
  available: {
    label: 'متاح لاستلام المهام',
    badgeClass: 'bg-[#DCFCE7] text-[#15803D]',
    dotClass: 'bg-[#16A34A]',
  },
  busy: {
    label: 'مشغول بمهمة حالياً',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
    dotClass: 'bg-[#D97706]',
  },
  offline: {
    label: 'غير متصل',
    badgeClass: 'bg-[#E2E8F0] text-[#475569]',
    dotClass: 'bg-[#64748B]',
  },
};
