import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAppSetting, getDb, setAppSetting } from "./db";

export const OWNER_SESSION_COOKIE = "rukucakeberry_owner_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const CHALLENGE_TTL_SECONDS = 60 * 5; // 5 minutes for 2nd step
const DEFAULT_OWNER_USERNAME = "rokeya";
const DEFAULT_OWNER_FULLNAME = "Rokeya Begum";
const DEFAULT_STARTER_PASSWORD = "RukuAdmin@2026";
const DEFAULT_STARTER_PIN = "20261206";
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;

export interface OwnerSessionPayload {
  username: string;
  role: "owner";
  exp: number;
}

interface TwoStepChallengePayload {
  purpose: "2fa_challenge";
  username: string;
  exp: number;
}

export interface PublicOwnerUser {
  id: string;
  username: string;
  fullName: string;
  contact: string;
  role: string;
  twoStepEnabled: boolean;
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
  two_step_enabled: number;
  two_step_pin_hash: string;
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

export function isValidEightDigitPin(pin: string): boolean {
  return /^\d{8}$/.test(pin.trim());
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

function ensureOwnerUsersSeeded(): void {
  const db = getDb();
  const countRow = db
    .prepare("SELECT COUNT(*) as cnt FROM owner_users")
    .get() as { cnt: number };

  if (countRow.cnt === 0) {
    const legacyUser =
      getAppSetting("owner_username")?.trim() || DEFAULT_OWNER_USERNAME;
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
        id, username, full_name, contact, role, password_hash, recovery_code_hash,
        two_step_enabled, two_step_pin_hash, is_starter, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
    ).run(
      "owner-starter",
      legacyUser,
      DEFAULT_OWNER_FULLNAME,
      "",
      "owner",
      legacyHash,
      hashPassword(starterRecovery),
      hashPassword(DEFAULT_STARTER_PIN),
      usingDefault ? 1 : 0,
      new Date().toISOString()
    );
    return;
  }

  // Backfill starter 8-digit 2-step PIN if an earlier DB row was migrated without it
  const missingPinRows = db
    .prepare(
      "SELECT id FROM owner_users WHERE two_step_pin_hash = '' OR two_step_pin_hash IS NULL"
    )
    .all() as Array<{ id: string }>;
  if (missingPinRows.length > 0) {
    const stmt = db.prepare(
      "UPDATE owner_users SET two_step_enabled = 1, two_step_pin_hash = ? WHERE id = ?"
    );
    for (const r of missingPinRows) {
      stmt.run(hashPassword(DEFAULT_STARTER_PIN), r.id);
    }
  }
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

export function isUsingStarterPin(username?: string): boolean {
  if (process.env.OWNER_TWO_STEP_PIN?.trim()) return false;
  ensureOwnerUsersSeeded();
  const user = username
    ? findOwnerUserByUsername(username)
    : findOwnerUserByUsername(DEFAULT_OWNER_USERNAME);
  if (!user || !user.two_step_pin_hash) return false;
  return verifyPasswordHash(DEFAULT_STARTER_PIN, user.two_step_pin_hash);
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
    twoStepEnabled: Boolean(r.two_step_enabled && r.two_step_pin_hash),
    isStarter: Boolean(r.is_starter),
    createdAt: r.created_at,
  }));
}

