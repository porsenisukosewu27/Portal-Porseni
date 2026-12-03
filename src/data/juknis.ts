import type {
  BranchScheduleConfig,
  CertificateSettings,
  CompetitionBranch,
  ParticipantCardSettings,
  SKConfig,
  ScheduleStageItem,
} from '../types.ts';

export const PORSENI_LOGO_URL = '/assets/aistudio/PORSENI_MI__4__8607435d.png';
export const UPLOADED_PIAGAM_JUARA_REF = '/assets/aistudio/Piagam_Juara_fix2_e9686ae3.jpg';
export const UPLOADED_PIAGAM_PESERTA_REF = '/assets/aistudio/Piagam_Peserta_204d1003.jpg';
export const UPLOADED_KARTU_PUTRA_REF = '/assets/aistudio/Putra_eb371f6c.jpeg';
export const UPLOADED_KARTU_PUTRI_REF = '/assets/aistudio/Putri_77923199.jpeg';

export const PORSENI_EVENT_INFO = {
  title: 'PORSENI MI KECAMATAN SUKOSEWU TAHUN 2027',
  subtitle: 'Pekan Olahraga dan Seni Madrasah Ibtidaiyah',
  organizer: 'Kelompok Kerja Madrasah Ibtidaiyah (KKMI) Kecamatan Sukosewu',
  executor: 'Kelompok Kerja Guru (KKG) MI Kecamatan Sukosewu',
  secretariat: 'MI Fathul Ulum Sukosewu Jl. Raya Sukosewu No. 170 Bojonegoro',
  theme: 'Sportif, Kompetitif, Sehat dan Berbakat menuju Madrasah Unggul, Maju, Bermutu, Mendunia',
  registrationWindow: '2 – 20 Januari 2027',
  technicalMeetingDate: '20 Januari 2027',
  executionWindow: '26 – 30 Januari 2027',
  maxBirthDateAllowed: '2014-07-01', // Maksimal usia 13 tahun pada 1 Juli 2027
  maxGradeAllowed: 5, // Maksimal kelas 5 Tahun Ajaran 2026/2027
  academicYear: '2026/2027',
  points: {
    gold: 5,
    silver: 3,
    bronze: 1,
  },
};

export const DEFAULT_SK_CONFIG: SKConfig = {
  skNumber: '018/SK/KKMI-SKS/I/2027',
  skDateText: '30 Januari 2027',
  place: 'Sukosewu',
  kkmiChairName: 'Adib Masyhuri, S.Pd',
  kkmiChairNip: '197504122005011003',
  kkgChairName: 'Ahmad Zainuddin, S.Pd.I',
  secretaryName: 'M. Sholihuddin, S.Pd',
  eventDates: '26 – 30 Januari 2027',
};

