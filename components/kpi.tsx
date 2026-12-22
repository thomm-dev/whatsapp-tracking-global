import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "emerald" | "sky" | "amber" | "violet" | "slate" | "cyan" | "rose";

const toneClasses: Record<Tone, { iconBg: string; icon: string }> = {
  emerald: { iconBg: "bg-emerald-50", icon: "text-emerald-600" },
  sky: { iconBg: "bg-sky-50", icon: "text-sky-600" },
  amber: { iconBg: "bg-amber-50", icon: "text-amber-600" },
  violet: { iconBg: "bg-violet-50", icon: "text-violet-600" },
  slate: { iconBg: "bg-slate-100", icon: "text-slate-500" },
  cyan: { iconBg: "bg-cyan-50", icon: "text-cyan-600" },
  rose: { iconBg: "bg-rose-50", icon: "text-rose-600" },
};

interface KpiCardProps {
  label: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  tone: Tone;
  children?: ReactNode;
}

export function KpiCard({ label, value, subtitle, icon: Icon, tone, children }: KpiCardProps) {
  const classes = toneClasses[tone];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${classes.iconBg}`}>
            <Icon className={`h-4 w-4 ${classes.icon}`} />
          </span>
          <span className="text-sm font-medium text-slate-600">{label}</span>
        </div>
        {children}
      </div>

      <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}

interface SparklineProps {
  values: number[];
  stroke?: string;
}

export function Sparkline({ values, stroke = "#0f172a" }: SparklineProps) {
  if (values.length < 2) {
    return <div className="h-8 w-24" />;
  }

  const width = 96;
  const height = 32;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - 2 - ((value - min) / range) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface StackedSegment {
  label: string;
  value: number;
  className: string;
}

export function StackedBar({ segments }: { segments: StackedSegment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  if (total === 0) {
    return <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100" />;
  }

  return (
    <div className="flex h-2 w-24 overflow-hidden rounded-full" title={segments.map((s) => `${s.label}: ${s.value}`).join(" • ")}>
      {segments
        .filter((segment) => segment.value > 0)
        .map((segment) => (
          <div
            key={segment.label}
            className={segment.className}
            style={{ width: `${(segment.value / total) * 100}%` }}
          />
        ))}
    </div>
  );
}
