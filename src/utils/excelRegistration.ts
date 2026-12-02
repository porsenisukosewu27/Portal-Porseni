import * as XLSX from 'xlsx';
import { COMPETITION_BRANCHES, PORSENI_EVENT_INFO, getBranchById } from '../data/juknis.ts';
import type { CategoryGender, CompetitionBranch, Participant } from '../types.ts';
import { validateJuknisEntry } from './scoring.ts';

export interface ExcelImportEntry {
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

export interface ExcelParsedRow {
  excelRowNumber: number;
  branchId?: string;
  branchName: string;
  fieldLabel: string;
  category?: CategoryGender;
  rawCategory: string;
  rawName: string;
  rawNisn: string;
  rawBirthPlace: string;
  rawBirthDate: string;
  rawGrade: string;
  rawExtra: string;
  entry?: ExcelImportEntry;
  valid: boolean;
  errors: string[];
}

export interface ExcelParseSummary {
  fileName: string;
  sheetName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  rows: ExcelParsedRow[];
  fatalError?: string;
}

const INDONESIAN_MONTHS: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nop: 11,
  nopember: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

const BRANCH_ALIASES: Record<string, string> = {
  lari: 'lari',
  'lari 80/60': 'lari',
  'lari 80/60m': 'lari',
  'lari 80/60 meter': 'lari',
  'lari 80m': 'lari',
  'lari 60m': 'lari',
  'tolak peluru': 'tolak_peluru',
  'lompat jauh': 'lompat_jauh',
  bulutangkis: 'bulutangkis',
  'bulu tangkis': 'bulutangkis',
  badminton: 'bulutangkis',
  'bulutangkis / badminton': 'bulutangkis',
  'tenis meja': 'tenis_meja',
  pingpong: 'tenis_meja',
  catur: 'catur',
  'voly mini': 'voly_mini',
  'voly ball mini': 'voly_mini',
  'voli mini': 'voly_mini',
  'bola voli mini': 'voly_mini',
  voly: 'voly_mini',
  voli: 'voly_mini',
  'pencak silat': 'pencak_silat',
  'seni pencak silat': 'pencak_silat',
  silat: 'pencak_silat',
  futsal: 'futsal',
  renang: 'renang',
  'renang 50m': 'renang',
  'renang gaya bebas 50m': 'renang',
  'renang gaya bebas 50m (khusus)': 'renang',
  mtq: 'mtq',
  "musabaqah tilawatil qur'an": 'mtq',
  "musabaqah tilawatil qur'an (mtq)": 'mtq',
  tahfidz: 'tahfidz',
  'tahfidz (mhq juz 30)': 'tahfidz',
  mhq: 'tahfidz',
  'pildacil indo': 'pildacil_id',
  'pildacil indonesia': 'pildacil_id',
  'pildacil bahasa indonesia': 'pildacil_id',
  'pildacil arab': 'pildacil_ar',
  'pildacil bahasa arab': 'pildacil_ar',
  'pildacil inggris': 'pildacil_en',
  'pildacil bahasa inggris': 'pildacil_en',
  kaligrafi: 'kaligrafi',
  'kaligrafi arab': 'kaligrafi',
  melukis: 'melukis',
  lukis: 'melukis',
  'menyanyi islami': 'menyanyi_islami',
  'menyanyi lagu islami': 'menyanyi_islami',
  menyanyi: 'menyanyi_islami',
  puisi: 'puisi',
  'baca puisi': 'puisi',
};

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

function resolveBranch(rawCode: string, rawName: string): CompetitionBranch | undefined {
  const cleanCode = normalizeText(rawCode).replace(/\s+/g, '_');
  if (cleanCode) {
    const byId = getBranchById(cleanCode);
    if (byId) return byId;
    if (BRANCH_ALIASES[cleanCode]) {
      return getBranchById(BRANCH_ALIASES[cleanCode]);
    }
  }

  const cleanName = normalizeText(rawName);
  if (cleanName) {
    if (BRANCH_ALIASES[cleanName]) {
      return getBranchById(BRANCH_ALIASES[cleanName]);
    }
    const exactMatch = COMPETITION_BRANCHES.find(
      (b) =>
        b.id === cleanName ||
        normalizeText(b.name) === cleanName ||
        normalizeText(b.shortName) === cleanName
    );
    if (exactMatch) return exactMatch;

    const partialMatch = COMPETITION_BRANCHES.find(
      (b) =>
        cleanName.includes(normalizeText(b.shortName)) ||
        normalizeText(b.name).includes(cleanName)
    );
    if (partialMatch) return partialMatch;
  }

  return undefined;
}

function resolveCategory(rawCat: unknown): CategoryGender | undefined {
  const c = normalizeText(rawCat);
  if (c === 'putra' || c === 'pa' || c === 'l' || c === 'laki-laki' || c === 'laki laki') {
    return 'putra';
  }
  if (c === 'putri' || c === 'pi' || c === 'p' || c === 'perempuan') {
    return 'putri';
  }
  return undefined;
}

function parseExcelDateValue(
  raw: unknown,
  ssfParseDateCode?: (serial: number) => { y: number; m: number; d: number } | null
): { iso: string; display: string } {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const iso = `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
    return { iso, display: iso };
  }

  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 70000) {
    const parsed = ssfParseDateCode ? ssfParseDateCode(raw) : null;
    if (parsed && parsed.y >= 1990 && parsed.y <= 2030) {
      const iso = `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
      return { iso, display: iso };
    }
    const utcDate = new Date(Math.round((raw - 25569) * 86400 * 1000));
    if (!Number.isNaN(utcDate.getTime())) {
      const y = utcDate.getUTCFullYear();
      if (y >= 1990 && y <= 2030) {
        const iso = `${y}-${pad2(utcDate.getUTCMonth() + 1)}-${pad2(utcDate.getUTCDate())}`;
        return { iso, display: iso };
      }
    }
  }

  const str = String(raw ?? '').trim();
  if (!str) return { iso: '', display: '' };

  // YYYY-MM-DD or YYYY/MM/DD
  let m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const iso = `${m[1]}-${pad2(Number(m[2]))}-${pad2(Number(m[3]))}`;
    return { iso, display: iso };
  }

  // DD-MM-YYYY or DD/MM/YYYY
  m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const iso = `${year}-${pad2(month)}-${pad2(day)}`;
      return { iso, display: iso };
    }
  }

  // Indonesian text date: "15 Juni 2015" or "15-Jun-2015"
  m = str.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const monthNum = INDONESIAN_MONTHS[m[2].toLowerCase()];
    const year = Number(m[3]);
    if (monthNum && day >= 1 && day <= 31) {
      const iso = `${year}-${pad2(monthNum)}-${pad2(day)}`;
      return { iso, display: iso };
    }
  }

  return { iso: '', display: str };
}

