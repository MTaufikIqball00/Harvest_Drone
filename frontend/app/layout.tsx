import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Harvest Drone GCS — Autonomous Drone & Rice Harvest AI",
  description:
    "Ground Control Station terpadu untuk drone otonom (ROS 2 Jazzy, PX4/ArduPilot/DJI, Gazebo Harmonic) dan klasifikasi kesiapan panen padi berbasis AI (FastAPI, OpenCV, Leaflet).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: ekstensi browser (mis. Bitdefender) menyuntikkan
    // atribut seperti bis_skin_checked="1" dan bis_register="..." ke <body> serta
    // <div> SEBELUM React sempat hydrate.
    <html
      lang="id"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="bg-[#070b14] text-slate-100 font-sans min-h-screen antialiased selection:bg-emerald-500/30 selection:text-emerald-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
