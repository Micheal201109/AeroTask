"use client";

import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Goal, GoalDraft } from "@/types";
import { formatDateLabel } from "@/lib/time";

const inputClass =
  "mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-2.5 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";
const labelClass =
  "block text-[10px] font-medium uppercase tracking-wide text-slate-500";

/**
 * The app's goal editor (create and edit). Related tasks and plans are
 * linked by id — never copied — so progress always reflects the real task
 * records, and plan linkage lives on the plan itself (`plan.goalId`).
 */
export function GoalDialog({
  goal,
  onClose,
}: {
  goal: Goal | null;
  onClose: () => void;
}) {
  const { addGoal, updateGoal, deleteGoal, tasks, plans } = useWorkspace();

  const [title, setTitle] = useState(goal?.title ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? "");
  // Checked = every task the progress card counts: the stored id list
  // plus tasks that point at this goal directly (plan-applied or copied
  // tasks carry `goalId`). Unticking one clears that link on save.
  const [relatedIds, setRelatedIds] = useState<string[]>(() =>
    goal === null
      ? []
      : [
          ...new Set([
            ...goal.relatedTaskIds,
            ...(tasks ?? [])
              .filter((task) => task.goalId === goal.id)
              .map((task) => task.id),
          ]),
        ],
  );
  // Plan links are read from the plans themselves (plan.goalId is the
  // stored source of truth) — goals carry no mirrored copy of this list.
  const [relatedPlanIds, setRelatedPlanIds] = useState<string[]>(() =>
    goal === null
      ? []
      : (plans ?? [])
          .filter((plan) => plan.goalId === goal.id)
          .map((plan) => plan.id),
  );

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Goals always ask once before deleting (mirrors task confirmation).
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const toggleRelated = (id: string) => {
    setRelatedIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const toggleRelatedPlan = (id: string) => {
    setRelatedPlanIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  };

  const save = async () => {
    if (saving) return;
    if (title.trim().length === 0) {
      setError("A goal needs a title.");
      titleRef.current?.focus();
      return;
    }
    const draft: GoalDraft = {
      title: title.trim(),
      description,
      targetDate: targetDate || null,
      relatedTaskIds: relatedIds,
      relatedPlanIds,
    };
    setSaving(true);
    const saved =
      goal === null ? await addGoal(draft) : await updateGoal(goal.id, draft);
    setSaving(false);
    if (saved) onClose();
    else setError("The goal could not be saved — see the banner above.");
  };

  const remove = async () => {
    if (goal === null || saving) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setSaving(true);
    await deleteGoal(goal.id);
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-dialog-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-slate-900 p-5 shadow-2xl shadow-black/50"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="goal-dialog-title" className="text-base font-semibold text-white">
            {goal === null ? "New goal" : "Edit goal"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal editor"
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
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
            <label htmlFor="goal-dialog-title-input" className={labelClass}>
              Title
            </label>
            <input
              id="goal-dialog-title-input"
              ref={titleRef}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Improve Python"
              maxLength={160}
              autoComplete="off"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="goal-dialog-description" className={labelClass}>
              Description <span className="normal-case">(optional)</span>
            </label>
            <textarea
              id="goal-dialog-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Build three Python projects."
              rows={2}
              maxLength={2000}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="goal-dialog-target" className={labelClass}>
              Target date <span className="normal-case">(optional)</span>
            </label>
            <input
              id="goal-dialog-target"
              type="date"
              value={targetDate}
              onChange={(event) => setTargetDate(event.target.value)}
              className={`${inputClass} max-w-48`}
            />
            {targetDate && (
              <p className="mt-1 text-[11px] text-slate-500">
                Target: {formatDateLabel(targetDate)}
              </p>
            )}
          </div>

          <div>
            <p className={labelClass}>Related tasks</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Progress is derived from how many of these are completed.
            </p>
            {(tasks ?? []).length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-xs text-slate-500">
                No tasks yet — add tasks from the dashboard, then link them
                here.
              </p>
            ) : (
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-slate-950/40 p-2">
                {(tasks ?? []).map((task) => {
                  const checked = relatedIds.includes(task.id);
                  return (
                    <li key={task.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 transition hover:bg-white/5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRelated(task.id)}
                          className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                        />
                        <span
                          className={`min-w-0 flex-1 truncate text-sm ${
                            task.completed
                              ? "text-slate-500 line-through"
                              : "text-slate-200"
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.timeBlock && (
                          <span className="shrink-0 text-[10px] text-slate-500">
                            {formatDateLabel(task.timeBlock.date)}
                          </span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p className={labelClass}>Related plans</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Link reusable plans to this goal — tasks they generate count
              toward its progress.
            </p>
            {(plans ?? []).length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-xs text-slate-500">
                No plans yet — create one in Plans/Templates, then link it
                here.
              </p>
            ) : (
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-slate-950/40 p-2">
                {(plans ?? []).map((plan) => {
                  const checked = relatedPlanIds.includes(plan.id);
                  return (
                    <li key={plan.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 transition hover:bg-white/5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRelatedPlan(plan.id)}
                          className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-200">
                          {plan.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-slate-500">
                          {plan.items.length} task
                          {plan.items.length === 1 ? "" : "s"}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div>
            {goal !== null && (
              <button
                type="button"
                onClick={() => void remove()}
                disabled={saving}
                className="rounded-md border border-white/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {confirmingDelete ? "Click again to delete" : "Delete"}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="rounded-md bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
