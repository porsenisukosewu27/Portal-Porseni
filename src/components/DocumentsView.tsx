import { useEffect, useMemo, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  PORSENI_EVENT_INFO,
  PORSENI_LOGO_URL,
  getBranchById,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type {
  BeritaAcaraMeta,
  CategoryGender,
  FieldType,
  PorseniDatabase,
  SKConfig,
} from '../types.ts';
import type { AllBranchWinnerItem, GeneralStandingRow } from '../utils/scoring.ts';

interface DocumentsViewProps {
  db: PorseniDatabase;
  allowedField: 'all' | FieldType;
  allowedBranchId?: string;
  canEditSk: boolean;
  onSaveBeritaAcara: (meta: BeritaAcaraMeta) => Promise<void>;
  onSaveSk: (sk: SKConfig) => Promise<void>;
  standings: GeneralStandingRow[];
  branchResults: AllBranchWinnerItem[];
}

export default function DocumentsView({
  db,
  allowedField,
  allowedBranchId,
  canEditSk,
  onSaveBeritaAcara,
  onSaveSk,
  standings,
  branchResults,
}: DocumentsViewProps) {
  const availableBranches = useMemo(
    () =>
      COMPETITION_BRANCHES.filter(
        (b) =>
          (!allowedBranchId || b.id === allowedBranchId) &&
          (allowedField === 'all' || b.field === allowedField)
      ),
    [allowedField, allowedBranchId]
  );

  const [docTab, setDocTab] = useState<'berita_acara' | 'sk_hasil'>('berita_acara');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    allowedBranchId ?? (allowedField === 'olahraga' ? 'lari' : 'mtq')
  );
  const [selectedCategory, setSelectedCategory] = useState<CategoryGender>('putra');

  const branch =
    availableBranches.find((b) => b.id === selectedBranchId) ?? availableBranches[0];
  const baKey = `${branch.id}:${selectedCategory}`;

  useEffect(() => {
    if (allowedBranchId) {
      setSelectedBranchId(allowedBranchId);
    } else if (!availableBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(availableBranches[0]?.id ?? 'mtq');
    }
  }, [allowedBranchId, availableBranches, selectedBranchId]);

  useEffect(() => {
    if (branch && !branch.categories.includes(selectedCategory)) {
      setSelectedCategory(branch.categories[0]);
    }
  }, [branch, selectedCategory]);

  const currentBa: BeritaAcaraMeta = useMemo(() => {
    const existing = db.beritaAcara[baKey];
    if (existing) return existing;
    const sched = getEffectiveBranchSchedule(branch, db.branchSchedules);
    return {
      key: baKey,
      branchId: branch.id,
      category: selectedCategory,
      dayName: sched.dayName,
      dateText: sched.dateText,
      timeText: sched.timeText,
      venue: sched.venue,
      coordinatorName: '',
      jury1Name: '',
      jury2Name: '',
    };
  }, [db.beritaAcara, db.branchSchedules, baKey, branch, selectedCategory]);

  const currentWinners = useMemo(() => {
    const found = branchResults.find(
      (r) => r.branch.id === branch.id && r.category === selectedCategory
    );
    return found?.winners ?? [];
  }, [branchResults, branch.id, selectedCategory]);

  function updateBa(patch: Partial<BeritaAcaraMeta>) {
    void onSaveBeritaAcara({ ...currentBa, ...patch });
  }

  function updateSk(patch: Partial<SKConfig>) {
    void onSaveSk({
      ...db.skConfig,
      ...patch,
    });
  }

  const completedBranchesForSk = branchResults.filter((r) => r.winners.length > 0);
  const juaraUmum1 = standings[0];

  return (
    <div className="space-y-6">
      {/* Top Switcher & Actions */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Dokumen Resmi: Berita Acara Per Bidang &amp; SK Hasil Porseni
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Terisi otomatis dari hasil penilaian 2 Juri dan skor pertandingan. Siap cetak PDF.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setDocTab('berita_acara')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  docTab === 'berita_acara'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Berita Acara Lomba
              </button>
              {canEditSk && (
                <button
                  type="button"
                  onClick={() => setDocTab('sk_hasil')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    docTab === 'sk_hasil'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  SK Hasil Porseni
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak / Simpan PDF
            </button>
          </div>
        </div>

        {docTab === 'berita_acara' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div className="lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Cabang Perlombaan</label>
              {allowedBranchId ? (
                <div className="w-full px-2.5 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm font-semibold text-slate-900">
                  {branch.name} ({branch.field === 'olahraga' ? 'Olahraga' : 'Seni'})
                </div>
              ) : (
                <select
                  value={branch.id}
                  onChange={(e) => {
                    const nextB = getBranchById(e.target.value);
                    setSelectedBranchId(e.target.value);
                    if (nextB && !nextB.categories.includes(selectedCategory)) {
                      setSelectedCategory(nextB.categories[0]);
                    }
                  }}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm"
                >
                  {availableBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.field === 'olahraga' ? 'Olahraga' : 'Seni'})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as CategoryGender)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-sm capitalize"
              >
                {branch.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Koordinator Lomba</label>
              <input
                type="text"
                placeholder="Nama Koordinator"
                value={currentBa.coordinatorName}
                onChange={(e) => updateBa({ coordinatorName: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Juri I / Wasit I</label>
              <input
                type="text"
                placeholder="Nama Juri I"
                value={currentBa.jury1Name}
                onChange={(e) => updateBa({ jury1Name: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Juri II / Wasit II</label>
              <input
                type="text"
                placeholder="Nama Juri II"
                value={currentBa.jury2Name}
                onChange={(e) => updateBa({ jury2Name: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nomor SK Resmi</label>
              <input
                type="text"
                value={db.skConfig.skNumber}
                onChange={(e) => updateSk({ skNumber: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Penetapan</label>
              <input
                type="text"
                value={db.skConfig.skDateText}
                onChange={(e) => updateSk({ skDateText: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ketua KKMI Sukosewu</label>
              <input
                type="text"
                value={db.skConfig.kkmiChairName}
                onChange={(e) => updateSk({ kkmiChairName: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ketua Pelaksana (KKG MI)
              </label>
              <input
                type="text"
                value={db.skConfig.kkgChairName}
                onChange={(e) => updateSk({ kkgChairName: e.target.value })}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Document Preview Canvas */}
      {docTab === 'berita_acara' ? (
        <article className="bg-white border border-slate-200 rounded-xl p-10 max-w-4xl mx-auto text-slate-900 print:border-0 print:p-0 print:max-w-none">
          {/* Kop Surat Persis Berita_Acara_OlahRaga_eed40b3e.pdf */}
          <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-3 mb-6">
            <img src={PORSENI_LOGO_URL} alt="Logo Porseni" className="w-20 h-20 object-contain" />
            <div className="flex-1">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-800">
                PANITIA PORSENI
              </div>
              <div className="text-sm font-extrabold uppercase text-slate-900">
                KELOMPOK KERJA MADRASAH IBTIDAIYAH (KKMI)
              </div>
              <div className="text-sm font-extrabold uppercase text-slate-900">
                KECAMATAN SUKOSEWU
              </div>
              <div className="text-xs italic text-slate-700 mt-0.5">
                Sekretariat : {PORSENI_EVENT_INFO.secretariat}
              </div>
            </div>
          </div>

          <div className="text-center space-y-0.5 mb-6">
            <h3 className="text-sm font-bold uppercase">BERITA ACARA</h3>
            <div className="text-sm font-bold uppercase">
              HASIL KEJUARAAN BIDANG {branch.field === 'olahraga' ? 'OLAH RAGA' : 'SENI'}
            </div>
            <div className="text-sm font-bold uppercase">
              PORSENI MI KECAMATAN SUKOSEWU TAHUN 2027
            </div>
            <div className="text-xs font-bold uppercase">
              KKM MADRASAH IBTIDAIYAH KECAMATAN SUKOSEWU
            </div>
          </div>

          <p className="text-sm leading-relaxed mb-4">
            Pada hari ini <em>{currentBa.dayName}</em> tanggal <em>{currentBa.dateText}</em>, telah
            dilaksanakan Porseni MI Kecamatan Sukosewu:
          </p>

          <div className="grid grid-cols-[170px_12px_1fr] gap-y-1.5 text-sm mb-5 pl-2">
            <div>Cabang Perlombaan</div>
            <div>:</div>
            <div className="font-semibold">{branch.name}</div>

            <div>Kategori</div>
            <div>:</div>
            <div className="font-semibold capitalize">{selectedCategory}</div>

            <div>Tempat</div>
            <div>:</div>
            <div>{currentBa.venue}</div>

            <div>Waktu</div>
            <div>:</div>
            <div>{currentBa.timeText}</div>
          </div>

          <p className="text-sm leading-relaxed mb-4">
            Setelah menyaksikan penampilan dan pertandingan peserta, maka Dewan Juri / Wasit
            Pertandingan memutuskan dan menetapkan Juara sebagai berikut:
          </p>

          <table className="w-full border-collapse border border-slate-900 text-xs mb-6">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-900 px-2 py-2 text-center w-10">No</th>
                <th className="border border-slate-900 px-3 py-2 text-left w-36">Juara</th>
                <th className="border border-slate-900 px-3 py-2 text-left">Nama Peserta / Regu</th>
                <th className="border border-slate-900 px-3 py-2 text-left">Asal Lembaga</th>
                <th className="border border-slate-900 px-3 py-2 text-center w-32">Nilai / Skor</th>
              </tr>
            </thead>
            <tbody>
              {(currentWinners.length > 0
                ? currentWinners
                : Array.from({ length: branch.hasHarapan ? 6 : 3 }, (_, idx) => ({
                    rank: idx + 1,
                    rankLabel:
                      idx === 0
                        ? 'Juara I'
                        : idx === 1
                        ? 'Juara II'
                        : idx === 2
                        ? branch.sharedThirdPlace
                          ? 'Juara III Bersama'
                          : 'Juara III'
                        : idx === 3
                        ? 'Harapan I'
                        : idx === 4
                        ? 'Harapan II'
                        : 'Harapan III',
                    participant: null,
                    madrasahName: '',
                    scoreDisplay: '',
                  }))
              ).map((row, idx) => (
                <tr key={idx}>
                  <td className="border border-slate-900 px-2 py-2 text-center font-mono-num">
                    {idx + 1}.
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-semibold">
                    {row.rankLabel}
                  </td>
                  <td className="border border-slate-900 px-3 py-2 font-medium">
                    {row.participant?.fullName ?? ''}
                  </td>
                  <td className="border border-slate-900 px-3 py-2">{row.madrasahName}</td>
                  <td className="border border-slate-900 px-3 py-2 text-center font-mono-num">
                    {row.scoreDisplay}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-sm leading-relaxed mb-8">
            Demikian Berita Acara ini dibuat dengan sebenar-benarnya, dan Keputusan Dewan Juri /
            Wasit Pertandingan bersifat mutlak dan tidak dapat diganggu gugat.
          </p>

          <div className="text-sm mb-4">Sukosewu, {currentBa.dateText}</div>

          <table className="w-full text-sm">
            <thead>
              <tr className="text-left font-semibold">
                <th className="pb-3 w-44">Jabatan</th>
                <th className="pb-3">Nama</th>
                <th className="pb-3 w-48">Tanda Tangan</th>
              </tr>
            </thead>
            <tbody className="align-bottom">
              <tr>
                <td className="py-5">Koordinator Lomba</td>
                <td className="py-5">
                  : {currentBa.coordinatorName || '........................................'}
                </td>
                <td className="py-5">1. ........................................</td>
              </tr>
              <tr>
                <td className="py-5">Juri I / Wasit I</td>
                <td className="py-5">
                  : {currentBa.jury1Name || '........................................'}
                </td>
                <td className="py-5">2. ........................................</td>
              </tr>
              <tr>
                <td className="py-5">Juri II / Wasit II</td>
                <td className="py-5">
                  : {currentBa.jury2Name || '........................................'}
                </td>
                <td className="py-5">3. ........................................</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-10 text-xs italic text-slate-600">
            <div>Catatan :</div>
            <div>Dibuat rangkap 2 (dua) untuk panitia penyelenggara dan laporan ke Kemenag.</div>
          </div>
        </article>
      ) : (
        <article className="bg-white border border-slate-200 rounded-xl p-10 max-w-4xl mx-auto text-slate-900 print:border-0 print:p-0 print:max-w-none space-y-6">
          {/* Kop Surat SK */}
          <div className="flex items-center gap-4 border-b-4 border-double border-slate-900 pb-3">
            <img src={PORSENI_LOGO_URL} alt="Logo Porseni" className="w-20 h-20 object-contain" />
            <div className="flex-1 text-center">
              <div className="text-xs font-bold uppercase">
                KELOMPOK KERJA MADRASAH IBTIDAIYAH (KKMI)
              </div>
              <div className="text-base font-extrabold uppercase">KECAMATAN SUKOSEWU</div>
              <div className="text-xs italic text-slate-700">
                Sekretariat : {PORSENI_EVENT_INFO.secretariat}
              </div>
            </div>
          </div>

          <div className="text-center space-y-1">
            <div className="text-sm font-bold uppercase underline">SURAT KEPUTUSAN</div>
            <div className="text-xs font-bold uppercase">
              KETUA KKMI KECAMATAN SUKOSEWU KABUPATEN BOJONEGORO
            </div>
            <div className="text-xs font-mono-num">Nomor : {db.skConfig.skNumber}</div>
            <div className="text-xs font-bold uppercase pt-2">TENTANG</div>
            <div className="text-sm font-bold uppercase max-w-xl mx-auto">
              PENETAPAN PEMENANG LOMBA DAN JUARA UMUM PEKAN OLAHRAGA DAN SENI (PORSENI) MI
              KECAMATAN SUKOSEWU TAHUN 2027
            </div>
          </div>

          <div className="text-xs leading-relaxed space-y-3 text-justify">
            <div className="grid grid-cols-[110px_12px_1fr] gap-y-1">
              <div className="font-bold">Menimbang</div>
              <div>:</div>
              <div>
                a. bahwa untuk menumbuhkembangkan bakat, minat, sportivitas, dan prestasi peserta
                didik Madrasah Ibtidaiyah di Kecamatan Sukosewu telah diselenggarakan Porseni MI
                Kecamatan Sukosewu Tahun 2027 pada tanggal {db.skConfig.eventDates};
                <br />
                b. bahwa berdasarkan Berita Acara hasil penilaian Dewan Juri dan Wasit Pertandingan
                pada seluruh cabang olahraga dan seni, dipandang perlu menetapkan pemenang dan Juara
                Umum melalui Surat Keputusan.
              </div>
            </div>

            <div className="grid grid-cols-[110px_12px_1fr] gap-y-1">
              <div className="font-bold">Mengingat</div>
              <div>:</div>
              <div>
                1. Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;
                <br />
                2. Undang-Undang Nomor 3 Tahun 2005 tentang Sistem Keolahragaan Nasional;
                <br />
                3. Peraturan Menteri Agama RI Nomor 13 Tahun 2012 tentang Organisasi dan Tata Kerja
                Instansi Vertikal Kementerian Agama;
                <br />
                4. Buku Petunjuk Teknis (Juknis) Porseni MI Kecamatan Sukosewu Tahun 2027.
              </div>
            </div>

            <div className="text-center font-bold uppercase py-1">MEMUTUSKAN</div>

            <div className="grid grid-cols-[110px_12px_1fr] gap-y-2">
              <div className="font-bold">Menetapkan</div>
              <div>:</div>
              <div className="font-semibold">
                Keputusan Ketua KKMI Kecamatan Sukosewu tentang Hasil Kejuaraan Porseni MI
                Kecamatan Sukosewu Tahun 2027.
              </div>

              <div className="font-bold">KESATU</div>
              <div>:</div>
              <div>
                Menetapkan Juara Umum Porseni MI Kecamatan Sukosewu Tahun 2027 diraih oleh{' '}
                <strong>
                  {juaraUmum1 && juaraUmum1.totalPoints > 0
                    ? `${juaraUmum1.madrasah.name} (${juaraUmum1.gold} Emas, ${juaraUmum1.silver} Perak, ${juaraUmum1.bronze} Perunggu — Total ${juaraUmum1.totalPoints} Poin)`
                    : '(Belum ada perolehan poin)'}
                </strong>
                .
              </div>

              <div className="font-bold">KEDUA</div>
              <div>:</div>
              <div>
                Menetapkan Pemenang (Juara I, II, III, dan Harapan I, II, III Cabang Seni)
                masing-masing cabang lomba sebagaimana tercantum dalam Lampiran Keputusan ini.
              </div>

              <div className="font-bold">KETIGA</div>
              <div>:</div>
              <div>
                Keputusan ini berlaku sejak tanggal ditetapkan dan bersifat mutlak serta tidak dapat
                diganggu gugat.
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4">
            <div className="text-xs w-64 space-y-1">
              <div>Ditetapkan di : {db.skConfig.place}</div>
              <div>Pada tanggal : {db.skConfig.skDateText}</div>
              <div className="font-bold pt-2">Ketua KKMI Kecamatan Sukosewu</div>
              <div className="h-16" />
              <div className="font-bold underline">{db.skConfig.kkmiChairName}</div>
              <div className="font-mono-num">NIP. {db.skConfig.kkmiChairNip}</div>
            </div>
          </div>

          {/* Lampiran I & II */}
          <div className="print-break-after" />

          <div className="space-y-4 pt-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase">
              <FileText className="w-4 h-4 no-print" />
              <span>
                Lampiran I SK Nomor {db.skConfig.skNumber} — Klasemen Juara Umum Kontingen
              </span>
            </div>

            <table className="w-full border-collapse border border-slate-900 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-900 px-2 py-1.5 text-center">Rank</th>
                  <th className="border border-slate-900 px-2 py-1.5 text-left">Kontingen MI</th>
                  <th className="border border-slate-900 px-2 py-1.5 text-center">Emas (5)</th>
                  <th className="border border-slate-900 px-2 py-1.5 text-center">Perak (3)</th>
                  <th className="border border-slate-900 px-2 py-1.5 text-center">Perunggu (1)</th>
                  <th className="border border-slate-900 px-2 py-1.5 text-center">Total Poin</th>
                </tr>
              </thead>
              <tbody>
                {standings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-900 px-3 py-4 text-center italic text-slate-500"
                    >
                      Data kejuaraan umum kosong (belum ada data peserta terdaftar).
                    </td>
                  </tr>
                ) : (
                  standings.map((row) => (
                    <tr key={row.madrasah.id}>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono-num font-bold">
                        {row.totalPoints > 0 || row.totalMedals > 0 || row.harapan > 0
                          ? row.rank
                          : '—'}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 font-medium">
                        {row.madrasah.name}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono-num">
                        {row.gold}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono-num">
                        {row.silver}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono-num">
                        {row.bronze}
                      </td>
                      <td className="border border-slate-900 px-2 py-1 text-center font-mono-num font-bold">
                        {row.totalPoints}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            <div className="text-xs font-bold uppercase pt-4">
              Lampiran II — Rekapitulasi Pemenang Per Cabang Olahraga &amp; Seni
            </div>

            {completedBranchesForSk.length === 0 ? (
              <div className="text-xs text-slate-500 italic">
                Belum ada hasil cabang lomba yang diselesaikan.
              </div>
            ) : (
              <table className="w-full border-collapse border border-slate-900 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 px-2 py-1.5 text-left">
                      Cabang &amp; Kategori
                    </th>
                    <th className="border border-slate-900 px-2 py-1.5 text-left">Predikat</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-left">
                      Nama Pemenang
                    </th>
                    <th className="border border-slate-900 px-2 py-1.5 text-left">Asal MI</th>
                    <th className="border border-slate-900 px-2 py-1.5 text-center">Nilai/Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {completedBranchesForSk.flatMap((item) =>
                    item.winners.map((w) => (
                      <tr key={`${item.branch.id}-${item.category}-${w.participant.id}`}>
                        <td className="border border-slate-900 px-2 py-1">
                          {item.branch.shortName} ({item.category === 'putra' ? 'Pa' : 'Pi'})
                        </td>
                        <td className="border border-slate-900 px-2 py-1 font-semibold">
                          {w.rankLabel}
                        </td>
                        <td className="border border-slate-900 px-2 py-1">
                          {w.participant.fullName}
                        </td>
                        <td className="border border-slate-900 px-2 py-1">{w.madrasahName}</td>
                        <td className="border border-slate-900 px-2 py-1 text-center font-mono-num">
                          {w.scoreDisplay}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </article>
      )}
    </div>
  );
}
