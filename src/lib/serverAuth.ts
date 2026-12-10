import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const SUPERVISOR_COOKIE_NAME = "genset_ajt_sup_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

function getSecret(): string {
  return (
    process.env.SUPERVISOR_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "ajt-genset-kaltara-hmac-session-key-v1"
  );
}

export interface SupervisorSession {
  role: "supervisor";
  actorName: string;
  exp: number;
}

export function signSupervisorToken(actorName: string): string {
  const payload: SupervisorSession = {
    role: "supervisor",
    actorName: actorName.trim() || "Supervisor",
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySupervisorToken(
  token: string | undefined
): SupervisorSession | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as SupervisorSession;
    if (
      parsed.role !== "supervisor" ||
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

export function getSupervisorSessionFromRequest(
  req: NextRequest
): SupervisorSession | null {
  const cookie = req.cookies.get(SUPERVISOR_COOKIE_NAME)?.value;
  return verifySupervisorToken(cookie);
}

export function attachSupervisorCookie(
  res: NextResponse,
  actorName: string
): void {
  const token = signSupervisorToken(actorName);
  res.cookies.set({
    name: SUPERVISOR_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSupervisorCookie(res: NextResponse): void {
  res.cookies.set({
    name: SUPERVISOR_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
