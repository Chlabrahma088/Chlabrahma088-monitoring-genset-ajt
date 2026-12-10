import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      botToken?: string;
      chatId?: string;
      message?: string;
    };

    const botToken = body.botToken?.trim();
    const chatId = body.chatId?.trim();
    const message = body.message?.trim();

    if (!botToken || !chatId || !message) {
      return NextResponse.json(
        { ok: false, error: "Bot Token, Chat ID, dan pesan wajib diisi." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "Markdown",
        }),
      }
    );

    const data = (await res.json()) as { ok?: boolean; description?: string };
    if (!res.ok || !data.ok) {
      return NextResponse.json(
        { ok: false, error: data.description ?? `HTTP ${res.status}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : "Gagal mengirim alert Telegram.",
      },
      { status: 500 }
    );
  }
}
