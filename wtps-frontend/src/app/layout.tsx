import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { NotificationProvider } from "@/context/NotificationContext";
import SuppressBrowserExtensionWarnings from "@/components/SuppressBrowserExtensionWarnings";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('wtps_theme');
    var theme = (saved === 'light' || saved === 'dark') ? saved : 'dark';
    var root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export const metadata: Metadata = {
  title: "WTPS • Enterprise Wastewater Treatment Portal",
  description: "Next-generation Wastewater and Effluent Treatment Plant Management & Telemetry System with Role-Based Access Control and Firebase Security.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className="min-h-full flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0b0f19] dark:text-gray-100 transition-colors duration-200 selection:bg-cyan-500/30 selection:text-cyan-950 dark:selection:text-cyan-200"
        suppressHydrationWarning
      >
        {/*
          SuppressBrowserExtensionWarnings must be the FIRST child rendered.
          It patches console.error at module-evaluation time — before React's
          hydration pass — to silence bis_skin_checked and similar attributes
          injected by browser extensions into Next.js's internal MetadataWrapper.
        */}
        <SuppressBrowserExtensionWarnings />
        <ThemeProvider>
          <AuthProvider>
            <NotificationProvider>{children}</NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
