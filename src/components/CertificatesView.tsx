import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Image as ImageIcon,
  PenTool,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Stamp,
  Type,
  Upload,
  Users,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  DEFAULT_CERTIFICATE_SETTINGS,
  PORSENI_LOGO_URL,
  UPLOADED_PIAGAM_JUARA_REF,
  UPLOADED_PIAGAM_PESERTA_REF,
  getBranchById,
  normalizeCertificateSettings,
} from '../data/juknis.ts';
import type {
  CertDesignStyle,
  CertificateSettings,
  CertificateTemplateConfig,
  PorseniDatabase,
  SignatureMode,
} from '../types.ts';
import type { AllBranchWinnerItem } from '../utils/scoring.ts';

interface CertificatesViewProps {
  db: PorseniDatabase;
  canEditTemplate: boolean;
  lockedMadrasahId?: string;
  onSaveCertSettings: (settings: CertificateSettings) => Promise<void>;
  branchResults: AllBranchWinnerItem[];
}

interface CertificateRenderItem {
  id: string;
  certNumber: string;
  mode: 'peserta' | 'juara';
  recipientName: string;
  madrasahName: string;
  branchName: string;
  categoryLabel: string;
  roleHeadline: string;
  medalType?: 'gold' | 'silver' | 'bronze' | 'harapan';
  teamMembers?: string[];
}

type EditorTab = 'design' | 'text' | 'logo' | 'signature';

