import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { TaskDialogHost } from "@/components/tasks/TaskDialogHost";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "AeroTask — Plan your time. Focus on what matters.",
  description:
    "AeroTask is a local-first task list, daily timeline, and Pomodoro timer. All data stays in your browser.",
  appleWebApp: {
    capable: true,
    title: "AeroTask",
    statusBarStyle: "black-translucent",
  },
};

/**
 * Mobile-first viewport: cover the notch / home-indicator area so the
 * bottom bar can use env(safe-area-inset-bottom), and paint the browser
 * chrome in the app's night sky colour.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070d1a",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <WorkspaceProvider>
          <TaskDialogHost />
          <AppShell>{children}</AppShell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
