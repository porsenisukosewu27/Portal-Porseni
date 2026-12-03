import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Hash,
  IdCard,
  Image as ImageIcon,
  Printer,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  DEFAULT_PARTICIPANT_CARD_SETTINGS,
  PORSENI_LOGO_URL,
  UPLOADED_KARTU_PUTRA_REF,
  UPLOADED_KARTU_PUTRI_REF,
  getBranchById,
} from '../data/juknis.ts';
import type {
  CategoryGender,
  FieldType,
  Participant,
  ParticipantCardSettings,
  PorseniDatabase,
  UserAccount,
} from '../types.ts';
import {
  canEditParticipantCardTemplate,
  canInputParticipantDrawNumbers,
} from '../utils/roles.ts';

interface ParticipantCardsViewProps {
  db: PorseniDatabase;
  currentUser: UserAccount;
  onSaveCardSettings: (settings: ParticipantCardSettings) => Promise<string | null>;
  onSaveDrawNumbers: (
    branchId: string,
    category: CategoryGender,
    assignments: Array<{ participantId: string; drawNumber: number | null; bibNumber?: string }>
  ) => Promise<string | null>;
  onRandomizeDraw: (branchId: string, category: 'all' | CategoryGender) => Promise<void>;
}

type CardSubTab = 'print' | 'tm_input' | 'settings';

