"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Task } from "@/types";
import {
  addDaysISO,
  formatDateLabel,
  formatTimeValue,
  parseTime,
  startOfWeekISO,
  toTimeValue,
  todayISO,
} from "@/lib/time";

const MONDAY_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUNDAY_FIRST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface DayBlock {
  task: Task;
  startMin: number;
}

/**
 * Simple weekly timetable: one column per day (Monday–Sunday or
 * Sunday–Saturday, per settings), time blocks listed underneath. Clicking
 * a day opens it in the Daily view; each block can be selected as active
 * (same as the daily timeline) or edited in place via the shared task
 * dialog. All data comes from the same task records.
 */
export function WeeklyTimetable({
  date,
  onOpenDay,
}: {
  date: string;
  onOpenDay: (dayISO: string) => void;
}) {
  const {
    tasks,
    activeTaskId,
    setActiveTask,
    openTaskDialog,
    settings,
    copyWeekToNext,
  } = useWorkspace();

  const weekStartsOn = settings.weekStartsOn;
  const dayNames = weekStartsOn === "monday" ? MONDAY_FIRST : SUNDAY_FIRST;
  const weekStart = startOfWeekISO(date || todayISO(), weekStartsOn);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDaysISO(weekStart, index)),
    [weekStart],
  );

  const blocksByDay = useMemo(() => {
    const map = new Map<string, DayBlock[]>();
    for (const day of days) map.set(day, []);
    for (const task of tasks ?? []) {
      const block = task.timeBlock;
      if (block === null) continue;
      const list = map.get(block.date);
      if (!list) continue; // falls outside the displayed week
      list.push({ task, startMin: parseTime(block.start) ?? 0 });
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startMin - b.startMin);
    }
    return map;
  }, [tasks, days]);

  const hasAnyBlock = [...blocksByDay.values()].some((list) => list.length > 0);
  const weekTaskCount = [...blocksByDay.values()].reduce(
    (sum, list) => sum + list.length,
    0,
  );

  // Copy This Week → Next Week: two-step confirm, then every scheduled
  // task of the displayed week is recreated +7 days as a fresh plan.
  const [confirmCopy, setConfirmCopy] = useState(false);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const handleCopyWeek = async () => {
    if (!confirmCopy) {
      setConfirmCopy(true);
      setCopyMsg(null);
      return;
    }
    setConfirmCopy(false);
    const count = await copyWeekToNext(weekStart);
    if (count === null) return;
    setCopyMsg(
      count === 0
        ? "No scheduled tasks in this week to copy."
        : `Copied ${count} task${count === 1 ? "" : "s"} to next week — fresh and editable.`,
    );
  };

  return (
    <div className="overflow-x-auto pb-1">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {weekTaskCount} scheduled task{weekTaskCount === 1 ? "" : "s"} in
          this week
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {copyMsg && (
            <span role="status" className="text-[11px] text-sky-300">
              {copyMsg}
            </span>
          )}
          {confirmCopy && (
            <button
              type="button"
              onClick={() => setConfirmCopy(false)}
              className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyWeek()}
            aria-label="Copy this week to next week"
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              confirmCopy
                ? "bg-sky-500 text-white"
                : "border border-sky-400/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
            }`}
          >
            {confirmCopy
              ? `Copy ${weekTaskCount} task${weekTaskCount === 1 ? "" : "s"} to next week?`
              : "Copy to next week"}
          </button>
        </div>
      </div>
      <div className="grid min-w-[560px] grid-cols-7 gap-1.5">
        {days.map((dayISO, index) => {
          const isToday = dayISO === todayISO();
          const isSelected = dayISO === date;
          const dayNumber = Number(dayISO.slice(8, 10));
          const blocks = blocksByDay.get(dayISO) ?? [];

          return (
            <div
              key={dayISO}
              className={`rounded-lg border p-1.5 transition hover:border-sky-400/40 ${
                isToday
                  ? "border-sky-400/50 bg-sky-500/5"
                  : "border-white/10 bg-slate-950/30"
              } ${
                isSelected && !isToday
                  ? "bg-sky-500/5 ring-1 ring-sky-400/50"
                  : ""
              }`}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenDay(dayISO)}
                  aria-label={`Open ${formatDateLabel(dayISO)} in the Daily view`}
                  className={`min-w-0 flex-1 rounded text-center text-[11px] font-semibold uppercase tracking-wide transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    isToday
                      ? "text-sky-300"
                      : isSelected
                        ? "text-sky-300/90"
                        : "text-slate-400"
                  }`}
                >
                  {dayNames[index]}{" "}
                  <span className="font-normal text-slate-500">{dayNumber}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openTaskDialog({
                      task: null,
                      prefill: {
                        date: dayISO,
                        start: "10:00",
                        end: toTimeValue(
                          Math.min(
                            10 * 60 + settings.defaultTaskDuration,
                            24 * 60 - 1,
                          ),
                        ),
                      },
                    })
                  }
                  aria-label={`Create a task on ${formatDateLabel(dayISO)}`}
                  title="Create task on this day"
                  className="rounded p-0.5 text-slate-500 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5"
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
              <ul className="mt-1.5 min-h-16 space-y-1">
                {blocks.length === 0 && (
                  <li
                    className="text-center text-[10px] text-slate-600"
                    aria-hidden="true"
                  >
                    —
                  </li>
                )}
                {blocks.map(({ task }) => {
                  const isSelected = task.id === activeTaskId;
                  return (
                    <li key={task.id}>
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTask(isSelected ? null : task.id)
                          }
                          aria-pressed={isSelected}
                          aria-label={`${task.title}, ${formatTimeValue(
                            task.timeBlock?.start ?? "",
                          )} to ${formatTimeValue(
                            task.timeBlock?.end ?? "",
                          )}. Select as the active task.`}
                          className={`w-full rounded-md border py-1 pl-1.5 pr-6 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                            task.completed
                              ? "border-white/10 bg-slate-800/60 opacity-60"
                              : isSelected
                                ? "border-sky-300 bg-sky-500/30"
                                : "border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25"
                          }`}
                        >
                          <span
                            className={`block truncate text-[11px] font-medium ${
                              task.completed
                                ? "text-slate-400 line-through"
                                : "text-sky-100"
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="block truncate text-[10px] text-sky-200/70">
                            {formatTimeValue(task.timeBlock?.start ?? "")} –{" "}
                            {formatTimeValue(task.timeBlock?.end ?? "")}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openTaskDialog({ task, prefill: null })}
                          aria-label={`Edit "${task.title}"`}
                          title="Edit task"
                          className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-sky-200/70 opacity-70 transition hover:bg-white/10 hover:text-sky-100 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-3 w-3"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {!hasAnyBlock && (
        <p className="mt-3 text-center text-xs text-slate-500">
          No time blocks this week yet — click a day&rsquo;s + to schedule
          one.
        </p>
      )}
    </div>
  );
}
