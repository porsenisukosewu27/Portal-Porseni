import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  COMPETITION_BRANCHES,
  DEFAULT_BRANCH_ACCOUNT_PASSWORD,
  DEFAULT_CERTIFICATE_SETTINGS,
  DEFAULT_PARTICIPANT_CARD_SETTINGS,
  JADWAL_PORSENI,
  PORSENI_EVENT_INFO,
  getBranchAccountUsername,
  getBranchById,
  normalizeCertificateSettings,
} from './src/data/juknis.ts';
import { createInitialSeedDatabase } from './src/data/seed.ts';
import type {
  BeritaAcaraMeta,
  BranchChampionshipEntry,
  BranchScheduleConfig,
  CategoryGender,
  CertificateSettings,
  ChampionshipSlot,
  CriteriaScoreEntry,
  Madrasah,
  MatchRecord,
  Participant,
  ParticipantCardSettings,
  PorseniDatabase,
  SKConfig,
  ScheduleStageItem,
  UserAccount,
  UserRole,
} from './src/types.ts';
import {
  computeAllResultsAndStandings,
  validateJuknisEntry,
} from './src/utils/scoring.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDataDir(): string {
  if (process.env.DATA_DIR && process.env.DATA_DIR.trim() !== '') {
    return path.resolve(process.env.DATA_DIR.trim());
  }
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) {
    return path.join('/tmp', 'porseni-data');
  }
  return path.resolve(__dirname, 'data');
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, 'porseni-db.json');
const USERS_FILE = path.join(DATA_DIR, 'porseni-users.json');

// Optional external Redis/KV REST persistence (Vercel KV / Upstash Redis)
function getKvConfig(): { url: string; token: string } | null {
  const url =
    process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.REDIS_REST_API_URL?.trim() ||
    process.env.STORAGE_REST_API_URL?.trim() ||
    '';
  const token =
    process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.REDIS_REST_API_TOKEN?.trim() ||
    process.env.STORAGE_REST_API_TOKEN?.trim() ||
    '';
  if (!url || !token) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return { url: url.replace(/\/+$/, ''), token };
  } catch {
    return null;
  }
}

export function getStorageMode(): 'kv_rest' | 'tmp' | 'local_disk' {
  if (getKvConfig()) return 'kv_rest';
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) return 'tmp';
  return 'local_disk';
}

const KV_DB_KEY = 'porseni:sukosewu:2027:db';
const KV_USERS_KEY = 'porseni:sukosewu:2027:users';
const KV_REV_KEY = 'porseni:sukosewu:2027:rev';

interface KvRevisionState {
  dbRev: number;
  usersRev: number;
}

let kvHydrated = false;
let kvSyncPromise: Promise<void> | null = null;
let pendingKvSyncs: Promise<void>[] = [];
let localKvRev: KvRevisionState = { dbRev: 0, usersRev: 0 };
let lastRevCheckMs = 0;

function unwrapJsonValue<T>(raw: unknown): T | null {
  let current: unknown = raw;
  for (let depth = 0; depth < 3; depth++) {
    if (typeof current !== 'string') break;
    const trimmed = current.trim();
    if (!trimmed) return null;
    try {
      current = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  return (current ?? null) as T | null;
}

async function kvGetJson<T>(key: string): Promise<T | null> {
  const kv = getKvConfig();
  if (!kv) return null;
  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${kv.token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown };
    if (!data || data.result === null || data.result === undefined) return null;
    return unwrapJsonValue<T>(data.result);
  } catch {
    return null;
  }
}

async function kvSetJson(key: string, value: unknown): Promise<void> {
  const kv = getKvConfig();
  if (!kv) return;
  try {
    const res = await fetch(kv.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', key, JSON.stringify(value)]),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error(`KV SET ${key} gagal (${res.status}): ${detail}`);
    }
  } catch (err) {
    console.error(`Gagal sinkronisasi KV key ${key}:`, err);
  }
}

function queueKvSync(key: string, value: unknown): void {
  if (!getKvConfig()) return;
  pendingKvSyncs.push(kvSetJson(key, value));
}

async function flushKvWrites(): Promise<void> {
  if (pendingKvSyncs.length === 0) return;
  const batch = pendingKvSyncs;
  pendingKvSyncs = [];
  await Promise.all(batch);
}

function writeFileAtomic(filePath: string, content: string): void {
  ensureDataDir();
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmpPath, content, 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

async function hydrateStorageIfNeeded(forceCheck = false): Promise<void> {
  const kv = getKvConfig();
  if (!kv) {
    if (kvHydrated) return;
    const bootDb = ensureDb();
    ensurePermanentAdminAccount();
    syncLembagaAccountsFromMadrasahs(bootDb);
    syncBranchAccountsFromBranches();
    kvHydrated = true;
    return;
  }

  const now = Date.now();
  if (kvHydrated && !forceCheck && now - lastRevCheckMs < 350) {
    return;
  }

  if (!kvSyncPromise) {
    kvSyncPromise = (async () => {
      try {
        if (!kvHydrated) {
          const [remoteRev, remoteDb, remoteUsers] = await Promise.all([
            kvGetJson<KvRevisionState>(KV_REV_KEY),
            kvGetJson<PorseniDatabase>(KV_DB_KEY),
            kvGetJson<StoredUser[]>(KV_USERS_KEY),
          ]);
          ensureDataDir();
          if (remoteDb && Array.isArray(remoteDb.madrasahs)) {
            const normalizedDb: PorseniDatabase = {
              ...remoteDb,
              revision: Number(remoteDb.revision ?? remoteRev?.dbRev ?? 1),
            };
            writeFileAtomic(DB_FILE, JSON.stringify(normalizedDb, null, 2));
            localKvRev.dbRev = normalizedDb.revision ?? 1;
          }
          if (Array.isArray(remoteUsers)) {
            writeFileAtomic(USERS_FILE, JSON.stringify(remoteUsers, null, 2));
            localKvRev.usersRev = Number(remoteRev?.usersRev ?? 1);
          }

          const bootDb = ensureDb();
          localKvRev.dbRev = Math.max(localKvRev.dbRev, Number(bootDb.revision ?? 1));
          ensurePermanentAdminAccount();
          syncLembagaAccountsFromMadrasahs(bootDb);
          syncBranchAccountsFromBranches();

          if (!remoteDb && !remoteRev) {
            localKvRev = {
              dbRev: Math.max(1, Number(bootDb.revision ?? 1)),
              usersRev: Math.max(1, localKvRev.usersRev),
            };
            queueKvSync(KV_DB_KEY, bootDb);
            queueKvSync(KV_USERS_KEY, ensureUsers());
            queueKvSync(KV_REV_KEY, localKvRev);
          }
          await flushKvWrites();
          kvHydrated = true;
          lastRevCheckMs = Date.now();
          return;
        }

        const remoteRev = await kvGetJson<KvRevisionState>(KV_REV_KEY);
        lastRevCheckMs = Date.now();
        if (!remoteRev) return;

        const needDbPull =
          typeof remoteRev.dbRev === 'number' && remoteRev.dbRev > localKvRev.dbRev;
        const needUsersPull =
          typeof remoteRev.usersRev === 'number' && remoteRev.usersRev > localKvRev.usersRev;

        if (needDbPull || needUsersPull) {
          const [remoteDb, remoteUsers] = await Promise.all([
            needDbPull ? kvGetJson<PorseniDatabase>(KV_DB_KEY) : Promise.resolve(null),
            needUsersPull ? kvGetJson<StoredUser[]>(KV_USERS_KEY) : Promise.resolve(null),
          ]);
          if (remoteDb && Array.isArray(remoteDb.madrasahs)) {
            const normalizedDb: PorseniDatabase = {
              ...remoteDb,
              revision: Number(remoteDb.revision ?? remoteRev.dbRev),
            };
            writeFileAtomic(DB_FILE, JSON.stringify(normalizedDb, null, 2));
            localKvRev.dbRev = normalizedDb.revision ?? remoteRev.dbRev;
          }
          if (Array.isArray(remoteUsers)) {
            writeFileAtomic(USERS_FILE, JSON.stringify(remoteUsers, null, 2));
            localKvRev.usersRev = remoteRev.usersRev;
            ensurePermanentAdminAccount();
            await flushKvWrites();
          }
        }
      } finally {
        kvSyncPromise = null;
      }
    })();
  }
  await kvSyncPromise;
}

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const vercelAnchor = [
    process.env.VERCEL_PROJECT_ID,
    process.env.VERCEL_GIT_REPO_ID,
    process.env.KV_REST_API_TOKEN,
    process.env.UPSTASH_REDIS_REST_TOKEN,
    process.env.ADMIN_PASSCODE,
  ]
    .filter(Boolean)
    .join(':');
  if (vercelAnchor) {
    return crypto.createHash('sha256').update(`porseni-session:${vercelAnchor}`).digest('hex');
  }
  return RUNTIME_SESSION_SECRET;
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE ? process.env.ADMIN_PASSCODE.trim() : '';
}

interface StoredUser extends UserAccount {
  passwordHash: string;
}

interface TokenPayload {
  uid: string;
  username: string;
  role: UserRole;
  madrasahId?: string;
  branchId?: string;
  exp: number;
}

interface AuthenticatedRequest extends express.Request {
  user?: UserAccount;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function ensureDb(): PorseniDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialSeedDatabase();
    writeFileAtomic(DB_FILE, JSON.stringify(initial, null, 2));
    localKvRev.dbRev = initial.revision ?? 1;
    queueKvSync(KV_DB_KEY, initial);
    queueKvSync(KV_REV_KEY, localKvRev);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PorseniDatabase;
    const isLegacySampleDb =
      !Array.isArray(parsed.madrasahs) ||
      (parsed.madrasahs.some((m) => m.id === 'mi-islamiyah') &&
        !parsed.madrasahs.some((m) => Boolean(m.nsm)));
    if (isLegacySampleDb) {
      const upgraded = createInitialSeedDatabase();
      writeFileAtomic(DB_FILE, JSON.stringify(upgraded, null, 2));
      localKvRev.dbRev = upgraded.revision ?? 1;
      queueKvSync(KV_DB_KEY, upgraded);
      queueKvSync(KV_REV_KEY, localKvRev);
      return upgraded;
    }
    if (!Array.isArray(parsed.participants)) {
      parsed.participants = [];
    }
    if (typeof parsed.revision !== 'number' || parsed.revision < 1) {
      parsed.revision = Math.max(1, localKvRev.dbRev || 1);
    }
    parsed.certSettings = normalizeCertificateSettings(parsed.certSettings);
    if (!parsed.cardSettings) {
      parsed.cardSettings = DEFAULT_PARTICIPANT_CARD_SETTINGS;
    } else {
      parsed.cardSettings = {
        ...DEFAULT_PARTICIPANT_CARD_SETTINGS,
        ...parsed.cardSettings,
      };
    }
    if (!parsed.championships || typeof parsed.championships !== 'object') {
      parsed.championships = {};
    }
    if (!Array.isArray(parsed.scheduleItems) || parsed.scheduleItems.length === 0) {
      parsed.scheduleItems = JADWAL_PORSENI.map((item) => ({ ...item }));
    }
    if (!parsed.branchSchedules || typeof parsed.branchSchedules !== 'object') {
      parsed.branchSchedules = {};
    }
    return parsed;
  } catch {
    const fallback = createInitialSeedDatabase();
    writeFileAtomic(DB_FILE, JSON.stringify(fallback, null, 2));
    localKvRev.dbRev = fallback.revision ?? 1;
    queueKvSync(KV_DB_KEY, fallback);
    queueKvSync(KV_REV_KEY, localKvRev);
    return fallback;
  }
}

