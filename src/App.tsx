import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  ClipboardList,
  FileCheck,
  IdCard,
  LayoutDashboard,
  LogOut,
  Medal,
  Menu,
  RotateCcw,
  Swords,
  Trophy,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import AuthGateView from './components/AuthGateView.tsx';
import type { BatchParticipantEntry } from './components/RegistrationView.tsx';

const CertificatesView = lazy(() => import('./components/CertificatesView.tsx'));
const DashboardView = lazy(() => import('./components/DashboardView.tsx'));
const DocumentsView = lazy(() => import('./components/DocumentsView.tsx'));
const JudgingView = lazy(() => import('./components/JudgingView.tsx'));
const MatchScoringView = lazy(() => import('./components/MatchScoringView.tsx'));
const ParticipantCardsView = lazy(() => import('./components/ParticipantCardsView.tsx'));
const RecapView = lazy(() => import('./components/RecapView.tsx'));
const RegistrationView = lazy(() => import('./components/RegistrationView.tsx'));
const ScheduleSettingsView = lazy(() => import('./components/ScheduleSettingsView.tsx'));
const StandingsView = lazy(() => import('./components/StandingsView.tsx'));
const UsersView = lazy(() => import('./components/UsersView.tsx'));
import { JADWAL_PORSENI, PORSENI_LOGO_URL, getBranchById } from './data/juknis.ts';
import { createInitialSeedDatabase } from './data/seed.ts';
import type {
  BeritaAcaraMeta,
  BranchChampionshipEntry,
  BranchScheduleConfig,
  CategoryGender,
  CertificateSettings,
  CriteriaScoreEntry,
  Madrasah,
  MatchRecord,
  Participant,
  ParticipantCardSettings,
  PorseniDatabase,
  SKConfig,
  ScheduleStageItem,
  UserAccount,
} from './types.ts';
import {
  ROLE_LABELS,
  canDeleteParticipant,
  canEditCertificateTemplate,
  canEditSkDocument,
  canVerifyParticipantStatus,
  getAllowedFieldScope,
  getAllowedTabsForUser,
  type NavTab,
} from './utils/roles.ts';
import {
  type AllBranchWinnerItem,
  type GeneralStandingRow,
  computeAllResultsAndStandings,
} from './utils/scoring.ts';

interface NavItem {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Beranda', mobileLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'registration', label: 'Pendaftaran Kolektif', mobileLabel: 'Daftar', icon: UserPlus },
  { id: 'recap', label: 'Rekap Peserta', mobileLabel: 'Rekap', icon: ClipboardList },
  { id: 'cards', label: 'Kartu Peserta', mobileLabel: 'Kartu', icon: IdCard },
  { id: 'judging', label: 'Penilaian Lomba', mobileLabel: 'Nilai', icon: Medal },
  { id: 'matches', label: 'Input Kejuaraan', mobileLabel: 'Kejuaraan', icon: Swords },
  { id: 'standings', label: 'Juara Umum', mobileLabel: 'Medali', icon: Trophy },
  { id: 'documents', label: 'Berita Acara & SK', mobileLabel: 'Dokumen', icon: FileCheck },
  { id: 'certificates', label: 'Cetak E-Sertifikat', mobileLabel: 'Piagam', icon: Award },
  { id: 'schedule', label: 'Tahapan & Jadwal', mobileLabel: 'Jadwal', icon: Calendar },
  { id: 'users', label: 'Akun Pengguna', mobileLabel: 'Akun', icon: UserCog },
];

