"use client";

import type { ReactNode } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { BottomNav, SidebarNav } from "./ModuleNav";

/**
 * Global navigation shell: renders the left sidebar (desktop, when
 * selected) and the mobile bottom bar on every page, and offsets page
 * content so nothing sits underneath them.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { settings } = useWorkspace();
  const sidebar = settings.navPosition === "sidebar";

  return (
    <>
      {sidebar && <SidebarNav />}
      <BottomNav />
      <div
        className={
          sidebar ? "pb-16 md:pb-0 lg:pb-0 lg:pl-16" : "pb-16 md:pb-0"
        }
      >
        {children}
      </div>
    </>
  );
}
