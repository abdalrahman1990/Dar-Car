import { useMemo, useState, type FormEvent } from 'react';
import {
  Bike,
  Check,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  DAMASCUS_CENTER,
  SECTOR_COLORS,
  UNIT_TYPE_META,
  buildWhatsAppUrl,
  sectorAreaKm2,
} from '../lib/sectors.ts';
import { formatSyrianPhone } from '../lib/syriaPhone.ts';
import { WORKER_AVAILABILITY_META, WORKER_ROLE_META } from '../lib/bookingStatus.ts';
import type {
  FieldWorker,
  WorkerAvailability,
  WorkerRoleType,
  WorkerUnitType,
  WorkSector,
} from '../types/models.ts';
import type { SaveFieldWorkerInput, SaveWorkSectorInput } from '../services/washService.ts';
import { DamascusSectorMap } from './DamascusSectorMap.tsx';

export interface ProvisionWorkerAccountInput {
  existingWorker?: FieldWorker;
  name: string;
  phone: string;
  email: string;
  password: string;
  unitType: WorkerUnitType;
  workerRole: WorkerRoleType;
  teamName: string;
  sectorId: string;
  payoutPerWashUsd: number;
  assignSampleTask: boolean;
}

export interface ProvisionedWorkerCredentials {
  worker: FieldWorker;
  email: string;
  password: string;
  uid: string;
  bookingCreated: boolean;
}

interface AdminSectorsPanelProps {
  sectors: WorkSector[];
  sectorsPersisted: boolean;
  workers: FieldWorker[];
  onSeedDefaultSectors: () => Promise<void>;
  onSaveSector: (input: SaveWorkSectorInput) => Promise<string>;
  onDeleteSector: (sectorId: string) => Promise<void>;
  onSaveWorker: (input: SaveFieldWorkerInput) => Promise<FieldWorker>;
  onDeleteWorker: (workerId: string) => Promise<void>;
  onProvisionWorkerAccount?: (input: ProvisionWorkerAccountInput) => Promise<ProvisionedWorkerCredentials>;
  onOpenStaffApp?: () => void;
}

type PanelSubTab = 'sectors' | 'workers';

function generateRuntimePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = 'Dc!';
  for (let i = 0; i < bytes.length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function suggestWorkerEmail(unitType: WorkerUnitType): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${unitType === 'van' ? 'van' : 'moto'}.test.${rand}@darcar.app`;
}

export function AdminSectorsPanel({
  sectors,
  sectorsPersisted,
  workers,
  onSeedDefaultSectors,
  onSaveSector,
  onDeleteSector,
  onSaveWorker,
  onDeleteWorker,
  onProvisionWorkerAccount,
  onOpenStaffApp,
}: AdminSectorsPanelProps) {
  const [subTab, setSubTab] = useState<PanelSubTab>('sectors');

  // Sector state
  const [selectedSectorId, setSelectedSectorId] = useState<string | null>(sectors[0]?.id ?? null);
  const [creatingNewSector, setCreatingNewSector] = useState(false);
  const [draftName, setDraftName] = useState(sectors[0]?.name ?? '');
  const [draftCode, setDraftCode] = useState(sectors[0]?.code ?? '');
  const [draftNeighborhoods, setDraftNeighborhoods] = useState(sectors[0]?.neighborhoods ?? '');
  const [draftLat, setDraftLat] = useState(sectors[0]?.centerLat ?? DAMASCUS_CENTER.lat);
  const [draftLng, setDraftLng] = useState(sectors[0]?.centerLng ?? DAMASCUS_CENTER.lng);
  const [draftRadiusKm, setDraftRadiusKm] = useState(sectors[0]?.radiusKm ?? 2.5);
  const [draftColor, setDraftColor] = useState(sectors[0]?.colorHex ?? SECTOR_COLORS[0]);
  const [draftVanCount, setDraftVanCount] = useState(sectors[0]?.vanCount ?? 1);
  const [draftMotoCount, setDraftMotoCount] = useState(sectors[0]?.motoCount ?? 2);
  const [draftActive, setDraftActive] = useState(sectors[0]?.active ?? true);
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; zoom?: number; key: number } | null>(null);
  const [savingSector, setSavingSector] = useState(false);
  const [seedingSectors, setSeedingSectors] = useState(false);
  const [confirmDeleteSectorId, setConfirmDeleteSectorId] = useState<string | null>(null);
  const [sectorError, setSectorError] = useState('');
  const [sectorSuccess, setSectorSuccess] = useState('');

  // Worker state
  const [workerFilterSector, setWorkerFilterSector] = useState<string>('all');
  const [workerFilterUnit, setWorkerFilterUnit] = useState<'all' | WorkerUnitType>('all');
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [showWorkerForm, setShowWorkerForm] = useState(false);
  const [wrkName, setWrkName] = useState('');
  const [wrkPhone, setWrkPhone] = useState('');
  const [wrkUnit, setWrkUnit] = useState<WorkerUnitType>('moto');
  const [wrkSectorId, setWrkSectorId] = useState(sectors[0]?.id ?? 'sector_1');
  const [wrkActive, setWrkActive] = useState(true);
  const [wrkNotes, setWrkNotes] = useState('');
  const [wrkAuthUid, setWrkAuthUid] = useState('');
  const [wrkEmail, setWrkEmail] = useState('');
  const [wrkRole, setWrkRole] = useState<WorkerRoleType>('solo_worker');
  const [wrkTeamName, setWrkTeamName] = useState('');
  const [wrkApproved, setWrkApproved] = useState(true);
  const [wrkAvailability, setWrkAvailability] = useState<WorkerAvailability>('available');
  const [wrkPayout, setWrkPayout] = useState('0');
  const [savingWorker, setSavingWorker] = useState(false);
  const [confirmDeleteWorkerId, setConfirmDeleteWorkerId] = useState<string | null>(null);
  const [workerError, setWorkerError] = useState('');
  const [workerSuccess, setWorkerSuccess] = useState('');

  // Worker Firebase Auth provisioning state
  const [showProvisionForm, setShowProvisionForm] = useState(false);
  const [provTargetWorker, setProvTargetWorker] = useState<FieldWorker | null>(null);
  const [provName, setProvName] = useState('');
  const [provPhone, setProvPhone] = useState('+963933000111');
  const [provUnit, setProvUnit] = useState<WorkerUnitType>('van');
  const [provRole, setProvRole] = useState<WorkerRoleType>('team_leader');
  const [provTeamName, setProvTeamName] = useState('فريق البخار التجريبي');
  const [provSectorId, setProvSectorId] = useState(sectors[0]?.id ?? 'sector_1');
  const [provPayout, setProvPayout] = useState('15');
  const [provEmail, setProvEmail] = useState('');
  const [provPassword, setProvPassword] = useState('');
  const [provAssignTask, setProvAssignTask] = useState(true);
  const [provisioning, setProvisioning] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<ProvisionedWorkerCredentials | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const openProvisionForm = (worker?: FieldWorker) => {
    setWorkerError('');
    setWorkerSuccess('');
    setShowWorkerForm(false);
    setCreatedCreds(null);
    if (worker) {
      setProvTargetWorker(worker);
      setProvName(worker.name);
      setProvPhone(worker.phone);
      setProvUnit(worker.unitType);
      setProvRole(worker.workerRole ?? (worker.unitType === 'van' ? 'team_leader' : 'solo_worker'));
      setProvTeamName(worker.teamName ?? '');
      setProvSectorId(worker.sectorId);
      setProvPayout(String(worker.payoutPerWashUsd ?? (worker.unitType === 'van' ? 18 : 7)));
      setProvEmail(
        worker.email && !worker.email.endsWith('@demo.darcar.sy')
          ? worker.email
          : suggestWorkerEmail(worker.unitType),
      );
    } else {
      setProvTargetWorker(null);
      setProvName('فريق تجربة البخار');
      setProvPhone('+963933880011');
      setProvUnit('van');
      setProvRole('team_leader');
      setProvTeamName('فريق البخار التجريبي');
      setProvSectorId(sectors[0]?.id ?? 'sector_1');
      setProvPayout('18');
      setProvEmail(suggestWorkerEmail('van'));
    }
    setProvPassword(generateRuntimePassword());
    setProvAssignTask(true);
    setShowProvisionForm(true);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleProvisionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onProvisionWorkerAccount) return;
    setWorkerError('');
    setWorkerSuccess('');
    setProvisioning(true);
    try {
      const creds = await onProvisionWorkerAccount({
        existingWorker: provTargetWorker ?? undefined,
        name: provName,
        phone: provPhone,
        email: provEmail,
        password: provPassword,
        unitType: provUnit,
        workerRole: provRole,
        teamName: provTeamName,
        sectorId: provSectorId,
        payoutPerWashUsd: Number(provPayout) || 0,
        assignSampleTask: provAssignTask,
      });
      setCreatedCreds(creds);
      setShowProvisionForm(false);
      setWorkerSuccess(
        creds.bookingCreated
          ? `تم إنشاء حساب العامل «${creds.worker.name}» وإسناد مهمة تجريبية جاهزة في تطبيق العامل.`
          : `تم إنشاء حساب العامل «${creds.worker.name}» وربطه بنجاح.`,
      );
    } catch (error) {
      setWorkerError(error instanceof Error ? error.message : 'تعذر إنشاء حساب العامل.');
    } finally {
      setProvisioning(false);
    }
  };

  const totals = useMemo(() => {
    const activeCount = sectors.filter((s) => s.active).length;
    const totalArea = sectors.filter((s) => s.active).reduce((sum, s) => sum + sectorAreaKm2(s.radiusKm), 0);
    const totalVans = sectors.reduce((sum, s) => sum + s.vanCount, 0);
    const totalMotos = sectors.reduce((sum, s) => sum + s.motoCount, 0);
    return { activeCount, totalArea, totalVans, totalMotos };
  }, [sectors]);

  // Live preview sectors reflecting draft edits immediately on the map
  const mapPreviewSectors = useMemo(() => {
    if (creatingNewSector) {
      return [
        ...sectors,
        {
          id: '__draft_new__',
          name: draftName.trim() || 'قطاع جديد',
          code: draftCode.trim() || `SEC-${sectors.length + 1}`,
          neighborhoods: draftNeighborhoods,
          centerLat: draftLat,
          centerLng: draftLng,
          radiusKm: draftRadiusKm,
          colorHex: draftColor,
          vanCount: draftVanCount,
          motoCount: draftMotoCount,
          active: draftActive,
        },
      ];
    }
    return sectors.map((s) =>
      s.id === selectedSectorId
        ? {
            ...s,
            name: draftName.trim() || s.name,
            code: draftCode.trim() || s.code,
            neighborhoods: draftNeighborhoods,
            centerLat: draftLat,
            centerLng: draftLng,
            radiusKm: draftRadiusKm,
            colorHex: draftColor,
            vanCount: draftVanCount,
            motoCount: draftMotoCount,
            active: draftActive,
          }
        : s,
    );
  }, [
    sectors,
    creatingNewSector,
    selectedSectorId,
    draftName,
    draftCode,
    draftNeighborhoods,
    draftLat,
    draftLng,
    draftRadiusKm,
    draftColor,
    draftVanCount,
    draftMotoCount,
    draftActive,
  ]);

  const loadSectorIntoDraft = (sector: WorkSector, shouldFocus = true) => {
    setCreatingNewSector(false);
    setSelectedSectorId(sector.id);
    setConfirmDeleteSectorId(null);
    setSectorError('');
    setSectorSuccess('');
    setDraftName(sector.name);
    setDraftCode(sector.code);
    setDraftNeighborhoods(sector.neighborhoods);
    setDraftLat(sector.centerLat);
    setDraftLng(sector.centerLng);
    setDraftRadiusKm(sector.radiusKm);
    setDraftColor(sector.colorHex);
    setDraftVanCount(sector.vanCount);
    setDraftMotoCount(sector.motoCount);
    setDraftActive(sector.active);
    if (shouldFocus) {
      setFocusTarget({ lat: sector.centerLat, lng: sector.centerLng, zoom: 13, key: Date.now() });
    }
  };

  const startNewSector = () => {
    const nextIdx = sectors.length + 1;
    setCreatingNewSector(true);
    setSelectedSectorId('__draft_new__');
    setConfirmDeleteSectorId(null);
    setSectorError('');
    setSectorSuccess('');
    setDraftName(`القطاع ${nextIdx}: قطاع جديد`);
    setDraftCode(`SEC-${nextIdx}`);
    setDraftNeighborhoods('');
    setDraftLat(DAMASCUS_CENTER.lat);
    setDraftLng(DAMASCUS_CENTER.lng);
    setDraftRadiusKm(2.2);
    setDraftColor(SECTOR_COLORS[(nextIdx - 1) % SECTOR_COLORS.length]);
    setDraftVanCount(1);
    setDraftMotoCount(2);
    setDraftActive(true);
    setFocusTarget({ lat: DAMASCUS_CENTER.lat, lng: DAMASCUS_CENTER.lng, zoom: 12, key: Date.now() });
  };

  const handleSeedClick = async () => {
    setSectorError('');
    setSectorSuccess('');
    setSeedingSectors(true);
    try {
      await onSeedDefaultSectors();
      setSectorSuccess('تم حفظ القطاعات الخمسة الافتراضية في دمشق داخل قاعدة البيانات.');
    } catch (err) {
      setSectorError(err instanceof Error ? err.message : 'تعذر تهيئة القطاعات.');
    } finally {
      setSeedingSectors(false);
    }
  };

  const handleSaveSectorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSectorError('');
    setSectorSuccess('');
    setSavingSector(true);
    try {
      const savedId = await onSaveSector({
        id: creatingNewSector ? undefined : selectedSectorId ?? undefined,
        name: draftName,
        code: draftCode,
        neighborhoods: draftNeighborhoods,
        centerLat: draftLat,
        centerLng: draftLng,
        radiusKm: draftRadiusKm,
        colorHex: draftColor,
        vanCount: draftVanCount,
        motoCount: draftMotoCount,
        active: draftActive,
      });
      setCreatingNewSector(false);
      setSelectedSectorId(savedId);
      setSectorSuccess('تم حفظ بيانات القطاع ومساحته وتوزيع العمال بنجاح.');
    } catch (err) {
      setSectorError(err instanceof Error ? err.message : 'تعذر حفظ القطاع.');
    } finally {
      setSavingSector(false);
    }
  };

  const handleDeleteSectorConfirm = async (sectorId: string) => {
    setSectorError('');
    setSectorSuccess('');
    try {
      await onDeleteSector(sectorId);
      setConfirmDeleteSectorId(null);
      const remaining = sectors.filter((s) => s.id !== sectorId);
      if (remaining[0]) {
        loadSectorIntoDraft(remaining[0], false);
      } else {
        startNewSector();
      }
      setSectorSuccess('تم حذف القطاع.');
    } catch (err) {
      setSectorError(err instanceof Error ? err.message : 'تعذر حذف القطاع.');
    }
  };

  const workersBySector = useMemo(() => {
    const map = new Map<string, { vans: number; motos: number; activeTotal: number }>();
    for (const w of workers) {
      const entry = map.get(w.sectorId) ?? { vans: 0, motos: 0, activeTotal: 0 };
      if (w.unitType === 'van') entry.vans += 1;
      else entry.motos += 1;
      if (w.active) entry.activeTotal += 1;
      map.set(w.sectorId, entry);
    }
    return map;
  }, [workers]);

  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      if (workerFilterSector !== 'all' && w.sectorId !== workerFilterSector) return false;
      if (workerFilterUnit !== 'all' && w.unitType !== workerFilterUnit) return false;
      return true;
    });
  }, [workers, workerFilterSector, workerFilterUnit]);

  const sectorNameById = useMemo(
    () => new Map(sectors.map((s) => [s.id, s.name])),
    [sectors],
  );

  const openNewWorkerForm = () => {
    setWorkerError('');
    setWorkerSuccess('');
    setEditingWorkerId(null);
    setWrkName('');
    setWrkPhone('');
    setWrkUnit('moto');
    setWrkSectorId(selectedSectorId && selectedSectorId !== '__draft_new__' ? selectedSectorId : sectors[0]?.id ?? 'sector_1');
    setWrkActive(true);
    setWrkNotes('');
    setWrkAuthUid('');
    setWrkEmail('');
    setWrkRole('solo_worker');
    setWrkTeamName('');
    setWrkApproved(true);
    setWrkAvailability('available');
    setWrkPayout('0');
    setShowWorkerForm(true);
  };

  const openEditWorkerForm = (worker: FieldWorker) => {
    setWorkerError('');
    setWorkerSuccess('');
    setEditingWorkerId(worker.id);
    setWrkName(worker.name);
    setWrkPhone(worker.phone);
    setWrkUnit(worker.unitType);
    setWrkSectorId(worker.sectorId);
    setWrkActive(worker.active);
    setWrkNotes(worker.notes);
    setWrkAuthUid(worker.authUid ?? '');
    setWrkEmail(worker.email ?? '');
    setWrkRole(worker.workerRole ?? (worker.unitType === 'van' ? 'team_leader' : 'solo_worker'));
    setWrkTeamName(worker.teamName ?? '');
    setWrkApproved(worker.approved !== false);
    setWrkAvailability(worker.availabilityStatus ?? (worker.active ? 'available' : 'offline'));
    setWrkPayout(String(worker.payoutPerWashUsd ?? 0));
    setShowWorkerForm(true);
  };

  const handleSaveWorkerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setWorkerError('');
    setWorkerSuccess('');
    setSavingWorker(true);
    try {
      const saved = await onSaveWorker({
        id: editingWorkerId ?? undefined,
        name: wrkName,
        phone: wrkPhone,
        unitType: wrkUnit,
        sectorId: wrkSectorId,
        active: wrkActive,
        notes: wrkNotes,
        authUid: wrkAuthUid,
        email: wrkEmail,
        workerRole: wrkRole,
        teamName: wrkTeamName,
        approved: wrkApproved,
        availabilityStatus: wrkAvailability,
        payoutPerWashUsd: Number(wrkPayout) || 0,
      });
      setShowWorkerForm(false);
      setEditingWorkerId(null);
      setWorkerSuccess(`تم حفظ العامل «${saved.name}» بنجاح.`);
    } catch (err) {
      setWorkerError(err instanceof Error ? err.message : 'تعذر حفظ بيانات العامل.');
    } finally {
      setSavingWorker(false);
    }
  };

  const handleDeleteWorkerConfirm = async (workerId: string) => {
    setWorkerError('');
    try {
      await onDeleteWorker(workerId);
      setConfirmDeleteWorkerId(null);
      setWorkerSuccess('تم حذف العامل من السجل.');
    } catch (err) {
      setWorkerError(err instanceof Error ? err.message : 'تعذر حذف العامل.');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="clay-card rounded-2xl p-4">
          <p className="text-xs text-[#4B6175] font-medium">قطاعات العمل في دمشق</p>
          <p className="text-2xl font-bold text-[#0F2130] tabular-nums mt-1">
            {totals.activeCount}{' '}
            <span className="text-xs font-normal text-[#4B6175]">/ {sectors.length}</span>
          </p>
          <p className="text-[11px] text-[#4B6175] mt-0.5">قطاعات مفعّلة حالياً</p>
        </div>
        <div className="clay-card rounded-2xl p-4">
          <p className="text-xs text-[#4B6175] font-medium">إجمالي المساحة التقريبية</p>
          <p className="text-2xl font-bold text-[#0D5C75] tabular-nums mt-1">
            {totals.totalArea.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#4B6175]">كم²</span>
          </p>
          <p className="text-[11px] text-[#4B6175] mt-0.5">مجموع دوائر التغطية</p>
        </div>
        <div className="clay-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#4B6175] font-medium">سيارات مجهزة (بخار)</p>
            <Truck className="w-4 h-4 text-[#B45309]" />
          </div>
          <p className="text-2xl font-bold text-[#0F2130] tabular-nums mt-1">{totals.totalVans}</p>
          <p className="text-[11px] text-[#4B6175] mt-0.5">للغسلات المعقدة والأجهزة</p>
        </div>
        <div className="clay-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#4B6175] font-medium">عمال دراجات نارية</p>
            <Bike className="w-4 h-4 text-[#0369A1]" />
          </div>
          <p className="text-2xl font-bold text-[#0F2130] tabular-nums mt-1">{totals.totalMotos}</p>
          <p className="text-[11px] text-[#4B6175] mt-0.5">للغسيل السريع (سهل)</p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 clay-inset rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setSubTab('sectors')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'sectors' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>القطاعات والمساحة ({sectors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('workers')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'workers' ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>فريق العمال وواتساب ({workers.length})</span>
          </button>
        </div>

        {!sectorsPersisted && (
          <button
            type="button"
            disabled={seedingSectors}
            onClick={() => void handleSeedClick()}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{seedingSectors ? 'جاري التهيئة...' : 'اعتماد القطاعات الـ 5 في السحابة'}</span>
          </button>
        )}
      </div>

      {subTab === 'sectors' ? (
        <div className="space-y-5">
          {/* Interactive Map + Editor Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 clay-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#0F2130]">
                    خريطة قطاعات دمشق التفاعلية
                  </h2>
                  <p className="text-xs text-[#4B6175] mt-0.5">
                    اضغط على أي قطاع لتحديده، ثم انقر على الخريطة أو اسحب العلامة لتحريك مركزه.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewSector}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة قطاع</span>
                </button>
              </div>

              <DamascusSectorMap
                mode="admin"
                sectors={mapPreviewSectors}
                selectedSectorId={creatingNewSector ? '__draft_new__' : selectedSectorId}
                focusTarget={focusTarget}
                onSelectSector={(id) => {
                  const found = sectors.find((s) => s.id === id);
                  if (found) loadSectorIntoDraft(found, true);
                }}
                onMoveSectorCenter={(_, lat, lng) => {
                  setDraftLat(Number(lat.toFixed(6)));
                  setDraftLng(Number(lng.toFixed(6)));
                }}
                onMapClick={(lat, lng) => {
                  if (selectedSectorId || creatingNewSector) {
                    setDraftLat(Number(lat.toFixed(6)));
                    setDraftLng(Number(lng.toFixed(6)));
                  }
                }}
                heightClass="h-[380px] sm:h-[430px]"
              />

              {/* Sector Quick Chips */}
              <div className="flex flex-wrap gap-2 pt-1">
                {sectors.map((s) => {
                  const active = !creatingNewSector && selectedSectorId === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => loadSectorIntoDraft(s, true)}
                      className={`inline-flex items-center gap-2 min-h-[34px] px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        active
                          ? 'bg-[#0D1B24] text-white border-[#0D1B24]'
                          : 'bg-white text-[#0F2130] border-[#DCE6F0] hover:border-[#0D5C75]/50'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.active ? s.colorHex : '#94A3B8' }}
                      />
                      <span className="truncate max-w-[170px]">
                        {s.name.replace(/^القطاع\s+\d+:\s*/, '')}
                      </span>
                      <span className={`tabular-nums text-[10px] ${active ? 'text-white/75' : 'text-[#4B6175]'}`}>
                        {s.radiusKm.toFixed(1)} كم
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editor Form */}
            <form
              onSubmit={handleSaveSectorSubmit}
              className="xl:col-span-5 clay-card rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DCE6F0]">
                <div>
                  <h3 className="text-base font-semibold text-[#0F2130]">
                    {creatingNewSector ? 'إضافة قطاع عمل جديد' : 'تعديل القطاع المحدد'}
                  </h3>
                  <p className="text-[11px] text-[#4B6175] mt-0.5 tabular-nums">
                    المساحة الحالية: {sectorAreaKm2(draftRadiusKm).toFixed(1)} كم² (نصف القطر{' '}
                    {draftRadiusKm.toFixed(1)} كم)
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2130] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftActive}
                    onChange={(e) => setDraftActive(e.target.checked)}
                    className="accent-[#0D5C75] w-4 h-4"
                  />
                  <span>{draftActive ? 'مفعّل' : 'متوقف'}</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="col-span-2 block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم القطاع</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="القطاع 1: المزة وكفرسوسة"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">الرمز</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    maxLength={20}
                    value={draftCode}
                    onChange={(e) => setDraftCode(e.target.value.toUpperCase())}
                    placeholder="SEC-1"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs font-mono text-start text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="block text-xs font-semibold text-[#0F2130] mb-1">
                  الأحياء والمناطق المشمولة
                </span>
                <input
                  type="text"
                  maxLength={260}
                  value={draftNeighborhoods}
                  onChange={(e) => setDraftNeighborhoods(e.target.value)}
                  placeholder="المزة فيلات، كفرسوسة، الربوة..."
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs text-[#0F2130] focus:outline-none focus:border-[#0D5C75]"
                />
              </label>

              {/* Radius / Area Slider */}
              <div className="clay-inset rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F2130]">مساحة التغطية (نصف القطر)</span>
                  <span className="font-mono font-bold text-[#0D5C75] tabular-nums">
                    {draftRadiusKm.toFixed(1)} كم · {sectorAreaKm2(draftRadiusKm).toFixed(1)} كم²
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={12}
                  step={0.1}
                  value={draftRadiusKm}
                  onChange={(e) => setDraftRadiusKm(Number(e.target.value))}
                  className="w-full accent-[#0D5C75] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-[#4B6175] tabular-nums">
                  <span>0.5 كم (ضيق)</span>
                  <span>مركز: {draftLat.toFixed(4)}, {draftLng.toFixed(4)}</span>
                  <span>12 كم (واسع)</span>
                </div>
              </div>

              {/* Capacity Steppers */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#DCE6F0] bg-white p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2130]">
                    <Truck className="w-4 h-4 text-[#B45309]" />
                    <span>سيارات مجهزة</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftVanCount((v) => Math.max(0, v - 1))}
                      className="w-8 h-8 rounded-lg bg-[#EEF4F9] hover:bg-[#DCE6F0] flex items-center justify-center cursor-pointer"
                      aria-label="إنقاص عدد السيارات"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-lg font-bold text-[#0F2130] tabular-nums">
                      {draftVanCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftVanCount((v) => Math.min(100, v + 1))}
                      className="w-8 h-8 rounded-lg bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] flex items-center justify-center cursor-pointer"
                      aria-label="زيادة عدد السيارات"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DCE6F0] bg-white p-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2130]">
                    <Bike className="w-4 h-4 text-[#0369A1]" />
                    <span>دراجات نارية</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftMotoCount((v) => Math.max(0, v - 1))}
                      className="w-8 h-8 rounded-lg bg-[#EEF4F9] hover:bg-[#DCE6F0] flex items-center justify-center cursor-pointer"
                      aria-label="إنقاص عدد الدراجات"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-lg font-bold text-[#0F2130] tabular-nums">
                      {draftMotoCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftMotoCount((v) => Math.min(100, v + 1))}
                      className="w-8 h-8 rounded-lg bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] flex items-center justify-center cursor-pointer"
                      aria-label="زيادة عدد الدراجات"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Color Swatches */}
              <div>
                <span className="block text-xs font-semibold text-[#0F2130] mb-1.5">لون القطاع على الخريطة</span>
                <div className="flex flex-wrap gap-2">
                  {SECTOR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setDraftColor(hex)}
                      aria-label={`اختيار اللون ${hex}`}
                      className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                        draftColor.toUpperCase() === hex.toUpperCase()
                          ? 'ring-2 ring-offset-2 ring-[#0D1B24] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {sectorError && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3 py-2">{sectorError}</p>
              )}
              {sectorSuccess && (
                <p className="text-xs text-[#15803D] bg-[#DCFCE7] rounded-xl px-3 py-2">{sectorSuccess}</p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {!creatingNewSector && selectedSectorId && sectorsPersisted ? (
                  confirmDeleteSectorId === selectedSectorId ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDeleteSectorConfirm(selectedSectorId)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSectorId(null)}
                        className="min-h-[38px] px-2.5 rounded-xl bg-[#EEF4F9] text-[#4B6175] text-xs cursor-pointer"
                      >
                        تراجع
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSectorId(selectedSectorId)}
                      className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  {creatingNewSector && sectors[0] && (
                    <button
                      type="button"
                      onClick={() => loadSectorIntoDraft(sectors[0], true)}
                      className="min-h-[42px] px-4 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] cursor-pointer"
                    >
                      إلغاء
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingSector}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    <span>{savingSector ? 'جاري الحفظ...' : creatingNewSector ? 'إنشاء القطاع' : 'حفظ التعديلات'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* All Sectors Table */}
          <div className="clay-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE6F0] flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#0F2130]">
                جدول القطاعات وتوزيع الفرق ({sectors.length})
              </h3>
              <span className="text-xs text-[#4B6175]">
                اختر أي صف لتحريكه أو تعديل مساحته
              </span>
            </div>
            <div className="md:hidden divide-y divide-[#DCE6F0]">
              {sectors.map((s) => {
                const reg = workersBySector.get(s.id) ?? { vans: 0, motos: 0, activeTotal: 0 };
                const active = !creatingNewSector && selectedSectorId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => loadSectorIntoDraft(s, true)}
                    className={`w-full text-start p-4 space-y-2.5 transition-colors cursor-pointer ${
                      active ? 'bg-[#F0F7FA]' : 'hover:bg-[#F8FBFD]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: s.active ? s.colorHex : '#94A3B8' }}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#0F2130] truncate">{s.name}</p>
                          <p dir="ltr" className="text-[11px] font-mono text-[#4B6175] text-start">
                            {s.code}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                          s.active ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        {s.active ? 'مفعّل' : 'متوقف'}
                      </span>
                    </div>
                    {s.neighborhoods && (
                      <p className="text-xs text-[#4B6175] leading-relaxed">{s.neighborhoods}</p>
                    )}
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-xl bg-[#F4F8FB] px-2 py-1.5">
                        <p className="text-[10px] text-[#4B6175]">المساحة</p>
                        <p className="text-xs font-semibold text-[#0F2130] tabular-nums">
                          {s.radiusKm.toFixed(1)} كم · {sectorAreaKm2(s.radiusKm).toFixed(1)} كم²
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#FEF3C7]/60 px-2 py-1.5">
                        <p className="text-[10px] text-[#92400E]">سيارات</p>
                        <p className="text-xs font-bold text-[#92400E] tabular-nums">
                          {s.vanCount} ({reg.vans} مسجل)
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#E0F2FE]/70 px-2 py-1.5">
                        <p className="text-[10px] text-[#0369A1]">دراجات</p>
                        <p className="text-xs font-bold text-[#0369A1] tabular-nums">
                          {s.motoCount} ({reg.motos} مسجل)
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                  <tr>
                    <th className="px-4 py-3 text-start whitespace-nowrap">القطاع</th>
                    <th className="px-4 py-3 text-start whitespace-nowrap">الأحياء</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">نصف القطر / المساحة</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">سيارات مجهزة</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">دراجات نارية</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">العمال المسجلون</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6F0]">
                  {sectors.map((s) => {
                    const reg = workersBySector.get(s.id) ?? { vans: 0, motos: 0, activeTotal: 0 };
                    const active = !creatingNewSector && selectedSectorId === s.id;
                    return (
                      <tr
                        key={s.id}
                        onClick={() => loadSectorIntoDraft(s, true)}
                        className={`cursor-pointer transition-colors ${
                          active ? 'bg-[#F0F7FA]' : 'hover:bg-[#F8FBFD]'
                        }`}
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: s.active ? s.colorHex : '#94A3B8' }}
                            />
                            <div>
                              <p className="font-semibold text-[#0F2130]">{s.name}</p>
                              <p dir="ltr" className="text-[11px] font-mono text-[#4B6175] text-start">
                                {s.code}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#4B6175] max-w-[240px] truncate">
                          {s.neighborhoods || '—'}
                        </td>
                        <td className="px-4 py-3 text-center text-xs tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-[#0F2130]">{s.radiusKm.toFixed(1)} كم</span>
                          <span className="block text-[11px] text-[#4B6175]">
                            {sectorAreaKm2(s.radiusKm).toFixed(1)} كم²
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-[#92400E] tabular-nums">
                          {s.vanCount}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-[#0369A1] tabular-nums">
                          {s.motoCount}
                        </td>
                        <td className="px-4 py-3 text-center text-xs text-[#4B6175] tabular-nums whitespace-nowrap">
                          🚐 {reg.vans} · 🏍 {reg.motos}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                              s.active ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E2E8F0] text-[#475569]'
                            }`}
                          >
                            {s.active ? 'مفعّل' : 'متوقف'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Workers & WhatsApp Directory */
        <div className="clay-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE6F0] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F2130]">
                فريق العمال والتوجيه عبر واتساب ({filteredWorkers.length})
              </h2>
              <p className="text-xs text-[#4B6175] mt-0.5">
                سجّل سائقي السيارات المجهزة بالبخار وعمال الدراجات النارية مع أرقام واتساب السورية وتخصيص القطاع لكل عامل.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onProvisionWorkerAccount && (
                <button
                  type="button"
                  onClick={() => openProvisionForm()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>إنشاء حساب دخول عامل</span>
                </button>
              )}
              <button
                type="button"
                onClick={openNewWorkerForm}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-soft text-xs font-semibold text-[#0F2130] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة عامل</span>
              </button>
            </div>
          </div>

          {createdCreds && (
            <div className="mx-5 mt-4 p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#065F46]">
                    بيانات الدخول الجاهزة لتطبيق العامل (#/staff)
                  </p>
                  <p className="text-[11px] text-[#047857] mt-0.5">
                    انسخ البريد وكلمة المرور الآن — لا يتم حفظ كلمة المرور في قاعدة البيانات.
                    {createdCreds.bookingCreated ? ' تم إسناد مهمة تجريبية فورية لهذا الحساب.' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedCreds(null)}
                  className="w-7 h-7 rounded-lg text-[#065F46] hover:bg-[#D1FAE5] inline-flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="bg-white rounded-xl p-2.5 border border-[#A7F3D0]">
                  <p className="text-[10px] text-[#4B6175]">البريد الإلكتروني</p>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <code dir="ltr" className="text-xs font-bold text-[#0F2130] break-all">
                      {createdCreds.email}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyText('email', createdCreds.email)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] text-[10px] font-semibold shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedKey === 'email' ? 'تم' : 'نسخ'}</span>
                    </button>
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-[#A7F3D0]">
                  <p className="text-[10px] text-[#4B6175]">كلمة المرور</p>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <code dir="ltr" className="text-xs font-bold text-[#0F2130] break-all">
                      {createdCreds.password}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyText('pass', createdCreds.password)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] text-[10px] font-semibold shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedKey === 'pass' ? 'تم' : 'نسخ'}</span>
                    </button>
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-[#A7F3D0]">
                  <p className="text-[10px] text-[#4B6175]">العامل / UID</p>
                  <p className="text-xs font-semibold text-[#0F2130] truncate">{createdCreds.worker.name}</p>
                  <code dir="ltr" className="text-[10px] text-[#4B6175] break-all block">
                    {createdCreds.uid}
                  </code>
                </div>
              </div>
              {(() => {
                const staffUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}${window.location.pathname}#/staff`
                    : '#/staff';
                const unitLabel = UNIT_TYPE_META[createdCreds.worker.unitType].label;
                const sectorLabel = sectorNameById.get(createdCreds.worker.sectorId) ?? createdCreds.worker.sectorId;
                const shareMessage = [
                  `مرحباً ${createdCreds.worker.name}،`,
                  'تم تفعيل حسابك في تطبيق العامل الميداني Dar & Car.',
                  `• رابط الدخول: ${staffUrl}`,
                  `• البريد الإلكتروني: ${createdCreds.email}`,
                  `• كلمة المرور: ${createdCreds.password}`,
                  `• نوع الوحدة: ${unitLabel}`,
                  `• القطاع: ${sectorLabel}`,
                  'يرجى تغيير كلمة المرور أو حفظ البيانات في مكان آمن.',
                ].join('\n');
                const waShareUrl = buildWhatsAppUrl(createdCreds.worker.phone, shareMessage);
                const mailtoUrl = `mailto:${encodeURIComponent(createdCreds.email)}?subject=${encodeURIComponent(
                  'بيانات الدخول إلى تطبيق العامل — Dar & Car',
                )}&body=${encodeURIComponent(shareMessage)}`;

                return (
                  <div className="flex flex-wrap items-center gap-2">
                    {waShareUrl && (
                      <a
                        href={waShareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#16A34A] text-white text-xs font-semibold hover:bg-[#15803D] cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>إرسال عبر واتساب</span>
                      </a>
                    )}
                    <a
                      href={mailtoUrl}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#0D5C75] text-white text-xs font-semibold hover:bg-[#094659] cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>إرسال بالبريد</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyText('all', shareMessage)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedKey === 'all' ? 'تم النسخ!' : 'نسخ رسالة الدخول'}</span>
                    </button>
                    {onOpenStaffApp && (
                      <button
                        type="button"
                        onClick={onOpenStaffApp}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#065F46] text-white text-xs font-semibold hover:bg-[#047857] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح تطبيق العامل (#/staff)</span>
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {showProvisionForm && onProvisionWorkerAccount && (
            <form
              onSubmit={handleProvisionSubmit}
              className="p-5 bg-[#EFF6FF] border-b border-[#BFDBFE] space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F2130]">
                    {provTargetWorker
                      ? `تفعيل دخول حقيقي للعامل: ${provTargetWorker.name}`
                      : 'إنشاء حساب عامل / فريق ميداني حقيقي لتطبيق العامل (#/staff)'}
                  </h3>
                  <p className="text-[11px] text-[#4B6175] mt-0.5">
                    يُنشئ هذا النموذج حساب Firebase Auth مستقلاً ويربطه بملف العامل فوراً دون تسجيل خروجك من لوحة الإدارة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProvisionForm(false)}
                  className="w-8 h-8 rounded-lg text-[#4B6175] hover:bg-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم العامل</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={provName}
                    onChange={(e) => setProvName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">رقم واتساب</span>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    value={provPhone}
                    onChange={(e) => setProvPhone(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">نوع الوحدة</span>
                  <select
                    value={provUnit}
                    onChange={(e) => {
                      const nextUnit = e.target.value as WorkerUnitType;
                      setProvUnit(nextUnit);
                      setProvRole(nextUnit === 'van' ? 'team_leader' : 'solo_worker');
                      if (!provTargetWorker) {
                        setProvTeamName(nextUnit === 'van' ? 'فريق البخار التجريبي' : '');
                        setProvPayout(nextUnit === 'van' ? '18' : '7');
                        setProvEmail(suggestWorkerEmail(nextUnit));
                      }
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    <option value="van">سيارة مجهزة بالبخار (قائد فريق)</option>
                    <option value="moto">دراجة نارية سريعة (عامل فردي)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">القطاع</span>
                  <select
                    value={provSectorId}
                    onChange={(e) => setProvSectorId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">البريد الإلكتروني للدخول</span>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={provEmail}
                    onChange={(e) => setProvEmail(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">كلمة المرور</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      required
                      minLength={6}
                      dir="ltr"
                      value={provPassword}
                      onChange={(e) => setProvPassword(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
                    />
                    <button
                      type="button"
                      onClick={() => setProvPassword(generateRuntimePassword())}
                      className="min-h-[40px] px-2.5 rounded-xl bg-white border border-[#DCE6F0] text-[#0D5C75] hover:bg-[#DFF0F5] shrink-0 cursor-pointer"
                      title="توليد كلمة مرور جديدة"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم الفريق (اختياري)</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={provTeamName}
                    onChange={(e) => setProvTeamName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2130] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={provAssignTask}
                    onChange={(e) => setProvAssignTask(e.target.checked)}
                    className="w-4 h-4 accent-[#0D5C75]"
                  />
                  <span>إسناد مهمة غسيل تجريبية فورية لهذا الحساب لتظهر فوراً عند تسجيل الدخول</span>
                </label>
                <button
                  type="submit"
                  disabled={provisioning}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{provisioning ? 'جاري الإنشاء والربط...' : 'إنشاء الحساب وتفعيل الدخول'}</span>
                </button>
              </div>
            </form>
          )}

          {showWorkerForm && (
            <form
              onSubmit={handleSaveWorkerSubmit}
              className="p-5 bg-[#F4F8FB] border-b border-[#DCE6F0] space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم العامل</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="مثال: رامي الحسن"
                    value={wrkName}
                    onChange={(e) => setWrkName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">رقم واتساب (سوريا)</span>
                  <input
                    type="tel"
                    required
                    dir="ltr"
                    inputMode="tel"
                    placeholder="09XX XXX XXX"
                    value={wrkPhone}
                    onChange={(e) => setWrkPhone(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm font-mono text-start text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">نوع الوحدة</span>
                  <select
                    value={wrkUnit}
                    onChange={(e) => {
                      const next = e.target.value as WorkerUnitType;
                      setWrkUnit(next);
                      setWrkRole(next === 'van' ? 'team_leader' : 'solo_worker');
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    <option value="moto">دراجة نارية (غسيل سريع)</option>
                    <option value="van">سيارة مجهزة (بخار وأجهزة)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">القطاع المخصص</span>
                  <select
                    value={wrkSectorId}
                    onChange={(e) => setWrkSectorId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">الدور الميداني</span>
                  <select
                    value={wrkRole}
                    onChange={(e) => setWrkRole(e.target.value as WorkerRoleType)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  >
                    <option value="solo_worker">عامل فردي مستقل</option>
                    <option value="team_leader">قائد فريق بخار</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">اسم الفريق (اختياري)</span>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="مثال: فريق البخار 1"
                    value={wrkTeamName}
                    onChange={(e) => setWrkTeamName(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">معرّف حساب العامل (UID لتطبيق #/staff)</span>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={128}
                    placeholder="انسخ UID من تطبيق العامل"
                    value={wrkAuthUid}
                    onChange={(e) => setWrkAuthUid(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs font-mono text-start text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">أجر المهمة التقديري ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={wrkPayout}
                    onChange={(e) => setWrkPayout(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm tabular-nums text-[#0F2130]"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-[#0F2130] mb-1">ملاحظات (اختياري)</span>
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="معدات البخار، دوام صباحي..."
                    value={wrkNotes}
                    onChange={(e) => setWrkNotes(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-sm text-[#0F2130]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2130] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wrkActive}
                      onChange={(e) => setWrkActive(e.target.checked)}
                      className="accent-[#0D5C75] w-4 h-4"
                    />
                    <span>متاح لاستلام الحجوزات اليوم</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2130] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wrkApproved}
                      onChange={(e) => setWrkApproved(e.target.checked)}
                      className="accent-[#15803D] w-4 h-4"
                    />
                    <span>معتمد من الإدارة</span>
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWorkerForm(false);
                      setEditingWorkerId(null);
                    }}
                    className="min-h-[38px] px-4 rounded-xl clay-btn-soft text-xs font-medium text-[#4B6175] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingWorker}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-5 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingWorker ? 'جاري الحفظ...' : editingWorkerId ? 'حفظ التعديلات' : 'إضافة العامل'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="px-5 py-3 border-b border-[#DCE6F0] flex flex-wrap items-center gap-2.5 bg-[#FAFCFE]">
            <select
              value={workerFilterSector}
              onChange={(e) => setWorkerFilterSector(e.target.value)}
              className="min-h-[36px] px-3 rounded-xl border border-[#DCE6F0] bg-white text-xs text-[#0F2130]"
            >
              <option value="all">جميع القطاعات</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="inline-flex p-1 clay-inset rounded-xl gap-1">
              {(['all', 'van', 'moto'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setWorkerFilterUnit(unit)}
                  className={`min-h-[30px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                    workerFilterUnit === unit ? 'bg-white text-[#0F2130] shadow-xs' : 'text-[#4B6175]'
                  }`}
                >
                  {unit === 'all' ? 'الكل' : UNIT_TYPE_META[unit].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {workerError && (
            <p className="mx-5 mt-4 text-xs text-[#991B1B] bg-[#FEF2F2] rounded-xl px-3.5 py-2.5">
              {workerError}
            </p>
          )}
          {workerSuccess && (
            <p className="mx-5 mt-4 text-xs text-[#15803D] bg-[#DCFCE7] rounded-xl px-3.5 py-2.5">
              {workerSuccess}
            </p>
          )}

          {filteredWorkers.length === 0 ? (
            <div className="px-5 py-12 text-center space-y-3">
              <p className="text-sm text-[#4B6175]">لا يوجد عمال مسجلون ضمن الفلتر الحالي.</p>
              <button
                type="button"
                onClick={openNewWorkerForm}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl clay-btn-primary text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول عامل</span>
              </button>
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-[#DCE6F0]">
                {filteredWorkers.map((w) => {
                  const meta = UNIT_TYPE_META[w.unitType];
                  const roleMeta = WORKER_ROLE_META[w.workerRole ?? (w.unitType === 'van' ? 'team_leader' : 'solo_worker')];
                  const availMeta = WORKER_AVAILABILITY_META[w.availabilityStatus ?? (w.active ? 'available' : 'offline')];
                  const waDigits = w.phone.replace(/[^0-9]/g, '');
                  return (
                    <div key={w.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-sm text-[#0F2130]">{w.name}</p>
                            {w.approved === false && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                                غير معتمد
                              </span>
                            )}
                            {w.authUid && (
                              <span className="px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                                مربوط
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B6175] mt-0.5">
                            {roleMeta.shortLabel}
                            {w.teamName ? ` · ${w.teamName}` : ''}
                            {w.notes ? ` · ${w.notes}` : ''}
                          </p>
                        </div>
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${availMeta.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${availMeta.dotClass}`} />
                          {w.availabilityStatus === 'busy'
                            ? 'مشغول'
                            : w.availabilityStatus === 'offline' || !w.active
                              ? 'غير متصل'
                              : 'متاح'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold ${meta.badgeClass}`}>
                          {w.unitType === 'van' ? <Truck className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />}
                          <span>{meta.shortLabel}</span>
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-[#F4F8FB] text-[#0F2130]">
                          {sectorNameById.get(w.sectorId) ?? w.sectorId}
                        </span>
                        <a
                          href={`https://wa.me/${waDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#ECFDF5] font-mono text-[#15803D] font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{formatSyrianPhone(w.phone)}</span>
                        </a>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {confirmDeleteWorkerId === w.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWorkerConfirm(w.id)}
                              className="flex-1 min-h-[36px] px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWorkerId(null)}
                              className="min-h-[36px] px-3 rounded-lg bg-[#EEF4F9] text-[#4B6175] text-xs font-medium cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </>
                        ) : (
                          <>
                            {!w.authUid && onProvisionWorkerAccount && (
                              <button
                                type="button"
                                onClick={() => openProvisionForm(w)}
                                className="flex-1 min-h-[36px] px-3 rounded-lg text-[#065F46] bg-[#ECFDF5] hover:bg-[#D1FAE5] inline-flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>تفعيل دخول</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditWorkerForm(w)}
                              className="min-h-[36px] px-3 rounded-lg text-[#0D5C75] bg-[#DFF0F5] hover:bg-[#CDE5ED] inline-flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWorkerId(w.id)}
                              className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] inline-flex items-center justify-center cursor-pointer"
                              aria-label="حذف العامل"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm text-start">
                <thead className="bg-[#EEF4F9] text-xs font-medium text-[#4B6175] border-b border-[#DCE6F0]">
                  <tr>
                    <th className="px-4 py-3 text-start whitespace-nowrap">العامل</th>
                    <th className="px-4 py-3 text-start whitespace-nowrap">الوحدة</th>
                    <th className="px-4 py-3 text-start whitespace-nowrap">القطاع</th>
                    <th className="px-4 py-3 text-start whitespace-nowrap">رقم واتساب</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">الحالة</th>
                    <th className="px-4 py-3 text-end whitespace-nowrap">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6F0]">
                  {filteredWorkers.map((w) => {
                    const meta = UNIT_TYPE_META[w.unitType];
                    const roleMeta = WORKER_ROLE_META[w.workerRole ?? (w.unitType === 'van' ? 'team_leader' : 'solo_worker')];
                    const availMeta = WORKER_AVAILABILITY_META[w.availabilityStatus ?? (w.active ? 'available' : 'offline')];
                    const waDigits = w.phone.replace(/[^0-9]/g, '');
                    return (
                      <tr key={w.id} className="hover:bg-[#F5F9FC]">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-[#0F2130]">{w.name}</p>
                            {w.approved === false && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-bold">
                                غير معتمد
                              </span>
                            )}
                            {w.authUid && (
                              <span className="px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                                مربوط
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#4B6175]">
                            {roleMeta.shortLabel}
                            {w.teamName ? ` · ${w.teamName}` : ''}
                            {w.notes ? ` · ${w.notes}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold ${meta.badgeClass}`}>
                            {w.unitType === 'van' ? <Truck className="w-3.5 h-3.5" /> : <Bike className="w-3.5 h-3.5" />}
                            <span>{meta.shortLabel}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#0F2130] whitespace-nowrap">
                          {sectorNameById.get(w.sectorId) ?? w.sectorId}
                        </td>
                        <td dir="ltr" className="px-4 py-3 font-mono text-xs text-start whitespace-nowrap">
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#15803D] hover:underline font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{formatSyrianPhone(w.phone)}</span>
                          </a>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold ${availMeta.badgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${availMeta.dotClass}`} />
                            {w.availabilityStatus === 'busy'
                              ? 'مشغول'
                              : w.availabilityStatus === 'offline' || !w.active
                                ? 'غير متصل'
                                : 'متاح'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-end whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {confirmDeleteWorkerId === w.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteWorkerConfirm(w.id)}
                                  className="min-h-[30px] px-2.5 rounded-lg bg-[#B91C1C] text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  تأكيد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteWorkerId(null)}
                                  className="min-h-[30px] px-2 rounded-lg bg-[#EEF4F9] text-[#4B6175] text-[11px] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <>
                                {!w.authUid && onProvisionWorkerAccount && (
                                  <button
                                    type="button"
                                    onClick={() => openProvisionForm(w)}
                                    className="h-8 px-2 rounded-lg text-[#065F46] bg-[#ECFDF5] hover:bg-[#D1FAE5] inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                                    title="إنشاء حساب دخول حقيقي لتطبيق العامل #/staff"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">تفعيل دخول</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditWorkerForm(w)}
                                  className="w-8 h-8 rounded-lg text-[#0D5C75] hover:bg-[#DFF0F5] inline-flex items-center justify-center cursor-pointer"
                                  title="تعديل"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteWorkerId(w.id)}
                                  className="w-8 h-8 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] inline-flex items-center justify-center cursor-pointer"
                                  title="حذف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
