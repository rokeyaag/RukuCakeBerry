import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAppSetting, setAppSetting } from "./db";

export const OWNER_SESSION_COOKIE = "rukucakeberry_owner_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const DEFAULT_OWNER_USERNAME = "rokeya";
const DEFAULT_STARTER_PASSWORD = "RukuAdmin@2026";
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 5 * 60 * 1000;

export interface OwnerSessionPayload {
  username: string;
  role: "owner";
  exp: number;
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

function getStoredOwnerRecord(): {
  username: string;
  passwordHash: string;
  usingDefaultPassword: boolean;
} {
  const envUser = process.env.OWNER_USERNAME?.trim();
  const envPass = process.env.OWNER_PASSWORD?.trim();
  if (envUser && envPass) {
    return {
      username: envUser,
      passwordHash: hashPassword(envPass, "env-salt-v1"),
      usingDefaultPassword: false,
    };
  }

  let username = getAppSetting("owner_username")?.trim();
  let passwordHash = getAppSetting("owner_password_hash")?.trim();
  if (!username || !passwordHash) {
    username = username || DEFAULT_OWNER_USERNAME;
    passwordHash = passwordHash || hashPassword(DEFAULT_STARTER_PASSWORD);
    setAppSetting("owner_username", username);
    setAppSetting("owner_password_hash", passwordHash);
    setAppSetting("owner_using_default_password", "1");
  }

  const usingDefault =
    getAppSetting("owner_using_default_password") === "1" ||
    verifyPasswordHash(DEFAULT_STARTER_PASSWORD, passwordHash);

  return {
    username,
    passwordHash,
    usingDefaultPassword: usingDefault,
  };
}

export function isUsingStarterPassword(): boolean {
  return getStoredOwnerRecord().usingDefaultPassword;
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
  const store = getFailureStore();
  const key = (input.clientKey || "local").toLowerCase();
  const now = Date.now();
  const existing = store.get(key);

  if (existing && existing.lockUntil > now) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.lockUntil - now) / 1000)
    );
    return {
      ok: false,
      status: 429,
      error: `অনেকবার ভুল চেষ্টা হয়েছে। ${retryAfterSeconds} সেকেন্ড পর আবার চেষ্টা করুন।`,
      retryAfterSeconds,
    };
  }

  const record = getStoredOwnerRecord();
  const usernameMatches =
    input.username.trim().toLowerCase() === record.username.toLowerCase();
  const passwordMatches = verifyPasswordHash(
    input.password,
    record.passwordHash
  );

  if (!usernameMatches || !passwordMatches) {
    const prevCount = existing && existing.lockUntil <= now ? 0 : existing?.count ?? 0;
    const nextCount = prevCount + 1;
    const locked = nextCount >= MAX_FAILED_ATTEMPTS;
    store.set(key, {
      count: nextCount,
      lockUntil: locked ? now + LOCKOUT_WINDOW_MS : 0,
    });
    if (locked) {
      return {
        ok: false,
        status: 429,
        error: "নিরাপত্তার জন্য ৫ মিনিটের জন্য লগইন লক করা হয়েছে।",
        retryAfterSeconds: Math.ceil(LOCKOUT_WINDOW_MS / 1000),
      };
    }
    return {
      ok: false,
      status: 401,
      error: "ইউজারনেম বা পাসওয়ার্ড সঠিক নয়।",
      remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount,
    };
  }

  store.delete(key);
  return {
    ok: true,
    username: record.username,
    usingDefaultPassword: record.usingDefaultPassword,
  };
}

export function updateOwnerCredentials(input: {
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

  const record = getStoredOwnerRecord();
  if (!verifyPasswordHash(input.currentPassword, record.passwordHash)) {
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
      : record.username;

  setAppSetting("owner_username", nextUsername);
  setAppSetting("owner_password_hash", hashPassword(input.newPassword));
  setAppSetting("owner_using_default_password", "0");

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
