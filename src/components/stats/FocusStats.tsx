"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  addDaysISO,
  parseISODate,
  startOfWeekISO,
  todayISO,
} from "@/lib/time";

const toMinutes = (seconds: number) => Math.round(seconds / 60);

interface DayTotal {
  date: string;
  label: string;
  seconds: number;
}

/**
 * Statistics derived exclusively from completed focus sessions stored in
 * IndexedDB — no estimates, no invented data.
 */
export function FocusStats() {
  const { sessions, settings } = useWorkspace();

  const stats = useMemo(() => {
    const list = sessions ?? [];
    const totalSeconds = list.reduce((sum, s) => sum + s.duration, 0);

    const today = todayISO();
    const days: DayTotal[] = Array.from({ length: 7 }, (_, index) => {
      const date = addDaysISO(today, index - 6);
      const parsed = parseISODate(date);
      const label =
        parsed === null
          ? date
          : parsed.toLocaleDateString(undefined, { weekday: "short" });
      const seconds = list
        .filter((session) => session.date === date)
        .reduce((sum, session) => sum + session.duration, 0);
      return { date, label, seconds };
    });

    const weekStart = startOfWeekISO(today, settings.weekStartsOn);
    const weekEnd = addDaysISO(weekStart, 6);
    const weekSeconds = list
      .filter((session) => session.date >= weekStart && session.date <= weekEnd)
      .reduce((sum, session) => sum + session.duration, 0);

    const maxDaySeconds = Math.max(1, ...days.map((d) => d.seconds));

    return {
      totalSeconds,
      count: list.length,
      weekSeconds,
      days,
      maxDaySeconds,
      today,
      loaded: sessions !== undefined,
    };
  }, [sessions, settings.weekStartsOn]);

  if (!stats.loaded) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Loading statistics…
      </p>
    );
  }

  if (stats.count === 0) {
    return (
      <p className="rounded-lg border border-dashed border-white/10 px-3 py-6 text-center text-sm text-slate-500">
        No focus sessions recorded yet — finish a focus timer and the trend
        will appear here.
      </p>
    );
  }

  return (
    <div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-white/10 bg-slate-950/40 px-4 py-3">
          <dt className="text-xs text-slate-500">Total focus time</dt>
          <dd className="mt-1 text-xl font-semibold text-white tabular-nums">
            {toMinutes(stats.totalSeconds)} min
          </dd>
        </div>
        <div className="rounded-lg border border-white/10 bg-slate-950/40 px-4 py-3">
          <dt className="text-xs text-slate-500">Completed pomodoros</dt>
          <dd className="mt-1 text-xl font-semibold text-white tabular-nums">
            {stats.count}
          </dd>
        </div>
        <div className="rounded-lg border border-white/10 bg-slate-950/40 px-4 py-3">
          <dt className="text-xs text-slate-500">
            Focus this week (
            {settings.weekStartsOn === "monday" ? "Mon–Sun" : "Sun–Sat"})
          </dt>
          <dd className="mt-1 text-xl font-semibold text-white tabular-nums">
            {toMinutes(stats.weekSeconds)} min
          </dd>
        </div>
      </dl>

      <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        Last 7 days
      </h3>
      <ul className="mt-2 space-y-1.5">
        {stats.days.map((day) => {
          const isToday = day.date === stats.today;
          return (
            <li key={day.date} className="flex items-center gap-3 text-xs">
              <span
                className={`w-10 shrink-0 ${
                  isToday
                    ? "font-semibold text-orange-300"
                    : "text-slate-400"
                }`}
              >
                {day.label}
              </span>
              <span
                className="h-4 flex-1 overflow-hidden rounded bg-white/5"
                aria-hidden="true"
              >
                <span
                  className={`block h-full rounded transition-[width] duration-500 ${
                    isToday
                      ? "bg-gradient-to-r from-orange-400/90 to-pink-400/80"
                      : "bg-gradient-to-r from-sky-600/90 to-sky-400/80"
                  }`}
                  style={{
                    width: `${Math.round((day.seconds / stats.maxDaySeconds) * 100)}%`,
                  }}
                />
              </span>
              <span className="w-16 shrink-0 text-right text-slate-400 tabular-nums">
                {toMinutes(day.seconds)} min
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
