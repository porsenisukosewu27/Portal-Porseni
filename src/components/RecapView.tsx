import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  Printer,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { COMPETITION_BRANCHES, PORSENI_LOGO_URL, getBranchById } from '../data/juknis.ts';
import type { CategoryGender, FieldType, Madrasah, Participant, PorseniDatabase } from '../types.ts';

export type RecapTabMode = 'all_participants' | 'cabor_casen' | 'by_madrasah';

interface RecapViewProps {
  db: PorseniDatabase;
  allowedField: 'all' | FieldType;
  allowedBranchId?: string;
  canViewFullRecaps: boolean;
  canVerifyStatus: boolean;
  canDeleteParticipants: boolean;
  onUpdateParticipant: (participantId: string, patch: Partial<Participant>) => Promise<void>;
  onDeleteParticipant: (participantId: string) => Promise<void>;
  onDeleteAllParticipants: (madrasahId?: string) => Promise<string | null>;
  onRandomizeDraw: (branchId: string, category: 'all' | CategoryGender) => Promise<void>;
}

type PrintDocMode =
  | null
  | { type: 'all' }
  | { type: 'roll_call' }
  | { type: 'madrasah'; madrasahId: string };

type ConfirmDeleteState =
  | null
  | { mode: 'all' }
  | { mode: 'madrasah'; madrasah: Madrasah; count: number };