function saveDb(db: PorseniDatabase): void {
  const nextRevision = Math.max(Number(db.revision ?? 0), localKvRev.dbRev) + 1;
  db.revision = nextRevision;
  db.updatedAt = new Date().toISOString();
  writeFileAtomic(DB_FILE, JSON.stringify(db, null, 2));
  localKvRev = { ...localKvRev, dbRev: nextRevision };
  lastRevCheckMs = Date.now();
  queueKvSync(KV_DB_KEY, db);
  queueKvSync(KV_REV_KEY, localKvRev);
}

function ensureUsers(): StoredUser[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    writeFileAtomic(USERS_FILE, JSON.stringify([], null, 2));
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredUser[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]): void {
  writeFileAtomic(USERS_FILE, JSON.stringify(users, null, 2));
  localKvRev = { ...localKvRev, usersRev: localKvRev.usersRev + 1 };
  lastRevCheckMs = Date.now();
  queueKvSync(KV_USERS_KEY, users);
  queueKvSync(KV_REV_KEY, localKvRev);
}

const PERMANENT_ADMIN_USERNAME = 'iduhsyam';
const PERMANENT_ADMIN_DEFAULT_PASSWORD = 'iduhsyam123';

function ensurePermanentAdminAccount(): void {
  const rawUsers = ensureUsers();
  const targetPassword = PERMANENT_ADMIN_DEFAULT_PASSWORD;
  const existingPermanent =
    rawUsers.find((u) => u.id === 'usr-admin-permanent') ??
    rawUsers.find((u) => u.username === PERMANENT_ADMIN_USERNAME) ??
    rawUsers.find((u) => u.username === 'admin');

  const withoutLegacyAdmins = rawUsers.filter(
    (u) =>
      u.id !== 'usr-admin-permanent' &&
      u.username !== PERMANENT_ADMIN_USERNAME &&
      u.username !== 'admin'
  );
  const removedLegacyDuplicates = withoutLegacyAdmins.length !== rawUsers.length - (existingPermanent ? 1 : 0);

  if (!existingPermanent) {
    withoutLegacyAdmins.unshift({
      id: 'usr-admin-permanent',
      username: PERMANENT_ADMIN_USERNAME,
      fullName: 'Administrator Porseni',
      role: 'admin',
      status: 'active',
      passwordHash: hashPassword(targetPassword),
      createdAt: new Date().toISOString(),
    });
    saveUsers(withoutLegacyAdmins);
    return;
  }

  const needsRepair =
    removedLegacyDuplicates ||
    existingPermanent.id !== 'usr-admin-permanent' ||
    existingPermanent.username !== PERMANENT_ADMIN_USERNAME ||
    existingPermanent.role !== 'admin' ||
    existingPermanent.status !== 'active' ||
    !verifyPassword(targetPassword, existingPermanent.passwordHash);

  if (needsRepair) {
    withoutLegacyAdmins.unshift({
      ...existingPermanent,
      id: 'usr-admin-permanent',
      username: PERMANENT_ADMIN_USERNAME,
      role: 'admin',
      status: 'active',
      passwordHash: hashPassword(targetPassword),
    });
    saveUsers(withoutLegacyAdmins);
  }
}

function syncLembagaAccountsFromMadrasahs(db: PorseniDatabase): number {
  const users = ensureUsers();
  let createdCount = 0;

  for (const m of db.madrasahs) {
    const cleanNsm = (m.nsm ?? '').trim().toLowerCase();
    const cleanNpsn = (m.npsn ?? '').trim();
    if (!cleanNsm || !cleanNpsn) continue;

    const exists = users.some(
      (u) => u.username === cleanNsm || (u.role === 'lembaga' && u.madrasahId === m.id)
    );
    if (exists) continue;

    users.push({
      id: `usr-mi-${m.id}`,
      username: cleanNsm,
      fullName: `Operator ${m.name}`,
      role: 'lembaga',
      madrasahId: m.id,
      status: 'active',
      passwordHash: hashPassword(cleanNpsn),
      createdAt: new Date().toISOString(),
    });
    createdCount += 1;
  }

  if (createdCount > 0) {
    saveUsers(users);
  }
  return createdCount;
}

function syncBranchAccountsFromBranches(): number {
  const users = ensureUsers();
  let createdCount = 0;

  for (const branch of COMPETITION_BRANCHES) {
    const username = getBranchAccountUsername(branch.id).trim().toLowerCase();
    const exists = users.some(
      (u) => u.username === username || u.branchId === branch.id
    );
    if (exists) continue;

    users.push({
      id: `usr-br-${branch.id}`,
      username,
      fullName: `Koordinator ${branch.name}`,
      role: branch.field === 'seni' ? 'koordinator_seni' : 'koordinator_olahraga',
      branchId: branch.id,
      status: 'active',
      passwordHash: hashPassword(DEFAULT_BRANCH_ACCOUNT_PASSWORD),
      createdAt: new Date().toISOString(),
    });
    createdCount += 1;
  }

  if (createdCount > 0) {
    saveUsers(users);
  }
  return createdCount;
}

