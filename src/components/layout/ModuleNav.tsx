"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { ModuleId } from "@/types";

/** One 24×24 stroke icon per module — same visual language as the brand. */
function ModuleIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export interface ModuleMeta {
  id: ModuleId;
  href: string;
  label: string;
  icon: ReactNode;
}

/** Spec §11: every major function is its own module with its own icon. */
export const MODULE_META: Record<ModuleId, ModuleMeta> = {
  task: {
    id: "task",
    href: "/",
    label: "Task",
    icon: (
      <ModuleIcon>
        <path d="M10 6h10M10 12h10M10 18h10" />
        <path d="M4 6l1.3 1.3L7.6 4.7M4 12l1.3 1.3L7.6 10.7M4 18l1.3 1.3L7.6 16.7" />
      </ModuleIcon>
    ),
  },
  calendar: {
    id: "calendar",
    href: "/calendar",
    label: "Calendar",
    icon: (
      <ModuleIcon>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </ModuleIcon>
    ),
  },
  focus: {
    id: "focus",
    href: "/focus",
    label: "Focus",
    icon: (
      <ModuleIcon>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
      </ModuleIcon>
    ),
  },
  goals: {
    id: "goals",
    href: "/goals",
    label: "Goals",
    icon: (
      <ModuleIcon>
        <path d="M6 21V4" />
        <path d="M6 4h11l-2 3.5L17 11H6" />
      </ModuleIcon>
    ),
  },
  plans: {
    id: "plans",
    href: "/plans",
    label: "Plans",
    icon: (
      <ModuleIcon>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 13 9 5 9-5" />
      </ModuleIcon>
    ),
  },
  settings: {
    id: "settings",
    href: "/settings",
    label: "Settings",
    icon: (
      <ModuleIcon>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.1 14.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-.97 1.47V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1.05-1.47 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.97H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.47-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 .97-1.47V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 .97 1.46 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.47.97H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.46.97Z" />
      </ModuleIcon>
    ),
  },
};

/** Visible modules in the user's chosen order. */
export function useNavModules(): ModuleMeta[] {
  const { settings } = useWorkspace();
  return settings.navModules.map((id) => MODULE_META[id]);
}

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * Left sidebar navigation (desktop, when Settings → Navigation picks
 * "Left sidebar"). Icon rail with a label tooltip on hover/focus and an
 * active edge bar; hidden below lg so smaller screens fall back to the
 * top bar / bottom bar. Every target is at least 44px.
 */
export function SidebarNav() {
  const pathname = usePathname();
  const modules = useNavModules();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col items-center gap-1 border-r border-white/10 bg-slate-950/70 py-4 backdrop-blur-md lg:flex"
    >
      {modules.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
            className={`group relative grid min-h-11 min-w-11 place-items-center rounded-xl transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
              active
                ? "bg-sky-500/15 text-sky-300 ring-1 ring-sky-400/40"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute -left-[13px] h-6 w-1 rounded-r-full bg-sky-400"
              />
            )}
            {item.icon}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {item.label}
            </span>
            <span className="sr-only">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Bottom navigation for phones and small tablets (always shown below md,
 * regardless of the desktop position setting — spec §12 prefers bottom
 * navigation on mobile). Icon + visible label (never icon-only mystery
 * meat), a sliding pill marks the active module, targets are ≥48px
 * tall, and the bar respects the safe-area inset.
 */
export function BottomNav() {
  const pathname = usePathname();
  const modules = useNavModules();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-slate-950/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around">
        {modules.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.id} className="min-w-0 flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400/70 ${
                  active ? "text-sky-300" : "text-slate-400 hover:text-slate-100"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-0.5 rounded-full bg-sky-400 transition-all duration-300 ${
                    active ? "w-8 opacity-100" : "w-0 opacity-0"
                  }`}
                />
                <span className="shrink-0 [&_svg]:h-[22px] [&_svg]:w-[22px]">
                  {item.icon}
                </span>
                <span className="max-w-full truncate text-[10px] font-medium leading-tight">
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
