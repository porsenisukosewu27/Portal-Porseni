export type FieldType = 'olahraga' | 'seni';
export type CategoryGender = 'putra' | 'putri';
export type ParticipationType = 'perorangan' | 'beregu';
export type ScoringMode =
  | 'criteria_2_jury'
  | 'time_asc'
  | 'distance_desc'
  | 'bracket_knockout'
  | 'swiss_chess';

export interface CriterionDef {
  id: string;
  label: string;
  min: number;
  max: number;
  weightNote?: string;
  isPenalty?: boolean;
}

export interface CompetitionBranch {
  id: string;
  name: string;
  shortName: string;
  field: FieldType;
  categories: CategoryGender[];
  type: ParticipationType;
  maxPerSchool: number;
  teamSize?: number;
  venue: string;
  scheduleDate: string;
  scoringMode: ScoringMode;
  criteria: CriterionDef[];
  tieBreakerCriteriaIds: string[];
  sharedThirdPlace: boolean;
  hasHarapan: boolean;
  unitLabel?: string;
  measurementAttempts?: number;
  materials?: string[];
  materialLabel?: string;
  rulesSummary: string;
}

export interface Madrasah {
  id: string;
  nsm?: string;
  name: string;
  npsn: string;
  address: string;
  headmasterName: string;
  headmasterNip?: string;
  sportOfficialName: string;
  sportOfficialPhone: string;
  artOfficialName: string;
  artOfficialPhone: string;
}

export interface Participant {
  id: string;
  bibNumber: string;
  drawNumber?: number;
  madrasahId: string;
  branchId: string;
  category: CategoryGender;
  fullName: string;
  nisn: string;
  birthPlace: string;
  birthDate: string; // YYYY-MM-DD
  grade: number; // max 5
  heightCm?: number;
  weightKg?: number;
  teamMembers?: string[];
  selectedMaterial?: string;
  verifiedDocs: {
    akte: boolean;
    nisnCard: boolean;
    suratAktif: boolean;
  };
  status: 'terdaftar' | 'terverifikasi' | 'diskualifikasi';
  createdAt: string;
}

export interface CriteriaScoreEntry {
  participantId: string;
  branchId: string;
  category: CategoryGender;
  jury1: Record<string, number>;
  jury2: Record<string, number>;
  penaltyJury1?: number;
  penaltyJury2?: number;
  performanceSeconds?: number; // for Pencak Silat timing tie-breaker (target 180s)
  attempts?: number[]; // for Tolak Peluru / Lompat Jauh (3 penyisihan + 3 final)
  timeSeconds?: number; // for Lari 80/60m & Renang 50m
  heatNumber?: number;
  laneNumber?: number;
  disqualified?: boolean;
  notes?: string;
}

export interface MatchSetScore {
  a: number;
  b: number;
}

export interface MatchRecord {
  id: string;
  branchId: string;
  category: CategoryGender;
  round: string;
  roundOrder: number;
  matchNumber: number;
  participantAId: string | null;
  participantBId: string | null;
  scoreA: number;
  scoreB: number;
  setScores: MatchSetScore[];
  penaltyA: number;
  penaltyB: number;
  foulsA: number;
  foulsB: number;
  yellowCardsA: number;
  redCardsA: number;
  yellowCardsB: number;
  redCardsB: number;
  winnerId: string | null;
  isDraw: boolean;
  isWO: boolean;
  status: 'terjadwal' | 'berlangsung' | 'selesai';
  court: string;
  notes?: string;
}

export interface BeritaAcaraMeta {
  key: string; // `${branchId}:${category}`
  branchId: string;
  category: CategoryGender;
  dayName: string;
  dateText: string;
  timeText: string;
  venue: string;
  coordinatorName: string;
  jury1Name: string;
  jury2Name: string;
  notes?: string;
}

export interface SKConfig {
  skNumber: string;
  skDateText: string;
  place: string;
  kkmiChairName: string;
  kkmiChairNip: string;
  kkgChairName: string;
  secretaryName: string;
  eventDates: string;
}

export type CertDesignStyle = 'juara_geometric' | 'peserta_ribbon' | 'custom_image';
export type SignatureMode = 'builtin' | 'upload' | 'none';