function sanitizeUser(u: StoredUser): UserAccount {
  const { passwordHash: _ignored, ...rest } = u;
  return rest;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

const VALID_ROLES: UserRole[] = [
  'admin',
  'panitia',
  'lembaga',
  'koordinator_seni',
  'koordinator_olahraga',
  'koordinator_bidang',
];

function isValidRole(role: unknown): role is UserRole {
  return typeof role === 'string' && VALID_ROLES.includes(role as UserRole);
}

function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
    return;
  }

  if (payload.uid === 'env-admin' && getEnvAdminPasscode() !== '') {
    req.user = {
      id: 'env-admin',
      username: PERMANENT_ADMIN_USERNAME,
      fullName: 'Administrator Utama',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    next();
    return;
  }

  const users = ensureUsers();
  const found = users.find((u) => u.id === payload.uid);
  if (!found || found.status !== 'active') {
    res.status(401).json({ error: 'Akun tidak aktif atau tidak ditemukan.' });
    return;
  }
  req.user = sanitizeUser(found);
  next();
}

function canScoreBranch(user: UserAccount, branchId: string): boolean {
  if (user.branchId) {
    return user.branchId === branchId;
  }
  const role = user.role;
  if (role === 'admin' || role === 'panitia' || role === 'koordinator_bidang') return true;
  const branch = getBranchById(branchId);
  if (!branch) return false;
  if (role === 'koordinator_seni') return branch.field === 'seni';
  if (role === 'koordinator_olahraga') return branch.field === 'olahraga';
  return false;
}

function buildSanitizedDbForUser(db: PorseniDatabase, user: UserAccount) {
  const computed = computeAllResultsAndStandings(
    db.madrasahs,
    db.participants,
    db.scores,
    db.matches,
    db.championships
  );

  if (
    user.branchId ||
    user.role === 'koordinator_seni' ||
    user.role === 'koordinator_olahraga'
  ) {
    const allowedField = user.role === 'koordinator_seni' ? 'seni' : 'olahraga';
    const isBranchAllowed = (branchId: string) => {
      if (user.branchId) return branchId === user.branchId;
      return getBranchById(branchId)?.field === allowedField;
    };

    const scopedParticipants = db.participants.filter((p) => isBranchAllowed(p.branchId));
    const scopedParticipantIds = new Set(scopedParticipants.map((p) => p.id));
    const scopedScores: Record<string, CriteriaScoreEntry> = {};
    for (const [pid, entry] of Object.entries(db.scores)) {
      if (scopedParticipantIds.has(pid) && isBranchAllowed(entry.branchId)) {
        scopedScores[pid] = entry;
      }
    }
    const scopedMatches = db.matches.filter((m) => isBranchAllowed(m.branchId));
    const scopedChampionships: Record<string, BranchChampionshipEntry> = {};
    for (const [k, v] of Object.entries(db.championships ?? {})) {
      if (isBranchAllowed(v.branchId)) {
        scopedChampionships[k] = v;
      }
    }
    const scopedBeritaAcara: Record<string, BeritaAcaraMeta> = {};
    for (const [k, v] of Object.entries(db.beritaAcara)) {
      if (isBranchAllowed(v.branchId)) {
        scopedBeritaAcara[k] = v;
      }
    }
    const scopedBranchSchedules: Record<string, BranchScheduleConfig> = {};
    for (const [k, v] of Object.entries(db.branchSchedules ?? {})) {
      if (isBranchAllowed(v.branchId)) {
        scopedBranchSchedules[k] = v;
      }
    }

    return {
      db: {
        ...db,
        participants: scopedParticipants,
        scores: scopedScores,
        matches: scopedMatches,
        championships: scopedChampionships,
        beritaAcara: scopedBeritaAcara,
        branchSchedules: scopedBranchSchedules,
      },
      standings: computed.standings,
      branchResults: computed.branchResults.filter((br) => isBranchAllowed(br.branch.id)),
      storageMode: getStorageMode(),
    };
  }

  if (user.role !== 'lembaga') {
    return {
      db,
      standings: computed.standings,
      branchResults: computed.branchResults,
      storageMode: getStorageMode(),
    };
  }

  const ownParticipants = db.participants.filter((p) => p.madrasahId === user.madrasahId);
  const ownScores: Record<string, CriteriaScoreEntry> = {};
  for (const p of ownParticipants) {
    if (db.scores[p.id]) ownScores[p.id] = db.scores[p.id];
  }

  const sanitizedBranchResults = computed.branchResults.map((br) => ({
    branch: br.branch,
    category: br.category,
    winners: br.winners.map((w) => ({
      ...w,
      participant:
        w.participant.madrasahId === user.madrasahId
          ? w.participant
          : {
              ...w.participant,
              nisn: '***',
              birthPlace: '***',
              birthDate: '2015-01-01',
              heightCm: 0,
              weightKg: 0,
            },
    })),
  }));

  const sanitizedMadrasahs = db.madrasahs.map((m) =>
    m.id === user.madrasahId ? m : { ...m, npsn: '***' }
  );

  return {
    db: {
      ...db,
      madrasahs: sanitizedMadrasahs,
      participants: ownParticipants,
      scores: ownScores,
      matches: [],
      championships: {},
    },
    standings: computed.standings,
    branchResults: sanitizedBranchResults,
    storageMode: getStorageMode(),
  };
}

interface WsClientEntry {
  ws: WebSocket;
  user: UserAccount;
  isAlive: boolean;
}

const wsClients = new Set<WsClientEntry>();

function resolveUserFromToken(token: string): UserAccount | null {
  const payload = verifyToken(token);
  if (!payload) return null;

  if (payload.uid === 'env-admin' && getEnvAdminPasscode() !== '') {
    return {
      id: 'env-admin',
      username: PERMANENT_ADMIN_USERNAME,
      fullName: 'Administrator Utama',
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString(),
    };
  }

  const users = ensureUsers();
  const found = users.find((u) => u.id === payload.uid);
  if (!found || found.status !== 'active') return null;
  return sanitizeUser(found);
}

function broadcastDbSync(db: PorseniDatabase, actorId?: string, actionLabel?: string): void {
  if (wsClients.size === 0) return;
  const users = ensureUsers();

  for (const client of Array.from(wsClients)) {
    if (client.ws.readyState !== WebSocket.OPEN) {
      wsClients.delete(client);
      continue;
    }

    let currentUser = client.user;
    if (currentUser.id !== 'env-admin') {
      const latest = users.find((u) => u.id === currentUser.id);
      if (!latest || latest.status !== 'active') {
        try {
          client.ws.close(4001, 'Akun dinonaktifkan');
        } catch {
          // ignore
        }
        wsClients.delete(client);
        continue;
      }
      currentUser = sanitizeUser(latest);
      client.user = currentUser;
    }

    try {
      const payload = buildSanitizedDbForUser(db, currentUser);
      client.ws.send(
        JSON.stringify({
          type: 'db:sync',
          actorId,
          actionLabel,
          ...payload,
        })
      );
    } catch {
      wsClients.delete(client);
    }
  }
}

function broadcastUsersSync(actorId?: string): void {
  if (wsClients.size === 0) return;
  for (const client of Array.from(wsClients)) {
    if (client.ws.readyState !== WebSocket.OPEN) {
      wsClients.delete(client);
      continue;
    }
    if (client.user.role !== 'admin') continue;
    try {
      client.ws.send(
        JSON.stringify({
          type: 'users:sync',
          actorId,
          revision: Date.now(),
        })
      );
    } catch {
      wsClients.delete(client);
    }
  }
}

async function commitDbUpdate(
  db: PorseniDatabase,
  actor?: UserAccount,
  actionLabel?: string
): Promise<void> {
  saveDb(db);
  await flushKvWrites();
  broadcastDbSync(db, actor?.id, actionLabel);
}