function readFileAsDataUrl(file: File, onLoaded: (url: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoaded(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

function mixHexWithWhite(hex: string, ratio: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const mr = Math.round(r + (255 - r) * ratio);
  const mg = Math.round(g + (255 - g) * ratio);
  const mb = Math.round(b + (255 - b) * ratio);
  return `#${mr.toString(16).padStart(2, '0')}${mg.toString(16).padStart(2, '0')}${mb
    .toString(16)
    .padStart(2, '0')}`;
}

function ParticipantIdCard({
  participant,
  cfg,
}: {
  participant: Participant;
  cfg: ParticipantCardSettings;
}) {
  const isPutra = participant.category === 'putra';
  const themeColor = isPutra ? cfg.putraColor : cfg.putriColor;
  const softColor = mixHexWithWhite(themeColor, 0.34);
  const customBg = isPutra ? cfg.customPutraBgDataUrl : cfg.customPutriBgDataUrl;
  const hasDrawNumber = typeof participant.drawNumber === 'number' && participant.drawNumber > 0;
  const displayDrawNo = hasDrawNumber
    ? String(participant.drawNumber).padStart(2, '0')
    : '--';

  return (
    <div
      className="print-avoid-break relative w-full max-w-[330px] aspect-[3/4.25] mx-auto bg-[#f3f4f4] border border-slate-300 print:border-dashed print:border-slate-400 rounded-xl print:rounded-none overflow-hidden flex flex-col justify-between select-none shadow-sm print:shadow-none"
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
    >
      {cfg.designStyle === 'custom_image' && customBg ? (
        <img
          src={customBg}
          alt={`Latar Kartu ${isPutra ? 'Putra' : 'Putri'}`}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <>
          {/* Top-Left Corner Blob */}
          <svg
            viewBox="0 0 120 120"
            className="absolute -top-2 -left-2 w-24 h-24 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0,0 L110,0 C112,26 95,46 72,50 C70,74 44,94 14,92 L0,92 Z"
              fill={themeColor}
            />
          </svg>

          {/* Top-Right Corner Blob */}
          <svg
            viewBox="0 0 120 120"
            className="absolute -top-2 -right-2 w-24 h-24 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M120,0 L10,0 C8,26 25,46 48,50 C50,74 76,94 106,92 L120,92 Z"
              fill={themeColor}
            />
          </svg>

          {/* Middle-Left Decorative Splash */}
          <svg
            viewBox="0 0 90 140"
            className="absolute left-0 top-[63%] -translate-y-1/2 w-10 h-22 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M-8,12 H44 A11,11 0 0 1 44,34 H22 A9,9 0 0 0 22,52 H34 A9,9 0 0 1 34,70 H-8 Z" fill={themeColor} />
            <path d="M-8,48 H56 A10,10 0 0 1 56,68 H-8 Z" fill={softColor} opacity="0.88" />
            <circle cx="52" cy="83" r="8" fill={softColor} />
            <circle cx="28" cy="100" r="10" fill={themeColor} />
          </svg>

          {/* Middle-Right Decorative Splash */}
          <svg
            viewBox="0 0 90 140"
            className="absolute right-0 top-[63%] -translate-y-1/2 w-10 h-22 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M98,12 H46 A11,11 0 0 0 46,34 H68 A9,9 0 0 1 68,52 H56 A9,9 0 0 0 56,70 H98 Z" fill={themeColor} />
            <path d="M98,48 H34 A10,10 0 0 0 34,68 H98 Z" fill={softColor} opacity="0.88" />
            <circle cx="38" cy="83" r="8" fill={softColor} />
            <circle cx="62" cy="100" r="10" fill={themeColor} />
          </svg>

          {/* Center Background Faint Watermark */}
          {cfg.showWatermark && (
            <div className="absolute inset-x-4 top-[54%] -translate-y-1/2 flex flex-col items-center justify-center text-center opacity-[0.11] pointer-events-none">
              <img
                src={cfg.logoDataUrl || PORSENI_LOGO_URL}
                alt=""
                className="w-32 h-32 object-contain"
              />
              <div className="font-condensed-card text-xl font-bold tracking-wider uppercase leading-none mt-1 text-slate-800">
                {cfg.watermarkLine1}
              </div>
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-700">
                {cfg.watermarkLine2}
              </div>
              <div className="text-[9px] font-semibold tracking-widest uppercase text-slate-700">
                {cfg.watermarkLine3}
              </div>
            </div>
          )}

          {/* Bottom Curved Border Line */}
          <svg
            viewBox="0 0 320 60"
            preserveAspectRatio="none"
            className="absolute bottom-0 inset-x-0 w-full h-14 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M -6,58 C 40,6 280,6 326,58"
              fill="none"
              stroke={themeColor}
              strokeWidth="2.2"
            />
          </svg>
        </>
      )}

      {/* Card Top: Logo + PORSENI MI SUKOSEWU + TAHUN 2027 */}
      <div className="relative z-10 pt-2.5 px-4 flex flex-col items-center text-center">
        {cfg.showLogo && (
          <img
            src={cfg.logoDataUrl || PORSENI_LOGO_URL}
            alt="Logo Porseni MI"
            className="w-10 h-10 object-contain mb-0.5"
          />
        )}
        <div className="font-condensed-card text-[14px] font-semibold tracking-[0.28em] text-slate-900 uppercase leading-none">
          {cfg.headerSubtitle}
        </div>
        <div
          className="font-condensed-card text-[34px] font-bold tracking-tight uppercase leading-[0.95] mt-0.5"
          style={{ color: themeColor }}
        >
          {cfg.mainTitle}
        </div>

        {/* • •  [ TAHUN 2027 ]  • • */}
        <div className="mt-1.5 flex items-center justify-center gap-2 w-full">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: themeColor }} />
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: themeColor }} />
          </div>
          <div
            className="px-5 py-0.5 rounded-full text-white font-condensed-card text-[11px] font-bold tracking-[0.14em] uppercase shadow-xs"
            style={{ backgroundColor: themeColor }}
          >
            {cfg.yearBadgeText}
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: themeColor }} />
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: themeColor }} />
          </div>
        </div>
      </div>

      {/* Card Middle: Large 2-Digit Participant Number Centered Only */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-5 py-1">
        <div
          className={`font-condensed-card font-bold leading-[0.86] tracking-[0.03em] tabular-nums ${
            displayDrawNo.length > 2
              ? 'text-[116px] sm:text-[136px] print:text-[136px]'
              : 'text-[152px] sm:text-[178px] print:text-[178px]'
          } ${hasDrawNumber ? '' : 'opacity-45'}`}
          style={{
            color: themeColor,
            textShadow: '0 0 18px rgba(255,255,255,0.95), 0 3px 10px rgba(255,255,255,0.9)',
          }}
        >
          {displayDrawNo}
        </div>
      </div>

      {/* Card Bottom: Date Capsule */}
      <div className="relative z-10 pb-3 px-4 flex flex-col items-center text-center">
        <div
          className="px-6 py-1.5 rounded-full text-white font-condensed-card text-[12px] font-bold tracking-[0.12em] uppercase shadow-xs"
          style={{ backgroundColor: themeColor }}
        >
          {cfg.dateRangeText}
        </div>
      </div>
    </div>
  );
}

