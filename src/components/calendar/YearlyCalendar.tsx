"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Task } from "@/types";
import { formatDateLabel, parseISODate, toISODate } from "@/lib/time";

interface YearlyProps {
  /** Any date inside the year to display, "YYYY-MM-DD". */
  date: string;
  /** Clicking a month opens it in the Monthly view. */
  onOpenMonth: (monthISO: string) => void;
}

/**
 * High-level yearly overview: twelve month tiles showing how many tasks
 * are scheduled in each, plus the first few. Clicking a month opens the
 * Monthly view. Read-only over the same task records — no separate data.
 */
export function YearlyCalendar({ date, onOpenMonth }: YearlyProps) {
  const { tasks } = useWorkspace();

  const year = (parseISODate(date) ?? new Date()).getFullYear();
  const now = new Date();
  const currentMonthIndex =
    now.getFullYear() === year ? now.getMonth() : -1;

  const months = useMemo(() => {
    const withBlocks = (tasks ?? []).filter((task) => task.timeBlock !== null);
    return Array.from({ length: 12 }, (_, month) => {
      const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
      const monthTasks = withBlocks
        .filter((task) => task.timeBlock!.date.startsWith(prefix))
        .sort((a, b) =>
          (a.timeBlock!.date + a.timeBlock!.start).localeCompare(
            b.timeBlock!.date + b.timeBlock!.start,
          ),
        );
      return {
        month,
        monthISO: `${prefix}-01`,
        label: new Date(year, month, 1).toLocaleDateString(undefined, {
          month: "short",
        }),
        fullLabel: new Date(year, month, 1).toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        }),
        tasks: monthTasks,
      };
    });
  }, [tasks, year]);

  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">
        {year} at a glance — click a month to open the Monthly view.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {months.map((month) => (
          <button
            key={month.month}
            type="button"
            onClick={() => onOpenMonth(month.monthISO)}
            aria-label={`Open ${month.fullLabel} in the Monthly view`}
            className={`rounded-lg border bg-slate-950/30 p-2.5 text-left transition hover:border-sky-400/40 hover:bg-sky-500/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              month.month === currentMonthIndex
                ? "border-sky-400/50 bg-sky-500/5"
                : "border-white/10"
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-slate-200">
                {month.label}
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                  month.tasks.length > 0
                    ? "bg-sky-500/15 text-sky-300"
                    : "bg-white/5 text-slate-600"
                }`}
              >
                {month.tasks.length} task{month.tasks.length === 1 ? "" : "s"}
              </span>
            </div>
            <ul className="mt-1.5 space-y-0.5">
              {month.tasks.slice(0, 3).map((task: Task) => (
                <li
                  key={task.id}
                  className="truncate text-[10px] text-slate-400"
                >
                  {formatDateLabel(task.timeBlock!.date).replace(/^[A-Za-z]{3}, /, "")}{" "}
                  · {task.title}
                </li>
              ))}
              {month.tasks.length > 3 && (
                <li className="text-[10px] text-slate-600">
                  +{month.tasks.length - 3} more
                </li>
              )}
              {month.tasks.length === 0 && (
                <li className="text-[10px] text-slate-600">—</li>
              )}
            </ul>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Exported for tests/helpers: first day of a month from any date. */
export function monthStartISO(date: string): string {
  const parsed = parseISODate(date);
  if (parsed === null) return toISODate(new Date());
  return toISODate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
}
