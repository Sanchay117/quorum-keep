import type { Metadata } from "next";
import { Instrument_Sans, DM_Mono } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quorum Keep | ACP-77 Avalanche L1 Runway & Batch Refill",
  description:
    "Track live P-Chain validator balances across every Avalanche L1, compute the exact hour active weight falls below 67% quorum, and run permissionless batch IncreaseL1ValidatorBalanceTx refills.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${instrumentSans.variable} ${dmMono.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