function parseGradeValue(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  const str = normalizeText(raw).replace(/^kelas\s*|^kls\s*/i, '');
  const roman: Record<string, number> = {
    i: 1,
    ii: 2,
    iii: 3,
    iv: 4,
    v: 5,
    vi: 6,
  };
  if (roman[str] !== undefined) return roman[str];
  const digits = str.match(/\d+/);
  if (digits) return Number(digits[0]);
  return NaN;
}

function parseNisnValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return String(Math.trunc(raw));
  }
  return String(raw).trim().replace(/^'+/, '').replace(/\s+/g, '');
}

function resolveMaterialValue(
  branch: CompetitionBranch,
  rawExtra: string
): { material?: string; error?: string } {
  if (!branch.materials || branch.materials.length === 0) {
    return {};
  }
  const trimmed = rawExtra.trim();
  if (!trimmed) {
    return { material: branch.materials[0] };
  }

  // Allow numeric index 1..N matching sheet 2 guide
  if (/^\d+$/.test(trimmed)) {
    const idx = Number(trimmed) - 1;
    if (idx >= 0 && idx < branch.materials.length) {
      return { material: branch.materials[idx] };
    }
    return {
      error: `Pilihan nomor materi "${trimmed}" tidak tersedia (pilih 1–${branch.materials.length} atau kosongkan).`,
    };
  }

  const lower = normalizeText(trimmed);
  const exact = branch.materials.find((m) => normalizeText(m) === lower);
  if (exact) return { material: exact };

  const partial = branch.materials.find(
    (m) => normalizeText(m).includes(lower) || lower.includes(normalizeText(m).slice(0, 14))
  );
  if (partial) return { material: partial };

  return {
    error: `Pilihan materi "${trimmed}" tidak sesuai daftar Juknis (cek sheet Panduan_&_Daftar_Materi).`,
  };
}

