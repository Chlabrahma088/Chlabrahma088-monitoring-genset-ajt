import { NextResponse } from "next/server";
import { readAuditLogs } from "@/lib/serverStore";

export async function GET() {
  const entries = await readAuditLogs();
  return NextResponse.json({ entries });
}
