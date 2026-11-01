import type { Metadata, Viewport } from "next";
import "./globals.css";

const NOMBRE = process.env.EVENTO_NOMBRE || "Bingo Salesianos";

export const metadata: Metadata = {
  title: { default: NOMBRE, template: `%s - ${NOMBRE}` },
  description: "Compra tu entrada para el bingo",
  robots: { index: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f4fd1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
