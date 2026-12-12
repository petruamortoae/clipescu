"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ReferenceDot, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { count, percent } from "@/lib/analytics/labels";
import { chartDraw } from "@/lib/motion/presets";

const AXIS = { fill: "var(--color-muted)", fontSize: 12 };
const TOOLTIP = {
  contentStyle: {
    background: "var(--color-surface)",
    border: "1px solid var(--color-border)",
    borderRadius: 12,
    color: "var(--color-text)",
  },
  labelStyle: { color: "var(--color-muted)" },
  itemStyle: { color: "var(--color-text)" },
};

type LengthBar = { label: string; value: number | null; clips: number };

/** One measure by clip length. The best bar stands out; small groups have no bar. */
export function LengthChart({ bars, decimals = 0 }: { bars: LengthBar[]; decimals?: number }) {
  const best = Math.max(...bars.map(({ value }) => value ?? 0));
  const data = bars.map(({ label, value }) => ({
    label,
    value: value ?? 0,
    text: value === null ? "Date insuficiente" : percent(value, decimals),
    fill: value === best ? "var(--color-primary)" : "var(--color-accent)",
  }));
  return (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 24, right: 0, left: 0, bottom: 0 }}>
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} />
          <YAxis hide domain={[0, "dataMax"]} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={72} {...chartDraw}>
            <LabelList dataKey="text" position="top" fill="var(--color-text)" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

type Day = { day: string; value: number };
const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("ro-RO", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

type ResultsChartProps = { days: Day[]; baseline: number; start: string; label: string };

/** Daily results against a usual day. */
export function ResultsChart({ days, baseline, start, label }: ResultsChartProps) {
  return (
    <div className="h-72">
      <ResponsiveContainer>
        <AreaChart data={days} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="day"
            tickFormatter={shortDay}
            tick={AXIS}
            tickLine={false}
            minTickGap={24}
            axisLine={{ stroke: "var(--color-border)" }}
          />
          <YAxis tickFormatter={(value: number) => count(value)} tick={AXIS} tickLine={false} axisLine={false} width={56} />
          <Tooltip
            {...TOOLTIP}
            labelFormatter={(day) => shortDay(String(day))}
            formatter={(value) => [count(Number(value)), label]}
          />
          <Area
            dataKey="value"
            type="monotone"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            fill="var(--color-primary)"
            fillOpacity={0.12}
            {...chartDraw}
          />
          <ReferenceLine
            y={baseline}
            stroke="var(--color-text)"
            strokeDasharray="6 6"
            label={{ value: "O zi obișnuită", position: "insideBottomLeft", fill: "var(--color-text)", fontSize: 12 }}
          />
          <ReferenceLine
            x={start}
            stroke="var(--color-accent)"
            label={{ value: "Start campanie", position: "insideTopRight", fill: "var(--color-text)", fontSize: 12 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** The second with the biggest drop. The first 3 are the opening, which is the skip rate. */
function biggestDrop(retention: number[]): number | null {
  let at: number | null = null;
  for (let second = 4; second < retention.length; second++) {
    const drop = retention[second - 1] - retention[second];
    if (drop > 0 && (at === null || drop > retention[at - 1] - retention[at])) at = second;
  }
  return at;
}

export function RetentionChart({ retention }: { retention: number[] }) {
  const data = retention.map((value, second) => ({ second, value }));
  const drop = biggestDrop(retention);
  return (
    <div className="flex flex-col gap-2">
      <div className="h-48">
        <ResponsiveContainer>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis dataKey="second" type="number" domain={[0, "dataMax"]} tickFormatter={(second) => `${second} s`} tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} />
            <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={AXIS} tickLine={false} axisLine={false} width={44} />
            <Tooltip {...TOOLTIP} labelFormatter={(second) => `Secunda ${second}`} formatter={(value) => [`${value}%`, "Se uită încă"]} />
            <Area dataKey="value" stroke="var(--color-accent)" strokeWidth={2.5} fill="var(--color-accent)" fillOpacity={0.15} {...chartDraw} />
            {drop !== null && (
              <ReferenceDot x={drop} y={retention[drop]} r={6} fill="var(--color-danger)" stroke="var(--color-bg)" strokeWidth={2} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {drop !== null && (
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden className="size-2.5 rounded-pill bg-danger" />
          La secunda {drop} pleacă cei mai mulți: {retention[drop - 1]}% → {retention[drop]}%.
        </p>
      )}
    </div>
  );
}
