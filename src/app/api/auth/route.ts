import { NextRequest, NextResponse } from "next/server";
import {
  attachSupervisorCookie,
  clearSupervisorCookie,
  getSupervisorSessionFromRequest,
} from "@/lib/serverAuth";
import {
  appendAuditLog,
  readServerSettings,
  writeServerSettings,
} from "@/lib/serverStore";

export async function GET(req: NextRequest) {
  const session = getSupervisorSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      role: "operator",
      actorName: null,
    });
  }
  return NextResponse.json({
    authenticated: true,
    role: "supervisor",
    actorName: session.actorName,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "login" | "logout" | "changePin";
      pin?: string;
      actorName?: string;
      currentPin?: string;
      newPin?: string;
    };

    if (body.action === "logout") {
      const existing = getSupervisorSessionFromRequest(req);
      if (existing) {
        await appendAuditLog({
          actor: existing.actorName,
          role: "supervisor",
          action: "LOGOUT_SUPERVISOR",
          summary: `${existing.actorName} keluar dari Mode Supervisor.`,
        });
      }
      const res = NextResponse.json({
        ok: true,
        role: "operator",
        actorName: null,
      });
      clearSupervisorCookie(res);
      return res;
    }

    if (body.action === "login") {
      const { settings } = await readServerSettings();
      const expectedPin = settings.supervisorPin || "1234";
      const submitted = (body.pin ?? "").trim();

      if (!submitted || submitted !== expectedPin) {
        return NextResponse.json(
          { ok: false, error: "PIN Supervisor tidak sesuai." },
          { status: 401 }
        );
      }

      const actorName = (body.actorName ?? "").trim() || "Supervisor WTP";
      await appendAuditLog({
        actor: actorName,
        role: "supervisor",
        action: "LOGIN_SUPERVISOR",
        summary: `${actorName} masuk ke Mode Supervisor (terverifikasi server).`,
      });

      const res = NextResponse.json({
        ok: true,
        role: "supervisor",
        actorName,
      });
      attachSupervisorCookie(res, actorName);
      return res;
    }

    if (body.action === "changePin") {
      const session = getSupervisorSessionFromRequest(req);
      if (!session) {
        return NextResponse.json(
          { ok: false, error: "Sesi Supervisor diperlukan untuk mengubah PIN." },
          { status: 401 }
        );
      }

      const { settings } = await readServerSettings();
      const expectedPin = settings.supervisorPin || "1234";
      if ((body.currentPin ?? "").trim() !== expectedPin) {
        return NextResponse.json(
          { ok: false, error: "PIN lama tidak sesuai." },
          { status: 400 }
        );
      }

      const nextPin = (body.newPin ?? "").trim();
      if (nextPin.length < 4) {
        return NextResponse.json(
          { ok: false, error: "PIN baru minimal 4 karakter." },
          { status: 400 }
        );
      }

      await writeServerSettings({ ...settings, supervisorPin: nextPin });
      await appendAuditLog({
        actor: session.actorName,
        role: "supervisor",
        action: "CHANGE_PIN",
        summary: `${session.actorName} memperbarui PIN akses Supervisor.`,
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { ok: false, error: "Action autentikasi tidak dikenali." },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Gagal memproses auth.",
      },
      { status: 500 }
    );
  }
}
