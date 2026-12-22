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
 * The top bar shows on desktop when the navigation position is "top" —
 * and on tablet widths as the fallback when a sidebar was chosen (the
 * sidebar itself only appears at lg+). Below md the fixed bottom bar
 * takes over; Settings can never be hidden from any of them.
 */
export function AppHeader() {
  const pathname = usePathname();
  const { settings } = useWorkspace();
  const modules = useNavModules();
  const sidebarMode = settings.navPosition === "sidebar";

  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <Link href="/" className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-md shadow-sky-500/20">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6 text-white"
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
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            AeroTask
          </h1>
          <p className="text-sm text-sky-200/70">
            Plan your time. Focus on what matters.
          </p>
        </div>
      </Link>

      <div className="flex items-center gap-3">
        <nav
          aria-label="Main"
          className={`rounded-lg bg-slate-950/60 p-1 text-xs font-medium ${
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
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                  active
                    ? "bg-white/10 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="[&_svg]:h-3.5 [&_svg]:w-3.5">
                  {item.icon}
                </span>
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