export default function ParticipantCardsView({
  db,
  currentUser,
  onSaveCardSettings,
  onSaveDrawNumbers,
  onRandomizeDraw,
}: ParticipantCardsViewProps) {
  const isAdmin = canEditParticipantCardTemplate(currentUser.role);
  const canInputTm = canInputParticipantDrawNumbers(currentUser.role);
  const isLembaga = currentUser.role === 'lembaga';
  const lockedMiId = isLembaga ? currentUser.madrasahId : undefined;

  const isPureCoordinator =
    currentUser.role === 'koordinator_seni' ||
    currentUser.role === 'koordinator_olahraga' ||
    currentUser.role === 'koordinator_bidang' ||
    Boolean(currentUser.branchId);

  const [subTab, setSubTab] = useState<CardSubTab>(() =>
    isPureCoordinator ? 'tm_input' : 'print'
  );

  // Settings Editor State (Admin only)
  const effectiveServerCfg = useMemo<ParticipantCardSettings>(
    () => ({
      ...DEFAULT_PARTICIPANT_CARD_SETTINGS,
      ...(db.cardSettings ?? {}),
    }),
    [db.cardSettings]
  );
  const [draftCfg, setDraftCfg] = useState<ParticipantCardSettings>(effectiveServerCfg);
  const [savingSettings, setSavingSettings] = useState(false);
  const [showRefModal, setShowRefModal] = useState(false);

  useEffect(() => {
    setDraftCfg(effectiveServerCfg);
  }, [effectiveServerCfg]);

  // Coordinator TM Draw Number Input State
  const allowedField: 'all' | FieldType = currentUser.branchId
    ? getBranchById(currentUser.branchId)?.field ?? 'all'
    : currentUser.role === 'koordinator_seni'
    ? 'seni'
    : currentUser.role === 'koordinator_olahraga'
    ? 'olahraga'
    : 'all';

  const coordinatorBranches = useMemo(() => {
    if (currentUser.branchId) {
      return COMPETITION_BRANCHES.filter((b) => b.id === currentUser.branchId);
    }
    if (allowedField === 'all') return COMPETITION_BRANCHES;
    return COMPETITION_BRANCHES.filter((b) => b.field === allowedField);
  }, [currentUser.branchId, allowedField]);

  const [tmBranchId, setTmBranchId] = useState<string>(
    currentUser.branchId ?? coordinatorBranches[0]?.id ?? 'lari'
  );
  const tmBranch = useMemo(
    () => getBranchById(tmBranchId) ?? coordinatorBranches[0],
    [tmBranchId, coordinatorBranches]
  );
  const [tmCategory, setTmCategory] = useState<CategoryGender>('putra');
  const [tmDraftMap, setTmDraftMap] = useState<
    Record<string, { drawStr: string; bibStr: string }>
  >({});
  const [savingTm, setSavingTm] = useState(false);

  useEffect(() => {
    if (currentUser.branchId && tmBranchId !== currentUser.branchId) {
      setTmBranchId(currentUser.branchId);
    }
  }, [currentUser.branchId, tmBranchId]);

  useEffect(() => {
    if (tmBranch && !tmBranch.categories.includes(tmCategory)) {
      setTmCategory(tmBranch.categories[0]);
    }
  }, [tmBranch, tmCategory]);

  const tmParticipants = useMemo(() => {
    if (!tmBranch) return [];
    return db.participants
      .filter(
        (p) =>
          p.branchId === tmBranch.id &&
          p.category === tmCategory &&
          p.status !== 'diskualifikasi'
      )
      .sort((a, b) => {
        const da = a.drawNumber ?? 9999;
        const dbn = b.drawNumber ?? 9999;
        if (da !== dbn) return da - dbn;
        return a.fullName.localeCompare(b.fullName);
      });
  }, [db.participants, tmBranch, tmCategory]);

  const tmParticipantsSignature = useMemo(
    () =>
      tmParticipants
        .map((p) => `${p.id}:${p.drawNumber ?? ''}:${p.bibNumber ?? ''}`)
        .join('|'),
    [tmParticipants]
  );

  useEffect(() => {
    const next: Record<string, { drawStr: string; bibStr: string }> = {};
    for (const p of tmParticipants) {
      next[p.id] = {
        drawStr: p.drawNumber !== undefined ? String(p.drawNumber) : '',
        bibStr: p.bibNumber ?? '',
      };
    }
    setTmDraftMap(next);
  }, [tmBranch?.id, tmCategory, tmParticipantsSignature]);

  // Print Filters State
  const [printMiId, setPrintMiId] = useState<string>(lockedMiId ?? 'all');
  const [printField, setPrintField] = useState<'all' | FieldType>(allowedField);
  const [printBranchId, setPrintBranchId] = useState<string>(currentUser.branchId ?? 'all');
  const [printCategory, setPrintCategory] = useState<'all' | CategoryGender>('all');
  const [printQuery, setPrintQuery] = useState('');
  const [onlyWithTmNumber, setOnlyWithTmNumber] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string> | null>(null);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const madrasahMap = useMemo(
    () => new Map(db.madrasahs.map((m) => [m.id, m])),
    [db.madrasahs]
  );

  const printBranches = useMemo(() => {
    if (currentUser.branchId) {
      return COMPETITION_BRANCHES.filter((b) => b.id === currentUser.branchId);
    }
    if (printField === 'all') return COMPETITION_BRANCHES;
    return COMPETITION_BRANCHES.filter((b) => b.field === printField);
  }, [currentUser.branchId, printField]);

  const filteredPrintParticipants = useMemo(() => {
    const q = printQuery.trim().toLowerCase();
    const effectiveMi = lockedMiId ?? printMiId;
    const effectiveBranch = currentUser.branchId ?? printBranchId;

    return db.participants
      .filter((p) => {
        if (p.status === 'diskualifikasi') return false;
        if (effectiveMi !== 'all' && p.madrasahId !== effectiveMi) return false;
        const b = getBranchById(p.branchId);
        if (!b) return false;
        if (allowedField !== 'all' && b.field !== allowedField) return false;
        if (printField !== 'all' && b.field !== printField) return false;
        if (effectiveBranch !== 'all' && p.branchId !== effectiveBranch) return false;
        if (printCategory !== 'all' && p.category !== printCategory) return false;
        if (onlyWithTmNumber && !p.drawNumber) return false;
        if (q) {
          const miName = madrasahMap.get(p.madrasahId)?.name.toLowerCase() ?? '';
          const drawTxt = p.drawNumber ? String(p.drawNumber).padStart(2, '0') : '';
          return (
            p.fullName.toLowerCase().includes(q) ||
            p.bibNumber.toLowerCase().includes(q) ||
            drawTxt.includes(q) ||
            miName.includes(q) ||
            b.name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.branchId !== b.branchId) return a.branchId.localeCompare(b.branchId);
        if (a.category !== b.category) return a.category.localeCompare(b.category);
        return (a.drawNumber ?? 9999) - (b.drawNumber ?? 9999);
      });
  }, [
    db.participants,
    lockedMiId,
    printMiId,
    currentUser.branchId,
    allowedField,
    printField,
    printBranchId,
    printCategory,
    onlyWithTmNumber,
    printQuery,
    madrasahMap,
  ]);

  const visiblePrintCards = useMemo(() => {
    if (!selectedIds) return filteredPrintParticipants;
    return filteredPrintParticipants.filter((p) => selectedIds.has(p.id));
  }, [filteredPrintParticipants, selectedIds]);

  function toggleCardSelection(id: string) {
    setSelectedIds((prev) => {
      const base = prev ? new Set(prev) : new Set(filteredPrintParticipants.map((p) => p.id));
      if (base.has(id)) base.delete(id);
      else base.add(id);
      return base;
    });
  }

  function handleAutoSequentialTm() {
    setFeedback(null);
    const next = { ...tmDraftMap };
    tmParticipants.forEach((p, idx) => {
      const cur = next[p.id] ?? { drawStr: '', bibStr: p.bibNumber };
      next[p.id] = { ...cur, drawStr: String(idx + 1) };
    });
    setTmDraftMap(next);
  }

  function handleSyncBibFromDraw() {
    if (!tmBranch) return;
    setFeedback(null);
    const prefix = tmBranch.shortName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
    const gCode = tmCategory === 'putra' ? 'PA' : 'PI';
    const next = { ...tmDraftMap };
    tmParticipants.forEach((p) => {
      const cur = next[p.id] ?? { drawStr: '', bibStr: p.bibNumber };
      const num = parseInt(cur.drawStr, 10);
      if (Number.isInteger(num) && num > 0) {
        next[p.id] = {
          ...cur,
          bibStr: `${prefix}-${gCode}-${String(num).padStart(2, '0')}`,
        };
      }
    });
    setTmDraftMap(next);
  }

  async function handleSaveTmNumbers() {
    if (!tmBranch) return;
    setFeedback(null);
    const assignments: Array<{ participantId: string; drawNumber: number | null; bibNumber?: string }> = [];

    for (const p of tmParticipants) {
      const row = tmDraftMap[p.id] ?? { drawStr: '', bibStr: p.bibNumber };
      const cleanDraw = row.drawStr.trim();
      let drawNumber: number | null = null;
      if (cleanDraw !== '') {
        const parsed = Number(cleanDraw);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9999) {
          setFeedback({
            type: 'err',
            text: `Nomor undian TM untuk "${p.fullName}" harus angka bulat 1–9999.`,
          });
          return;
        }
        drawNumber = parsed;
      }
      assignments.push({
        participantId: p.id,
        drawNumber,
        bibNumber: row.bibStr.trim() || undefined,
      });
    }

    if (assignments.length === 0) {
      setFeedback({ type: 'err', text: 'Belum ada peserta terdaftar di cabang dan kategori ini.' });
      return;
    }

    setSavingTm(true);
    try {
      const err = await onSaveDrawNumbers(tmBranch.id, tmCategory, assignments);
      if (err) {
        setFeedback({ type: 'err', text: err });
      } else {
        setFeedback({
          type: 'ok',
          text: `Nomor peserta hasil undian TM untuk ${tmBranch.shortName} (${
            tmCategory === 'putra' ? 'Putra' : 'Putri'
          }) berhasil disimpan.`,
        });
      }
    } finally {
      setSavingTm(false);
    }
  }

  async function handleSaveSettings() {
    setFeedback(null);
    setSavingSettings(true);
    try {
      const err = await onSaveCardSettings(draftCfg);
      if (err) {
        setFeedback({ type: 'err', text: err });
      } else {
        setFeedback({
          type: 'ok',
          text: 'Pengaturan template kartu peserta 2027 berhasil disimpan.',
        });
      }
    } finally {
      setSavingSettings(false);
    }
  }

  const previewSampleParticipant: Participant = useMemo(() => {
    const sample =
      filteredPrintParticipants[0] ??
      db.participants.find((p) => p.status !== 'diskualifikasi');
    if (sample) return sample;
    return {
      id: 'sample-preview',
      bibNumber: 'MTQ-PA-01',
      drawNumber: 1,
      madrasahId: db.madrasahs[0]?.id ?? 'mi-sample',
      branchId: 'mtq',
      category: 'putra',
      fullName: 'Muhammad Ahmad Fauzi',
      nisn: '0151234567',
      birthPlace: 'Bojonegoro',
      birthDate: '2015-06-15',
      grade: 5,
      verifiedDocs: { akte: true, nisnCard: true, suratAktif: true },
      status: 'terverifikasi',
      createdAt: '',
    };
  }, [filteredPrintParticipants, db.participants, db.madrasahs]);

  const ownMadrasahName = lockedMiId
    ? madrasahMap.get(lockedMiId)?.name ?? 'Lembaga MI Anda'
    : 'Semua Lembaga MI';

  return (
    <div className="space-y-6">
      {/* Header & Role Sub-Tab Bar */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <IdCard className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Kartu Peserta Porseni MI 2027
                {isLembaga ? ` — ${ownMadrasahName}` : ''}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Kelola template kartu peserta Putra/Putri 2027, input nomor undian TM, dan cetak kartu.'
                  : isPureCoordinator
                  ? 'Input nomor peserta hasil undian saat Technical Meeting (TM) dan pratinjau kartu cabang.'
                  : isLembaga
                  ? 'Cetak kartu peserta resmi kontingen madrasah Anda (desain Putra Hijau & Putri Marun 2027).'
                  : 'Input nomor peserta hasil undian TM dan cetak kartu peserta Porseni 2027.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  setSubTab('print');
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 font-semibold rounded-md whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  subTab === 'print'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                {isLembaga ? 'Cetak Kartu Kontingen' : 'Cetak Kartu Peserta'}
              </button>

              {canInputTm && (
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('tm_input');
                    setFeedback(null);
                  }}
                  className={`px-3 py-1.5 font-semibold rounded-md whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    subTab === 'tm_input'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Hash className="w-3.5 h-3.5" /> Input Nomor Undian TM
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('settings');
                    setFeedback(null);
                  }}
                  className={`px-3 py-1.5 font-semibold rounded-md whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                    subTab === 'settings'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" /> Setting Kartu (Admin)
                </button>
              )}
            </div>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* ==================== TAB 1: ADMIN SETTING KARTU PESERTA ==================== */}
      {subTab === 'settings' && isAdmin && (
        <div className="no-print grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Form Editor */}
          <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pengaturan Template Kartu Peserta 2027
                </h3>
                <p className="text-xs text-slate-500">
                  Sesuaikan teks, warna tema Putra &amp; Putri, logo, watermark, dan data peserta di
                  kartu.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRefModal(true)}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Lihat Template Asli
                </button>
                <button
                  type="button"
                  onClick={() => setDraftCfg({ ...DEFAULT_PARTICIPANT_CARD_SETTINGS })}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Default 2027
                </button>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              {/* Design Style */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Model Desain Kartu Peserta
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDraftCfg({ ...draftCfg, designStyle: 'porseni_2027' })}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      draftCfg.designStyle === 'porseni_2027'
                        ? 'border-emerald-700 bg-emerald-50/70 text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-slate-900">Desain Resmi Porseni 2027</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Adaptasi template Putra (Hijau) &amp; Putri (Marun) siap cetak 2027.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftCfg({ ...draftCfg, designStyle: 'custom_image' })}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      draftCfg.designStyle === 'custom_image'
                        ? 'border-emerald-700 bg-emerald-50/70 text-slate-900'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                    }`}
                  >
                    <div className="font-bold text-slate-900">Upload Background Sendiri</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Gunakan gambar latar kartu kustom terpisah untuk Putra &amp; Putri.
                    </div>
                  </button>
                </div>
              </div>

              {/* Theme Colors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Warna Tema Kartu Putra
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draftCfg.putraColor}
                      onChange={(e) => setDraftCfg({ ...draftCfg, putraColor: e.target.value })}
                      className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draftCfg.putraColor}
                      onChange={(e) => setDraftCfg({ ...draftCfg, putraColor: e.target.value })}
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono-num text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Warna Tema Kartu Putri
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draftCfg.putriColor}
                      onChange={(e) => setDraftCfg({ ...draftCfg, putriColor: e.target.value })}
                      className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draftCfg.putriColor}
                      onChange={(e) => setDraftCfg({ ...draftCfg, putriColor: e.target.value })}
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono-num text-xs"
                    />
                  </div>
                </div>
              </div>

              {draftCfg.designStyle === 'custom_image' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-800">Latar Kartu Putra (JPG/PNG)</div>
                    <label className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer font-medium">
                      <ImageIcon className="w-3.5 h-3.5" /> Pilih Gambar Putra
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            readFileAsDataUrl(file, (url) =>
                              setDraftCfg({ ...draftCfg, customPutraBgDataUrl: url })
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-800">Latar Kartu Putri (JPG/PNG)</div>
                    <label className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer font-medium">
                      <ImageIcon className="w-3.5 h-3.5" /> Pilih Gambar Putri
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            readFileAsDataUrl(file, (url) =>
                              setDraftCfg({ ...draftCfg, customPutriBgDataUrl: url })
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Header, Year & Date Texts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Judul Atas (Baris 1)
                  </label>
                  <input
                    type="text"
                    value={draftCfg.headerSubtitle}
                    onChange={(e) => setDraftCfg({ ...draftCfg, headerSubtitle: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Judul Besar Utama
                  </label>
                  <input
                    type="text"
                    value={draftCfg.mainTitle}
                    onChange={(e) => setDraftCfg({ ...draftCfg, mainTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Label Tahun (Kapsul Tengah)
                  </label>
                  <input
                    type="text"
                    value={draftCfg.yearBadgeText}
                    onChange={(e) => setDraftCfg({ ...draftCfg, yearBadgeText: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal Pelaksanaan (Kapsul Bawah)
                  </label>
                  <input
                    type="text"
                    value={draftCfg.dateRangeText}
                    onChange={(e) => setDraftCfg({ ...draftCfg, dateRangeText: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              {/* Watermark & Footer Note */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Watermark Baris 1</label>
                  <input
                    type="text"
                    value={draftCfg.watermarkLine1}
                    onChange={(e) => setDraftCfg({ ...draftCfg, watermarkLine1: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Watermark Baris 2</label>
                  <input
                    type="text"
                    value={draftCfg.watermarkLine2}
                    onChange={(e) => setDraftCfg({ ...draftCfg, watermarkLine2: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Watermark Baris 3</label>
                  <input
                    type="text"
                    value={draftCfg.watermarkLine3}
                    onChange={(e) => setDraftCfg({ ...draftCfg, watermarkLine3: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Logo Upload + Checkboxes */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="font-semibold text-slate-800">Elemen Tampilan Kartu</div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftCfg.showLogo}
                      onChange={(e) => setDraftCfg({ ...draftCfg, showLogo: e.target.checked })}
                      className="accent-emerald-700"
                    />
                    <span>Tampilkan Logo Porseni di atas kartu</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftCfg.showWatermark}
                      onChange={(e) => setDraftCfg({ ...draftCfg, showWatermark: e.target.checked })}
                      className="accent-emerald-700"
                    />
                    <span>Tampilkan Watermark Porseni di tengah</span>
                  </label>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                  <div className="font-semibold text-slate-800 mb-0.5">Format Nomor Peserta</div>
                  Kartu peserta hanya menampilkan <strong>Nomor Peserta 2 digit</strong> berukuran
                  besar di bagian tengah (contoh: <span className="font-mono-num font-bold">01</span>,{' '}
                  <span className="font-mono-num font-bold">02</span>) tanpa nama, asal lembaga,
                  atau identitas lainnya.
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <label className="px-3 py-2 border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                    <Upload className="w-3.5 h-3.5" /> Ganti Logo Kartu
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          readFileAsDataUrl(file, (url) =>
                            setDraftCfg({ ...draftCfg, logoDataUrl: url })
                          );
                        }
                      }}
                    />
                  </label>
                  {draftCfg.logoDataUrl !== PORSENI_LOGO_URL && (
                    <button
                      type="button"
                      onClick={() => setDraftCfg({ ...draftCfg, logoDataUrl: PORSENI_LOGO_URL })}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Pakai Logo Bawaan
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void handleSaveSettings()}
                  className="min-h-[42px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingSettings ? 'Menyimpan...' : 'Simpan Setting Kartu'}
                </button>
              </div>
            </div>
          </section>

          {/* Right: Live Putra & Putri Preview */}
          <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="text-sm font-bold text-slate-900">
              Pratinjau Langsung Desain 2027 (Putra &amp; Putri)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-emerald-800 text-center">
                  Tema Kartu Putra (Hijau)
                </div>
                <ParticipantIdCard
                  participant={{ ...previewSampleParticipant, category: 'putra', drawNumber: 1 }}
                  cfg={draftCfg}
                />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-rose-800 text-center">
                  Tema Kartu Putri (Marun)
                </div>
                <ParticipantIdCard
                  participant={{ ...previewSampleParticipant, category: 'putri', drawNumber: 2 }}
                  cfg={draftCfg}
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: KOORDINATOR INPUT NOMOR PESERTA UNDIAN TM ==================== */}
      {subTab === 'tm_input' && canInputTm && (
        <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-2xl">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cabang Lomba (Cabor / Casen)
                </label>
                <select
                  disabled={Boolean(currentUser.branchId)}
                  value={tmBranch?.id ?? ''}
                  onChange={(e) => {
                    setTmBranchId(e.target.value);
                    setFeedback(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 disabled:bg-slate-100 rounded-lg text-sm font-medium bg-white"
                >
                  {coordinatorBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.field === 'olahraga' ? '[Cabor]' : '[Casen]'} {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kategori
                </label>
                <div
                  className={`grid p-1 bg-slate-100 rounded-lg ${
                    tmBranch?.categories.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                  }`}
                >
                  {(tmBranch?.categories ?? ['putra', 'putri']).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setTmCategory(cat);
                        setFeedback(null);
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                        tmCategory === cat
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat === 'putra' ? 'Putra' : 'Putri'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {tmParticipants.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleAutoSequentialTm}
                  className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Isi Urut 1..{tmParticipants.length}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!tmBranch) return;
                    await onRandomizeDraw(tmBranch.id, tmCategory);
                    setFeedback({
                      type: 'ok',
                      text: `Nomor undian TM ${tmBranch.shortName} ${tmCategory} telah diacak otomatis.`,
                    });
                  }}
                  className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Acak Undian TM
                </button>
                <button
                  type="button"
                  onClick={handleSyncBibFromDraw}
                  className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                >
                  Samakan Format No. BIB
                </button>
              </div>
            )}
          </div>

          <div className="text-xs text-slate-600">
            Masukkan <strong>Nomor Undian TM</strong> (1, 2, 3...) sesuai hasil pengundian saat
            Technical Meeting. Nomor yang disimpan akan langsung tampil pada{' '}
            <strong>Kartu Peserta</strong> yang dicetak oleh masing-masing Lembaga MI.
          </div>

          {tmParticipants.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Belum ada peserta aktif pada cabang <strong>{tmBranch?.name}</strong> (
              {tmCategory === 'putra' ? 'Putra' : 'Putri'}).
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3 w-12 text-center">No</th>
                      <th className="py-2.5 px-3">Nama Peserta / Regu</th>
                      <th className="py-2.5 px-3">Asal Lembaga MI</th>
                      <th className="py-2.5 px-3 w-36">No. Undian TM</th>
                      <th className="py-2.5 px-3 w-40">No. BIB Kartu</th>
                      <th className="py-2.5 px-3">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tmParticipants.map((p, idx) => {
                      const draft = tmDraftMap[p.id] ?? {
                        drawStr: p.drawNumber !== undefined ? String(p.drawNumber) : '',
                        bibStr: p.bibNumber,
                      };
                      const miName = madrasahMap.get(p.madrasahId)?.name ?? '-';
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/60">
                          <td className="py-2 px-3 text-center font-mono-num text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{p.fullName}</td>
                          <td className="py-2 px-3 text-slate-700">{miName}</td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min={1}
                              max={9999}
                              placeholder="Contoh: 1"
                              value={draft.drawStr}
                              onChange={(e) =>
                                setTmDraftMap((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, drawStr: e.target.value },
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono-num text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={draft.bibStr}
                              onChange={(e) =>
                                setTmDraftMap((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, bibStr: e.target.value },
                                }))
                              }
                              className="w-32 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono-num text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            {p.selectedMaterial ??
                              (p.teamMembers && p.teamMembers.length > 0
                                ? `${p.teamMembers.length} anggota`
                                : `Kelas ${p.grade}`)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingTm}
                  onClick={() => void handleSaveTmNumbers()}
                  className="min-h-[42px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingTm ? 'Menyimpan...' : 'Simpan Nomor Undian TM'}
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ==================== TAB 3: CETAK KARTU PESERTA ==================== */}
      {subTab === 'print' && (
        <div className="space-y-6">
          <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Filter &amp; Cetak Kartu Peserta ({visiblePrintCards.length} kartu siap cetak)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nomor Undian TM diisi oleh Koordinator Cabor/Casen saat TM. Layout otomatis 4
                  kartu per halaman A4 (2×2) siap potong.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedIds && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds(null)}
                    className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    Pilih Semua Terfilter
                  </button>
                )}
                <button
                  type="button"
                  disabled={visiblePrintCards.length === 0}
                  onClick={() => window.print()}
                  className="min-h-[40px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Cetak Kartu ({visiblePrintCards.length}) / Simpan PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-xs">
              {!lockedMiId && (
                <div className="lg:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">Lembaga MI</label>
                  <select
                    value={printMiId}
                    onChange={(e) => {
                      setPrintMiId(e.target.value);
                      setSelectedIds(null);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                  >
                    <option value="all">Semua Lembaga MI</option>
                    {db.madrasahs.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!currentUser.branchId && allowedField === 'all' && (
                <div className="lg:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Bidang</label>
                  <select
                    value={printField}
                    onChange={(e) => {
                      setPrintField(e.target.value as 'all' | FieldType);
                      setPrintBranchId('all');
                      setSelectedIds(null);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                  >
                    <option value="all">Semua (Cabor &amp; Casen)</option>
                    <option value="olahraga">Olahraga (Cabor)</option>
                    <option value="seni">Seni (Casen)</option>
                  </select>
                </div>
              )}

              <div className={lockedMiId ? 'lg:col-span-4' : 'lg:col-span-3'}>
                <label className="block font-semibold text-slate-700 mb-1">Cabang Lomba</label>
                <select
                  disabled={Boolean(currentUser.branchId)}
                  value={currentUser.branchId ?? printBranchId}
                  onChange={(e) => {
                    setPrintBranchId(e.target.value);
                    setSelectedIds(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 disabled:bg-slate-100 rounded-lg bg-white text-xs font-medium"
                >
                  {!currentUser.branchId && <option value="all">Semua Cabang</option>}
                  {printBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <select
                  value={printCategory}
                  onChange={(e) => {
                    setPrintCategory(e.target.value as 'all' | CategoryGender);
                    setSelectedIds(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                >
                  <option value="all">Putra &amp; Putri</option>
                  <option value="putra">Putra (Hijau)</option>
                  <option value="putri">Putri (Marun)</option>
                </select>
              </div>

              <div className={lockedMiId ? 'lg:col-span-4' : 'lg:col-span-2'}>
                <label className="block font-semibold text-slate-700 mb-1">Cari Peserta</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Nama / BIB / No..."
                    value={printQuery}
                    onChange={(e) => {
                      setPrintQuery(e.target.value);
                      setSelectedIds(null);
                    }}
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyWithTmNumber}
                  onChange={(e) => {
                    setOnlyWithTmNumber(e.target.checked);
                    setSelectedIds(null);
                  }}
                  className="accent-emerald-700"
                />
                <span>Hanya tampilkan peserta yang sudah memiliki Nomor Undian TM</span>
              </label>
              <span className="font-mono-num">
                Menampilkan {filteredPrintParticipants.length} peserta · Dipilih cetak:{' '}
                <strong className="text-slate-900">{visiblePrintCards.length}</strong>
              </span>
            </div>
          </section>

          {filteredPrintParticipants.length === 0 ? (
            <div className="no-print bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center text-sm text-slate-500">
              Tidak ada peserta yang sesuai dengan filter saat ini. Pastikan peserta sudah
              didaftarkan pada menu <strong>Pendaftaran Kolektif</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 print:grid-cols-2 print:gap-[6mm]">
              {filteredPrintParticipants.map((p) => {
                const isSelected = !selectedIds || selectedIds.has(p.id);
                const miName = madrasahMap.get(p.madrasahId)?.name ?? '-';
                const branchName = getBranchById(p.branchId)?.shortName ?? p.branchId;
                return (
                  <div
                    key={p.id}
                    className={`${isSelected ? '' : 'no-print opacity-45'} flex flex-col items-center gap-2`}
                  >
                    <div className="no-print w-full max-w-[330px] flex items-center justify-between gap-2 text-xs px-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 min-w-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleCardSelection(p.id)}
                          className="accent-emerald-700 shrink-0"
                        />
                        <span className="truncate">
                          {p.fullName} · {branchName}
                          {!lockedMiId ? ` (${miName})` : ''}
                        </span>
                      </label>
                      <span className="font-mono-num text-slate-500 shrink-0">
                        No: {p.drawNumber ? String(p.drawNumber).padStart(2, '0') : '--'}
                      </span>
                    </div>
                    <ParticipantIdCard
                      participant={p}
                      cfg={effectiveServerCfg}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Referensi Template Asli Putra & Putri */}
      {showRefModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Referensi Template Kartu Asli (Diadaptasi ke Tahun 2027)
              </h3>
              <button
                type="button"
                onClick={() => setShowRefModal(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div className="font-semibold text-emerald-800">Template Putra (Hijau)</div>
                <img
                  src={UPLOADED_KARTU_PUTRA_REF}
                  alt="Referensi Kartu Putra"
                  className="w-full rounded-lg border border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <div className="font-semibold text-rose-800">Template Putri (Marun)</div>
                <img
                  src={UPLOADED_KARTU_PUTRI_REF}
                  alt="Referensi Kartu Putri"
                  className="w-full rounded-lg border border-slate-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
