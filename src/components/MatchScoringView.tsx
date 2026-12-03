import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Medal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Swords,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  COMPETITION_BRANCHES,
  getBranchById,
  getEffectiveBranchSchedule,
} from '../data/juknis.ts';
import type {
  BranchChampionshipEntry,
  CategoryGender,
  CriteriaScoreEntry,
  FieldType,
  MatchRecord,
  PorseniDatabase,
} from '../types.ts';
import {
  computeBestAttempt,
  computeBranchCategoryWinners,
  computeChessStandings,
  computeCriteriaTotals,
} from '../utils/scoring.ts';

interface MatchScoringViewProps {
  db: PorseniDatabase;
  allowedField?: 'all' | FieldType;
  allowedBranchId?: string;
  onSaveMatches: (
    branchId: string,
    category: CategoryGender,
    matches: MatchRecord[]
  ) => Promise<void>;
  onSaveScores: (
    branchId: string,
    category: CategoryGender,
    payload: { scoresPatch?: Record<string, CriteriaScoreEntry>; resetBranch?: boolean }
  ) => Promise<void>;
  onSaveChampionship: (
    branchId: string,
    category: CategoryGender,
    payload: { entry?: Partial<BranchChampionshipEntry>; reset?: boolean }
  ) => Promise<string | null>;
}

type ChampionshipDraft = {
  juara1Id: string;
  juara1Note: string;
  juara2Id: string;
  juara2Note: string;
  juara3Id: string;
  juara3Note: string;
  juara3bId: string;
  juara3bNote: string;
  harapan1Id: string;
  harapan1Note: string;
  harapan2Id: string;
  harapan2Note: string;
  harapan3Id: string;
  harapan3Note: string;
};

function buildDraftFromEntry(entry?: BranchChampionshipEntry): ChampionshipDraft {
  return {
    juara1Id: entry?.juara1?.participantId ?? '',
    juara1Note: entry?.juara1?.scoreNote ?? '',
    juara2Id: entry?.juara2?.participantId ?? '',
    juara2Note: entry?.juara2?.scoreNote ?? '',
    juara3Id: entry?.juara3?.participantId ?? '',
    juara3Note: entry?.juara3?.scoreNote ?? '',
    juara3bId: entry?.juara3b?.participantId ?? '',
    juara3bNote: entry?.juara3b?.scoreNote ?? '',
    harapan1Id: entry?.harapan1?.participantId ?? '',
    harapan1Note: entry?.harapan1?.scoreNote ?? '',
    harapan2Id: entry?.harapan2?.participantId ?? '',
    harapan2Note: entry?.harapan2?.scoreNote ?? '',
    harapan3Id: entry?.harapan3?.participantId ?? '',
    harapan3Note: entry?.harapan3?.scoreNote ?? '',
  };
}

