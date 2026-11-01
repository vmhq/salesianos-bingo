import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

const NOMBRE = process.env.EVENTO_NOMBRE || "Bingo Salesianos";
const ORGANIZA = "Centro de Padres y Madres de Salesianos Alameda";

export const metadata: Metadata = {
  title: { default: NOMBRE, template: `%s - ${NOMBRE}` },
  description: `Compra tu entrada para el ${NOMBRE}. Organiza: ${ORGANIZA}.`,
  robots: { index: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#151517" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <header className="topbar">
          <div className="topbar-in">
            <Link href="/" className="marca">
              <img src="/logo-salesianos-160.png" alt="Salesianos Alameda" width={32} height={40} />
              <span>{NOMBRE}</span>
            </Link>
          </div>
        </header>
        {children}
        <footer className="pie">
          <div className="pie-in">
            <img src="/logo-salesianos-160.png" alt="" width={35} height={44} />
            <div>
              <strong>{ORGANIZA}</strong>
              {NOMBRE}
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
