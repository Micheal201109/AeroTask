"use client";

import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Task } from "@/types";
import { formatDateLabel, formatTimeValue, todayISO } from "@/lib/time";

interface TaskItemProps {
  task: Task;
  active: boolean;
}

export function TaskItem({ task, active }: TaskItemProps) {
  const { toggleTask, deleteTask, setActiveTask, openTaskDialog, settings } =
    useWorkspace();

  const openEditor = () => openTaskDialog({ task, prefill: null });

  // Optional two-step delete (Settings → Tasks → Confirm before deleting).
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const confirmTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(confirmTimer.current), []);

  const handleDelete = () => {
    if (!settings.confirmDelete) {
      void deleteTask(task.id);
      return;
    }
    if (confirmingDelete) {
      window.clearTimeout(confirmTimer.current);
      setConfirmingDelete(false);
      void deleteTask(task.id);
      return;
    }
    setConfirmingDelete(true);
    confirmTimer.current = window.setTimeout(
      () => setConfirmingDelete(false),
      4000,
    );
  };

  return (
    <li
      className={`rounded-lg border bg-slate-900/70 transition ${
        active
          ? "border-sky-400/60 ring-1 ring-sky-400/30"
          : "border-white/10"
      }`}
    >
      <div className="flex items-start gap-3 px-3 py-2.5">
        <button
          type="button"
          onClick={() => void toggleTask(task.id)}
          aria-pressed={task.completed}
          aria-label={
            task.completed
              ? `Mark "${task.title}" as not complete`
              : `Mark "${task.title}" as complete`
          }
          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
            task.completed
              ? "border-sky-400 bg-sky-400 text-slate-950"
              : "border-slate-500 text-transparent hover:border-sky-300"
          }`}
        >
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 8.5 6.5 12 13 4.5" />
          </svg>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTask(active ? null : task.id)}
              aria-pressed={active}
              title={
                active
                  ? "Clear as the active Pomodoro task"
                  : "Use as the active Pomodoro task"
              }
              className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <span
                className={`block truncate text-sm ${
                  task.completed ? "text-slate-500 line-through" : "text-slate-100"
                }`}
              >
                {task.title}
              </span>
            </button>
            {active && (
              <span className="shrink-0 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300 ring-1 ring-inset ring-sky-400/30">
                Active
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              title="Completed focus sessions for this task"
              className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-slate-400"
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
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 2M9 2h6" />
              </svg>
              Focus {task.pomodoroCount}
            </span>

            {task.timeBlock && (
              <button
                type="button"
                onClick={openEditor}
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300 ring-1 ring-inset ring-sky-400/25 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                {task.timeBlock.date !== todayISO()
                  ? `${formatDateLabel(task.timeBlock.date)} · `
                  : ""}
                {formatTimeValue(task.timeBlock.start)} –{" "}
                {formatTimeValue(task.timeBlock.end)}
              </button>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={openEditor}
            aria-label={`Edit "${task.title}" — time, details, completion`}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
          <button
            type="button"
            onClick={handleDelete}
            aria-label={
              confirmingDelete
                ? `Confirm deleting "${task.title}"`
                : `Delete "${task.title}"`
            }
            title={confirmingDelete ? "Click again to delete" : "Delete task"}
            className={`rounded-md p-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
              confirmingDelete
                ? "bg-rose-500/20 text-rose-200"
                : "text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
            }`}
          >
            {confirmingDelete ? (
              <span className="px-0.5 text-[10px] font-semibold uppercase tracking-wide">
                Sure?
              </span>
            ) : (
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
                <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </li>
  );
}