export default function MatchScoringView({
  db,
  allowedField = 'all',
  allowedBranchId,
  onSaveMatches,
  onSaveScores,
  onSaveChampionship,
}: MatchScoringViewProps) {
  // Input Kejuaraan melayani Cabor (10 Olahraga) & Casen (9 Seni) sesuai hak akses
  const availableBranches = useMemo(
    () =>
      COMPETITION_BRANCHES.filter((b) => {
        if (allowedBranchId) return b.id === allowedBranchId;
        if (allowedField !== 'all' && b.field !== allowedField) return false;
        return true;
      }),
    [allowedField, allowedBranchId]
  );

  const [fieldTab, setFieldTab] = useState<'all' | FieldType>(
    allowedField === 'seni' ? 'seni' : allowedField === 'olahraga' ? 'olahraga' : 'all'
  );

  const displayedBranches = useMemo(
    () =>
      fieldTab === 'all'
        ? availableBranches
        : availableBranches.filter((b) => b.field === fieldTab),
    [availableBranches, fieldTab]
  );

  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    allowedBranchId ?? availableBranches[0]?.id ?? 'lari'
  );
  const [selectedCategory, setSelectedCategory] = useState<CategoryGender>('putra');
  const [viewMode, setViewMode] = useState<'championship' | 'detail'>('championship');
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [showAddMatch, setShowAddMatch] = useState(false);

  // Direct championship input state
  const [draft, setDraft] = useState<ChampionshipDraft>(() => buildDraftFromEntry(undefined));
  const [savingChamp, setSavingChamp] = useState(false);
  const [champError, setChampError] = useState<string | null>(null);
  const [champNotice, setChampNotice] = useState<string | null>(null);

  // Match Timer state
  const [timerSeconds, setTimerSeconds] = useState(600);
  const [timerRunning, setTimerRunning] = useState(false);

  // Manual match creation state
  const [manualRound, setManualRound] = useState('Penyisihan');
  const [manualAId, setManualAId] = useState('');
  const [manualBId, setManualBId] = useState('');
  const [manualCourt, setManualCourt] = useState('Lapangan Utama');

  const branch =
    displayedBranches.find((b) => b.id === selectedBranchId) ??
    availableBranches.find((b) => b.id === selectedBranchId) ??
    getBranchById(selectedBranchId) ??
    displayedBranches[0] ??
    availableBranches[0];

  useEffect(() => {
    if (allowedField !== 'all') {
      setFieldTab(allowedField);
    }
  }, [allowedField]);

  useEffect(() => {
    if (allowedBranchId) {
      setSelectedBranchId(allowedBranchId);
    } else if (displayedBranches.length > 0 && !displayedBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(displayedBranches[0].id);
    }
  }, [allowedBranchId, displayedBranches, selectedBranchId]);

  useEffect(() => {
    if (branch && !branch.categories.includes(selectedCategory)) {
      setSelectedCategory(branch.categories[0]);
    }
  }, [branch, selectedCategory]);

  const championshipKey = branch ? `${branch.id}:${selectedCategory}` : '';
  const savedChampionship = championshipKey ? db.championships?.[championshipKey] : undefined;
  const savedChampionshipSignature = JSON.stringify(savedChampionship ?? null);

  useEffect(() => {
    setDraft(buildDraftFromEntry(savedChampionship));
  }, [championshipKey, savedChampionshipSignature]);

  useEffect(() => {
    setChampError(null);
    setChampNotice(null);
  }, [championshipKey]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const madrasahMap = useMemo(
    () => new Map(db.madrasahs.map((m) => [m.id, m])),
    [db.madrasahs]
  );

  const eligibleParticipants = useMemo(() => {
    if (!branch) return [];
    return db.participants
      .filter(
        (p) =>
          p.branchId === branch.id &&
          p.category === selectedCategory &&
          p.status !== 'diskualifikasi'
      )
      .sort((a, b) => (a.drawNumber ?? 999) - (b.drawNumber ?? 999));
  }, [db.participants, branch, selectedCategory]);

  const participantMap = useMemo(
    () => new Map(eligibleParticipants.map((p) => [p.id, p])),
    [eligibleParticipants]
  );

  const branchMatches = useMemo(() => {
    if (!branch) return [];
    return db.matches
      .filter((m) => m.branchId === branch.id && m.category === selectedCategory)
      .sort((a, b) => a.roundOrder - b.roundOrder || a.matchNumber - b.matchNumber);
  }, [db.matches, branch, selectedCategory]);

  const activeMatch = useMemo(
    () => branchMatches.find((m) => m.id === activeMatchId) ?? branchMatches[0] ?? null,
    [branchMatches, activeMatchId]
  );

  const chessStandings = useMemo(() => {
    if (!branch || branch.scoringMode !== 'swiss_chess') return [];
    return computeChessStandings(
      db.participants,
      madrasahMap,
      db.matches,
      branch.id,
      selectedCategory
    );
  }, [branch, selectedCategory, db.participants, db.matches, madrasahMap]);

  const winners = useMemo(() => {
    if (!branch) return [];
    return computeBranchCategoryWinners(
      branch,
      selectedCategory,
      db.participants,
      db.madrasahs,
      db.scores,
      db.matches,
      db.championships
    );
  }, [
    branch,
    selectedCategory,
    db.participants,
    db.madrasahs,
    db.scores,
    db.matches,
    db.championships,
  ]);

  const winnerByParticipantId = useMemo(
    () => new Map(winners.map((w) => [w.participant.id, w])),
    [winners]
  );

  if (!branch) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
        Cabang lomba tidak ditemukan untuk akun Anda.
      </div>
    );
  }

  function getParticipantLabel(pid: string | null) {
    if (!pid) return 'Menunggu Pemenang';
    const p = participantMap.get(pid);
    if (!p) return 'Peserta';
    const mi = madrasahMap.get(p.madrasahId)?.name;
    return branch.type === 'beregu'
      ? `${p.fullName}${mi ? ` (${mi})` : ''}`
      : `${p.fullName} (${mi ?? ''})`;
  }

  function formatTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  async function handleSaveDirectChampionship(e: React.FormEvent) {
    e.preventDefault();
    setChampError(null);
    setChampNotice(null);

    const picked = [
      draft.juara1Id,
      draft.juara2Id,
      draft.juara3Id,
      ...(branch.sharedThirdPlace ? [draft.juara3bId] : []),
      ...(branch.hasHarapan
        ? [draft.harapan1Id, draft.harapan2Id, draft.harapan3Id]
        : []),
    ].filter(Boolean);

    if (new Set(picked).size !== picked.length) {
      setChampError('Peserta atau regu yang sama tidak boleh dipilih di dua peringkat juara.');
      return;
    }

    setSavingChamp(true);
    const err = await onSaveChampionship(branch.id, selectedCategory, {
      entry: {
        branchId: branch.id,
        category: selectedCategory,
        juara1: draft.juara1Id
          ? { participantId: draft.juara1Id, scoreNote: draft.juara1Note.trim() || undefined }
          : undefined,
        juara2: draft.juara2Id
          ? { participantId: draft.juara2Id, scoreNote: draft.juara2Note.trim() || undefined }
          : undefined,
        juara3: draft.juara3Id
          ? { participantId: draft.juara3Id, scoreNote: draft.juara3Note.trim() || undefined }
          : undefined,
        juara3b:
          branch.sharedThirdPlace && draft.juara3bId
            ? { participantId: draft.juara3bId, scoreNote: draft.juara3bNote.trim() || undefined }
            : undefined,
        harapan1:
          branch.hasHarapan && draft.harapan1Id
            ? { participantId: draft.harapan1Id, scoreNote: draft.harapan1Note.trim() || undefined }
            : undefined,
        harapan2:
          branch.hasHarapan && draft.harapan2Id
            ? { participantId: draft.harapan2Id, scoreNote: draft.harapan2Note.trim() || undefined }
            : undefined,
        harapan3:
          branch.hasHarapan && draft.harapan3Id
            ? { participantId: draft.harapan3Id, scoreNote: draft.harapan3Note.trim() || undefined }
            : undefined,
      },
    });
    setSavingChamp(false);

    if (err) {
      setChampError(err);
    } else {
      setChampNotice(
        `Hasil kejuaraan ${branch.shortName} (${selectedCategory === 'putra' ? 'Putra' : 'Putri'}) tersimpan dan langsung memperbarui Juara Umum & Berita Acara.`
      );
    }
  }

  async function handleResetDirectChampionship() {
    setChampError(null);
    setChampNotice(null);
    setSavingChamp(true);
    const err = await onSaveChampionship(branch.id, selectedCategory, { reset: true });
    setSavingChamp(false);
    if (err) {
      setChampError(err);
    } else {
      setDraft(buildDraftFromEntry(undefined));
      setChampNotice('Input kejuaraan langsung direset.');
    }
  }

  // Detail Scoreboard / Measurement helpers
  function getOrInitScore(participantId: string): CriteriaScoreEntry {
    return (
      db.scores[participantId] ?? {
        participantId,
        branchId: branch.id,
        category: selectedCategory,
        jury1: {},
        jury2: {},
        attempts: [0, 0, 0, 0, 0, 0],
      }
    );
  }

  function updateScore(
    participantId: string,
    updater: (prev: CriteriaScoreEntry) => CriteriaScoreEntry
  ) {
    const current = getOrInitScore(participantId);
    const updated = updater(current);
    void onSaveScores(branch.id, selectedCategory, {
      scoresPatch: { [participantId]: updated },
    });
  }

  function handleCriterionChange(
    participantId: string,
    jury: 'jury1' | 'jury2',
    criterionId: string,
    rawVal: string
  ) {
    const val = rawVal === '' ? 0 : Math.max(0, Number(rawVal));
    updateScore(participantId, (prev) => ({
      ...prev,
      [jury]: {
        ...prev[jury],
        [criterionId]: val,
      },
    }));
  }

  function handleAttemptChange(participantId: string, idx: number, rawVal: string) {
    const val = rawVal === '' ? 0 : Math.max(0, Number(rawVal));
    updateScore(participantId, (prev) => {
      const attempts = [...(prev.attempts ?? [0, 0, 0, 0, 0, 0])];
      while (attempts.length < 6) attempts.push(0);
      attempts[idx] = val;
      return { ...prev, attempts };
    });
  }

  function updateMatch(matchId: string, updater: (m: MatchRecord) => MatchRecord) {
    const nextBranchMatches = branchMatches.map((m) => (m.id === matchId ? updater(m) : m));
    void onSaveMatches(branch.id, selectedCategory, nextBranchMatches);
  }

  function handleGenerateBracketOrSwiss() {
    if (eligibleParticipants.length < 2) return;

    if (branch.scoringMode === 'swiss_chess') {
      const pool = [...eligibleParticipants];
      const generated: MatchRecord[] = [];
      for (let i = 0; i < pool.length - 1; i += 2) {
        generated.push({
          id: `m-${Date.now()}-${i}`,
          branchId: branch.id,
          category: selectedCategory,
          round: 'Babak 1',
          roundOrder: 1,
          matchNumber: Math.floor(i / 2) + 1,
          participantAId: pool[i].id,
          participantBId: pool[i + 1].id,
          scoreA: 0,
          scoreB: 0,
          setScores: [],
          penaltyA: 0,
          penaltyB: 0,
          foulsA: 0,
          foulsB: 0,
          yellowCardsA: 0,
          redCardsA: 0,
          yellowCardsB: 0,
          redCardsB: 0,
          winnerId: null,
          isDraw: false,
          isWO: false,
          status: 'terjadwal',
          court: `Meja ${Math.floor(i / 2) + 1}`,
        });
      }
      void onSaveMatches(branch.id, selectedCategory, generated);
      setActiveMatchId(generated[0]?.id ?? null);
      return;
    }

    const shuffled = [...eligibleParticipants].sort(() => Math.random() - 0.5);
    const generated: MatchRecord[] = [];
    const defaultSets =
      branch.id === 'bulutangkis' || branch.id === 'tenis_meja' || branch.id === 'voly_mini'
        ? [{ a: 0, b: 0 }]
        : [];

    const effectiveVenue = getEffectiveBranchSchedule(branch, db.branchSchedules).venue;

    if (shuffled.length <= 4) {
      const sf1: MatchRecord = {
        id: `m-${Date.now()}-sf1`,
        branchId: branch.id,
        category: selectedCategory,
        round: 'Semifinal',
        roundOrder: 3,
        matchNumber: 1,
        participantAId: shuffled[0]?.id ?? null,
        participantBId: shuffled[1]?.id ?? null,
        scoreA: 0,
        scoreB: 0,
        setScores: defaultSets,
        penaltyA: 0,
        penaltyB: 0,
        foulsA: 0,
        foulsB: 0,
        yellowCardsA: 0,
        redCardsA: 0,
        yellowCardsB: 0,
        redCardsB: 0,
        winnerId: null,
        isDraw: false,
        isWO: false,
        status: 'terjadwal',
        court: `${effectiveVenue} 1`,
      };
      const sf2: MatchRecord = {
        ...sf1,
        id: `m-${Date.now()}-sf2`,
        matchNumber: 2,
        participantAId: shuffled[2]?.id ?? null,
        participantBId: shuffled[3]?.id ?? null,
        court: `${effectiveVenue} 2`,
      };
      const finalMatch: MatchRecord = {
        ...sf1,
        id: `m-${Date.now()}-fin`,
        round: 'Final',
        roundOrder: 4,
        matchNumber: 3,
        participantAId: null,
        participantBId: null,
        court: `${effectiveVenue} Utama`,
      };
      generated.push(sf1, sf2, finalMatch);
    } else {
      let matchNo = 1;
      for (let i = 0; i < 4; i++) {
        generated.push({
          id: `m-${Date.now()}-qf${i}`,
          branchId: branch.id,
          category: selectedCategory,
          round: 'Perempat Final',
          roundOrder: 2,
          matchNumber: matchNo++,
          participantAId: shuffled[i * 2]?.id ?? null,
          participantBId: shuffled[i * 2 + 1]?.id ?? null,
          scoreA: 0,
          scoreB: 0,
          setScores: defaultSets,
          penaltyA: 0,
          penaltyB: 0,
          foulsA: 0,
          foulsB: 0,
          yellowCardsA: 0,
          redCardsA: 0,
          yellowCardsB: 0,
          redCardsB: 0,
          winnerId: null,
          isDraw: false,
          isWO: false,
          status: 'terjadwal',
          court: `${effectiveVenue} ${(i % 2) + 1}`,
        });
      }
      for (let i = 0; i < 2; i++) {
        generated.push({
          id: `m-${Date.now()}-sf${i}`,
          branchId: branch.id,
          category: selectedCategory,
          round: 'Semifinal',
          roundOrder: 3,
          matchNumber: matchNo++,
          participantAId: null,
          participantBId: null,
          scoreA: 0,
          scoreB: 0,
          setScores: defaultSets,
          penaltyA: 0,
          penaltyB: 0,
          foulsA: 0,
          foulsB: 0,
          yellowCardsA: 0,
          redCardsA: 0,
          yellowCardsB: 0,
          redCardsB: 0,
          winnerId: null,
          isDraw: false,
          isWO: false,
          status: 'terjadwal',
          court: `${effectiveVenue} ${(i % 2) + 1}`,
        });
      }
      generated.push({
        id: `m-${Date.now()}-final`,
        branchId: branch.id,
        category: selectedCategory,
        round: 'Final',
        roundOrder: 4,
        matchNumber: matchNo,
        participantAId: null,
        participantBId: null,
        scoreA: 0,
        scoreB: 0,
        setScores: defaultSets,
        penaltyA: 0,
        penaltyB: 0,
        foulsA: 0,
        foulsB: 0,
        yellowCardsA: 0,
        redCardsA: 0,
        yellowCardsB: 0,
        redCardsB: 0,
        winnerId: null,
        isDraw: false,
        isWO: false,
        status: 'terjadwal',
        court: `${effectiveVenue} Utama`,
      });
    }

    void onSaveMatches(branch.id, selectedCategory, generated);
    setActiveMatchId(generated[0]?.id ?? null);
  }

  function handleGenerateNextSwissRound() {
    if (chessStandings.length < 2) return;
    const maxRound = branchMatches.reduce((acc, m) => Math.max(acc, m.roundOrder), 0);
    if (maxRound >= 7) return;
    const nextRoundNum = maxRound + 1;

    const generated: MatchRecord[] = [];
    for (let i = 0; i < chessStandings.length - 1; i += 2) {
      generated.push({
        id: `m-${Date.now()}-r${nextRoundNum}-${i}`,
        branchId: branch.id,
        category: selectedCategory,
        round: `Babak ${nextRoundNum}`,
        roundOrder: nextRoundNum,
        matchNumber: branchMatches.length + Math.floor(i / 2) + 1,
        participantAId: chessStandings[i].participant.id,
        participantBId: chessStandings[i + 1].participant.id,
        scoreA: 0,
        scoreB: 0,
        setScores: [],
        penaltyA: 0,
        penaltyB: 0,
        foulsA: 0,
        foulsB: 0,
        yellowCardsA: 0,
        redCardsA: 0,
        yellowCardsB: 0,
        redCardsB: 0,
        winnerId: null,
        isDraw: false,
        isWO: false,
        status: 'terjadwal',
        court: `Meja ${Math.floor(i / 2) + 1}`,
      });
    }
    void onSaveMatches(branch.id, selectedCategory, [...branchMatches, ...generated]);
    setActiveMatchId(generated[0]?.id ?? null);
  }

  function handleFinishMatch(match: MatchRecord, explicitWinnerId?: string | null, isDraw = false) {
    let winnerId: string | null = explicitWinnerId ?? null;
    if (!isDraw && !winnerId) {
      const totalA =
        match.scoreA + (match.penaltyA > 0 || match.penaltyB > 0 ? match.penaltyA * 0.01 : 0);
      const totalB =
        match.scoreB + (match.penaltyA > 0 || match.penaltyB > 0 ? match.penaltyB * 0.01 : 0);
      if (totalA > totalB) winnerId = match.participantAId;
      else if (totalB > totalA) winnerId = match.participantBId;
    }

    let nextMatches = branchMatches.map((m) =>
      m.id === match.id
        ? {
            ...m,
            status: 'selesai' as const,
            winnerId,
            isDraw,
          }
        : m
    );

    if (winnerId && branch.scoringMode === 'bracket_knockout') {
      const currentRoundMatches = nextMatches
        .filter((m) => m.roundOrder === match.roundOrder)
        .sort((a, b) => a.matchNumber - b.matchNumber);

      const idxInRound = currentRoundMatches.findIndex((m) => m.id === match.id);
      const nextRoundMatches = nextMatches
        .filter((m) => m.roundOrder === match.roundOrder + 1)
        .sort((a, b) => a.matchNumber - b.matchNumber);

      if (idxInRound >= 0 && nextRoundMatches.length > 0) {
        const targetMatch = nextRoundMatches[Math.floor(idxInRound / 2)];
        if (targetMatch) {
          const isSlotA = idxInRound % 2 === 0;
          nextMatches = nextMatches.map((m) =>
            m.id === targetMatch.id
              ? {
                  ...m,
                  participantAId: isSlotA ? winnerId : m.participantAId,
                  participantBId: !isSlotA ? winnerId : m.participantBId,
                }
              : m
          );
        }
      }
    }

    void onSaveMatches(branch.id, selectedCategory, nextMatches);
  }

  function handleAddManualMatch(e: React.FormEvent) {
    e.preventDefault();
    if (!manualAId || !manualBId || manualAId === manualBId) return;
    const roundOrderMap: Record<string, number> = {
      Penyisihan: 1,
      'Perempat Final': 2,
      Semifinal: 3,
      Final: 4,
      'Perebutan Juara 3': 4,
      'Babak 1': 1,
      'Babak 2': 2,
      'Babak 3': 3,
      'Babak 4': 4,
      'Babak 5': 5,
      'Babak 6': 6,
      'Babak 7': 7,
    };
    const created: MatchRecord = {
      id: `m-${Date.now()}`,
      branchId: branch.id,
      category: selectedCategory,
      round: manualRound,
      roundOrder: roundOrderMap[manualRound] ?? 1,
      matchNumber: branchMatches.length + 1,
      participantAId: manualAId,
      participantBId: manualBId,
      scoreA: 0,
      scoreB: 0,
      setScores:
        branch.id === 'bulutangkis' || branch.id === 'tenis_meja' || branch.id === 'voly_mini'
          ? [{ a: 0, b: 0 }]
          : [],
      penaltyA: 0,
      penaltyB: 0,
      foulsA: 0,
      foulsB: 0,
      yellowCardsA: 0,
      redCardsA: 0,
      yellowCardsB: 0,
      redCardsB: 0,
      winnerId: null,
      isDraw: false,
      isWO: false,
      status: 'terjadwal',
      court: manualCourt,
    };
    void onSaveMatches(branch.id, selectedCategory, [...branchMatches, created]);
    setActiveMatchId(created.id);
    setShowAddMatch(false);
  }

  function handleDeleteMatch(matchId: string) {
    void onSaveMatches(
      branch.id,
      selectedCategory,
      branchMatches.filter((m) => m.id !== matchId)
    );
    if (activeMatchId === matchId) setActiveMatchId(null);
  }

  function updateSetScore(match: MatchRecord, setIndex: number, side: 'a' | 'b', delta: number) {
    const sets = [...match.setScores];
    if (!sets[setIndex]) sets[setIndex] = { a: 0, b: 0 };
    sets[setIndex] = {
      ...sets[setIndex],
      [side]: Math.max(0, sets[setIndex][side] + delta),
    };

    const targetPts = branch.id === 'bulutangkis' ? 21 : branch.id === 'tenis_meja' ? 11 : 25;
    const maxCap = branch.id === 'bulutangkis' ? 30 : branch.id === 'tenis_meja' ? 20 : 35;

    let setsA = 0;
    let setsB = 0;
    for (const s of sets) {
      if ((s.a >= targetPts && s.a - s.b >= 2) || s.a === maxCap) setsA += 1;
      else if ((s.b >= targetPts && s.b - s.a >= 2) || s.b === maxCap) setsB += 1;
    }

    updateMatch(match.id, (prev) => ({
      ...prev,
      setScores: sets,
      scoreA: setsA,
      scoreB: setsB,
      status: prev.status === 'terjadwal' ? 'berlangsung' : prev.status,
    }));
  }

  const isSetSport =
    branch.id === 'bulutangkis' || branch.id === 'tenis_meja' || branch.id === 'voly_mini';
  const isBracketOrSwiss =
    branch.scoringMode === 'bracket_knockout' || branch.scoringMode === 'swiss_chess';

  const notePlaceholder =
    branch.scoringMode === 'time_asc'
      ? 'Misal: 10.42 dtk'
      : branch.scoringMode === 'distance_desc'
      ? 'Misal: 8.25 m'
      : branch.scoringMode === 'swiss_chess'
      ? 'Misal: 6.5 poin'
      : branch.scoringMode === 'criteria_2_jury'
      ? 'Misal: Nilai 308'
      : 'Misal: Skor 2-0 (21-15, 21-14)';

  const championshipSlots: Array<{
    key: 'juara1' | 'juara2' | 'juara3' | 'juara3b' | 'harapan1' | 'harapan2' | 'harapan3';
    idField: keyof ChampionshipDraft;
    noteField: keyof ChampionshipDraft;
    title: string;
    medalLabel: string;
    badgeTone: string;
  }> = [
    {
      key: 'juara1',
      idField: 'juara1Id',
      noteField: 'juara1Note',
      title: 'Juara I',
      medalLabel: 'Medali Emas · 5 Poin',
      badgeTone: 'bg-amber-50 border-amber-300 text-amber-900',
    },
    {
      key: 'juara2',
      idField: 'juara2Id',
      noteField: 'juara2Note',
      title: 'Juara II',
      medalLabel: 'Medali Perak · 3 Poin',
      badgeTone: 'bg-slate-50 border-slate-300 text-slate-800',
    },
    {
      key: 'juara3',
      idField: 'juara3Id',
      noteField: 'juara3Note',
      title: branch.sharedThirdPlace ? 'Juara III Bersama (Pemenang A)' : 'Juara III',
      medalLabel: 'Medali Perunggu · 1 Poin',
      badgeTone: 'bg-orange-50 border-orange-300 text-orange-900',
    },
    ...(branch.sharedThirdPlace
      ? [
          {
            key: 'juara3b' as const,
            idField: 'juara3bId' as const,
            noteField: 'juara3bNote' as const,
            title: 'Juara III Bersama (Pemenang B)',
            medalLabel: 'Medali Perunggu · 1 Poin',
            badgeTone: 'bg-orange-50 border-orange-300 text-orange-900',
          },
        ]
      : []),
    ...(branch.hasHarapan
      ? [
          {
            key: 'harapan1' as const,
            idField: 'harapan1Id' as const,
            noteField: 'harapan1Note' as const,
            title: 'Harapan I',
            medalLabel: 'Piagam Penghargaan',
            badgeTone: 'bg-emerald-50/70 border-emerald-200 text-emerald-900',
          },
          {
            key: 'harapan2' as const,
            idField: 'harapan2Id' as const,
            noteField: 'harapan2Note' as const,
            title: 'Harapan II',
            medalLabel: 'Piagam Penghargaan',
            badgeTone: 'bg-emerald-50/70 border-emerald-200 text-emerald-900',
          },
          {
            key: 'harapan3' as const,
            idField: 'harapan3Id' as const,
            noteField: 'harapan3Note' as const,
            title: 'Harapan III',
            medalLabel: 'Piagam Penghargaan',
            badgeTone: 'bg-emerald-50/70 border-emerald-200 text-emerald-900',
          },
        ]
      : []),
  ];

  const detailTabLabel = isBracketOrSwiss
    ? 'Bagan & Papan Skor Pertandingan'
    : branch.scoringMode === 'time_asc'
    ? 'Catat Waktu (Stopwatch)'
    : branch.scoringMode === 'distance_desc'
    ? 'Catat Jarak Tolakan / Lompatan'
    : branch.field === 'seni'
    ? 'Input Nilai 2 Juri (Cabang Seni)'
    : 'Input Nilai 2 Juri (Pencak Silat)';

  const headingTitle =
    allowedField === 'olahraga'
      ? 'Input Kejuaraan — Cabang Olahraga (10 Cabor)'
      : allowedField === 'seni'
      ? 'Input Kejuaraan — Cabang Seni (9 Casen)'
      : 'Input Kejuaraan — Cabor (10) & Casen (9)';

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{headingTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Input penetapan kejuaraan masing-masing Cabor (Juara I–III / III Bersama) dan Casen
              (Juara I–III &amp; Harapan I–III) sesuai Juknis.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setViewMode('championship')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'championship'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Input Kejuaraan Langsung
            </button>
            <button
              type="button"
              onClick={() => setViewMode('detail')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'detail'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {detailTabLabel}
            </button>
          </div>
        </div>

        {!allowedBranchId && allowedField === 'all' && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: `Semua (${availableBranches.length})` },
                {
                  id: 'olahraga',
                  label: `Cabor / Olahraga (${
                    availableBranches.filter((b) => b.field === 'olahraga').length
                  })`,
                },
                {
                  id: 'seni',
                  label: `Casen / Seni (${
                    availableBranches.filter((b) => b.field === 'seni').length
                  })`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFieldTab(tab.id);
                  setActiveMatchId(null);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  fieldTab === tab.id
                    ? 'bg-white text-emerald-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-8">
            {allowedBranchId ? (
              <div className="px-3.5 py-2.5 border border-slate-200 rounded-lg bg-emerald-50/60 text-sm font-semibold text-emerald-900">
                {branch.field === 'olahraga' ? 'Cabang Olahraga Anda' : 'Cabang Seni Anda'}:{' '}
                {branch.name}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {displayedBranches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedBranchId(b.id);
                      setActiveMatchId(null);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                      branch.id === b.id
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{b.shortName}</span>
                    {fieldTab === 'all' && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded ${
                          branch.id === b.id
                            ? 'bg-white/20 text-white'
                            : b.field === 'olahraga'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-violet-50 text-violet-700'
                        }`}
                      >
                        {b.field === 'olahraga' ? 'Cabor' : 'Casen'}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-4 flex justify-start md:justify-end">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {branch.categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setActiveMatchId(null);
                  }}
                  className={`min-h-[36px] px-4 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(() => {
          const sched = getEffectiveBranchSchedule(branch, db.branchSchedules);
          return (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <strong>Ketentuan Juara Juknis ({branch.field === 'olahraga' ? 'Cabor' : 'Casen'}):</strong>{' '}
                {branch.sharedThirdPlace
                  ? 'Juara I, Juara II, dan Juara III Bersama (2 pemenang medali perunggu).'
                  : branch.hasHarapan
                  ? 'Juara I, Juara II, Juara III, serta Harapan I, Harapan II, dan Harapan III.'
                  : 'Juara I, Juara II, dan Juara III.'}{' '}
                <span className="text-slate-600">{branch.rulesSummary}</span>
              </div>
              <span className="font-mono-num text-slate-500 whitespace-nowrap shrink-0">
                {sched.venue} · {sched.dayName}, {sched.dateText} ({sched.timeText}) ·{' '}
                {eligibleParticipants.length} peserta/regu
              </span>
            </div>
          );
        })()}
      </section>

      {/* MODE 1: INPUT KEJUARAAN LANGSUNG */}
      {viewMode === 'championship' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Form Input Kejuaraan — {branch.name} (
                {selectedCategory === 'putra' ? 'Putra' : 'Putri'})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih pemenang sesuai peringkat Juknis. Hasil yang disimpan otomatis masuk ke
                Klasemen Juara Umum, Berita Acara, SK, dan E-Sertifikat Juara.
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-3 py-1 rounded-full border self-start sm:self-center whitespace-nowrap ${
                savedChampionship
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {savedChampionship ? 'Menggunakan Input Kejuaraan Langsung' : 'Belum Dikunci Langsung'}
            </span>
          </div>

          {eligibleParticipants.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Belum ada peserta atau regu terdaftar di cabang {branch.name} kategori{' '}
              {selectedCategory}. Silakan daftarkan peserta melalui Pendaftaran Kolektif MI terlebih
              dahulu.
            </div>
          ) : (
            <form onSubmit={handleSaveDirectChampionship} className="space-y-4">
              {champError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {champError}
                </div>
              )}
              {champNotice && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{champNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {championshipSlots.map((slot) => {
                  const currentId = draft[slot.idField];
                  const currentNote = draft[slot.noteField];
                  const otherSelectedIds = new Set(
                    championshipSlots
                      .filter((s) => s.idField !== slot.idField)
                      .map((s) => draft[s.idField])
                      .filter(Boolean)
                  );

                  return (
                    <div
                      key={slot.key}
                      className={`border rounded-xl p-4 space-y-3 ${slot.badgeTone}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold text-sm">
                          <Medal className="w-4 h-4 shrink-0" />
                          <span>{slot.title}</span>
                        </div>
                        <span className="text-[11px] font-semibold opacity-80">
                          {slot.medalLabel}
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold mb-1">
                          {branch.type === 'beregu' ? 'Pilih Regu / Tim Pemenang' : 'Pilih Peserta Pemenang'}
                        </label>
                        <select
                          value={currentId}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [slot.idField]: e.target.value,
                            }))
                          }
                          className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                        >
                          <option value="">-- Belum dipilih --</option>
                          {eligibleParticipants.map((p) => {
                            const mi = madrasahMap.get(p.madrasahId)?.name ?? '';
                            const alreadyPickedElsewhere = otherSelectedIds.has(p.id);
                            return (
                              <option
                                key={p.id}
                                value={p.id}
                                disabled={alreadyPickedElsewhere}
                              >
                                {p.bibNumber} — {p.fullName} ({mi})
                                {alreadyPickedElsewhere ? ' [Sudah dipilih]' : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1 opacity-90">
                          Catatan Skor / Waktu / Jarak (Opsional)
                        </label>
                        <input
                          type="text"
                          value={currentNote}
                          maxLength={80}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              [slot.noteField]: e.target.value,
                            }))
                          }
                          placeholder={notePlaceholder}
                          className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingChamp}
                  onClick={() => void handleResetDirectChampionship()}
                  className="min-h-[44px] px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Kejuaraan Kategori Ini
                </button>

                <button
                  type="submit"
                  disabled={savingChamp}
                  className="min-h-[44px] px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />{' '}
                  {savingChamp ? 'Menyimpan...' : 'Simpan Hasil Kejuaraan'}
                </button>
              </div>
            </form>
          )}
        </section>
      ) : isBracketOrSwiss ? (
        /* MODE 2A: BAGAN & PAPAN SKOR PERTANDINGAN */
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              Kelola jadwal partai, bagan sistem gugur, atau pairing Swiss 7 babak untuk{' '}
              <strong>{branch.name}</strong>.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setManualAId(eligibleParticipants[0]?.id ?? '');
                  setManualBId(eligibleParticipants[1]?.id ?? '');
                  setShowAddMatch(true);
                }}
                className="min-h-[40px] px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Partai Manual
              </button>
              <button
                type="button"
                onClick={handleGenerateBracketOrSwiss}
                disabled={eligibleParticipants.length < 2}
                className="min-h-[40px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Swords className="w-3.5 h-3.5" />{' '}
                {branch.scoringMode === 'swiss_chess'
                  ? 'Buat Pairing Babak 1 Swiss'
                  : 'Buat Bagan Sistem Gugur'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left: Match List */}
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Daftar Partai Pertandingan</h3>
                {branch.scoringMode === 'swiss_chess' && branchMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={handleGenerateNextSwissRound}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    + Pairing Babak Berikutnya
                  </button>
                )}
              </div>

              {branchMatches.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Belum ada jadwal pertandingan. Klik “Buat Bagan Sistem Gugur” atau tambah partai
                  manual.
                </div>
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {branchMatches.map((m) => {
                    const isSelected = activeMatch?.id === m.id;
                    const pA = m.participantAId ? participantMap.get(m.participantAId) : null;
                    const pB = m.participantBId ? participantMap.get(m.participantBId) : null;
                    return (
                      <div
                        key={m.id}
                        onClick={() => setActiveMatchId(m.id)}
                        className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50/70 border-emerald-600'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                          <span>
                            Partai #{m.matchNumber} ·{' '}
                            <strong className="text-slate-700">{m.round}</strong> · {m.court}
                          </span>
                          <span
                            className={`font-semibold ${
                              m.status === 'selesai'
                                ? 'text-emerald-700'
                                : m.status === 'berlangsung'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {m.status === 'selesai'
                              ? 'Selesai'
                              : m.status === 'berlangsung'
                              ? 'Berlangsung'
                              : 'Terjadwal'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div
                              className={`truncate ${
                                m.winnerId && m.winnerId === m.participantAId
                                  ? 'font-bold text-emerald-800'
                                  : 'font-medium text-slate-900'
                              }`}
                            >
                              {pA ? `${pA.fullName}` : 'Menunggu Pemenang'}
                            </div>
                            <div
                              className={`truncate ${
                                m.winnerId && m.winnerId === m.participantBId
                                  ? 'font-bold text-emerald-800'
                                  : 'font-medium text-slate-900'
                              }`}
                            >
                              {pB ? `${pB.fullName}` : 'Menunggu Pemenang'}
                            </div>
                          </div>
                          <div className="text-right font-mono-num font-bold text-sm text-slate-900 shrink-0">
                            <div>{m.scoreA}</div>
                            <div>{m.scoreB}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Active Scoreboard */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              {!activeMatch ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  Pilih partai pertandingan di sebelah kiri untuk mencatat skor langsung.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        {branch.name} · {selectedCategory === 'putra' ? 'Putra' : 'Putri'} ·{' '}
                        {activeMatch.round}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        Papan Skor Pertandingan #{activeMatch.matchNumber}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 bg-slate-900 text-white px-3 py-1.5 rounded-lg">
                      <span className="font-mono-num text-base font-bold tracking-wider">
                        {formatTimer(timerSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTimerRunning((r) => !r)}
                        className="p-1 hover:bg-slate-800 rounded cursor-pointer"
                        title={timerRunning ? 'Jeda' : 'Mulai'}
                      >
                        {timerRunning ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerSeconds(
                            branch.id === 'catur' ? 2400 : branch.id === 'futsal' ? 600 : 0
                          );
                        }}
                        className="p-1 hover:bg-slate-800 rounded cursor-pointer"
                        title="Reset Timer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMatch(activeMatch.id)}
                        className="p-1 hover:bg-red-900/60 text-red-300 rounded cursor-pointer"
                        title="Hapus Partai"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Scoreboard Faces */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Side A */}
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {branch.id === 'catur' ? 'Pemain Putih' : 'Peserta / Tim A'}
                      </div>
                      <div className="text-sm font-bold text-slate-900 min-h-[40px]">
                        {getParticipantLabel(activeMatch.participantAId)}
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-4xl font-bold font-mono-num text-slate-900">
                          {activeMatch.scoreA}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateMatch(activeMatch.id, (m) => ({
                                ...m,
                                scoreA: Math.max(0, m.scoreA - 1),
                                status: 'berlangsung',
                              }))
                            }
                            className="w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateMatch(activeMatch.id, (m) => ({
                                ...m,
                                scoreA: m.scoreA + 1,
                                status: 'berlangsung',
                              }))
                            }
                            className="w-11 h-9 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
                          >
                            +1
                          </button>
                        </div>
                      </div>

                      {branch.id === 'futsal' && (
                        <div className="pt-2 border-t border-slate-200 grid grid-cols-3 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 block">Penalti</span>
                            <input
                              type="number"
                              min={0}
                              value={activeMatch.penaltyA}
                              onChange={(e) =>
                                updateMatch(activeMatch.id, (m) => ({
                                  ...m,
                                  penaltyA: Number(e.target.value || 0),
                                }))
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono-num"
                            />
                          </div>
                          <div>
                            <span className="text-slate-500 block">Fouls (Maks 3)</span>
                            <input
                              type="number"
                              min={0}
                              value={activeMatch.foulsA}
                              onChange={(e) =>
                                updateMatch(activeMatch.id, (m) => ({
                                  ...m,
                                  foulsA: Number(e.target.value || 0),
                                }))
                              }
                              className={`w-full px-2 py-1 border rounded font-mono-num ${
                                activeMatch.foulsA >= 4
                                  ? 'border-red-400 bg-red-50 text-red-700'
                                  : 'border-slate-300 bg-white'
                              }`}
                            />
                          </div>
                          <div>
                            <span className="text-slate-500 block">K. Kuning / Merah</span>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                min={0}
                                title="Kartu Kuning (Rp 20.000)"
                                value={activeMatch.yellowCardsA}
                                onChange={(e) =>
                                  updateMatch(activeMatch.id, (m) => ({
                                    ...m,
                                    yellowCardsA: Number(e.target.value || 0),
                                  }))
                                }
                                className="w-1/2 px-1.5 py-1 border border-amber-300 bg-amber-50 rounded font-mono-num text-center"
                              />
                              <input
                                type="number"
                                min={0}
                                title="Kartu Merah (Rp 50.000)"
                                value={activeMatch.redCardsA}
                                onChange={(e) =>
                                  updateMatch(activeMatch.id, (m) => ({
                                    ...m,
                                    redCardsA: Number(e.target.value || 0),
                                  }))
                                }
                                className="w-1/2 px-1.5 py-1 border border-red-300 bg-red-50 rounded font-mono-num text-center"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Side B */}
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {branch.id === 'catur' ? 'Pemain Hitam' : 'Peserta / Tim B'}
                      </div>
                      <div className="text-sm font-bold text-slate-900 min-h-[40px]">
                        {getParticipantLabel(activeMatch.participantBId)}
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-4xl font-bold font-mono-num text-slate-900">
                          {activeMatch.scoreB}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateMatch(activeMatch.id, (m) => ({
                                ...m,
                                scoreB: Math.max(0, m.scoreB - 1),
                                status: 'berlangsung',
                              }))
                            }
                            className="w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateMatch(activeMatch.id, (m) => ({
                                ...m,
                                scoreB: m.scoreB + 1,
                                status: 'berlangsung',
                              }))
                            }
                            className="w-11 h-9 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
                          >
                            +1
                          </button>
                        </div>
                      </div>

                      {branch.id === 'futsal' && (
                        <div className="pt-2 border-t border-slate-200 grid grid-cols-3 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 block">Penalti</span>
                            <input
                              type="number"
                              min={0}
                              value={activeMatch.penaltyB}
                              onChange={(e) =>
                                updateMatch(activeMatch.id, (m) => ({
                                  ...m,
                                  penaltyB: Number(e.target.value || 0),
                                }))
                              }
                              className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono-num"
                            />
                          </div>
                          <div>
                            <span className="text-slate-500 block">Fouls (Maks 3)</span>
                            <input
                              type="number"
                              min={0}
                              value={activeMatch.foulsB}
                              onChange={(e) =>
                                updateMatch(activeMatch.id, (m) => ({
                                  ...m,
                                  foulsB: Number(e.target.value || 0),
                                }))
                              }
                              className={`w-full px-2 py-1 border rounded font-mono-num ${
                                activeMatch.foulsB >= 4
                                  ? 'border-red-400 bg-red-50 text-red-700'
                                  : 'border-slate-300 bg-white'
                              }`}
                            />
                          </div>
                          <div>
                            <span className="text-slate-500 block">K. Kuning / Merah</span>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                min={0}
                                title="Kartu Kuning (Rp 20.000)"
                                value={activeMatch.yellowCardsB}
                                onChange={(e) =>
                                  updateMatch(activeMatch.id, (m) => ({
                                    ...m,
                                    yellowCardsB: Number(e.target.value || 0),
                                  }))
                                }
                                className="w-1/2 px-1.5 py-1 border border-amber-300 bg-amber-50 rounded font-mono-num text-center"
                              />
                              <input
                                type="number"
                                min={0}
                                title="Kartu Merah (Rp 50.000)"
                                value={activeMatch.redCardsB}
                                onChange={(e) =>
                                  updateMatch(activeMatch.id, (m) => ({
                                    ...m,
                                    redCardsB: Number(e.target.value || 0),
                                  }))
                                }
                                className="w-1/2 px-1.5 py-1 border border-red-300 bg-red-50 rounded font-mono-num text-center"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Set / Game Scoring */}
                  {isSetSport && (
                    <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Skor Per Set / Game (Rally Point)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateMatch(activeMatch.id, (m) => ({
                              ...m,
                              setScores: [...m.setScores, { a: 0, b: 0 }],
                            }))
                          }
                          className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          + Tambah Set
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {activeMatch.setScores.map((s, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs"
                          >
                            <div className="font-semibold text-slate-600 text-center">
                              Set / Game {idx + 1}
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateSetScore(activeMatch, idx, 'a', -1)}
                                  className="w-6 h-7 bg-white border border-slate-300 rounded font-bold cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-8 text-center font-mono-num font-bold text-sm">
                                  {s.a}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateSetScore(activeMatch, idx, 'a', 1)}
                                  className="w-6 h-7 bg-emerald-700 text-white rounded font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                              <span className="text-slate-400">:</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateSetScore(activeMatch, idx, 'b', -1)}
                                  className="w-6 h-7 bg-white border border-slate-300 rounded font-bold cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-8 text-center font-mono-num font-bold text-sm">
                                  {s.b}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateSetScore(activeMatch, idx, 'b', 1)}
                                  className="w-6 h-7 bg-emerald-700 text-white rounded font-bold cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {branch.id === 'futsal' && (
                    <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex flex-wrap justify-between gap-2">
                      <span>
                        Denda Tim A:{' '}
                        <strong className="font-mono-num text-slate-900">
                          Rp{' '}
                          {(
                            activeMatch.yellowCardsA * 20000 +
                            activeMatch.redCardsA * 50000
                          ).toLocaleString('id-ID')}
                        </strong>
                      </span>
                      <span>
                        Denda Tim B:{' '}
                        <strong className="font-mono-num text-slate-900">
                          Rp{' '}
                          {(
                            activeMatch.yellowCardsB * 20000 +
                            activeMatch.redCardsB * 50000
                          ).toLocaleString('id-ID')}
                        </strong>
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleFinishMatch(activeMatch, activeMatch.participantAId, false)
                        }
                        className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        Menangkan Sisi A
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleFinishMatch(activeMatch, activeMatch.participantBId, false)
                        }
                        className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        Menangkan Sisi B
                      </button>
                      {branch.scoringMode === 'swiss_chess' && (
                        <button
                          type="button"
                          onClick={() => handleFinishMatch(activeMatch, null, true)}
                          className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                        >
                          Seri / Remis (½ - ½)
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleFinishMatch(activeMatch)}
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Selesaikan &amp; Kunci Hasil
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {branch.scoringMode === 'swiss_chess' && chessStandings.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Klasemen Catur Cepat Sistem Swiss (
                  {selectedCategory === 'putra' ? 'Putra' : 'Putri'})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2 pr-3">Rank</th>
                      <th className="py-2 px-3">Nama Atlet</th>
                      <th className="py-2 px-3">Lembaga MI</th>
                      <th className="py-2 px-2 text-right">Main</th>
                      <th className="py-2 px-2 text-right">M</th>
                      <th className="py-2 px-2 text-right">S</th>
                      <th className="py-2 px-2 text-right">K</th>
                      <th className="py-2 px-2 text-right">Buchholz</th>
                      <th className="py-2 pl-3 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {chessStandings.map((row, idx) => (
                      <tr key={row.participant.id}>
                        <td className="py-2 pr-3 font-mono-num font-bold text-slate-700">
                          #{idx + 1}
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {row.participant.fullName}
                        </td>
                        <td className="py-2 px-3 text-xs text-slate-600">{row.madrasahName}</td>
                        <td className="py-2 px-2 text-right font-mono-num">{row.played}</td>
                        <td className="py-2 px-2 text-right font-mono-num">{row.wins}</td>
                        <td className="py-2 px-2 text-right font-mono-num">{row.draws}</td>
                        <td className="py-2 px-2 text-right font-mono-num">{row.losses}</td>
                        <td className="py-2 px-2 text-right font-mono-num">{row.buchholz}</td>
                        <td className="py-2 pl-3 text-right font-mono-num font-bold text-emerald-700">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      ) : (
        /* MODE 2B: PENGUKURAN / STOPWATCH / PENCAK SILAT 2 JURI */
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">{detailTabLabel}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {savedChampionship
                  ? 'Catatan: Cabang ini sedang menggunakan Input Kejuaraan Langsung. Reset Input Kejuaraan jika ingin menggunakan peringkat otomatis dari tabel pengukuran ini.'
                  : 'Pemenang dihitung otomatis dari pengukuran di bawah ini, atau tetapkan langsung lewat tab Input Kejuaraan Langsung.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSaveScores(branch.id, selectedCategory, { resetBranch: true })}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 border border-slate-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Catatan Lapangan
            </button>
          </div>

          {eligibleParticipants.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Belum ada peserta terdaftar untuk cabang {branch.name} kategori {selectedCategory}.
            </div>
          ) : branch.scoringMode === 'time_asc' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">No. BIB</th>
                    <th className="py-2.5 px-3">Nama Atlet &amp; Lembaga MI</th>
                    <th className="py-2.5 px-3 w-24">Seri (Heat)</th>
                    <th className="py-2.5 px-3 w-24">Lintasan</th>
                    <th className="py-2.5 px-3 w-36">Catatan Waktu (dtk)</th>
                    <th className="py-2.5 pl-3 text-right">Status Juara</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {eligibleParticipants.map((p) => {
                    const entry = getOrInitScore(p.id);
                    const win = winnerByParticipantId.get(p.id);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono-num text-xs font-semibold">
                          {p.bibNumber}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-slate-900">{p.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {madrasahMap.get(p.madrasahId)?.name}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            value={entry.heatNumber ?? 1}
                            onChange={(e) =>
                              updateScore(p.id, (prev) => ({
                                ...prev,
                                heatNumber: Number(e.target.value || 1),
                              }))
                            }
                            className="w-16 px-2 py-1.5 border border-slate-300 rounded font-mono-num text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={1}
                            max={8}
                            value={entry.laneNumber ?? 1}
                            onChange={(e) =>
                              updateScore(p.id, (prev) => ({
                                ...prev,
                                laneNumber: Number(e.target.value || 1),
                              }))
                            }
                            className="w-16 px-2 py-1.5 border border-slate-300 rounded font-mono-num text-xs"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            placeholder="0.00"
                            value={entry.timeSeconds ?? ''}
                            onChange={(e) =>
                              updateScore(p.id, (prev) => ({
                                ...prev,
                                timeSeconds: Number(e.target.value || 0),
                              }))
                            }
                            className="w-28 px-2.5 py-1.5 border border-slate-300 rounded font-mono-num text-sm"
                          />
                        </td>
                        <td className="py-2.5 pl-3 text-right text-xs font-bold">
                          {win ? (
                            <span className="text-emerald-700">{win.rankLabel}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : branch.scoringMode === 'distance_desc' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">No. BIB</th>
                    <th className="py-2.5 px-3">Nama Atlet &amp; Lembaga MI</th>
                    <th className="py-2.5 px-1.5 text-center">Penyisihan 1-3 (m)</th>
                    <th className="py-2.5 px-1.5 text-center">Final 1-3 (m)</th>
                    <th className="py-2.5 px-3 text-right">Terbaik</th>
                    <th className="py-2.5 pl-3 text-right">Juara</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {eligibleParticipants.map((p) => {
                    const entry = getOrInitScore(p.id);
                    const attempts = entry.attempts ?? [0, 0, 0, 0, 0, 0];
                    const best = computeBestAttempt(attempts);
                    const win = winnerByParticipantId.get(p.id);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono-num font-semibold">{p.bibNumber}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-medium text-sm text-slate-900">{p.fullName}</div>
                          <div className="text-slate-500">
                            {madrasahMap.get(p.madrasahId)?.name}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5">
                          <div className="flex items-center justify-center gap-1">
                            {[0, 1, 2].map((i) => (
                              <input
                                key={i}
                                type="number"
                                step="0.01"
                                min={0}
                                value={attempts[i] || ''}
                                placeholder="0.0"
                                onChange={(e) => handleAttemptChange(p.id, i, e.target.value)}
                                className="w-14 px-1.5 py-1 border border-slate-300 rounded text-center font-mono-num"
                              />
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5">
                          <div className="flex items-center justify-center gap-1">
                            {[3, 4, 5].map((i) => (
                              <input
                                key={i}
                                type="number"
                                step="0.01"
                                min={0}
                                value={attempts[i] || ''}
                                placeholder="0.0"
                                onChange={(e) => handleAttemptChange(p.id, i, e.target.value)}
                                className="w-14 px-1.5 py-1 border border-emerald-200 rounded text-center font-mono-num"
                              />
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num font-bold text-sm text-slate-900">
                          {best > 0 ? `${best.toFixed(2)} m` : '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-bold">
                          {win ? (
                            <span className="text-emerald-700">{win.rankLabel}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Input Nilai 2 Juri (Pencak Silat & Cabang Seni) */
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th rowSpan={2} className="py-2 pr-2 w-14">
                      Undian
                    </th>
                    <th rowSpan={2} className="py-2 px-2 min-w-[180px]">
                      Peserta &amp; Lembaga MI
                    </th>
                    <th
                      colSpan={branch.criteria.length}
                      className="py-1.5 px-2 text-center bg-amber-50 border-x border-slate-200 text-amber-900"
                    >
                      Penilaian Juri I
                    </th>
                    <th
                      colSpan={branch.criteria.length}
                      className="py-1.5 px-2 text-center bg-sky-50 border-r border-slate-200 text-sky-900"
                    >
                      Penilaian Juri II
                    </th>
                    {branch.id === 'pencak_silat' && (
                      <th rowSpan={2} className="py-2 px-2 text-center w-28">
                        Hukuman &amp; Waktu (dtk)
                      </th>
                    )}
                    <th rowSpan={2} className="py-2 px-2 text-right w-24">
                      Total Akhir
                    </th>
                    <th rowSpan={2} className="py-2 pl-2 text-right w-28">
                      Juara
                    </th>
                  </tr>
                  <tr className="border-b border-slate-200 text-[10px] font-medium text-slate-500">
                    {branch.criteria.map((c) => (
                      <th
                        key={`ps1-${c.id}`}
                        className="py-1.5 px-1.5 text-center bg-amber-50/50 border-l border-slate-200"
                      >
                        {c.label}
                      </th>
                    ))}
                    {branch.criteria.map((c) => (
                      <th
                        key={`ps2-${c.id}`}
                        className="py-1.5 px-1.5 text-center bg-sky-50/50 border-l border-slate-200"
                      >
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {eligibleParticipants.map((p, idx) => {
                    const entry = getOrInitScore(p.id);
                    const totals = computeCriteriaTotals(branch, entry);
                    const win = winnerByParticipantId.get(p.id);
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-2 font-mono-num font-bold text-slate-700">
                          {p.drawNumber ? String(p.drawNumber).padStart(2, '0') : idx + 1}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="font-semibold text-slate-900">{p.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {madrasahMap.get(p.madrasahId)?.name}
                          </div>
                        </td>
                        {branch.criteria.map((c) => (
                          <td
                            key={`pin1-${p.id}-${c.id}`}
                            className="py-2 px-1 text-center border-l border-slate-100"
                          >
                            <input
                              type="number"
                              min={c.min}
                              max={c.max}
                              value={entry.jury1[c.id] ?? ''}
                              placeholder="0"
                              onChange={(e) =>
                                handleCriterionChange(p.id, 'jury1', c.id, e.target.value)
                              }
                              className="w-14 px-1.5 py-1.5 border border-slate-300 rounded text-center font-mono-num"
                            />
                          </td>
                        ))}
                        {branch.criteria.map((c) => (
                          <td
                            key={`pin2-${p.id}-${c.id}`}
                            className="py-2 px-1 text-center border-l border-slate-100"
                          >
                            <input
                              type="number"
                              min={c.min}
                              max={c.max}
                              value={entry.jury2[c.id] ?? ''}
                              placeholder="0"
                              onChange={(e) =>
                                handleCriterionChange(p.id, 'jury2', c.id, e.target.value)
                              }
                              className="w-14 px-1.5 py-1.5 border border-slate-300 rounded text-center font-mono-num"
                            />
                          </td>
                        ))}
                        {branch.id === 'pencak_silat' && (
                          <td className="py-2 px-1.5 text-center border-l border-slate-100">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                min={0}
                                title="Pengurangan Nilai Hukuman"
                                placeholder="Huk"
                                value={entry.penaltyJury1 ?? ''}
                                onChange={(e) =>
                                  updateScore(p.id, (prev) => ({
                                    ...prev,
                                    penaltyJury1: Number(e.target.value || 0),
                                  }))
                                }
                                className="w-12 px-1 py-1 border border-red-200 rounded text-center font-mono-num text-red-700"
                              />
                              <input
                                type="number"
                                min={0}
                                title="Waktu Tampil (detik, target 180)"
                                placeholder="180s"
                                value={entry.performanceSeconds ?? ''}
                                onChange={(e) =>
                                  updateScore(p.id, (prev) => ({
                                    ...prev,
                                    performanceSeconds: Number(e.target.value || 180),
                                  }))
                                }
                                className="w-12 px-1 py-1 border border-slate-300 rounded text-center font-mono-num"
                              />
                            </div>
                          </td>
                        )}
                        <td className="py-2.5 px-2 text-right font-mono-num font-bold text-slate-900 text-sm">
                          {totals.grandTotal}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-semibold">
                          {win ? (
                            <span className="text-emerald-700">{win.rankLabel}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Active Winners Summary */}
      {winners.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-700" />
              <h3 className="text-base font-bold text-slate-900">
                Hasil Kejuaraan Aktif — {branch.name} (
                {selectedCategory === 'putra' ? 'Putra' : 'Putri'})
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Sumber: {savedChampionship ? 'Input Kejuaraan Langsung' : 'Otomatis Pertandingan / Pengukuran'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {winners.map((w) => (
              <div
                key={w.participant.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70"
              >
                <div className="text-xs font-bold text-emerald-800">{w.rankLabel}</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                  {w.participant.fullName}
                </div>
                <div className="text-xs text-slate-600 truncate">{w.madrasahName}</div>
                <div className="text-[11px] font-mono-num text-slate-500 mt-1">
                  {w.scoreDisplay}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal Tambah Partai Manual */}
      {showAddMatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Tambah Partai Pertandingan</h3>
            <form onSubmit={handleAddManualMatch} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Babak</label>
                <select
                  value={manualRound}
                  onChange={(e) => setManualRound(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="Penyisihan">Penyisihan</option>
                  <option value="Perempat Final">Perempat Final</option>
                  <option value="Semifinal">Semifinal</option>
                  <option value="Final">Final</option>
                  <option value="Perebutan Juara 3">Perebutan Juara 3</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((r) => (
                    <option key={r} value={`Babak ${r}`}>
                      Babak {r} (Swiss)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Peserta / Tim A</label>
                <select
                  value={manualAId}
                  onChange={(e) => setManualAId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {eligibleParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({madrasahMap.get(p.madrasahId)?.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Peserta / Tim B</label>
                <select
                  value={manualBId}
                  onChange={(e) => setManualBId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {eligibleParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({madrasahMap.get(p.madrasahId)?.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lapangan / Meja</label>
                <input
                  type="text"
                  value={manualCourt}
                  onChange={(e) => setManualCourt(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMatch(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 text-white rounded-lg font-medium cursor-pointer"
                >
                  Simpan Partai
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
