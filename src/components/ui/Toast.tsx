"use client";

import { useEffect, useState } from "react";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  action: ToastAction | null;
}

const TOAST_EVENT = "aerotask:toast";

/**
 * Fire-and-forget toast from anywhere (no context plumbing):
 *
 *   toast(`Deleted "${task.title}"`, {
 *     label: "Undo",
 *     onClick: () => void addTask(snapshot),
 *   });
 *
 * Render <ToastHost /> once in the app shell; it listens for the event,
 * stacks up to three reminders above the mobile bottom bar, and
 * auto-dismisses. Toasts are also announced to assistive tech via
 * role="status".
 */
export function toast(message: string, action?: ToastAction): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ToastItem>(TOAST_EVENT, {
      detail: { id: Date.now() + Math.random(), message, action: action ?? null },
    }),
  );
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Map<number, number>();
    const dismiss = (id: number) => {
      window.clearTimeout(timers.get(id));
      timers.delete(id);
      setItems((current) => current.filter((item) => item.id !== id));
    };
    const onToast = (event: Event) => {
      const incoming = (event as CustomEvent<ToastItem>).detail;
      setItems((current) => [...current.slice(-2), incoming]);
      // Actions (Undo) stay a little longer than plain confirmations.
      timers.set(
        incoming.id,
        window.setTimeout(() => dismiss(incoming.id), incoming.action ? 8000 : 4000),
      );
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6"
      aria-live="polite"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="aero-toast-in pointer-events-auto flex max-w-full items-center gap-2 rounded-xl border border-white/15 bg-slate-800/95 py-1.5 pl-4 pr-1.5 text-sm text-slate-100 shadow-2xl shadow-black/50 backdrop-blur"
        >
          <span className="min-w-0 truncate">{item.message}</span>
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action?.onClick();
                setItems((current) =>
                  current.filter((entry) => entry.id !== item.id),
                );
              }}
              className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-sky-300 transition hover:bg-sky-500/15 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              {item.action.label}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() =>
              setItems((current) =>
                current.filter((entry) => entry.id !== item.id),
              )
            }
            className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
      ))}
    </div>
  );
}