interface ServerDbPayload {
  db: PorseniDatabase;
  standings: GeneralStandingRow[];
  branchResults: AllBranchWinnerItem[];
  storageMode?: 'kv_rest' | 'tmp' | 'local_disk';
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [db, setDb] = useState<PorseniDatabase>(() => createInitialSeedDatabase());
  const [serverStandings, setServerStandings] = useState<GeneralStandingRow[] | null>(null);
  const [serverBranchResults, setServerBranchResults] = useState<AllBranchWinnerItem[] | null>(null);
  const [storageMode, setStorageMode] = useState<'kv_rest' | 'tmp' | 'local_disk' | null>(null);
  const [usersSyncVersion, setUsersSyncVersion] = useState(0);
  const [confirmResetSeedOpen, setConfirmResetSeedOpen] = useState(false);
  const [resettingSeed, setResettingSeed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const latestRevisionRef = useRef<number>(0);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setCurrentUser(null);
    setActiveTab('dashboard');
    setServerStandings(null);
    setServerBranchResults(null);
    setStorageMode(null);
    setConfirmResetSeedOpen(false);
    setSyncError(null);
    latestRevisionRef.current = 0;
  }, []);

  const applyServerPayload = useCallback((payload: ServerDbPayload, force = false) => {
    const incomingRev = typeof payload.db?.revision === 'number' ? payload.db.revision : 0;
    if (!force && incomingRev > 0 && incomingRev < latestRevisionRef.current) {
      return;
    }
    if (incomingRev > 0) {
      latestRevisionRef.current = incomingRev;
    }
    setDb(payload.db);
    setServerStandings(payload.standings);
    setServerBranchResults(payload.branchResults);
    if (payload.storageMode) {
      setStorageMode(payload.storageMode);
    }
    setSyncError(null);
  }, []);

  const pullLatestDb = useCallback(
    async (showLoader = false) => {
      if (!authToken) return;
      if (showLoader) setLoading(true);
      try {
        const res = await fetch('/api/db', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleLogout();
          return;
        }
        if (!res.ok) throw new Error('Gagal memuat data Porseni');
        const payload = (await res.json()) as ServerDbPayload;
        applyServerPayload(payload);
      } catch {
        setSyncError('Gagal memuat data dari server.');
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [authToken, applyServerPayload, handleLogout]
  );

  // Initial load + Real-time WebSocket sync (with automatic serverless revision sync fallback)
  useEffect(() => {
    if (!authToken || !currentUser) return;
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let fallbackPollTimer: number | null = null;
    let retryAttempt = 0;
    let consecutiveFailuresWithoutOpen = 0;

    void pullLatestDb(true);

    const checkRevisionAndSync = async () => {
      if (!active || document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/db/revision', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          if (active) handleLogout();
          return;
        }
        if (!res.ok) return;
        const info = (await res.json()) as {
          revision?: number;
          storageMode?: 'kv_rest' | 'tmp' | 'local_disk';
        };
        if (info.storageMode && active) setStorageMode(info.storageMode);
        if (
          typeof info.revision === 'number' &&
          info.revision > latestRevisionRef.current &&
          active
        ) {
          await pullLatestDb(false);
        }
      } catch {
        // Silent retry on next cycle or visibility change
      }
    };

    const startFallbackSync = () => {
      if (fallbackPollTimer !== null) return;
      fallbackPollTimer = window.setInterval(() => {
        void checkRevisionAndSync();
      }, 3500);
    };

    const stopFallbackSync = () => {
      if (fallbackPollTimer !== null) {
        window.clearInterval(fallbackPollTimer);
        fallbackPollTimer = null;
      }
    };

    const connectWs = () => {
      if (!active) return;
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProtocol}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`;
      let opened = false;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        startFallbackSync();
        return;
      }

      ws.onopen = () => {
        opened = true;
        retryAttempt = 0;
        consecutiveFailuresWithoutOpen = 0;
        stopFallbackSync();
      };

      ws.onmessage = (event) => {
        if (!active || typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data) as
            | ({ type: 'db:sync' } & ServerDbPayload)
            | { type: 'users:sync'; revision?: number };
          if (msg.type === 'db:sync' && msg.db) {
            applyServerPayload(msg);
          } else if (msg.type === 'users:sync') {
            setUsersSyncVersion((v) => v + 1);
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = (evt) => {
        ws = null;
        if (!active) return;
        if (evt.code === 4001) {
          handleLogout();
          return;
        }
        if (!opened) {
          consecutiveFailuresWithoutOpen += 1;
          if (consecutiveFailuresWithoutOpen >= 2) {
            // Serverless runtime (e.g. Vercel) doesn't support persistent WS upgrades: use revision sync
            startFallbackSync();
            return;
          }
        }
        const delayMs = Math.min(10000, 1000 * Math.pow(2, retryAttempt));
        retryAttempt += 1;
        reconnectTimer = window.setTimeout(connectWs, delayMs);
      };

      ws.onerror = () => {
        // onclose handles cleanup and fallback
      };
    };

    connectWs();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkRevisionAndSync();
      }
    };
    const handleOnline = () => {
      void checkRevisionAndSync();
      if (!ws && consecutiveFailuresWithoutOpen < 2) {
        connectWs();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      active = false;
      stopFallbackSync();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [authToken, currentUser, applyServerPayload, handleLogout, pullLatestDb]);

  async function apiRequest(
    url: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown
  ): Promise<{ ok: boolean; error?: string; payload?: ServerDbPayload }> {
    if (!authToken) return { ok: false, error: 'Sesi tidak valid.' };
    setSyncError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      if (res.status === 401) {
        handleLogout();
        return { ok: false, error: 'Sesi berakhir. Silakan masuk kembali.' };
      }
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Gagal menyimpan perubahan.';
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      if (data && data.db) {
        applyServerPayload(data as ServerDbPayload, true);
        return { ok: true, payload: data as ServerDbPayload };
      }
      return { ok: true };
    } catch {
      const msg = 'Gagal terhubung ke server.';
      setSyncError(msg);
      return { ok: false, error: msg };
    }
  }

  async function handleBatchRegister(
    madrasahId: string,
    entries: BatchParticipantEntry[]
  ): Promise<string | null> {
    const res = await apiRequest('/api/participants/batch', 'POST', { madrasahId, entries });
    return res.ok ? null : res.error ?? 'Gagal mendaftarkan peserta.';
  }

  async function handleUpdateParticipant(participantId: string, patch: Partial<Participant>) {
    const prevDb = db;
    const prevStandings = serverStandings;
    const prevResults = serverBranchResults;
    setDb((cur) => ({
      ...cur,
      participants: cur.participants.map((p) =>
        p.id === participantId ? { ...p, ...patch } : p
      ),
    }));
    const res = await apiRequest(`/api/participants/${participantId}`, 'PATCH', patch);
    if (!res.ok) {
      setDb(prevDb);
      setServerStandings(prevStandings);
      setServerBranchResults(prevResults);
    }
  }

  async function handleDeleteParticipant(participantId: string) {
    if (currentUser?.role !== 'admin') {
      setSyncError('Hanya Admin yang dapat menghapus data peserta.');
      return;
    }
    const prevDb = db;
    const prevStandings = serverStandings;
    const prevResults = serverBranchResults;
    setServerStandings(null);
    setServerBranchResults(null);
    setDb((cur) => {
      const nextScores = { ...cur.scores };
      delete nextScores[participantId];
      return {
        ...cur,
        participants: cur.participants.filter((p) => p.id !== participantId),
        scores: nextScores,
        matches: cur.matches.filter(
          (m) =>
            m.participantAId !== participantId &&
            m.participantBId !== participantId &&
            m.winnerId !== participantId
        ),
      };
    });
    const res = await apiRequest(`/api/participants/${participantId}`, 'DELETE');
    if (!res.ok) {
      setDb(prevDb);
      setServerStandings(prevStandings);
      setServerBranchResults(prevResults);
    }
  }

  async function handleDeleteAllParticipants(madrasahId?: string): Promise<string | null> {
    if (currentUser?.role !== 'admin') {
      return 'Hanya Admin yang dapat menghapus data peserta.';
    }
    const prevDb = db;
    const prevStandings = serverStandings;
    const prevResults = serverBranchResults;
    setServerStandings(null);
    setServerBranchResults(null);
    setDb((cur) => {
      if (!madrasahId) {
        return {
          ...cur,
          participants: [],
          scores: {},
          matches: [],
          championships: {},
        };
      }
      const deletedIds = new Set(
        cur.participants.filter((p) => p.madrasahId === madrasahId).map((p) => p.id)
      );
      const nextScores = { ...cur.scores };
      for (const pid of deletedIds) delete nextScores[pid];
      return {
        ...cur,
        participants: cur.participants.filter((p) => p.madrasahId !== madrasahId),
        scores: nextScores,
        matches: cur.matches.filter(
          (m) =>
            (!m.participantAId || !deletedIds.has(m.participantAId)) &&
            (!m.participantBId || !deletedIds.has(m.participantBId)) &&
            (!m.winnerId || !deletedIds.has(m.winnerId))
        ),
      };
    });

    const url = madrasahId
      ? `/api/participants?madrasahId=${encodeURIComponent(madrasahId)}`
      : '/api/participants';
    const res = await apiRequest(url, 'DELETE');
    if (!res.ok) {
      setDb(prevDb);
      setServerStandings(prevStandings);
      setServerBranchResults(prevResults);
    }
    return res.ok ? null : res.error ?? 'Gagal menghapus semua data siswa.';
  }

  async function handleRandomizeDraw(branchId: string, category: 'all' | CategoryGender) {
    await apiRequest('/api/participants/randomize-draw', 'POST', { branchId, category });
  }

  async function handleCreateMadrasah(data: Omit<Madrasah, 'id'>): Promise<string | null> {
    const res = await apiRequest('/api/madrasahs', 'POST', data);
    if (!res.ok || !res.payload) return null;
    const list = res.payload.db.madrasahs;
    return list[list.length - 1]?.id ?? null;
  }

  async function handleUpdateMadrasah(id: string, patch: Partial<Madrasah>) {
    await apiRequest(`/api/madrasahs/${id}`, 'PUT', patch);
  }

  async function handleSaveScores(
    branchId: string,
    category: CategoryGender,
    payload: { scoresPatch?: Record<string, CriteriaScoreEntry>; resetBranch?: boolean }
  ) {
    const prevDb = db;
    const prevStandings = serverStandings;
    const prevResults = serverBranchResults;
    setServerStandings(null);
    setServerBranchResults(null);
    setDb((cur) => {
      const nextScores = { ...cur.scores };
      if (payload.resetBranch) {
        for (const p of cur.participants) {
          if (p.branchId === branchId && p.category === category) {
            delete nextScores[p.id];
          }
        }
      } else if (payload.scoresPatch) {
        Object.assign(nextScores, payload.scoresPatch);
      }
      return { ...cur, scores: nextScores };
    });
    const res = await apiRequest('/api/scores/branch', 'PUT', {
      branchId,
      category,
      ...payload,
    });
    if (!res.ok) {
      setDb(prevDb);
      setServerStandings(prevStandings);
      setServerBranchResults(prevResults);
    }
  }

  async function handleSaveMatches(
    branchId: string,
    category: CategoryGender,
    matches: MatchRecord[]
  ) {
    await apiRequest('/api/matches/branch', 'PUT', { branchId, category, matches });
  }

  async function handleSaveChampionship(
    branchId: string,
    category: CategoryGender,
    payload: { entry?: Partial<BranchChampionshipEntry>; reset?: boolean }
  ): Promise<string | null> {
    const res = await apiRequest('/api/championships/branch', 'PUT', {
      branchId,
      category,
      ...payload,
    });
    return res.ok ? null : res.error ?? 'Gagal menyimpan hasil kejuaraan.';
  }

  async function handleSaveBeritaAcara(meta: BeritaAcaraMeta) {
    await apiRequest('/api/documents/berita-acara', 'PUT', meta);
  }

  async function handleSaveSk(skConfig: SKConfig) {
    await apiRequest('/api/documents/sk', 'PUT', skConfig);
  }

  async function handleSaveCertSettings(certSettings: CertificateSettings) {
    await apiRequest('/api/certificates/settings', 'PUT', certSettings);
  }

  async function handleSaveCardSettings(cardSettings: ParticipantCardSettings): Promise<string | null> {
    const res = await apiRequest('/api/participant-cards/settings', 'PUT', cardSettings);
    return res.ok ? null : res.error ?? 'Gagal menyimpan pengaturan kartu peserta.';
  }

  async function handleSaveDrawNumbers(
    branchId: string,
    category: CategoryGender,
    assignments: Array<{ participantId: string; drawNumber: number | null; bibNumber?: string }>
  ): Promise<string | null> {
    const res = await apiRequest('/api/participants/draw-numbers', 'PUT', {
      branchId,
      category,
      assignments,
    });
    return res.ok ? null : res.error ?? 'Gagal menyimpan nomor peserta TM.';
  }

  async function handleSaveSchedule(scheduleItems: ScheduleStageItem[]): Promise<string | null> {
    const res = await apiRequest('/api/schedule', 'PUT', { scheduleItems });
    return res.ok ? null : res.error ?? 'Gagal menyimpan jadwal.';
  }

  async function handleSaveBranchSchedules(
    branchSchedules: Record<string, BranchScheduleConfig>,
    reset?: boolean
  ): Promise<string | null> {
    const res = await apiRequest('/api/branch-schedules', 'PUT', {
      branchSchedules,
      reset,
    });
    return res.ok ? null : res.error ?? 'Gagal menyimpan jadwal pertandingan & lomba.';
  }

  async function handleResetSeed() {
    setResettingSeed(true);
    try {
      await apiRequest('/api/db/reset-seed', 'POST');
      setConfirmResetSeedOpen(false);
    } finally {
      setResettingSeed(false);
    }
  }

  const fallbackComputed = useMemo(
    () =>
      computeAllResultsAndStandings(
        db.madrasahs,
        db.participants,
        db.scores,
        db.matches,
        db.championships
      ),
    [db.madrasahs, db.participants, db.scores, db.matches, db.championships]
  );

  const standings = serverStandings ?? fallbackComputed.standings;
  const branchResults = serverBranchResults ?? fallbackComputed.branchResults;

  if (!authToken || !currentUser) {
    return (
      <AuthGateView
        onAuthenticated={(token, user) => {
          setAuthToken(token);
          setCurrentUser(user);
          setActiveTab('dashboard');
        }}
      />
    );
  }

  const allowedTabs = getAllowedTabsForUser(currentUser);
  const allowedField = getAllowedFieldScope(currentUser.role);
  const assignedBranch = currentUser.branchId ? getBranchById(currentUser.branchId) : undefined;
  const userRoleLabel = assignedBranch
    ? `Koordinator ${assignedBranch.shortName}`
    : ROLE_LABELS[currentUser.role];
  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => allowedTabs.includes(item.id));
  const safeActiveTab = allowedTabs.includes(activeTab) ? activeTab : 'dashboard';
  const activeNav =
    visibleNavItems.find((item) => item.id === safeActiveTab) ?? visibleNavItems[0];

  // Pick up to 4 priority destinations for the mobile bottom bar (+ Menu drawer button when needed)
  const mobilePriorityIds: NavTab[] = [
    'dashboard',
    'registration',
    'cards',
    'recap',
    'judging',
    'matches',
    'standings',
    'certificates',
  ];
  const mobileBarItems = visibleNavItems
    .filter((item) => mobilePriorityIds.includes(item.id))
    .slice(0, visibleNavItems.length > 4 ? 4 : visibleNavItems.length);

  const quickCta = allowedTabs.includes('registration')
    ? {
        target: (safeActiveTab === 'registration' ? 'certificates' : 'registration') as NavTab,
        label:
          safeActiveTab === 'registration' ? 'Buka E-Sertifikat' : 'Daftar Kolektif',
      }
    : allowedTabs.includes('judging')
    ? {
        target: (safeActiveTab === 'judging' ? 'standings' : 'judging') as NavTab,
        label: safeActiveTab === 'judging' ? 'Pantau Medali' : 'Penilaian Lomba',
      }
    : {
        target: (safeActiveTab === 'matches' ? 'standings' : 'matches') as NavTab,
        label: safeActiveTab === 'matches' ? 'Pantau Medali' : 'Input Kejuaraan',
      };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <img
            src={PORSENI_LOGO_URL}
            alt="Logo Porseni MI Sukosewu 2027"
            className="w-10 h-10 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">PORSENI MI 2027</div>
            <div className="text-xs text-slate-500 truncate">Kec. Sukosewu</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = safeActiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 text-xs space-y-3">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900 truncate">{currentUser.fullName}</div>
            <div className="text-emerald-700 font-medium truncate">
              {userRoleLabel}
            </div>
            <div className="text-slate-400 font-mono-num truncate">@{currentUser.username}</div>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => setConfirmResetSeedOpen(true)}
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Data Contoh
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-red-600 hover:text-red-700 font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar Akun
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={PORSENI_LOGO_URL}
                  alt="Logo Porseni"
                  className="w-8 h-8 object-contain"
                />
                <span className="text-sm font-bold text-slate-900">PORSENI MI 2027</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = safeActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-800 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-100 text-xs space-y-2.5">
              <div className="font-semibold text-slate-900 truncate">{currentUser.fullName}</div>
              <div className="text-emerald-700 font-medium">{userRoleLabel}</div>
              {currentUser.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConfirmResetSeedOpen(true);
                  }}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-slate-600 font-medium cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Data Contoh
                </button>
              )}
              <div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-red-600 font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Keluar Akun
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (compact on mobile, sticky on desktop) */}
        <header className="no-print bg-white border-b border-slate-200 px-4 py-2.5 lg:px-6 lg:py-3.5 flex items-center justify-between gap-3 lg:sticky lg:top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Porseni MI Sukosewu 2027</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{activeNav?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {syncError && (
              <span className="hidden sm:inline text-xs text-red-600">{syncError}</span>
            )}
            <button
              type="button"
              onClick={() => setActiveTab(quickCta.target)}
              className="min-h-[40px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {quickCta.label}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-3.5 pt-4 pb-20 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {currentUser.role === 'admin' && storageMode === 'tmp' && (
            <div className="no-print mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Penyimpanan Vercel Belum Permanen (/tmp):</strong> Database Redis/KV belum
                dihubungkan di dashboard Vercel, sehingga data yang dihapus atau diubah dapat kembali
                ke data awal setelah server idle beberapa menit. Hubungkan{' '}
                <strong>Upstash Redis / Vercel KV</strong> pada menu <strong>Storage</strong> di
                project Vercel Anda lalu redeploy agar seluruh perubahan tersimpan permanen.
              </div>
            </div>
          )}
          {loading ? (
            <div className="space-y-4">
              <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((k) => (
                  <div
                    key={k}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="space-y-4">
                  <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
                  <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
                </div>
              }
            >
              {safeActiveTab === 'dashboard' ? (
                <DashboardView
                  db={db}
                  currentUser={currentUser}
                  allowedTabs={allowedTabs}
                  standings={standings}
                  branchResults={branchResults}
                  onNavigate={setActiveTab}
                />
              ) : safeActiveTab === 'registration' ? (
                <RegistrationView
                  db={db}
                  currentUser={currentUser}
                  onBatchRegister={handleBatchRegister}
                  onUpdateParticipant={handleUpdateParticipant}
                  onDeleteParticipant={handleDeleteParticipant}
                  onDeleteAllParticipants={handleDeleteAllParticipants}
                  onCreateMadrasah={handleCreateMadrasah}
                  onUpdateMadrasah={handleUpdateMadrasah}
                />
              ) : safeActiveTab === 'recap' ? (
                <RecapView
                  db={db}
                  allowedField={allowedField}
                  allowedBranchId={currentUser.branchId}
                  canViewFullRecaps={currentUser.role === 'admin' || currentUser.role === 'panitia'}
                  canVerifyStatus={canVerifyParticipantStatus(currentUser.role)}
                  canDeleteParticipants={canDeleteParticipant(currentUser.role)}
                  onUpdateParticipant={handleUpdateParticipant}
                  onDeleteParticipant={handleDeleteParticipant}
                  onDeleteAllParticipants={handleDeleteAllParticipants}
                  onRandomizeDraw={handleRandomizeDraw}
                />
              ) : safeActiveTab === 'cards' ? (
                <ParticipantCardsView
                  db={db}
                  currentUser={currentUser}
                  onSaveCardSettings={handleSaveCardSettings}
                  onSaveDrawNumbers={handleSaveDrawNumbers}
                  onRandomizeDraw={handleRandomizeDraw}
                />
              ) : safeActiveTab === 'judging' ? (
                <JudgingView
                  db={db}
                  allowedBranchId={currentUser.branchId}
                  onSaveScores={handleSaveScores}
                />
              ) : safeActiveTab === 'matches' ? (
                <MatchScoringView
                  db={db}
                  allowedField={allowedField}
                  allowedBranchId={currentUser.branchId}
                  onSaveMatches={handleSaveMatches}
                  onSaveScores={handleSaveScores}
                  onSaveChampionship={handleSaveChampionship}
                />
              ) : safeActiveTab === 'standings' ? (
                <StandingsView
                  standings={standings}
                  branchResults={branchResults}
                  branchSchedules={db.branchSchedules}
                />
              ) : safeActiveTab === 'documents' ? (
                <DocumentsView
                  db={db}
                  allowedField={allowedField}
                  allowedBranchId={currentUser.branchId}
                  canEditSk={canEditSkDocument(currentUser.role)}
                  onSaveBeritaAcara={handleSaveBeritaAcara}
                  onSaveSk={handleSaveSk}
                  standings={standings}
                  branchResults={branchResults}
                />
              ) : safeActiveTab === 'certificates' ? (
                <CertificatesView
                  db={db}
                  canEditTemplate={canEditCertificateTemplate(currentUser.role)}
                  lockedMadrasahId={
                    currentUser.role === 'lembaga' ? currentUser.madrasahId : undefined
                  }
                  onSaveCertSettings={handleSaveCertSettings}
                  branchResults={branchResults}
                />
              ) : safeActiveTab === 'schedule' ? (
                <ScheduleSettingsView
                  scheduleItems={db.scheduleItems ?? JADWAL_PORSENI}
                  branchSchedules={db.branchSchedules}
                  onSaveSchedule={handleSaveSchedule}
                  onSaveBranchSchedules={handleSaveBranchSchedules}
                />
              ) : (
                <UsersView
                  token={authToken}
                  currentUser={currentUser}
                  madrasahs={db.madrasahs}
                  syncVersion={usersSyncVersion}
                />
              )}
            </Suspense>
          )}
        </main>

        {/* Confirm Reset Seed Modal */}
        {confirmResetSeedOpen && (
          <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Reset ke Data Contoh Porseni?
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Tindakan ini akan mengembalikan 24 peserta contoh, nilai contoh, dan hasil
                    pertandingan awal. Gunakan hanya untuk uji coba.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={resettingSeed}
                  onClick={() => setConfirmResetSeedOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={resettingSeed}
                  onClick={() => void handleResetSeed()}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {resettingSeed ? 'Mereset...' : 'Ya, Reset Data Contoh'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Navigasi Cepat Seluler"
          className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 h-14 px-1"
        >
          <div
            className="h-full grid items-center"
            style={{
              gridTemplateColumns: `repeat(${
                visibleNavItems.length > 4 ? mobileBarItems.length + 1 : mobileBarItems.length
              }, minmax(0, 1fr))`,
            }}
          >
            {mobileBarItems.map((item) => {
              const Icon = item.icon;
              const isActive = safeActiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                    isActive ? 'text-emerald-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
            {visibleNavItems.length > 4 && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <Menu className="w-5 h-5 shrink-0" />
                <span className="text-[11px] leading-tight whitespace-nowrap">Menu</span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
