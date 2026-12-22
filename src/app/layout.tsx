import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { TaskDialogHost } from "@/components/tasks/TaskDialogHost";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "AeroTask — Plan your time. Focus on what matters.",
  description:
    "AeroTask is a local-first task list, daily timeline, and Pomodoro timer. All data stays in your browser.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WorkspaceProvider>
          <TaskDialogHost />
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
