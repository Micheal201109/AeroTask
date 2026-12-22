"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TaskList } from "@/components/tasks/TaskList";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  formatClock,
  formatDateLabel,
  formatTimeValue,
  toISODate,
  todayISO,
} from "@/lib/time";

const cardClass = "aero-card p-4 sm:p-5";
const linkClass =
  "inline-flex min-h-11 items-center text-xs font-medium text-sky-400 transition hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70";

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * Task Home — the primary screen. Deliberately focused: your tasks, what
 * is scheduled today, and quick access to Focus. Everything else lives in
 * its own module (Calendar, Focus, Goals, Plans, Settings).
 *
 * The header now leads with a time-aware greeting and a one-line progress
 * summary, overdue scheduled tasks surface in the Today card (they were
 * previously invisible until edited), and the Focus card shows session
 * progress — all derived from records that already exist, no new data.
 */
export default function HomePage() {
  const {
    tasks,
    activeTask,
    activeTaskId,
    setActiveTask,
    openTaskDialog,
    pomodoro,
    startTimer,
    pauseTimer,
    settings,
    loading,
  } = useWorkspace();

  // The date and greeting depend on the current time. Render them after
  // mount so the static HTML never shows a build-time greeting.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  const today = now ? toISODate(now) : todayISO();
  const allTasks = tasks ?? [];
  const todaysTasks = allTasks
    .filter((task) => task.timeBlock?.date === today)
    .sort((a, b) =>
      (a.timeBlock?.start ?? "").localeCompare(b.timeBlock?.start ?? ""),
    );
  const overdueTasks = allTasks
    .filter(
      (task) =>
        !task.completed &&
        task.timeBlock !== null &&
        task.timeBlock.date < today,
    )
    .sort((a, b) =>
      `${a.timeBlock?.date ?? ""}${a.timeBlock?.start ?? ""}`.localeCompare(
        `${b.timeBlock?.date ?? ""}${b.timeBlock?.start ?? ""}`,
      ),
    );
  const openCount = allTasks.filter((task) => !task.completed).length;
  const doneCount = allTasks.length - openCount;

  const isFocus = pomodoro.mode === "focus";
  const timerRunning = pomodoro.status === "running";
  const sessionPercent =
    pomodoro.sessionTotal > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (1 - pomodoro.secondsLeft / pomodoro.sessionTotal) * 100,
            ),
          ),
        )
      : 0;

  const renderScheduledRow = (task: (typeof allTasks)[number], overdue: boolean) => {
    const isActive = task.id === activeTaskId;
    return (
      <li
        key={task.id}
        className={`task-enter flex items-center gap-2 rounded-xl border py-1 pl-3 pr-1 transition duration-200 ${
          isActive
            ? "border-sky-400/60 bg-sky-500/10"
            : overdue
              ? "border-rose-400/30 bg-rose-500/5 hover:border-rose-400/50"
              : "border-white/10 bg-slate-950/40 hover:border-white/20"
        }`}
      >
        <span
          className={`w-16 shrink-0 text-[11px] leading-snug tabular-nums ${
            overdue ? "text-rose-200/90" : "text-sky-200/80"
          }`}
        >
          {overdue && (
            <span className="block font-semibold uppercase tracking-wide">
              {formatDateLabel(task.timeBlock?.date ?? "")}
            </span>
          )}
          {formatTimeValue(task.timeBlock?.start ?? "")} –{" "}
          {formatTimeValue(task.timeBlock?.end ?? "")}
        </span>
        <button
          type="button"
          onClick={() => setActiveTask(isActive ? null : task.id)}
          aria-pressed={isActive}
          title={
            isActive
              ? "Clear as the active task"
              : "Make this the active task"
          }
          className={`min-h-11 min-w-0 flex-1 rounded-lg text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
            task.completed
              ? "text-slate-500 line-through decoration-sky-400/50"
              : "text-slate-100"
          }`}
        >
          <span className="block truncate">
            {task.title}
            {isActive && (
              <span className="ml-2 rounded-full bg-sky-500/20 px-1.5 py-0.5 align-middle text-[9px] font-semibold uppercase tracking-wide text-sky-300">
                Active
              </span>
            )}
          </span>
        </button>
        <button
          type="button"
          onClick={() => openTaskDialog({ task, prefill: null })}
          aria-label={`Edit "${task.title}"`}
          className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-sky-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
      </li>
    );
  };

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      <main className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        <AppHeader />

        {/* Greeting + progress: orientation in one glance, no numbers
            invented — every count is a real record count. */}
        <div className="aero-enter mb-6" style={{ animationDelay: "40ms" }}>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {now ? greetingForHour(now.getHours()) : "Hello"}
            {now && (
              <span className="text-slate-500"> · {formatDateLabel(today)}</span>
            )}
          </h2>
          {loading ? (
            <div className="aero-skeleton mt-3 h-4 w-56 rounded-md" aria-hidden="true" />
          ) : (
            <p className="mt-1.5 text-sm text-slate-400">
              {openCount} open · {doneCount} completed ·{" "}
              {todaysTasks.length} scheduled today
              {overdueTasks.length > 0 && (
                <span className="font-medium text-rose-300">
                  {" "}· {overdueTasks.length} overdue
                </span>
              )}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
          {/* ---------------------------------------------------- Tasks */}
          <section
            aria-labelledby="tasks-heading"
            className={`${cardClass} aero-enter`}
            style={{ animationDelay: "80ms" }}
          >
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <div>
                <h2
                  id="tasks-heading"
                  className="text-base font-semibold text-white"
                >
                  Tasks
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  The single source every calendar, plan, and goal reads from
                </p>
              </div>
              <span className="hidden shrink-0 text-[11px] text-slate-500 md:block">
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono">/</kbd>{" "}
                quick-add ·{" "}
                <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono">N</kbd>{" "}
                new task
              </span>
            </div>
            <TaskList />
          </section>

          <div className="space-y-5 lg:space-y-6">
            {/* ------------------------------------------------- Today */}
            <section
              aria-labelledby="today-heading"
              className={`${cardClass} aero-enter`}
              style={{ animationDelay: "140ms" }}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <h2
                    id="today-heading"
                    className="text-base font-semibold text-white"
                  >
                    Today
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {loading
                      ? "Loading your schedule…"
                      : `${todaysTasks.length} scheduled task${todaysTasks.length === 1 ? "" : "s"} · your local time`}
                  </p>
                </div>
                <Link href="/calendar" className={linkClass}>
                  Open Calendar →
                </Link>
              </div>

              {loading ? (
                <div className="space-y-2" role="status" aria-label="Loading today's schedule">
                  {[0, 1].map((index) => (
                    <div key={index} className="aero-skeleton h-12 rounded-xl" />
                  ))}
                </div>
              ) : todaysTasks.length === 0 && overdueTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-slate-950/30 px-4 py-6 text-center">
                  <p className="text-sm font-medium text-slate-300">
                    Nothing scheduled today
                  </p>
                  <p className="mx-auto mt-1 max-w-[16rem] text-xs leading-relaxed text-slate-500">
                    Plan your day on the calendar and it will show up here.
                  </p>
                  <Link
                    href="/calendar"
                    className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                  >
                    Open Calendar
                  </Link>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {overdueTasks.map((task) => renderScheduledRow(task, true))}
                  {todaysTasks.map((task) => renderScheduledRow(task, false))}
                </ul>
              )}
            </section>

            {/* ------------------------------------------- Focus (quick) */}
            <section
              aria-labelledby="quick-focus-heading"
              className={`${cardClass} aero-enter`}
              style={{ animationDelay: "200ms" }}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <h2
                  id="quick-focus-heading"
                  className="text-base font-semibold text-white"
                >
                  Focus
                </h2>
                <Link href="/focus" className={linkClass}>
                  Open Focus →
                </Link>
              </div>

              {activeTask ? (
                <p className="truncate text-sm font-semibold text-white">
                  {activeTask.title}
                </p>
              ) : (
                <p className="text-sm text-slate-400">No active task</p>
              )}
              <p className="mt-0.5 text-xs text-slate-400">
                {activeTask?.timeBlock
                  ? `${activeTask.timeBlock.date === today ? "Today" : activeTask.timeBlock.date} · ${formatTimeValue(
                      activeTask.timeBlock.start,
                    )} – ${formatTimeValue(activeTask.timeBlock.end)}`
                  : activeTask
                    ? "Not scheduled — focus anytime"
                    : "Activate a task to prepare the timer"}
              </p>

              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <p
                    role="timer"
                    aria-label={`${formatClock(pomodoro.secondsLeft)} remaining`}
                    className="font-mono text-3xl font-semibold tabular-nums text-white"
                  >
                    {formatClock(pomodoro.secondsLeft)}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {pomodoro.status === "running"
                      ? isFocus
                        ? "Focusing"
                        : pomodoro.longBreak
                          ? "On a long break"
                          : "On a break"
                      : pomodoro.status === "paused"
                        ? "Paused"
                        : isFocus
                          ? "Ready to focus"
                          : "Ready for a break"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {timerRunning ? (
                    <button
                      type="button"
                      onClick={pauseTimer}
                      className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-5 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startTimer}
                      className={`min-h-11 rounded-xl px-5 py-2 text-xs font-semibold shadow-md transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        isFocus
                          ? "bg-sky-500 text-white shadow-sky-500/20 hover:bg-sky-400"
                          : "bg-orange-400 text-slate-950 shadow-orange-400/20 hover:bg-orange-300"
                      }`}
                    >
                      {pomodoro.status === "paused" ? "Resume" : "Start"}
                    </button>
                  )}
                </div>
              </div>

              {/* Session progress: thirds tick away cleanly over a minute. */}
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/5"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={sessionPercent}
                aria-label="Focus session progress"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${
                    isFocus
                      ? "bg-gradient-to-r from-sky-600 to-sky-400"
                      : "bg-gradient-to-r from-orange-500 to-orange-300"
                  }`}
                  style={{ width: `${sessionPercent}%` }}
                />
              </div>

              {settings.useActiveTaskDuration === false && (
                <p className="mt-2 text-[11px] text-slate-500">
                  Active-task duration is off in Settings — the default focus
                  length is used.
                </p>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
