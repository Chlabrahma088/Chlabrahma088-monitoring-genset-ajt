"use client";

import { useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  ExternalLink,
  RefreshCw,
  Unplug,
  X,
} from "lucide-react";
import {
  GOOGLE_APPS_SCRIPT_TEMPLATE,
  pushLogsToAppsScript,
  testAndPullFromAppsScript,
} from "@/lib/googleSheetsSync";
import { recordsToTsv } from "@/lib/spreadsheet";
import { GensetLogRecord } from "@/types/genset";

interface GoogleSheetsModalProps {
  open: boolean;
  scriptUrl: string;
  sheetUrl: string;
  records: GensetLogRecord[];
  onClose: () => void;
  onSaveConnection: (scriptUrl: string, sheetUrl: string) => void;
  onDisconnect: () => void;
  onPullRecords: (records: GensetLogRecord[]) => void;
  onNotify: (msg: string) => void;
}

export function GoogleSheetsModal({
  open,
  scriptUrl,
  sheetUrl,
  records,
  onClose,
  onSaveConnection,
  onDisconnect,
  onPullRecords,
  onNotify,
}: GoogleSheetsModalProps) {
  const [urlInput, setUrlInput] = useState(scriptUrl);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedTsv, setCopiedTsv] = useState(false);

  if (!open) return null;

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  const handleCopyTsv = async () => {
    await copyText(recordsToTsv(records));
    setCopiedTsv(true);
    onNotify("Tabel berhasil disalin. Tempel (Ctrl+V) di sel A1 Google Sheets.");
    setTimeout(() => setCopiedTsv(false), 2000);
  };

  const handleCopyScript = async () => {
    await copyText(GOOGLE_APPS_SCRIPT_TEMPLATE);
    setCopiedCode(true);
    onNotify("Kode Code.gs berhasil disalin ke clipboard.");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleTestAndPull = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onNotify("Masukkan URL Web App Google Apps Script (/exec) terlebih dahulu.");
      return;
    }
    setBusy(true);
    const res = await testAndPullFromAppsScript(trimmed);
    setBusy(false);
    if (!res.ok) {
      onNotify(`Koneksi gagal: ${res.error ?? "Periksa izin deploy Apps Script."}`);
      return;
    }
    onSaveConnection(trimmed, res.sheetUrl ?? sheetUrl);
    if (res.records && res.records.length > 0) {
      onPullRecords(res.records);
      onNotify(`Terhubung! ${res.records.length} record ditarik dari Google Sheets.`);
    } else {
      onNotify("Terhubung ke Google Sheets (sheet masih kosong, siap menerima push).");
    }
  };

  const handlePush = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setBusy(true);
    const res = await pushLogsToAppsScript(trimmed, records);
    setBusy(false);
    if (!res.ok) {
      onNotify(`Gagal push ke Sheets: ${res.error}`);
      return;
    }
    onSaveConnection(trimmed, res.sheetUrl ?? sheetUrl);
    onNotify(`Berhasil menyinkronkan ${records.length} record ke Google Sheets.`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Sinkronisasi Google Sheets (Opsional)
              </h3>
              <p className="text-xs text-slate-500">
                Backup cepat via copy-paste atau sinkronisasi otomatis via
                Google Apps Script
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Quick Copy-Paste */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="font-extrabold text-emerald-950">
              Opsi Cepat: Salin Langsung ke Google Sheets
            </div>
            <p className="mt-1 text-emerald-800">
              Tanpa setup script — salin seluruh {records.length} record dalam
              format tab lalu tempel (<code>Ctrl+V</code>) di sel{" "}
              <strong>A1</strong> Google Sheets Anda.
            </p>
            <button
              type="button"
              onClick={handleCopyTsv}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700"
            >
              {copiedTsv ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedTsv
                ? "Tabel Tersalin!"
                : "Salin Semua Data (Format Sheets)"}
            </button>
          </div>

          {/* Apps Script Sync */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-900">
                Opsi Live Sync via Google Apps Script (/exec)
              </span>
              {sheetUrl && (
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-sky-700 hover:underline"
                >
                  Buka Spreadsheet <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-sky-500 focus:outline-none"
            />

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleTestAndPull}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 font-bold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
                Tes & Tarik Data
              </button>
              <button
                type="button"
                disabled={busy || !urlInput.trim()}
                onClick={handlePush}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Kirim {records.length} Log ke Sheets
              </button>
              {scriptUrl && (
                <button
                  type="button"
                  onClick={() => {
                    onDisconnect();
                    setUrlInput("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  Putuskan
                </button>
              )}
            </div>

            <details className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5">
              <summary className="cursor-pointer font-bold text-slate-700">
                Lihat & Salin Template Code.gs (Apps Script)
              </summary>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {copiedCode ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedCode ? "Tersalin" : "Salin Code.gs"}
                </button>
              </div>
              <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[10px] leading-relaxed text-slate-200">
                {GOOGLE_APPS_SCRIPT_TEMPLATE}
              </pre>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
