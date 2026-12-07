import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAppSetting, getDb, setAppSetting } from "./db";

export const OWNER_SESSION_COOKIE = "rukucakeberry_owner_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const DEFAULT_OWNER_USERNAME = "rokeya";
const DEFAULT_OWNER_FULLNAME = "Rokeya Begum";
const DEFAULT_STARTER_PASSWORD = "RukuAdmin@2026";
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;

export interface OwnerSessionPayload {
  username: string;
  role: "owner";
  exp: number;
}

export interface PublicOwnerUser {
  id: string;
  username: string;
  fullName: string;
  contact: string;
  role: string;
  isStarter: boolean;
  createdAt: string;
}

interface StoredOwnerRow {
  id: string;
  username: string;
  full_name: string;
  contact: string;
  role: string;
  password_hash: string;
  recovery_code_hash: string;
  is_starter: number;
  created_at: string;
}

const globalRateLimiter = globalThis as typeof globalThis & {
  __rukucakeberryLoginFailures?: Map<
    string,
    { count: number; lockUntil: number }
  >;
};

function getFailureStore() {
  if (!globalRateLimiter.__rukucakeberryLoginFailures) {
    globalRateLimiter.__rukucakeberryLoginFailures = new Map();
  }
  return globalRateLimiter.__rukucakeberryLoginFailures;
}

function checkRateLimit(key: string): {
  blocked: boolean;
  retryAfterSeconds?: number;
} {
  const store = getFailureStore();
  const existing = store.get(key.toLowerCase());
  const now = Date.now();
  if (existing && existing.lockUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.lockUntil - now) / 1000)),
    };
  }
  return { blocked: false };
}

function recordFailure(key: string): {
  locked: boolean;
  remainingAttempts?: number;
  retryAfterSeconds?: number;
} {
  const store = getFailureStore();
  const normalized = key.toLowerCase();
  const now = Date.now();
  const existing = store.get(normalized);
  const prevCount = existing && existing.lockUntil <= now ? 0 : existing?.count ?? 0;
  const nextCount = prevCount + 1;
  const locked = nextCount >= MAX_FAILED_ATTEMPTS;
  store.set(normalized, {
    count: nextCount,
    lockUntil: locked ? now + LOCKOUT_WINDOW_MS : 0,
  });
  if (locked) {
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(LOCKOUT_WINDOW_MS / 1000),
    };
  }
  return {
    locked: false,
    remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount,
  };
}

function clearFailures(key: string): void {
  getFailureStore().delete(key.toLowerCase());
}

function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt ?? randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const [salt, hex] = storedHash.split(":");
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

