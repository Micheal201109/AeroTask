"use client";

import type { ReactNode } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { BottomNav, SidebarNav } from "./ModuleNav";
import { ToastHost } from "@/components/ui/Toast";

/**
 * Global navigation shell: renders the left sidebar (desktop, when
 * selected) and the mobile bottom bar on every page, offsets page
 * content so nothing sits underneath them, and mounts the global
 * keyboard shortcuts + toast host exactly once.
 *
 * Bottom padding clears the labelled bottom bar plus the iPhone home
 * indicator (env(safe-area-inset-bottom)); it drops away at md+, where
 * the bottom bar is hidden.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { settings } = useWorkspace();
  const sidebar = settings.navPosition === "sidebar";

  return (
    <>
      {sidebar && <SidebarNav />}
      <BottomNav />
      <KeyboardShortcuts />
      <ToastHost />
      <div
        id="main-content"
        tabIndex={-1}
        className={`pb-[calc(5rem+env(safe-area-inset-bottom))] outline-none md:pb-0 ${
          sidebar ? "lg:pl-16" : ""
        }`}
      >
        {children}
      </div>
    </>
  );
}
