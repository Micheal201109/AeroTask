"use client";

import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Plan, PlanDraft, PlanItem } from "@/types";
import { toTimeValue } from "@/lib/time";

const inputClass =
  "mt-1 w-full rounded-md border border-white/10 bg-slate-950/70 px-2.5 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";
const smallInputClass =
  "w-full rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-xs text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus-visible:ring-sky-400/70";
const labelClass =
  "block text-[10px] font-medium uppercase tracking-wide text-slate-500";

const MONDAY_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUNDAY_FIRST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Editor for a reusable plan: title, notes, optional related goal, and a
 * list of relative tasks (day of week + times + optional details).
 */
export function PlanDialog({
  plan,
  onClose,
}: {
  plan: Plan | null;
  onClose: () => void;
}) {
  const { addPlan, updatePlan, deletePlan, goals, settings } = useWorkspace();

  const [title, setTitle] = useState(plan?.title ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [notes, setNotes] = useState(plan?.notes ?? "");
  const [goalId, setGoalId] = useState(plan?.goalId ?? "");
  const [items, setItems] = useState<PlanItem[]>(plan?.items ?? []);

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const dayLabels =
    settings.weekStartsOn === "monday" ? MONDAY_FIRST : SUNDAY_FIRST;

  useEffect(() => {
    titleRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const patchItem = (index: number, patch: Partial<PlanItem>) => {
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const addItem = () => {
    const endMin = Math.min(
      10 * 60 + settings.defaultTaskDuration,
      24 * 60 - 1,
    );
    setItems((current) => [
      ...current,
      {
        day: 0,
        start: "10:00",
        end: toTimeValue(endMin),
        title: "",
        description: null,
        location: null,
        people: null,
      },
    ]);
  };

  const save = async () => {
    if (saving) return;
    if (title.trim().length === 0) {
      setError("A plan needs a title.");
      titleRef.current?.focus();
      return;
    }
    const draft: PlanDraft = {
      title: title.trim(),
      description,
      notes,
      goalId: goalId || null,
      items,
    };
    setSaving(true);
    const saved =
      plan === null ? await addPlan(draft) : await updatePlan(plan.id, draft);
    setSaving(false);
    if (saved) onClose();
    else setError("The plan could not be saved — see the banner above.");
  };

  const remove = async () => {
    if (plan === null || saving) return;
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    setSaving(true);
    await deletePlan(plan.id);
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
        aria-labelledby="plan-dialog-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/10 bg-slate-900 p-5 shadow-2xl shadow-black/50"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="plan-dialog-title"
            className="text-base font-semibold text-white"
          >
            {plan === null ? "New plan" : "Edit plan"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan editor"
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
            <label htmlFor="plan-dialog-title-input" className={labelClass}>
              Title
            </label>
            <input
              id="plan-dialog-title-input"
              ref={titleRef}
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Study week"
              maxLength={160}
              autoComplete="off"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="plan-dialog-description" className={labelClass}>
                Description <span className="normal-case">(optional)</span>
              </label>
              <input
                id="plan-dialog-description"
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A balanced study week"
                maxLength={400}
                autoComplete="off"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="plan-dialog-goal" className={labelClass}>
                Related goal <span className="normal-case">(optional)</span>
              </label>
              <select
                id="plan-dialog-goal"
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
          </div>

          <div>
            <label htmlFor="plan-dialog-notes" className={labelClass}>
              Notes <span className="normal-case">(optional)</span>
            </label>
            <textarea
              id="plan-dialog-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Anything to remember when reusing this plan"
              rows={2}
              maxLength={2000}
              className={`${inputClass} resize-y`}
            />
          </div>

          {/* Task list — relative days, exact times, optional details */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className={labelClass}>Tasks ({items.length})</p>
              <button
                type="button"
                onClick={addItem}
                className="rounded-md border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                + Add task
              </button>
            </div>

            {items.length === 0 && (
              <p className="mt-2 rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-xs text-slate-500">
                No tasks in this plan yet — add one to make it reusable.
              </p>
            )}

            <div className="mt-2 space-y-2">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-white/10 bg-slate-950/40 p-2"
                >
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={item.title}
                      onChange={(event) =>
                        patchItem(index, { title: event.target.value })
                      }
                      placeholder={`Task ${index + 1} title`}
                      maxLength={160}
                      autoComplete="off"
                      aria-label={`Task ${index + 1} title`}
                      className="min-w-0 flex-1 rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-xs text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setItems((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                      aria-label={`Remove task ${index + 1} from the plan`}
                      className="rounded-md px-2 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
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

                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-500">Day</span>
                      <select
                        value={item.day}
                        onChange={(event) =>
                          patchItem(index, { day: Number(event.target.value) })
                        }
                        aria-label={`Task ${index + 1} day`}
                        className={`${smallInputClass} mt-0.5`}
                      >
                        {dayLabels.map((label, day) => (
                          <option key={label} value={day}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-500">Start</span>
                      <input
                        type="time"
                        step={60}
                        value={item.start}
                        onChange={(event) =>
                          patchItem(index, { start: event.target.value })
                        }
                        aria-label={`Task ${index + 1} start time`}
                        className={`${smallInputClass} mt-0.5`}
                      />
                    </label>
                    <label className="block">
                      <span className="text-[10px] text-slate-500">End</span>
                      <input
                        type="time"
                        step={60}
                        value={item.end}
                        onChange={(event) =>
                          patchItem(index, { end: event.target.value })
                        }
                        aria-label={`Task ${index + 1} end time`}
                        className={`${smallInputClass} mt-0.5`}
                      />
                    </label>
                  </div>

                  <div className="mt-1.5 space-y-2 border-t border-white/10 pt-2">
                    <label className="block">
                      <span className="text-[10px] text-slate-500">
                        Description
                      </span>
                      <textarea
                        value={item.description ?? ""}
                        onChange={(event) =>
                          patchItem(index, {
                            description: event.target.value || null,
                          })
                        }
                        rows={1}
                        maxLength={2000}
                        placeholder="What to do in this task"
                        className={`${smallInputClass} mt-0.5 resize-y`}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] text-slate-500">
                          Location
                        </span>
                        <input
                          type="text"
                          value={item.location ?? ""}
                          onChange={(event) =>
                            patchItem(index, {
                              location: event.target.value || null,
                            })
                          }
                          placeholder="Library"
                          maxLength={160}
                          autoComplete="off"
                          className={`${smallInputClass} mt-0.5`}
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] text-slate-500">
                          People
                        </span>
                        <input
                          type="text"
                          value={item.people ?? ""}
                          onChange={(event) =>
                            patchItem(index, {
                              people: event.target.value || null,
                            })
                          }
                          placeholder="Sam, Alex"
                          maxLength={160}
                          autoComplete="off"
                          className={`${smallInputClass} mt-0.5`}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div>
            {plan !== null && (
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