function readFileAsDataUrl(file: File, onLoaded: (url: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoaded(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

function BuiltinKemenagCrest({
  className = 'w-11 h-11',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={style}
      aria-label="Lambang Kementerian Agama"
    >
      <polygon
        points="50,4 93,34 77,88 23,88 7,34"
        fill="#15803d"
        stroke="#facc15"
        strokeWidth="4"
      />
      <polygon points="50,11 86,37 72,82 28,82 14,37" fill="#166534" stroke="#ffffff" strokeWidth="1.5" />
      <polygon points="50,17 53,26 62,26 55,31 57,40 50,35 43,40 45,31 38,26 47,26" fill="#fde047" />
      <path d="M32 52 Q50 44 68 52 L65 68 Q50 61 35 68 Z" fill="#fef08a" stroke="#14532d" strokeWidth="1.5" />
      <line x1="50" y1="48" x2="50" y2="64" stroke="#14532d" strokeWidth="1.5" />
      <path d="M26 73 Q50 82 74 73" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      <text x="50" y="79" textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#fef08a">
        IKHLAS BERAMAL
      </text>
    </svg>
  );
}

function renderKemenagLogoVisual(cfg: CertificateTemplateConfig) {
  const size = cfg.kemenagLogoSizePx || 44;
  if (cfg.kemenagLogoDataUrl) {
    return (
      <img
        src={cfg.kemenagLogoDataUrl}
        alt="Logo Kementerian Agama"
        style={{ height: `${size}px` }}
        className="w-auto object-contain"
      />
    );
  }
  return <BuiltinKemenagCrest className="" style={{ width: `${size}px`, height: `${size}px` }} />;
}

function renderPorseniWatermark(cfg: CertificateTemplateConfig) {
  if (!cfg.showBackgroundLogo) return null;
  return (
    <div
      className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-[1]"
      aria-hidden="true"
    >
      <img
        src={cfg.logoDataUrl || PORSENI_LOGO_URL}
        alt=""
        style={{
          width: `${cfg.backgroundLogoSizePx}px`,
          height: `${cfg.backgroundLogoSizePx}px`,
          opacity: cfg.backgroundLogoOpacity / 100,
        }}
        className="object-contain"
      />
    </div>
  );
}

function BuiltinKkmiStamp({ opacity = 88 }: { opacity?: number }) {
  return (
    <svg
      viewBox="0 0 180 180"
      className="w-28 h-28 select-none pointer-events-none"
      style={{ opacity: opacity / 100 }}
      aria-label="Stempel KKKM-MI Kecamatan Sukosewu"
    >
      <defs>
        <path id="stampTopArc" d="M 26,90 A 64,64 0 1,1 154,90" />
        <path id="stampBottomArc" d="M 24,96 A 66,66 0 0,0 156,96" />
      </defs>
      <circle cx="90" cy="90" r="82" fill="none" stroke="#1d4ed8" strokeWidth="3.5" />
      <circle cx="90" cy="90" r="76" fill="none" stroke="#1d4ed8" strokeWidth="1.2" />
      <circle cx="90" cy="90" r="52" fill="none" stroke="#1d4ed8" strokeWidth="1.8" />
      <text fill="#1d4ed8" fontSize="10.2" fontWeight="800" letterSpacing="0.8">
        <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
          KELOMPOK KERJA KEPALA MADRASAH
        </textPath>
      </text>
      <text fill="#1d4ed8" fontSize="10.5" fontWeight="800" letterSpacing="1">
        <textPath href="#stampBottomArc" startOffset="50%" textAnchor="middle">
          KECAMATAN SUKOSEWU
        </textPath>
      </text>
      <line x1="42" y1="80" x2="138" y2="80" stroke="#1d4ed8" strokeWidth="1.5" />
      <line x1="42" y1="103" x2="138" y2="103" stroke="#1d4ed8" strokeWidth="1.5" />
      <text
        x="90"
        y="96"
        textAnchor="middle"
        fill="#1d4ed8"
        fontSize="14"
        fontWeight="900"
        letterSpacing="0.5"
      >
        KKKM-MI
      </text>
      <text x="90" y="117" textAnchor="middle" fill="#1d4ed8" fontSize="8.5" fontWeight="700">
        KAB. BOJONEGORO
      </text>
      <polygon points="90,52 93,60 101,60 95,65 97,73 90,68 83,73 85,65 79,60 87,60" fill="none" stroke="#1d4ed8" strokeWidth="1.5" />
    </svg>
  );
}

function BuiltinSignatureStroke({ scale = 100 }: { scale?: number }) {
  return (
    <svg
      viewBox="0 0 220 80"
      className="h-14 w-36 select-none pointer-events-none"
      style={{ transform: `scale(${scale / 100})`, transformOrigin: 'center bottom' }}
      aria-label="Tanda Tangan Digital"
    >
      <path
        d="M 18,52 C 38,32 95,12 118,22 C 138,31 106,58 70,58 C 40,58 34,42 66,33 C 96,24 128,28 134,42 C 138,52 145,28 153,26 C 158,25 156,48 162,48 C 168,48 171,29 177,29 C 183,29 183,46 190,46 C 195,46 202,38 208,35"
        fill="none"
        stroke="#1e293b"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SignatureBlock({
  cfg,
  compact = false,
}: {
  cfg: CertificateTemplateConfig;
  compact?: boolean;
}) {
  const renderSignerVisual = (isPrimary: boolean) => (
    <div className="relative flex flex-col items-center">
      {isPrimary && cfg.stampMode !== 'none' && (
        <div
          className="absolute -left-14 -top-4 z-10 -rotate-12"
          style={{ opacity: cfg.stampOpacity / 100 }}
        >
          {cfg.stampMode === 'upload' && cfg.stampDataUrl ? (
            <img
              src={cfg.stampDataUrl}
              alt="Stempel"
              className="w-28 h-28 object-contain"
            />
          ) : (
            <BuiltinKkmiStamp opacity={cfg.stampOpacity} />
          )}
        </div>
      )}

      <div className={`${compact ? 'h-12' : 'h-16'} flex items-end justify-center relative z-20`}>
        {isPrimary ? (
          cfg.signatureMode === 'upload' && cfg.signatureDataUrl ? (
            <img
              src={cfg.signatureDataUrl}
              alt="Tanda Tangan"
              className="h-14 object-contain"
              style={{ transform: `scale(${cfg.signatureScale / 100})` }}
            />
          ) : cfg.signatureMode === 'builtin' ? (
            <BuiltinSignatureStroke scale={cfg.signatureScale} />
          ) : null
        ) : null}
      </div>
    </div>
  );

  if (cfg.showSecondSigner) {
    return (
      <div className="grid grid-cols-2 gap-10 w-full max-w-2xl mx-auto text-center text-xs sm:text-sm pt-2">
        <div className="flex flex-col items-center">
          <div className="text-slate-700">Mengetahui,</div>
          <div className="font-semibold text-slate-900">{cfg.signerRole}</div>
          {renderSignerVisual(true)}
          <div className="font-bold text-slate-900 mt-1">{cfg.signerName}</div>
          {cfg.signerNip && (
            <div className="text-[11px] font-mono-num text-slate-600">NIP. {cfg.signerNip}</div>
          )}
        </div>
        <div className="flex flex-col items-center">
          <div className="text-slate-700">{cfg.datePlaceText}</div>
          <div className="font-semibold text-slate-900">{cfg.secondSignerRole}</div>
          {renderSignerVisual(false)}
          <div className="font-bold text-slate-900 mt-1">{cfg.secondSignerName}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center text-xs sm:text-sm pt-1">
      <div className="text-slate-800">{cfg.datePlaceText}</div>
      <div className="font-medium text-slate-900">{cfg.signerRole}</div>
      {renderSignerVisual(true)}
      <div className="font-bold text-slate-900 mt-1 text-sm sm:text-base">{cfg.signerName}</div>
      {cfg.signerNip && (
        <div className="text-[11px] font-mono-num text-slate-600">NIP. {cfg.signerNip}</div>
      )}
    </div>
  );
}

export default function CertificatesView({
  db,
  canEditTemplate,
  lockedMadrasahId,
  onSaveCertSettings,
  branchResults,
}: CertificatesViewProps) {
  const [certMode, setCertMode] = useState<'peserta' | 'juara'>('peserta');
  const [miFilter, setMiFilter] = useState<string>(lockedMadrasahId ?? 'all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>('all');
  const [showEditor, setShowEditor] = useState<boolean>(canEditTemplate);
  const [editorTab, setEditorTab] = useState<EditorTab>('design');
  const [showRefModal, setShowRefModal] = useState<boolean>(false);

  const effectiveMiFilter = lockedMadrasahId ?? miFilter;
  const normalizedServerSettings = useMemo(
    () => normalizeCertificateSettings(db.certSettings),
    [db.certSettings]
  );

  const [draftSettings, setDraftSettings] = useState<CertificateSettings>(normalizedServerSettings);
  const draftRef = useRef<CertificateSettings>(normalizedServerSettings);
  const saveTimerRef = useRef<number | null>(null);
  const hasPendingLocalSaveRef = useRef(false);

  useEffect(() => {
    if (hasPendingLocalSaveRef.current) return;
    draftRef.current = normalizedServerSettings;
    setDraftSettings(normalizedServerSettings);
  }, [normalizedServerSettings]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        if (hasPendingLocalSaveRef.current && canEditTemplate) {
          hasPendingLocalSaveRef.current = false;
          void onSaveCertSettings(draftRef.current);
        }
      }
    };
  }, [canEditTemplate, onSaveCertSettings]);

  const settings: CertificateSettings = draftSettings;
  const activeCfg: CertificateTemplateConfig = settings[certMode];

  function updateActiveConfig(patch: Partial<CertificateTemplateConfig>, immediate = false) {
    if (!canEditTemplate) return;
    const nextSettings = normalizeCertificateSettings({
      ...draftRef.current,
      [certMode]: {
        ...draftRef.current[certMode],
        ...patch,
      },
    });
    draftRef.current = nextSettings;
    setDraftSettings(nextSettings);

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (immediate) {
      hasPendingLocalSaveRef.current = false;
      void onSaveCertSettings(nextSettings);
    } else {
      hasPendingLocalSaveRef.current = true;
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        hasPendingLocalSaveRef.current = false;
        void onSaveCertSettings(draftRef.current);
      }, 260);
    }
  }

  function resetCurrentTemplate() {
    if (!canEditTemplate) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    hasPendingLocalSaveRef.current = false;
    const nextSettings = normalizeCertificateSettings({
      ...draftRef.current,
      [certMode]: DEFAULT_CERTIFICATE_SETTINGS[certMode],
    });
    draftRef.current = nextSettings;
    setDraftSettings(nextSettings);
    void onSaveCertSettings(nextSettings);
  }

  const madrasahMap = useMemo(
    () => new Map(db.madrasahs.map((m) => [m.id, m])),
    [db.madrasahs]
  );

  const participantCerts: CertificateRenderItem[] = useMemo(() => {
    const prefix = settings.peserta.certNumberPrefix || 'E-SERT/PORSENI-SKS/I/2027';
    return db.participants
      .filter((p) => p.status !== 'diskualifikasi')
      .filter((p) => (effectiveMiFilter === 'all' ? true : p.madrasahId === effectiveMiFilter))
      .filter((p) => (branchFilter === 'all' ? true : p.branchId === branchFilter))
      .map((p, idx) => {
        const b = getBranchById(p.branchId);
        const mi = madrasahMap.get(p.madrasahId);
        return {
          id: `cert-p-${p.id}`,
          certNumber: `${String(idx + 1).padStart(3, '0')}/${prefix}`,
          mode: 'peserta',
          recipientName: p.fullName,
          madrasahName: mi?.name ?? '-',
          branchName: b?.name ?? p.branchId,
          categoryLabel: p.category === 'putra' ? 'Putra' : 'Putri',
          roleHeadline: `PESERTA CABANG ${(b?.name ?? p.branchId).toUpperCase()} (${
            p.category === 'putra' ? 'PUTRA' : 'PUTRI'
          })`,
          teamMembers: p.teamMembers,
        };
      });
  }, [db.participants, effectiveMiFilter, branchFilter, madrasahMap, settings.peserta.certNumberPrefix]);

  const winnerCerts: CertificateRenderItem[] = useMemo(() => {
    const prefix = settings.juara.certNumberPrefix || 'PIAGAM-JUARA/PORSENI-SKS/I/2027';
    const list: CertificateRenderItem[] = [];
    let counter = 1;
    for (const item of branchResults) {
      if (branchFilter !== 'all' && item.branch.id !== branchFilter) continue;
      for (const w of item.winners) {
        if (effectiveMiFilter !== 'all' && w.participant.madrasahId !== effectiveMiFilter) continue;
        list.push({
          id: `cert-w-${item.branch.id}-${item.category}-${w.participant.id}`,
          certNumber: `${String(counter++).padStart(3, '0')}/${prefix}`,
          mode: 'juara',
          recipientName: w.participant.fullName,
          madrasahName: w.madrasahName,
          branchName: item.branch.name,
          categoryLabel: item.category === 'putra' ? 'Putra' : 'Putri',
          roleHeadline: `${w.rankLabel.toUpperCase()} CABANG ${item.branch.name.toUpperCase()} (${
            item.category === 'putra' ? 'PUTRA' : 'PUTRI'
          })`,
          medalType: w.medalType,
          teamMembers: w.participant.teamMembers,
        });
      }
    }
    return list;
  }, [branchResults, branchFilter, effectiveMiFilter, settings.juara.certNumberPrefix]);

  const activeList = certMode === 'peserta' ? participantCerts : winnerCerts;
  const certsToRender =
    selectedId === 'all' ? activeList : activeList.filter((c) => c.id === selectedId);

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Cetak E-Sertifikat Peserta &amp; Piagam Kejuaraan 2027
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Template disesuaikan untuk pelaksanaan Porseni MI Kecamatan Sukosewu Tahun 2027 (26–30
              Januari 2027) dengan editor teks, logo, stempel, dan tanda tangan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setCertMode('peserta');
                  setSelectedId('all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                  certMode === 'peserta'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> Piagam Peserta ({participantCerts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setCertMode('juara');
                  setSelectedId('all');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                  certMode === 'juara'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Award className="w-3.5 h-3.5" /> Piagam Kejuaraan ({winnerCerts.length})
              </button>
            </div>

            {canEditTemplate && (
              <button
                type="button"
                onClick={() => setShowEditor((s) => !s)}
                className={`px-3.5 py-2 border text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  showEditor
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />{' '}
                {showEditor ? 'Tutup Editor Template' : 'Edit Teks, Logo & TTD'}
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              disabled={certsToRender.length === 0}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Cetak {certsToRender.length} Piagam
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Filter Lembaga MI</label>
            <select
              disabled={Boolean(lockedMadrasahId)}
              value={effectiveMiFilter}
              onChange={(e) => {
                setMiFilter(e.target.value);
                setSelectedId('all');
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 text-sm"
            >
              {!lockedMadrasahId && <option value="all">Semua Lembaga MI</option>}
              {db.madrasahs.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Filter Cabang Lomba</label>
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setSelectedId('all');
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
            >
              <option value="all">Semua Cabang Olahraga &amp; Seni</option>
              {COMPETITION_BRANCHES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Pilih Penerima (Satuan / Semua)
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
            >
              <option value="all">Cetak Semua ({activeList.length} piagam)</option>
              {activeList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.recipientName} — {c.branchName} ({c.categoryLabel})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Interactive Template Studio Editor */}
      {canEditTemplate && showEditor && (
        <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'design', label: 'Desain & Latar', icon: ImageIcon },
                  { id: 'text', label: 'Edit Teks Piagam', icon: Type },
                  { id: 'logo', label: 'Logo & Kop', icon: Award },
                  { id: 'signature', label: 'TTD & Stempel', icon: PenTool },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEditorTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                      editorTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRefModal(true)}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
              >
                Lihat Template Upload Asli
              </button>
              <button
                type="button"
                onClick={resetCurrentTemplate}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-medium rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Default 2027
              </button>
            </div>
          </div>

          {editorTab === 'design' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <button
                type="button"
                onClick={() =>
                  updateActiveConfig({ designStyle: 'juara_geometric' as CertDesignStyle })
                }
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  activeCfg.designStyle === 'juara_geometric'
                    ? 'border-emerald-700 bg-emerald-50/50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-slate-900 text-sm">
                  Model 1: Geometris Modern (Piagam Juara)
                </div>
                <p className="text-slate-600 mt-1">
                  Adaptasi template Piagam Juara dengan ornamen sudut hijau-emas geometris, logo di
                  kiri atas, dan stempel-TTD di bagian bawah.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateActiveConfig({ designStyle: 'peserta_ribbon' as CertDesignStyle })
                }
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  activeCfg.designStyle === 'peserta_ribbon'
                    ? 'border-emerald-700 bg-emerald-50/50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-slate-900 text-sm">
                  Model 2: Medali &amp; Kop Kemenag (Piagam Peserta)
                </div>
                <p className="text-slate-600 mt-1">
                  Adaptasi template Piagam Peserta dengan pita medali kiri atas, gelombang emas-ungu,
                  lencana cabang olahraga/seni, dan kop Kemenag.
                </p>
              </button>

              <div
                className={`p-4 rounded-xl border space-y-2 ${
                  activeCfg.designStyle === 'custom_image'
                    ? 'border-emerald-700 bg-emerald-50/50'
                    : 'border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    updateActiveConfig({ designStyle: 'custom_image' as CertDesignStyle })
                  }
                  className="text-left w-full cursor-pointer"
                >
                  <div className="font-bold text-slate-900 text-sm">
                    Model 3: Latar Gambar Upload Sendiri
                  </div>
                  <p className="text-slate-600 mt-1">
                    Unggah file gambar background piagam kosong (PNG/JPG) Anda sendiri.
                  </p>
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah Background (PNG/JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      readFileAsDataUrl(file, (url) =>
                        updateActiveConfig({ designStyle: 'custom_image', customBgDataUrl: url })
                      );
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {editorTab === 'text' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Judul Utama</label>
                <input
                  type="text"
                  value={activeCfg.titleText}
                  onChange={(e) => updateActiveConfig({ titleText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Sub-Judul (Opsional, misal: PENGHARGAAN)
                </label>
                <input
                  type="text"
                  value={activeCfg.subtitleText}
                  onChange={(e) => updateActiveConfig({ subtitleText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Label “Diberikan Kepada”
                </label>
                <input
                  type="text"
                  value={activeCfg.givenToLabel}
                  onChange={(e) => updateActiveConfig({ givenToLabel: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Label “Sebagai”</label>
                <input
                  type="text"
                  value={activeCfg.asLabel}
                  onChange={(e) => updateActiveConfig({ asLabel: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Headline Acara (Tahun 2027)
                </label>
                <input
                  type="text"
                  value={activeCfg.eventHeadline}
                  onChange={(e) => updateActiveConfig({ eventHeadline: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Format Awalan Nomor Sertifikat
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={activeCfg.showCertNumber}
                    onChange={(e) => updateActiveConfig({ showCertNumber: e.target.checked })}
                    className="accent-emerald-700"
                  />
                  <input
                    type="text"
                    value={activeCfg.certNumberPrefix}
                    onChange={(e) => updateActiveConfig({ certNumberPrefix: e.target.value })}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">
                  Paragraf Keterangan Pelaksanaan (2027)
                </label>
                <textarea
                  rows={2}
                  value={activeCfg.bodyParagraph}
                  onChange={(e) => updateActiveConfig({ bodyParagraph: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">
                  Kalimat Penutup / Doa
                </label>
                <input
                  type="text"
                  value={activeCfg.closingParagraph}
                  onChange={(e) => updateActiveConfig({ closingParagraph: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>
          )}

          {editorTab === 'logo' && (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* Logo 1: Logo Porseni */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3.5 bg-slate-50/40">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-bold text-slate-800 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeCfg.showPorseniLogo}
                        onChange={(e) =>
                          updateActiveConfig({ showPorseniLogo: e.target.checked }, true)
                        }
                        className="accent-emerald-700"
                      />
                      <span>1. Logo Porseni</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveConfig(
                          {
                            logoSizePx: DEFAULT_CERTIFICATE_SETTINGS[certMode].logoSizePx,
                            logoOffsetX: 0,
                            logoOffsetY: 0,
                          },
                          true
                        )
                      }
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-md font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Posisi &amp; Ukuran
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 border border-slate-200 rounded-lg p-2 bg-white flex items-center justify-center shrink-0">
                      <img
                        src={activeCfg.logoDataUrl || PORSENI_LOGO_URL}
                        alt="Preview Logo Porseni"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Ganti Logo Porseni</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            readFileAsDataUrl(file, (url) =>
                              updateActiveConfig({ logoDataUrl: url, showPorseniLogo: true }, true)
                            );
                          }}
                        />
                      </label>
                      <div>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ logoDataUrl: PORSENI_LOGO_URL }, true)}
                          className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                        >
                          Pakai Logo Porseni Resmi 2027
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Size Porseni */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-200/70">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Ukuran Logo Porseni (Besar / Kecil)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoSizePx: Math.max(24, activeCfg.logoSizePx - 4) },
                              true
                            )
                          }
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          title="Perkecil"
                        >
                          -
                        </button>
                        <span className="font-mono-num font-semibold text-slate-800 min-w-[46px] text-center">
                          {activeCfg.logoSizePx} px
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoSizePx: Math.min(220, activeCfg.logoSizePx + 4) },
                              true
                            )
                          }
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          title="Perbesar"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={24}
                      max={220}
                      value={activeCfg.logoSizePx}
                      onChange={(e) => updateActiveConfig({ logoSizePx: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>

                  {/* X Position Porseni */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Geser Kiri / Kanan ({activeCfg.logoOffsetX > 0 ? `+${activeCfg.logoOffsetX}` : activeCfg.logoOffsetX} px)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoOffsetX: Math.max(-380, activeCfg.logoOffsetX - 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Kiri"
                        >
                          <ArrowLeft className="w-3 h-3" /> Kiri
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ logoOffsetX: 0 }, true)}
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-mono-num cursor-pointer"
                          title="Reset X"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoOffsetX: Math.min(380, activeCfg.logoOffsetX + 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Kanan"
                        >
                          Kanan <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-380}
                      max={380}
                      value={activeCfg.logoOffsetX}
                      onChange={(e) => updateActiveConfig({ logoOffsetX: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>

                  {/* Y Position Porseni */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Geser Atas / Bawah ({activeCfg.logoOffsetY > 0 ? `+${activeCfg.logoOffsetY}` : activeCfg.logoOffsetY} px)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoOffsetY: Math.max(-240, activeCfg.logoOffsetY - 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Atas"
                        >
                          <ArrowUp className="w-3 h-3" /> Atas
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ logoOffsetY: 0 }, true)}
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-mono-num cursor-pointer"
                          title="Reset Y"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { logoOffsetY: Math.min(240, activeCfg.logoOffsetY + 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Bawah"
                        >
                          Bawah <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-240}
                      max={240}
                      value={activeCfg.logoOffsetY}
                      onChange={(e) => updateActiveConfig({ logoOffsetY: Number(e.target.value) })}
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>

                {/* Logo 2: Logo Kemenag */}
                <div className="border border-slate-200 rounded-xl p-4 space-y-3.5 bg-slate-50/40">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-bold text-slate-800 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeCfg.showKemenagLogo}
                        onChange={(e) =>
                          updateActiveConfig({ showKemenagLogo: e.target.checked }, true)
                        }
                        className="accent-emerald-700"
                      />
                      <span>2. Logo Kemenag</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveConfig(
                          {
                            kemenagLogoSizePx: DEFAULT_CERTIFICATE_SETTINGS[certMode].kemenagLogoSizePx,
                            kemenagLogoOffsetX: 0,
                            kemenagLogoOffsetY: 0,
                          },
                          true
                        )
                      }
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-md font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Posisi &amp; Ukuran
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 border border-slate-200 rounded-lg p-2 bg-white flex items-center justify-center shrink-0">
                      {activeCfg.kemenagLogoDataUrl ? (
                        <img
                          src={activeCfg.kemenagLogoDataUrl}
                          alt="Preview Logo Kemenag"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <BuiltinKemenagCrest className="w-12 h-12" />
                      )}
                    </div>
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-semibold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Ganti Logo Kemenag</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            readFileAsDataUrl(file, (url) =>
                              updateActiveConfig(
                                { kemenagLogoDataUrl: url, showKemenagLogo: true },
                                true
                              )
                            );
                          }}
                        />
                      </label>
                      <div>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ kemenagLogoDataUrl: '' }, true)}
                          className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
                        >
                          Pakai Lambang Kemenag Default
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Size Kemenag */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-200/70">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Ukuran Logo Kemenag (Besar / Kecil)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoSizePx: Math.max(20, activeCfg.kemenagLogoSizePx - 4) },
                              true
                            )
                          }
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          title="Perkecil"
                        >
                          -
                        </button>
                        <span className="font-mono-num font-semibold text-slate-800 min-w-[46px] text-center">
                          {activeCfg.kemenagLogoSizePx} px
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoSizePx: Math.min(200, activeCfg.kemenagLogoSizePx + 4) },
                              true
                            )
                          }
                          className="w-6 h-6 rounded border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          title="Perbesar"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={200}
                      value={activeCfg.kemenagLogoSizePx}
                      onChange={(e) =>
                        updateActiveConfig({ kemenagLogoSizePx: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>

                  {/* X Position Kemenag */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Geser Kiri / Kanan ({activeCfg.kemenagLogoOffsetX > 0 ? `+${activeCfg.kemenagLogoOffsetX}` : activeCfg.kemenagLogoOffsetX} px)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoOffsetX: Math.max(-380, activeCfg.kemenagLogoOffsetX - 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Kiri"
                        >
                          <ArrowLeft className="w-3 h-3" /> Kiri
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ kemenagLogoOffsetX: 0 }, true)}
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-mono-num cursor-pointer"
                          title="Reset X"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoOffsetX: Math.min(380, activeCfg.kemenagLogoOffsetX + 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Kanan"
                        >
                          Kanan <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-380}
                      max={380}
                      value={activeCfg.kemenagLogoOffsetX}
                      onChange={(e) =>
                        updateActiveConfig({ kemenagLogoOffsetX: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>

                  {/* Y Position Kemenag */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        Geser Atas / Bawah ({activeCfg.kemenagLogoOffsetY > 0 ? `+${activeCfg.kemenagLogoOffsetY}` : activeCfg.kemenagLogoOffsetY} px)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoOffsetY: Math.max(-240, activeCfg.kemenagLogoOffsetY - 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Atas"
                        >
                          <ArrowUp className="w-3 h-3" /> Atas
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveConfig({ kemenagLogoOffsetY: 0 }, true)}
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 font-mono-num cursor-pointer"
                          title="Reset Y"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveConfig(
                              { kemenagLogoOffsetY: Math.min(240, activeCfg.kemenagLogoOffsetY + 10) },
                              true
                            )
                          }
                          className="px-1.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center gap-0.5 cursor-pointer"
                          title="Geser Bawah"
                        >
                          Bawah <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-240}
                      max={240}
                      value={activeCfg.kemenagLogoOffsetY}
                      onChange={(e) =>
                        updateActiveConfig({ kemenagLogoOffsetY: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>
              </div>

              {/* Watermark & Kop Section */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeCfg.showBackgroundLogo}
                      onChange={(e) =>
                        updateActiveConfig({ showBackgroundLogo: e.target.checked }, true)
                      }
                      className="accent-emerald-700"
                    />
                    <span>Logo Latar Belakang Transparan (Logo Porseni)</span>
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Menampilkan Logo Porseni secara transparan di bagian tengah latar belakang piagam.
                  </p>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-semibold text-slate-700">
                      <span>Transparansi Latar</span>
                      <span className="font-mono-num">{activeCfg.backgroundLogoOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={35}
                      value={activeCfg.backgroundLogoOpacity}
                      onChange={(e) =>
                        updateActiveConfig({ backgroundLogoOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-semibold text-slate-700">
                      <span>Ukuran Logo Latar Belakang</span>
                      <span className="font-mono-num">{activeCfg.backgroundLogoSizePx} px</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={520}
                      value={activeCfg.backgroundLogoSizePx}
                      onChange={(e) =>
                        updateActiveConfig({ backgroundLogoSizePx: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>

                <div className="lg:col-span-7 border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="font-bold text-slate-800">Teks Kop Kementerian Agama / KKMI</div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Kop Baris 1</label>
                    <input
                      type="text"
                      value={activeCfg.kemenagLine1}
                      onChange={(e) => updateActiveConfig({ kemenagLine1: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Kop Baris 2</label>
                    <input
                      type="text"
                      value={activeCfg.kemenagLine2}
                      onChange={(e) => updateActiveConfig({ kemenagLine2: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Kop Baris 3</label>
                    <input
                      type="text"
                      value={activeCfg.kemenagLine3}
                      onChange={(e) => updateActiveConfig({ kemenagLine3: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {editorTab === 'signature' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
              <div className="md:col-span-6 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Tempat &amp; Tanggal
                    </label>
                    <input
                      type="text"
                      value={activeCfg.datePlaceText}
                      onChange={(e) => updateActiveConfig({ datePlaceText: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Jabatan Penandatangan 1
                    </label>
                    <input
                      type="text"
                      value={activeCfg.signerRole}
                      onChange={(e) => updateActiveConfig({ signerRole: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nama Penandatangan 1
                    </label>
                    <input
                      type="text"
                      value={activeCfg.signerName}
                      onChange={(e) => updateActiveConfig({ signerName: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      NIP (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="Kosongkan jika tanpa NIP"
                      value={activeCfg.signerNip}
                      onChange={(e) => updateActiveConfig({ signerNip: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-num"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeCfg.showSecondSigner}
                      onChange={(e) =>
                        updateActiveConfig({ showSecondSigner: e.target.checked })
                      }
                      className="accent-emerald-700"
                    />
                    <span>Tampilkan Penandatangan Ke-2 (Ketua Panitia KKG MI)</span>
                  </label>
                  {activeCfg.showSecondSigner && (
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Jabatan Ke-2"
                        value={activeCfg.secondSignerRole}
                        onChange={(e) =>
                          updateActiveConfig({ secondSignerRole: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Nama Penandatangan Ke-2"
                        value={activeCfg.secondSignerName}
                        onChange={(e) =>
                          updateActiveConfig({ secondSignerName: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* TTD Settings */}
                <div className="p-3.5 border border-slate-200 rounded-lg space-y-2.5 bg-slate-50">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-emerald-700" /> Tanda Tangan (TTD)
                  </div>
                  <select
                    value={activeCfg.signatureMode}
                    onChange={(e) =>
                      updateActiveConfig({ signatureMode: e.target.value as SignatureMode })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="builtin">TTD Digital Bawaan (AM)</option>
                    <option value="upload">Upload Gambar TTD (PNG)</option>
                    <option value="none">Kosong (TTD Basah)</option>
                  </select>
                  {activeCfg.signatureMode === 'upload' && (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded font-medium text-slate-700 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Pilih File TTD
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          readFileAsDataUrl(file, (url) =>
                            updateActiveConfig({ signatureMode: 'upload', signatureDataUrl: url })
                          );
                        }}
                      />
                    </label>
                  )}
                  <div>
                    <label className="block text-slate-600 mb-1">
                      Skala TTD ({activeCfg.signatureScale}%)
                    </label>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      value={activeCfg.signatureScale}
                      onChange={(e) =>
                        updateActiveConfig({ signatureScale: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>

                {/* Stempel Settings */}
                <div className="p-3.5 border border-slate-200 rounded-lg space-y-2.5 bg-slate-50">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Stamp className="w-3.5 h-3.5 text-blue-700" /> Stempel Resmi
                  </div>
                  <select
                    value={activeCfg.stampMode}
                    onChange={(e) =>
                      updateActiveConfig({ stampMode: e.target.value as SignatureMode })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white text-xs"
                  >
                    <option value="builtin">Stempel KKKM-MI Sukosewu</option>
                    <option value="upload">Upload Gambar Stempel (PNG)</option>
                    <option value="none">Tanpa Stempel</option>
                  </select>
                  {activeCfg.stampMode === 'upload' && (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-300 rounded font-medium text-slate-700 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Pilih File Stempel
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          readFileAsDataUrl(file, (url) =>
                            updateActiveConfig({ stampMode: 'upload', stampDataUrl: url })
                          );
                        }}
                      />
                    </label>
                  )}
                  <div>
                    <label className="block text-slate-600 mb-1">
                      Ketebalan Stempel ({activeCfg.stampOpacity}%)
                    </label>
                    <input
                      type="range"
                      min={30}
                      max={100}
                      value={activeCfg.stampOpacity}
                      onChange={(e) =>
                        updateActiveConfig({ stampOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Certificate Render Stream */}
      {certsToRender.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
          Tidak ada data piagam untuk filter yang dipilih.
        </div>
      ) : (
        <div className="space-y-8 print:space-y-0">
          {certsToRender.map((cert, idx) => (
            <div
              key={cert.id}
              className={`bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm print:shadow-none print:border-0 print:rounded-none print-landscape-sheet ${
                idx < certsToRender.length - 1 ? 'print-break-after' : ''
              }`}
            >
              {/* ================= MODEL 1: GEOMETRIS MODERN (ADAPTASI PIAGAM JUARA) ================= */}
              {activeCfg.designStyle === 'juara_geometric' && (
                <div className="relative bg-white aspect-[297/210] w-full overflow-hidden flex flex-col justify-between px-12 sm:px-16 py-8 sm:py-10 text-center">
                  {/* Top-Right Bauhaus Geometric Shapes */}
                  <div className="absolute top-0 right-0 w-56 h-56 pointer-events-none select-none">
                    <svg viewBox="0 0 240 240" className="w-full h-full">
                      {/* Dark teal quarter circle top-left of cluster */}
                      <path d="M 60,0 L 120,0 A 60,60 0 0,1 60,60 Z" fill="#0e4f3e" />
                      {/* Yellow/Amber arc */}
                      <path d="M 120,0 L 160,0 A 60,60 0 0,1 100,60 L 100,40 A 40,40 0 0,0 140,0 Z" fill="#f59e0b" />
                      <path d="M 120,0 A 60,60 0 0,1 180,60 L 156,60 A 36,36 0 0,0 120,24 Z" fill="#f59e0b" transform="rotate(90 150 30)" />
                      {/* Green stripes top right */}
                      <rect x="180" y="0" width="60" height="12" fill="#5b8e58" />
                      <rect x="180" y="24" width="60" height="12" fill="#5b8e58" />
                      <rect x="180" y="48" width="60" height="12" fill="#5b8e58" />
                      {/* Second row: Amber quarter circle, Sage green square, Dark teal quarter circle */}
                      <path d="M 60,60 L 120,60 L 120,120 A 60,60 0 0,1 60,60 Z" fill="#f59e0b" />
                      <rect x="120" y="60" width="60" height="60" fill="#5b8e58" />
                      <path d="M 180,60 L 240,60 L 240,120 A 60,60 0 0,1 180,60 Z" fill="#0e4f3e" />
                      {/* Third row: small amber square + curved arc + leaf */}
                      <rect x="145" y="138" width="24" height="24" fill="#f59e0b" />
                      <path d="M 180,120 A 60,60 0 0,0 240,180 L 240,156 A 36,36 0 0,1 204,120 Z" fill="#f59e0b" />
                      <path d="M 185,180 Q 225,180 235,230 Q 195,220 185,180 Z" fill="#0e4f3e" />
                      {/* Floating sage circle */}
                      <circle cx="30" cy="30" r="15" fill="#5b8e58" />
                    </svg>
                  </div>

                  {/* Bottom-Left Bauhaus Geometric Shapes */}
                  <div className="absolute bottom-0 left-0 w-56 h-56 pointer-events-none select-none">
                    <svg viewBox="0 0 240 240" className="w-full h-full">
                      <path d="M 0,10 Q 45,10 55,60 Q 10,50 0,10 Z" fill="#0e4f3e" />
                      <rect x="68" y="72" width="24" height="24" fill="#f59e0b" />
                      <path d="M 0,60 A 60,60 0 0,1 60,120 L 36,120 A 36,36 0 0,0 0,84 Z" fill="#f59e0b" />
                      <path d="M 0,120 A 60,60 0 0,1 60,180 L 0,180 Z" fill="#0e4f3e" />
                      <rect x="60" y="120" width="60" height="60" fill="#5b8e58" />
                      <path d="M 120,180 A 60,60 0 0,1 180,120 L 180,180 Z" fill="#f59e0b" />
                      <rect x="0" y="180" width="60" height="12" fill="#5b8e58" />
                      <rect x="0" y="204" width="60" height="12" fill="#5b8e58" />
                      <rect x="0" y="228" width="60" height="12" fill="#5b8e58" />
                      <path d="M 60,240 A 60,60 0 0,1 120,180 L 120,240 Z" fill="#f59e0b" />
                      <path d="M 120,180 A 60,60 0 0,1 180,240 L 120,240 Z" fill="#0e4f3e" />
                      <circle cx="206" cy="210" r="15" fill="#5b8e58" />
                    </svg>
                  </div>

                  {/* Bottom-Right Circle + Amber Dot Grid */}
                  <div className="absolute bottom-5 right-6 w-28 h-24 pointer-events-none select-none">
                    <svg viewBox="0 0 120 96" className="w-full h-full">
                      <circle cx="42" cy="48" r="32" fill="#0e4f3e" />
                      {[0, 1, 2, 3].map((col) =>
                        [0, 1, 2].map((row) => (
                          <circle
                            key={`${col}-${row}`}
                            cx={70 + col * 13}
                            cy={26 + row * 16}
                            r="4.2"
                            fill="#f59e0b"
                          />
                        ))
                      )}
                    </svg>
                  </div>

                  {/* Center Transparent Porseni Watermark */}
                  {renderPorseniWatermark(activeCfg)}

                  {/* Top Left Logo Porseni 2027 */}
                  {activeCfg.showPorseniLogo && (
                    <div
                      className="absolute top-6 left-8 z-20 flex flex-col items-center pointer-events-none select-none"
                      style={{
                        transform: `translate(${activeCfg.logoOffsetX}px, ${activeCfg.logoOffsetY}px)`,
                      }}
                    >
                      <img
                        src={activeCfg.logoDataUrl || PORSENI_LOGO_URL}
                        alt="Logo Porseni 2027"
                        style={{ height: `${activeCfg.logoSizePx}px` }}
                        className="w-auto object-contain"
                      />
                    </div>
                  )}

                  {/* Optional Top Kemenag Header */}
                  <div className="relative z-10 pt-2">
                    {activeCfg.showKemenagLogo && (
                      <div className="flex flex-col items-center mb-2">
                        <div
                          className="relative z-20 inline-flex items-center justify-center mb-1 pointer-events-none select-none"
                          style={{
                            transform: `translate(${activeCfg.kemenagLogoOffsetX}px, ${activeCfg.kemenagLogoOffsetY}px)`,
                          }}
                        >
                          {renderKemenagLogoVisual(activeCfg)}
                        </div>
                        <div className="text-[10px] font-bold text-slate-800 leading-tight">
                          {activeCfg.kemenagLine1}
                        </div>
                        <div className="text-[11px] font-extrabold text-slate-900 leading-tight">
                          {activeCfg.kemenagLine2}
                        </div>
                      </div>
                    )}

                    <h3
                      className="text-3xl sm:text-4xl font-bold tracking-[0.22em] uppercase"
                      style={{ color: activeCfg.accentColor }}
                    >
                      {activeCfg.titleText}
                    </h3>
                    {activeCfg.subtitleText && (
                      <div
                        className="text-sm sm:text-base font-medium tracking-[0.38em] mt-1 uppercase"
                        style={{ color: activeCfg.accentColor }}
                      >
                        {activeCfg.subtitleText}
                      </div>
                    )}
                    {activeCfg.showCertNumber && (
                      <div className="text-[11px] font-mono-num text-slate-500 mt-1">
                        Nomor : {cert.certNumber}
                      </div>
                    )}
                  </div>

                  {/* Recipient Section */}
                  <div className="relative z-10 max-w-2xl mx-auto w-full space-y-2 my-auto py-2">
                    <div className="text-sm text-emerald-900">{activeCfg.givenToLabel}</div>

                    <div className="pt-1">
                      <div className="font-serif-cert text-3xl sm:text-4xl font-bold text-slate-900">
                        {cert.recipientName}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 mt-0.5">
                        Utusan : {cert.madrasahName}
                      </div>
                      <div className="border-b-2 border-emerald-700 w-full max-w-lg mx-auto mt-1.5" />
                    </div>

                    <div className="text-sm text-emerald-900 pt-1">{activeCfg.asLabel}</div>

                    <div className="text-base sm:text-lg font-extrabold tracking-wide text-emerald-900 uppercase">
                      {cert.roleHeadline}
                    </div>

                    {cert.teamMembers && cert.teamMembers.length > 0 && (
                      <div className="text-[11px] text-slate-600">
                        Anggota Regu: {cert.teamMembers.join(', ')}
                      </div>
                    )}

                    <p className="text-xs sm:text-sm text-emerald-950/90 leading-relaxed pt-1">
                      {activeCfg.bodyParagraph}
                      <br />
                      {activeCfg.closingParagraph}
                    </p>
                  </div>

                  {/* Signature Footer */}
                  <div className="relative z-10 pb-1">
                    <SignatureBlock cfg={activeCfg} compact />
                  </div>
                </div>
              )}

              {/* ================= MODEL 2: MEDALI & KEMENAG (ADAPTASI PIAGAM PESERTA) ================= */}
              {activeCfg.designStyle === 'peserta_ribbon' && (
                <div className="relative bg-white aspect-[297/210] w-full overflow-hidden flex flex-col justify-between px-12 sm:px-16 py-6 sm:py-8 text-center">
                  {/* Left sweeping purple-amber wave + bottom-right curve */}
                  <svg
                    viewBox="0 0 1000 707"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none select-none"
                  >
                    <defs>
                      <linearGradient id="goldWaveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fde047" />
                        <stop offset="50%" stopColor="#eab308" />
                        <stop offset="100%" stopColor="#ca8a04" />
                      </linearGradient>
                    </defs>
                    {/* Faint radial white lines */}
                    <circle cx="520" cy="350" r="240" fill="none" stroke="#f1f5f9" strokeWidth="1.5" />
                    <circle cx="520" cy="350" r="280" fill="none" stroke="#f1f5f9" strokeWidth="1.5" />
                    <circle cx="520" cy="350" r="320" fill="none" stroke="#f1f5f9" strokeWidth="1.5" />

                    {/* Left Golden Wave */}
                    <path
                      d="M 0,0 L 295,0 C 125,215 100,455 245,707 L 0,707 Z"
                      fill="url(#goldWaveGrad)"
                    />
                    {/* Left Deep Purple Inner Curve */}
                    <path
                      d="M 0,0 L 145,0 C 45,220 40,475 185,707 L 0,707 Z"
                      fill="#4c1d95"
                    />
                    {/* Bottom-Right Golden & Purple Sweep */}
                    <path
                      d="M 550,707 C 755,675 910,605 1000,510 L 1000,707 Z"
                      fill="url(#goldWaveGrad)"
                    />
                    <path
                      d="M 650,707 C 815,682 935,620 1000,545 L 1000,707 Z"
                      fill="#4c1d95"
                    />
                  </svg>

                  {/* Center Subtle Transparent Porseni Logo Watermark */}
                  {renderPorseniWatermark(activeCfg)}

                  {/* Top-Left Hanging Ribbon & Medal with 2027 Logo */}
                  {activeCfg.showPorseniLogo && (
                    <div
                      className="absolute top-0 left-10 sm:left-14 z-20 flex flex-col items-center pointer-events-none select-none"
                      style={{
                        transform: `translate(${activeCfg.logoOffsetX}px, ${activeCfg.logoOffsetY}px)`,
                      }}
                    >
                      {/* Green Ribbon */}
                      <div className="w-16 h-24 bg-gradient-to-b from-emerald-800 via-emerald-600 to-emerald-700 border-x-4 border-amber-400 shadow-md" />
                      {/* Circular Gold Medal */}
                      <div
                        className="-mt-6 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-yellow-700 p-2 shadow-lg flex items-center justify-center"
                        style={{
                          width: `${activeCfg.logoSizePx + 24}px`,
                          height: `${activeCfg.logoSizePx + 24}px`,
                        }}
                      >
                        <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-2 border-2 border-amber-200">
                          <img
                            src={activeCfg.logoDataUrl || PORSENI_LOGO_URL}
                            alt="Logo Porseni 2027"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Bottom-Left Hexagonal Branch Emblem Cluster */}
                  <div className="absolute bottom-3 left-4 z-20 hidden sm:flex flex-col gap-1 pointer-events-none select-none">
                    <div className="flex gap-1 pl-6">
                      <span className="px-2 py-1 bg-amber-400 text-slate-900 text-[8px] font-extrabold rounded shadow">
                        ATLETIK
                      </span>
                      <span className="px-2 py-1 bg-emerald-600 text-white text-[8px] font-extrabold rounded shadow">
                        BULUTANGKIS
                      </span>
                    </div>
                    <div className="flex gap-1">
                      <span className="px-2 py-1 bg-sky-400 text-slate-900 text-[8px] font-extrabold rounded shadow">
                        CATUR
                      </span>
                      <span className="px-2 py-1 bg-rose-500 text-white text-[8px] font-extrabold rounded shadow">
                        FUTSAL
                      </span>
                      <span className="px-2 py-1 bg-amber-300 text-slate-900 text-[8px] font-extrabold rounded shadow">
                        MTQ
                      </span>
                    </div>
                    <div className="flex gap-1 pl-3">
                      <span className="px-2 py-1 bg-purple-600 text-white text-[8px] font-extrabold rounded shadow">
                        PILDACIL
                      </span>
                      <span className="px-2 py-1 bg-teal-600 text-white text-[8px] font-extrabold rounded shadow">
                        TAHFIDZ
                      </span>
                      <span className="px-2 py-1 bg-orange-500 text-white text-[8px] font-extrabold rounded shadow">
                        PUISI &amp; SENI
                      </span>
                    </div>
                  </div>

                  {/* Top Kemenag & KKMI Header */}
                  <div className="relative z-10 pl-24 sm:pl-28 flex flex-col items-center">
                    {activeCfg.showKemenagLogo && (
                      <div
                        className="relative z-20 inline-flex items-center justify-center mb-1 pointer-events-none select-none"
                        style={{
                          transform: `translate(${activeCfg.kemenagLogoOffsetX}px, ${activeCfg.kemenagLogoOffsetY}px)`,
                        }}
                      >
                        {renderKemenagLogoVisual(activeCfg)}
                      </div>
                    )}
                    <div className="text-[11px] font-bold text-slate-900 uppercase leading-tight">
                      {activeCfg.kemenagLine1}
                    </div>
                    <div className="text-xs font-extrabold text-slate-900 uppercase leading-tight">
                      {activeCfg.kemenagLine2}
                    </div>
                    <div className="text-[11px] font-bold text-slate-800 uppercase leading-tight">
                      {activeCfg.kemenagLine3}
                    </div>
                  </div>

                  {/* Main Certificate Content */}
                  <div className="relative z-10 pl-20 sm:pl-28 max-w-3xl mx-auto w-full space-y-1.5 my-auto">
                    <h3 className="font-serif-cert text-4xl sm:text-5xl font-bold text-amber-500 tracking-tight">
                      {activeCfg.titleText}
                    </h3>
                    <div className="text-xs sm:text-sm font-bold tracking-widest text-slate-900 uppercase">
                      {activeCfg.givenToLabel}
                    </div>
                    {activeCfg.showCertNumber && (
                      <div className="text-[10px] font-mono-num text-slate-500">
                        Nomor : {cert.certNumber}
                      </div>
                    )}

                    <div className="pt-2">
                      <div className="font-serif-cert text-2xl sm:text-3xl font-bold text-slate-900">
                        {cert.recipientName}
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        {cert.madrasahName}
                      </div>
                      <div className="border-b-2 border-slate-900 w-full max-w-lg mx-auto mt-1" />
                    </div>

                    <div className="text-xs sm:text-sm text-slate-800 pt-1">
                      {activeCfg.asLabel}
                    </div>
                    <div
                      className="text-2xl sm:text-3xl font-extrabold uppercase tracking-wide"
                      style={{ color: activeCfg.accentColor }}
                    >
                      {cert.mode === 'peserta' ? 'PESERTA' : cert.roleHeadline}
                    </div>
                    {cert.mode === 'peserta' && (
                      <div className="text-xs font-bold text-slate-800 uppercase">
                        {cert.roleHeadline}
                      </div>
                    )}
                    <div
                      className="text-xs sm:text-sm font-extrabold uppercase"
                      style={{ color: activeCfg.accentColor }}
                    >
                      {activeCfg.eventHeadline}
                    </div>

                    <p className="text-[11px] sm:text-xs text-slate-800 leading-relaxed max-w-xl mx-auto pt-1">
                      {activeCfg.bodyParagraph}
                      <br />
                      {activeCfg.closingParagraph}
                    </p>
                  </div>

                  {/* Signature Footer */}
                  <div className="relative z-10 pl-20 sm:pl-28">
                    <SignatureBlock cfg={activeCfg} compact />
                  </div>
                </div>
              )}

              {/* ================= MODEL 3: CUSTOM UPLOAD BACKGROUND ================= */}
              {activeCfg.designStyle === 'custom_image' && (
                <div className="relative bg-white aspect-[297/210] w-full overflow-hidden flex flex-col justify-between px-16 py-10 text-center">
                  {activeCfg.customBgDataUrl && (
                    <img
                      src={activeCfg.customBgDataUrl}
                      alt="Background Template"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    />
                  )}
                  {renderPorseniWatermark(activeCfg)}
                  <div className="relative z-20 flex items-center justify-between min-h-[48px]">
                    {activeCfg.showPorseniLogo ? (
                      <div
                        className="pointer-events-none select-none"
                        style={{
                          transform: `translate(${activeCfg.logoOffsetX}px, ${activeCfg.logoOffsetY}px)`,
                        }}
                      >
                        <img
                          src={activeCfg.logoDataUrl || PORSENI_LOGO_URL}
                          alt="Logo Porseni 2027"
                          style={{ height: `${activeCfg.logoSizePx}px` }}
                          className="w-auto object-contain"
                        />
                      </div>
                    ) : (
                      <div />
                    )}
                    {activeCfg.showKemenagLogo ? (
                      <div
                        className="pointer-events-none select-none"
                        style={{
                          transform: `translate(${activeCfg.kemenagLogoOffsetX}px, ${activeCfg.kemenagLogoOffsetY}px)`,
                        }}
                      >
                        {renderKemenagLogoVisual(activeCfg)}
                      </div>
                    ) : (
                      <div />
                    )}
                  </div>

                  <div className="relative z-10 max-w-2xl mx-auto space-y-2 my-auto">
                    <h3
                      className="text-3xl font-bold uppercase tracking-widest"
                      style={{ color: activeCfg.accentColor }}
                    >
                      {activeCfg.titleText}
                    </h3>
                    {activeCfg.subtitleText && (
                      <div className="text-sm font-semibold tracking-widest uppercase">
                        {activeCfg.subtitleText}
                      </div>
                    )}
                    {activeCfg.showCertNumber && (
                      <div className="text-xs font-mono-num text-slate-600">
                        Nomor : {cert.certNumber}
                      </div>
                    )}
                    <div className="text-sm pt-2">{activeCfg.givenToLabel}</div>
                    <div className="font-serif-cert text-3xl font-bold text-slate-900 border-b-2 border-slate-800 pb-1 inline-block px-8">
                      {cert.recipientName}
                    </div>
                    <div className="text-xs font-semibold text-slate-700">{cert.madrasahName}</div>
                    <div className="text-sm pt-1">{activeCfg.asLabel}</div>
                    <div className="text-lg font-extrabold text-emerald-900 uppercase">
                      {cert.roleHeadline}
                    </div>
                    <p className="text-xs text-slate-800 leading-relaxed pt-1">
                      {activeCfg.bodyParagraph} {activeCfg.closingParagraph}
                    </p>
                  </div>

                  <div className="relative z-10">
                    <SignatureBlock cfg={activeCfg} compact />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reference Preview Modal for Uploaded Original 2023/2025 Templates */}
      {showRefModal && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Referensi Template Asli yang Diunggah (Diadaptasi ke Tahun 2027)
              </h3>
              <button
                type="button"
                onClick={() => setShowRefModal(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div className="font-semibold text-slate-800">Template Piagam Juara (Asli)</div>
                <img
                  src={UPLOADED_PIAGAM_JUARA_REF}
                  alt="Referensi Piagam Juara"
                  className="w-full rounded-lg border border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <div className="font-semibold text-slate-800">Template Piagam Peserta (Asli)</div>
                <img
                  src={UPLOADED_PIAGAM_PESERTA_REF}
                  alt="Referensi Piagam Peserta"
                  className="w-full rounded-lg border border-slate-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
