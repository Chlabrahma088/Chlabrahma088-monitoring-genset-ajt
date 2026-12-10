"use client";

import { BadgeTone } from "@/types/genset";

interface SemiGaugeProps {
  value: number;
  min: number;
  max: number;
  displayValue: string;
  subLabel: string;
  tone: BadgeTone;
}

const STROKE_BY_TONE: Record<BadgeTone, string> = {
  emerald: "#10b981",
  sky: "#0284c7",
  amber: "#f59e0b",
  rose: "#e11d48",
};

const TEXT_BY_TONE: Record<BadgeTone, string> = {
  emerald: "text-emerald-700",
  sky: "text-sky-700",
  amber: "text-amber-700",
  rose: "text-rose-700",
};

export function SemiGauge({
  value,
  min,
  max,
  displayValue,
  subLabel,
  tone,
}: SemiGaugeProps) {
  const ratio = Math.min(1, Math.max(0, (value - min) / Math.max(1, max - min)));
  const radius = 44;
  const halfCircumference = Math.PI * radius;
  const dashOffset = halfCircumference * (1 - ratio);

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-[74px] w-[124px]">
        <svg viewBox="0 0 120 72" className="h-full w-full overflow-visible">
          <path
            d="M 16 62 A 44 44 0 0 1 104 62"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 16 62 A 44 44 0 0 1 104 62"
            fill="none"
            stroke={STROKE_BY_TONE[tone]}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={halfCircumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-200"
          />
        </svg>
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center">
          <span className="text-sm font-extrabold leading-tight text-slate-900 tabular-nums">
            {displayValue}
          </span>
          <span
            className={`text-[10px] font-bold uppercase tracking-wide ${TEXT_BY_TONE[tone]}`}
          >
            {subLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
