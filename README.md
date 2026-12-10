# Sistem Monitoring & Auto-Reporting Genset — PT Adaro Jasa Tirta

Aplikasi web monitoring operasional genset berbasis **Next.js 16 + TypeScript + Tailwind CSS v4 + Three.js** untuk unit **Genset 1 & 2 (500 kVA — Adaro Jasa Tirta, Auto Synchronize 6 Jam)** dan **Genset 3 (550 kVA — Diamond Hire, Manual Operation Nonstop)**.

## Fitur Utama
- **3D Single Line Diagram (SLD) Digital Twin** (Three.js + toggle 2D SLD) dengan aliran daya animasi & pemilihan unit langsung.
- **Form Input Telemetry Lapangan**: 6 Pengecekan Equipment + upload foto bukti, Parameter Generator (otomatis rumus 3-phase `(\u221a3 \u00d7 V \u00d7 I \u00d7 Cos \u03c6) / 1000` untuk GS-3), Parameter Engine, Shift Kerja, Downtime, dan Tracking BBM.
- **PM Countdown (250 / 500 / 1000 Jam)** otomatis dari Hour Meter.
- **Dashboard Analisa & Grafik Multi-Unit** (3 garis terpisah GS-1/GS-2/GS-3), Availability SLA (%), Drift Analysis, dan Rekap Temuan.
- **Laporan Bulanan Siap Cetak / PDF**, Export Excel (`.xlsx`), CSV, Backup JSON, Ringkasan WhatsApp, serta Sync Google Sheets.
- **Role Operator vs Supervisor (PIN)** + konfigurasi ambang batas alarm per unit & Auto-Alert Telegram Bot.
- **Siap Cloud Database Supabase PostgreSQL** (lihat `supabase/schema.sql`).

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Menghubungkan Cloud Database Supabase (Opsional)
1. Jalankan SQL pada file `supabase/schema.sql` di Supabase SQL Editor.
2. Tambahkan environment variables berikut di Vercel / `.env.local`:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
