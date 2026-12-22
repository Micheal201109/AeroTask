"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  blockDurationMinutes,
  formatClock,
  formatDateLabel,
  formatTimeValue,
  todayISO,
} from "@/lib/time";

const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type FocusMode = "pomodoro" | "stopwatch";

const switcherClass =
  "flex-1 rounded-md px-3 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70";

export function PomodoroTimer() {
  const {
    pomodoro,
    startTimer,
    pauseTimer,
    resetTimer,
    tasks,
    activeTaskId,
    activeTask,
    setActiveTask,
    settings,
    updateSettings,
    setPreparedMinutes,
    stopwatch,
    startStopwatch,
    pauseStopwatch,
    resetStopwatch,
  } = useWorkspace();

  // Pomodoro and stopwatch are two modes of ONE Focus panel, but their
  // states live independently in context — switching only changes what is
  // rendered, so neither timer is reset or corrupted by a switch.
  const [focusMode, setFocusMode] = useState<FocusMode>("pomodoro");

  // Draft strings so partial input (clearing a field) isn't committed until
  // Apply is pressed; validation happens in one place — updateSettings().
  const [focusDraft, setFocusDraft] = useState(String(settings.focusMinutes));
  const [breakDraft, setBreakDraft] = useState(String(settings.breakMinutes));
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [settingsIsError, setSettingsIsError] = useState(false);

  useEffect(() => {
    setFocusDraft(String(settings.focusMinutes));
    setBreakDraft(String(settings.breakMinutes));
  }, [settings.focusMinutes, settings.breakMinutes]);

  const applySettings = () => {
    const problem = updateSettings({
      focusMinutes: Number(focusDraft),
      breakMinutes: Number(breakDraft),
    });
    if (problem) {
      setSettingsMessage(problem);
      setSettingsIsError(true);
    } else {
      setSettingsMessage("Saved — new sessions use these lengths.");
      setSettingsIsError(false);
    }
  };

  // The effective session length lives in state because it may differ from
  // the defaults: the active-task setting prepares the scheduled length,
  // and long breaks are longer than short ones.
  const totalSeconds = Math.max(1, pomodoro.sessionTotal);
  const isFocus = pomodoro.mode === "focus";
  const timerRunning = pomodoro.status === "running";
  const dashOffset =
    CIRCUMFERENCE * (1 - pomodoro.secondsLeft / totalSeconds);

  // Re-render while the stopwatch runs; the elapsed value itself is always
  // derived from timestamps (never from tick arithmetic), so a throttled
  // background tab cannot drift the measurement.
  const [, setStopwatchTick] = useState(0);
  useEffect(() => {
    if (!stopwatch.running) return;
    const id = window.setInterval(() => setStopwatchTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [stopwatch.running]);

  const stopwatchElapsedMs =
    stopwatch.accumulatedMs +
    (stopwatch.running && stopwatch.startedAt !== null
      ? Date.now() - stopwatch.startedAt
      : 0);
  const stopwatchSeconds = Math.floor(stopwatchElapsedMs / 1000);
  const stopwatchLabel = [
    String(Math.floor(stopwatchSeconds / 3600)).padStart(2, "0"),
    String(Math.floor((stopwatchSeconds % 3600) / 60)).padStart(2, "0"),
    String(stopwatchSeconds % 60).padStart(2, "0"),
  ].join(":");

  const breakNoun = pomodoro.longBreak ? "long break" : "break";
  const statusText =
    pomodoro.status === "running"
      ? isFocus
        ? "Focusing"
        : `On a ${breakNoun}`
      : pomodoro.status === "paused"
        ? "Paused"
        : isFocus
          ? "Ready to focus"
          : `Ready for a ${breakNoun}`;

  // Manual override of the prepared length (idle + automatic only).
  const [preparedDraft, setPreparedDraft] = useState(
    String(Math.round(pomodoro.sessionTotal / 60)),
  );
  useEffect(() => {
    setPreparedDraft(String(Math.round(pomodoro.sessionTotal / 60)));
  }, [pomodoro.sessionTotal]);
  const commitPrepared = () => {
    const minutes = Number(preparedDraft);
    if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 720) {
      setPreparedMinutes(minutes);
    } else {
      setPreparedDraft(String(Math.round(pomodoro.sessionTotal / 60)));
    }
  };

  const primaryClass = isFocus
    ? "bg-sky-500 text-white hover:bg-sky-400"
    : "bg-orange-400 text-slate-950 hover:bg-orange-300";

  // Task-aware focus: derive the selected task's schedule for display.
  // Purely informational — nothing here blocks or auto-starts anything.
  const activeBlock = activeTask?.timeBlock ?? null;
  const activeDuration = activeBlock ? blockDurationMinutes(activeBlock) : null;
  const scheduleText = activeBlock
    ? `${activeBlock.date === todayISO() ? "Today" : formatDateLabel(activeBlock.date)} · ${formatTimeValue(
        activeBlock.start,
      )} – ${formatTimeValue(activeBlock.end)}${
        activeDuration === null ? "" : ` · ${activeDuration} min`
      }`
    : "Not scheduled — focus anytime";
  const shorterThanSession =
    activeDuration !== null && activeDuration < settings.focusMinutes;
  // Manual override is offered only for a schedule-derived preparation.
  const showAutoOverride =
    focusMode === "pomodoro" &&
    pomodoro.status === "idle" &&
    settings.useActiveTaskDuration &&
    activeDuration !== null;

  return (
    <div>
      {/* Active task selector — choosing a task prepares the timer */}
      <label
        htmlFor="pomodoro-active-task"
        className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
      >
        Active task
      </label>
      <select
        id="pomodoro-active-task"
        value={activeTaskId ?? ""}
        onChange={(event) =>
          setActiveTask(event.target.value === "" ? null : event.target.value)
        }
        className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25"
      >
        <option value="">No task selected</option>
        {(tasks ?? []).map((task) => (
          <option key={task.id} value={task.id}>
            {task.title}
            {task.completed ? " (done)" : ""}
          </option>
        ))}
      </select>

      {/* Prepared focus task: title + schedule + duration + count */}
      {activeTask ? (
        <div className="mt-3 rounded-lg border border-sky-400/30 bg-sky-500/10 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p
                className="truncate text-sm font-semibold text-white"
                aria-label="Active focus task"
              >
                {activeTask.title}
              </p>
              {activeTask.description && (
                <p className="mt-0.5 truncate text-xs text-slate-400">
                  {activeTask.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveTask(null)}
              aria-label={`Clear "${activeTask.title}" as the active task`}
              title="Clear active task"
              className="rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p className="mt-1 text-xs text-sky-200/80">{scheduleText}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {activeTask.pomodoroCount} pomodoro session
            {activeTask.pomodoroCount === 1 ? "" : "s"} completed for this
            task
            {!settings.useActiveTaskDuration && shorterThanSession
              ? ` · shorter than one ${settings.focusMinutes}-min session`
              : ""}
          </p>
          {settings.useActiveTaskDuration &&
            activeBlock &&
            activeDuration !== null && (
            <p className="mt-0.5 text-[11px] text-sky-300/90">
              Timer prepared from this schedule: {activeDuration} min ·
              {` ${formatTimeValue(activeBlock.start)}–${formatTimeValue(activeBlock.end)}`}
              . Nothing starts until you click Start Focus.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-xs text-slate-500">
          Select a task — its schedule and timer prepare here. Nothing starts
          until you click Start Focus.
        </p>
      )}

      {/* Pomodoro ↔ Stopwatch switcher */}
      <div
        className="mb-5 flex rounded-lg bg-slate-950/60 p-1 text-xs font-medium"
        role="group"
        aria-label="Focus mode"
      >
        <button
          type="button"
          onClick={() => setFocusMode("pomodoro")}
          aria-pressed={focusMode === "pomodoro"}
          className={`${switcherClass} ${
            focusMode === "pomodoro"
              ? "bg-white/10 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Pomodoro
        </button>
        <button
          type="button"
          onClick={() => setFocusMode("stopwatch")}
          aria-pressed={focusMode === "stopwatch"}
          className={`${switcherClass} ${
            focusMode === "stopwatch"
              ? "bg-white/10 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Stopwatch
        </button>
      </div>

      {focusMode === "pomodoro" ? (
        <>
          {/* Countdown ring + MM:SS */}
          <div className="relative mx-auto h-48 w-48">
            <svg
              viewBox="0 0 200 200"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="100"
                cy="100"
                r={RADIUS}
                fill="none"
                stroke="rgba(148, 163, 184, 0.15)"
                strokeWidth="8"
              />
              <circle
                cx="100"
                cy="100"
                r={RADIUS}
                fill="none"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className={`${
                  isFocus ? "stroke-sky-400" : "stroke-orange-300"
                } transition-[stroke-dashoffset] duration-300 ease-linear`}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p
                  className={`text-xs font-semibold uppercase tracking-[0.25em] ${
                    isFocus ? "text-sky-300" : "text-orange-300"
                  }`}
                >
                  {isFocus ? "Focus" : pomodoro.longBreak ? "Long break" : "Break"}
                </p>
                <p
                  className="mt-1 font-mono text-5xl font-semibold tabular-nums text-white"
                  role="timer"
                >
                  {formatClock(pomodoro.secondsLeft)}
                </p>
                <p className="mt-1 text-xs text-slate-400">{statusText}</p>
              </div>
            </div>
          </div>

          {/* Manual override of the schedule-derived prepared length */}
          {showAutoOverride && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <label
                htmlFor="prepared-minutes"
                className="text-xs text-slate-400"
              >
                Prepared length (min)
              </label>
              <input
                id="prepared-minutes"
                type="number"
                min={1}
                max={720}
                step={1}
                value={preparedDraft}
                onChange={(event) => setPreparedDraft(event.target.value)}
                onBlur={commitPrepared}
                onKeyDown={(event) => {
                  if (event.key === "Enter") commitPrepared();
                }}
                className="w-20 rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-center text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25"
              />
              <span className="text-[11px] text-slate-500">
                from schedule · adjustable before Start
              </span>
            </div>
          )}

          {/* Start / Pause / Reset */}
          <div className="mt-5 flex justify-center gap-2">
            {pomodoro.status !== "running" ? (
              <button
                type="button"
                onClick={startTimer}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${primaryClass}`}
              >
                {pomodoro.status === "paused"
                  ? "Resume"
                  : activeTask
                    ? "Start Focus"
                    : "Start"}
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseTimer}
                className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                Pause
              </button>
            )}
            <button
              type="button"
              onClick={resetTimer}
              className="rounded-lg border border-white/10 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              Reset
            </button>
          </div>

          {/* Session lengths — your defaults, saved locally */}
          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Session lengths
              </p>
              {timerRunning && (
                <span className="text-[10px] text-slate-500">Pause to edit</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label
                htmlFor="focus-minutes"
                className="block text-[11px] text-slate-400"
              >
                Focus (min)
                <input
                  id="focus-minutes"
                  type="number"
                  min={1}
                  max={180}
                  step={1}
                  value={focusDraft}
                  onChange={(event) => setFocusDraft(event.target.value)}
                  disabled={timerRunning}
                  className="mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>
              <label
                htmlFor="break-minutes"
                className="block text-[11px] text-slate-400"
              >
                Break (min)
                <input
                  id="break-minutes"
                  type="number"
                  min={1}
                  max={60}
                  step={1}
                  value={breakDraft}
                  onChange={(event) => setBreakDraft(event.target.value)}
                  disabled={timerRunning}
                  className="mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={applySettings}
                disabled={timerRunning}
                className="rounded-md border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Apply
              </button>
              {settingsMessage && (
                <p
                  role={settingsIsError ? "alert" : "status"}
                  className={`text-xs ${
                    settingsIsError ? "text-rose-300" : "text-sky-300"
                  }`}
                >
                  {settingsMessage}
                </p>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              These are your defaults. Long break, active-task duration, sound,
              and timer behaviour live in{" "}
              <a
                href="/settings"
                className="text-sky-400/80 underline-offset-2 hover:underline"
              >
                Settings
              </a>
              .
            </p>
          </div>

        </>
      ) : (
        /* ------------------------------------------------ stopwatch --- */
        <>
          <div className="relative mx-auto grid h-48 w-48 place-items-center">
            <div className="absolute inset-0 rounded-full border border-white/10 bg-slate-950/40" />
            <div className="relative text-center">
              {stopwatch.running && (
                <span className="mb-2 inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-orange-300">
                  <span className="block h-1.5 w-1.5 rounded-full bg-orange-400" />
                  Running
                </span>
              )}
              <p
                className="font-mono text-5xl font-semibold tabular-nums text-white"
                role="timer"
                aria-label="Stopwatch elapsed time"
              >
                {stopwatchLabel}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {stopwatch.running
                  ? "Counting up"
                  : stopwatch.accumulatedMs > 0
                    ? "Paused"
                    : "Ready"}
              </p>
            </div>
          </div>

          <div className="mt-5 flex justify-center gap-2">
            {stopwatch.running ? (
              <button
                type="button"
                onClick={pauseStopwatch}
                className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                Pause
              </button>
            ) : (
              <button
                type="button"
                onClick={startStopwatch}
                className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                {stopwatch.accumulatedMs > 0 ? "Resume" : "Start"}
              </button>
            )}
            <button
              type="button"
              onClick={resetStopwatch}
              disabled={!stopwatch.running && stopwatch.accumulatedMs === 0}
              className="rounded-lg border border-white/10 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
          </div>

          <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-500">
            Elapsed time is measured from real timestamps, so it stays exact
            even if the tab is throttled. The stopwatch does not log
            sessions — switch to Pomodoro to record focus for statistics.
          </p>
        </>
      )}
    </div>
  );
}
