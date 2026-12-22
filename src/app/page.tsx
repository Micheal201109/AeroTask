"use client";

import Link from "next/link";
import { TaskList } from "@/components/tasks/TaskList";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatClock, formatTimeValue, todayISO } from "@/lib/time";

const cardClass =
  "rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20";

/**
 * Task Home — the primary screen. Deliberately focused: your tasks, what
 * is scheduled today, and quick access to Focus. Everything else lives in
 * its own module (Calendar, Focus, Goals, Plans, Settings).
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
  } = useWorkspace();

  const today = todayISO();
  const todaysTasks = (tasks ?? [])
    .filter((task) => task.timeBlock?.date === today)
    .sort((a, b) =>
      (a.timeBlock?.start ?? "").localeCompare(b.timeBlock?.start ?? ""),
    );

  const isFocus = pomodoro.mode === "focus";
  const timerRunning = pomodoro.status === "running";

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          {/* ---------------------------------------------------- Tasks */}
          <section
            aria-labelledby="tasks-heading"
            className={cardClass}
          >
            <div className="mb-4">
              <h2
                id="tasks-heading"
                className="text-base font-semibold text-white"
              >
                Tasks
              </h2>
              <p className="text-xs text-slate-500">
                The single source every calendar, plan, and goal reads from
              </p>
            </div>
            <TaskList />
          </section>

          <div className="space-y-6">
            {/* ------------------------------------------------- Today */}
            <section aria-labelledby="today-heading" className={cardClass}>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <div>
                  <h2
                    id="today-heading"
                    className="text-base font-semibold text-white"
                  >
                    Today
                  </h2>
                  <p className="text-xs text-slate-500">
                    {todaysTasks.length} scheduled task
                    {todaysTasks.length === 1 ? "" : "s"} · your local time
                  </p>
                </div>
                <Link
                  href="/calendar"
                  className="text-xs font-medium text-sky-400 transition hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  Open Calendar →
                </Link>
              </div>

              {todaysTasks.length === 0 ? (
                <p className="rounded-lg border border-dashed border-white/10 px-3 py-5 text-center text-xs text-slate-500">
                  Nothing scheduled today — create a task from the Calendar
                  to plan your day.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {todaysTasks.map((task) => {
                    const isActive = task.id === activeTaskId;
                    return (
                      <li
                        key={task.id}
                        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition ${
                          isActive
                            ? "border-sky-400/60 bg-sky-500/10"
                            : "border-white/10 bg-slate-950/40 hover:border-white/20"
                        }`}
                      >
                        <span className="w-24 shrink-0 text-xs tabular-nums text-sky-200/80">
                          {formatTimeValue(task.timeBlock?.start ?? "")} –{" "}
                          {formatTimeValue(task.timeBlock?.end ?? "")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTask(isActive ? null : task.id)
                          }
                          aria-pressed={isActive}
                          title={
                            isActive
                              ? "Clear as the active task"
                              : "Make this the active task"
                          }
                          className={`min-w-0 flex-1 truncate rounded text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                            task.completed
                              ? "text-slate-500 line-through"
                              : "text-slate-100"
                          }`}
                        >
                          {task.title}
                          {isActive && (
                            <span className="ml-2 rounded-full bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-300">
                              Active
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openTaskDialog({ task, prefill: null })
                          }
                          aria-label={`Edit "${task.title}"`}
                          className="rounded-md p-1 text-slate-500 transition hover:bg-white/10 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* ------------------------------------------- Focus (quick) */}
            <section aria-labelledby="quick-focus-heading" className={cardClass}>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h2
                  id="quick-focus-heading"
                  className="text-base font-semibold text-white"
                >
                  Focus
                </h2>
                <Link
                  href="/focus"
                  className="text-xs font-medium text-sky-400 transition hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                >
                  Open Focus →
                </Link>
              </div>

              {activeTask ? (
                <p className="truncate text-sm font-semibold text-white">
                  {activeTask.title}
                </p>
              ) : (
                <p className="text-sm text-slate-500">No active task</p>
              )}
              <p className="mt-0.5 text-xs text-slate-500">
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
                      className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startTimer}
                      className={`rounded-lg px-4 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        isFocus
                          ? "bg-sky-500 text-white hover:bg-sky-400"
                          : "bg-orange-400 text-slate-950 hover:bg-orange-300"
                      }`}
                    >
                      {pomodoro.status === "paused" ? "Resume" : "Start"}
                    </button>
                  )}
                </div>
              </div>

              {settings.useActiveTaskDuration === false && (
                <p className="mt-2 text-[11px] text-slate-600">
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
