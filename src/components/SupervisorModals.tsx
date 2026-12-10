"use client";

import { useState } from "react";
import {
  Bell,
  Database,
  KeyRound,
  Lock,
  Send,
  Settings,
  ShieldCheck,
  Sliders,
  User,
  X,
} from "lucide-react";
import { GENSET_UNITS } from "@/lib/gensetSpecs";
import { GensetId, PlantSettings, UnitThresholds } from "@/types/genset";

interface RoleLoginModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (actorName: string) => void;
}

export function RoleLoginModal({
  open,
  onClose,
  onAuthenticated,
}: RoleLoginModalProps) {
  const [actorName, setActorName] = useState("Supervisor WTP");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async () => {
    if (!pin.trim()) {
      setError("Masukkan PIN Supervisor.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          pin: pin.trim(),
          actorName: actorName.trim() || "Supervisor WTP",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        actorName?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "PIN Supervisor tidak sesuai.");
        return;
      }
      setPin("");
      onAuthenticated(data.actorName || actorName.trim() || "Supervisor WTP");
      onClose();
    } catch {
      setError("Gagal menghubungi server autentikasi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Login Mode Supervisor
              </h3>
              <p className="text-[11px] text-slate-500">
                Verifikasi server-side (HttpOnly session + Audit Trail)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Nama Supervisor (Untuk Audit Log)
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Contoh: Hendra (Spv WTP)"
                value={actorName}
                onChange={(e) => setActorName(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3 pl-9 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              PIN Supervisor
            </label>
            <input
              type="password"
              inputMode="numeric"
              placeholder="••••"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-center font-mono text-lg font-black tracking-[0.4em] text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="mt-2 text-xs font-bold text-rose-600">{error}</p>
        )}

        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
          PIN default awal: <strong className="font-mono text-slate-800">1234</strong>{" "}
          (diverifikasi di server, dapat diubah di menu Pengaturan).
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {busy ? "Memverifikasi..." : "Aktifkan Supervisor"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface PlantSettingsModalProps {
  open: boolean;
  settings: PlantSettings;
  supabaseEnabled: boolean;
  onClose: () => void;
  onSaveSettings: (next: PlantSettings) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function PlantSettingsModal({
  open,
  settings,
  supabaseEnabled,
  onClose,
  onSaveSettings,
  onNotify,
}: PlantSettingsModalProps) {
  const [draft, setDraft] = useState<PlantSettings>(settings);
  const [activeUnit, setActiveUnit] = useState<GensetId>("GS-1");
  const [testingAlert, setTestingAlert] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [changingPin, setChangingPin] = useState(false);

  if (!open) return null;

  const th = draft.thresholds[activeUnit];

  const updateTh = (key: keyof UnitThresholds, val: number) => {
    setDraft((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        [activeUnit]: {
          ...prev.thresholds[activeUnit],
          [key]: val,
        },
      },
    }));
  };

  const handleTestTelegram = async () => {
    setTestingAlert(true);
    try {
      const res = await fetch("/api/alert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          botToken: draft.telegramBotToken,
          chatId: draft.telegramChatId,
          message:
            "*[TES ALERT]* Sistem Monitoring Genset PT Adaro Jasa Tirta terhubung ke Telegram.",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (data.ok) {
        onNotify("Pesan tes berhasil dikirim ke Telegram!");
      } else {
        onNotify(
          `Gagal kirim tes Telegram: ${data.error ?? "Periksa Token/Chat ID"}`
        );
      }
    } catch {
      onNotify("Gagal menghubungi endpoint alert Telegram.");
    } finally {
      setTestingAlert(false);
    }
  };

  const handleChangePin = async () => {
    if (!currentPin.trim() || newPin.trim().length < 4) {
      onNotify("Isi PIN lama dan PIN baru minimal 4 karakter.");
      return;
    }
    setChangingPin(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "changePin",
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        onNotify(data.error ?? "Gagal mengubah PIN Supervisor.");
      } else {
        setCurrentPin("");
        setNewPin("");
        onNotify("PIN Supervisor berhasil diperbarui di server.");
      }
    } catch {
      onNotify("Gagal terhubung ke server.");
    } finally {
      setChangingPin(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Pengaturan Supervisor — Threshold, PM & Keamanan
              </h3>
              <p className="text-xs text-slate-500">
                Dilindungi sesi server-side + otomatis tercatat pada Audit Trail
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[68vh] space-y-5 overflow-y-auto pr-1 text-xs">
          {/* Cloud Database Status */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-3 ${
              supabaseEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-sky-200 bg-sky-50 text-sky-950"
            }`}
          >
            <Database className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-extrabold">
                Status Cloud Database:{" "}
                {supabaseEnabled
                  ? "Supabase PostgreSQL Aktif (Multi-Device Sync)"
                  : "Mode Lokal / Browser Storage (Siap Upgrade Supabase)"}
              </div>
              {!supabaseEnabled && (
                <p className="mt-0.5 text-[11px] leading-relaxed">
                  Jalankan <code>supabase/schema.sql</code> di proyek Supabase
                  lalu tambahkan <code>SUPABASE_URL</code> dan{" "}
                  <code>SUPABASE_SERVICE_ROLE_KEY</code> di Vercel Environment
                  Variables untuk sinkronisasi permanen.
                </p>
              )}
            </div>
          </div>

          {/* Per-Unit Alarm Thresholds & PM */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <Sliders className="h-3.5 w-3.5 text-sky-600" />
                Ambang Batas Alarm & Jadwal PM per Unit
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {(["GS-1", "GS-2", "GS-3"] as GensetId[]).map((uid) => (
                  <button
                    key={uid}
                    type="button"
                    onClick={() => setActiveUnit(uid)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                      activeUnit === uid
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-white"
                    }`}
                  >
                    {GENSET_UNITS[uid].name}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  ["oilWarnKpa", "Oil Warn (kPa)"],
                  ["oilCritKpa", "Oil Kritis (kPa)"],
                  ["tempWarnC", "Temp Warn (°C)"],
                  ["tempCritC", "Temp Overheat (°C)"],
                  ["voltMin", "Volt Min (V)"],
                  ["voltMax", "Volt Max (V)"],
                  ["freqMin", "Freq Min (Hz)"],
                  ["freqMax", "Freq Max (Hz)"],
                  ["fuelLowPct", "BBM Rendah (%)"],
                  ["pmIntervalHours", "Interval PM (Jam)"],
                  ["lastServiceHm", "HM Service Terakhir"],
                  ...(GENSET_UNITS[activeUnit].hasBatteryVdc
                    ? ([["battMinVdc", "Batt Min (VDC)"]] as const)
                    : []),
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600">
                    {label}
                  </label>
                  <input
                    type="number"
                    step={
                      key.includes("freq") || key.includes("batt") ? "0.1" : "1"
                    }
                    value={th[key]}
                    onChange={(e) => updateTh(key, Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 font-bold text-slate-900 tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Telegram Auto-Alert */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-extrabold text-slate-900">
                <Bell className="h-3.5 w-3.5 text-amber-600" />
                Notifikasi Alarm Kritis Otomatis (Telegram Bot)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.autoAlertCritical}
                  onChange={(e) =>
                    setDraft({ ...draft, autoAlertCritical: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Aktifkan Auto-Alert
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600">
                  Telegram Bot Token
                </label>
                <input
                  type="password"
                  placeholder="123456789:AAH..."
                  value={draft.telegramBotToken}
                  onChange={(e) =>
                    setDraft({ ...draft, telegramBotToken: e.target.value })
                  }
                  className="h-9 w-full rounded-lg border border-slate-300 px-2.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600">
                  Telegram Group / Chat ID
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="-1001234567890"
                    value={draft.telegramChatId}
                    onChange={(e) =>
                      setDraft({ ...draft, telegramChatId: e.target.value })
                    }
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5"
                  />
                  <button
                    type="button"
                    disabled={
                      testingAlert ||
                      !draft.telegramBotToken ||
                      !draft.telegramChatId
                    }
                    onClick={handleTestTelegram}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-sky-600 px-3 text-[11px] font-bold text-white hover:bg-sky-700 disabled:opacity-40"
                  >
                    <Send className="h-3 w-3" />
                    Tes
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Server-Side PIN Change */}
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 font-extrabold text-slate-900">
              <Lock className="h-3.5 w-3.5 text-slate-600" />
              Ubah PIN Supervisor (Disimpan Aman di Server)
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600">
                  PIN Lama
                </label>
                <input
                  type="password"
                  placeholder="••••"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  className="h-9 w-32 rounded-lg border border-slate-300 px-2.5 font-mono font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600">
                  PIN Baru (min 4)
                </label>
                <input
                  type="password"
                  placeholder="••••"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="h-9 w-32 rounded-lg border border-slate-300 px-2.5 font-mono font-bold"
                />
              </div>
              <button
                type="button"
                disabled={changingPin}
                onClick={handleChangePin}
                className="h-9 rounded-lg bg-slate-800 px-3.5 text-[11px] font-bold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {changingPin ? "Menyimpan..." : "Update PIN"}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={async () => {
              await onSaveSettings(draft);
              onClose();
            }}
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    </div>
  );
}
