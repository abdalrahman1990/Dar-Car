import { useState } from 'react';
import { Check, MessageSquare, Trash2, UserX } from 'lucide-react';
import type { SupportRequest, SupportRequestStatus } from '../types/models.ts';

interface AdminSupportPanelProps {
  requests: SupportRequest[];
  canDelete: boolean;
  onUpdateRequest: (request: SupportRequest, status: SupportRequestStatus, adminReply: string) => Promise<void>;
  onDeleteRequest: (requestId: string) => Promise<void>;
}

export function AdminSupportPanel({
  requests,
  canDelete,
  onUpdateRequest,
  onDeleteRequest,
}: AdminSupportPanelProps) {
  const [filterType, setFilterType] = useState<'all' | 'support' | 'complaint' | 'delete_account'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = requests.filter((r) => filterType === 'all' || r.type === filterType);

  const handleSave = async (req: SupportRequest, status: SupportRequestStatus) => {
    setBusyId(req.id);
    try {
      await onUpdateRequest(req, status, replyDrafts[req.id] ?? req.adminReply ?? '');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F2130]">
            طلبات الدعم الفني وحذف الحسابات ({filtered.length})
          </h2>
          <p className="text-xs text-[#4B6175] mt-0.5">
            الرد على أي طلب يرسل إشعاراً فورياً مباشرة لصندوق إشعارات العميل.
          </p>
        </div>
        <div className="inline-flex p-1 clay-inset rounded-xl gap-1">
          {[
            { id: 'all' as const, label: 'الكل' },
            { id: 'support' as const, label: 'دعم' },
            { id: 'complaint' as const, label: 'شكاوى' },
            { id: 'delete_account' as const, label: 'حذف حساب' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                filterType === tab.id ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="clay-card rounded-2xl p-10 text-center text-sm text-[#4B6175]">
          لا توجد طلبات دعم مطابقة للفلتر الحالي.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const isDelete = req.type === 'delete_account';
            const busy = busyId === req.id;
            return (
              <div key={req.id} className="clay-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      {isDelete ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEE2E2] text-[#B91C1C] text-[10px] font-bold">
                          <UserX className="w-3 h-3" />
                          طلب حذف حساب
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#DFF0F5] text-[#0D5C75] text-[10px] font-bold">
                          <MessageSquare className="w-3 h-3" />
                          {req.type === 'complaint' ? 'شكوى' : 'دعم فني'}
                        </span>
                      )}
                      <h3 className="text-sm font-bold text-[#0F2130]">{req.subject}</h3>
                    </div>
                    <p className="text-xs text-[#4B6175]">
                      {req.userName} · <span dir="ltr">{req.userEmail}</span>
                      {req.userPhone ? ` · ${req.userPhone}` : ''}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      req.status === 'resolved'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : req.status === 'in_progress'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#E0F2FE] text-[#0369A1]'
                    }`}
                  >
                    {req.status === 'resolved' ? 'تم الحل' : req.status === 'in_progress' ? 'قيد المتابعة' : 'مفتوح'}
                  </span>
                </div>

                <p className="text-xs text-[#334A5E] bg-[#F4F8FB] rounded-xl p-3 leading-relaxed">
                  {req.message}
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={500}
                    placeholder="اكتب رد الإدارة للعميل..."
                    value={replyDrafts[req.id] ?? req.adminReply ?? ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))}
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave(req, 'in_progress')}
                      className="min-h-[40px] px-3 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      متابعة
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave(req, 'resolved')}
                      className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-xl bg-[#15803D] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>تم الحل</span>
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void onDeleteRequest(req.id)}
                        className="w-10 h-10 rounded-xl text-[#B91C1C] hover:bg-[#FEE2E2] flex items-center justify-center cursor-pointer"
                        aria-label="حذف الطلب"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
