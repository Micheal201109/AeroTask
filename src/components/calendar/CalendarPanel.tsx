"use client";

import { useEffect, useState } from "react";
import { CalendarTimeline } from "./CalendarTimeline";
import { WeeklyTimetable } from "./WeeklyTimetable";
import { MonthlyCalendar } from "./MonthlyCalendar";
import { YearlyCalendar } from "./YearlyCalendar";
import {
  addDaysISO,
  formatDateLabel,
  parseISODate,
  startOfWeekISO,
  toISODate,
  todayISO,
} from "@/lib/time";
import { useWorkspace } from "@/context/WorkspaceContext";

export type CalendarView = "day" | "week" | "month" | "year";

const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
];

interface CalendarPanelProps {
  view: CalendarView;
  onViewChange: (view: CalendarView) => void;
}

/** Short "29 Sep – 5 Oct" style range label. */
function formatWeekRange(weekStart: string): string {
  const end = addDaysISO(weekStart, 6);
  const fmt = (value: string) => {
    const date = parseISODate(value);
    return date === null
      ? value
      : date.toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        });
  };
  return `${fmt(weekStart)} – ${fmt(end)}`;
}

/** "October 2026" style label for the month view. */
function formatMonthLabel(value: string): string {
  const date = parseISODate(value);
  return date === null
    ? value
    : date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/**
 * Header + state for the calendar card: which day/week/month/year is being
 * viewed and which layout is shown. All four views read and create the
 * same task records. `date` starts as "" so server HTML and the first
 * client render match; the local date lands after mount.
 */
export function CalendarPanel({ view, onViewChange }: CalendarPanelProps) {
  const [date, setDate] = useState("");
  const { settings } = useWorkspace();
  // Which overview to return to from the Daily view (Monthly ↔ Weekly).
  const [overviewView, setOverviewView] = useState<CalendarView>("month");

  useEffect(() => {
    setDate(todayISO());
  }, []);

  /** Switch views, remembering overview choices for the Daily back button. */
  const changeView = (next: CalendarView) => {
    if (next !== "day") setOverviewView(next);
    onViewChange(next);
  };

  const shift = (direction: number) => {
    const current = date || todayISO();
    const parsed = parseISODate(current) ?? new Date();
    if (view === "day") {
      setDate(addDaysISO(current, direction));
    } else if (view === "week") {
      setDate(addDaysISO(current, direction * 7));
    } else if (view === "month") {
      // Move one month, clamping the day (e.g. 31 Jan → 28/29 Feb).
      const target = new Date(parsed.getFullYear(), parsed.getMonth() + direction, 1);
      const daysInTarget = new Date(
        target.getFullYear(),
        target.getMonth() + 1,
        0,
      ).getDate();
      target.setDate(Math.min(parsed.getDate(), daysInTarget));
      setDate(toISODate(target));
    } else {
      const target = new Date(
        parsed.getFullYear() + direction,
        parsed.getMonth(),
        1,
      );
      setDate(toISODate(target));
    }
  };

  /** Week/Month view: clicking a day opens it in the Daily view. */
  const openDay = (dayISO: string) => {
    setDate(dayISO);
    onViewChange("day");
  };

  /** Year view: clicking a month opens it in the Monthly view. */
  const openMonth = (monthISO: string) => {
    setDate(monthISO);
    setOverviewView("month");
    onViewChange("month");
  };

  const isToday = date === todayISO();
  const label =
    view === "day"
      ? date
        ? formatDateLabel(date)
        : "\u00A0"
      : view === "week"
        ? date
          ? formatWeekRange(startOfWeekISO(date, settings.weekStartsOn))
          : "\u00A0"
        : view === "month"
          ? date
            ? formatMonthLabel(date)
            : "\u00A0"
          : date
            ? date.slice(0, 4)
            : "\u00A0";

  const shiftLabel =
    view === "day"
      ? ["Previous day", "Next day"]
      : view === "week"
        ? ["Previous week", "Next week"]
        : view === "month"
          ? ["Previous month", "Next month"]
          : ["Previous year", "Next year"];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label={shiftLabel[0]}
            className="rounded-md border border-white/10 p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <span className="min-w-[9.5rem] text-center text-sm font-medium text-slate-200">
            {label}
          </span>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label={shiftLabel[1]}
            className="rounded-md border border-white/10 p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setDate(todayISO())}
            disabled={isToday}
            className="ml-1 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Today
          </button>
        </div>

        <div
          className="flex rounded-lg bg-slate-950/60 p-1 text-xs font-medium"
          role="group"
          aria-label="Calendar view"
        >
          {VIEW_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => changeView(option.value)}
              aria-pressed={view === option.value}
              className={`rounded-md px-2.5 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                view === option.value
                  ? "bg-white/10 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {view === "day" && (
        <div>
          <div className="mb-2">
            <button
              type="button"
              onClick={() => changeView(overviewView)}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
              Back to {overviewView === "month" ? "Monthly" : "Weekly"}
            </button>
          </div>
          <CalendarTimeline date={date} />
        </div>
      )}
      {view === "week" && (
        <WeeklyTimetable date={date} onOpenDay={openDay} />
      )}
      {view === "month" && (
        <MonthlyCalendar date={date} onOpenDay={openDay} />
      )}
      {view === "year" && (
        <YearlyCalendar date={date} onOpenMonth={openMonth} />
      )}
    </div>
  );
}
