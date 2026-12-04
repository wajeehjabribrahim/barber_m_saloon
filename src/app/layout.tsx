import type { Metadata, Viewport } from "next";
import { Cairo, El_Messiri } from "next/font/google";
import "./globals.css";

const cairo = Cairo({ variable: "--font-cairo", subsets: ["arabic", "latin"] });
const display = El_Messiri({ variable: "--font-display-ar", subsets: ["arabic", "latin"] });

export const metadata: Metadata = {
  title: "BarberFlow",
  description: "نظام إدارة الصالون وطابور الانتظار",
};
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${display.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
