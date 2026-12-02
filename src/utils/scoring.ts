import { COMPETITION_BRANCHES, PORSENI_EVENT_INFO, getBranchById } from '../data/juknis.ts';
import type {
  BranchChampionshipEntry,
  CategoryGender,
  CompetitionBranch,
  CriteriaScoreEntry,
  Madrasah,
  MatchRecord,
  Participant,
} from '../types.ts';

export interface EligibilityCheck {
  valid: boolean;
  reasons: string[];
}

export function validateParticipantEligibility(
  birthDate: string,
  grade: number
): EligibilityCheck {
  const reasons: string[] = [];
  if (!Number.isInteger(grade) || grade > PORSENI_EVENT_INFO.maxGradeAllowed || grade < 1) {
    reasons.push(`Kelas harus 1–${PORSENI_EVENT_INFO.maxGradeAllowed} (maksimal Kelas 5 TA 2026/2027)`);
  }
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    reasons.push('Tanggal lahir wajib diisi dengan format valid');
  } else if (birthDate < PORSENI_EVENT_INFO.maxBirthDateAllowed) {
    reasons.push('Usia melebihi batas maksimal 13 tahun per 1 Juli 2027 (kelahiran minimal 1 Juli 2014)');
  } else if (birthDate > '2022-07-01') {
    reasons.push('Tanggal lahir tidak sesuai jenjang usia siswa MI');
  }
  return {
    valid: reasons.length === 0,
    reasons,
  };
}

