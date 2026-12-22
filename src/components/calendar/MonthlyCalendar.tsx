"use client";

import { useMemo } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Task } from "@/types";
import {
  addDaysISO,
  formatDateLabel,
  formatTimeValue,
  parseISODate,
  startOfWeekISO,
  toISODate,
  toTimeValue,
  todayISO,
} from "@/lib/time";

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUNDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface MonthProps {
  /** Any date inside the month to display, "YYYY-MM-DD". */
  date: string;
  /** Clicking a day opens it in the Daily view. */
  onOpenDay: (dayISO: string) => void;
}

/**
 * Simple monthly overview: one cell per day showing that day's scheduled
 * tasks. Clicking a day opens it in the Daily view; the cell's "+" creates
 * a task on that date via the shared task dialog. Same task records as
 * every other view.
 */
export function MonthlyCalendar({ date, onOpenDay }: MonthProps) {
  const { tasks, openTaskDialog, settings, activeTaskId } = useWorkspace();

  const weekStartsOn = settings.weekStartsOn;
  const dayNames = weekStartsOn === "monday" ? DAY_NAMES : SUNDAY_NAMES;

  const { gridDays, monthLabel, isSameMonth } = useMemo(() => {
    const parsed = parseISODate(date) ?? new Date();
    const year = parsed.getFullYear();
    const month = parsed.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Grid starts at the week (per settings) containing the 1st.
    const offsetISO = startOfWeekISO(toISODate(first), weekStartsOn);
    const offsetDays = Math.round(
      (first.getTime() - (parseISODate(offsetISO) ?? first).getTime()) /
        86_400_000,
    );
    const rows = Math.ceil((offsetDays + daysInMonth) / 7);
    const cells = Array.from({ length: rows * 7 }, (_, index) =>
      addDaysISO(offsetISO, index),
    );

    return {
      gridDays: cells,
      monthLabel: first.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      }),
      isSameMonth: (iso: string) =>
        iso.slice(0, 7) === toISODate(first).slice(0, 7),
    };
  }, [date, weekStartsOn]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks ?? []) {
      const block = task.timeBlock;
      if (block === null) continue;
      const list = map.get(block.date);
      if (list) list.push(task);
      else map.set(block.date, [task]);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        (a.timeBlock?.start ?? "").localeCompare(b.timeBlock?.start ?? ""),
      );
    }
    return map;
  }, [tasks]);

  const createOn = (dayISO: string) => {
    openTaskDialog({
      task: null,
      prefill: {
        date: dayISO,
        start: "10:00",
        end: toTimeValue(Math.min(10 * 60 + settings.defaultTaskDuration, 1439)),
      },
    });
  };

  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">
        {monthLabel} — click a day to open the Daily view, or + to schedule a
        task on that date.
      </p>
      <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[560px] grid-cols-7 gap-1.5">
        {dayNames.map((name) => (
          <div
            key={name}
            className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500"
          >
            {name}
          </div>
        ))}

        {gridDays.map((dayISO) => {
          const inMonth = isSameMonth(dayISO);
          const dayTasks = tasksByDay.get(dayISO) ?? [];
          const isToday = dayISO === todayISO();
          const isSelected = dayISO === date;
          return (
            <div
              key={dayISO}
              className={`relative min-h-24 rounded-lg border p-1.5 transition hover:border-sky-400/40 ${
                isToday
                  ? "border-sky-400/50 bg-sky-500/5"
                  : "border-white/10 bg-slate-950/30"
              } ${
                isSelected && !isToday
                  ? "ring-1 ring-sky-400/60 bg-sky-500/5"
                  : ""
              } ${inMonth ? "" : "opacity-40"}`}
            >
              <div className="flex items-start justify-between gap-1">
                <button
                  type="button"
                  onClick={() => onOpenDay(dayISO)}
                  aria-label={`Open ${formatDateLabel(dayISO)} in the Daily view`}
                  className={`rounded px-1.5 text-sm font-semibold transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    isToday
                      ? "bg-sky-500/20 text-sky-300"
                      : isSelected
                        ? "text-sky-300"
                        : "text-slate-300"
                  }`}
                >
                  {Number(dayISO.slice(8, 10))}
                </button>
                <button
                  type="button"
                  onClick={() => createOn(dayISO)}
                  aria-label={`Create a task on ${formatDateLabel(dayISO)}`}
                  title="Create task on this day"
                  className="rounded p-0.5 text-slate-500 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              </div>

              <ul className="mt-0.5 space-y-0.5">
                {dayTasks.slice(0, 2).map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpenDay(dayISO)}
                      aria-label={`${task.title}, ${formatTimeValue(
                        task.timeBlock?.start ?? "",
                      )} – ${formatTimeValue(task.timeBlock?.end ?? "")}`}
                      className={`block w-full truncate rounded px-1 py-0.5 text-left text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        task.completed
                          ? "bg-slate-800/60 text-slate-500 line-through"
                          : task.id === activeTaskId
                            ? "bg-sky-500/40 text-white"
                            : "bg-sky-500/15 text-sky-100 hover:bg-sky-500/25"
                      }`}
                    >
                      {task.title}
                    </button>
                  </li>
                ))}
                {dayTasks.length > 2 && (
                  <li className="px-1 text-[10px] text-slate-500">
                    +{dayTasks.length - 2} more
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}
