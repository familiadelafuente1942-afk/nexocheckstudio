import type { Metadata, Viewport } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";

const livella = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-livella",
});

export const metadata: Metadata = {
  title: "LIVELLACHECKSTUDIO",
  description: "Inteligencia Artificial para auditoría técnica de proyectos y planos",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CheckStudio", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/livella/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/livella/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/livella/icon-180.png?v=3", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0d0e10",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

// Aplica el tema guardado antes de pintar, para que no parpadee.
const temaInicial = `try{var t=localStorage.getItem('lcs_tema');document.documentElement.setAttribute('data-tema',t==='claro'?'claro':'oscuro')}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-tema="oscuro" className={livella.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body className="font-body antialiased">{children}</body>
    </html>
  );
}
