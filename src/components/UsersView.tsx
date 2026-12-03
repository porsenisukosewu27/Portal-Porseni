import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  DEFAULT_BRANCH_ACCOUNT_PASSWORD,
  getBranchAccountUsername,
} from '../data/juknis.ts';
import type { Madrasah, UserAccount, UserRole } from '../types.ts';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../utils/roles.ts';

interface UsersViewProps {
  token: string;
  currentUser: UserAccount;
  madrasahs: Madrasah[];
  syncVersion?: number;
}

const ASSIGNABLE_ROLES: UserRole[] = [
  'panitia',
  'lembaga',
  'koordinator_seni',
  'koordinator_olahraga',
  'koordinator_bidang',
  'admin',
];

export default function UsersView({
  token,
  currentUser,
  madrasahs,
  syncVersion = 0,
}: UsersViewProps) {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add user modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('panitia');
  const [newMadrasahId, setNewMadrasahId] = useState(madrasahs[0]?.id ?? '');
  const [newBranchId, setNewBranchId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showBranchCreds, setShowBranchCreds] = useState(false);

  // Password reset modal state
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  const madrasahMap = useMemo(
    () => new Map(madrasahs.map((m) => [m.id, m])),
    [madrasahs]
  );

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      } else {
        setFeedback({ type: 'err', text: data.error || 'Gagal memuat daftar akun.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, [token, syncVersion]);

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      return true;
    });
  }, [users, roleFilter, statusFilter]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({ type: 'err', text: 'Password minimal 6 karakter.' });
      return;
    }
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: newUsername,
          fullName: newFullName,
          role: newRole,
          madrasahId: newRole === 'lembaga' ? newMadrasahId : undefined,
          branchId:
            newRole === 'koordinator_seni' ||
            newRole === 'koordinator_olahraga' ||
            newRole === 'koordinator_bidang'
              ? newBranchId || undefined
              : undefined,
          password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal menambah akun.' });
        return;
      }
      setUsers((prev) => [...prev, data.user]);
      setShowAddModal(false);
      setNewUsername('');
      setNewFullName('');
      setNewBranchId('');
      setNewPassword('');
      setFeedback({
        type: 'ok',
        text: `Akun ${data.user.username} (${ROLE_LABELS[data.user.role as UserRole]}) berhasil dibuat.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handlePatchUser(
    userId: string,
    patch: Partial<{
      role: UserRole;
      madrasahId: string;
      branchId: string | null;
      status: UserAccount['status'];
      newPassword: string;
    }>
  ) {
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal memperbarui akun.' });
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
      setFeedback({ type: 'ok', text: `Akun ${data.user.username} berhasil diperbarui.` });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleDeleteUser(user: UserAccount) {
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal menghapus akun.' });
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setFeedback({ type: 'ok', text: `Akun ${user.username} telah dihapus.` });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleSubmitResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPasswordVal.trim().length < 6) {
      setFeedback({ type: 'err', text: 'Password baru minimal 6 karakter.' });
      return;
    }
    await handlePatchUser(resetTarget.id, { newPassword: resetPasswordVal.trim() });
    setResetTarget(null);
    setResetPasswordVal('');
  }

  async function handleSyncLembaga() {
    setFeedback(null);
    try {
      const res = await fetch('/api/users/sync-lembaga', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal menyinkronkan akun Lembaga.' });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      setFeedback({
        type: 'ok',
        text:
          data.createdCount > 0
            ? `${data.createdCount} akun Lembaga MI (Username NSM / Password NPSN) berhasil ditambahkan.`
            : 'Seluruh akun Lembaga MI dengan NSM & NPSN sudah tersedia.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    }
  }

  async function handleSyncBranches() {
    setFeedback(null);
    try {
      const res = await fetch('/api/users/sync-branches', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Gagal menyinkronkan akun Cabor & Casen.' });
        return;
      }
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
      setFeedback({
        type: 'ok',
        text:
          data.createdCount > 0
            ? `${data.createdCount} akun Cabor & Casen (Password default: ${DEFAULT_BRANCH_ACCOUNT_PASSWORD}) berhasil dibuat.`
            : `Seluruh 19 akun Cabor & Casen (10 Olahraga + 9 Seni) sudah tersedia.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Gagal terhubung ke server.' });
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Role Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Manajemen Akun Pengguna &amp; Hak Akses Porseni 2027
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola akun Admin, Panitia, 17 Lembaga MI (NSM/NPSN), dan 19 Koordinator Cabor &amp;
              Casen (Password: <span className="font-mono-num font-semibold">{DEFAULT_BRANCH_ACCOUNT_PASSWORD}</span>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncLembaga}
              className="px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sinkronkan Akun MI
            </button>
            <button
              type="button"
              onClick={handleSyncBranches}
              className="px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sinkronkan 19 Cabor &amp; Casen
            </button>
            <button
              type="button"
              onClick={() => {
                setNewMadrasahId(madrasahs[0]?.id ?? '');
                setNewBranchId('');
                setShowAddModal(true);
              }}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Akun Pengguna
            </button>
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
            <span>
              Terdapat <strong className="font-mono-num">{pendingCount}</strong> pendaftaran akun
              Lembaga MI menunggu persetujuan aktivasi.
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter('pending')}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-semibold whitespace-nowrap cursor-pointer"
            >
              Tampilkan Menunggu
            </button>
          </div>
        )}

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

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium text-slate-800"
          >
            <option value="all">Semua Peran ({users.length})</option>
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Semua Status' },
                { id: 'active', label: 'Aktif' },
                { id: 'pending', label: `Menunggu (${pendingCount})` },
                { id: 'suspended', label: 'Nonaktif' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatusFilter(s.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  statusFilter === s.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {/* Collapsible Directory of 19 Cabor & Casen Credentials */}
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowBranchCreds((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            {showBranchCreds ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {showBranchCreds
              ? 'Sembunyikan Daftar Login 19 Akun Cabor & Casen'
              : 'Lihat Daftar Username 19 Akun Cabor & Casen (Password: porseni2027)'}
          </button>

          {showBranchCreds && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
              <div>
                <div className="font-bold text-slate-800 mb-2">
                  10 Cabang Olahraga (Password: <span className="font-mono-num">{DEFAULT_BRANCH_ACCOUNT_PASSWORD}</span>)
                </div>
                <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                  {COMPETITION_BRANCHES.filter((b) => b.field === 'olahraga').map((b) => (
                    <div key={b.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{b.name}</span>
                      <span className="font-mono-num font-bold text-emerald-700 shrink-0">
                        {getBranchAccountUsername(b.id)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-bold text-slate-800 mb-2">
                  9 Cabang Seni (Password: <span className="font-mono-num">{DEFAULT_BRANCH_ACCOUNT_PASSWORD}</span>)
                </div>
                <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                  {COMPETITION_BRANCHES.filter((b) => b.field === 'seni').map((b) => (
                    <div key={b.id} className="px-3 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{b.name}</span>
                      <span className="font-mono-num font-bold text-emerald-700 shrink-0">
                        {getBranchAccountUsername(b.id)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Users Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Memuat daftar akun...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg space-y-2">
            <Users className="w-6 h-6 text-slate-400 mx-auto" />
            <div>Belum ada akun pengguna sesuai filter ini.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-3">Nama &amp; Username</th>
                  <th className="py-2.5 px-3">Peran (Role)</th>
                  <th className="py-2.5 px-3">Lembaga MI / Lingkup</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Kelola Akun</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isPermanentAdmin =
                    u.id === 'usr-admin-permanent' || u.username === 'iduhsyam';
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                          <span>{u.fullName}</span>
                          {isPermanentAdmin && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                              Permanen
                            </span>
                          )}
                        </div>
                        <div className="font-mono-num text-slate-500">@{u.username}</div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          disabled={isSelf || isPermanentAdmin}
                          value={u.role}
                          onChange={(e) => {
                            const nextRole = e.target.value as UserRole;
                            handlePatchUser(u.id, {
                              role: nextRole,
                              madrasahId:
                                nextRole === 'lembaga'
                                  ? u.madrasahId ?? madrasahs[0]?.id
                                  : undefined,
                            });
                          }}
                          className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-slate-800 font-medium disabled:bg-slate-100"
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3">
                        {u.role === 'lembaga' ? (
                          <select
                            value={u.madrasahId ?? ''}
                            onChange={(e) => handlePatchUser(u.id, { madrasahId: e.target.value })}
                            className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-slate-800 max-w-[220px]"
                          >
                            {madrasahs.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        ) : u.role === 'koordinator_seni' ||
                          u.role === 'koordinator_olahraga' ||
                          u.role === 'koordinator_bidang' ? (
                          <select
                            value={u.branchId ?? ''}
                            onChange={(e) =>
                              handlePatchUser(u.id, { branchId: e.target.value || null })
                            }
                            className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-slate-800 max-w-[220px]"
                          >
                            <option value="">
                              {u.role === 'koordinator_seni'
                                ? 'Semua Cabang Seni (9)'
                                : u.role === 'koordinator_olahraga'
                                ? 'Semua Cabang Olahraga (10)'
                                : 'Semua Olahraga & Seni (19)'}
                            </option>
                            {COMPETITION_BRANCHES.filter((b) =>
                              u.role === 'koordinator_seni'
                                ? b.field === 'seni'
                                : u.role === 'koordinator_olahraga'
                                ? b.field === 'olahraga'
                                : true
                            ).map((b) => (
                              <option key={b.id} value={b.id}>
                                Khusus: {b.shortName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-600">Seluruh Kecamatan</span>
                        )}
                        {u.role === 'lembaga' && u.madrasahId && (
                          <div className="text-[11px] text-slate-500 mt-0.5 font-mono-num">
                            {madrasahMap.get(u.madrasahId)?.nsm
                              ? `NSM: ${madrasahMap.get(u.madrasahId)?.nsm}`
                              : madrasahMap.get(u.madrasahId)?.name}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold">
                        {u.status === 'active' ? (
                          <span className="text-emerald-700">Aktif</span>
                        ) : u.status === 'pending' ? (
                          <span className="text-amber-700">Menunggu Persetujuan</span>
                        ) : (
                          <span className="text-red-600">Dinonaktifkan</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {u.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handlePatchUser(u.id, { status: 'active' })}
                              className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" /> Aktifkan
                            </button>
                          )}
                          {u.status === 'active' && !isSelf && !isPermanentAdmin && (
                            <button
                              type="button"
                              onClick={() => handlePatchUser(u.id, { status: 'suspended' })}
                              className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded font-medium inline-flex items-center gap-1 cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" /> Nonaktifkan
                            </button>
                          )}
                          {!isPermanentAdmin ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(u);
                                setResetPasswordVal('');
                              }}
                              className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded font-medium inline-flex items-center gap-1 cursor-pointer"
                              title="Reset Password"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Reset PW
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500 font-medium px-2">
                              Akun Tetap
                            </span>
                          )}
                          {!isSelf && !isPermanentAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              title="Hapus Akun"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tambah Akun */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Tambah Akun Pengguna Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    required
                    type="text"
                    placeholder="contoh: koor_seni"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    required
                    type="text"
                    placeholder="Nama petugas / operator"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Peran Akun (Role)</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">{ROLE_DESCRIPTIONS[newRole]}</p>
              </div>

              {newRole === 'lembaga' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Lembaga MI Terkait
                  </label>
                  <select
                    required
                    value={newMadrasahId}
                    onChange={(e) => setNewMadrasahId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {madrasahs.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(newRole === 'koordinator_seni' ||
                newRole === 'koordinator_olahraga' ||
                newRole === 'koordinator_bidang') && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Lingkup Cabang Khusus (Opsional)
                  </label>
                  <select
                    value={newBranchId}
                    onChange={(e) => setNewBranchId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="">Semua Cabang Dalam Bidang Ini</option>
                    {COMPETITION_BRANCHES.filter((b) =>
                      newRole === 'koordinator_seni'
                        ? b.field === 'seni'
                        : newRole === 'koordinator_olahraga'
                        ? b.field === 'olahraga'
                        : true
                    ).map((b) => (
                      <option key={b.id} value={b.id}>
                        Khusus: {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password Awal (Min. 6 Karakter)
                </label>
                <input
                  required
                  type="password"
                  placeholder="Masukkan password awal"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Password */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Reset Password — @{resetTarget.username}
            </h3>
            <form onSubmit={handleSubmitResetPassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Password Baru (Min. 6 Karakter)
                </label>
                <input
                  required
                  type="password"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  placeholder="Masukkan password baru"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer"
                >
                  Simpan Password Baru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
