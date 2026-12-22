"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock } from "@/components/ui/Clock";
import { useWorkspace } from "@/context/WorkspaceContext";
import { useNavModules } from "@/components/layout/ModuleNav";

/**
 * Shared application header: AeroTask branding, the top module navigation
 * (icon + label, in the user's chosen order), and the live clock.
 *
 * Sticky with a blurred sky wash so navigation stays reachable on long
 * pages (Settings, Plans). The negative margins mirror the `px-4 sm:px-6
 * lg:px-8` padding every page <main> already uses, so the blur bleeds
 * edge-to-edge without changing any page file. The top bar shows on
 * desktop when navigation is "top" — and on tablet widths as the fallback
 * when a sidebar was chosen (the sidebar only appears at lg+). Below md
 * the fixed bottom bar takes over; Settings can never be hidden.
 */
export function AppHeader() {
  const pathname = usePathname();
  const { settings } = useWorkspace();
  const modules = useNavModules();
  const sidebarMode = settings.navPosition === "sidebar";

  return (
    <header className="sticky top-0 z-20 -mx-4 mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-[#070d1a]/75 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <Link
        href="/"
        className="flex min-h-11 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 sm:gap-3"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-md shadow-sky-500/25 sm:h-11 sm:w-11">
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5 text-white sm:h-6 sm:w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 16a8 8 0 0 1 16 0" />
            <path d="M2 16h20" />
            <path d="M12 4v2M5.5 7.5 7 9M18.5 7.5 17 9" />
          </svg>
        </span>
        <span>
          <span className="block text-lg font-bold leading-tight tracking-tight text-white sm:text-2xl">
            AeroTask
          </span>
          <span className="hidden text-sm text-sky-200/70 min-[420px]:block">
            Plan your time. Focus on what matters.
          </span>
        </span>
      </Link>

      <div className="flex items-center gap-3">
        <nav
          aria-label="Main"
          className={`max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-slate-950/60 p-1 text-xs font-medium ring-1 ring-white/5 ${
            sidebarMode ? "hidden md:flex lg:hidden" : "hidden md:flex"
          }`}
        >
          {modules.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                  active
                    ? "bg-white/10 text-white shadow-sm ring-1 ring-white/10"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                }`}
              >
                <span className="[&_svg]:h-3.5 [&_svg]:w-3.5">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <Clock />
      </div>
    </header>
  );
}
