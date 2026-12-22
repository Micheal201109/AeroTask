"use client";

import { useState, type FormEvent } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";

export function AddTaskInput() {
  const { addTask } = useWorkspace();
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0 || saving) return;

    setSaving(true);
    const saved = await addTask({ title: trimmed });
    // Keep the text if the write failed so nothing is lost.
    if (saved) setTitle("");
    setSaving(false);
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex gap-2">
      <label htmlFor="new-task" className="sr-only">
        What do you need to do?
      </label>
      <input
        id="new-task"
        name="new-task"
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="What do you need to do?"
        maxLength={160}
        autoComplete="off"
        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25"
      />
      <button
        type="submit"
        disabled={saving || title.trim().length === 0}
        className="shrink-0 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Add
      </button>
    </form>
  );
}
