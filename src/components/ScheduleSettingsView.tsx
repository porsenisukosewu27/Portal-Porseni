import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  JADWAL_PORSENI,
  getDefaultBranchSchedule,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type { BranchScheduleConfig, FieldType, ScheduleStageItem } from '../types.ts';

interface ScheduleSettingsViewProps {
  scheduleItems: ScheduleStageItem[];
  branchSchedules?: Record<string, BranchScheduleConfig>;
  onSaveSchedule: (items: ScheduleStageItem[]) => Promise<string | null>;
  onSaveBranchSchedules: (
    branchSchedules: Record<string, BranchScheduleConfig>,
    reset?: boolean
  ) => Promise<string | null>;
}

function buildBranchDraftMap(
  saved?: Record<string, BranchScheduleConfig>
): Record<string, BranchScheduleConfig> {
  const map: Record<string, BranchScheduleConfig> = {};
  for (const b of COMPETITION_BRANCHES) {
    map[b.id] = getEffectiveBranchSchedule(b, saved);
  }
  return map;
}

export default function ScheduleSettingsView({
  scheduleItems,
  branchSchedules,
  onSaveSchedule,
  onSaveBranchSchedules,
}: ScheduleSettingsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'branches' | 'stages'>('branches');

  // Branch competition / match schedule state (10 Cabor + 9 Casen)
  const [branchDrafts, setBranchDrafts] = useState<Record<string, BranchScheduleConfig>>(() =>
    buildBranchDraftMap(branchSchedules)
  );
  const [branchDirty, setBranchDirty] = useState(false);
  const [savingBranches, setSavingBranches] = useState(false);
  const [branchFeedback, setBranchFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [fieldFilter, setFieldFilter] = useState<'all' | FieldType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Global Porseni stages state
  const [items, setItems] = useState<ScheduleStageItem[]>(() =>
    (scheduleItems.length > 0 ? scheduleItems : JADWAL_PORSENI).map((item) => ({ ...item }))
  );
  const [savingStages, setSavingStages] = useState(false);
  const [stagesDirty, setStagesDirty] = useState(false);
  const [stageFeedback, setStageFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!branchDirty) {
      setBranchDrafts(buildBranchDraftMap(branchSchedules));
    }
  }, [branchSchedules, branchDirty]);

  useEffect(() => {
    if (!stagesDirty) {
      setItems(
        (scheduleItems.length > 0 ? scheduleItems : JADWAL_PORSENI).map((item) => ({ ...item }))
      );
    }
  }, [scheduleItems, stagesDirty]);

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMPETITION_BRANCHES.filter((b) => {
      if (fieldFilter !== 'all' && b.field !== fieldFilter) return false;
      if (!q) return true;
      const draft = branchDrafts[b.id];
      return (
        b.name.toLowerCase().includes(q) ||
        b.shortName.toLowerCase().includes(q) ||
        (draft?.venue ?? '').toLowerCase().includes(q) ||
        (draft?.dayName ?? '').toLowerCase().includes(q) ||
        (draft?.dateText ?? '').toLowerCase().includes(q)
      );
    });
  }, [fieldFilter, searchQuery, branchDrafts]);

  // ===== Branch Schedule Handlers =====
  function handleBranchFieldChange(
    branchId: string,
    field: 'dayName' | 'dateText' | 'timeText' | 'venue',
    value: string
  ) {
    setBranchDirty(true);
    setBranchFeedback(null);
    setBranchDrafts((prev) => {
      const current = prev[branchId];
      if (!current) return prev;
      return {
        ...prev,
        [branchId]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  function handleResetSingleBranch(branchId: string) {
    const branch = COMPETITION_BRANCHES.find((b) => b.id === branchId);
    if (!branch) return;
    setBranchDirty(true);
    setBranchFeedback(null);
    setBranchDrafts((prev) => ({
      ...prev,
      [branchId]: getDefaultBranchSchedule(branch),
    }));
  }

  async function handleResetAllBranches() {
    setBranchFeedback(null);
    setSavingBranches(true);
    const err = await onSaveBranchSchedules({}, true);
    setSavingBranches(false);
    if (err) {
      setBranchFeedback({ type: 'err', text: err });
    } else {
      setBranchDirty(false);
      setBranchDrafts(buildBranchDraftMap(undefined));
      setBranchFeedback({
        type: 'ok',
        text: 'Seluruh jadwal pertandingan & perlombaan dikembalikan ke pengaturan awal Juknis.',
      });
    }
  }

  async function handleSubmitBranches(e: React.FormEvent) {
    e.preventDefault();
    setBranchFeedback(null);

    const cleaned: Record<string, BranchScheduleConfig> = {};
    for (const b of COMPETITION_BRANCHES) {
      const raw = branchDrafts[b.id] ?? getDefaultBranchSchedule(b);
      const dayName = raw.dayName.trim();
      const dateText = raw.dateText.trim();
      const timeText = raw.timeText.trim();
      const venue = raw.venue.trim();

      if (!dayName || !dateText || !timeText || !venue) {
        setBranchFeedback({
          type: 'err',
          text: `${b.name}: Hari, tanggal, jam/waktu, dan tempat perlombaan wajib diisi.`,
        });
        return;
      }

      cleaned[b.id] = {
        branchId: b.id,
        dayName,
        dateText,
        timeText,
        venue,
      };
    }

    setSavingBranches(true);
    const err = await onSaveBranchSchedules(cleaned, false);
    setSavingBranches(false);
    if (err) {
      setBranchFeedback({ type: 'err', text: err });
    } else {
      setBranchDirty(false);
      setBranchFeedback({
        type: 'ok',
        text: 'Jadwal hari, tanggal, waktu (jam), dan tempat pertandingan/perlombaan berhasil disimpan dan langsung tersinkron di seluruh portal.',
      });
    }
  }

  // ===== Stage Handlers =====
  function renumber(list: ScheduleStageItem[]): ScheduleStageItem[] {
    return list.map((item, idx) => ({ ...item, no: idx + 1 }));
  }

  function handleStageFieldChange(index: number, field: 'kegiatan' | 'waktu', value: string) {
    setStagesDirty(true);
    setStageFeedback(null);
    setItems((prev) =>
      renumber(prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)))
    );
  }

  function handleMoveStage(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    setStagesDirty(true);
    setStageFeedback(null);
    setItems((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return renumber(next);
    });
  }

  function handleDeleteStage(index: number) {
    if (items.length <= 1) {
      setStageFeedback({ type: 'err', text: 'Minimal harus terdapat 1 tahapan jadwal.' });
      return;
    }
    setStagesDirty(true);
    setStageFeedback(null);
    setItems((prev) => renumber(prev.filter((_, idx) => idx !== index)));
  }

  function handleAddStage() {
    setStagesDirty(true);
    setStageFeedback(null);
    setItems((prev) =>
      renumber([
        ...prev,
        {
          no: prev.length + 1,
          kegiatan: '',
          waktu: '',
        },
      ])
    );
  }

  function handleResetDefaultStages() {
    setStagesDirty(true);
    setStageFeedback(null);
    setItems(JADWAL_PORSENI.map((item) => ({ ...item })));
  }

  async function handleSubmitStages(e: React.FormEvent) {
    e.preventDefault();
    setStageFeedback(null);
    const cleaned = renumber(
      items.map((item) => ({
        no: item.no,
        kegiatan: item.kegiatan.trim(),
        waktu: item.waktu.trim(),
      }))
    );

    const invalidIndex = cleaned.findIndex((it) => !it.kegiatan || !it.waktu);
    if (invalidIndex !== -1) {
      setStageFeedback({
        type: 'err',
        text: `Tahap #${invalidIndex + 1}: Nama kegiatan dan tanggal/waktu wajib diisi.`,
      });
      return;
    }

    setSavingStages(true);
    const err = await onSaveSchedule(cleaned);
    setSavingStages(false);
    if (err) {
      setStageFeedback({ type: 'err', text: err });
    } else {
      setStagesDirty(false);
      setStageFeedback({
        type: 'ok',
        text: 'Tahapan jadwal utama Porseni berhasil disimpan dan diperbarui di Beranda.',
      });
    }
  }

  return (
    <div className="space-y-6">
      {/* Sub-Tab Switcher */}
      <section className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Setting Jadwal Pertandingan, Lomba &amp; Tahapan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur hari, tanggal, waktu (jam), serta tempat pelaksanaan tiap Cabor/Casen dan tahapan
              utama Porseni 2027.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveSubTab('branches')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'branches'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Jadwal Lomba &amp; Pertandingan (19)
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('stages')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'stages'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tahapan Jadwal Utama
          </button>
        </div>
      </section>

      {activeSubTab === 'branches' ? (
        /* TAB 1: SETTING JADWAL PERTANDINGAN / PERLOMBAAN PER CABANG */
        <section className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Semua (19)' },
                    { id: 'olahraga', label: 'Olahraga (10 Cabor)' },
                    { id: 'seni', label: 'Seni (9 Casen)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFieldFilter(tab.id)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                      fieldFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari cabang, hari, atau tempat..."
                  className="w-full min-h-[40px] pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={savingBranches}
              onClick={() => void handleResetAllBranches()}
              className="min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap self-start lg:self-auto cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Semua ke Juknis Awal
            </button>
          </div>

          {branchFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                branchFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {branchFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{branchFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmitBranches} className="space-y-3">
            <div className="space-y-3">
              {filteredBranches.map((b, idx) => {
                const draft = branchDrafts[b.id] ?? getDefaultBranchSchedule(b);
                return (
                  <div
                    key={b.id}
                    className="p-3.5 sm:p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono-num text-xs font-bold text-slate-400">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{b.name}</h3>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                            b.field === 'olahraga'
                              ? 'bg-sky-50 border-sky-200 text-sky-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          {b.field === 'olahraga' ? 'Cabang Olahraga' : 'Cabang Seni'}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({b.categories.map((c) => (c === 'putra' ? 'Putra' : 'Putri')).join(' & ')})
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleResetSingleBranch(b.id)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-emerald-700 whitespace-nowrap cursor-pointer"
                      >
                        Reset cabang ini
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Hari
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Selasa / Rabu"
                          value={draft.dayName}
                          onChange={(e) =>
                            handleBranchFieldChange(b.id, 'dayName', e.target.value)
                          }
                          className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Tanggal
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="26 Januari 2027"
                          value={draft.dateText}
                          onChange={(e) =>
                            handleBranchFieldChange(b.id, 'dateText', e.target.value)
                          }
                          className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm font-mono-num bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div className="lg:col-span-3">
                        <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 mb-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>Waktu (Jam)</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="07.30 – 15.00 WIB"
                          value={draft.timeText}
                          onChange={(e) =>
                            handleBranchFieldChange(b.id, 'timeText', e.target.value)
                          }
                          className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm font-mono-num bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div className="lg:col-span-4">
                        <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 mb-1">
                          <MapPin className="w-3 h-3 text-slate-400" />
                          <span>Tempat Perlombaan / Pertandingan</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Lapangan Sukosewu"
                          value={draft.venue}
                          onChange={(e) =>
                            handleBranchFieldChange(b.id, 'venue', e.target.value)
                          }
                          className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredBranches.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Tidak ada cabang lomba yang cocok dengan kata kunci pencarian.
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 sticky bottom-16 lg:bottom-0 bg-white/95 backdrop-blur-sm py-3">
              <div className="text-xs text-slate-500">
                Menampilkan{' '}
                <strong className="font-mono-num text-slate-800">{filteredBranches.length}</strong>{' '}
                dari 19 cabang perlombaan.
                {branchDirty && (
                  <span className="ml-2 text-amber-700 font-semibold">
                    (Ada perubahan belum disimpan)
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={savingBranches}
                className="min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingBranches
                  ? 'Menyimpan Jadwal...'
                  : 'Simpan Jadwal Pertandingan & Lomba'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        /* TAB 2: TAHAPAN JADWAL UTAMA */
        <section className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tahapan Pelaksanaan Porseni 2027 (Tampil di Beranda)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur urutan tahapan kegiatan utama dan rentang tanggal pelaksanaannya.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDefaultStages}
                className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Juknis Awal
              </button>
              <button
                type="button"
                onClick={handleAddStage}
                className="min-h-[42px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Tahapan
              </button>
            </div>
          </div>

          {stageFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                stageFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {stageFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{stageFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmitStages} className="space-y-3">
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={`stage-${idx}`}
                  className="p-3 sm:p-4 rounded-xl border border-slate-200 bg-slate-50/50 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
                >
                  <div className="lg:col-span-6">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tahap {String(idx + 1).padStart(2, '0')} — Nama Kegiatan / Tahapan
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Pendaftaran secara online"
                      value={item.kegiatan}
                      onChange={(e) => handleStageFieldChange(idx, 'kegiatan', e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tanggal / Waktu Pelaksanaan
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: 2 – 20 Januari 2027"
                      value={item.waktu}
                      onChange={(e) => handleStageFieldChange(idx, 'waktu', e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStage(idx, -1)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-40 cursor-pointer"
                      title="Naikkan urutan"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => handleMoveStage(idx, 1)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 disabled:opacity-40 cursor-pointer"
                      title="Turunkan urutan"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => handleDeleteStage(idx)}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 disabled:opacity-40 cursor-pointer"
                      title="Hapus tahapan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                Total <strong className="font-mono-num text-slate-800">{items.length}</strong>{' '}
                tahapan jadwal aktif.
                {stagesDirty && (
                  <span className="ml-2 text-amber-700 font-semibold">
                    (Ada perubahan belum disimpan)
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={savingStages}
                className="min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingStages ? 'Menyimpan Tahapan...' : 'Simpan Tahapan Jadwal'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