function safeCompareText(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim(), "utf8");
  const bufB = Buffer.from(b.trim(), "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function generateReadableCode(prefix: string): string {
  const raw = randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function resolveSessionSecret(): string {
  const envSecret = process.env.OWNER_AUTH_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  const stored = getAppSetting("owner_auth_secret");
  if (stored && stored.length >= 32) {
    return stored;
  }
  const generated = randomBytes(32).toString("hex");
  setAppSetting("owner_auth_secret", generated);
  return generated;
}

export function getOrCreateInviteCode(): string {
  const envInvite = process.env.OWNER_INVITE_CODE?.trim();
  if (envInvite) return envInvite;
  const existing = getAppSetting("owner_invite_code")?.trim();
  if (existing) return existing;
  const fresh = generateReadableCode("RUKU-INV");
  setAppSetting("owner_invite_code", fresh);
  return fresh;
}

export function rotateInviteCode(): string {
  const fresh = generateReadableCode("RUKU-INV");
  setAppSetting("owner_invite_code", fresh);
  return fresh;
}

function ensureOwnerUsersSeeded(): void {
  const db = getDb();
  const countRow = db
    .prepare("SELECT COUNT(*) as cnt FROM owner_users")
    .get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const legacyUser = getAppSetting("owner_username")?.trim() || DEFAULT_OWNER_USERNAME;
  const legacyHash =
    getAppSetting("owner_password_hash")?.trim() ||
    hashPassword(DEFAULT_STARTER_PASSWORD);
  const usingDefault =
    getAppSetting("owner_using_default_password") === "1" ||
    verifyPasswordHash(DEFAULT_STARTER_PASSWORD, legacyHash);

  const starterRecovery = generateReadableCode("RUKU-REC");
  setAppSetting("owner_starter_recovery_code", starterRecovery);

  db.prepare(
    `INSERT INTO owner_users (
      id, username, full_name, contact, role, password_hash, recovery_code_hash, is_starter, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    "owner-starter",
    legacyUser,
    DEFAULT_OWNER_FULLNAME,
    "",
    "owner",
    legacyHash,
    hashPassword(starterRecovery),
    usingDefault ? 1 : 0,
    new Date().toISOString()
  );
  getOrCreateInviteCode();
}

function findOwnerUserByUsername(username: string): StoredOwnerRow | null {
  ensureOwnerUsersSeeded();
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM owner_users WHERE LOWER(username) = LOWER(?) LIMIT 1")
    .get(username.trim()) as StoredOwnerRow | undefined;
  return row ?? null;
}

export function isUsingStarterPassword(username?: string): boolean {
  const envUser = process.env.OWNER_USERNAME?.trim();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  if (envUser && envPass) return false;

  ensureOwnerUsersSeeded();
  const user = username
    ? findOwnerUserByUsername(username)
    : findOwnerUserByUsername(DEFAULT_OWNER_USERNAME);
  return Boolean(user?.is_starter);
}

export function listOwnerUsers(): PublicOwnerUser[] {
  ensureOwnerUsersSeeded();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM owner_users ORDER BY created_at ASC")
    .all() as unknown as StoredOwnerRow[];
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    fullName: r.full_name,
    contact: r.contact,
    role: r.role,
    isStarter: Boolean(r.is_starter),
    createdAt: r.created_at,
  }));
}

export function getAdminSecurityOverview(username: string): {
  inviteCode: string;
  starterRecoveryCode: string | null;
  users: PublicOwnerUser[];
  usingDefaultPassword: boolean;
} {
  ensureOwnerUsersSeeded();
  return {
    inviteCode: getOrCreateInviteCode(),
    starterRecoveryCode: getAppSetting("owner_starter_recovery_code"),
    users: listOwnerUsers(),
    usingDefaultPassword: isUsingStarterPassword(username),
  };
}

export function rotateUserRecoveryCode(
  username: string
): { ok: true; recoveryCode: string } | { ok: false; error: string } {
  const user = findOwnerUserByUsername(username);
  if (!user) {
    return { ok: false, error: "User not found." };
  }
  const fresh = generateReadableCode("RUKU-REC");
  const db = getDb();
  db.prepare("UPDATE owner_users SET recovery_code_hash = ? WHERE id = ?").run(
    hashPassword(fresh),
    user.id
  );
  if (user.id === "owner-starter") {
    setAppSetting("owner_starter_recovery_code", fresh);
  }
  return { ok: true, recoveryCode: fresh };
}

export function createOwnerSessionToken(username: string): string {
  const payload: OwnerSessionPayload = {
    username,
    role: "owner",
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", resolveSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifyOwnerSessionToken(
  token: string | undefined | null
): OwnerSessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encodedPayload, sig] = token.split(".");
  if (!encodedPayload || !sig) return null;

  const expectedSig = createHmac("sha256", resolveSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as OwnerSessionPayload;
    if (
      parsed.role !== "owner" ||
      !parsed.username ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getOwnerSessionFromRequest(
  request: NextRequest
): OwnerSessionPayload | null {
  const token = request.cookies.get(OWNER_SESSION_COOKIE)?.value;
  return verifyOwnerSessionToken(token);
}

export async function getOwnerSessionFromCookies(): Promise<OwnerSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(OWNER_SESSION_COOKIE)?.value;
  return verifyOwnerSessionToken(token);
}

export function requireOwnerSession(
  request: NextRequest
): { session: OwnerSessionPayload } | { response: NextResponse } {
  const session = getOwnerSessionFromRequest(request);
  if (!session) {
    return {
      response: NextResponse.json(
        {
          error: "Owner authentication required",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }
  return { session };
}

export function verifyOwnerCredentials(input: {
  username: string;
  password: string;
  clientKey?: string;
}):
  | { ok: true; username: string; usingDefaultPassword: boolean }
  | {
      ok: false;
      status: 401 | 429;
      error: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    } {
  const key = input.clientKey || "local";
  const rate = checkRateLimit(key);
  if (rate.blocked) {
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল চেষ্টা হয়েছে। ${rate.retryAfterSeconds} সেকেন্ড পর আবার চেষ্টা করুন।`,
      retryAfterSeconds: rate.retryAfterSeconds,
    };
  }

  const envUser = process.env.OWNER_USERNAME?.trim();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  if (
    envUser &&
    envPass &&
    input.username.trim().toLowerCase() === envUser.toLowerCase() &&
    safeCompareText(input.password, envPass)
  ) {
    clearFailures(key);
    return {
      ok: true,
      username: envUser,
      usingDefaultPassword: false,
    };
  }

  const user = findOwnerUserByUsername(input.username);
  const passwordOk = user
    ? verifyPasswordHash(input.password, user.password_hash)
    : false;

  if (!user || !passwordOk) {
    const fail = recordFailure(key);
    if (fail.locked) {
      return {
        ok: false,
        status: 429,
        error: "নিরাপত্তার জন্য ৫ মিনিটের জন্য লগইন লক করা হয়েছে।",
        retryAfterSeconds: fail.retryAfterSeconds,
      };
    }
    return {
      ok: false,
      status: 401,
      error: "ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।",
      remainingAttempts: fail.remainingAttempts,
    };
  }

  clearFailures(key);
  return {
    ok: true,
    username: user.username,
    usingDefaultPassword: Boolean(user.is_starter),
  };
}

