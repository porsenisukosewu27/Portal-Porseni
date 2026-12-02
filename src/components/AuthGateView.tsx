import { useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  LogIn,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { PORSENI_EVENT_INFO, PORSENI_LOGO_URL } from '../data/juknis.ts';
import type { UserAccount } from '../types.ts';

interface AuthGateViewProps {
  onAuthenticated: (token: string, user: UserAccount) => void;
}

interface AuthStatusResponse {
  needsBootstrap: boolean;
  hasEnvPasscode: boolean;
  madrasahs: Array<{ id: string; name: string; nsm?: string }>;
}

interface PublicStandingItem {
  rank: number;
  madrasahId: string;
  madrasahName: string;
  gold: number;
  silver: number;
  bronze: number;
  harapan: number;
  totalMedals: number;
  totalPoints: number;
  sportPoints: number;
  artPoints: number;
}

interface PublicStandingsResponse {
  eventTitle: string;
  executionWindow: string;
  standings: PublicStandingItem[];
  completedCategories: number;
  totalCategories: number;
}

export default function AuthGateView({ onAuthenticated }: AuthGateViewProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [publicStandings, setPublicStandings] = useState<PublicStandingsResponse | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [portalTab, setPortalTab] = useState<'login' | 'standings'>('login');

  // Bootstrap Admin state
  const [bootUsername, setBootUsername] = useState('admin');
  const [bootFullName, setBootFullName] = useState('Administrator Porseni');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/auth/status').then((r) => r.json()),
      fetch('/api/public/standings').then((r) => r.json()),
    ])
      .then(([authData, standingsData]: [AuthStatusResponse, PublicStandingsResponse]) => {
        if (!active) return;
        setStatus(authData);
        setPublicStandings(standingsData);
        setLoadingInit(false);
      })
      .catch(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleBootstrapAdmin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (bootPassword.length < 6) {
      setFeedback({ type: 'err', text: 'Password Admin minimal 6 karakter.' });
      return;
    }
    if (bootPassword !== bootConfirm) {
      setFeedback({ type: 'err', text: 'Konfirmasi password tidak sama.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: bootUsername,
          fullName: bootFullName,
          password: bootPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal membuat akun Admin.' });
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Login gagal.' });
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setFeedback({ type: 'err', text: 'Tidak dapat terhubung ke server.' });
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingInit) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="h-12 w-12 bg-slate-100 rounded-xl animate-pulse mx-auto" />
          <div className="h-5 bg-slate-100 rounded animate-pulse w-2/3 mx-auto" />
          <div className="h-32 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-5xl w-full mx-auto my-auto space-y-6">
        {/* Header Brand Strip */}
        <header className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 shrink-0 rounded-xl bg-slate-50 border border-slate-200 p-1.5 flex items-center justify-center">
              <img
                src={PORSENI_LOGO_URL}
                alt="Logo Porseni MI Kecamatan Sukosewu 2027"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Portal Porseni MI Sukosewu 2027
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Akses terpadu Admin, Panitia, Lembaga MI, dan Koordinator Bidang Olahraga &amp; Seni.
              </p>
            </div>
          </div>

          {!status?.needsBootstrap && (
            <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPortalTab('login');
                  setFeedback(null);
                }}
                className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  portalTab === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortalTab('standings');
                  setFeedback(null);
                }}
                className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                  portalTab === 'standings'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pantau Medali
              </button>
            </div>
          )}
        </header>

        {/* First-run Admin Bootstrap */}
        {status?.needsBootstrap ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Aktivasi Akun Administrator Pertama
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Belum ada akun Admin yang terdaftar. Buat password Admin utama sekarang untuk
                    mulai mengelola Panitia, Lembaga MI, dan Koordinator Bidang.
                  </p>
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
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              <form onSubmit={handleBootstrapAdmin} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Username Admin
                    </label>
                    <input
                      required
                      type="text"
                      value={bootUsername}
                      onChange={(e) => setBootUsername(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nama Lengkap Admin
                    </label>
                    <input
                      required
                      type="text"
                      value={bootFullName}
                      onChange={(e) => setBootFullName(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Password Baru (Min. 6 Karakter)
                    </label>
                    <input
                      required
                      type="password"
                      value={bootPassword}
                      onChange={(e) => setBootPassword(e.target.value)}
                      placeholder="Masukkan password Admin"
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Ulangi Password
                    </label>
                    <input
                      required
                      type="password"
                      value={bootConfirm}
                      onChange={(e) => setBootConfirm(e.target.value)}
                      placeholder="Ketik ulang password"
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    {submitting ? 'Menyimpan...' : 'Buat Akun Admin & Masuk'}
                  </button>
                </div>
              </form>
            </section>

            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Peran Pengguna Dalam Sistem</h3>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5">
                  <div className="font-semibold text-slate-900">1. Admin Utama</div>
                  <div className="text-slate-600 mt-0.5">
                    Mengatur seluruh akun pengguna (Panitia, Lembaga MI, Koordinator) &amp; kendali penuh sistem.
                  </div>
                </div>
                <div className="py-2.5">
                  <div className="font-semibold text-slate-900">2. Panitia Porseni</div>
                  <div className="text-slate-600 mt-0.5">
                    Verifikasi keabsahan peserta, kelola pertandingan, terbitkan SK Hasil &amp; edit template piagam.
                  </div>
                </div>
                <div className="py-2.5">
                  <div className="font-semibold text-slate-900">3. Lembaga MI (17 MI Se-Sukosewu)</div>
                  <div className="text-slate-600 mt-0.5">
                    Akun seluruh 17 lembaga MI sudah disiapkan otomatis dengan Username{' '}
                    <span className="font-semibold">NSM</span> dan Password{' '}
                    <span className="font-semibold">NPSN</span> untuk mendaftar, cetak e-sertifikat,
                    dan memantau medali online.
                  </div>
                </div>
                <div className="py-2.5">
                  <div className="font-semibold text-slate-900">4. Koordinator Bidang Olga &amp; Seni</div>
                  <div className="text-slate-600 mt-0.5">
                    Input nilai 2 juri khusus seni/olahraga, skor pertandingan, penetapan juara cabang, dan Berita Acara.
                  </div>
                </div>
              </div>
            </aside>
          </div>
        ) : portalTab === 'standings' ? (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Klasemen Perolehan Medali Online (Real-Time)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Progres {publicStandings?.completedCategories ?? 0} dari{' '}
                    {publicStandings?.totalCategories ?? 36} kategori lomba · Juara 1 (5) · Juara 2 (3) · Juara 3 (1)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPortalTab('login')}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer"
              >
                Masuk ke Portal Akun
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">Peringkat</th>
                    <th className="py-2.5 px-3">Lembaga MI</th>
                    <th className="py-2.5 px-2 text-right">Emas</th>
                    <th className="py-2.5 px-2 text-right">Perak</th>
                    <th className="py-2.5 px-2 text-right">Perunggu</th>
                    <th className="py-2.5 px-2 text-right">Olahraga</th>
                    <th className="py-2.5 px-2 text-right">Seni</th>
                    <th className="py-2.5 pl-3 text-right">Total Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {(publicStandings?.standings ?? []).map((row) => (
                    <tr
                      key={row.madrasahId}
                      className={row.rank === 1 && row.totalPoints > 0 ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-2.5 pr-3 font-mono-num font-bold text-slate-800">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{row.madrasahName}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-bold text-amber-700">
                        {row.gold}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-slate-600">
                        {row.silver}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-orange-700">
                        {row.bronze}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-600">
                        {row.sportPoints}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-600">
                        {row.artPoints}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-num font-bold text-emerald-700">
                        {row.totalPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">Masuk ke Portal Porseni 2027</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gunakan username dan password untuk Admin, Panitia, Lembaga MI, atau Koordinator Bidang.
                </p>
                <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  <strong>Info Akun Lembaga MI:</strong> Seluruh 17 MI se-Kecamatan Sukosewu dapat
                  langsung masuk menggunakan <strong>NSM sebagai Username</strong> dan{' '}
                  <strong>NPSN sebagai Password</strong>.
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
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{feedback.text}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Username / NSM Lembaga
                  </label>
                  <input
                    required
                    type="text"
                    autoComplete="username"
                    placeholder="Username atau NSM (contoh: 111235220145)"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    required
                    type="password"
                    autoComplete="current-password"
                    placeholder="Masukkan password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {submitting ? 'Memeriksa Akun...' : 'Masuk Sistem Porseni'}
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                Akun Panitia, Koordinator Bidang, dan Lembaga MI dikelola langsung oleh Admin Porseni.
              </div>
            </section>

            {/* Live Mini Standings Card beside Login */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Klasemen Medali Sementara (Online)
                  </h3>
                  <p className="text-xs text-slate-500">
                    {publicStandings?.completedCategories ?? 0} dari{' '}
                    {publicStandings?.totalCategories ?? 36} kategori lomba telah selesai
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalTab('standings')}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Lihat Semua
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold text-slate-500">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 px-2">Kontingen MI</th>
                      <th className="py-2 px-1.5 text-right">E</th>
                      <th className="py-2 px-1.5 text-right">P</th>
                      <th className="py-2 px-1.5 text-right">Pr</th>
                      <th className="py-2 pl-2 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(publicStandings?.standings ?? []).slice(0, 6).map((row) => (
                      <tr key={row.madrasahId}>
                        <td className="py-2 pr-2 font-mono-num font-bold text-slate-700">
                          {row.rank}
                        </td>
                        <td className="py-2 px-2 font-medium text-slate-900 truncate max-w-[180px]">
                          {row.madrasahName}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono-num text-amber-700 font-semibold">
                          {row.gold}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono-num text-slate-600">
                          {row.silver}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono-num text-orange-700">
                          {row.bronze}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono-num font-bold text-emerald-700">
                          {row.totalPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>

      <footer className="max-w-5xl w-full mx-auto pt-6 text-center text-xs text-slate-500">
        {PORSENI_EVENT_INFO.organizer} · Sekretariat {PORSENI_EVENT_INFO.secretariat}
      </footer>
    </div>
  );
}
