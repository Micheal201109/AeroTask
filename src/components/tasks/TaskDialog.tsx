"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { TaskDialogState, TaskDraft } from "@/types";
import { toTimeValue, formatDateLabel, todayISO, validateTimeBlock } from "@/lib/time";

const inputClass =
  "mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-base text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25 sm:text-sm";
const labelClass =
  "block text-[11px] font-medium uppercase tracking-wide text-slate-400";

/**
 * The app's single task editor. Opened from the task list, the daily
 * timeline, and the weekly timetable via `openTaskDialog()` — always the
 * same form, always editing the same IndexedDB record.
 *
 * Presentation: a bottom sheet on phones (thumb-reachable, slides up)
 * and a centred card from sm up. Accessibility: body scroll is locked
 * while open, Tab is trapped inside the panel, Esc closes, focus
 * returns to whatever opened the dialog, and Ctrl/Cmd+Enter saves.
 */
export function TaskDialog({ request }: { request: TaskDialogState }) {
  const {
    addTask,
    updateTask,
    deleteTask,
    closeTaskDialog,
    settings,
    sessions,
    goals,
  } = useWorkspace();

  const editingTask = request.task;
  const initialBlock = editingTask?.timeBlock ?? request.prefill;
  // New scheduled tasks get the user's default duration (Settings → Tasks).
  const defaultEnd = toTimeValue(
    Math.min(10 * 60 + settings.defaultTaskDuration, 24 * 60 - 1),
  );

  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [description, setDescription] = useState(editingTask?.description ?? "");
  const [notes, setNotes] = useState(editingTask?.notes ?? "");
  const [location, setLocation] = useState(editingTask?.location ?? "");
  const [people, setPeople] = useState(editingTask?.people ?? "");
  const [goalId, setGoalId] = useState(editingTask?.goalId ?? "");
  const [completed, setCompleted] = useState(editingTask?.completed ?? false);
  const [scheduled, setScheduled] = useState(initialBlock !== null);
  const [date, setDate] = useState(initialBlock?.date ?? todayISO());
  const [start, setStart] = useState(initialBlock?.start ?? "10:00");
  const [end, setEnd] = useState(initialBlock?.end ?? defaultEnd);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Optional two-step delete (Settings → Tasks → Confirm before deleting).
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Read-only focus history for the task being edited (Phase 2):
  // real sessions logged against this task, newest first.
  const taskSessions = editingTask
    ? (sessions ?? []).filter((session) => session.taskId === editingTask.id)
    : [];
  const taskMinutes = Math.round(
    taskSessions.reduce((sum, session) => sum + session.duration, 0) / 60,
  );

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    titleRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeTaskDialog();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [closeTaskDialog]);

  const save = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError("A task needs a title.");
      titleRef.current?.focus();
      return;
    }
    if (scheduled) {
      const problem = validateTimeBlock(date, start, end);
      if (problem) {
        setError(problem);
        return;
      }
    }

    const draft: TaskDraft = {
      title: trimmedTitle,
      completed,
      description,
      notes,
      location,
      people,
      goalId: goalId || null,
      timeBlock: scheduled ? { date, start, end } : null,
    };

    setSaving(true);
    const saved =
      editingTask === null
        ? await addTask(draft)
        : await updateTask(editingTask.id, draft);
    setSaving(false);
    if (saved) closeTaskDialog();
    else setError("The task could not be saved — see the banner above.");
  };

  const remove = async () => {
    if (editingTask === null || saving) return;
    if (settings.confirmDelete && !confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setSaving(true);
    await deleteTask(editingTask.id);
    setSaving(false);
    closeTaskDialog();
  };

  /** Trap Tab inside the panel; Ctrl/Cmd+Enter saves from any field. */
  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void save();
      return;
    }
    if (event.key !== "Tab" || panelRef.current === null) return;
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.offsetParent !== null);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/75 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeTaskDialog();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-dialog-title"
        onKeyDown={onPanelKeyDown}
        className="aero-dialog-panel max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/10 bg-slate-900 px-5 pb-[env(safe-area-inset-bottom)] pt-4 shadow-2xl shadow-black/50 sm:rounded-2xl sm:py-5"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="task-dialog-title"
            className="text-base font-semibold text-white"
          >
            {editingTask === null ? "New task" : "Edit task"}
          </h2>
          <button
            type="button"
            onClick={closeTaskDialog}
            aria-label="Close task editor"
            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-slate-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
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

        <div className="space-y-3">
          <div>
            <label htmlFor="task-dialog-title-input" className={labelClass}>
              Title
            </label>
            <input
              id="task-dialog-title-input"
              ref={titleRef}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Study Python"
              maxLength={160}
              autoComplete="off"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="task-dialog-description" className={labelClass}>
              Description <span className="normal-case">(optional)</span>
            </label>
            <textarea
              id="task-dialog-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this task about?"
              rows={2}
              maxLength={2000}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="task-dialog-notes" className={labelClass}>
              Notes <span className="normal-case">(optional)</span>
            </label>
            <textarea
              id="task-dialog-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Anything to remember while doing it"
              rows={2}
              maxLength={2000}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-dialog-location" className={labelClass}>
                Location <span className="normal-case">(optional)</span>
              </label>
              <input
                id="task-dialog-location"
                type="text"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="Library"
                maxLength={160}
                autoComplete="off"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="task-dialog-people" className={labelClass}>
                People <span className="normal-case">(optional)</span>
              </label>
              <input
                id="task-dialog-people"
                type="text"
                value={people}
                onChange={(event) => setPeople(event.target.value)}
                placeholder="Sam, Alex"
                maxLength={160}
                autoComplete="off"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-dialog-goal" className={labelClass}>
                Related goal <span className="normal-case">(optional)</span>
              </label>
              <select
                id="task-dialog-goal"
                value={goalId}
                onChange={(event) => setGoalId(event.target.value)}
                className={inputClass}
              >
                <option value="">No related goal</option>
                {(goals ?? []).map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="hidden sm:block" aria-hidden="true" />
          </div>

          {/* Schedule */}
          <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={scheduled}
                onChange={(event) => setScheduled(event.target.checked)}
                className="h-5 w-5 shrink-0 rounded border-slate-600 bg-slate-950 accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Scheduled time
              </span>
            </label>

            {scheduled && (
              <div className="aero-enter mt-1 grid grid-cols-3 gap-2">
                <div className="col-span-3 sm:col-span-1">
                  <label htmlFor="task-dialog-date" className={labelClass}>
                    Date
                  </label>
                  <input
                    id="task-dialog-date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="task-dialog-start" className={labelClass}>
                    Start
                  </label>
                  <input
                    id="task-dialog-start"
                    type="time"
                    step={60}
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="task-dialog-end" className={labelClass}>
                    End
                  </label>
                  <input
                    id="task-dialog-end"
                    type="time"
                    step={60}
                    value={end}
                    onChange={(event) => setEnd(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Completion */}
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={completed}
              onChange={(event) => setCompleted(event.target.checked)}
              className="h-5 w-5 shrink-0 rounded border-slate-600 bg-slate-950 accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Completed
            </span>
          </label>

          {/* Focus session history — read-only, real recorded sessions */}
          {editingTask && (
            <div className="rounded-xl border border-white/10 bg-slate-950/40 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                Focus sessions
              </p>
              {taskSessions.length === 0 ? (
                <p className="mt-1 text-xs text-slate-400">
                  No focus sessions recorded for this task yet.
                </p>
              ) : (
                <>
                  <p className="mt-1 text-xs text-slate-300">
                    {taskSessions.length} completed · {taskMinutes} min total
                  </p>
                  <ul className="mt-1.5 space-y-0.5">
                    {taskSessions
                      .slice(-5)
                      .reverse()
                      .map((session) => (
                        <li
                          key={session.id}
                          className="flex items-center justify-between text-[11px] text-slate-400"
                        >
                          <span>{formatDateLabel(session.date)}</span>
                          <span className="tabular-nums">
                            {Math.round(session.duration / 60)} min
                          </span>
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            {error}
          </p>
        )}

        {/* Sticky footer: primary actions stay thumb-reachable while the
            long form scrolls underneath them. */}
        <div className="sticky bottom-0 -mx-5 mt-5 flex items-center justify-between gap-2 border-t border-white/10 bg-slate-900/95 px-5 py-3 backdrop-blur">
          <div>
            {editingTask !== null && (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={saving}
                className="min-h-11 rounded-lg border border-white/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {confirmingDelete ? "Click again to delete" : "Delete"}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeTaskDialog}
              className="min-h-11 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="min-h-11 rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {saving ? "Saving…" : "Save"}
              <span className="ml-2 hidden text-[10px] font-normal opacity-75 lg:inline">
                ⌃↵
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
