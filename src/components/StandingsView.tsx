import { useMemo, useState } from 'react';
import { Medal, Printer, Trophy } from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  PORSENI_EVENT_INFO,
  PORSENI_LOGO_URL,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type { BranchScheduleConfig, CategoryGender } from '../types.ts';
import type { AllBranchWinnerItem, GeneralStandingRow } from '../utils/scoring.ts';

interface StandingsViewProps {
  standings: GeneralStandingRow[];
  branchResults: AllBranchWinnerItem[];
  branchSchedules?: Record<string, BranchScheduleConfig>;
}

export default function StandingsView({
  standings,
  branchResults,
  branchSchedules,
}: StandingsViewProps) {
  const [subTab, setSubTab] = useState<'general' | 'branches'>('general');
  const [fieldFilter, setFieldFilter] = useState<'all' | 'olahraga' | 'seni'>('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryGender>('all');

  const availableBranchOptions = useMemo(
    () =>
      COMPETITION_BRANCHES.filter((b) =>
        fieldFilter === 'all' ? true : b.field === fieldFilter
      ),
    [fieldFilter]
  );

  const filteredBranchResults = useMemo(
    () =>
      branchResults.filter((item) => {
        if (fieldFilter !== 'all' && item.branch.field !== fieldFilter) return false;
        if (branchFilter !== 'all' && item.branch.id !== branchFilter) return false;
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        return true;
      }),
    [branchResults, fieldFilter, branchFilter, categoryFilter]
  );

  const hasParticipants = standings.some((s) => s.participantCount > 0);
  const hasAwards = standings.some(
    (s) => s.totalPoints > 0 || s.totalMedals > 0 || s.harapan > 0
  );
  const topThree = hasParticipants && hasAwards ? standings.slice(0, 3) : [];
  const completedCount = filteredBranchResults.filter((item) => item.winners.length > 0).length;

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Kejuaraan Umum &amp; Hasil Tiap Cabor / Casen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akumulasi poin otomatis sesuai BAB II F Juknis: Juara 1 Emas (5) · Juara 2 Perak (3) ·
              Juara 3 Perunggu (1). Jika seri, prioritas jumlah Emas, Perak, lalu Perunggu.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSubTab('general')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  subTab === 'general'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kejuaraan Umum
              </button>
              <button
                type="button"
                onClick={() => setSubTab('branches')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  subTab === 'branches'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kejuaraan Cabor &amp; Casen
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak Klasemen
            </button>
          </div>
        </div>
      </section>

      {/* Print Header */}
      <div className="hidden print:flex items-center gap-4 border-b-2 border-slate-900 pb-3 mb-4">
        <img src={PORSENI_LOGO_URL} alt="Logo Porseni" className="w-14 h-14 object-contain" />
        <div className="flex-1 text-center">
          <div className="text-xs font-semibold uppercase">{PORSENI_EVENT_INFO.organizer}</div>
          <h2 className="text-base font-bold uppercase">
            {subTab === 'general'
              ? 'KLASEMEN AKHIR & PENETAPAN JUARA UMUM PORSENI MI 2027'
              : 'REKAPITULASI KEJUARAAN MASING-MASING CABOR & CASEN'}
          </h2>
        </div>
      </div>

      {subTab === 'general' ? (
        standings.length === 0 || !hasParticipants ? (
          <section className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">Data Kejuaraan Umum Kosong</h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-lg mx-auto">
              Belum ada data peserta yang terdaftar (atau seluruh data peserta telah dihapus),
              sehingga klasemen Juara Umum Kontingen juga kosong.
            </p>
          </section>
        ) : (
          <>
            {/* Top 3 Podium Cards */}
            {hasAwards ? (
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {topThree.map((row, idx) => (
                  <div
                    key={row.madrasah.id}
                    className={`bg-white border rounded-xl p-5 ${
                      idx === 0 ? 'border-amber-400 bg-amber-50/30' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        {idx === 0
                          ? 'Juara Umum I'
                          : idx === 1
                          ? 'Juara Umum II'
                          : 'Juara Umum III'}
                      </span>
                      <Trophy
                        className={`w-5 h-5 ${
                          idx === 0
                            ? 'text-amber-500'
                            : idx === 1
                            ? 'text-slate-400'
                            : 'text-orange-600'
                        }`}
                      />
                    </div>
                    <div className="mt-2 text-base font-bold text-slate-900">
                      {row.madrasah.name}
                    </div>
                    <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
                      <div className="text-xs font-mono-num text-slate-600">
                        {row.gold} Emas · {row.silver} Perak · {row.bronze} Perunggu
                      </div>
                      <div className="text-xl font-bold font-mono-num text-emerald-700">
                        {row.totalPoints}{' '}
                        <span className="text-xs font-normal text-slate-500">poin</span>
                      </div>
                    </div>
                  </div>
                ))}
              </section>
            ) : (
              <section className="bg-white border border-slate-200 rounded-xl p-5 text-center space-y-1">
                <div className="text-sm font-semibold text-slate-800">
                  Belum Ada Penetapan Juara / Perolehan Medali
                </div>
                <p className="text-xs text-slate-500">
                  Peringkat Juara Umum I, II, dan III akan tampil otomatis setelah hasil kejuaraan
                  masing-masing Cabor atau Casen disimpan.
                </p>
              </section>
            )}

            {/* Full Standings Table */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 print:border-0 print:p-0">
              <h3 className="text-base font-bold text-slate-900 mb-4 no-print">
                Tabel Klasemen Lengkap Seluruh Kontingen MI
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Peringkat</th>
                      <th className="py-2.5 px-3">Lembaga MI</th>
                      <th className="py-2.5 px-2 text-right">Peserta</th>
                      <th className="py-2.5 px-2 text-right">Emas (×5)</th>
                      <th className="py-2.5 px-2 text-right">Perak (×3)</th>
                      <th className="py-2.5 px-2 text-right">Perunggu (×1)</th>
                      <th className="py-2.5 px-2 text-right">Harapan</th>
                      <th className="py-2.5 px-2 text-right">Poin Olahraga</th>
                      <th className="py-2.5 px-2 text-right">Poin Seni</th>
                      <th className="py-2.5 pl-3 text-right">Total Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {standings.map((row) => {
                      const hasScore =
                        row.totalPoints > 0 || row.totalMedals > 0 || row.harapan > 0;
                      return (
                        <tr
                          key={row.madrasah.id}
                          className={
                            hasAwards && row.rank === 1 && hasScore
                              ? 'bg-amber-50/40 font-semibold'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-3 pr-3 font-mono-num font-bold text-slate-800">
                            {hasAwards ? `#${row.rank}` : '—'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{row.madrasah.name}</div>
                            <div className="text-xs text-slate-500">
                              Kepala: {row.madrasah.headmasterName}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num text-slate-600">
                            {row.participantCount}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num font-bold text-amber-700">
                            {row.gold}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num font-bold text-slate-600">
                            {row.silver}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num font-bold text-orange-700">
                            {row.bronze}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num text-slate-500">
                            {row.harapan}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                            {row.sportPoints}
                          </td>
                          <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                            {row.artPoints}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono-num font-bold text-emerald-700 text-base">
                            {row.totalPoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )
      ) : (
        <section className="space-y-4">
          <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'all', label: 'Semua Bidang (19)' },
                  { id: 'olahraga', label: 'Cabor / Olahraga (10)' },
                  { id: 'seni', label: 'Casen / Seni (9)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFieldFilter(tab.id);
                    setBranchFilter('all');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    fieldFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter Cabang Cabor atau Casen"
                className="min-h-[38px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white text-xs font-medium text-slate-800"
              >
                <option value="all">
                  Semua Cabang ({availableBranchOptions.length})
                </option>
                {availableBranchOptions.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.field === 'olahraga' ? 'Cabor' : 'Casen'})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Pa & Pi' },
                    { id: 'putra', label: 'Putra' },
                    { id: 'putri', label: 'Putri' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                      categoryFilter === cat.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <span className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold font-mono-num">
                {completedCount}/{filteredBranchResults.length} selesai
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredBranchResults.map(({ branch, category, winners }) => {
              const sched = getEffectiveBranchSchedule(branch, branchSchedules);
              return (
                <div
                  key={`${branch.id}-${category}`}
                  className="bg-white border border-slate-200 rounded-xl p-5 print-avoid-break"
                >
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                            branch.field === 'olahraga'
                              ? 'bg-sky-50 border-sky-200 text-sky-800'
                              : 'bg-violet-50 border-violet-200 text-violet-800'
                          }`}
                        >
                          {branch.field === 'olahraga' ? 'Cabor' : 'Casen'}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {branch.name} ·{' '}
                          <span className="capitalize text-emerald-700">{category}</span>
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sched.venue} · {sched.dayName}, {sched.dateText} ({sched.timeText})
                      </p>
                    </div>
                    <Medal className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>

                  {winners.length === 0 ? (
                    <div className="py-4 text-xs text-slate-400 text-center">
                      Hasil penilaian / kejuaraan belum masuk.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {winners.map((w) => (
                        <div
                          key={w.participant.id}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span
                              className={`font-bold mr-2 ${
                                w.rank === 1
                                  ? 'text-amber-700'
                                  : w.rank <= 3
                                  ? 'text-emerald-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {w.rankLabel}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {w.participant.fullName}
                            </span>
                            <span className="text-slate-500 ml-1.5">· {w.madrasahName}</span>
                          </div>
                          <span className="font-mono-num text-slate-700 shrink-0">
                            {w.scoreDisplay}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
