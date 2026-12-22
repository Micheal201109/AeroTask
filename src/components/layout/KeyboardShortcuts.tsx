"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";

const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: "/", action: "Focus the quick-add box" },
  { keys: "N", action: "New task (opens the task editor)" },
  { keys: "?", action: "Show / hide this shortcuts list" },
  { keys: "Esc", action: "Close dialog" },
  { keys: "Ctrl + Enter", action: "Save in the task editor" },
];

function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  if (!target) return false;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true']"),
  );
}

/**
 * Global keyboard shortcuts (desktop-first, harmless on touch devices):
 *
 *   /   focus the quick-add input (navigates Home first if needed)
 *   N   open a new task in the shared editor
 *   ?   toggle the shortcuts sheet
 *
 * Shortcuts never fire while typing, with modifiers held, or while the
 * task dialog is already open. Mounted once by AppShell.
 */
export function KeyboardShortcuts() {
  const { openTaskDialog, taskDialog } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const focusQuickAdd = () => {
      const input = document.getElementById("new-task");
      if (input) {
        input.focus();
        input.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
      router.push("/");
      window.setTimeout(() => {
        document.getElementById("new-task")?.focus();
      }, 400);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" && helpOpen) {
        setHelpOpen(false);
        return;
      }
      if (isTypingTarget(event) || taskDialog !== null) return;

      if (event.key === "/") {
        event.preventDefault();
        focusQuickAdd();
      } else if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        openTaskDialog({ task: null, prefill: null });
      } else if (event.key === "?") {
        event.preventDefault();
        setHelpOpen((open) => !open);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen, openTaskDialog, pathname, router, taskDialog]);

  if (!helpOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setHelpOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="aero-dialog-panel w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-2xl shadow-black/50"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="shortcuts-title" className="text-base font-semibold text-white">
            Keyboard shortcuts
          </h2>
          <button
            type="button"
            autoFocus
            onClick={() => setHelpOpen(false)}
            aria-label="Close shortcuts"
            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
        <ul className="divide-y divide-white/5">
          {SHORTCUTS.map((shortcut) => (
            <li
              key={shortcut.keys}
              className="flex items-center justify-between gap-4 py-2.5 text-sm"
            >
              <span className="text-slate-300">{shortcut.action}</span>
              <kbd className="shrink-0 rounded-md border border-white/15 bg-slate-950/70 px-2 py-1 font-mono text-[11px] font-semibold text-slate-200 shadow-sm">
                {shortcut.keys}
              </kbd>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Shortcuts pause while you are typing or editing a task.
        </p>
      </div>
    </div>
  );
}