export function getAdminSecurityOverview(username: string): {
  starterRecoveryCode: string | null;
  users: PublicOwnerUser[];
  usingDefaultPassword: boolean;
  usingDefaultPin: boolean;
  twoStepEnabled: boolean;
} {
  ensureOwnerUsersSeeded();
  const user = findOwnerUserByUsername(username);
  return {
    starterRecoveryCode: getAppSetting("owner_starter_recovery_code"),
    users: listOwnerUsers(),
    usingDefaultPassword: isUsingStarterPassword(username),
    usingDefaultPin: isUsingStarterPin(username),
    twoStepEnabled: Boolean(user?.two_step_enabled && user?.two_step_pin_hash),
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

export function createTwoStepChallengeToken(username: string): string {
  const payload: TwoStepChallengePayload = {
    purpose: "2fa_challenge",
    username,
    exp: Math.floor(Date.now() / 1000) + CHALLENGE_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", resolveSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifyTwoStepChallengeToken(
  token: string | undefined | null
): TwoStepChallengePayload | null {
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
    ) as TwoStepChallengePayload;
    if (
      parsed.purpose !== "2fa_challenge" ||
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
  | {
      ok: true;
      username: string;
      usingDefaultPassword: boolean;
      requiresTwoStep: boolean;
      challengeToken?: string;
    }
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
    const hasEnvPin = Boolean(
      process.env.OWNER_TWO_STEP_PIN?.trim() &&
        isValidEightDigitPin(process.env.OWNER_TWO_STEP_PIN)
    );
    return {
      ok: true,
      username: envUser,
      usingDefaultPassword: false,
      requiresTwoStep: hasEnvPin,
      challengeToken: hasEnvPin ? createTwoStepChallengeToken(envUser) : undefined,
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
  const requiresTwoStep = Boolean(user.two_step_enabled && user.two_step_pin_hash);
  return {
    ok: true,
    username: user.username,
    usingDefaultPassword: Boolean(user.is_starter),
    requiresTwoStep,
    challengeToken: requiresTwoStep
      ? createTwoStepChallengeToken(user.username)
      : undefined,
  };
}

export function verifyTwoStepPin(input: {
  challengeToken: string;
  pin: string;
  clientKey?: string;
}):
  | {
      ok: true;
      username: string;
      usingDefaultPassword: boolean;
      usingDefaultPin: boolean;
    }
  | {
      ok: false;
      status: 400 | 401 | 429;
      error: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    } {
  const challenge = verifyTwoStepChallengeToken(input.challengeToken);
  if (!challenge) {
    return {
      ok: false,
      status: 401,
      error: "২-ধাপ যাচাইয়ের সময় শেষ হয়েছে। অনুগ্রহ করে আবার ১ম ধাপ থেকে লগইন করুন।",
    };
  }

  const rateKey = `2fa:${input.clientKey || "local"}:${challenge.username}`;
  const rate = checkRateLimit(rateKey);
  if (rate.blocked) {
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল পিন দেওয়া হয়েছে। ${rate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
      retryAfterSeconds: rate.retryAfterSeconds,
    };
  }

  const cleanPin = input.pin.trim();
  if (!isValidEightDigitPin(cleanPin)) {
    return {
      ok: false,
      status: 400,
      error: "২য়-ধাপ পিন অবশ্যই ঠিক ৮ সংখ্যার (0-9) হতে হবে।",
    };
  }

  const envPin = process.env.OWNER_TWO_STEP_PIN?.trim();
  if (envPin && isValidEightDigitPin(envPin)) {
    if (!safeCompareText(cleanPin, envPin)) {
      const fail = recordFailure(rateKey);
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
        error: "৮-সংখ্যার ২য়-ধাপ পিন সঠিক নয়।",
        remainingAttempts: fail.remainingAttempts,
      };
    }
    clearFailures(rateKey);
    return {
      ok: true,
      username: challenge.username,
      usingDefaultPassword: false,
      usingDefaultPin: false,
    };
  }

  const user = findOwnerUserByUsername(challenge.username);
  if (!user || !verifyPasswordHash(cleanPin, user.two_step_pin_hash)) {
    const fail = recordFailure(rateKey);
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
      error: "৮-সংখ্যার ২য়-ধাপ পিন সঠিক নয়।",
      remainingAttempts: fail.remainingAttempts,
    };
  }

  clearFailures(rateKey);
  return {
    ok: true,
    username: user.username,
    usingDefaultPassword: Boolean(user.is_starter),
    usingDefaultPin: verifyPasswordHash(DEFAULT_STARTER_PIN, user.two_step_pin_hash),
  };
}

export function registerOwnerUser(input: {
  fullName: string;
  username: string;
  contact?: string;
  password: string;
  pin: string;
  clientKey?: string;
}):
  | { ok: true; user: PublicOwnerUser; recoveryCode: string }
  | { ok: false; status: 400 | 409 | 429; error: string } {
  const key = `reg:${input.clientKey || "local"}`;
  const rate = checkRateLimit(key);
  if (rate.blocked) {
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল চেষ্টা করা হয়েছে। ${rate.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন।`,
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

  if (!isValidEightDigitPin(input.pin)) {
    return {
      ok: false,
      status: 400,
      error: "২-ধাপের নিরাপত্তার জন্য ঠিক ৮ সংখ্যার (0-9) পিন দিন।",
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
      id, username, full_name, contact, role, password_hash, recovery_code_hash,
      two_step_enabled, two_step_pin_hash, is_starter, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 0, ?)`
  ).run(
    id,
    cleanUsername,
    input.fullName.trim(),
    input.contact?.trim() ?? "",
    "manager",
    hashPassword(input.password),
    hashPassword(recoveryCode),
    hashPassword(input.pin.trim()),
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
      twoStepEnabled: true,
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
  newPin?: string;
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

  if (input.newPin && input.newPin.trim() && !isValidEightDigitPin(input.newPin)) {
    return {
      ok: false,
      status: 400,
      error: "নতুন ২য়-ধাপ পিন দিলে তা অবশ্যই ঠিক ৮ সংখ্যার (0-9) হতে হবে।",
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
  const nextPinHash =
    input.newPin && input.newPin.trim()
      ? hashPassword(input.newPin.trim())
      : user.two_step_pin_hash;

  db.prepare(
    "UPDATE owner_users SET password_hash = ?, recovery_code_hash = ?, two_step_enabled = 1, two_step_pin_hash = ?, is_starter = 0 WHERE id = ?"
  ).run(
    hashPassword(input.newPassword),
    hashPassword(nextRecoveryCode),
    nextPinHash,
    user.id
  );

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

export function updateTwoStepPin(input: {
  username: string;
  currentPassword: string;
  newPin: string;
}): { ok: true; username: string } | { ok: false; error: string } {
  if (process.env.OWNER_TWO_STEP_PIN?.trim()) {
    return {
      ok: false,
      error: "2-Step PIN is managed via OWNER_TWO_STEP_PIN environment variable.",
    };
  }

  const user = findOwnerUserByUsername(input.username);
  if (!user || !verifyPasswordHash(input.currentPassword, user.password_hash)) {
    return {
      ok: false,
      error: "বর্তমান পাসওয়ার্ড সঠিক নয়।",
    };
  }

  if (!isValidEightDigitPin(input.newPin)) {
    return {
      ok: false,
      error: "২-ধাপের পিন অবশ্যই ঠিক ৮ সংখ্যার (0-9) হতে হবে।",
    };
  }

  const db = getDb();
  db.prepare(
    "UPDATE owner_users SET two_step_enabled = 1, two_step_pin_hash = ? WHERE id = ?"
  ).run(hashPassword(input.newPin.trim()), user.id);

  return { ok: true, username: user.username };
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
