import { useState } from 'react';
import {
  Award,
  Calendar,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Medal,
  School,
  Swords,
  Trophy,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  JADWAL_PORSENI,
  PORSENI_EVENT_INFO,
  PORSENI_LOGO_URL,
  getBranchById,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type { AllBranchWinnerItem, GeneralStandingRow } from '../utils/scoring.ts';
import { ROLE_LABELS, type NavTab } from '../utils/roles.ts';
import type { FieldType, PorseniDatabase, UserAccount } from '../types.ts';

export type { NavTab };

interface DashboardViewProps {
  db: PorseniDatabase;
  currentUser: UserAccount;
  allowedTabs: NavTab[];
  standings: GeneralStandingRow[];
  branchResults: AllBranchWinnerItem[];
  onNavigate: (tab: NavTab) => void;
}

interface QuickTileDef {
  id: NavTab;
  title: string;
  mobileTitle: string;
  desc: string;
  icon: typeof Medal;
}

const QUICK_TILES: QuickTileDef[] = [
  {
    id: 'registration',
    title: 'Pendaftaran Kolektif',
    mobileTitle: 'Daftar Peserta',
    desc: 'Input peserta MI maks. 3/cabang & cetak bukti.',
    icon: UserPlus,
  },
  {
    id: 'recap',
    title: 'Rekap Peserta',
    mobileTitle: 'Rekap Peserta',
    desc: 'Pantau rekap Cabor, Casen & Lembaga MI.',
    icon: ClipboardList,
  },
  {
    id: 'judging',
    title: 'Penilaian Lomba',
    mobileTitle: 'Penilaian Seni',
    desc: 'Khusus 9 Cabang Seni (Format 2 Juri).',
    icon: Medal,
  },
  {
    id: 'matches',
    title: 'Input Kejuaraan',
    mobileTitle: 'Input Kejuaraan',
    desc: 'Input kejuaraan masing-masing 10 Cabor & 9 Casen.',
    icon: Swords,
  },
  {
    id: 'standings',
    title: 'Klasemen & Juara',
    mobileTitle: 'Juara & Medali',
    desc: 'Pantau perolehan emas, perak & perunggu.',
    icon: Trophy,
  },
  {
    id: 'documents',
    title: 'Berita Acara & SK',
    mobileTitle: 'Berita Acara',
    desc: 'Cetak Berita Acara bidang & SK Hasil Porseni.',
    icon: FileText,
  },
  {
    id: 'certificates',
    title: 'Cetak E-Sertifikat',
    mobileTitle: 'E-Sertifikat',
    desc: 'Piagam penghargaan peserta & juara 2027.',
    icon: Award,
  },
  {
    id: 'schedule',
    title: 'Jadwal Lomba & Tahapan',
    mobileTitle: 'Atur Jadwal',
    desc: 'Setting hari, tanggal, jam, tempat lomba & tahapan.',
    icon: Calendar,
  },
  {
    id: 'users',
    title: 'Akun Pengguna',
    mobileTitle: 'Kelola Akun',
    desc: 'Atur akun Lembaga, Cabor/Casen & Panitia.',
    icon: UserCog,
  },
];

export default function DashboardView({
  db,
  currentUser,
  allowedTabs,
  standings,
  branchResults,
  onNavigate,
}: DashboardViewProps) {
  const [mobileBranchTab, setMobileBranchTab] = useState<FieldType>('olahraga');

  const isLembaga = currentUser.role === 'lembaga';
  const totalMadrasah = db.madrasahs.length;
  const activeParticipants = db.participants.filter((p) => p.status !== 'diskualifikasi');
  const verifiedParticipants = activeParticipants.filter((p) => p.status === 'terverifikasi');
  const completedCategories = branchResults.filter((b) => b.winners.length > 0).length;
  const totalCategories = branchResults.length;
  const leader = standings[0];
  const ownMadrasahStanding = isLembaga
    ? standings.find((s) => s.madrasah.id === currentUser.madrasahId)
    : undefined;

  const sportBranches = COMPETITION_BRANCHES.filter((b) => b.field === 'olahraga');
  const artBranches = COMPETITION_BRANCHES.filter((b) => b.field === 'seni');
  const availableQuickTiles = QUICK_TILES.filter((tile) => allowedTabs.includes(tile.id));
  const assignedBranch = currentUser.branchId ? getBranchById(currentUser.branchId) : undefined;
  const scheduleItems =
    db.scheduleItems && db.scheduleItems.length > 0 ? db.scheduleItems : JADWAL_PORSENI;

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-8">
      {/* Compact Mobile-First Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 lg:gap-6">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-5">
            <div className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 rounded-xl bg-slate-50 p-1.5 flex items-center justify-center">
              <img
                src={PORSENI_LOGO_URL}
                alt="Logo Resmi Porseni MI Kecamatan Sukosewu 2027"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 space-y-1 sm:space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-medium text-slate-500">
                <span>KKMI Kec. Sukosewu</span>
                <span aria-hidden="true">·</span>
                <span>{PORSENI_EVENT_INFO.executionWindow}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">Sekretariat MIFU Sukosewu</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-semibold">
                  {assignedBranch ? `Koordinator ${assignedBranch.shortName}` : ROLE_LABELS[currentUser.role]}
                </span>
              </div>
              <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 leading-snug text-balance">
                Porseni MI Kecamatan Sukosewu 2027
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2 sm:line-clamp-none">
                “{PORSENI_EVENT_INFO.theme}”
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
            {allowedTabs.includes('registration') ? (
              <button
                type="button"
                onClick={() => onNavigate('registration')}
                className="min-h-[44px] px-3.5 sm:px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap flex items-center justify-center cursor-pointer"
              >
                Daftar Kolektif
              </button>
            ) : allowedTabs.includes('judging') ? (
              <button
                type="button"
                onClick={() => onNavigate('judging')}
                className="min-h-[44px] px-3.5 sm:px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap flex items-center justify-center cursor-pointer"
              >
                Penilaian Lomba
              </button>
            ) : (
              allowedTabs.includes('matches') && (
                <button
                  type="button"
                  onClick={() => onNavigate('matches')}
                  className="min-h-[44px] px-3.5 sm:px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap flex items-center justify-center cursor-pointer"
                >
                  Input Kejuaraan
                </button>
              )
            )}
            {allowedTabs.includes('certificates') ? (
              <button
                type="button"
                onClick={() => onNavigate('certificates')}
                className="min-h-[44px] px-3.5 sm:px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap flex items-center justify-center cursor-pointer"
              >
                Cetak E-Sertifikat
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('standings')}
                className="min-h-[44px] px-3.5 sm:px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap flex items-center justify-center cursor-pointer"
              >
                Pantau Medali
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2x2 Mobile-Friendly KPI Strip */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              {isLembaga ? 'Peringkat MI Anda' : 'Kontingen MI'}
            </span>
            <School className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            {isLembaga ? (
              ownMadrasahStanding ? (
                <>
                  <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
                    {ownMadrasahStanding.totalPoints > 0 || ownMadrasahStanding.harapan > 0
                      ? `#${ownMadrasahStanding.rank}`
                      : '#—'}
                  </span>
                  <span className="text-[11px] sm:text-xs font-mono-num text-slate-500">
                    {ownMadrasahStanding.totalPoints} poin ({ownMadrasahStanding.gold}E·
                    {ownMadrasahStanding.silver}P·{ownMadrasahStanding.bronze}Pr)
                  </span>
                </>
              ) : (
                <>
                  <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
                    #—
                  </span>
                  <span className="text-[11px] sm:text-xs text-slate-500">Belum ada peserta</span>
                </>
              )
            ) : (
              <>
                <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
                  {totalMadrasah}
                </span>
                <span className="text-[11px] sm:text-xs text-slate-500">lembaga</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              {isLembaga ? 'Peserta MI Anda' : 'Peserta Aktif'}
            </span>
            <Users className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {activeParticipants.length}
            </span>
            <span className="text-[11px] sm:text-xs text-slate-500">
              {verifiedParticipants.length} verif
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              Kategori Selesai
            </span>
            <ClipboardCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl sm:text-3xl font-bold font-mono-num text-slate-900">
              {completedCategories}
            </span>
            <span className="text-[11px] sm:text-xs font-mono-num text-slate-500">
              / {totalCategories} Pa·Pi
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              Pemimpin Klasemen
            </span>
            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="mt-2 sm:mt-3">
            {leader && leader.totalPoints > 0 ? (
              <>
                <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {leader.madrasah.name}
                </div>
                <div className="text-[11px] sm:text-xs font-mono-num text-slate-600 mt-0.5 truncate">
                  {leader.totalPoints} pt · {leader.gold}E {leader.silver}P {leader.bronze}Pr
                </div>
              </>
            ) : (
              <div className="text-xs sm:text-sm text-slate-500">Belum ada medali</div>
            )}
          </div>
        </div>
      </section>

      {/* Role-Aware Thumb-Zone Quick Menu */}
      {availableQuickTiles.length > 0 && (
        <section aria-label="Menu Cepat Fitur" className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Akses Cepat Menu</h2>
            <span className="text-xs text-slate-500">Ketuk untuk membuka fitur</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
            {availableQuickTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => onNavigate(tile.id)}
                  className="min-h-[60px] bg-white hover:bg-slate-50 active:scale-[0.99] border border-slate-200 rounded-2xl sm:rounded-xl p-3 sm:p-4 text-left flex items-center gap-3 transition-all cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      <span className="sm:hidden">{tile.mobileTitle}</span>
                      <span className="hidden sm:inline">{tile.title}</span>
                    </div>
                    <p className="hidden sm:block text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {tile.desc}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 sm:hidden" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Standings Preview & Juknis Schedule */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Klasemen Kontingen Sementara
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Poin Juknis: Juara 1 (5) · Juara 2 (3) · Juara 3 (1)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('standings')}
              className="min-h-[40px] px-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 flex items-center cursor-pointer"
            >
              Semua
            </button>
          </div>

          {standings.length === 0 ? (
            <div className="py-10 text-center text-xs sm:text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
              Data kejuaraan umum masih kosong karena belum ada data peserta terdaftar.
            </div>
          ) : (
            <>
              {/* Mobile Zero-Horizontal-Scroll Standings List */}
              <div className="sm:hidden divide-y divide-slate-100">
                {standings.slice(0, 6).map((row) => {
                  const hasScore = row.totalPoints > 0 || row.totalMedals > 0 || row.harapan > 0;
                  return (
                    <div
                      key={row.madrasah.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 text-xs font-mono-num font-bold text-slate-500 shrink-0">
                          {hasScore ? `#${row.rank}` : '—'}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {row.madrasah.name}
                          </div>
                          <div className="text-[11px] font-mono-num text-slate-500">
                            <span className="text-amber-700 font-semibold">{row.gold} Emas</span>
                            <span aria-hidden="true"> · </span>
                            <span>{row.silver} Perak</span>
                            <span aria-hidden="true"> · </span>
                            <span className="text-orange-700">{row.bronze} Prg</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono-num text-emerald-700">
                          {row.totalPoints}
                        </div>
                        <div className="text-[10px] text-slate-400">poin</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop/Tablet 6-Column Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Peringkat</th>
                      <th className="py-2.5 px-3">Lembaga MI</th>
                      <th className="py-2.5 px-2 text-right">Emas</th>
                      <th className="py-2.5 px-2 text-right">Perak</th>
                      <th className="py-2.5 px-2 text-right">Perunggu</th>
                      <th className="py-2.5 pl-3 text-right">Total Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {standings.slice(0, 6).map((row) => {
                      const hasScore = row.totalPoints > 0 || row.totalMedals > 0 || row.harapan > 0;
                      return (
                        <tr key={row.madrasah.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 pr-3 font-mono-num font-semibold text-slate-700">
                            {hasScore ? `#${row.rank}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {row.madrasah.name}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num text-amber-700 font-semibold">
                            {row.gold}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num text-slate-600 font-semibold">
                            {row.silver}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono-num text-orange-700 font-semibold">
                            {row.bronze}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono-num font-bold text-emerald-700">
                            {row.totalPoints}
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

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Tahapan Jadwal Porseni 2027
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                {allowedTabs.includes('schedule')
                  ? 'Dapat diubah melalui menu Tahapan & Jadwal Admin'
                  : 'Jadwal resmi pelaksanaan kegiatan'}
              </p>
            </div>
            {allowedTabs.includes('schedule') ? (
              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="min-h-[38px] px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Atur Jadwal
              </button>
            ) : (
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {scheduleItems.map((item) => (
              <div
                key={`${item.no}-${item.kegiatan}`}
                className="py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-4 text-sm"
              >
                <div className="flex items-start gap-2">
                  <span className="font-mono-num text-xs font-semibold text-slate-400 pt-0.5 shrink-0">
                    {String(item.no).padStart(2, '0')}.
                  </span>
                  <span className="text-slate-800 text-xs sm:text-sm leading-snug">
                    {item.kegiatan}
                  </span>
                </div>
                <span className="text-[11px] sm:text-xs font-mono-num text-emerald-700 sm:text-slate-600 whitespace-nowrap shrink-0 pl-6 sm:pl-0 sm:pt-0.5 font-medium sm:font-normal">
                  {item.waktu}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cabang Directory: Tab Switcher on Mobile (< lg), Side-by-Side on Desktop (lg+) */}
      <section className="space-y-3">
        <div className="lg:hidden flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          <button
            type="button"
            onClick={() => setMobileBranchTab('olahraga')}
            className={`flex-1 min-h-[40px] py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mobileBranchTab === 'olahraga'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Olahraga (10 Cabor)
          </button>
          <button
            type="button"
            onClick={() => setMobileBranchTab('seni')}
            className={`flex-1 min-h-[40px] py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              mobileBranchTab === 'seni'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Seni (9 Casen)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Cabor Panel */}
          <div
            className={`bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 ${
              mobileBranchTab === 'olahraga' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  10 Cabang Olahraga (Juara I, II, III)
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Voly Mini, Tenis Meja, Bulutangkis &amp; Futsal menerapkan Juara III Bersama
                </p>
              </div>
              {allowedTabs.includes('matches') && (
                <button
                  type="button"
                  onClick={() => onNavigate('matches')}
                  className="min-h-[36px] text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Input Kejuaraan
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              {sportBranches.map((b, i) => {
                const count = activeParticipants.filter((p) => p.branchId === b.id).length;
                const sched = getEffectiveBranchSchedule(b, db.branchSchedules);
                return (
                  <div
                    key={b.id}
                    className="py-2.5 flex items-start sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-xs text-slate-400 shrink-0">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="font-medium text-slate-900 text-xs sm:text-sm">
                          {b.name}
                        </span>
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 pl-6 sm:pl-6 mt-0.5">
                        {sched.venue} · {sched.dayName}, {sched.dateText} · {sched.timeText}
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-medium text-slate-700 whitespace-nowrap shrink-0 pt-0.5 sm:pt-0">
                      {count} peserta
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Casen Panel */}
          <div
            className={`bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 ${
              mobileBranchTab === 'seni' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  9 Cabang Seni (Penilaian 2 Juri)
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Juara I, II, III dan Harapan I, II, III Putra &amp; Putri
                </p>
              </div>
              {allowedTabs.includes('judging') && (
                <button
                  type="button"
                  onClick={() => onNavigate('judging')}
                  className="min-h-[36px] text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Penilaian Lomba
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              {artBranches.map((b, i) => {
                const count = activeParticipants.filter((p) => p.branchId === b.id).length;
                const sched = getEffectiveBranchSchedule(b, db.branchSchedules);
                return (
                  <div
                    key={b.id}
                    className="py-2.5 flex items-start sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-xs text-slate-400 shrink-0">
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="font-medium text-slate-900 text-xs sm:text-sm">
                          {b.name}
                        </span>
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 pl-6 sm:pl-6 mt-0.5">
                        {b.criteria.length} kriteria · {sched.venue} · {sched.dayName},{' '}
                        {sched.dateText} · {sched.timeText}
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-medium text-slate-700 whitespace-nowrap shrink-0 pt-0.5 sm:pt-0">
                      {count} peserta
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