export const DEFAULT_CERTIFICATE_SETTINGS: CertificateSettings = {
  peserta: {
    designStyle: 'peserta_ribbon',
    showKemenagLogo: true,
    kemenagLogoDataUrl: '',
    kemenagLogoSizePx: 44,
    kemenagLogoOffsetX: 0,
    kemenagLogoOffsetY: 0,
    kemenagLine1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
    kemenagLine2: 'KELOMPOK KERJA MADRASAH IBTIDAIYAH (KKMI)',
    kemenagLine3: 'KECAMATAN SUKOSEWU KABUPATEN BOJONEGORO',
    titleText: 'Piagam Penghargaan',
    subtitleText: '',
    showCertNumber: true,
    certNumberPrefix: 'E-SERT/PORSENI-SKS/I/2027',
    givenToLabel: 'DIBERIKAN KEPADA',
    asLabel: 'Sebagai',
    eventHeadline: 'PORSENI MI KECAMATAN SUKOSEWU TAHUN 2027',
    bodyParagraph:
      'yang dilaksanakan oleh Kelompok Kerja Madrasah Ibtidaiyah (KKMI) Kecamatan Sukosewu Kabupaten Bojonegoro mulai tanggal 26 s/d 30 Januari 2027 di Pusat Kecamatan Sukosewu.',
    closingParagraph:
      'Semoga pengalaman dan ilmu yang diperoleh dapat bermanfaat bagi diri sendiri, nusa, bangsa dan agama.',
    datePlaceText: 'Sukosewu, 30 Januari 2027',
    signerRole: 'Ketua KKMI Kecamatan Sukosewu',
    signerName: 'Adib Masyhuri, S.Pd',
    signerNip: '',
    showSecondSigner: false,
    secondSignerRole: 'Ketua Panitia Pelaksana (KKG MI)',
    secondSignerName: 'Ahmad Zainuddin, S.Pd.I',
    showPorseniLogo: true,
    logoDataUrl: PORSENI_LOGO_URL,
    logoSizePx: 88,
    logoOffsetX: 0,
    logoOffsetY: 0,
    showBackgroundLogo: true,
    backgroundLogoOpacity: 9,
    backgroundLogoSizePx: 320,
    signatureMode: 'builtin',
    signatureScale: 100,
    stampMode: 'builtin',
    stampOpacity: 88,
    accentColor: '#14532d',
  },
  juara: {
    designStyle: 'juara_geometric',
    showKemenagLogo: true,
    kemenagLogoDataUrl: '',
    kemenagLogoSizePx: 40,
    kemenagLogoOffsetX: 0,
    kemenagLogoOffsetY: 0,
    kemenagLine1: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
    kemenagLine2: 'KELOMPOK KERJA MADRASAH IBTIDAIYAH (KKMI)',
    kemenagLine3: 'KECAMATAN SUKOSEWU KABUPATEN BOJONEGORO',
    titleText: 'SERTIFIKAT',
    subtitleText: 'PENGHARGAAN',
    showCertNumber: true,
    certNumberPrefix: 'PIAGAM-JUARA/PORSENI-SKS/I/2027',
    givenToLabel: 'diberikan kepada :',
    asLabel: 'Sebagai',
    eventHeadline: 'PORSENI MI KECAMATAN SUKOSEWU TAHUN 2027',
    bodyParagraph:
      'Pekan Olah Raga dan Seni jenjang Madrasah Ibtidaiyah Kecamatan Sukosewu yang diselenggarakan pada Tanggal 26 s.d 30 Januari 2027 di Pusat Kecamatan Sukosewu (MI Fathul Ulum Sukosewu).',
    closingParagraph:
      'Semoga pengalaman dan ilmu yang diperoleh dapat bermanfaat untuk diri sendiri, nusa, bangsa dan agama.',
    datePlaceText: 'Sukosewu, 30 Januari 2027',
    signerRole: 'Ketua KKMI Sukosewu',
    signerName: 'Adib Masyhuri, S.Pd',
    signerNip: '',
    showSecondSigner: false,
    secondSignerRole: 'Ketua Panitia Pelaksana (KKG MI)',
    secondSignerName: 'Ahmad Zainuddin, S.Pd.I',
    showPorseniLogo: true,
    logoDataUrl: PORSENI_LOGO_URL,
    logoSizePx: 108,
    logoOffsetX: 0,
    logoOffsetY: 0,
    showBackgroundLogo: true,
    backgroundLogoOpacity: 9,
    backgroundLogoSizePx: 320,
    signatureMode: 'builtin',
    signatureScale: 100,
    stampMode: 'builtin',
    stampOpacity: 88,
    accentColor: '#114b3c',
  },
};

function clampFiniteNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function normalizeCertificateTemplateConfig(
  raw: Partial<CertificateSettings['peserta']> | undefined,
  defaults: CertificateSettings['peserta']
): CertificateSettings['peserta'] {
  const hasDualLogoSchema = Boolean(raw && typeof raw === 'object' && 'showPorseniLogo' in raw);
  const merged = {
    ...defaults,
    ...(raw && typeof raw === 'object' ? raw : {}),
  };
  return {
    ...merged,
    showKemenagLogo: hasDualLogoSchema
      ? typeof merged.showKemenagLogo === 'boolean'
        ? merged.showKemenagLogo
        : defaults.showKemenagLogo
      : true,
    kemenagLogoDataUrl:
      typeof merged.kemenagLogoDataUrl === 'string' ? merged.kemenagLogoDataUrl : '',
    kemenagLogoSizePx: clampFiniteNumber(
      merged.kemenagLogoSizePx,
      defaults.kemenagLogoSizePx,
      20,
      200
    ),
    kemenagLogoOffsetX: clampFiniteNumber(
      merged.kemenagLogoOffsetX,
      defaults.kemenagLogoOffsetX,
      -420,
      420
    ),
    kemenagLogoOffsetY: clampFiniteNumber(
      merged.kemenagLogoOffsetY,
      defaults.kemenagLogoOffsetY,
      -260,
      260
    ),
    showPorseniLogo:
      typeof merged.showPorseniLogo === 'boolean'
        ? merged.showPorseniLogo
        : defaults.showPorseniLogo,
    logoDataUrl:
      typeof merged.logoDataUrl === 'string' && merged.logoDataUrl.trim()
        ? merged.logoDataUrl
        : defaults.logoDataUrl,
    logoSizePx: clampFiniteNumber(merged.logoSizePx, defaults.logoSizePx, 24, 220),
    logoOffsetX: clampFiniteNumber(merged.logoOffsetX, defaults.logoOffsetX, -420, 420),
    logoOffsetY: clampFiniteNumber(merged.logoOffsetY, defaults.logoOffsetY, -260, 260),
    showBackgroundLogo:
      typeof merged.showBackgroundLogo === 'boolean'
        ? merged.showBackgroundLogo
        : defaults.showBackgroundLogo,
    backgroundLogoOpacity: clampFiniteNumber(
      merged.backgroundLogoOpacity,
      defaults.backgroundLogoOpacity,
      1,
      45
    ),
    backgroundLogoSizePx: clampFiniteNumber(
      merged.backgroundLogoSizePx,
      defaults.backgroundLogoSizePx,
      120,
      560
    ),
  };
}

export function normalizeCertificateSettings(
  raw?: Partial<CertificateSettings> | null
): CertificateSettings {
  return {
    peserta: normalizeCertificateTemplateConfig(raw?.peserta, DEFAULT_CERTIFICATE_SETTINGS.peserta),
    juara: normalizeCertificateTemplateConfig(raw?.juara, DEFAULT_CERTIFICATE_SETTINGS.juara),
  };
}

export const DEFAULT_PARTICIPANT_CARD_SETTINGS: ParticipantCardSettings = {
  designStyle: 'porseni_2027',
  putraColor: '#14452f',
  putriColor: '#8e1116',
  headerSubtitle: 'PORSENI MI',
  mainTitle: 'SUKOSEWU',
  yearBadgeText: 'TAHUN 2027',
  dateRangeText: '26 - 30 JANUARI 2027',
  watermarkLine1: 'PORSENI MI',
  watermarkLine2: 'KECAMATAN SUKOSEWU',
  watermarkLine3: 'TAHUN 2027',
  showLogo: true,
  logoDataUrl: PORSENI_LOGO_URL,
  showWatermark: true,
  showPhotoBox: false,
  showNisnGrade: false,
  showMaterialOrTeam: false,
  showBibNumber: false,
  cardFooterNote: '',
};

export const JADWAL_PORSENI: ScheduleStageItem[] = [
  { no: 1, kegiatan: 'Pendaftaran secara online', waktu: '2 – 20 Januari 2027' },
  { no: 2, kegiatan: 'Pengumpulan berkas & verifikasi administrasi', waktu: '20 Januari 2027' },
  { no: 3, kegiatan: 'Technical Meeting (TM) & Pengambilan Nomor Undian', waktu: '20 Januari 2027' },
  { no: 4, kegiatan: 'Pembukaan Porseni MI Kecamatan Sukosewu', waktu: '26 Januari 2027' },
  { no: 5, kegiatan: 'Pelaksanaan Lomba Cabang Olahraga (Hari 1 & 2)', waktu: '26 – 27 Januari 2027' },
  { no: 6, kegiatan: 'Pelaksanaan Lomba Cabang Seni', waktu: '28 Januari 2027' },
  { no: 7, kegiatan: 'Pengumuman Juara Umum & Penutupan', waktu: '30 Januari 2027' },
];

export const DEFAULT_BRANCH_ACCOUNT_PASSWORD = 'porseni2027';

