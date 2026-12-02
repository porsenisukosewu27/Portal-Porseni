import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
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

type GateViewMode = 'login' | 'standings' | 'bootstrap';

export default function AuthGateView({ onAuthenticated }: AuthGateViewProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [publicStandings, setPublicStandings] = useState<PublicStandingsResponse | null>(null);
  const [viewMode, setViewMode] = useState<GateViewMode>('login');

  // Bootstrap Admin state
  const [bootUsername, setBootUsername] = useState('admin');
  const [bootFullName, setBootFullName] = useState('Administrator Porseni');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/auth/status').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/public/standings').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(
        ([authData, standingsData]: [
          AuthStatusResponse | null,
          PublicStandingsResponse | null,
        ]) => {
          if (!active) return;
          if (authData) setStatus(authData);
          if (standingsData) setPublicStandings(standingsData);
        }
      )
      .catch(() => {
        // Keep login view immediately usable even if background status fetch fails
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between p-4 sm:p-8">
      <div
        className={`w-full mx-auto my-auto space-y-5 ${
          viewMode === 'standings' ? 'max-w-4xl' : 'max-w-md'
        }`}
      >
        {viewMode === 'standings' ? (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-slate-900">
                    Klasemen Perolehan Medali Online
                  </h1>
                  <p className="text-xs text-slate-500">
                    Progres {publicStandings?.completedCategories ?? 0} dari{' '}
                    {publicStandings?.totalCategories ?? 36} kategori lomba · Juara 1 (5) · Juara 2
                    (3) · Juara 3 (1)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setFeedback(null);
                }}
                className="min-h-[40px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Login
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
                      className={
                        row.rank === 1 && row.totalPoints > 0
                          ? 'bg-amber-50/40'
                          : 'hover:bg-slate-50/70'
                      }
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
        ) : viewMode === 'bootstrap' && status?.needsBootstrap ? (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-slate-900">
                    Aktivasi Akun Admin Pertama
                  </h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Buat password Administrator utama untuk mengelola Panitia, Lembaga MI, dan
                    Koordinator Cabang.
                  </p>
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
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </div>
            )}

            <form onSubmit={handleBootstrapAdmin} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Username Admin</label>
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
                <label className="block font-semibold text-slate-700 mb-1">Ulangi Password</label>
                <input
                  required
                  type="password"
                  value={bootConfirm}
                  onChange={(e) => setBootConfirm(e.target.value)}
                  placeholder="Ketik ulang password"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? 'Menyimpan...' : 'Buat Akun Admin & Masuk'}
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setViewMode('login');
                  setFeedback(null);
                }}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Menu Login Pengguna
              </button>
            </div>
          </section>
        ) : (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm">
            {/* Logo & Judul Aplikasi */}
            <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-slate-100">
              <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 p-2 flex items-center justify-center">
                <img
                  src={PORSENI_LOGO_URL}
                  alt="Logo Porseni MI Kecamatan Sukosewu 2027"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  PORSENI MI SUKOSEWU 2027
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Silakan masuk menggunakan akun pengguna Anda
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

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Username / NSM Lembaga
                </label>
                <input
                  required
                  type="text"
                  autoComplete="username"
                  autoFocus
                  placeholder="Masukkan username atau NSM"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? 'Memeriksa Akun...' : 'Masuk Sistem Porseni'}
              </button>
            </form>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-800">Akun Lembaga MI:</span> masuk dengan{' '}
              <span className="font-semibold">NSM</span> sebagai Username dan{' '}
              <span className="font-semibold">NPSN</span> sebagai Password.
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setViewMode('standings');
                  setFeedback(null);
                }}
                className="text-emerald-700 hover:text-emerald-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                Pantau Medali Online
              </button>

              {status?.needsBootstrap && (
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('bootstrap');
                    setFeedback(null);
                  }}
                  className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Aktivasi Admin Pertama
                </button>
              )}
            </div>
          </section>
        )}
      </div>

      <footer className="max-w-4xl w-full mx-auto pt-6 text-center text-xs text-slate-500">
        {PORSENI_EVENT_INFO.organizer} · Sekretariat {PORSENI_EVENT_INFO.secretariat}
      </footer>
    </div>
  );
}
