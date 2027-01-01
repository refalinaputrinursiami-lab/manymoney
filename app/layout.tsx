import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Manymoney — Atur Keuangan, Capai Targetmu",
    template: "%s | Manymoney",
  },
  description:
    "Aplikasi budgeting keuangan pribadi: catat pemasukan & pengeluaran, atur anggaran bulanan dan tahunan, dan lihat laporan keuangan otomatis. Gratis dan aman.",
  applicationName: "Manymoney",
  keywords: [
    "budgeting",
    "anggaran bulanan",
    "anggaran tahunan",
    "laporan keuangan",
    "catatan pengeluaran",
    "keuangan pribadi",
    "manajemen keuangan",
    "manymoney",
  ],
  authors: [{ name: "Manymoney" }],
  creator: "Manymoney",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Manymoney",
    title: "Manymoney — Atur Keuangan, Capai Targetmu",
    description:
      "Catat pemasukan & pengeluaran, atur anggaran bulanan dan tahunan, dan lihat laporan keuangan otomatis dalam satu tempat.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
