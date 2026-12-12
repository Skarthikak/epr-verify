import type { Metadata } from "next";
import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import TopBar from "@/components/TopBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "EPR Verify",
  description:
    "Review EPR certificate evidence and see a clear verification status.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TopBar />
        <div className="app-content">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
