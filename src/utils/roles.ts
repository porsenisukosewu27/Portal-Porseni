import { getBranchById } from '../data/juknis.ts';
import type { FieldType, UserAccount, UserRole } from '../types.ts';

export type NavTab =
  | 'dashboard'
  | 'registration'
  | 'recap'
  | 'judging'
  | 'matches'
  | 'standings'
  | 'documents'
  | 'certificates'
  | 'schedule'
  | 'users';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Utama',
  panitia: 'Panitia Porseni',
  lembaga: 'Lembaga MI',
  koordinator_seni: 'Koordinator Bidang Seni',
  koordinator_olahraga: 'Koordinator Bidang Olahraga',
  koordinator_bidang: 'Koordinator Olga & Seni',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Akses penuh seluruh fitur sistem dan pengelolaan akun pengguna.',
  panitia: 'Pendaftaran semua MI, verifikasi peserta, penilaian seni, input kejuaraan Cabor & Casen, dokumen, dan piagam.',
  lembaga: 'Pendaftaran peserta lembaga sendiri, cetak piagam peserta/juara MI, dan pantau medali.',
  koordinator_seni: 'Penilaian lomba 2 juri cabang seni, input kejuaraan Casen, dan Berita Acara seni.',
  koordinator_olahraga: 'Input kejuaraan seluruh cabang olahraga sesuai Juknis dan Berita Acara olahraga.',
  koordinator_bidang: 'Penilaian lomba cabang seni, input kejuaraan Cabor & Casen, dan Berita Acara.',
};

export function getAllowedTabs(role: UserRole): NavTab[] {
  switch (role) {
    case 'admin':
      return [
        'dashboard',
        'registration',
        'recap',
        'judging',
        'matches',
        'standings',
        'documents',
        'certificates',
        'schedule',
        'users',
      ];
    case 'panitia':
      return [
        'dashboard',
        'registration',
        'recap',
        'judging',
        'matches',
        'standings',
        'documents',
        'certificates',
      ];
    case 'lembaga':
      return ['dashboard', 'registration', 'standings', 'certificates'];
    case 'koordinator_seni':
      return ['dashboard', 'recap', 'judging', 'matches', 'standings', 'documents'];
    case 'koordinator_olahraga':
      return ['dashboard', 'recap', 'matches', 'standings', 'documents'];
    case 'koordinator_bidang':
      return ['dashboard', 'recap', 'judging', 'matches', 'standings', 'documents'];
  }
}

export function getAllowedTabsForUser(user: UserAccount): NavTab[] {
  const baseTabs = getAllowedTabs(user.role);
  if (!user.branchId) return baseTabs;
  const branch = getBranchById(user.branchId);
  if (!branch) return baseTabs;

  return branch.field === 'seni'
    ? ['dashboard', 'recap', 'judging', 'matches', 'standings', 'documents']
    : ['dashboard', 'recap', 'matches', 'standings', 'documents'];
}

export function getAllowedFieldScope(role: UserRole): 'all' | FieldType {
  if (role === 'koordinator_seni') return 'seni';
  if (role === 'koordinator_olahraga') return 'olahraga';
  return 'all';
}

export function canVerifyParticipantStatus(role: UserRole): boolean {
  return role === 'admin' || role === 'panitia';
}

export function canEditCertificateTemplate(role: UserRole): boolean {
  return role === 'admin' || role === 'panitia';
}

export function canEditSkDocument(role: UserRole): boolean {
  return role === 'admin' || role === 'panitia';
}
