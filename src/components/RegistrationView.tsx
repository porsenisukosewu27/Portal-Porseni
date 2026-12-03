import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  School,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  PORSENI_EVENT_INFO,
  PORSENI_LOGO_URL,
  getBranchById,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type {
  CategoryGender,
  FieldType,
  Madrasah,
  Participant,
  PorseniDatabase,
  UserAccount,
} from '../types.ts';
import {
  downloadCollectiveExcelTemplate,
  parseCollectiveExcelFile,
  type ExcelParseSummary,
} from '../utils/excelRegistration.ts';
import { canDeleteParticipant } from '../utils/roles.ts';
import { validateJuknisEntry } from '../utils/scoring.ts';

export interface BatchParticipantEntry {
  branchId: string;
  category: CategoryGender;
  fullName: string;
  nisn: string;
  birthPlace: string;
  birthDate: string;
  grade: number;
  selectedMaterial?: string;
  teamMembers?: string[];
}

interface RegistrationViewProps {
  db: PorseniDatabase;
  currentUser: UserAccount;
  onBatchRegister: (madrasahId: string, entries: BatchParticipantEntry[]) => Promise<string | null>;
  onUpdateParticipant: (participantId: string, patch: Partial<Participant>) => Promise<void>;
  onDeleteParticipant: (participantId: string) => Promise<void>;
  onDeleteAllParticipants: (madrasahId?: string) => Promise<string | null>;
  onCreateMadrasah: (data: Omit<Madrasah, 'id'>) => Promise<string | null>;
  onUpdateMadrasah: (id: string, patch: Partial<Madrasah>) => Promise<void>;
}

interface SimpleSlotDraft {
  tempId: string;
  fullName: string;
  nisn: string;
  birthPlace: string;
  birthDate: string;
  grade: number;
  selectedMaterial: string;
  teamMembersText: string;
}

function createEmptySlot(branchId: string): SimpleSlotDraft {
  const b = getBranchById(branchId);
  return {
    tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fullName: '',
    nisn: '',
    birthPlace: 'Bojonegoro',
    birthDate: '2015-06-15',
    grade: 5,
    selectedMaterial: b?.materials?.[0] ?? '',
    teamMembersText: '',
  };
}