export function registerOwnerUser(input: {
  fullName: string;
  username: string;
  contact?: string;
  password: string;
  inviteCode: string;
  clientKey?: string;
}):
  | { ok: true; user: PublicOwnerUser; recoveryCode: string }
  | { ok: false; status: 400 | 401 | 409 | 429; error: string } {
  const key = `reg:${input.clientKey || "local"}`;
  const rate = checkRateLimit(key);
  if (rate.blocked) {
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল কোড দেওয়া হয়েছে। ${rate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
    };
  }

  const expectedInvite = getOrCreateInviteCode();
  if (!safeCompareText(input.inviteCode, expectedInvite)) {
    recordFailure(key);
    return {
      ok: false,
      status: 401,
      error: "ইনভাইট / সেটআপ কোড সঠিক নয়। মালিক প্যানেল থেকে সঠিক কোড নিন।",
    };
  }

  const cleanUsername = input.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
    return {
      ok: false,
      status: 400,
      error: "ইউজারনেম ৩-৩২ অক্ষরের মধ্যে (ইংরেজি অক্ষর/সংখ্যা) হতে হবে।",
    };
  }

  if (input.password.length < 6) {
    return {
      ok: false,
      status: 400,
      error: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    };
  }

  if (findOwnerUserByUsername(cleanUsername)) {
    return {
      ok: false,
      status: 409,
      error: "এই ইউজারনেমটি আগেই ব্যবহৃত হয়েছে। অন্য ইউজারনেম দিন।",
    };
  }

  clearFailures(key);
  const db = getDb();
  const id = `owner-${Date.now()}-${randomBytes(3).toString("hex")}`;
  const createdAt = new Date().toISOString();
  const recoveryCode = generateReadableCode("RUKU-REC");

  db.prepare(
    `INSERT INTO owner_users (
      id, username, full_name, contact, role, password_hash, recovery_code_hash, is_starter, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    cleanUsername,
    input.fullName.trim(),
    input.contact?.trim() ?? "",
    "manager",
    hashPassword(input.password),
    hashPassword(recoveryCode),
    createdAt
  );

  return {
    ok: true,
    user: {
      id,
      username: cleanUsername,
      fullName: input.fullName.trim(),
      contact: input.contact?.trim() ?? "",
      role: "manager",
      isStarter: false,
      createdAt,
    },
    recoveryCode,
  };
}

export function resetOwnerPassword(input: {
  username: string;
  recoveryCode: string;
  newPassword: string;
  clientKey?: string;
}):
  | { ok: true; username: string; nextRecoveryCode: string }
  | { ok: false; status: 400 | 401 | 429; error: string } {
  const key = `rst:${input.clientKey || "local"}`;
  const rate = checkRateLimit(key);
  if (rate.blocked) {
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল রিকভারি কোড দেওয়া হয়েছে। ${rate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
    };
  }

  if (input.newPassword.length < 6) {
    return {
      ok: false,
      status: 400,
      error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    };
  }

  const user = findOwnerUserByUsername(input.username);
  if (!user) {
    recordFailure(key);
    return {
      ok: false,
      status: 401,
      error: "ইউজারনেম বা রিকভারি কোড সঠিক নয়।",
    };
  }

  const envResetKey = process.env.OWNER_RECOVERY_CODE?.trim();
  const codeTrimmed = input.recoveryCode.trim();
  const matchesEnv = Boolean(envResetKey && safeCompareText(codeTrimmed, envResetKey));
  const matchesUserHash = Boolean(
    user.recovery_code_hash && verifyPasswordHash(codeTrimmed, user.recovery_code_hash)
  );

  if (!matchesEnv && !matchesUserHash) {
    recordFailure(key);
    return {
      ok: false,
      status: 401,
      error: "ইউজারনেম বা রিকভারি কোড সঠিক নয়।",
    };
  }

  clearFailures(key);
  const nextRecoveryCode = generateReadableCode("RUKU-REC");
  const db = getDb();
  db.prepare(
    "UPDATE owner_users SET password_hash = ?, recovery_code_hash = ?, is_starter = 0 WHERE id = ?"
  ).run(hashPassword(input.newPassword), hashPassword(nextRecoveryCode), user.id);

  if (user.id === "owner-starter") {
    setAppSetting("owner_password_hash", hashPassword(input.newPassword));
    setAppSetting("owner_using_default_password", "0");
    setAppSetting("owner_starter_recovery_code", nextRecoveryCode);
  }

  return {
    ok: true,
    username: user.username,
    nextRecoveryCode,
  };
}

export function updateOwnerCredentials(input: {
  currentUsername?: string;
  currentPassword: string;
  newUsername?: string;
  newPassword: string;
}): { ok: true; username: string } | { ok: false; error: string } {
  const envUser = process.env.OWNER_USERNAME?.trim();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  if (envUser && envPass) {
    return {
      ok: false,
      error:
        "Credentials are managed via OWNER_USERNAME / OWNER_PASSWORD environment variables.",
    };
  }

  ensureOwnerUsersSeeded();
  const targetUser =
    findOwnerUserByUsername(input.currentUsername || DEFAULT_OWNER_USERNAME) ??
    findOwnerUserByUsername(DEFAULT_OWNER_USERNAME);

  if (
    !targetUser ||
    !verifyPasswordHash(input.currentPassword, targetUser.password_hash)
  ) {
    return {
      ok: false,
      error: "বর্তমান পাসওয়ার্ড সঠিক নয়।",
    };
  }

  if (input.newPassword.length < 6) {
    return {
      ok: false,
      error: "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    };
  }

  const nextUsername =
    input.newUsername?.trim() && input.newUsername.trim().length >= 3
      ? input.newUsername.trim()
      : targetUser.username;

  if (
    nextUsername.toLowerCase() !== targetUser.username.toLowerCase() &&
    findOwnerUserByUsername(nextUsername)
  ) {
    return {
      ok: false,
      error: "এই ইউজারনেমটি আগেই ব্যবহৃত হয়েছে।",
    };
  }

  const db = getDb();
  const nextHash = hashPassword(input.newPassword);
  db.prepare(
    "UPDATE owner_users SET username = ?, password_hash = ?, is_starter = 0 WHERE id = ?"
  ).run(nextUsername, nextHash, targetUser.id);

  if (targetUser.id === "owner-starter") {
    setAppSetting("owner_username", nextUsername);
    setAppSetting("owner_password_hash", nextHash);
    setAppSetting("owner_using_default_password", "0");
  }

  return { ok: true, username: nextUsername };
}

export function attachOwnerSessionCookie(
  response: NextResponse,
  username: string,
  request?: NextRequest
): NextResponse {
  const token = createOwnerSessionToken(username);
  const forwardedProto = request?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    Boolean(request?.url.startsWith("https://")) ||
    process.env.FORCE_SECURE_COOKIE === "true";
  response.cookies.set(OWNER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: isHttps,
  });
  return response;
}

export function clearOwnerSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(OWNER_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