function getBranchInstructionNote(branch: CompetitionBranch): string {
  if (branch.type === 'beregu') {
    return `Beregu maks ${branch.teamSize} pemain. Pisahkan nama anggota regu dengan koma pada kolom Materi/Anggota Regu. NISN kapten opsional.`;
  }
  if (branch.materials && branch.materials.length > 0) {
    const options = branch.materials.map((m, i) => `${i + 1}. ${m}`).join(' | ');
    return `${branch.materialLabel ?? 'Pilihan Materi'} (isi nomor 1–${branch.materials.length} atau teks): ${options}`;
  }
  return 'Perorangan wajib NISN (8–12 digit) · Maks Kelas 5 · Lahir >= 2014-07-01';
}

export async function downloadCollectiveExcelTemplate(madrasahName?: string): Promise<void> {

  const wb = XLSX.utils.book_new();

  // Sheet 1: Single unified template for ALL Cabor & Casen
  const templateRows: Array<Array<string | number>> = [
    ['TEMPLATE PENDAFTARAN KOLEKTIF PORSENI MI KECAMATAN SUKOSEWU TAHUN 2027 (SEMUA CABOR & CASEN)'],
    [
      `Petunjuk: Isi kolom Nama_Peserta_atau_Regu s/d Kelas pada cabang yang diikuti${
        madrasahName ? ` untuk ${madrasahName}` : ''
      }. Biarkan baris kosong jika tidak mendaftar pada slot tersebut. Maksimal Kelas ${
        PORSENI_EVENT_INFO.maxGradeAllowed
      } TA ${PORSENI_EVENT_INFO.academicYear}, lahir >= ${PORSENI_EVENT_INFO.maxBirthDateAllowed}.`,
    ],
    [],
    [
      'No',
      'Bidang',
      'Kode_Cabang',
      'Nama_Cabang',
      'Kategori',
      'Slot_Ke',
      'Nama_Peserta_atau_Regu',
      'NISN',
      'Tempat_Lahir',
      'Tanggal_Lahir',
      'Kelas',
      'Materi_Lomba_atau_Anggota_Regu',
      'Keterangan_Juknis',
    ],
  ];

  let rowNum = 1;
  for (const branch of COMPETITION_BRANCHES) {
    const note = getBranchInstructionNote(branch);
    for (const cat of branch.categories) {
      for (let slot = 1; slot <= branch.maxPerSchool; slot++) {
        templateRows.push([
          rowNum++,
          branch.field === 'olahraga' ? 'Olahraga' : 'Seni',
          branch.id,
          branch.name,
          cat === 'putra' ? 'Putra' : 'Putri',
          slot,
          '', // Nama_Peserta_atau_Regu
          '', // NISN
          '', // Tempat_Lahir
          '', // Tanggal_Lahir
          '', // Kelas
          '', // Materi_Lomba_atau_Anggota_Regu
          note,
        ]);
      }
    }
  }

  const wsMain = XLSX.utils.aoa_to_sheet(templateRows);
  wsMain['!cols'] = [
    { wch: 5 },  // No
    { wch: 10 }, // Bidang
    { wch: 16 }, // Kode_Cabang
    { wch: 30 }, // Nama_Cabang
    { wch: 10 }, // Kategori
    { wch: 8 },  // Slot_Ke
    { wch: 28 }, // Nama_Peserta_atau_Regu
    { wch: 15 }, // NISN
    { wch: 16 }, // Tempat_Lahir
    { wch: 16 }, // Tanggal_Lahir
    { wch: 8 },  // Kelas
    { wch: 36 }, // Materi_Lomba_atau_Anggota_Regu
    { wch: 56 }, // Keterangan_Juknis
  ];
  wsMain['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 12 } },
  ];

  // Format NISN (col H = idx 7) and Tanggal_Lahir (col J = idx 9) cells as text so Excel keeps leading zeros & YYYY-MM-DD
  for (let r = 4; r < templateRows.length; r++) {
    for (const c of [7, 9]) {
      const addr = XLSX.utils.encode_cell({ r, c });
      wsMain[addr] = { t: 's', v: '', z: '@' };
    }
  }

  XLSX.utils.book_append_sheet(wb, wsMain, 'Pendaftaran_Kolektif');

  // Sheet 2: Reference Guide & Materials
  const guideRows: Array<Array<string | number>> = [
    ['PANDUAN PENGISIAN & DAFTAR MATERI LOMBA PORSENI MI SUKOSEWU 2027'],
    ['Aturan Umum Juknis:'],
    [
      `1. Siswa aktif MI Kecamatan Sukosewu maksimal Kelas ${PORSENI_EVENT_INFO.maxGradeAllowed} Tahun Ajaran ${PORSENI_EVENT_INFO.academicYear}.`,
    ],
    [
      '2. Kelahiran minimal 1 Juli 2014 (format YYYY-MM-DD misalnya 2015-06-15, atau DD/MM/YYYY misalnya 15/06/2015).',
    ],
    [
      '3. Kuota maksimal tiap lembaga adalah 3 Putra dan 3 Putri per cabang (khusus Futsal hanya kategori Putra).',
    ],
    [
      '4. Untuk cabang Seni bermateri (Pildacil, Kaligrafi, Melukis, Menyanyi, Puisi), isi angka pilihan (1, 2, 3, ...) atau salin teks materi di bawah. Kosongkan untuk pilihan default.',
    ],
    [
      '5. Untuk cabang Beregu (Voly Ball Mini maks 8 pemain, Futsal maks 10 pemain), tuliskan nama-nama anggota regu dipisahkan koma pada kolom Materi_Lomba_atau_Anggota_Regu.',
    ],
    [],
    [
      'No',
      'Kode_Cabang',
      'Bidang',
      'Nama_Cabang',
      'Kategori',
      'Tipe',
      'Kuota_MI',
      'Daftar_Pilihan_Materi_atau_Ketentuan',
    ],
  ];

  COMPETITION_BRANCHES.forEach((b, idx) => {
    const materialInfo =
      b.materials && b.materials.length > 0
        ? b.materials.map((m, i) => `${i + 1}. ${m}`).join(' | ')
        : b.type === 'beregu'
        ? `Maks ${b.teamSize} pemain (pisah koma)`
        : b.rulesSummary;
    guideRows.push([
      idx + 1,
      b.id,
      b.field === 'olahraga' ? 'Olahraga (Cabor)' : 'Seni (Casen)',
      b.name,
      b.categories.map((c) => (c === 'putra' ? 'Putra' : 'Putri')).join(' & '),
      b.type === 'beregu' ? 'Beregu' : 'Perorangan',
      `Maks ${b.maxPerSchool} per kategori`,
      materialInfo,
    ]);
  });

  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [
    { wch: 5 },
    { wch: 16 },
    { wch: 18 },
    { wch: 30 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 70 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan_&_Daftar_Materi');

  const safeMiSlug = (madrasahName ?? 'Kontingen_MI')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const filename = `Template_Pendaftaran_Kolektif_PORSENI_2027_${safeMiSlug}.xlsx`;
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h === cand);
    if (idx !== -1) return idx;
  }
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

export async function parseCollectiveExcelFile(
  file: File,
  existingParticipants: Participant[],
  madrasahId: string
): Promise<ExcelParseSummary> {
  try {
    const ssfParseDateCode = XLSX.SSF?.parse_date_code?.bind(XLSX.SSF);
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: false });

    if (!wb.SheetNames || wb.SheetNames.length === 0) {
      return {
        fileName: file.name,
        sheetName: '-',
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        rows: [],
        fatalError: 'File Excel kosong atau tidak memiliki sheet.',
      };
    }

    const preferredSheet =
      wb.SheetNames.find((s) => normalizeText(s).includes('pendaftaran')) ?? wb.SheetNames[0];
    const ws = wb.Sheets[preferredSheet];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

    // Locate the header row within top 20 rows
    let headerRowIdx = -1;
    let headersNorm: string[] = [];
    for (let r = 0; r < Math.min(20, aoa.length); r++) {
      const row = aoa[r] ?? [];
      const norms = row.map((cell) => normalizeText(cell).replace(/[^a-z0-9]+/g, '_'));
      const hasName = norms.some((h) => h.includes('nama_peserta') || h === 'nama' || h.includes('nama_lengkap'));
      const hasBranch = norms.some((h) => h.includes('kode_cabang') || h.includes('nama_cabang') || h === 'cabang');
      if (hasName && hasBranch) {
        headerRowIdx = r;
        headersNorm = norms;
        break;
      }
    }

    if (headerRowIdx === -1) {
      return {
        fileName: file.name,
        sheetName: preferredSheet,
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        rows: [],
        fatalError:
          'Format kolom template tidak dikenali. Pastikan menggunakan template Excel resmi dari tombol Unduh Template.',
      };
    }

    const colIdx = {
      branchCode: findColumnIndex(headersNorm, ['kode_cabang', 'branch_id', 'kode']),
      branchName: findColumnIndex(headersNorm, ['nama_cabang', 'cabang', 'cabor_casen']),
      category: findColumnIndex(headersNorm, ['kategori', 'kat', 'jenis_kelamin', 'gender']),
      fullName: findColumnIndex(headersNorm, [
        'nama_peserta_atau_regu',
        'nama_peserta',
        'nama_lengkap',
        'nama_regu',
        'nama',
      ]),
      nisn: findColumnIndex(headersNorm, ['nisn']),
      birthPlace: findColumnIndex(headersNorm, ['tempat_lahir', 'tmp_lahir']),
      birthDate: findColumnIndex(headersNorm, ['tanggal_lahir', 'tgl_lahir']),
      grade: findColumnIndex(headersNorm, ['kelas', 'kls']),
      extra: findColumnIndex(headersNorm, [
        'materi_lomba_atau_anggota_regu',
        'materi_lomba',
        'materi',
        'anggota_regu',
        'anggota',
      ]),
    };

    if (colIdx.fullName === -1 || (colIdx.branchCode === -1 && colIdx.branchName === -1)) {
      return {
        fileName: file.name,
        sheetName: preferredSheet,
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        rows: [],
        fatalError:
          'Kolom wajib (Kode_Cabang/Nama_Cabang dan Nama_Peserta_atau_Regu) tidak ditemukan pada header.',
      };
    }

    // Track existing active quota & duplicates for this madrasah
    const quotaTracker = new Map<string, number>();
    const existingNamesBySlot = new Map<string, Set<string>>();
    for (const p of existingParticipants) {
      if (p.madrasahId === madrasahId && p.status !== 'diskualifikasi') {
        const key = `${p.branchId}:${p.category}`;
        quotaTracker.set(key, (quotaTracker.get(key) ?? 0) + 1);
        const nameSet = existingNamesBySlot.get(key) ?? new Set<string>();
        nameSet.add(p.fullName.trim().toLowerCase());
        existingNamesBySlot.set(key, nameSet);
      }
    }

    const parsedRows: ExcelParsedRow[] = [];

    for (let r = headerRowIdx + 1; r < aoa.length; r++) {
      const row = aoa[r] ?? [];
      const rawName = String(colIdx.fullName >= 0 ? row[colIdx.fullName] ?? '' : '').trim();

      // Skip blank template slots where participant name is empty
      if (!rawName) continue;

      const rawCode = String(colIdx.branchCode >= 0 ? row[colIdx.branchCode] ?? '' : '').trim();
      const rawBranchName = String(colIdx.branchName >= 0 ? row[colIdx.branchName] ?? '' : '').trim();
      const rawCategory = String(colIdx.category >= 0 ? row[colIdx.category] ?? '' : '').trim();
      const rawNisn = parseNisnValue(colIdx.nisn >= 0 ? row[colIdx.nisn] : '');
      const rawBirthPlace =
        String(colIdx.birthPlace >= 0 ? row[colIdx.birthPlace] ?? '' : '').trim() || 'Bojonegoro';
      const parsedDate = parseExcelDateValue(
        colIdx.birthDate >= 0 ? row[colIdx.birthDate] : '',
        ssfParseDateCode
      );
      const rawGradeVal = colIdx.grade >= 0 ? row[colIdx.grade] : '';
      const rawGradeStr = String(rawGradeVal ?? '').trim();
      const gradeNum = parseGradeValue(rawGradeVal);
      const rawExtra = String(colIdx.extra >= 0 ? row[colIdx.extra] ?? '' : '').trim();

      const rowErrors: string[] = [];
      const branch = resolveBranch(rawCode, rawBranchName);
      if (!branch) {
        rowErrors.push(`Cabang lomba "${rawBranchName || rawCode || '-'}" tidak dikenali dalam Juknis.`);
      }

      const category = resolveCategory(rawCategory);
      if (!category) {
        rowErrors.push(`Kategori "${rawCategory || '-'}" harus diisi Putra atau Putri.`);
      }

      let teamMembers: string[] | undefined;
      let selectedMaterial: string | undefined;

      if (branch) {
        if (branch.type === 'beregu' && rawExtra) {
          teamMembers = rawExtra
            .split(/[,;\n]+/)
            .map((m) => m.trim())
            .filter(Boolean);
        } else if (branch.materials && branch.materials.length > 0) {
          const matRes = resolveMaterialValue(branch, rawExtra);
          if (matRes.error) {
            rowErrors.push(matRes.error);
          } else {
            selectedMaterial = matRes.material;
          }
        }
      }

      if (branch && category) {
        const juknisCheck = validateJuknisEntry({
          branchId: branch.id,
          category,
          fullName: rawName,
          nisn: rawNisn,
          birthPlace: rawBirthPlace,
          birthDate: parsedDate.iso,
          grade: gradeNum,
          teamMembers,
        });
        rowErrors.push(...juknisCheck.reasons);

        const slotKey = `${branch.id}:${category}`;
        const normName = rawName.toLowerCase();
        const usedNames = existingNamesBySlot.get(slotKey) ?? new Set<string>();
        if (usedNames.has(normName)) {
          rowErrors.push(
            `Nama "${rawName}" sudah terdaftar atau duplikat di ${branch.shortName} ${
              category === 'putra' ? 'Putra' : 'Putri'
            }.`
          );
        }

        const currentQuota = quotaTracker.get(slotKey) ?? 0;
        if (currentQuota >= branch.maxPerSchool) {
          rowErrors.push(
            `Kuota ${branch.shortName} ${
              category === 'putra' ? 'Putra' : 'Putri'
            } sudah penuh (maks ${branch.maxPerSchool}).`
          );
        }

        if (rowErrors.length === 0) {
          quotaTracker.set(slotKey, currentQuota + 1);
          usedNames.add(normName);
          existingNamesBySlot.set(slotKey, usedNames);
        }
      }

      const valid = rowErrors.length === 0 && Boolean(branch) && Boolean(category);

      parsedRows.push({
        excelRowNumber: r + 1,
        branchId: branch?.id,
        branchName: branch?.shortName ?? (rawBranchName || rawCode || '-'),
        fieldLabel: branch ? (branch.field === 'olahraga' ? 'Cabor' : 'Casen') : '-',
        category,
        rawCategory: category ? (category === 'putra' ? 'Putra' : 'Putri') : rawCategory || '-',
        rawName,
        rawNisn: rawNisn || '-',
        rawBirthPlace,
        rawBirthDate: parsedDate.iso || parsedDate.display || '-',
        rawGrade: Number.isInteger(gradeNum) ? String(gradeNum) : rawGradeStr || '-',
        rawExtra,
        entry:
          valid && branch && category
            ? {
                branchId: branch.id,
                category,
                fullName: rawName,
                nisn: rawNisn || '-',
                birthPlace: rawBirthPlace,
                birthDate: parsedDate.iso,
                grade: gradeNum,
                selectedMaterial,
                teamMembers,
              }
            : undefined,
        valid,
        errors: rowErrors,
      });
    }

    const validCount = parsedRows.filter((r) => r.valid).length;
    const invalidCount = parsedRows.length - validCount;

    return {
      fileName: file.name,
      sheetName: preferredSheet,
      totalRows: parsedRows.length,
      validCount,
      invalidCount,
      rows: parsedRows,
    };
  } catch {
    return {
      fileName: file.name,
      sheetName: '-',
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      rows: [],
      fatalError:
        'Gagal membaca file Excel. Pastikan file berformat .xlsx, .xls, atau .csv yang tidak rusak.',
    };
  }
}