export default function RegistrationView({
  db,
  currentUser,
  onBatchRegister,
  onUpdateParticipant,
  onDeleteParticipant,
  onDeleteAllParticipants,
  onCreateMadrasah,
  onUpdateMadrasah,
}: RegistrationViewProps) {
  const isLembaga = currentUser.role === 'lembaga';
  const canDeleteParticipants = canDeleteParticipant(currentUser.role);
  const lockedMiId = isLembaga ? currentUser.madrasahId : undefined;
  const [selectedMiId, setSelectedMiId] = useState<string>(
    lockedMiId ?? db.madrasahs[0]?.id ?? ''
  );

  // Simple Branch-First Selection
  const [selectedField, setSelectedField] = useState<FieldType>('olahraga');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('lari');
  const [selectedCategory, setSelectedCategory] = useState<CategoryGender>('putra');
  const [slots, setSlots] = useState<SimpleSlotDraft[]>(() => [createEmptySlot('lari')]);
  const [docsConfirmed, setDocsConfirmed] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Registered List Filters
  const [listFieldFilter, setListFieldFilter] = useState<'all' | FieldType>('all');
  const [listSearch, setListSearch] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showAddMiModal, setShowAddMiModal] = useState(false);
  const [editingMi, setEditingMi] = useState<Madrasah | null>(null);
  const [newMiForm, setNewMiForm] = useState<Omit<Madrasah, 'id'>>({
    nsm: '',
    name: '',
    npsn: '',
    address: 'Kec. Sukosewu, Kab. Bojonegoro',
    headmasterName: '',
    headmasterNip: '',
    sportOfficialName: '',
    sportOfficialPhone: '',
    artOfficialName: '',
    artOfficialPhone: '',
  });
  const [printContingentMode, setPrintContingentMode] = useState(false);
  const [confirmDeleteAllMi, setConfirmDeleteAllMi] = useState(false);
  const [deletingAllMi, setDeletingAllMi] = useState(false);

  // Collective Excel Import State
  const [inputMode, setInputMode] = useState<'manual' | 'excel'>('manual');
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelSummary, setExcelSummary] = useState<ExcelParseSummary | null>(null);
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelPreviewFilter, setExcelPreviewFilter] = useState<'all' | 'valid' | 'invalid'>('all');
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const activeMiId = lockedMiId ?? selectedMiId;
  const selectedMi = useMemo(
    () => db.madrasahs.find((m) => m.id === activeMiId) ?? db.madrasahs[0],
    [db.madrasahs, activeMiId]
  );

  const branchesInField = useMemo(
    () => COMPETITION_BRANCHES.filter((b) => b.field === selectedField),
    [selectedField]
  );

  const activeBranch = useMemo(
    () => getBranchById(selectedBranchId) ?? branchesInField[0],
    [selectedBranchId, branchesInField]
  );

  useEffect(() => {
    if (!activeBranch) return;
    if (!activeBranch.categories.includes(selectedCategory)) {
      setSelectedCategory(activeBranch.categories[0]);
    }
    setSlots((prev) =>
      prev.map((s) => ({
        ...s,
        selectedMaterial: activeBranch.materials?.[0] ?? '',
      }))
    );
  }, [activeBranch?.id]);

  const miParticipants = useMemo(
    () => db.participants.filter((p) => p.madrasahId === selectedMi?.id),
    [db.participants, selectedMi?.id]
  );

  const activeSlotStats = useMemo(() => {
    if (!activeBranch || !selectedMi) {
      return { putraCount: 0, putriCount: 0, currentCount: 0, maxQuota: 3, remaining: 3 };
    }
    const activeList = miParticipants.filter(
      (p) => p.branchId === activeBranch.id && p.status !== 'diskualifikasi'
    );
    const putraCount = activeList.filter((p) => p.category === 'putra').length;
    const putriCount = activeList.filter((p) => p.category === 'putri').length;
    const currentCount = selectedCategory === 'putra' ? putraCount : putriCount;
    const maxQuota = activeBranch.maxPerSchool;
    const remaining = Math.max(0, maxQuota - currentCount);
    return { putraCount, putriCount, currentCount, maxQuota, remaining };
  }, [miParticipants, activeBranch, selectedMi, selectedCategory]);

  // Trim draft slots automatically if remaining quota shrinks below current slot count
  useEffect(() => {
    if (activeSlotStats.remaining === 0) return;
    setSlots((prev) => {
      if (prev.length > activeSlotStats.remaining) {
        return prev.slice(0, activeSlotStats.remaining);
      }
      if (prev.length === 0) {
        return [createEmptySlot(activeBranch?.id ?? 'lari')];
      }
      return prev;
    });
  }, [activeSlotStats.remaining, activeBranch?.id]);

  const filteredMiParticipants = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return miParticipants.filter((p) => {
      const b = getBranchById(p.branchId);
      if (listFieldFilter !== 'all' && b?.field !== listFieldFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.bibNumber.toLowerCase().includes(q) ||
        p.nisn.toLowerCase().includes(q) ||
        (b?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [miParticipants, listFieldFilter, listSearch]);

  useEffect(() => {
    if (!excelFile || !selectedMi?.id) return;
    let active = true;
    setExcelParsing(true);
    void parseCollectiveExcelFile(excelFile, db.participants, selectedMi.id).then((summary) => {
      if (active) {
        setExcelSummary(summary);
        setExcelParsing(false);
      }
    });
    return () => {
      active = false;
    };
  }, [excelFile, selectedMi?.id, db.participants]);

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    setFeedback(null);
    try {
      await downloadCollectiveExcelTemplate(selectedMi?.name);
    } catch {
      setFeedback({ type: 'err', text: 'Gagal membuat file template Excel.' });
    } finally {
      setDownloadingTemplate(false);
    }
  }

  async function handleExcelFileSelected(file: File | null) {
    if (!file || !selectedMi?.id) return;
    setFeedback(null);
    setExcelFile(file);
    setExcelPreviewFilter('all');
    setExcelParsing(true);
    try {
      const summary = await parseCollectiveExcelFile(file, db.participants, selectedMi.id);
      setExcelSummary(summary);
    } finally {
      setExcelParsing(false);
    }
  }

  function clearExcelSelection() {
    setExcelFile(null);
    setExcelSummary(null);
    setExcelPreviewFilter('all');
    if (excelInputRef.current) {
      excelInputRef.current.value = '';
    }
  }

  async function handleImportExcelSubmit() {
    if (!selectedMi || !excelSummary) return;
    setFeedback(null);

    if (!docsConfirmed) {
      setFeedback({
        type: 'err',
        text: 'Centang pernyataan kelengkapan berkas Juknis (Akte, NISN, dan Surat Aktif Kepala MI) sebelum mengimpor peserta.',
      });
      return;
    }

    const validEntries = excelSummary.rows
      .filter((r) => r.valid && r.entry)
      .map((r) => r.entry!);

    if (validEntries.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Tidak ada baris peserta valid yang siap diimpor. Perbaiki data pada file Excel Anda.',
      });
      return;
    }

    setImportingExcel(true);
    try {
      const serverErr = await onBatchRegister(selectedMi.id, validEntries);
      if (serverErr) {
        setFeedback({ type: 'err', text: serverErr });
        return;
      }
      clearExcelSelection();
      setFeedback({
        type: 'ok',
        text: `${validEntries.length} peserta dari file Excel berhasil didaftarkan ke ${selectedMi.name}.`,
      });
    } finally {
      setImportingExcel(false);
    }
  }

  function handleFieldChange(field: FieldType) {
    setSelectedField(field);
    const first = COMPETITION_BRANCHES.find((b) => b.field === field);
    if (first) {
      setSelectedBranchId(first.id);
      if (!first.categories.includes(selectedCategory)) {
        setSelectedCategory(first.categories[0]);
      }
      setSlots([createEmptySlot(first.id)]);
    }
    setFeedback(null);
  }

  function handleAddSlot(targetTotal?: number) {
    if (!activeBranch) return;
    const maxAllowed = activeSlotStats.remaining;
    if (maxAllowed <= 0) return;
    setSlots((prev) => {
      const next = [...prev];
      const desired = targetTotal ? Math.min(targetTotal, maxAllowed) : Math.min(prev.length + 1, maxAllowed);
      while (next.length < desired) {
        next.push(createEmptySlot(activeBranch.id));
      }
      return next;
    });
  }

  function handleUpdateSlot(tempId: string, patch: Partial<SimpleSlotDraft>) {
    setSlots((prev) => prev.map((s) => (s.tempId === tempId ? { ...s, ...patch } : s)));
  }

  function handleRemoveSlot(tempId: string) {
    setSlots((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.tempId !== tempId)));
  }

  async function handleSubmitBatch() {
    if (!selectedMi || !activeBranch) return;
    setFeedback(null);

    if (activeSlotStats.remaining <= 0) {
      setFeedback({
        type: 'err',
        text: `Kuota ${activeBranch.shortName} (${selectedCategory === 'putra' ? 'Putra' : 'Putri'}) sudah penuh (${activeSlotStats.maxQuota}/${activeSlotStats.maxQuota}).`,
      });
      return;
    }

    const filledSlots = slots.filter((s) => s.fullName.trim() !== '');
    if (filledSlots.length === 0) {
      setFeedback({
        type: 'err',
        text:
          activeBranch.type === 'beregu'
            ? 'Isi minimal 1 nama regu terlebih dahulu.'
            : 'Isi minimal 1 nama lengkap peserta terlebih dahulu.',
      });
      return;
    }

    if (!docsConfirmed) {
      setFeedback({
        type: 'err',
        text: 'Centang pernyataan kelengkapan berkas Juknis (Akte, NISN, dan Surat Aktif Kepala MI) sebelum mendaftar.',
      });
      return;
    }

    if (filledSlots.length > activeSlotStats.remaining) {
      setFeedback({
        type: 'err',
        text: `Sisa kuota ${activeBranch.shortName} ${
          selectedCategory === 'putra' ? 'Putra' : 'Putri'
        } hanya ${activeSlotStats.remaining} peserta.`,
      });
      return;
    }

    const entries: BatchParticipantEntry[] = [];
    const seenNames = new Set<string>();

    for (let i = 0; i < filledSlots.length; i++) {
      const s = filledSlots[i];
      const teamMembers =
        activeBranch.type === 'beregu' && s.teamMembersText.trim()
          ? s.teamMembersText
              .split(',')
              .map((m) => m.trim())
              .filter(Boolean)
          : undefined;

      const check = validateJuknisEntry({
        branchId: activeBranch.id,
        category: selectedCategory,
        fullName: s.fullName,
        nisn: s.nisn,
        birthPlace: s.birthPlace,
        birthDate: s.birthDate,
        grade: Number(s.grade),
        teamMembers,
      });

      if (!check.valid) {
        setFeedback({
          type: 'err',
          text: `Peserta #${i + 1} (${s.fullName}): ${check.reasons[0]}`,
        });
        return;
      }

      const norm = s.fullName.trim().toLowerCase();
      if (seenNames.has(norm)) {
        setFeedback({
          type: 'err',
          text: `Nama "${s.fullName}" tercatat ganda pada daftar pengiriman ini.`,
        });
        return;
      }
      seenNames.add(norm);

      entries.push({
        branchId: activeBranch.id,
        category: selectedCategory,
        fullName: s.fullName.trim(),
        nisn: s.nisn.trim() || '-',
        birthPlace: s.birthPlace.trim() || 'Bojonegoro',
        birthDate: s.birthDate,
        grade: Number(s.grade),
        teamMembers,
        selectedMaterial: activeBranch.materials ? s.selectedMaterial : undefined,
      });
    }

    setSubmitting(true);
    try {
      const serverErr = await onBatchRegister(selectedMi.id, entries);
      if (serverErr) {
        setFeedback({ type: 'err', text: serverErr });
        return;
      }
      setSlots([createEmptySlot(activeBranch.id)]);
      setFeedback({
        type: 'ok',
        text: `${entries.length} peserta cabang ${activeBranch.shortName} (${
          selectedCategory === 'putra' ? 'Putra' : 'Putri'
        }) dari ${selectedMi.name} berhasil didaftarkan.`,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveMi(e: React.FormEvent) {
    e.preventDefault();
    if (!newMiForm.name.trim()) return;
    if (editingMi) {
      await onUpdateMadrasah(editingMi.id, newMiForm);
      setEditingMi(null);
      setShowAddMiModal(false);
    } else {
      const createdId = await onCreateMadrasah(newMiForm);
      if (createdId) setSelectedMiId(createdId);
      setShowAddMiModal(false);
    }
  }

  function openNewMiModal() {
    setEditingMi(null);
    setNewMiForm({
      nsm: '',
      name: '',
      npsn: '',
      address: 'Kec. Sukosewu, Kab. Bojonegoro',
      headmasterName: '',
      headmasterNip: '',
      sportOfficialName: '',
      sportOfficialPhone: '',
      artOfficialName: '',
      artOfficialPhone: '',
    });
    setShowAddMiModal(true);
  }

  function openEditMiModal(mi: Madrasah) {
    setEditingMi(mi);
    setNewMiForm({
      nsm: mi.nsm ?? '',
      name: mi.name,
      npsn: mi.npsn,
      address: mi.address,
      headmasterName: mi.headmasterName,
      headmasterNip: mi.headmasterNip ?? '',
      sportOfficialName: mi.sportOfficialName,
      sportOfficialPhone: mi.sportOfficialPhone,
      artOfficialName: mi.artOfficialName,
      artOfficialPhone: mi.artOfficialPhone,
    });
    setShowAddMiModal(true);
  }

  function toggleDoc(participantId: string, docKey: 'akte' | 'nisnCard' | 'suratAktif') {
    const p = db.participants.find((item) => item.id === participantId);
    if (!p) return;
    const verifiedDocs = { ...p.verifiedDocs, [docKey]: !p.verifiedDocs[docKey] };
    const allDone = verifiedDocs.akte && verifiedDocs.nisnCard && verifiedDocs.suratAktif;
    if (isLembaga) {
      void onUpdateParticipant(participantId, { verifiedDocs });
      return;
    }
    const nextStatus: Participant['status'] =
      p.status === 'diskualifikasi'
        ? 'diskualifikasi'
        : allDone
        ? 'terverifikasi'
        : 'terdaftar';
    void onUpdateParticipant(participantId, { verifiedDocs, status: nextStatus });
  }

  if (printContingentMode && selectedMi) {
    const activeMiParticipants = miParticipants.filter((p) => p.status !== 'diskualifikasi');
    const caborBranches = COMPETITION_BRANCHES.filter((b) => b.field === 'olahraga');
    const casenBranches = COMPETITION_BRANCHES.filter((b) => b.field === 'seni');

    const caborRows = caborBranches.map((b) => {
      const list = activeMiParticipants.filter((p) => p.branchId === b.id);
      const pa = list.filter((p) => p.category === 'putra').length;
      const pi = list.filter((p) => p.category === 'putri').length;
      return { branch: b, pa, pi, total: pa + pi, list };
    });

    const casenRows = casenBranches.map((b) => {
      const list = activeMiParticipants.filter((p) => p.branchId === b.id);
      const pa = list.filter((p) => p.category === 'putra').length;
      const pi = list.filter((p) => p.category === 'putri').length;
      return { branch: b, pa, pi, total: pa + pi, list };
    });

    const caborTotalPa = caborRows.reduce((s, r) => s + r.pa, 0);
    const caborTotalPi = caborRows.reduce((s, r) => s + r.pi, 0);
    const casenTotalPa = casenRows.reduce((s, r) => s + r.pa, 0);
    const casenTotalPi = casenRows.reduce((s, r) => s + r.pi, 0);
    const activeCaborGroups = caborRows.filter((r) => r.list.length > 0);
    const activeCasenGroups = casenRows.filter((r) => r.list.length > 0);
    const proofCode = `REG-MI/${selectedMi.nsm || selectedMi.npsn}/2027`;
    const printDate = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    return (
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-sm font-medium text-slate-700">
            Pratinjau Bukti Pendaftaran Kolektif: <strong>{selectedMi.name}</strong>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak Bukti / Simpan PDF
            </button>
            <button
              type="button"
              onClick={() => setPrintContingentMode(false)}
              className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-8 rounded-xl print:border-0 print:p-0 space-y-6">
          {/* Kop Resmi Bukti Pendaftaran Kolektif */}
          <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
            <img src={PORSENI_LOGO_URL} alt="Logo Porseni" className="w-16 h-16 object-contain" />
            <div className="flex-1 text-center">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Panitia Porseni MI Kecamatan Sukosewu Tahun 2027
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                BUKTI PENDAFTARAN KOLEKTIF KONTINGEN MADRASAH
              </h2>
              <div className="text-sm font-bold text-emerald-800">{selectedMi.name}</div>
            </div>
            <div className="text-right text-xs font-mono-num text-slate-600 shrink-0">
              <div className="font-bold text-slate-900">{proofCode}</div>
              <div>Cetak: {printDate}</div>
            </div>
          </div>

          {/* Identitas Kontingen */}
          <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 text-xs border border-slate-300 rounded-lg p-3.5 bg-slate-50/50">
            <div className="space-y-1">
              <div>
                <span className="text-slate-500">NSM / NPSN:</span>{' '}
                <strong className="font-mono-num">
                  {selectedMi.nsm || '-'} / {selectedMi.npsn}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Alamat Madrasah:</span> {selectedMi.address}
              </div>
              <div>
                <span className="text-slate-500">Kepala Madrasah:</span>{' '}
                <strong>{selectedMi.headmasterName}</strong>
              </div>
            </div>
            <div className="space-y-1">
              <div>
                <span className="text-slate-500">Official Olahraga:</span>{' '}
                {selectedMi.sportOfficialName} ({selectedMi.sportOfficialPhone})
              </div>
              <div>
                <span className="text-slate-500">Official Seni:</span> {selectedMi.artOfficialName}{' '}
                ({selectedMi.artOfficialPhone})
              </div>
              <div>
                <span className="text-slate-500">Rekap Kontingen Aktif:</span>{' '}
                <strong className="font-mono-num">
                  Cabor {caborTotalPa + caborTotalPi} · Casen {casenTotalPa + casenTotalPi} · Total{' '}
                  {activeMiParticipants.length} peserta/regu
                </strong>
              </div>
            </div>
          </div>

          {/* Bagian A: Rekapitulasi Jumlah Peserta Per Cabor & Casen */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              A. Rekapitulasi Jumlah Peserta Per Cabor &amp; Casen
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4">
              {/* Tabel Cabor */}
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2 py-1 text-center w-8">No</th>
                    <th className="border border-slate-400 px-2 py-1 text-left">
                      Cabang Olahraga (Cabor)
                    </th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-10">Pa</th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-10">Pi</th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-12">Jml</th>
                  </tr>
                </thead>
                <tbody>
                  {caborRows.map((row, idx) => (
                    <tr key={row.branch.id}>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-400 px-2 py-1">{row.branch.shortName}</td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {row.pa}
                      </td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {row.branch.categories.includes('putri') ? row.pi : '—'}
                      </td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num font-bold">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={2} className="border border-slate-400 px-2 py-1 text-right">
                      Subtotal Cabor
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {caborTotalPa}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {caborTotalPi}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {caborTotalPa + caborTotalPi}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Tabel Casen */}
              <table className="w-full border-collapse border border-slate-400 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-400 px-2 py-1 text-center w-8">No</th>
                    <th className="border border-slate-400 px-2 py-1 text-left">
                      Cabang Seni (Casen)
                    </th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-10">Pa</th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-10">Pi</th>
                    <th className="border border-slate-400 px-2 py-1 text-center w-12">Jml</th>
                  </tr>
                </thead>
                <tbody>
                  {casenRows.map((row, idx) => (
                    <tr key={row.branch.id}>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-400 px-2 py-1">{row.branch.shortName}</td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {row.pa}
                      </td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                        {row.pi}
                      </td>
                      <td className="border border-slate-400 px-2 py-1 text-center font-mono-num font-bold">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={2} className="border border-slate-400 px-2 py-1 text-right">
                      Subtotal Casen
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {casenTotalPa}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {casenTotalPi}
                    </td>
                    <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                      {casenTotalPa + casenTotalPi}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Bagian B: Daftar Rinci Peserta Per Cabor & Casen */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              B. Daftar Rinci Peserta Per Cabor &amp; Casen
            </h3>

            {activeMiParticipants.length === 0 ? (
              <div className="p-4 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                Belum ada peserta aktif yang didaftarkan oleh {selectedMi.name}.
              </div>
            ) : (
              <>
                {activeCaborGroups.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-emerald-800 border-b border-slate-300 pb-1">
                      I. CABANG OLAHRAGA (CABOR) — {caborTotalPa + caborTotalPi} Peserta/Regu
                    </div>
                    {activeCaborGroups.map(({ branch, pa, pi, list }) => (
                      <div key={branch.id} className="space-y-1">
                        <div className="text-xs font-semibold text-slate-800 flex items-center justify-between">
                          <span>{branch.name}</span>
                          <span className="font-mono-num text-slate-600">
                            Pa: {pa} · Pi: {branch.categories.includes('putri') ? pi : '—'} · Total:{' '}
                            {list.length}
                          </span>
                        </div>
                        <table className="w-full border-collapse border border-slate-400 text-xs">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="border border-slate-400 px-2 py-1 text-center w-8">No</th>
                              <th className="border border-slate-400 px-2 py-1 text-left w-24">No. BIB</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">
                                Nama Peserta / Regu
                              </th>
                              <th className="border border-slate-400 px-2 py-1 text-center w-14">Kat</th>
                              <th className="border border-slate-400 px-2 py-1 text-left w-24">NISN</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">TTL</th>
                              <th className="border border-slate-400 px-2 py-1 text-center w-10">Kls</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">Keterangan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((p, idx) => (
                              <tr key={p.id}>
                                <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                                  {idx + 1}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-mono-num">
                                  {p.bibNumber}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-medium">
                                  {p.fullName}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 text-center capitalize">
                                  {p.category}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-mono-num">
                                  {p.nisn}
                                </td>
                                <td className="border border-slate-400 px-2 py-1">
                                  {p.birthPlace}, {p.birthDate}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                                  {p.grade}
                                </td>
                                <td className="border border-slate-400 px-2 py-1">
                                  {p.teamMembers && p.teamMembers.length > 0
                                    ? `Anggota: ${p.teamMembers.join(', ')}`
                                    : p.status === 'terverifikasi'
                                    ? 'Terverifikasi'
                                    : 'Terdaftar'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}

                {activeCasenGroups.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="text-xs font-bold text-emerald-800 border-b border-slate-300 pb-1">
                      II. CABANG SENI (CASEN) — {casenTotalPa + casenTotalPi} Peserta
                    </div>
                    {activeCasenGroups.map(({ branch, pa, pi, list }) => (
                      <div key={branch.id} className="space-y-1">
                        <div className="text-xs font-semibold text-slate-800 flex items-center justify-between">
                          <span>{branch.name}</span>
                          <span className="font-mono-num text-slate-600">
                            Pa: {pa} · Pi: {pi} · Total: {list.length}
                          </span>
                        </div>
                        <table className="w-full border-collapse border border-slate-400 text-xs">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="border border-slate-400 px-2 py-1 text-center w-8">No</th>
                              <th className="border border-slate-400 px-2 py-1 text-left w-24">No. BIB</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">
                                Nama Peserta
                              </th>
                              <th className="border border-slate-400 px-2 py-1 text-center w-14">Kat</th>
                              <th className="border border-slate-400 px-2 py-1 text-left w-24">NISN</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">TTL</th>
                              <th className="border border-slate-400 px-2 py-1 text-center w-10">Kls</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">
                                Pilihan Materi / Lagu / Puisi
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((p, idx) => (
                              <tr key={p.id}>
                                <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                                  {idx + 1}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-mono-num">
                                  {p.bibNumber}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-medium">
                                  {p.fullName}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 text-center capitalize">
                                  {p.category}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 font-mono-num">
                                  {p.nisn}
                                </td>
                                <td className="border border-slate-400 px-2 py-1">
                                  {p.birthPlace}, {p.birthDate}
                                </td>
                                <td className="border border-slate-400 px-2 py-1 text-center font-mono-num">
                                  {p.grade}
                                </td>
                                <td className="border border-slate-400 px-2 py-1">
                                  {p.selectedMaterial || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-8 grid grid-cols-3 gap-6 text-xs pt-2">
            <div className="text-center">
              <div>Mengetahui,</div>
              <div className="font-semibold">Kepala {selectedMi.name}</div>
              <div className="h-16" />
              <div className="font-bold underline">{selectedMi.headmasterName}</div>
            </div>
            <div className="text-center">
              <div>Sukosewu, Januari 2027</div>
              <div className="font-semibold">Ketua Kontingen / Official</div>
              <div className="h-16" />
              <div className="font-bold underline">{selectedMi.sportOfficialName}</div>
            </div>
            <div className="text-center">
              <div>Verifikator Pendaftaran,</div>
              <div className="font-semibold">Panitia Porseni MI Sukosewu</div>
              <div className="h-16" />
              <div className="font-bold underline">________________________</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Identitas Lembaga MI */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Pendaftaran Peserta Kolektif Per Lembaga MI
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Maksimal 3 peserta Putra &amp; 3 peserta Putri per cabang · Maksimal Kelas{' '}
              {PORSENI_EVENT_INFO.maxGradeAllowed} TA {PORSENI_EVENT_INFO.academicYear} · Kelahiran
              minimal 1 Juli 2014 (maks. 13 tahun per 1 Juli 2027).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isLembaga && (
              <button
                type="button"
                onClick={openNewMiModal}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <School className="w-3.5 h-3.5" /> Tambah Lembaga MI
              </button>
            )}
            {selectedMi && (
              <button
                type="button"
                onClick={() => setPrintContingentMode(true)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak Bukti Pendaftaran Kolektif
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isLembaga ? 'Lembaga Madrasah Ibtidaiyah Anda' : 'Pilih Lembaga MI'}
            </label>
            <select
              disabled={isLembaga}
              value={selectedMi?.id ?? ''}
              onChange={(e) => {
                setSelectedMiId(e.target.value);
                setFeedback(null);
              }}
              className="w-full px-3 py-2 bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {db.madrasahs.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.nsm ? `(NSM: ${m.nsm})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedMi && (
            <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 lg:pl-4 lg:border-l lg:border-slate-100">
              <div className="space-y-0.5">
                <div className="font-mono-num text-slate-500">
                  NSM: {selectedMi.nsm || '-'} · NPSN: {selectedMi.npsn}
                </div>
                <div>
                  Kepala MI: <strong className="text-slate-900">{selectedMi.headmasterName}</strong>
                </div>
                <div>
                  Official: {selectedMi.sportOfficialName} · {selectedMi.artOfficialName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => openEditMiModal(selectedMi)}
                className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                Edit Profil &amp; Official
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 2. Form Pendaftaran Kolektif Format Simpel + Import Excel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Formulir Pendaftaran Kolektif — {selectedMi?.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Input manual per cabang atau impor sekaligus seluruh 10 Cabor &amp; 9 Casen dalam satu
              file Excel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  setInputMode('manual');
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  inputMode === 'manual'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Input Form Per Cabang
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputMode('excel');
                  setFeedback(null);
                }}
                className={`px-3 py-1.5 font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  inputMode === 'excel'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Import Excel (Semua Cabor &amp; Casen)
              </button>
            </div>
            <button
              type="button"
              disabled={downloadingTemplate}
              onClick={() => void handleDownloadTemplate()}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              {downloadingTemplate ? 'Menyiapkan...' : 'Unduh Template Excel (.xlsx)'}
            </button>
          </div>
        </div>

        {inputMode === 'excel' ? (
          <div className="space-y-5">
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-5 space-y-3 text-xs text-slate-600 border border-slate-200 rounded-lg p-4 bg-slate-50/50 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-sm font-bold text-slate-900">
                    Langkah 1 · Unduh Template Satu File
                  </div>
                  <p className="leading-relaxed">
                    Satu file Excel sudah mencakup daftar slot lengkap untuk seluruh{' '}
                    <strong className="text-slate-800">10 Cabor</strong> dan{' '}
                    <strong className="text-slate-800">9 Casen</strong> (Putra &amp; Putri,
                    masing-masing maks. 3 slot) beserta sheet panduan pilihan materi.
                  </p>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    <li>Cukup isi baris cabang yang diikuti; biarkan baris lain kosong.</li>
                    <li>
                      Tanggal lahir format <span className="font-mono-num">YYYY-MM-DD</span> (min.{' '}
                      <span className="font-mono-num">2014-07-01</span>), Kelas maks.{' '}
                      <span className="font-mono-num">5</span>.
                    </li>
                    <li>
                      Cabang Seni bermateri bisa diisi angka pilihan{' '}
                      <span className="font-mono-num">(1, 2, 3...)</span> atau salin teks materi.
                    </li>
                  </ul>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={downloadingTemplate}
                    onClick={() => void handleDownloadTemplate()}
                    className="w-full min-h-[40px] px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-700" />
                    {downloadingTemplate
                      ? 'Membuat Template...'
                      : 'Unduh Template Excel (Semua Cabor & Casen)'}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 border border-dashed border-slate-300 rounded-lg p-5 flex flex-col items-center justify-center text-center space-y-3 bg-white hover:border-emerald-500 transition-colors">
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleExcelFileSelected(e.target.files?.[0] ?? null)}
                  className="hidden"
                  id="collective-excel-upload"
                />
                <FileSpreadsheet className="w-8 h-8 text-emerald-700" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900">
                    Langkah 2 · Unggah File Excel Terisi (.xlsx / .xls)
                  </div>
                  <p className="text-xs text-slate-500 max-w-md">
                    {excelFile
                      ? `File terpilih: ${excelFile.name}`
                      : 'Data akan divalidasi otomatis terhadap syarat Juknis, kuota cabang, dan duplikasi sebelum disimpan.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label
                    htmlFor="collective-excel-upload"
                    className="min-h-[40px] px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {excelFile ? 'Pilih File Excel Lain' : 'Pilih File Excel'}
                  </label>
                  {excelFile && (
                    <button
                      type="button"
                      onClick={clearExcelSelection}
                      className="min-h-[40px] px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Bersihkan
                    </button>
                  )}
                </div>
              </div>
            </div>

            {excelParsing && (
              <div className="py-8 text-center text-xs text-slate-500 border border-slate-200 rounded-lg">
                Membaca dan memvalidasi data peserta dari file Excel...
              </div>
            )}

            {!excelParsing && excelSummary && (
              <div className="space-y-4">
                {excelSummary.fatalError ? (
                  <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{excelSummary.fatalError}</span>
                  </div>
                ) : excelSummary.totalRows === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-600 border border-dashed border-slate-300 rounded-lg">
                    Tidak ada baris peserta yang terisi di sheet{' '}
                    <strong>{excelSummary.sheetName}</strong>. Pastikan kolom{' '}
                    <strong>Nama_Peserta_atau_Regu</strong> sudah diisi.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        <span>
                          Sheet: <strong className="text-slate-900">{excelSummary.sheetName}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Terbaca:{' '}
                          <strong className="font-mono-num text-slate-900">
                            {excelSummary.totalRows} baris
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 font-semibold font-mono-num">
                          Valid: {excelSummary.validCount}
                        </span>
                        {excelSummary.invalidCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-red-600 font-semibold font-mono-num">
                              Perlu Perbaikan: {excelSummary.invalidCount}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                        {(
                          [
                            { id: 'all', label: `Semua (${excelSummary.totalRows})` },
                            { id: 'valid', label: `Valid (${excelSummary.validCount})` },
                            { id: 'invalid', label: `Bermasalah (${excelSummary.invalidCount})` },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setExcelPreviewFilter(tab.id)}
                            className={`px-2.5 py-1 font-medium rounded-md whitespace-nowrap cursor-pointer ${
                              excelPreviewFilter === tab.id
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-96 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <tr>
                            <th className="py-2.5 px-3 w-16">Baris</th>
                            <th className="py-2.5 px-3">Cabang &amp; Kategori</th>
                            <th className="py-2.5 px-3">Nama Peserta / Regu</th>
                            <th className="py-2.5 px-3">NISN</th>
                            <th className="py-2.5 px-3">TTL</th>
                            <th className="py-2.5 px-3 text-center w-12">Kls</th>
                            <th className="py-2.5 px-3">Materi / Anggota</th>
                            <th className="py-2.5 px-3">Status Validasi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {excelSummary.rows
                            .filter((row) => {
                              if (excelPreviewFilter === 'valid') return row.valid;
                              if (excelPreviewFilter === 'invalid') return !row.valid;
                              return true;
                            })
                            .map((row) => (
                              <tr
                                key={`${row.excelRowNumber}-${row.rawName}`}
                                className={row.valid ? 'hover:bg-slate-50/70' : 'bg-red-50/40'}
                              >
                                <td className="py-2 px-3 font-mono-num text-slate-500">
                                  #{row.excelRowNumber}
                                </td>
                                <td className="py-2 px-3 text-slate-800 whitespace-nowrap">
                                  <span className="font-medium">{row.branchName}</span> ·{' '}
                                  <span>{row.rawCategory}</span>
                                </td>
                                <td className="py-2 px-3 font-medium text-slate-900">
                                  {row.rawName}
                                </td>
                                <td className="py-2 px-3 font-mono-num text-slate-600">
                                  {row.rawNisn}
                                </td>
                                <td className="py-2 px-3 font-mono-num text-slate-600 whitespace-nowrap">
                                  {row.rawBirthPlace}, {row.rawBirthDate}
                                </td>
                                <td className="py-2 px-3 text-center font-mono-num text-slate-700">
                                  {row.rawGrade}
                                </td>
                                <td className="py-2 px-3 text-slate-600 max-w-xs truncate">
                                  {row.entry?.selectedMaterial ??
                                    (row.entry?.teamMembers?.join(', ') || row.rawExtra || '—')}
                                </td>
                                <td className="py-2 px-3">
                                  {row.valid ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium whitespace-nowrap">
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Siap Impor
                                    </span>
                                  ) : (
                                    <div className="inline-flex items-start gap-1 text-red-700 font-medium">
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                      <span>{row.errors[0]}</span>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>

                    {feedback?.type === 'err' && (
                      <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{feedback.text}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <label className="inline-flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={docsConfirmed}
                          onChange={(e) => setDocsConfirmed(e.target.checked)}
                          className="mt-0.5 accent-emerald-700"
                        />
                        <span>
                          Saya menyatakan seluruh peserta pada file Excel merupakan siswa aktif MI
                          (maks. Kelas 5 TA 2026/2027, lahir ≥ 1 Juli 2014) serta berkas Akte, Cetak
                          NISN, dan Surat Kepala MI siap diverifikasi panitia.
                        </span>
                      </label>

                      <button
                        type="button"
                        disabled={importingExcel || excelSummary.validCount === 0}
                        onClick={() => void handleImportExcelSubmit()}
                        className="min-h-[42px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        {importingExcel
                          ? 'Mengimpor...'
                          : excelSummary.invalidCount > 0
                          ? `Impor ${excelSummary.validCount} Peserta Valid Saja`
                          : `Impor ${excelSummary.validCount} Peserta ke ${selectedMi?.name}`}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 text-xs font-mono-num text-slate-600">
              <span>Pilih bidang, cabang, dan kategori peserta di bawah ini.</span>
              <span>
                Terdaftar:{' '}
                <strong className="text-slate-900">
                  {activeSlotStats.currentCount} / {activeSlotStats.maxQuota}
                </strong>{' '}
                · Sisa kuota:{' '}
                <strong
                  className={
                    activeSlotStats.remaining > 0 ? 'text-emerald-700' : 'text-red-600'
                  }
                >
                  {activeSlotStats.remaining}
                </strong>
              </span>
            </div>

            {/* Simple Branch + Category Toolbar */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pb-4 border-b border-slate-100 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Bidang</label>
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleFieldChange('olahraga')}
                className={`py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  selectedField === 'olahraga'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Olahraga (10)
              </button>
              <button
                type="button"
                onClick={() => handleFieldChange('seni')}
                className={`py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  selectedField === 'seni'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Seni (9)
              </button>
            </div>
          </div>

          <div className="md:col-span-6">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cabang Lomba / Pertandingan
            </label>
            <select
              value={activeBranch?.id ?? ''}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                setSlots([createEmptySlot(e.target.value)]);
                setFeedback(null);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {branchesInField.map((b) => {
                const pa = miParticipants.filter(
                  (p) => p.branchId === b.id && p.category === 'putra' && p.status !== 'diskualifikasi'
                ).length;
                const pi = miParticipants.filter(
                  (p) => p.branchId === b.id && p.category === 'putri' && p.status !== 'diskualifikasi'
                ).length;
                const quotaText = b.categories.includes('putri')
                  ? `Pa ${pa}/${b.maxPerSchool} · Pi ${pi}/${b.maxPerSchool}`
                  : `Pa ${pa}/${b.maxPerSchool}`;
                return (
                  <option key={b.id} value={b.id}>
                    {b.name} ({quotaText})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kategori</label>
            <div
              className={`grid p-1 bg-slate-100 rounded-lg ${
                activeBranch?.categories.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {(activeBranch?.categories ?? ['putra', 'putri']).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setFeedback(null);
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'putra' ? 'Putra' : 'Putri'} (
                  {cat === 'putra' ? activeSlotStats.putraCount : activeSlotStats.putriCount}/
                  {activeSlotStats.maxQuota})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Juknis Rule Summary Strip (Unboxed clean text) */}
        {activeBranch && (() => {
          const sched = getEffectiveBranchSchedule(activeBranch, db.branchSchedules);
          return (
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-slate-800">Ketentuan Juknis:</span>
              <span>{activeBranch.rulesSummary}</span>
              <span aria-hidden="true">·</span>
              <span>
                Tipe:{' '}
                {activeBranch.type === 'beregu'
                  ? `Beregu (maks ${activeBranch.teamSize} pemain)`
                  : 'Perorangan'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Jadwal: {sched.dayName}, {sched.dateText} ({sched.timeText}) · Lokasi: {sched.venue}
              </span>
            </div>
          );
        })()}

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

        {/* Quota Full Notice OR Clean 1-3 Slot Form */}
        {activeSlotStats.remaining === 0 ? (
          <div className="p-6 text-center text-xs text-slate-600 border border-dashed border-slate-300 rounded-lg space-y-1">
            <div className="font-semibold text-slate-900">
              Kuota {activeBranch?.shortName} ({selectedCategory === 'putra' ? 'Putra' : 'Putri'})
              Sudah Penuh ({activeSlotStats.maxQuota}/{activeSlotStats.maxQuota})
            </div>
            <div>
              Pilih cabang atau kategori lain di atas, atau hapus peserta pada daftar terdaftar di
              bawah jika ingin mengganti.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700">
                Daftar Input Peserta ({slots.length} dari sisa {activeSlotStats.remaining} slot)
              </div>
              <div className="flex items-center gap-2">
                {slots.length < activeSlotStats.remaining && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAddSlot()}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Tambah Peserta
                    </button>
                    {activeSlotStats.remaining >= 2 && slots.length < activeSlotStats.remaining && (
                      <button
                        type="button"
                        onClick={() => handleAddSlot(activeSlotStats.remaining)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Buka {activeSlotStats.remaining} Slot Sekaligus
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {slots.map((slot, idx) => {
                const liveCheck =
                  slot.fullName.trim() !== '' && activeBranch
                    ? validateJuknisEntry({
                        branchId: activeBranch.id,
                        category: selectedCategory,
                        fullName: slot.fullName,
                        nisn: slot.nisn,
                        birthPlace: slot.birthPlace,
                        birthDate: slot.birthDate,
                        grade: Number(slot.grade),
                        teamMembers:
                          activeBranch.type === 'beregu' && slot.teamMembersText.trim()
                            ? slot.teamMembersText
                                .split(',')
                                .map((m) => m.trim())
                                .filter(Boolean)
                            : undefined,
                      })
                    : null;

                return (
                  <div key={slot.tempId} className="py-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-bold text-slate-800">
                          Peserta #{idx + 1}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">
                          {activeBranch?.shortName} ({selectedCategory === 'putra' ? 'Putra' : 'Putri'})
                        </span>
                        {liveCheck && (
                          <>
                            <span className="text-slate-400">·</span>
                            {liveCheck.valid ? (
                              <span className="text-emerald-700 font-medium">
                                Memenuhi syarat Juknis
                              </span>
                            ) : (
                              <span className="text-red-600 font-medium">
                                {liveCheck.reasons[0]}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      {slots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(slot.tempId)}
                          className="text-slate-400 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                          title="Hapus baris"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Hapus
                        </button>
                      )}
                    </div>

                    {/* Row A: Core Identity */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-xs">
                      <div className="lg:col-span-4">
                        <label className="block text-slate-600 font-medium mb-1">
                          {activeBranch?.type === 'beregu'
                            ? 'Nama Regu / Tim'
                            : 'Nama Lengkap Siswa'}
                        </label>
                        <input
                          type="text"
                          placeholder={
                            activeBranch?.type === 'beregu'
                              ? `Contoh: Tim ${activeBranch.shortName} A`
                              : 'Sesuai Akte Kelahiran'
                          }
                          value={slot.fullName}
                          onChange={(e) =>
                            handleUpdateSlot(slot.tempId, { fullName: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-slate-600 font-medium mb-1">
                          {activeBranch?.type === 'beregu' ? 'NISN Kapten (Opsional)' : 'NISN (Wajib)'}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="10 digit angka"
                          value={slot.nisn}
                          onChange={(e) =>
                            handleUpdateSlot(slot.tempId, { nisn: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num text-slate-900"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-slate-600 font-medium mb-1">
                          Tempat Lahir
                        </label>
                        <input
                          type="text"
                          placeholder="Bojonegoro"
                          value={slot.birthPlace}
                          onChange={(e) =>
                            handleUpdateSlot(slot.tempId, { birthPlace: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-slate-600 font-medium mb-1">
                          Tanggal Lahir (≥ 01-07-2014)
                        </label>
                        <input
                          type="date"
                          min={PORSENI_EVENT_INFO.maxBirthDateAllowed}
                          max="2022-07-01"
                          value={slot.birthDate}
                          onChange={(e) =>
                            handleUpdateSlot(slot.tempId, { birthDate: e.target.value })
                          }
                          className={`w-full px-2.5 py-2 border rounded-lg text-sm font-mono-num ${
                            slot.birthDate < PORSENI_EVENT_INFO.maxBirthDateAllowed
                              ? 'border-red-400 bg-red-50 text-red-900'
                              : 'border-slate-300 bg-white text-slate-900'
                          }`}
                        />
                      </div>

                      <div className="lg:col-span-2">
                        <label className="block text-slate-600 font-medium mb-1">
                          Kelas (Maks 5)
                        </label>
                        <select
                          value={slot.grade}
                          onChange={(e) =>
                            handleUpdateSlot(slot.tempId, { grade: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm font-mono-num text-slate-900"
                        >
                          {[1, 2, 3, 4, 5].map((g) => (
                            <option key={g} value={g}>
                              Kelas {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Row B: Branch-Specific Material or Team Roster (No TB/BB) */}
                    {(activeBranch?.materials || activeBranch?.type === 'beregu') && (
                      <div className="text-xs">
                        {activeBranch?.materials ? (
                          <div>
                            <label className="block text-slate-600 font-medium mb-1">
                              {activeBranch.materialLabel ?? 'Pilihan Materi Lomba'}
                            </label>
                            <select
                              value={slot.selectedMaterial}
                              onChange={(e) =>
                                handleUpdateSlot(slot.tempId, { selectedMaterial: e.target.value })
                              }
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm text-slate-900"
                            >
                              {activeBranch.materials.map((mat) => (
                                <option key={mat} value={mat}>
                                  {mat}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <label className="block text-slate-600 font-medium mb-1">
                              Daftar Anggota Regu (pisah dengan koma · maks {activeBranch?.teamSize}{' '}
                              pemain)
                            </label>
                            <input
                              type="text"
                              placeholder="Contoh: Ahmad, Budi, Candra, Dani, Eko, Fajar, Gilang, Hadi"
                              value={slot.teamMembersText}
                              onChange={(e) =>
                                handleUpdateSlot(slot.tempId, { teamMembersText: e.target.value })
                              }
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={docsConfirmed}
                  onChange={(e) => setDocsConfirmed(e.target.checked)}
                  className="mt-0.5 accent-emerald-700"
                />
                <span>
                  Saya menyatakan peserta merupakan siswa aktif MI (maks. Kelas 5 TA 2026/2027,
                  lahir ≥ 1 Juli 2014) serta berkas Akte, Cetak NISN, dan Surat Kepala MI siap
                  diverifikasi panitia.
                </span>
              </label>

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitBatch}
                className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {submitting
                  ? 'Menyimpan...'
                  : `Simpan Pendaftaran (${slots.filter((s) => s.fullName.trim() !== '').length})`}
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </section>

      {/* 3. Daftar Peserta Terdaftar Lembaga */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Peserta Terdaftar — {selectedMi?.name}
            </h3>
            <p className="text-xs text-slate-500">
              Total <strong className="font-mono-num">{miParticipants.length}</strong> peserta/regu
              terdaftar. Centang berkas Akte, NISN, dan Surat Aktif sesuai kesiapan dokumen.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'olahraga', label: 'Olahraga' },
                  { id: 'seni', label: 'Seni' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setListFieldFilter(t.id)}
                  className={`px-2.5 py-1 font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    listFieldFilter === t.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama / cabang..."
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs w-48"
              />
            </div>
            {canDeleteParticipants && miParticipants.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmDeleteAllMi(true)}
                className="px-3 py-1.5 border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Hapus Semua Siswa MI
              </button>
            )}
          </div>
        </div>

        {filteredMiParticipants.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            {miParticipants.length === 0
              ? 'Belum ada peserta terdaftar untuk lembaga ini. Gunakan formulir di atas untuk mendaftarkan peserta.'
              : 'Tidak ada peserta yang cocok dengan filter pencarian.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">No. BIB</th>
                  <th className="py-2.5 px-3">Nama Peserta / Regu</th>
                  <th className="py-2.5 px-3">Cabang &amp; Kategori</th>
                  <th className="py-2.5 px-3">NISN · TTL · Kls</th>
                  <th className="py-2.5 px-3">Kelengkapan Berkas</th>
                  <th className="py-2.5 px-3">Status</th>
                  {canDeleteParticipants && <th className="py-2.5 pl-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredMiParticipants.map((p) => {
                  const branch = getBranchById(p.branchId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-mono-num text-xs font-semibold text-slate-700">
                        {p.bibNumber}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{p.fullName}</div>
                        {p.selectedMaterial && (
                          <div className="text-xs text-slate-500 truncate max-w-xs">
                            {p.selectedMaterial}
                          </div>
                        )}
                        {p.teamMembers && p.teamMembers.length > 0 && (
                          <div className="text-xs text-slate-500 truncate max-w-xs">
                            Anggota ({p.teamMembers.length}): {p.teamMembers.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700">
                        {branch?.name} ·{' '}
                        <span className="capitalize font-medium">{p.category}</span>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono-num text-slate-600">
                        {p.nisn} · {p.birthPlace}, {p.birthDate} · Kls {p.grade}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2 text-xs">
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={p.verifiedDocs.akte}
                              onChange={() => toggleDoc(p.id, 'akte')}
                              className="accent-emerald-700"
                            />
                            <span>Akte</span>
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={p.verifiedDocs.nisnCard}
                              onChange={() => toggleDoc(p.id, 'nisnCard')}
                              className="accent-emerald-700"
                            />
                            <span>NISN</span>
                          </label>
                          <label className="inline-flex items-center gap-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={p.verifiedDocs.suratAktif}
                              onChange={() => toggleDoc(p.id, 'suratAktif')}
                              className="accent-emerald-700"
                            />
                            <span>Surat</span>
                          </label>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium">
                        {p.status === 'terverifikasi' ? (
                          <span className="text-emerald-700">Terverifikasi</span>
                        ) : p.status === 'diskualifikasi' ? (
                          <span className="text-red-600">Diskualifikasi</span>
                        ) : (
                          <span className="text-amber-700">Terdaftar</span>
                        )}
                      </td>
                      {canDeleteParticipants && (
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteParticipant(p.id)}
                            className="text-xs text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Hapus peserta"
                          >
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tambah / Edit Lembaga MI */}
      {showAddMiModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editingMi ? 'Edit Data Lembaga MI' : 'Tambah Lembaga MI Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMiModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <form onSubmit={handleSaveMi} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Lembaga MI</label>
                <input
                  required
                  type="text"
                  placeholder="Contoh: MI Al-Hidayah Sumberagung"
                  value={newMiForm.name}
                  onChange={(e) => setNewMiForm({ ...newMiForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NSM (Username)</label>
                  <input
                    type="text"
                    disabled={isLembaga}
                    placeholder="11123522xxxx"
                    value={newMiForm.nsm ?? ''}
                    onChange={(e) => setNewMiForm({ ...newMiForm, nsm: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 disabled:bg-slate-100 rounded-lg text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">NPSN</label>
                  <input
                    required
                    type="text"
                    disabled={isLembaga}
                    value={newMiForm.npsn}
                    onChange={(e) => setNewMiForm({ ...newMiForm, npsn: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 disabled:bg-slate-100 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kepala Madrasah</label>
                <input
                  required
                  type="text"
                  value={newMiForm.headmasterName}
                  onChange={(e) =>
                    setNewMiForm({ ...newMiForm, headmasterName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Alamat Madrasah</label>
                <input
                  type="text"
                  value={newMiForm.address}
                  onChange={(e) => setNewMiForm({ ...newMiForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Official Olahraga
                  </label>
                  <input
                    type="text"
                    value={newMiForm.sportOfficialName}
                    onChange={(e) =>
                      setNewMiForm({ ...newMiForm, sportOfficialName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    No. HP Official Olahraga
                  </label>
                  <input
                    type="text"
                    value={newMiForm.sportOfficialPhone}
                    onChange={(e) =>
                      setNewMiForm({ ...newMiForm, sportOfficialPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Seni</label>
                  <input
                    type="text"
                    value={newMiForm.artOfficialName}
                    onChange={(e) =>
                      setNewMiForm({ ...newMiForm, artOfficialName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    No. HP Official Seni
                  </label>
                  <input
                    type="text"
                    value={newMiForm.artOfficialPhone}
                    onChange={(e) =>
                      setNewMiForm({ ...newMiForm, artOfficialPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMiModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-medium cursor-pointer"
                >
                  Simpan Lembaga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Semua Siswa MI */}
      {canDeleteParticipants && confirmDeleteAllMi && selectedMi && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Hapus Semua Siswa {selectedMi.name}?
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Seluruh <strong>{miParticipants.length}</strong> data peserta/regu dari{' '}
                  <strong>{selectedMi.name}</strong> beserta nilai juri terkait akan dihapus
                  permanen.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAllMi}
                onClick={() => setConfirmDeleteAllMi(false)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingAllMi}
                onClick={async () => {
                  setDeletingAllMi(true);
                  const err = await onDeleteAllParticipants(selectedMi.id);
                  setDeletingAllMi(false);
                  setConfirmDeleteAllMi(false);
                  if (err) {
                    setFeedback({ type: 'err', text: err });
                  } else {
                    setFeedback({
                      type: 'ok',
                      text: `Seluruh data peserta ${selectedMi.name} telah dihapus.`,
                    });
                  }
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-slate-400 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                {deletingAllMi ? 'Menghapus...' : 'Ya, Hapus Semua'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
