import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wilz Build — Construction Dashboard",
  description: "Simple, accurate construction planning and cost tracking.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