export function attachRealtimeWebSocket(server: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    let url: URL;
    try {
      url = new URL(request.url || '/', 'http://localhost');
    } catch {
      return;
    }
    if (url.pathname !== '/ws') return;

    const token = url.searchParams.get('token') ?? '';
    void hydrateStorageIfNeeded(false)
      .then(() => {
        const user = resolveUserFromToken(token);
        if (!user) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }
        wss.handleUpgrade(request, socket, head, (ws) => {
          const entry: WsClientEntry = { ws, user, isAlive: true };
          wsClients.add(entry);

          ws.on('pong', () => {
            entry.isAlive = true;
          });

          ws.on('close', () => {
            wsClients.delete(entry);
          });

          ws.on('error', () => {
            wsClients.delete(entry);
          });

          try {
            const db = ensureDb();
            ws.send(
              JSON.stringify({
                type: 'db:sync',
                actorId: undefined,
                ...buildSanitizedDbForUser(db, user),
              })
            );
          } catch {
            // ignore
          }
        });
      })
      .catch(() => {
        try {
          socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
          socket.destroy();
        } catch {
          // ignore
        }
      });
  });

  const heartbeat = setInterval(() => {
    for (const entry of Array.from(wsClients)) {
      if (!entry.isAlive) {
        try {
          entry.ws.terminate();
        } catch {
          // ignore
        }
        wsClients.delete(entry);
        continue;
      }
      entry.isAlive = false;
      try {
        entry.ws.ping();
      } catch {
        wsClients.delete(entry);
      }
    }
  }, 25000);

  heartbeat.unref?.();

  server.on('close', () => {
    clearInterval(heartbeat);
    wss.close();
  });

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return wss;
}