export const BRANCH_ACCOUNT_USERNAMES: Record<string, string> = {
  // 10 Cabang Olahraga (Cabor)
  lari: 'lari',
  tolak_peluru: 'tolakpeluru',
  lompat_jauh: 'lompatjauh',
  bulutangkis: 'bulutangkis',
  tenis_meja: 'tenismeja',
  catur: 'catur',
  voly_mini: 'volimini',
  pencak_silat: 'silat',
  futsal: 'futsal',
  renang: 'renang',
  // 9 Cabang Seni (Casen)
  mtq: 'mtq',
  tahfidz: 'tahfidz',
  pildacil_id: 'pildacil_indo',
  pildacil_ar: 'pildacil_arab',
  pildacil_en: 'pildacil_inggris',
  kaligrafi: 'kaligrafi',
  melukis: 'melukis',
  menyanyi_islami: 'menyanyi',
  puisi: 'puisi',
};

export function getBranchAccountUsername(branchId: string): string {
  return BRANCH_ACCOUNT_USERNAMES[branchId] ?? branchId;
}

export const COMPETITION_BRANCHES: CompetitionBranch[] = [
  // ===================== CABANG OLAHRAGA (10) =====================
  {
    id: 'lari',
    name: 'Lari 80/60 Meter',
    shortName: 'Lari 80/60m',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Lapangan Sukosewu',
    scheduleDate: '26 Januari 2027',
    scoringMode: 'time_asc',
    unitLabel: 'detik',
    criteria: [
      { id: 'waktu', label: 'Catatan Waktu (Detik)', min: 5, max: 60 },
    ],
    tieBreakerCriteriaIds: ['waktu'],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Putra lari 80 m, Putri lari 60 m. Menggunakan peraturan PASI dan nomor BIB dada-punggung.',
  },
  {
    id: 'tolak_peluru',
    name: 'Tolak Peluru',
    shortName: 'Tolak Peluru',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Lapangan Sukosewu',
    scheduleDate: '26 Januari 2027',
    scoringMode: 'distance_desc',
    unitLabel: 'meter',
    measurementAttempts: 6,
    criteria: [
      { id: 'jarak', label: 'Jarak Tolakan Terbaik (Meter)', min: 0, max: 25 },
    ],
    tieBreakerCriteriaIds: ['jarak'],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Putra bola peluru 2 Kg, Putri 1 Kg. 3x tolakan penyisihan + 3x final (8 penolak terbaik).',
  },
  {
    id: 'lompat_jauh',
    name: 'Lompat Jauh',
    shortName: 'Lompat Jauh',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Lapangan Sukosewu',
    scheduleDate: '26 Januari 2027',
    scoringMode: 'distance_desc',
    unitLabel: 'meter',
    measurementAttempts: 6,
    criteria: [
      { id: 'jarak', label: 'Jarak Lompatan Terbaik (Meter)', min: 0, max: 10 },
    ],
    tieBreakerCriteriaIds: ['jarak'],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Maksimal 3 atlet Pa & 3 atlet Pi per MI. 3x lompatan penyisihan + 3x final (8 pelompat terbaik).',
  },
  {
    id: 'bulutangkis',
    name: 'Bulutangkis / Badminton',
    shortName: 'Bulutangkis',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Lapangan Plesungan',
    scheduleDate: '27 Januari 2027',
    scoringMode: 'bracket_knockout',
    criteria: [],
    tieBreakerCriteriaIds: [],
    sharedThirdPlace: true,
    hasHarapan: false,
    rulesSummary: 'Tunggal Putra & Putri. Sistem gugur, Best of Three Games, rally point 21 (maks 30). Juara 3 Bersama.',
  },
  {
    id: 'tenis_meja',
    name: 'Tenis Meja',
    shortName: 'Tenis Meja',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '27 Januari 2027',
    scoringMode: 'bracket_knockout',
    criteria: [],
    tieBreakerCriteriaIds: [],
    sharedThirdPlace: true,
    hasHarapan: false,
    rulesSummary: 'Tunggal Putra & Putri. Sistem gugur, Best of Three Games, rally point 11 (maks 20). Juara 3 Bersama.',
  },
  {
    id: 'catur',
    name: 'Catur',
    shortName: 'Catur',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '27 Januari 2027',
    scoringMode: 'swiss_chess',
    criteria: [],
    tieBreakerCriteriaIds: [],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Catur Cepat Sistem Swiss 7 Babak (40 menit/pemain). Menang = 1, Seri/Remis = 0.5, Kalah = 0.',
  },
  {
    id: 'voly_mini',
    name: 'Voly Ball Mini',
    shortName: 'Voly Ball Mini',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'beregu',
    maxPerSchool: 3,
    teamSize: 8,
    venue: 'Lapangan Sukosewu',
    scheduleDate: '26 – 27 Januari 2027',
    scoringMode: 'bracket_knockout',
    criteria: [],
    tieBreakerCriteriaIds: [],
    sharedThirdPlace: true,
    hasHarapan: false,
    rulesSummary: '1 Regu 8 anak (4 inti + 4 cadangan). Sistem gugur (2 set penyisihan, 3 set SF/Final). Juara 3 Bersama.',
  },
  {
    id: 'pencak_silat',
    name: 'Seni Pencak Silat',
    shortName: 'Pencak Silat',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Balai Desa Sukosewu',
    scheduleDate: '27 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kebenaran_gerak', label: 'Kebenaran Gerak', min: 0, max: 100, weightNote: 'Jurus Tunggal Baku (7 tangan kosong, 3 golok, 4 toya)' },
      { id: 'kemantapan', label: 'Kemantapan, Irama & Penjiwaan', min: 50, max: 60, weightNote: 'Rentang 50 – 60 (gerak, irama, penghayatan, tenaga)' },
    ],
    tieBreakerCriteriaIds: ['kebenaran_gerak', 'kemantapan'],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Kategori Jurus Tunggal Baku 3 menit (toleransi ±10 detik). Dinilai 2 Juri + pengurangan Nilai Hukuman.',
  },
  {
    id: 'futsal',
    name: 'Futsal',
    shortName: 'Futsal',
    field: 'olahraga',
    categories: ['putra'],
    type: 'beregu',
    maxPerSchool: 3,
    teamSize: 10,
    venue: 'Lapangan Futsal',
    scheduleDate: '26 – 27 Januari 2027',
    scoringMode: 'bracket_knockout',
    criteria: [],
    tieBreakerCriteriaIds: [],
    sharedThirdPlace: true,
    hasHarapan: false,
    rulesSummary: 'Beregu Putra (maks 10 pemain: 5 inti + 5 cadangan). Sistem gugur, 2x10 mnt (QF) / 2x15 mnt (SF/Final), seri langsung adu penalti 3 penendang. Juara 3 Bersama.',
  },
  {
    id: 'renang',
    name: 'Renang Gaya Bebas 50m (Khusus)',
    shortName: 'Renang 50m',
    field: 'olahraga',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Kolam Renang Kecamatan',
    scheduleDate: '26 – 27 Januari 2027',
    scoringMode: 'time_asc',
    unitLabel: 'detik',
    criteria: [
      { id: 'waktu', label: 'Catatan Waktu 50m (Detik)', min: 15, max: 180 },
    ],
    tieBreakerCriteriaIds: ['waktu'],
    sharedThirdPlace: false,
    hasHarapan: false,
    rulesSummary: 'Gaya Bebas 50m (Timed Finals / Time Trial antar seri). One-Start Rule. Juara I, II, III berdasar waktu tercepat.',
  },

  // ===================== CABANG SENI (9) =====================
  {
    id: 'mtq',
    name: "Musabaqah Tilawatil Qur'an (MTQ)",
    shortName: 'MTQ',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'lagu_suara', label: 'Lagu & Suara', min: 0, max: 100 },
      { id: 'tajwid', label: 'Tajwid', min: 0, max: 100 },
      { id: 'makhorijul_huruf', label: 'Makhorijul Huruf / Fashahah', min: 0, max: 100 },
      { id: 'adab_kesopanan', label: 'Adab / Kesopanan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['lagu_suara', 'tajwid', 'makhorijul_huruf', 'adab_kesopanan'],
    sharedThirdPlace: false,
    hasHarapan: true,
    rulesSummary: 'Durasi maks 7 menit (min 3 jenis lagu), maqra bebas tanpa salam. Dinilai 2 Juri. Juara I-III & Harapan I-III.',
  },
  {
    id: 'tahfidz',
    name: 'Tahfidz (MHQ Juz 30)',
    shortName: 'Tahfidz',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'tahfidz', label: 'Tahfidz (Kelancaran Hafalan)', min: 0, max: 100 },
      { id: 'tajwid', label: 'Tajwid', min: 0, max: 100 },
      { id: 'fashahah_adab', label: 'Fashahah & Adabut Tilawah', min: 0, max: 100 },
      { id: 'lagu_suara', label: 'Lagu & Suara', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['lagu_suara', 'tahfidz', 'tajwid', 'fashahah_adab'],
    sharedThirdPlace: false,
    hasHarapan: true,
    rulesSummary: 'Hafalan Juz 30 (3 maqra sambung ayat juri), durasi maks 10 menit. Tie-breaker: penguasaan suara/vokal.',
  },
  {
    id: 'pildacil_id',
    name: 'Pildacil Bahasa Indonesia',
    shortName: 'Pildacil Indo',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kesesuaian_tema', label: 'Kesesuaian Tema & Sistematika Isi', min: 0, max: 100 },
      { id: 'penguasaan_materi', label: 'Penguasaan Materi', min: 0, max: 100 },
      { id: 'penampilan', label: 'Penampilan', min: 0, max: 100 },
      { id: 'vokal_intonasi', label: 'Vokal / Intonasi / Aksentuasi', min: 0, max: 100 },
      { id: 'keserasian', label: 'Keserasian / Kesopanan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['penguasaan_materi', 'kesesuaian_tema', 'vokal_intonasi', 'penampilan', 'keserasian'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Tema Pidato',
    materials: [
      'Santri Madrasah Saling Menyayangi: Wujudkan Madrasah yang Penuh Cinta dan Akhlak Mulia (KBC)',
      'Pendidikan Madrasah Mewujudkan Islam yang Damai (Stop Bullying! Aku Anak Madrasah yang Saling Menyayangi)',
      'Adab di Dunia Digital: Jari-Jariku, Tanggung Jawabku, Tak Lupa Waktu',
      'Kediri Kota Pesantren; Aku Pelajar, Aku Santri; Aku Sekolah Tetap Ngaji, Prestasiku Tetap Tinggi',
    ],
    rulesSummary: 'Durasi maks 7 menit tanpa teks. Menyerahkan 3 rangkap naskah tanpa identitas MI. Tie-breaker: Penguasaan Materi.',
  },
  {
    id: 'pildacil_ar',
    name: 'Pildacil Bahasa Arab',
    shortName: 'Pildacil Arab',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kesesuaian_tema', label: 'Kesesuaian Tema & Sistematika Isi', min: 0, max: 100 },
      { id: 'penguasaan_materi', label: 'Penguasaan Materi', min: 0, max: 100 },
      { id: 'penampilan', label: 'Penampilan', min: 0, max: 100 },
      { id: 'vokal_intonasi', label: 'Vokal / Intonasi / Aksentuasi', min: 0, max: 100 },
      { id: 'keserasian', label: 'Keserasian / Kesopanan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['penguasaan_materi', 'kesesuaian_tema', 'vokal_intonasi', 'penampilan', 'keserasian'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Tema Pidato',
    materials: [
      'Santri Madrasah Saling Menyayangi: Wujudkan Madrasah yang Penuh Cinta dan Akhlak Mulia (KBC)',
      'Pendidikan Madrasah Mewujudkan Islam yang Damai (Stop Bullying! Aku Anak Madrasah yang Saling Menyayangi)',
      'Adab di Dunia Digital: Jari-Jariku, Tanggung Jawabku, Tak Lupa Waktu',
      'Kediri Kota Pesantren; Aku Pelajar, Aku Santri; Aku Sekolah Tetap Ngaji, Prestasiku Tetap Tinggi',
    ],
    rulesSummary: 'Pidato Bahasa Arab maks 7 menit tanpa teks. 5 aspek penilaian 2 Juri. Tie-breaker: Penguasaan Materi.',
  },
  {
    id: 'pildacil_en',
    name: 'Pildacil Bahasa Inggris',
    shortName: 'Pildacil Inggris',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'MIFU Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kesesuaian_tema', label: 'Kesesuaian Tema & Sistematika Isi', min: 0, max: 100 },
      { id: 'penguasaan_materi', label: 'Penguasaan Materi', min: 0, max: 100 },
      { id: 'penampilan', label: 'Penampilan', min: 0, max: 100 },
      { id: 'vokal_intonasi', label: 'Vokal / Intonasi / Aksentuasi', min: 0, max: 100 },
      { id: 'keserasian', label: 'Keserasian / Kesopanan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['penguasaan_materi', 'kesesuaian_tema', 'vokal_intonasi', 'penampilan', 'keserasian'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Tema Pidato',
    materials: [
      'Santri Madrasah Saling Menyayangi: Wujudkan Madrasah yang Penuh Cinta dan Akhlak Mulia (KBC)',
      'Pendidikan Madrasah Mewujudkan Islam yang Damai (Stop Bullying! Aku Anak Madrasah yang Saling Menyayangi)',
      'Adab di Dunia Digital: Jari-Jariku, Tanggung Jawabku, Tak Lupa Waktu',
      'Kediri Kota Pesantren; Aku Pelajar, Aku Santri; Aku Sekolah Tetap Ngaji, Prestasiku Tetap Tinggi',
    ],
    rulesSummary: 'Pidato Bahasa Inggris maks 7 menit tanpa teks. 5 aspek penilaian 2 Juri. Tie-breaker: Penguasaan Materi.',
  },
  {
    id: 'kaligrafi',
    name: 'Kaligrafi Arab',
    shortName: 'Kaligrafi Arab',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Masjid Al Abror Atas',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kebenaran_kaidah', label: 'Kebenaran Tulisan Sesuai Kaidah', min: 0, max: 100 },
      { id: 'imajinasi_kreativitas', label: 'Kekayaan Imajinasi / Kreativitas', min: 0, max: 100 },
      { id: 'tata_warna', label: 'Tata Warna', min: 0, max: 100 },
      { id: 'komposisi', label: 'Komposisi', min: 0, max: 100 },
      { id: 'kebersihan', label: 'Kebersihan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['imajinasi_kreativitas', 'kebenaran_kaidah', 'komposisi', 'tata_warna', 'kebersihan'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Pilihan Lafadz',
    materials: [
      'رَبِّ زِدْنِيْ عِلْمًا (Rabbi zidnii ilmaa)',
      'الْعِلْمُ بِلَا عَمَلٍ كَالشَّجَرِ بِلَا ثَمَرٍ (Al-ilmu bila amalin kasy-syajari bila tsamarin)',
      'الأَدَبُ فَوْقَ الْعِلْمِ (Al-adabu fauqal ilmi)',
      'آفَةُ الْعِلْمِ النِّسْيَانُ (Aafatul ilmi an-nisyaanu)',
    ],
    rulesSummary: 'Kertas bcTik 30x40 cm, alat crayon, waktu 08.00–12.00 (4 jam). Tie-breaker: Kekayaan Imajinasi/Kreativitas.',
  },
  {
    id: 'melukis',
    name: 'Melukis',
    shortName: 'Melukis',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Aula MTs Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'originalitas', label: 'Originalitas', min: 0, max: 100 },
      { id: 'kreativitas', label: 'Kreativitas (Penguasaan Teknik)', min: 0, max: 100 },
      { id: 'daya_ungkap', label: 'Kemampuan Daya Ungkap / Visualisasi Tema', min: 0, max: 100 },
      { id: 'komposisi_warna', label: 'Komposisi Warna / Bentuk', min: 0, max: 100 },
      { id: 'artistik', label: 'Artistik / Keindahan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['kreativitas', 'originalitas', 'daya_ungkap', 'komposisi_warna', 'artistik'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Tema Lukisan',
    materials: [
      'Madrasah Penuh Cinta',
      'Keragaman Budaya Kekuatan Bangsa Indonesia',
      'Kota Kediri yang MAPAN: Maju, Agamis, Produktif, Aman, Ngangeni',
    ],
    rulesSummary: 'Kertas bcTik 30x40 cm, alat crayon, waktu 08.00–14.00 (6 jam). Tie-breaker: Kreativitas.',
  },
  {
    id: 'menyanyi_islami',
    name: 'Menyanyi Lagu Islami',
    shortName: 'Menyanyi Islami',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Pendopo Kecamatan',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'kualitas_vokal', label: 'Kualitas Vokal', min: 0, max: 100 },
      { id: 'harmonisasi', label: 'Harmonisasi', min: 0, max: 100 },
      { id: 'penjiwaan', label: 'Penjiwaan', min: 0, max: 100 },
      { id: 'teknik_menyanyi', label: 'Teknik Menyanyi', min: 0, max: 100 },
      { id: 'improvisasi', label: 'Improvisasi', min: 0, max: 100 },
      { id: 'penampilan', label: 'Penampilan', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['kualitas_vokal', 'improvisasi', 'teknik_menyanyi', 'harmonisasi', 'penjiwaan', 'penampilan'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Pilihan Lagu',
    materials: [
      'Ibu (Shaka)',
      'Ya Rasulallah (Raihan)',
      'Ya Saidi (Ai Khotijah)',
      'Atfaitha',
    ],
    rulesSummary: 'Memilih salah satu dari 4 lagu wajib pilihan, tanpa salam. Tie-breaker: Kualitas Vokal & Improvisasi.',
  },
  {
    id: 'puisi',
    name: 'Baca Puisi',
    shortName: 'Baca Puisi',
    field: 'seni',
    categories: ['putra', 'putri'],
    type: 'perorangan',
    maxPerSchool: 3,
    venue: 'Balai Desa Sukosewu',
    scheduleDate: '28 Januari 2027',
    scoringMode: 'criteria_2_jury',
    criteria: [
      { id: 'ekspresi_penghayatan', label: 'Ekspresi & Penghayatan', min: 0, max: 100 },
      { id: 'teknik_vokal', label: 'Teknik Vokal (Suara, Intonasi, Aksentuasi, Artikulasi)', min: 0, max: 100 },
      { id: 'gaya_penampilan', label: 'Gaya / Penampilan', min: 0, max: 100 },
      { id: 'ketentuan_umum', label: 'Ketentuan Umum', min: 0, max: 100 },
    ],
    tieBreakerCriteriaIds: ['teknik_vokal', 'ekspresi_penghayatan', 'gaya_penampilan', 'ketentuan_umum'],
    sharedThirdPlace: false,
    hasHarapan: true,
    materialLabel: 'Pilihan Judul Puisi',
    materials: [
      'Ibu — Karya Mustofa Bisri',
      'Kita adalah Pemilik Sah Republik Ini — Karya Taufik Ismail',
      'Pesona Alam Hijau — Karya Faozan Tri Nugroho',
      'Kerendahan Hati — Karya Taufik Ismail',
    ],
    rulesSummary: 'Membaca 1 dari 4 naskah puisi pilihan tanpa salam. Tie-breaker: Teknik Vokal.',
  },
];

export function getBranchById(id: string): CompetitionBranch | undefined {
  return COMPETITION_BRANCHES.find((b) => b.id === id);
}

export function getDefaultBranchSchedule(branch: CompetitionBranch): BranchScheduleConfig {
  const dateText = branch.scheduleDate;
  let dayName = branch.field === 'seni' ? 'Kamis' : 'Selasa';
  if (dateText.includes('26') && dateText.includes('27')) {
    dayName = 'Selasa – Rabu';
  } else if (dateText.includes('27')) {
    dayName = 'Rabu';
  } else if (dateText.includes('28')) {
    dayName = 'Kamis';
  } else if (dateText.includes('26')) {
    dayName = 'Selasa';
  }

  return {
    branchId: branch.id,
    dayName,
    dateText,
    timeText: branch.field === 'seni' ? '08.00 – 14.00 WIB' : '07.30 – 15.00 WIB',
    venue: branch.venue,
  };
}

export function getEffectiveBranchSchedule(
  branch: CompetitionBranch,
  branchSchedules?: Record<string, BranchScheduleConfig>
): BranchScheduleConfig {
  const defaults = getDefaultBranchSchedule(branch);
  const override = branchSchedules?.[branch.id];
  if (!override) return defaults;
  return {
    branchId: branch.id,
    dayName: override.dayName?.trim() || defaults.dayName,
    dateText: override.dateText?.trim() || defaults.dateText,
    timeText: override.timeText?.trim() || defaults.timeText,
    venue: override.venue?.trim() || defaults.venue,
  };
}