export function validateJuknisEntry(input: {
  branchId: string;
  category: CategoryGender;
  fullName: string;
  nisn?: string;
  birthPlace?: string;
  birthDate: string;
  grade: number;
  teamMembers?: string[];
}): EligibilityCheck {
  const reasons: string[] = [];
  const branch = getBranchById(input.branchId);
  if (!branch) {
    return { valid: false, reasons: ['Cabang lomba tidak ditemukan dalam Juknis'] };
  }
  if (!branch.categories.includes(input.category)) {
    reasons.push(`Cabang ${branch.shortName} hanya membuka kategori ${branch.categories.join('/')}`);
  }
  if (!input.fullName || input.fullName.trim().length < 2) {
    reasons.push(branch.type === 'beregu' ? 'Nama regu wajib diisi' : 'Nama lengkap peserta wajib diisi');
  }

  const base = validateParticipantEligibility(input.birthDate, Number(input.grade));
  reasons.push(...base.reasons);

  const cleanNisn = (input.nisn ?? '').trim();
  if (branch.type === 'perorangan') {
    if (!cleanNisn || cleanNisn === '-') {
      reasons.push('NISN wajib diisi sesuai persyaratan Juknis');
    } else if (!/^\d{8,12}$/.test(cleanNisn)) {
      reasons.push('NISN harus berupa 8–12 digit angka');
    }
  } else if (cleanNisn && cleanNisn !== '-' && !/^\d{8,12}$/.test(cleanNisn)) {
    reasons.push('NISN perwakilan regu harus berupa 8–12 digit angka');
  }

  if (branch.type === 'beregu' && branch.teamSize && input.teamMembers) {
    if (input.teamMembers.length > branch.teamSize) {
      reasons.push(`Anggota regu ${branch.shortName} maksimal ${branch.teamSize} pemain sesuai Juknis`);
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

export interface RankedWinner {
  rank: number; // 1, 2, 3, 4(Harapan I), 5(Harapan II), 6(Harapan III)
  rankLabel: string; // 'Juara I', 'Juara II', 'Juara III', 'Juara III Bersama', 'Harapan I', etc.
  medalType: 'gold' | 'silver' | 'bronze' | 'harapan';
  participant: Participant;
  madrasahName: string;
  scoreDisplay: string;
  numericValue: number;
  aspectTotals?: Record<string, number>;
  jury1Total?: number;
  jury2Total?: number;
  penaltyTotal?: number;
}

export interface SwissStandingRow {
  participant: Participant;
  madrasahName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  buchholz: number;
}

export function computeBestAttempt(attempts?: number[]): number {
  if (!attempts || attempts.length === 0) return 0;
  return Math.max(...attempts.map((a) => (Number.isFinite(a) ? a : 0)));
}

export function computeCriteriaTotals(
  branch: CompetitionBranch,
  entry: CriteriaScoreEntry | undefined
) {
  const aspectTotals: Record<string, number> = {};
  let jury1Total = 0;
  let jury2Total = 0;

  for (const c of branch.criteria) {
    const v1 = Number(entry?.jury1?.[c.id] ?? 0);
    const v2 = Number(entry?.jury2?.[c.id] ?? 0);
    const sum = v1 + v2;
    aspectTotals[c.id] = sum;
    jury1Total += v1;
    jury2Total += v2;
  }

  const penaltyTotal =
    Number(entry?.penaltyJury1 ?? 0) + Number(entry?.penaltyJury2 ?? 0);
  const grandTotal = jury1Total + jury2Total - penaltyTotal;

  return {
    aspectTotals,
    jury1Total,
    jury2Total,
    penaltyTotal,
    grandTotal,
  };
}

export function getRankLabelAndMedal(
  rank: number,
  branch: CompetitionBranch
): { rankLabel: string; medalType: 'gold' | 'silver' | 'bronze' | 'harapan' } {
  if (rank === 1) return { rankLabel: 'Juara I', medalType: 'gold' };
  if (rank === 2) return { rankLabel: 'Juara II', medalType: 'silver' };
  if (rank === 3) {
    return {
      rankLabel: branch.sharedThirdPlace ? 'Juara III Bersama' : 'Juara III',
      medalType: 'bronze',
    };
  }
  if (rank === 4) return { rankLabel: 'Harapan I', medalType: 'harapan' };
  if (rank === 5) return { rankLabel: 'Harapan II', medalType: 'harapan' };
  return { rankLabel: 'Harapan III', medalType: 'harapan' };
}

export function computeChessStandings(
  participants: Participant[],
  madrasahMap: Map<string, Madrasah>,
  matches: MatchRecord[],
  branchId: string,
  category: CategoryGender
): SwissStandingRow[] {
  const pool = participants.filter(
    (p) => p.branchId === branchId && p.category === category && p.status !== 'diskualifikasi'
  );
  const branchMatches = matches.filter(
    (m) => m.branchId === branchId && m.category === category && m.status === 'selesai'
  );

  const stats = new Map<
    string,
    { played: number; wins: number; draws: number; losses: number; points: number; opponents: string[] }
  >();

  for (const p of pool) {
    stats.set(p.id, { played: 0, wins: 0, draws: 0, losses: 0, points: 0, opponents: [] });
  }

  for (const m of branchMatches) {
    if (!m.participantAId || !m.participantBId) continue;
    const stA = stats.get(m.participantAId);
    const stB = stats.get(m.participantBId);
    if (!stA || !stB) continue;

    stA.played += 1;
    stB.played += 1;
    stA.opponents.push(m.participantBId);
    stB.opponents.push(m.participantAId);

    if (m.isDraw) {
      stA.draws += 1;
      stB.draws += 1;
      stA.points += 0.5;
      stB.points += 0.5;
    } else if (m.winnerId === m.participantAId) {
      stA.wins += 1;
      stB.losses += 1;
      stA.points += 1;
    } else if (m.winnerId === m.participantBId) {
      stB.wins += 1;
      stA.losses += 1;
      stB.points += 1;
    }
  }

  const rows: SwissStandingRow[] = pool.map((p) => {
    const st = stats.get(p.id)!;
    const buchholz = st.opponents.reduce((acc, oppId) => acc + (stats.get(oppId)?.points ?? 0), 0);
    return {
      participant: p,
      madrasahName: madrasahMap.get(p.madrasahId)?.name ?? '-',
      played: st.played,
      wins: st.wins,
      draws: st.draws,
      losses: st.losses,
      points: st.points,
      buchholz,
    };
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.participant.fullName.localeCompare(b.participant.fullName);
  });

  return rows;
}

export function computeBranchCategoryWinners(
  branch: CompetitionBranch,
  category: CategoryGender,
  participants: Participant[],
  madrasahs: Madrasah[],
  scores: Record<string, CriteriaScoreEntry>,
  matches: MatchRecord[],
  championships?: Record<string, BranchChampionshipEntry>
): RankedWinner[] {
  const madrasahMap = new Map(madrasahs.map((m) => [m.id, m]));
  const eligible = participants.filter(
    (p) => p.branchId === branch.id && p.category === category && p.status !== 'diskualifikasi'
  );
  if (eligible.length === 0) return [];

  const directEntry = championships?.[`${branch.id}:${category}`];
  if (directEntry) {
    const eligibleMap = new Map(eligible.map((p) => [p.id, p]));
    const slotsToCheck: Array<{
      slot?: { participantId: string; scoreNote?: string };
      rank: number;
    }> = [
      { slot: directEntry.juara1, rank: 1 },
      { slot: directEntry.juara2, rank: 2 },
      { slot: directEntry.juara3, rank: 3 },
      ...(branch.sharedThirdPlace ? [{ slot: directEntry.juara3b, rank: 3 }] : []),
      ...(branch.hasHarapan
        ? [
            { slot: directEntry.harapan1, rank: 4 },
            { slot: directEntry.harapan2, rank: 5 },
            { slot: directEntry.harapan3, rank: 6 },
          ]
        : []),
    ];

    const directWinners: RankedWinner[] = [];
    const seenIds = new Set<string>();
    for (const item of slotsToCheck) {
      const pid = item.slot?.participantId?.trim();
      if (!pid || seenIds.has(pid)) continue;
      const participant = eligibleMap.get(pid);
      if (!participant) continue;
      seenIds.add(pid);
      const { rankLabel, medalType } = getRankLabelAndMedal(item.rank, branch);
      directWinners.push({
        rank: item.rank,
        rankLabel,
        medalType,
        participant,
        madrasahName: madrasahMap.get(participant.madrasahId)?.name ?? '-',
        scoreDisplay: item.slot?.scoreNote?.trim() || rankLabel,
        numericValue: item.rank,
      });
    }
    if (directWinners.length > 0) {
      return directWinners;
    }
  }

  if (branch.scoringMode === 'criteria_2_jury') {
    const scored = eligible
      .map((p) => {
        const entry = scores[p.id];
        const calc = computeCriteriaTotals(branch, entry);
        return {
          participant: p,
          entry,
          ...calc,
        };
      })
      .filter((item) => !item.entry?.disqualified && item.grandTotal > 0);

    scored.sort((a, b) => {
      if (b.grandTotal !== a.grandTotal) return b.grandTotal - a.grandTotal;
      for (const critId of branch.tieBreakerCriteriaIds) {
        const diff = (b.aspectTotals[critId] ?? 0) - (a.aspectTotals[critId] ?? 0);
        if (diff !== 0) return diff;
      }
      if (branch.id === 'pencak_silat') {
        const devA = Math.abs((a.entry?.performanceSeconds ?? 180) - 180);
        const devB = Math.abs((b.entry?.performanceSeconds ?? 180) - 180);
        if (devA !== devB) return devA - devB;
        if (a.penaltyTotal !== b.penaltyTotal) return a.penaltyTotal - b.penaltyTotal;
      }
      return (a.participant.drawNumber ?? 999) - (b.participant.drawNumber ?? 999);
    });

    const maxRank = branch.hasHarapan ? 6 : 3;
    return scored.slice(0, maxRank).map((item, idx) => {
      const rank = idx + 1;
      const { rankLabel, medalType } = getRankLabelAndMedal(rank, branch);
      return {
        rank,
        rankLabel,
        medalType,
        participant: item.participant,
        madrasahName: madrasahMap.get(item.participant.madrasahId)?.name ?? '-',
        scoreDisplay: `${item.grandTotal}`,
        numericValue: item.grandTotal,
        aspectTotals: item.aspectTotals,
        jury1Total: item.jury1Total,
        jury2Total: item.jury2Total,
        penaltyTotal: item.penaltyTotal,
      };
    });
  }

  if (branch.scoringMode === 'time_asc') {
    const timed = eligible
      .map((p) => ({
        participant: p,
        entry: scores[p.id],
        timeSeconds: scores[p.id]?.timeSeconds ?? 0,
      }))
      .filter((item) => !item.entry?.disqualified && item.timeSeconds > 0);

    timed.sort((a, b) => a.timeSeconds - b.timeSeconds);

    return timed.slice(0, 3).map((item, idx) => {
      const rank = idx + 1;
      const { rankLabel, medalType } = getRankLabelAndMedal(rank, branch);
      return {
        rank,
        rankLabel,
        medalType,
        participant: item.participant,
        madrasahName: madrasahMap.get(item.participant.madrasahId)?.name ?? '-',
        scoreDisplay: `${item.timeSeconds.toFixed(2)} dtk`,
        numericValue: item.timeSeconds,
      };
    });
  }

  if (branch.scoringMode === 'distance_desc') {
    const measured = eligible
      .map((p) => {
        const entry = scores[p.id];
        const best = computeBestAttempt(entry?.attempts);
        return { participant: p, entry, best };
      })
      .filter((item) => !item.entry?.disqualified && item.best > 0);

    measured.sort((a, b) => b.best - a.best);

    return measured.slice(0, 3).map((item, idx) => {
      const rank = idx + 1;
      const { rankLabel, medalType } = getRankLabelAndMedal(rank, branch);
      return {
        rank,
        rankLabel,
        medalType,
        participant: item.participant,
        madrasahName: madrasahMap.get(item.participant.madrasahId)?.name ?? '-',
        scoreDisplay: `${item.best.toFixed(2)} m`,
        numericValue: item.best,
      };
    });
  }

  if (branch.scoringMode === 'swiss_chess') {
    const standings = computeChessStandings(participants, madrasahMap, matches, branch.id, category)
      .filter((row) => row.played > 0);

    return standings.slice(0, 3).map((row, idx) => {
      const rank = idx + 1;
      const { rankLabel, medalType } = getRankLabelAndMedal(rank, branch);
      return {
        rank,
        rankLabel,
        medalType,
        participant: row.participant,
        madrasahName: row.madrasahName,
        scoreDisplay: `${row.points} poin (BH ${row.buchholz})`,
        numericValue: row.points,
      };
    });
  }

  if (branch.scoringMode === 'bracket_knockout') {
    const branchMatches = matches.filter(
      (m) => m.branchId === branch.id && m.category === category && m.status === 'selesai'
    );
    const participantMap = new Map(eligible.map((p) => [p.id, p]));
    const winners: RankedWinner[] = [];

    const finalMatch = branchMatches.find((m) => m.round.toLowerCase() === 'final');
    if (finalMatch && finalMatch.winnerId) {
      const champ = participantMap.get(finalMatch.winnerId);
      const runnerUpId =
        finalMatch.participantAId === finalMatch.winnerId
          ? finalMatch.participantBId
          : finalMatch.participantAId;
      const runnerUp = runnerUpId ? participantMap.get(runnerUpId) : undefined;

      if (champ) {
        winners.push({
          rank: 1,
          rankLabel: 'Juara I',
          medalType: 'gold',
          participant: champ,
          madrasahName: madrasahMap.get(champ.madrasahId)?.name ?? '-',
          scoreDisplay: formatMatchScore(finalMatch),
          numericValue: 1,
        });
      }
      if (runnerUp) {
        winners.push({
          rank: 2,
          rankLabel: 'Juara II',
          medalType: 'silver',
          participant: runnerUp,
          madrasahName: madrasahMap.get(runnerUp.madrasahId)?.name ?? '-',
          scoreDisplay: formatMatchScore(finalMatch),
          numericValue: 2,
        });
      }
    }

    const semiFinals = branchMatches.filter((m) => m.round.toLowerCase() === 'semifinal');
    const thirdPlaceMatch = branchMatches.find(
      (m) => m.round.toLowerCase() === 'perebutan juara 3'
    );

    if (branch.sharedThirdPlace && semiFinals.length > 0) {
      for (const sf of semiFinals) {
        if (!sf.winnerId) continue;
        const loserId = sf.participantAId === sf.winnerId ? sf.participantBId : sf.participantAId;
        const loser = loserId ? participantMap.get(loserId) : undefined;
        if (loser && !winners.some((w) => w.participant.id === loser.id)) {
          winners.push({
            rank: 3,
            rankLabel: 'Juara III Bersama',
            medalType: 'bronze',
            participant: loser,
            madrasahName: madrasahMap.get(loser.madrasahId)?.name ?? '-',
            scoreDisplay: `Semifinalis (${formatMatchScore(sf)})`,
            numericValue: 3,
          });
        }
      }
    } else if (thirdPlaceMatch && thirdPlaceMatch.winnerId) {
      const third = participantMap.get(thirdPlaceMatch.winnerId);
      if (third) {
        winners.push({
          rank: 3,
          rankLabel: 'Juara III',
          medalType: 'bronze',
          participant: third,
          madrasahName: madrasahMap.get(third.madrasahId)?.name ?? '-',
          scoreDisplay: formatMatchScore(thirdPlaceMatch),
          numericValue: 3,
        });
      }
    }

    return winners;
  }

  return [];
}

export function formatMatchScore(m: MatchRecord): string {
  if (m.isWO) {
    return `WO (${m.scoreA} - ${m.scoreB})`;
  }
  if (m.setScores && m.setScores.length > 0) {
    const setsStr = m.setScores.map((s) => `${s.a}-${s.b}`).join(', ');
    return `${m.scoreA} - ${m.scoreB} (${setsStr})`;
  }
  if (m.penaltyA > 0 || m.penaltyB > 0) {
    return `${m.scoreA} - ${m.scoreB} (Pen ${m.penaltyA}-${m.penaltyB})`;
  }
  return `${m.scoreA} - ${m.scoreB}`;
}

export interface GeneralStandingRow {
  rank: number;
  madrasah: Madrasah;
  gold: number;
  silver: number;
  bronze: number;
  harapan: number;
  totalMedals: number;
  totalPoints: number;
  sportPoints: number;
  artPoints: number;
  participantCount: number;
}

export interface AllBranchWinnerItem {
  branch: CompetitionBranch;
  category: CategoryGender;
  winners: RankedWinner[];
}

export function computeAllResultsAndStandings(
  madrasahs: Madrasah[],
  participants: Participant[],
  scores: Record<string, CriteriaScoreEntry>,
  matches: MatchRecord[],
  championships?: Record<string, BranchChampionshipEntry>
): {
  branchResults: AllBranchWinnerItem[];
  standings: GeneralStandingRow[];
} {
  const branchResults: AllBranchWinnerItem[] = [];
  const tally = new Map<
    string,
    {
      gold: number;
      silver: number;
      bronze: number;
      harapan: number;
      sportPoints: number;
      artPoints: number;
    }
  >();

  for (const m of madrasahs) {
    tally.set(m.id, {
      gold: 0,
      silver: 0,
      bronze: 0,
      harapan: 0,
      sportPoints: 0,
      artPoints: 0,
    });
  }

  for (const branch of COMPETITION_BRANCHES) {
    for (const category of branch.categories) {
      const winners = computeBranchCategoryWinners(
        branch,
        category,
        participants,
        madrasahs,
        scores,
        matches,
        championships
      );
      branchResults.push({ branch, category, winners });

      for (const w of winners) {
        const row = tally.get(w.participant.madrasahId);
        if (!row) continue;
        let pts = 0;
        if (w.medalType === 'gold') {
          row.gold += 1;
          pts = PORSENI_EVENT_INFO.points.gold;
        } else if (w.medalType === 'silver') {
          row.silver += 1;
          pts = PORSENI_EVENT_INFO.points.silver;
        } else if (w.medalType === 'bronze') {
          row.bronze += 1;
          pts = PORSENI_EVENT_INFO.points.bronze;
        } else {
          row.harapan += 1;
        }
        if (branch.field === 'olahraga') {
          row.sportPoints += pts;
        } else {
          row.artPoints += pts;
        }
      }
    }
  }

  if (participants.length === 0) {
    return { branchResults, standings: [] };
  }

  const participantCountByMi = new Map<string, number>();
  for (const p of participants) {
    if (p.status !== 'diskualifikasi') {
      participantCountByMi.set(p.madrasahId, (participantCountByMi.get(p.madrasahId) ?? 0) + 1);
    }
  }

  const standings: GeneralStandingRow[] = madrasahs.map((m) => {
    const t = tally.get(m.id)!;
    const totalPoints =
      t.gold * PORSENI_EVENT_INFO.points.gold +
      t.silver * PORSENI_EVENT_INFO.points.silver +
      t.bronze * PORSENI_EVENT_INFO.points.bronze;
    return {
      rank: 0,
      madrasah: m,
      gold: t.gold,
      silver: t.silver,
      bronze: t.bronze,
      harapan: t.harapan,
      totalMedals: t.gold + t.silver + t.bronze,
      totalPoints,
      sportPoints: t.sportPoints,
      artPoints: t.artPoints,
      participantCount: participantCountByMi.get(m.id) ?? 0,
    };
  });

  // BAB II F: Nilai tertinggi; jika sama, prioritas jumlah juara 1, juara 2, juara 3
  standings.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.gold !== a.gold) return b.gold - a.gold;
    if (b.silver !== a.silver) return b.silver - a.silver;
    if (b.bronze !== a.bronze) return b.bronze - a.bronze;
    return a.madrasah.name.localeCompare(b.madrasah.name);
  });

  standings.forEach((row, index) => {
    row.rank = index + 1;
  });

  return { branchResults, standings };
}

export function getParticipantWinBadges(
  participantId: string,
  branchResults: AllBranchWinnerItem[]
): RankedWinner[] {
  const hits: RankedWinner[] = [];
  for (const item of branchResults) {
    for (const w of item.winners) {
      if (w.participant.id === participantId) {
        hits.push(w);
      }
    }
  }
  return hits;
}