export interface CertificateTemplateConfig {
  designStyle: CertDesignStyle;
  customBgDataUrl?: string;
  showKemenagLogo: boolean;
  kemenagLogoDataUrl?: string;
  kemenagLogoSizePx: number;
  kemenagLogoOffsetX: number;
  kemenagLogoOffsetY: number;
  kemenagLine1: string;
  kemenagLine2: string;
  kemenagLine3: string;
  titleText: string;
  subtitleText: string;
  showCertNumber: boolean;
  certNumberPrefix: string;
  givenToLabel: string;
  asLabel: string;
  eventHeadline: string;
  bodyParagraph: string;
  closingParagraph: string;
  datePlaceText: string;
  signerRole: string;
  signerName: string;
  signerNip: string;
  showSecondSigner: boolean;
  secondSignerRole: string;
  secondSignerName: string;
  showPorseniLogo: boolean;
  logoDataUrl: string;
  logoSizePx: number;
  logoOffsetX: number;
  logoOffsetY: number;
  showBackgroundLogo: boolean;
  backgroundLogoOpacity: number;
  backgroundLogoSizePx: number;
  signatureMode: SignatureMode;
  signatureDataUrl?: string;
  signatureScale: number;
  stampMode: SignatureMode;
  stampDataUrl?: string;
  stampOpacity: number;
  accentColor: string;
}

export interface CertificateSettings {
  peserta: CertificateTemplateConfig;
  juara: CertificateTemplateConfig;
}

export type ParticipantCardDesignStyle = 'porseni_2027' | 'custom_image';

export interface ParticipantCardSettings {
  designStyle: ParticipantCardDesignStyle;
  putraColor: string;
  putriColor: string;
  customPutraBgDataUrl?: string;
  customPutriBgDataUrl?: string;
  headerSubtitle: string;
  mainTitle: string;
  yearBadgeText: string;
  dateRangeText: string;
  watermarkLine1: string;
  watermarkLine2: string;
  watermarkLine3: string;
  showLogo: boolean;
  logoDataUrl: string;
  showWatermark: boolean;
  showPhotoBox: boolean;
  showNisnGrade: boolean;
  showMaterialOrTeam: boolean;
  showBibNumber: boolean;
  cardFooterNote: string;
}

export type UserRole =
  | 'admin'
  | 'panitia'
  | 'lembaga'
  | 'koordinator_seni'
  | 'koordinator_olahraga'
  | 'koordinator_bidang';

export interface ScheduleStageItem {
  no: number;
  kegiatan: string;
  waktu: string;
}

export interface BranchScheduleConfig {
  branchId: string;
  dayName: string;
  dateText: string;
  timeText: string;
  venue: string;
}

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  madrasahId?: string;
  branchId?: string;
  status: 'active' | 'pending' | 'suspended';
  createdAt: string;
}

export interface ChampionshipSlot {
  participantId: string;
  scoreNote?: string;
}

export interface BranchChampionshipEntry {
  key: string; // `${branchId}:${category}`
  branchId: string;
  category: CategoryGender;
  juara1?: ChampionshipSlot;
  juara2?: ChampionshipSlot;
  juara3?: ChampionshipSlot;
  juara3b?: ChampionshipSlot;
  harapan1?: ChampionshipSlot;
  harapan2?: ChampionshipSlot;
  harapan3?: ChampionshipSlot;
  updatedAt?: string;
}

export interface PorseniDatabase {
  revision?: number;
  updatedAt?: string;
  madrasahs: Madrasah[];
  participants: Participant[];
  scores: Record<string, CriteriaScoreEntry>; // key: participantId
  matches: MatchRecord[];
  championships?: Record<string, BranchChampionshipEntry>; // key: `${branchId}:${category}`
  beritaAcara: Record<string, BeritaAcaraMeta>;
  skConfig: SKConfig;
  certSettings?: CertificateSettings;
  cardSettings?: ParticipantCardSettings;
  scheduleItems?: ScheduleStageItem[];
  branchSchedules?: Record<string, BranchScheduleConfig>;
}