export function createApiApp(): express.Express {
  // Synchronously warm local storage on standalone Node boot
  if (!getKvConfig()) {
    const bootDb = ensureDb();
    ensurePermanentAdminAccount();
    syncLembagaAccountsFromMadrasahs(bootDb);
    syncBranchAccountsFromBranches();
  }

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Hydrate optional KV/Redis storage and check revision freshness for API requests
  app.use('/api', async (req, _res, next) => {
    try {
      const mustForce =
        req.method !== 'GET' ||
        req.path === '/db' ||
        req.path === '/db/revision' ||
        req.path === '/public/standings';
      await hydrateStorageIfNeeded(mustForce);
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: getStorageMode(),
    });
  });

  app.get('/api/auth/status', (_req, res) => {
    const db = ensureDb();
    const hasEnvPasscode = getEnvAdminPasscode() !== '';
    res.json({
      needsBootstrap: false,
      hasEnvPasscode,
      madrasahs: db.madrasahs.map((m) => ({ id: m.id, name: m.name, nsm: m.nsm })),
    });
  });

  app.post('/api/auth/bootstrap-admin', async (_req, res) => {
    res.status(403).json({
      error: 'Akun Admin permanen sudah aktif. Silakan langsung masuk menggunakan akun Admin.',
    });
  });

  app.post('/api/auth/register-lembaga', (_req, res) => {
    res.status(403).json({
      error:
        'Pendaftaran akun mandiri dinonaktifkan. Seluruh akun Lembaga MI sudah dibuatkan oleh Admin (Username NSM, Password NPSN).',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const cleanUser = (username ?? '').trim().toLowerCase();
    if (!cleanUser || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const users = ensureUsers();
    const found = users.find((u) => u.username === cleanUser);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ error: 'Username atau password salah.' });
      return;
    }
    if (found.status === 'pending') {
      res.status(403).json({
        error: 'Akun lembaga Anda masih menunggu persetujuan Admin Porseni.',
      });
      return;
    }
    if (found.status === 'suspended') {
      res.status(403).json({ error: 'Akun ini sedang dinonaktifkan oleh Admin.' });
      return;
    }

    const token = signToken({
      uid: found.id,
      username: found.username,
      role: found.role,
      madrasahId: found.madrasahId,
      branchId: found.branchId,
      exp: Date.now() + 12 * 3600 * 1000,
    });
    res.json({ token, user: sanitizeUser(found) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  app.get('/api/public/standings', (_req, res) => {
    const db = ensureDb();
    const { standings, branchResults } = computeAllResultsAndStandings(
      db.madrasahs,
      db.participants,
      db.scores,
      db.matches,
      db.championships
    );
    res.json({
      eventTitle: PORSENI_EVENT_INFO.title,
      executionWindow: PORSENI_EVENT_INFO.executionWindow,
      standings: standings.map((s) => ({
        rank: s.rank,
        madrasahId: s.madrasah.id,
        madrasahName: s.madrasah.name,
        gold: s.gold,
        silver: s.silver,
        bronze: s.bronze,
        harapan: s.harapan,
        totalMedals: s.totalMedals,
        totalPoints: s.totalPoints,
        sportPoints: s.sportPoints,
        artPoints: s.artPoints,
      })),
      completedCategories: branchResults.filter((b) => b.winners.length > 0).length,
      totalCategories: branchResults.length,
    });
  });

  // ===================== ADMIN USER MANAGEMENT =====================
  app.get('/api/users', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mengelola akun pengguna.' });
      return;
    }
    const users = ensureUsers().map(sanitizeUser);
    res.json({ users });
  });

  app.post('/api/users/sync-lembaga', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menyinkronkan akun Lembaga.' });
      return;
    }
    const db = ensureDb();
    const createdCount = syncLembagaAccountsFromMadrasahs(db);
    await flushKvWrites();
    if (createdCount > 0) broadcastUsersSync(req.user.id);
    const users = ensureUsers().map(sanitizeUser);
    res.json({ createdCount, users });
  });

  app.post('/api/users/sync-branches', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menyinkronkan akun Cabor & Casen.' });
      return;
    }
    const createdCount = syncBranchAccountsFromBranches();
    await flushKvWrites();
    if (createdCount > 0) broadcastUsersSync(req.user.id);
    const users = ensureUsers().map(sanitizeUser);
    res.json({ createdCount, users });
  });

  app.post('/api/users', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menambah akun pengguna.' });
      return;
    }
    const { username, fullName, role, madrasahId, branchId, password } = req.body as {
      username?: string;
      fullName?: string;
      role?: unknown;
      madrasahId?: string;
      branchId?: string;
      password?: string;
    };

    const cleanUser = (username ?? '').trim().toLowerCase();
    const cleanName = (fullName ?? '').trim();
    if (cleanUser.length < 3 || !/^[a-z0-9_.-]+$/.test(cleanUser)) {
      res.status(400).json({ error: 'Username minimal 3 karakter (huruf kecil/angka).' });
      return;
    }
    if (!cleanName) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    if (!isValidRole(role)) {
      res.status(400).json({ error: 'Role akun tidak valid.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const db = ensureDb();
    if (role === 'lembaga' && (!madrasahId || !db.madrasahs.some((m) => m.id === madrasahId))) {
      res.status(400).json({ error: 'Pilih lembaga MI yang valid untuk akun Lembaga.' });
      return;
    }

    const isCoordinatorRole =
      role === 'koordinator_seni' ||
      role === 'koordinator_olahraga' ||
      role === 'koordinator_bidang';
    let resolvedBranchId: string | undefined;
    if (isCoordinatorRole && branchId && branchId.trim() !== '') {
      const targetBranch = getBranchById(branchId.trim());
      if (!targetBranch) {
        res.status(400).json({ error: 'Cabang lomba (Cabor/Casen) tidak valid.' });
        return;
      }
      if (role === 'koordinator_seni' && targetBranch.field !== 'seni') {
        res.status(400).json({ error: 'Cabang yang dipilih bukan cabang Seni (Casen).' });
        return;
      }
      if (role === 'koordinator_olahraga' && targetBranch.field !== 'olahraga') {
        res.status(400).json({ error: 'Cabang yang dipilih bukan cabang Olahraga (Cabor).' });
        return;
      }
      resolvedBranchId = targetBranch.id;
    }

    const users = ensureUsers();
    if (users.some((u) => u.username === cleanUser)) {
      res.status(409).json({ error: 'Username sudah terdaftar.' });
      return;
    }

    const created: StoredUser = {
      id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username: cleanUser,
      fullName: cleanName,
      role,
      madrasahId: role === 'lembaga' ? madrasahId : undefined,
      branchId: resolvedBranchId,
      status: 'active',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    saveUsers([...users, created]);
    await flushKvWrites();
    broadcastUsersSync(req.user.id);
    res.status(201).json({ user: sanitizeUser(created) });
  });

  app.patch('/api/users/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mengubah akun pengguna.' });
      return;
    }
    const targetId = req.params.id;
    const { fullName, role, madrasahId, branchId, status, newPassword } = req.body as {
      fullName?: string;
      role?: unknown;
      madrasahId?: string;
      branchId?: string | null;
      status?: 'active' | 'pending' | 'suspended';
      newPassword?: string;
    };

    const users = ensureUsers();
    const idx = users.findIndex((u) => u.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    const current = users[idx];
    if (current.id === 'usr-admin-permanent' || current.username === PERMANENT_ADMIN_USERNAME) {
      if ((role && role !== 'admin') || (status && status !== 'active')) {
        res.status(400).json({
          error: 'Role dan status aktif akun admin permanen tidak dapat diubah.',
        });
        return;
      }
      if (newPassword && newPassword.trim() !== '') {
        res.status(400).json({
          error: 'Password akun admin permanen sudah dikunci oleh sistem.',
        });
        return;
      }
    }
    if (targetId === req.user.id && status && status !== 'active') {
      res.status(400).json({ error: 'Tidak dapat menonaktifkan akun Anda sendiri.' });
      return;
    }

    const nextRole = role !== undefined && isValidRole(role) ? role : current.role;
    const nextPasswordHash =
      newPassword && newPassword.trim().length >= 6
        ? hashPassword(newPassword.trim())
        : current.passwordHash;

    const isCoordinatorRole =
      nextRole === 'koordinator_seni' ||
      nextRole === 'koordinator_olahraga' ||
      nextRole === 'koordinator_bidang';

    let nextBranchId: string | undefined = isCoordinatorRole ? current.branchId : undefined;
    if (isCoordinatorRole && branchId !== undefined) {
      if (branchId === null || branchId.trim() === '') {
        nextBranchId = undefined;
      } else {
        const targetBranch = getBranchById(branchId.trim());
        if (!targetBranch) {
          res.status(400).json({ error: 'Cabang lomba (Cabor/Casen) tidak valid.' });
          return;
        }
        nextBranchId = targetBranch.id;
      }
    }

    users[idx] = {
      ...current,
      fullName: fullName?.trim() || current.fullName,
      role: nextRole,
      madrasahId: nextRole === 'lembaga' ? madrasahId ?? current.madrasahId : undefined,
      branchId: nextBranchId,
      status: status ?? current.status,
      passwordHash: nextPasswordHash,
    };
    saveUsers(users);
    await flushKvWrites();
    broadcastUsersSync(req.user.id);
    res.json({ user: sanitizeUser(users[idx]) });
  });

  app.delete('/api/users/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menghapus akun pengguna.' });
      return;
    }
    const targetId = req.params.id;
    if (targetId === req.user.id) {
      res.status(400).json({ error: 'Tidak dapat menghapus akun Anda sendiri.' });
      return;
    }
    const users = ensureUsers();
    const targetUser = users.find((u) => u.id === targetId);
    if (
      targetUser?.id === 'usr-admin-permanent' ||
      targetUser?.username === PERMANENT_ADMIN_USERNAME
    ) {
      res.status(400).json({ error: 'Akun admin permanen tidak dapat dihapus.' });
      return;
    }
    saveUsers(users.filter((u) => u.id !== targetId));
    await flushKvWrites();
    broadcastUsersSync(req.user.id);
    res.json({ ok: true });
  });

  // ===================== COMPETITION DATA ENDPOINTS =====================
  app.get('/api/db/revision', requireAuth, (_req: AuthenticatedRequest, res) => {
    const db = ensureDb();
    res.json({
      revision: db.revision ?? 1,
      updatedAt: db.updatedAt ?? '',
      storageMode: getStorageMode(),
    });
  });

  app.get('/api/db', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = ensureDb();
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/db', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat melakukan pembaruan penuh database.' });
      return;
    }
    const body = req.body as PorseniDatabase;
    if (!body || !Array.isArray(body.madrasahs) || !Array.isArray(body.participants)) {
      res.status(400).json({ error: 'Format data Porseni tidak valid.' });
      return;
    }
    await commitDbUpdate(body, req.user, 'Pembaruan penuh database');
    res.json(buildSanitizedDbForUser(body, req.user));
  });

  app.post('/api/madrasahs', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin' && req.user?.role !== 'panitia') {
      res.status(403).json({ error: 'Hanya Admin atau Panitia yang dapat menambah lembaga MI.' });
      return;
    }
    const body = req.body as Omit<Madrasah, 'id'>;
    if (!body.name || !body.name.trim()) {
      res.status(400).json({ error: 'Nama lembaga MI wajib diisi.' });
      return;
    }
    const db = ensureDb();
    const created: Madrasah = { ...body, id: `mi-${Date.now()}` };
    db.madrasahs.push(created);
    const newAccounts = syncLembagaAccountsFromMadrasahs(db);
    await commitDbUpdate(db, req.user, `Menambah lembaga ${created.name}`);
    if (newAccounts > 0) broadcastUsersSync(req.user.id);
    res.status(201).json(buildSanitizedDbForUser(db, req.user));
  });

  app.put('/api/madrasahs/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const targetId = req.params.id;
    const role = req.user!.role;
    const isOwnLembaga = role === 'lembaga' && req.user!.madrasahId === targetId;
    if (role !== 'admin' && role !== 'panitia' && !isOwnLembaga) {
      res.status(403).json({ error: 'Tidak memiliki izin mengubah profil lembaga ini.' });
      return;
    }
    const db = ensureDb();
    const idx = db.madrasahs.findIndex((m) => m.id === targetId);
    if (idx === -1) {
      res.status(404).json({ error: 'Lembaga MI tidak ditemukan.' });
      return;
    }
    const patch = req.body as Partial<Madrasah>;
    const current = db.madrasahs[idx];
    db.madrasahs[idx] = isOwnLembaga
      ? { ...current, ...patch, id: targetId, nsm: current.nsm, npsn: current.npsn }
      : { ...current, ...patch, id: targetId };
    const newAccounts = syncLembagaAccountsFromMadrasahs(db);
    await commitDbUpdate(db, req.user, `Memperbarui profil ${db.madrasahs[idx].name}`);
    if (newAccounts > 0) broadcastUsersSync(req.user!.id);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.post('/api/participants/batch', requireAuth, async (req: AuthenticatedRequest, res) => {
    const role = req.user!.role;
    if (role !== 'admin' && role !== 'panitia' && role !== 'lembaga') {
      res.status(403).json({ error: 'Role Anda tidak memiliki izin mendaftarkan peserta.' });
      return;
    }

    const { madrasahId: requestedMiId, entries } = req.body as {
      madrasahId?: string;
      entries?: Array<{
        branchId: string;
        category: CategoryGender;
        fullName: string;
        nisn?: string;
        birthPlace?: string;
        birthDate: string;
        grade: number;
        selectedMaterial?: string;
        teamMembers?: string[];
      }>;
    };

    const effectiveMiId = role === 'lembaga' ? req.user!.madrasahId : requestedMiId;
    const db = ensureDb();
    if (!effectiveMiId || !db.madrasahs.some((m) => m.id === effectiveMiId)) {
      res.status(400).json({ error: 'Lembaga MI tidak valid.' });
      return;
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Daftar peserta tidak boleh kosong.' });
      return;
    }

    const quotaTracker = new Map<string, number>();
    for (const p of db.participants) {
      if (p.madrasahId === effectiveMiId && p.status !== 'diskualifikasi') {
        const key = `${p.branchId}:${p.category}`;
        quotaTracker.set(key, (quotaTracker.get(key) ?? 0) + 1);
      }
    }

    const workingPool = [...db.participants];
    const createdList: Participant[] = [];

    for (let i = 0; i < entries.length; i++) {
      const item = entries[i];
      const branch = getBranchById(item.branchId);
      if (!branch || !branch.categories.includes(item.category)) {
        res.status(400).json({ error: `Baris ${i + 1}: Cabang atau kategori tidak valid.` });
        return;
      }

      const check = validateJuknisEntry({
        branchId: item.branchId,
        category: item.category,
        fullName: item.fullName,
        nisn: item.nisn,
        birthPlace: item.birthPlace,
        birthDate: item.birthDate,
        grade: Number(item.grade),
        teamMembers: item.teamMembers,
      });
      if (!check.valid) {
        res.status(400).json({
          error: `Baris ${i + 1} (${item.fullName || 'Tanpa Nama'}): ${check.reasons[0]}`,
        });
        return;
      }

      const normalizedName = item.fullName.trim().toLowerCase();
      const duplicateSameSlot = workingPool.some(
        (p) =>
          p.madrasahId === effectiveMiId &&
          p.branchId === item.branchId &&
          p.category === item.category &&
          p.status !== 'diskualifikasi' &&
          p.fullName.trim().toLowerCase() === normalizedName
      );
      if (duplicateSameSlot) {
        res.status(400).json({
          error: `Baris ${i + 1} (${item.fullName}): Peserta sudah terdaftar di cabang ${branch.shortName} ${item.category}.`,
        });
        return;
      }

      const qKey = `${item.branchId}:${item.category}`;
      const currentCount = quotaTracker.get(qKey) ?? 0;
      if (currentCount >= branch.maxPerSchool) {
        res.status(400).json({
          error: `Kuota cabang ${branch.shortName} ${item.category} maksimal ${branch.maxPerSchool} sudah penuh.`,
        });
        return;
      }
      quotaTracker.set(qKey, currentCount + 1);

      const prefix = branch.shortName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
      const gCode = item.category === 'putra' ? 'PA' : 'PI';
      const sameCount =
        workingPool.filter((p) => p.branchId === item.branchId && p.category === item.category)
          .length + 1;

      const resolvedMaterial = branch.materials
        ? branch.materials.includes(item.selectedMaterial ?? '')
          ? item.selectedMaterial
          : branch.materials[0]
        : undefined;

      const created: Participant = {
        id: `p-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        bibNumber: `${prefix}-${gCode}-${String(sameCount).padStart(2, '0')}`,
        drawNumber: sameCount,
        madrasahId: effectiveMiId,
        branchId: item.branchId,
        category: item.category,
        fullName: item.fullName.trim(),
        nisn: (item.nisn ?? '').trim() || '-',
        birthPlace: (item.birthPlace ?? '').trim() || 'Bojonegoro',
        birthDate: item.birthDate,
        grade: Number(item.grade),
        teamMembers: item.teamMembers,
        selectedMaterial: resolvedMaterial,
        verifiedDocs: { akte: true, nisnCard: true, suratAktif: true },
        status: 'terdaftar',
        createdAt: new Date().toISOString(),
      };
      createdList.push(created);
      workingPool.push(created);
    }

    db.participants.push(...createdList);
    await commitDbUpdate(db, req.user, `Pendaftaran ${createdList.length} peserta baru`);
    res.status(201).json(buildSanitizedDbForUser(db, req.user!));
  });

  app.patch('/api/participants/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const role = req.user!.role;
    const db = ensureDb();
    const idx = db.participants.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Peserta tidak ditemukan.' });
      return;
    }
    const existing = db.participants[idx];
    const isOwnLembaga = role === 'lembaga' && req.user!.madrasahId === existing.madrasahId;

    if (role !== 'admin' && role !== 'panitia' && !isOwnLembaga) {
      res.status(403).json({ error: 'Tidak memiliki izin mengubah peserta ini.' });
      return;
    }

    const patch = req.body as Partial<Participant>;
    if (role === 'lembaga') {
      const verifiedDocs = patch.verifiedDocs ?? existing.verifiedDocs;
      db.participants[idx] = {
        ...existing,
        verifiedDocs,
        fullName: patch.fullName?.trim() || existing.fullName,
      };
    } else {
      db.participants[idx] = {
        ...existing,
        ...patch,
        id: existing.id,
        madrasahId: existing.madrasahId,
      };
    }
    await commitDbUpdate(db, req.user, `Memperbarui data peserta ${existing.fullName}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.delete('/api/participants', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menghapus data peserta.' });
      return;
    }

    const requestedMiId =
      typeof req.query.madrasahId === 'string' && req.query.madrasahId.trim() !== ''
        ? req.query.madrasahId.trim()
        : undefined;

    const targetMiId = requestedMiId;
    const db = ensureDb();

    if (!targetMiId) {
      db.participants = [];
      db.scores = {};
      db.matches = [];
      db.championships = {};
    } else {
      const deletedIds = new Set(
        db.participants.filter((p) => p.madrasahId === targetMiId).map((p) => p.id)
      );
      db.participants = db.participants.filter((p) => p.madrasahId !== targetMiId);
      for (const pid of deletedIds) {
        delete db.scores[pid];
      }
      db.matches = db.matches.filter(
        (m) =>
          (!m.participantAId || !deletedIds.has(m.participantAId)) &&
          (!m.participantBId || !deletedIds.has(m.participantBId)) &&
          (!m.winnerId || !deletedIds.has(m.winnerId))
      );
      if (db.championships) {
        for (const [key, entry] of Object.entries(db.championships)) {
          const nextEntry: BranchChampionshipEntry = {
            ...entry,
            juara1:
              entry.juara1 && deletedIds.has(entry.juara1.participantId)
                ? undefined
                : entry.juara1,
            juara2:
              entry.juara2 && deletedIds.has(entry.juara2.participantId)
                ? undefined
                : entry.juara2,
            juara3:
              entry.juara3 && deletedIds.has(entry.juara3.participantId)
                ? undefined
                : entry.juara3,
            juara3b:
              entry.juara3b && deletedIds.has(entry.juara3b.participantId)
                ? undefined
                : entry.juara3b,
            harapan1:
              entry.harapan1 && deletedIds.has(entry.harapan1.participantId)
                ? undefined
                : entry.harapan1,
            harapan2:
              entry.harapan2 && deletedIds.has(entry.harapan2.participantId)
                ? undefined
                : entry.harapan2,
            harapan3:
              entry.harapan3 && deletedIds.has(entry.harapan3.participantId)
                ? undefined
                : entry.harapan3,
          };
          if (
            !nextEntry.juara1 &&
            !nextEntry.juara2 &&
            !nextEntry.juara3 &&
            !nextEntry.juara3b &&
            !nextEntry.harapan1 &&
            !nextEntry.harapan2 &&
            !nextEntry.harapan3
          ) {
            delete db.championships[key];
          } else {
            db.championships[key] = nextEntry;
          }
        }
      }
    }

    await commitDbUpdate(db, req.user, 'Menghapus daftar peserta');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.delete('/api/participants/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat menghapus data peserta.' });
      return;
    }
    const db = ensureDb();
    const existing = db.participants.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Peserta tidak ditemukan.' });
      return;
    }
    const targetId = req.params.id;
    db.participants = db.participants.filter((p) => p.id !== targetId);
    delete db.scores[targetId];
    db.matches = db.matches.filter(
      (m) =>
        m.participantAId !== targetId &&
        m.participantBId !== targetId &&
        m.winnerId !== targetId
    );
    if (db.championships) {
      for (const [key, entry] of Object.entries(db.championships)) {
        const nextEntry: BranchChampionshipEntry = {
          ...entry,
          juara1: entry.juara1?.participantId === targetId ? undefined : entry.juara1,
          juara2: entry.juara2?.participantId === targetId ? undefined : entry.juara2,
          juara3: entry.juara3?.participantId === targetId ? undefined : entry.juara3,
          juara3b: entry.juara3b?.participantId === targetId ? undefined : entry.juara3b,
          harapan1: entry.harapan1?.participantId === targetId ? undefined : entry.harapan1,
          harapan2: entry.harapan2?.participantId === targetId ? undefined : entry.harapan2,
          harapan3: entry.harapan3?.participantId === targetId ? undefined : entry.harapan3,
        };
        if (
          !nextEntry.juara1 &&
          !nextEntry.juara2 &&
          !nextEntry.juara3 &&
          !nextEntry.juara3b &&
          !nextEntry.harapan1 &&
          !nextEntry.harapan2 &&
          !nextEntry.harapan3
        ) {
          delete db.championships[key];
        } else {
          db.championships[key] = nextEntry;
        }
      }
    }
    await commitDbUpdate(db, req.user, `Menghapus peserta ${existing.fullName}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.post('/api/participants/randomize-draw', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { branchId, category } = req.body as {
      branchId?: string;
      category?: 'all' | CategoryGender;
    };
    if (!branchId || !canScoreBranch(req.user!, branchId)) {
      res.status(403).json({ error: 'Tidak memiliki izin mengundi nomor cabang ini.' });
      return;
    }
    const db = ensureDb();
    const targetCats: CategoryGender[] =
      !category || category === 'all' ? ['putra', 'putri'] : [category];

    for (const cat of targetCats) {
      const indices = db.participants
        .map((p, idx) => ({ p, idx }))
        .filter(
          ({ p }) => p.branchId === branchId && p.category === cat && p.status !== 'diskualifikasi'
        )
        .map(({ idx }) => idx);

      const shuffled = [...indices].sort(() => Math.random() - 0.5);
      shuffled.forEach((participantIdx, order) => {
        db.participants[participantIdx] = {
          ...db.participants[participantIdx],
          drawNumber: order + 1,
        };
      });
    }
    await commitDbUpdate(db, req.user, `Mengundi nomor TM ${branchId}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/scores/branch', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { branchId, category, scoresPatch, resetBranch } = req.body as {
      branchId?: string;
      category?: CategoryGender;
      scoresPatch?: Record<string, CriteriaScoreEntry>;
      resetBranch?: boolean;
    };
    if (!branchId || !canScoreBranch(req.user!, branchId)) {
      res.status(403).json({
        error: 'Anda tidak memiliki izin menginput nilai untuk bidang cabang ini.',
      });
      return;
    }
    const db = ensureDb();
    if (resetBranch && category) {
      const ids = db.participants
        .filter((p) => p.branchId === branchId && p.category === category)
        .map((p) => p.id);
      for (const id of ids) delete db.scores[id];
    } else if (scoresPatch) {
      for (const [pid, entry] of Object.entries(scoresPatch)) {
        const participant = db.participants.find((p) => p.id === pid);
        if (participant && participant.branchId === branchId) {
          db.scores[pid] = { ...entry, participantId: pid, branchId };
        }
      }
    }
    await commitDbUpdate(db, req.user, `Menyimpan nilai lomba ${branchId}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/matches/branch', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { branchId, category, matches } = req.body as {
      branchId?: string;
      category?: CategoryGender;
      matches?: MatchRecord[];
    };
    if (!branchId || !canScoreBranch(req.user!, branchId)) {
      res.status(403).json({
        error: 'Anda tidak memiliki izin mengelola skor pertandingan cabang ini.',
      });
      return;
    }
    if (!category || !Array.isArray(matches)) {
      res.status(400).json({ error: 'Payload pertandingan tidak valid.' });
      return;
    }
    const db = ensureDb();
    const others = db.matches.filter(
      (m) => !(m.branchId === branchId && m.category === category)
    );
    const sanitizedMatches = matches.map((m) => ({
      ...m,
      branchId,
      category,
    }));
    db.matches = [...others, ...sanitizedMatches];
    await commitDbUpdate(db, req.user, `Menyimpan skor pertandingan ${branchId}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/championships/branch', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { branchId, category, entry, reset } = req.body as {
      branchId?: string;
      category?: CategoryGender;
      entry?: Partial<BranchChampionshipEntry>;
      reset?: boolean;
    };

    if (!branchId || !canScoreBranch(req.user!, branchId)) {
      res.status(403).json({
        error: 'Anda tidak memiliki izin menginput kejuaraan cabang ini.',
      });
      return;
    }

    const branch = getBranchById(branchId);
    if (!branch) {
      res.status(400).json({
        error: 'Cabang lomba tidak ditemukan dalam Juknis.',
      });
      return;
    }
    if (!category || !branch.categories.includes(category)) {
      res.status(400).json({ error: 'Kategori Putra/Putri tidak valid untuk cabang ini.' });
      return;
    }

    const db = ensureDb();
    if (!db.championships || typeof db.championships !== 'object') {
      db.championships = {};
    }
    const key = `${branchId}:${category}`;

    if (reset) {
      delete db.championships[key];
      await commitDbUpdate(db, req.user, `Mereset kejuaraan ${branchId}`);
      res.json(buildSanitizedDbForUser(db, req.user!));
      return;
    }

    const validateSlot = (
      raw: Partial<ChampionshipSlot> | undefined,
      slotLabel: string,
      seen: Set<string>
    ): { slot?: ChampionshipSlot; error?: string } => {
      const pid = typeof raw?.participantId === 'string' ? raw.participantId.trim() : '';
      if (!pid) return {};
      if (seen.has(pid)) {
        return { error: `${slotLabel}: Peserta yang sama tidak boleh menempati dua peringkat.` };
      }
      const participant = db.participants.find(
        (p) =>
          p.id === pid &&
          p.branchId === branchId &&
          p.category === category &&
          p.status !== 'diskualifikasi'
      );
      if (!participant) {
        return { error: `${slotLabel}: Peserta tidak valid atau bukan peserta cabang ini.` };
      }
      seen.add(pid);
      const scoreNote =
        typeof raw?.scoreNote === 'string' ? raw.scoreNote.trim().slice(0, 80) : undefined;
      return {
        slot: scoreNote ? { participantId: pid, scoreNote } : { participantId: pid },
      };
    };

    const seen = new Set<string>();
    const s1 = validateSlot(entry?.juara1, 'Juara I', seen);
    if (s1.error) {
      res.status(400).json({ error: s1.error });
      return;
    }
    const s2 = validateSlot(entry?.juara2, 'Juara II', seen);
    if (s2.error) {
      res.status(400).json({ error: s2.error });
      return;
    }
    const s3 = validateSlot(
      entry?.juara3,
      branch.sharedThirdPlace ? 'Juara III Bersama (A)' : 'Juara III',
      seen
    );
    if (s3.error) {
      res.status(400).json({ error: s3.error });
      return;
    }
    const s3b = branch.sharedThirdPlace
      ? validateSlot(entry?.juara3b, 'Juara III Bersama (B)', seen)
      : {};
    if (s3b.error) {
      res.status(400).json({ error: s3b.error });
      return;
    }
    const h1 = branch.hasHarapan ? validateSlot(entry?.harapan1, 'Harapan I', seen) : {};
    if (h1.error) {
      res.status(400).json({ error: h1.error });
      return;
    }
    const h2 = branch.hasHarapan ? validateSlot(entry?.harapan2, 'Harapan II', seen) : {};
    if (h2.error) {
      res.status(400).json({ error: h2.error });
      return;
    }
    const h3 = branch.hasHarapan ? validateSlot(entry?.harapan3, 'Harapan III', seen) : {};
    if (h3.error) {
      res.status(400).json({ error: h3.error });
      return;
    }

    if (
      !s1.slot &&
      !s2.slot &&
      !s3.slot &&
      !s3b.slot &&
      !h1.slot &&
      !h2.slot &&
      !h3.slot
    ) {
      delete db.championships[key];
    } else {
      db.championships[key] = {
        key,
        branchId,
        category,
        juara1: s1.slot,
        juara2: s2.slot,
        juara3: s3.slot,
        juara3b: s3b.slot,
        harapan1: h1.slot,
        harapan2: h2.slot,
        harapan3: h3.slot,
        updatedAt: new Date().toISOString(),
      };
    }

    await commitDbUpdate(db, req.user, `Menyimpan kejuaraan ${branchId}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/documents/berita-acara', requireAuth, async (req: AuthenticatedRequest, res) => {
    const meta = req.body as BeritaAcaraMeta;
    if (!meta || !meta.branchId || !canScoreBranch(req.user!, meta.branchId)) {
      res.status(403).json({ error: 'Tidak memiliki izin mengubah Berita Acara cabang ini.' });
      return;
    }
    const db = ensureDb();
    const key = `${meta.branchId}:${meta.category}`;
    db.beritaAcara[key] = { ...meta, key };
    await commitDbUpdate(db, req.user, `Memperbarui Berita Acara ${meta.branchId}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/documents/sk', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin' && req.user?.role !== 'panitia') {
      res.status(403).json({ error: 'Hanya Admin atau Panitia yang dapat mengubah SK Hasil.' });
      return;
    }
    const skConfig = req.body as SKConfig;
    const db = ensureDb();
    db.skConfig = { ...db.skConfig, ...skConfig };
    await commitDbUpdate(db, req.user, 'Memperbarui konfigurasi SK Hasil');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/certificates/settings', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mengatur template sertifikat.' });
      return;
    }
    const body = req.body as Partial<CertificateSettings>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Pengaturan sertifikat tidak valid.' });
      return;
    }
    const db = ensureDb();
    db.certSettings = normalizeCertificateSettings({
      ...(db.certSettings ?? DEFAULT_CERTIFICATE_SETTINGS),
      ...body,
    });
    await commitDbUpdate(db, req.user, 'Memperbarui template E-Sertifikat');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/participant-cards/settings', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mengatur template kartu peserta.' });
      return;
    }
    const body = req.body as Partial<ParticipantCardSettings>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Pengaturan kartu peserta tidak valid.' });
      return;
    }
    const db = ensureDb();
    db.cardSettings = {
      ...DEFAULT_PARTICIPANT_CARD_SETTINGS,
      ...(db.cardSettings ?? {}),
      ...body,
    };
    await commitDbUpdate(db, req.user, 'Memperbarui template Kartu Peserta');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/participants/draw-numbers', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { branchId, category, assignments } = req.body as {
      branchId?: string;
      category?: CategoryGender;
      assignments?: Array<{
        participantId: string;
        drawNumber: number | null;
        bibNumber?: string;
      }>;
    };

    if (!branchId || !canScoreBranch(req.user!, branchId)) {
      res.status(403).json({
        error: 'Hanya Koordinator Cabor/Casen terkait, Panitia, atau Admin yang dapat menginput nomor peserta TM.',
      });
      return;
    }

    const branch = getBranchById(branchId);
    if (!branch) {
      res.status(400).json({ error: 'Cabang lomba tidak ditemukan dalam Juknis.' });
      return;
    }
    if (!category || !branch.categories.includes(category)) {
      res.status(400).json({ error: 'Kategori Putra/Putri tidak valid untuk cabang ini.' });
      return;
    }
    if (!Array.isArray(assignments) || assignments.length === 0) {
      res.status(400).json({ error: 'Daftar nomor peserta TM tidak boleh kosong.' });
      return;
    }

    const db = ensureDb();
    const usedNumbers = new Map<number, string>();
    const updates = new Map<string, { drawNumber: number | undefined; bibNumber?: string }>();

    for (const item of assignments) {
      const pid = typeof item?.participantId === 'string' ? item.participantId.trim() : '';
      const participant = db.participants.find(
        (p) =>
          p.id === pid &&
          p.branchId === branchId &&
          p.category === category &&
          p.status !== 'diskualifikasi'
      );
      if (!participant) {
        res.status(400).json({ error: 'Peserta tidak ditemukan pada cabang/kategori ini.' });
        return;
      }

      let nextDraw: number | undefined;
      if (item.drawNumber !== null && item.drawNumber !== undefined) {
        const parsed = Number(item.drawNumber);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 9999) {
          res.status(400).json({
            error: `Nomor undian TM untuk ${participant.fullName} harus berupa angka bulat 1–9999.`,
          });
          return;
        }
        const conflictName = usedNumbers.get(parsed);
        if (conflictName) {
          res.status(400).json({
            error: `Nomor undian TM ${String(parsed).padStart(2, '0')} ganda antara ${conflictName} dan ${participant.fullName}.`,
          });
          return;
        }
        usedNumbers.set(parsed, participant.fullName);
        nextDraw = parsed;
      }

      const cleanBib =
        typeof item.bibNumber === 'string' && item.bibNumber.trim() !== ''
          ? item.bibNumber.trim().slice(0, 24)
          : undefined;

      updates.set(pid, { drawNumber: nextDraw, bibNumber: cleanBib });
    }

    db.participants = db.participants.map((p) => {
      const u = updates.get(p.id);
      if (!u) return p;
      return {
        ...p,
        drawNumber: u.drawNumber,
        bibNumber: u.bibNumber ?? p.bibNumber,
      };
    });

    await commitDbUpdate(db, req.user, `Memperbarui nomor peserta TM ${branch.shortName}`);
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/schedule', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mengatur tahapan dan jadwal.' });
      return;
    }
    const { scheduleItems } = req.body as { scheduleItems?: ScheduleStageItem[] };
    if (!Array.isArray(scheduleItems) || scheduleItems.length === 0) {
      res.status(400).json({ error: 'Daftar tahapan jadwal minimal berisi 1 kegiatan.' });
      return;
    }
    const normalized: ScheduleStageItem[] = [];
    for (let i = 0; i < scheduleItems.length; i++) {
      const item = scheduleItems[i];
      const kegiatan = typeof item?.kegiatan === 'string' ? item.kegiatan.trim() : '';
      const waktu = typeof item?.waktu === 'string' ? item.waktu.trim() : '';
      if (!kegiatan || !waktu) {
        res.status(400).json({
          error: `Tahap ke-${i + 1}: Nama kegiatan dan waktu pelaksanaan wajib diisi.`,
        });
        return;
      }
      normalized.push({ no: i + 1, kegiatan, waktu });
    }
    const db = ensureDb();
    db.scheduleItems = normalized;
    await commitDbUpdate(db, req.user, 'Memperbarui tahapan jadwal');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.put('/api/branch-schedules', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({
        error: 'Hanya Admin yang dapat mengatur jadwal pertandingan dan perlombaan.',
      });
      return;
    }

    const { branchSchedules, reset } = req.body as {
      branchSchedules?: Record<string, Partial<BranchScheduleConfig>>;
      reset?: boolean;
    };

    const db = ensureDb();
    if (reset) {
      db.branchSchedules = {};
      await commitDbUpdate(db, req.user, 'Mereset jadwal perlombaan');
      res.json(buildSanitizedDbForUser(db, req.user!));
      return;
    }

    if (!branchSchedules || typeof branchSchedules !== 'object') {
      res.status(400).json({ error: 'Format jadwal cabang perlombaan tidak valid.' });
      return;
    }

    const normalized: Record<string, BranchScheduleConfig> = {};
    for (const [branchId, raw] of Object.entries(branchSchedules)) {
      const branch = getBranchById(branchId);
      if (!branch) {
        res.status(400).json({ error: `Cabang "${branchId}" tidak ditemukan.` });
        return;
      }
      const dayName = typeof raw?.dayName === 'string' ? raw.dayName.trim().slice(0, 80) : '';
      const dateText = typeof raw?.dateText === 'string' ? raw.dateText.trim().slice(0, 80) : '';
      const timeText = typeof raw?.timeText === 'string' ? raw.timeText.trim().slice(0, 80) : '';
      const venue = typeof raw?.venue === 'string' ? raw.venue.trim().slice(0, 120) : '';

      if (!dayName || !dateText || !timeText || !venue) {
        res.status(400).json({
          error: `Cabang ${branch.shortName}: Hari, tanggal, jam/waktu, dan tempat wajib diisi.`,
        });
        return;
      }

      normalized[branchId] = {
        branchId,
        dayName,
        dateText,
        timeText,
        venue,
      };
    }

    db.branchSchedules = normalized;
    await commitDbUpdate(db, req.user, 'Memperbarui jadwal cabang lomba');
    res.json(buildSanitizedDbForUser(db, req.user!));
  });

  app.post('/api/db/reset-seed', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Hanya Admin yang dapat mereset data contoh.' });
      return;
    }
    const initial = createInitialSeedDatabase();
    syncLembagaAccountsFromMadrasahs(initial);
    syncBranchAccountsFromBranches();
    await commitDbUpdate(initial, req.user, 'Mereset data contoh Porseni');
    broadcastUsersSync(req.user.id);
    res.json(buildSanitizedDbForUser(initial, req.user!));
  });

  return app;
}
