import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/toast";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { themeInitScript } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Wilz Build — Construction Dashboard",
  description: "Simple, accurate construction planning and cost tracking.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4f6f5" }, { media: "(prefers-color-scheme: dark)", color: "#11171b" }],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The theme script adds `dark` before hydration, so the class attribute may differ from the server render.
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body><ToastProvider><ConfirmProvider>{children}</ConfirmProvider></ToastProvider></body>
    </html>
  );
}
