"use client";

import { useRef, useState, type FormEvent } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";

/**
 * Quick-add for the task list. Enter (or the Add button) creates an
 * unscheduled task and keeps focus in the box for the next one — the
 * keyboard-first flow. The input is 16px on phones so iOS Safari does
 * not auto-zoom on focus, 14px from sm up. Pressing "/" anywhere (see
 * KeyboardShortcuts) lands here; the id="new-task" is that contract.
 */
export function AddTaskInput() {
  const { addTask } = useWorkspace();
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0 || saving) return;

    setSaving(true);
    const saved = await addTask({ title: trimmed });
    // Keep the text if the write failed so nothing is lost.
    if (saved) {
      setTitle("");
      inputRef.current?.focus();
    }
    setSaving(false);
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex gap-2">
      <label htmlFor="new-task" className="sr-only">
        What do you need to do?
      </label>
      <div className="relative min-w-0 flex-1">
        <input
          id="new-task"
          ref={inputRef}
          name="new-task"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What do you need to do?"
          maxLength={160}
          autoComplete="off"
          aria-describedby="quick-add-hint"
          className="min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 pr-10 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25 sm:text-sm"
        />
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-slate-400 md:block"
        >
          /
        </kbd>
      </div>
      <button
        type="submit"
        disabled={saving || title.trim().length === 0}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 sm:px-5"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        {saving ? "Adding…" : "Add"}
      </button>
      <span id="quick-add-hint" className="sr-only">
        Press Enter to add. Press slash to jump here from anywhere.
      </span>
    </form>
  );
}