export default function RecapView({
  db,
  allowedField,
  allowedBranchId,
  canViewFullRecaps,
  canVerifyStatus,
  canDeleteParticipants,
  onUpdateParticipant,
  onDeleteParticipant,
  onDeleteAllParticipants,
  onRandomizeDraw,
}: RecapViewProps) {
  const [recapMode, setRecapMode] = useState<RecapTabMode>(
    canViewFullRecaps ? 'all_participants' : 'cabor_casen'
  );

  // Shared & Tab-specific filters
  const [fieldFilter, setFieldFilter] = useState<'all' | FieldType>(allowedField);
  const [branchId, setBranchId] = useState<string>(allowedBranchId ?? 'all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryGender>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | Participant['status']>('all');
  const [madrasahFilter, setMadrasahFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  // Per-Lembaga MI mode state
  const [miSearch, setMiSearch] = useState('');
  const [selectedMiId, setSelectedMiId] = useState<string>(db.madrasahs[0]?.id ?? '');
  const [printMode, setPrintMode] = useState<PrintDocMode>(null);

  // Bulk delete state
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [recapFeedback, setRecapFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!canViewFullRecaps) {
      setRecapMode('cabor_casen');
    }
  }, [canViewFullRecaps]);

  useEffect(() => {
    if (allowedBranchId) {
      setBranchId(allowedBranchId);
      const b = getBranchById(allowedBranchId);
      if (b) setFieldFilter(b.field);
    } else if (allowedField !== 'all') {
      setFieldFilter(allowedField);
      setBranchId('all');
    }
  }, [allowedField, allowedBranchId]);

  useEffect(() => {
    if (db.madrasahs.length > 0 && !db.madrasahs.some((m) => m.id === selectedMiId)) {
      setSelectedMiId(db.madrasahs[0].id);
    }
  }, [db.madrasahs, selectedMiId]);

  const effectiveMode: RecapTabMode = canViewFullRecaps ? recapMode : 'cabor_casen';
  const assignedBranch = allowedBranchId ? getBranchById(allowedBranchId) : undefined;
  const effectiveFieldFilter: 'all' | FieldType = assignedBranch
    ? assignedBranch.field
    : allowedField !== 'all'
    ? allowedField
    : fieldFilter;
  const effectiveBranchId = allowedBranchId ?? branchId;

  const madrasahMap = useMemo(
    () => new Map(db.madrasahs.map((m) => [m.id, m])),
    [db.madrasahs]
  );

  const availableBranches = useMemo(
    () =>
      allowedBranchId
        ? COMPETITION_BRANCHES.filter((b) => b.id === allowedBranchId)
        : effectiveFieldFilter === 'all'
        ? COMPETITION_BRANCHES
        : COMPETITION_BRANCHES.filter((b) => b.field === effectiveFieldFilter),
    [allowedBranchId, effectiveFieldFilter]
  );

  const scopedParticipants = useMemo(() => {
    if (allowedBranchId) {
      return db.participants.filter((p) => p.branchId === allowedBranchId);
    }
    if (allowedField === 'all') return db.participants;
    return db.participants.filter((p) => getBranchById(p.branchId)?.field === allowedField);
  }, [db.participants, allowedField, allowedBranchId]);

  const filteredParticipants = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedParticipants
      .filter((p) => {
        const b = getBranchById(p.branchId);
        if (!b) return false;
        if (effectiveFieldFilter !== 'all' && b.field !== effectiveFieldFilter) return false;
        if (effectiveBranchId !== 'all' && p.branchId !== effectiveBranchId) return false;
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (effectiveMode === 'all_participants') {
          if (madrasahFilter !== 'all' && p.madrasahId !== madrasahFilter) return false;
          if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        }
        if (q) {
          const miName = madrasahMap.get(p.madrasahId)?.name.toLowerCase() ?? '';
          return (
            p.fullName.toLowerCase().includes(q) ||
            p.bibNumber.toLowerCase().includes(q) ||
            p.nisn.toLowerCase().includes(q) ||
            miName.includes(q) ||
            b.name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (effectiveMode === 'all_participants') {
          const miA = madrasahMap.get(a.madrasahId)?.name ?? '';
          const miB = madrasahMap.get(b.madrasahId)?.name ?? '';
          if (miA !== miB) return miA.localeCompare(miB);
        }
        if (a.branchId !== b.branchId) return a.branchId.localeCompare(b.branchId);
        if (a.category !== b.category) return a.category.localeCompare(b.category);
        return (a.drawNumber ?? 999) - (b.drawNumber ?? 999);
      });
  }, [
    scopedParticipants,
    effectiveFieldFilter,
    effectiveBranchId,
    categoryFilter,
    effectiveMode,
    madrasahFilter,
    statusFilter,
    query,
    madrasahMap,
  ]);

  // Global stats for "Rekap Seluruh Peserta"
  const globalStats = useMemo(() => {
    const active = db.participants.filter((p) => p.status !== 'diskualifikasi');
    const cabor = active.filter((p) => getBranchById(p.branchId)?.field === 'olahraga').length;
    const casen = active.filter((p) => getBranchById(p.branchId)?.field === 'seni').length;
    const putra = active.filter((p) => p.category === 'putra').length;
    const putri = active.filter((p) => p.category === 'putri').length;
    const verified = active.filter((p) => p.status === 'terverifikasi').length;
    const participatingMi = new Set(active.map((p) => p.madrasahId)).size;
    return {
      totalActive: active.length,
      cabor,
      casen,
      putra,
      putri,
      verified,
      participatingMi,
    };
  }, [db.participants]);

  // Summary per branch (Cabor / Casen)
  const branchSummary = useMemo(() => {
    return availableBranches.map((b) => {
      const list = scopedParticipants.filter(
        (p) => p.branchId === b.id && p.status !== 'diskualifikasi'
      );
      const putra = list.filter((p) => p.category === 'putra').length;
      const putri = list.filter((p) => p.category === 'putri').length;
      const verified = list.filter((p) => p.status === 'terverifikasi').length;
      return { branch: b, putra, putri, verified, total: putra + putri };
    });
  }, [availableBranches, scopedParticipants]);

  // Summary per Lembaga MI (Admin & Panitia only)
  const madrasahRecapRows = useMemo(() => {
    const q = miSearch.trim().toLowerCase();
    return db.madrasahs
      .map((mi) => {
        const list = db.participants.filter(
          (p) => p.madrasahId === mi.id && p.status !== 'diskualifikasi'
        );
        let caborPa = 0;
        let caborPi = 0;
        let casenPa = 0;
        let casenPi = 0;
        let verified = 0;
        for (const p of list) {
          const b = getBranchById(p.branchId);
          if (p.status === 'terverifikasi') verified++;
          if (b?.field === 'olahraga') {
            if (p.category === 'putra') caborPa++;
            else caborPi++;
          } else if (b?.field === 'seni') {
            if (p.category === 'putra') casenPa++;
            else casenPi++;
          }
        }
        return {
          mi,
          caborPa,
          caborPi,
          casenPa,
          casenPi,
          totalCabor: caborPa + caborPi,
          totalCasen: casenPa + casenPi,
          total: list.length,
          verified,
          allParticipants: db.participants.filter((p) => p.madrasahId === mi.id),
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.mi.name.toLowerCase().includes(q) ||
          (row.mi.nsm ?? '').toLowerCase().includes(q) ||
          row.mi.npsn.toLowerCase().includes(q)
        );
      });
  }, [db.madrasahs, db.participants, miSearch]);

  const selectedMiDetail = useMemo(
    () =>
      madrasahRecapRows.find((r) => r.mi.id === selectedMiId) ??
      madrasahRecapRows[0] ??
      null,
    [madrasahRecapRows, selectedMiId]
  );

  function handleRandomizeDrawNumbers() {
    if (effectiveBranchId === 'all') return;
    void onRandomizeDraw(effectiveBranchId, categoryFilter);
  }

  function downloadCsv(filename: string, list: Participant[]) {
    const headers = [
      'No Undian',
      'No BIB',
      'Bidang',
      'Cabang',
      'Kategori',
      'Nama Peserta / Regu',
      'Lembaga MI',
      'NISN',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Kelas',
      'Materi / Anggota',
      'Status',
    ];
    const lines = list.map((p) => {
      const b = getBranchById(p.branchId);
      const mi = madrasahMap.get(p.madrasahId);
      const note =
        p.selectedMaterial ??
        (p.teamMembers && p.teamMembers.length > 0 ? p.teamMembers.join('; ') : '');
      return [
        p.drawNumber ?? '',
        p.bibNumber,
        b?.field === 'olahraga' ? 'Cabor' : 'Casen',
        b?.name ?? p.branchId,
        p.category,
        p.fullName,
        mi?.name ?? '',
        p.nisn,
        p.birthPlace,
        p.birthDate,
        p.grade,
        note,
        p.status,
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleStatusChange(
    participantId: string,
    status: 'terdaftar' | 'terverifikasi' | 'diskualifikasi'
  ) {
    void onUpdateParticipant(participantId, { status });
  }

  const activeBranch = effectiveBranchId !== 'all' ? getBranchById(effectiveBranchId) : undefined;

  // ===================== PRINT MODES =====================
  if (printMode?.type === 'madrasah') {
    const targetMi: Madrasah | undefined = madrasahMap.get(printMode.madrasahId);
    if (targetMi) {
      const miList = db.participants.filter(
        (p) => p.madrasahId === targetMi.id && p.status !== 'diskualifikasi'
      );
      const caborList = COMPETITION_BRANCHES.filter((b) => b.field === 'olahraga').map((b) => {
        const items = miList.filter((p) => p.branchId === b.id);
        return {
          branch: b,
          pa: items.filter((p) => p.category === 'putra').length,
          pi: items.filter((p) => p.category === 'putri').length,
          items,
        };
      });
      const casenList = COMPETITION_BRANCHES.filter((b) => b.field === 'seni').map((b) => {
        const items = miList.filter((p) => p.branchId === b.id);
        return {
          branch: b,
          pa: items.filter((p) => p.category === 'putra').length,
          pi: items.filter((p) => p.category === 'putri').length,
          items,
        };
      });
      const totalCabor = caborList.reduce((s, r) => s + r.items.length, 0);
      const totalCasen = casenList.reduce((s, r) => s + r.items.length, 0);

      return (
        <div className="space-y-6">
          <div className="no-print flex items-center justify-between bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-sm font-medium text-slate-700">
              Pratinjau Cetak Rekap Lembaga: <strong>{targetMi.name}</strong>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Cetak / Simpan PDF
              </button>
              <button
                type="button"
                onClick={() => setPrintMode(null)}
                className="px-4 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
              >
                Kembali
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-8 print:border-0 print:p-0 space-y-5">
            <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
              <img src={PORSENI_LOGO_URL} alt="Logo" className="w-16 h-16 object-contain" />
              <div className="flex-1 text-center">
                <div className="text-xs font-semibold uppercase text-slate-600">
                  Panitia Porseni MI Kecamatan Sukosewu Tahun 2027
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  REKAP PESERTA PER LEMBAGA MADRASAH IBTIDAIYAH
                </h2>
                <div className="text-sm font-bold text-emerald-800">{targetMi.name}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 rounded-lg p-3">
              <div className="space-y-1">
                <div>
                  NSM / NPSN:{' '}
                  <strong className="font-mono-num">
                    {targetMi.nsm || '-'} / {targetMi.npsn}
                  </strong>
                </div>
                <div>Kepala MI: <strong>{targetMi.headmasterName}</strong></div>
              </div>
              <div className="space-y-1">
                <div>Official Olahraga: {targetMi.sportOfficialName}</div>
                <div>
                  Total Aktif:{' '}
                  <strong className="font-mono-num">
                    Cabor {totalCabor} · Casen {totalCasen} · Total {miList.length} peserta
                  </strong>
                </div>
              </div>
            </div>

            <table className="w-full border-collapse border border-slate-400 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 px-2 py-2 text-center w-10">No</th>
                  <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap">
                    No. BIB
                  </th>
                  <th className="border border-slate-400 px-2 py-2 text-left">Nama Peserta / Regu</th>
                  <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap">
                    NISN
                  </th>
                  <th className="border border-slate-400 px-2 py-2 text-center w-12">Kls</th>
                  <th className="border border-slate-400 px-2 py-2 text-center whitespace-nowrap">
                    Tgl Lahir
                  </th>
                  <th className="border border-slate-400 px-2 py-2 text-center">Bidang</th>
                  <th className="border border-slate-400 px-2 py-2 text-left">Cabang Lomba</th>
                  <th className="border border-slate-400 px-2 py-2 text-center">Kat</th>
                  <th className="border border-slate-400 px-2 py-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {miList
                  .slice()
                  .sort((a, b) => {
                    const fa = getBranchById(a.branchId)?.field ?? '';
                    const fb = getBranchById(b.branchId)?.field ?? '';
                    if (fa !== fb) return fa.localeCompare(fb);
                    return a.branchId.localeCompare(b.branchId);
                  })
                  .map((p, idx) => {
                    const b = getBranchById(p.branchId);
                    return (
                      <tr key={p.id} className="align-middle">
                        <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-num">
                          {idx + 1}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 font-mono-num whitespace-nowrap">
                          {p.bibNumber}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 font-medium">
                          {p.fullName}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 font-mono-num whitespace-nowrap">
                          {p.nisn}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-num">
                          {p.grade}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center font-mono-num whitespace-nowrap">
                          {p.birthDate}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center">
                          {b?.field === 'olahraga' ? 'Cabor' : 'Casen'}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5">{b?.shortName}</td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center capitalize">
                          {p.category}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 text-center capitalize">
                          {p.status}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
  }

  if (printMode?.type === 'roll_call' || printMode?.type === 'all') {
    const isAllPrint = printMode.type === 'all';
    const scopeTitle = activeBranch
      ? activeBranch.name
      : effectiveFieldFilter === 'olahraga'
      ? 'Seluruh Cabang Olahraga (Cabor)'
      : effectiveFieldFilter === 'seni'
      ? 'Seluruh Cabang Seni (Casen)'
      : 'Seluruh Cabang Olahraga (Cabor) & Seni (Casen)';

    return (
      <div className="space-y-6">
        <div className="no-print flex items-center justify-between bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-sm font-medium text-slate-700">
            Pratinjau Cetak {isAllPrint ? 'Rekap Seluruh Peserta' : 'Daftar Peserta & Roll Call'} —{' '}
            <strong>{scopeTitle}</strong>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={() => setPrintMode(null)}
              className="px-4 py-2 bg-white border border-slate-200 text-slate-700 text-sm font-medium rounded-lg cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-8 print:border-0 print:p-0">
          <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-4 mb-5">
            <img src={PORSENI_LOGO_URL} alt="Logo" className="w-16 h-16 object-contain" />
            <div className="flex-1 text-center">
              <div className="text-xs font-semibold uppercase text-slate-600">
                Panitia Porseni MI Kecamatan Sukosewu Tahun 2027
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {isAllPrint
                  ? 'REKAP SELURUH PESERTA PORSENI MI KECAMATAN SUKOSEWU'
                  : 'REKAP DAFTAR PESERTA & DAFTAR HADIR (ROLL CALL)'}
              </h2>
              <div className="text-sm font-semibold text-emerald-800">
                {scopeTitle}
                {categoryFilter !== 'all' ? ` · Kategori ${categoryFilter.toUpperCase()}` : ''}
              </div>
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-400 text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-2 py-2 text-center w-12">
                  {isAllPrint ? 'No' : 'Undian'}
                </th>
                <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap w-24">
                  No. BIB
                </th>
                <th className="border border-slate-400 px-2 py-2 text-left">Nama Peserta / Regu</th>
                <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap">
                  NISN
                </th>
                <th className="border border-slate-400 px-2 py-2 text-center w-10">Kls</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Asal Lembaga MI</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Cabang</th>
                <th className="border border-slate-400 px-2 py-2 text-center w-16">Kat</th>
                <th className="border border-slate-400 px-2 py-2 text-center w-24">
                  {isAllPrint ? 'Status' : 'Paraf Hadir'}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredParticipants.map((p, idx) => (
                <tr key={p.id} className="align-middle">
                  <td className="border border-slate-400 px-2 py-2 text-center font-mono-num font-bold">
                    {isAllPrint
                      ? idx + 1
                      : p.drawNumber
                      ? String(p.drawNumber).padStart(2, '0')
                      : idx + 1}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 font-mono-num whitespace-nowrap">
                    {p.bibNumber}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 font-medium">{p.fullName}</td>
                  <td className="border border-slate-400 px-2 py-2 font-mono-num whitespace-nowrap">
                    {p.nisn}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-center font-mono-num">
                    {p.grade}
                  </td>
                  <td className="border border-slate-400 px-2 py-2">
                    {madrasahMap.get(p.madrasahId)?.name}
                  </td>
                  <td className="border border-slate-400 px-2 py-2">
                    {getBranchById(p.branchId)?.shortName}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-center capitalize">
                    {p.category}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-center capitalize">
                    {isAllPrint ? p.status : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ===================== KOORDINATOR / HEADER LABELS =====================
  const pageTitle = assignedBranch
    ? `Rekap Peserta — ${assignedBranch.name}`
    : !canViewFullRecaps
    ? allowedField === 'olahraga'
      ? 'Rekap Peserta Cabang Olahraga (Cabor)'
      : allowedField === 'seni'
      ? 'Rekap Peserta Cabang Seni (Casen)'
      : 'Rekap Peserta Per Cabor & Casen'
    : 'Pusat Rekapitulasi Peserta Porseni MI 2027';

  const pageSubtitle = assignedBranch
    ? `Akun Koordinator Cabang (${assignedBranch.field === 'olahraga' ? 'Cabor' : 'Casen'}). Anda dapat mengundi nomor tampil/tanding TM dan mencetak Roll Call cabang ini.`
    : !canViewFullRecaps
    ? allowedField === 'olahraga'
      ? 'Khusus bidang Olahraga (10 Cabor). Klik kartu cabor untuk menyaring peserta atau mencetak Roll Call.'
      : allowedField === 'seni'
      ? 'Khusus bidang Seni (9 Casen). Klik kartu casen untuk menyaring peserta atau mencetak Roll Call.'
      : 'Menampilkan rekap peserta per Cabang Olahraga (Cabor) dan Cabang Seni (Casen).'
    : 'Pantau rekap seluruh peserta, rekap per Cabang Olahraga (Cabor) & Seni (Casen), serta rekap per Lembaga MI se-Kecamatan Sukosewu.';

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher (Admin/Panitia see 3 recap modes; Coordinator sees Cabor/Casen only) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{pageTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{pageSubtitle}</p>
          </div>

          {canViewFullRecaps && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
              {(
                [
                  { id: 'all_participants', label: 'Rekap Seluruh Peserta' },
                  { id: 'cabor_casen', label: 'Rekap Per Cabor & Casen' },
                  { id: 'by_madrasah', label: 'Rekap Per Lembaga MI' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRecapMode(tab.id);
                    setBranchId('all');
                    setMadrasahFilter('all');
                    setStatusFilter('all');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    effectiveMode === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Summary Metric Strip for Admin/Panitia Global Recap */}
        {canViewFullRecaps && effectiveMode === 'all_participants' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-3 border-t border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">Total Peserta Aktif</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-0.5">
                {globalStats.totalActive}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Cabang Olahraga (Cabor)</div>
              <div className="text-xl font-bold font-mono-num text-emerald-700 mt-0.5">
                {globalStats.cabor}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Cabang Seni (Casen)</div>
              <div className="text-xl font-bold font-mono-num text-emerald-700 mt-0.5">
                {globalStats.casen}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Putra / Putri</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-0.5">
                {globalStats.putra} / {globalStats.putri}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Terverifikasi</div>
              <div className="text-xl font-bold font-mono-num text-emerald-700 mt-0.5">
                {globalStats.verified}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Lembaga MI Aktif</div>
              <div className="text-xl font-bold font-mono-num text-slate-900 mt-0.5">
                {globalStats.participatingMi} / {db.madrasahs.length}
              </div>
            </div>
          </div>
        )}

        {/* Branch Cards Grid for "Rekap Per Cabor & Casen" */}
        {effectiveMode === 'cabor_casen' && !allowedBranchId && (
          <div className="space-y-4 pt-2 border-t border-slate-100">
            {allowedField === 'all' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-600">
                  Filter Bidang Lomba:
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Semua (Cabor & Casen)' },
                      { id: 'olahraga', label: 'Cabor / Olahraga (10)' },
                      { id: 'seni', label: 'Casen / Seni (9)' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setFieldFilter(tab.id);
                        setBranchId('all');
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        effectiveFieldFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {branchSummary.map(({ branch, putra, putri, verified, total }) => {
                const active = branchId === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setBranchId(active ? 'all' : branch.id)}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-50 border-emerald-600'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {branch.shortName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {branch.field === 'olahraga' ? 'Cabor' : 'Casen'} · Verif {verified}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs font-mono-num">
                      <span className="text-slate-600">
                        Pa {putra} · Pi {branch.categories.includes('putri') ? putri : '—'}
                      </span>
                      <span className="font-bold text-emerald-700">{total}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ===================== TAB 3: REKAP PER LEMBAGA MI (ADMIN & PANITIA) ===================== */}
      {effectiveMode === 'by_madrasah' && canViewFullRecaps ? (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Rekapitulasi Peserta Per Lembaga MI ({madrasahRecapRows.length} Madrasah)
                </h3>
                <p className="text-xs text-slate-500">
                  Klik salah satu baris lembaga MI untuk melihat daftar peserta per Cabor dan Casen
                  atau mencetak rekap lembaga.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari nama MI atau NSM..."
                    value={miSearch}
                    onChange={(e) => setMiSearch(e.target.value)}
                    className="pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs w-60 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                {canDeleteParticipants && db.participants.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ mode: 'all' })}
                    className="px-3 py-2 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus Semua Data Siswa
                  </button>
                )}
              </div>
            </div>

            {recapFeedback && (
              <div
                className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                  recapFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{recapFeedback.text}</span>
              </div>
            )}

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-600">
                      <th className="py-3 px-3 w-12 text-center whitespace-nowrap">No</th>
                      <th className="py-3 px-3 w-32 whitespace-nowrap">NSM</th>
                      <th className="py-3 px-3 min-w-[220px]">Nama Lembaga MI</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">Cabor (Pa/Pi)</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">Casen (Pa/Pi)</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap w-24">Total Aktif</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap w-24">Terverifikasi</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap w-28">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {madrasahRecapRows.map((row, idx) => {
                      const isSelected = selectedMiDetail?.mi.id === row.mi.id;
                      return (
                        <tr
                          key={row.mi.id}
                          onClick={() => setSelectedMiId(row.mi.id)}
                          className={`align-middle cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-50/80'
                              : 'odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/30'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center text-xs font-mono-num text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-mono-num text-slate-600 whitespace-nowrap">
                            {row.mi.nsm || '-'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                              {row.mi.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Kepala: {row.mi.headmasterName}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center text-xs font-mono-num text-slate-700 whitespace-nowrap">
                            {row.totalCabor} ({row.caborPa}/{row.caborPi})
                          </td>
                          <td className="py-2.5 px-3 text-center text-xs font-mono-num text-slate-700 whitespace-nowrap">
                            {row.totalCasen} ({row.casenPa}/{row.casenPi})
                          </td>
                          <td className="py-2.5 px-3 text-center text-xs font-mono-num font-bold text-slate-900">
                            {row.total}
                          </td>
                          <td className="py-2.5 px-3 text-center text-xs font-mono-num font-semibold text-emerald-700">
                            {row.verified}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedMiId(row.mi.id);
                                setPrintMode({ type: 'madrasah', madrasahId: row.mi.id });
                              }}
                              className="px-2.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-medium text-slate-700 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Printer className="w-3 h-3" /> Cetak MI
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {selectedMiDetail && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Detail Peserta — {selectedMiDetail.mi.name}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5 font-mono-num">
                      NSM: {selectedMiDetail.mi.nsm || '-'} · NPSN: {selectedMiDetail.mi.npsn} ·
                      Cabor: {selectedMiDetail.totalCabor} · Casen: {selectedMiDetail.totalCasen} ·
                      Total Aktif: {selectedMiDetail.total}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canDeleteParticipants && selectedMiDetail.allParticipants.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          mode: 'madrasah',
                          madrasah: selectedMiDetail.mi,
                          count: selectedMiDetail.allParticipants.length,
                        })
                      }
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus Siswa MI Ini
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `rekap-lembaga-${selectedMiDetail.mi.nsm || selectedMiDetail.mi.id}.csv`,
                        selectedMiDetail.allParticipants
                      )
                    }
                    className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV MI
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPrintMode({ type: 'madrasah', madrasahId: selectedMiDetail.mi.id })
                    }
                    className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Cetak Rekap Lembaga
                  </button>
                </div>
              </div>

              {selectedMiDetail.allParticipants.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Lembaga ini belum mendaftarkan peserta pada Porseni MI 2027.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-600">
                          <th className="py-3 px-3 w-12 text-center whitespace-nowrap">No</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">No. BIB</th>
                          <th className="py-3 px-3 min-w-[180px]">Nama Peserta / Regu</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">NISN</th>
                          <th className="py-3 px-2.5 w-14 text-center whitespace-nowrap">Kls</th>
                          <th className="py-3 px-3 w-28 whitespace-nowrap">Tgl Lahir</th>
                          <th className="py-3 px-2.5 w-20 text-center whitespace-nowrap">Bidang</th>
                          <th className="py-3 px-3 min-w-[150px]">Cabang Lomba</th>
                          <th className="py-3 px-2.5 w-20 text-center whitespace-nowrap">Kat</th>
                          <th className="py-3 px-3 min-w-[140px]">Materi / Anggota</th>
                          <th className="py-3 px-3 w-32 text-center whitespace-nowrap">Status</th>
                          {canDeleteParticipants && (
                            <th className="py-3 px-3 w-16 text-center whitespace-nowrap">Aksi</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {selectedMiDetail.allParticipants
                          .slice()
                          .sort((a, b) => {
                            const fa = getBranchById(a.branchId)?.field ?? '';
                            const fb = getBranchById(b.branchId)?.field ?? '';
                            if (fa !== fb) return fa.localeCompare(fb);
                            return a.branchId.localeCompare(b.branchId);
                          })
                          .map((p, idx) => {
                            const branch = getBranchById(p.branchId);
                            const noteText =
                              p.selectedMaterial ??
                              (p.teamMembers && p.teamMembers.length > 0
                                ? `${p.teamMembers.length} anggota regu`
                                : '—');
                            return (
                              <tr
                                key={p.id}
                                className="align-middle odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/30 transition-colors"
                              >
                                <td className="py-2.5 px-3 text-center font-mono-num text-xs text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-xs font-semibold text-slate-700 whitespace-nowrap">
                                  {p.bibNumber}
                                </td>
                                <td className="py-2.5 px-3 font-semibold text-slate-900 text-xs sm:text-sm whitespace-nowrap">
                                  {p.fullName}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                                  {p.nisn || '-'}
                                </td>
                                <td className="py-2.5 px-2.5 text-center font-mono-num text-xs text-slate-700">
                                  {p.grade}
                                </td>
                                <td className="py-2.5 px-3 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                                  {p.birthDate}
                                </td>
                                <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                                      branch?.field === 'olahraga'
                                        ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    }`}
                                  >
                                    {branch?.field === 'olahraga' ? 'Cabor' : 'Casen'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-xs text-slate-800 whitespace-nowrap">
                                  {branch?.shortName ?? branch?.name}
                                </td>
                                <td className="py-2.5 px-2.5 text-center text-xs capitalize font-medium text-slate-700 whitespace-nowrap">
                                  {p.category}
                                </td>
                                <td
                                  className="py-2.5 px-3 text-xs text-slate-600 max-w-[200px] truncate"
                                  title={noteText}
                                >
                                  {noteText}
                                </td>
                                <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                  {canVerifyStatus ? (
                                    <select
                                      value={p.status}
                                      onChange={(e) =>
                                        handleStatusChange(
                                          p.id,
                                          e.target.value as
                                            | 'terdaftar'
                                            | 'terverifikasi'
                                            | 'diskualifikasi'
                                        )
                                      }
                                      className={`px-2 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                                        p.status === 'terverifikasi'
                                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                          : p.status === 'diskualifikasi'
                                          ? 'border-red-300 bg-red-50 text-red-700'
                                          : 'border-amber-300 bg-amber-50 text-amber-800'
                                      }`}
                                    >
                                      <option value="terdaftar">Terdaftar</option>
                                      <option value="terverifikasi">Terverifikasi</option>
                                      <option value="diskualifikasi">Diskualifikasi</option>
                                    </select>
                                  ) : (
                                    <span className="text-xs font-semibold capitalize text-slate-700">
                                      {p.status}
                                    </span>
                                  )}
                                </td>
                                {canDeleteParticipants && (
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => void onDeleteParticipant(p.id)}
                                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      title="Hapus peserta ini"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        /* ===================== TAB 1 & TAB 2: PARTICIPANT TABLE & FILTERS ===================== */
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama, BIB, NISN, atau MI..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs w-60 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {effectiveMode === 'all_participants' && allowedField === 'all' && (
                <select
                  value={effectiveFieldFilter}
                  onChange={(e) => {
                    setFieldFilter(e.target.value as 'all' | FieldType);
                    setBranchId('all');
                  }}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium text-slate-800"
                >
                  <option value="all">Semua Bidang (Cabor &amp; Casen)</option>
                  <option value="olahraga">Cabang Olahraga / Cabor (10)</option>
                  <option value="seni">Cabang Seni / Casen (9)</option>
                </select>
              )}

              {!allowedBranchId && (
                <select
                  value={effectiveBranchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium text-slate-800"
                >
                  <option value="all">
                    {effectiveFieldFilter === 'olahraga'
                      ? 'Semua Cabang Olahraga'
                      : effectiveFieldFilter === 'seni'
                      ? 'Semua Cabang Seni'
                      : 'Semua Cabang Lomba'}
                  </option>
                  {availableBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}

              {effectiveMode === 'all_participants' && canViewFullRecaps && (
                <>
                  <select
                    value={madrasahFilter}
                    onChange={(e) => setMadrasahFilter(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium text-slate-800 max-w-[220px]"
                  >
                    <option value="all">Semua Lembaga MI ({db.madrasahs.length})</option>
                    {db.madrasahs.map((mi) => (
                      <option key={mi.id} value={mi.id}>
                        {mi.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | Participant['status'])
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium text-slate-800"
                  >
                    <option value="all">Semua Status</option>
                    <option value="terverifikasi">Terverifikasi</option>
                    <option value="terdaftar">Terdaftar</option>
                    <option value="diskualifikasi">Diskualifikasi</option>
                  </select>
                </>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'putra', 'putri'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat === 'all' ? 'Pa & Pi' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {effectiveMode === 'cabor_casen' && effectiveBranchId !== 'all' && (
                <button
                  type="button"
                  onClick={handleRandomizeDrawNumbers}
                  className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Acak No. Undian TM
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `rekap-${effectiveMode}-${effectiveFieldFilter}-${effectiveBranchId}.csv`,
                    filteredParticipants
                  )
                }
                className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrintMode({
                    type: effectiveMode === 'all_participants' ? 'all' : 'roll_call',
                  })
                }
                className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />{' '}
                {effectiveMode === 'all_participants' ? 'Cetak Rekap Peserta' : 'Cetak Roll Call'}
              </button>
              {canDeleteParticipants && db.participants.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete({ mode: 'all' })}
                  className="px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus Semua Data Siswa
                </button>
              )}
            </div>
          </div>

          {recapFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                recapFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{recapFeedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div>
              Menampilkan{' '}
              <strong className="font-mono-num text-slate-800">{filteredParticipants.length}</strong>{' '}
              peserta/regu terdaftar
              {db.participants.length > 0 && filteredParticipants.length !== db.participants.length && (
                <span>
                  {' '}
                  dari total{' '}
                  <strong className="font-mono-num text-slate-700">
                    {db.participants.length}
                  </strong>{' '}
                  data
                </span>
              )}
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider font-semibold text-slate-600">
                    <th className="py-3 px-3 w-12 text-center whitespace-nowrap">No</th>
                    <th className="py-3 px-2.5 w-16 text-center whitespace-nowrap">Undian</th>
                    <th className="py-3 px-3 w-28 whitespace-nowrap">No. BIB</th>
                    <th className="py-3 px-3 min-w-[180px]">Nama Peserta / Regu</th>
                    <th className="py-3 px-3 w-28 whitespace-nowrap">NISN</th>
                    <th className="py-3 px-2.5 w-14 text-center whitespace-nowrap">Kls</th>
                    <th className="py-3 px-3 w-28 whitespace-nowrap">Tgl Lahir</th>
                    <th className="py-3 px-3 min-w-[190px]">Lembaga MI</th>
                    <th className="py-3 px-2.5 w-20 text-center whitespace-nowrap">Bidang</th>
                    <th className="py-3 px-3 min-w-[155px]">Cabang Lomba</th>
                    <th className="py-3 px-2.5 w-20 text-center whitespace-nowrap">Kat</th>
                    <th className="py-3 px-3 min-w-[140px]">Materi / Anggota</th>
                    <th className="py-3 px-3 w-32 text-center whitespace-nowrap">Status</th>
                    {canDeleteParticipants && (
                      <th className="py-3 px-3 w-16 text-center whitespace-nowrap">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredParticipants.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canDeleteParticipants ? 14 : 13}
                        className="py-12 text-center text-slate-500 text-sm"
                      >
                        {db.participants.length === 0
                          ? 'Belum ada data siswa/peserta terdaftar.'
                          : 'Tidak ada peserta sesuai filter yang dipilih.'}
                      </td>
                    </tr>
                  ) : (
                    filteredParticipants.map((p, idx) => {
                      const branch = getBranchById(p.branchId);
                      const mi = madrasahMap.get(p.madrasahId);
                      const noteText =
                        p.selectedMaterial ??
                        (p.teamMembers && p.teamMembers.length > 0
                          ? `${p.teamMembers.length} anggota regu`
                          : '—');
                      return (
                        <tr
                          key={p.id}
                          className="align-middle odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/30 transition-colors"
                        >
                          <td className="py-2.5 px-3 text-center font-mono-num text-xs text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono-num text-xs font-bold text-slate-700">
                            {p.drawNumber ? String(p.drawNumber).padStart(2, '0') : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {p.bibNumber}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 text-xs sm:text-sm whitespace-nowrap">
                            {p.fullName}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                            {p.nisn || '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono-num text-xs text-slate-700">
                            {p.grade}
                          </td>
                          <td className="py-2.5 px-3 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                            {p.birthDate}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                            {mi?.name ?? '-'}
                          </td>
                          <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                                branch?.field === 'olahraga'
                                  ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {branch?.field === 'olahraga' ? 'Cabor' : 'Casen'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-800 whitespace-nowrap">
                            {branch?.shortName ?? branch?.name}
                          </td>
                          <td className="py-2.5 px-2.5 text-center text-xs capitalize font-medium text-slate-700 whitespace-nowrap">
                            {p.category}
                          </td>
                          <td
                            className="py-2.5 px-3 text-xs text-slate-600 max-w-[200px] truncate"
                            title={noteText}
                          >
                            {noteText}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {canVerifyStatus ? (
                              <select
                                value={p.status}
                                onChange={(e) =>
                                  handleStatusChange(
                                    p.id,
                                    e.target.value as
                                      | 'terdaftar'
                                      | 'terverifikasi'
                                      | 'diskualifikasi'
                                  )
                                }
                                className={`px-2 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                                  p.status === 'terverifikasi'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : p.status === 'diskualifikasi'
                                    ? 'border-red-300 bg-red-50 text-red-700'
                                    : 'border-amber-300 bg-amber-50 text-amber-800'
                                }`}
                              >
                                <option value="terdaftar">Terdaftar</option>
                                <option value="terverifikasi">Terverifikasi</option>
                                <option value="diskualifikasi">Diskualifikasi</option>
                              </select>
                            ) : (
                              <span
                                className={`text-xs font-semibold ${
                                  p.status === 'terverifikasi'
                                    ? 'text-emerald-700'
                                    : p.status === 'diskualifikasi'
                                    ? 'text-red-600'
                                    : 'text-amber-700'
                                }`}
                              >
                                {p.status === 'terverifikasi'
                                  ? 'Terverifikasi'
                                  : p.status === 'diskualifikasi'
                                  ? 'Diskualifikasi'
                                  : 'Terdaftar'}
                              </span>
                            )}
                          </td>
                          {canDeleteParticipants && (
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => void onDeleteParticipant(p.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                title="Hapus peserta ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal Konfirmasi Hapus Semua Data Siswa */}
      {canDeleteParticipants && confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {confirmDelete.mode === 'all'
                    ? 'Hapus Semua Data Siswa?'
                    : `Hapus Semua Siswa ${confirmDelete.madrasah.name}?`}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmDelete.mode === 'all' ? (
                    <>
                      Seluruh <strong>{db.participants.length}</strong> data siswa/peserta dari semua
                      lembaga beserta nilai juri, pertandingan, dan hasil kejuaraan akan dihapus
                      permanen. Data 17 Lembaga MI dan akun pengguna tetap tersimpan.
                    </>
                  ) : (
                    <>
                      Seluruh <strong>{confirmDelete.count}</strong> data siswa/peserta dari{' '}
                      <strong>{confirmDelete.madrasah.name}</strong> beserta nilai dan skor terkait
                      akan dihapus permanen.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAll}
                onClick={async () => {
                  setDeletingAll(true);
                  setRecapFeedback(null);
                  const targetMiId =
                    confirmDelete.mode === 'madrasah' ? confirmDelete.madrasah.id : undefined;
                  const err = await onDeleteAllParticipants(targetMiId);
                  setDeletingAll(false);
                  if (err) {
                    setRecapFeedback({ type: 'err', text: err });
                  } else {
                    setRecapFeedback({
                      type: 'ok',
                      text:
                        confirmDelete.mode === 'all'
                          ? 'Seluruh data siswa berhasil dihapus.'
                          : `Seluruh data siswa ${confirmDelete.madrasah.name} berhasil dihapus.`,
                    });
                  }
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-slate-400 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {deletingAll ? 'Menghapus...' : 'Ya, Hapus Semua'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
