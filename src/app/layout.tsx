// src/app/layout.tsx
import { Geist, Geist_Mono } from "next/font/google";
import Footer from './components/Footer';
import BottomControls from './components/BottomControls';
import MobileFooterNav from './components/MobileFooterNav';
import { ThemeProvider } from './components/ThemeProvider';
import HeaderButtons from './components/HeaderButtons';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import PwaZoomController from './components/PwaZoomController';
import SafeAreaInsets from './components/SafeAreaInsets';
import ServiceWorkerRegister from './components/ServiceWorkerRegister';
import ChunkLoadGuard from './components/ChunkLoadGuard';
import "./globals.css";
import Link from 'next/link';
import Image from 'next/image';
import type { Metadata, Viewport } from 'next';


// 1. Separate Viewport export
export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

// 2. Metadata for PWA assets
export const metadata: Metadata = {
  metadataBase: new URL('https://sunoverthe.cloud'),
  title: {
    template: 'Sun Over The Cloud',
    default: 'Sun Over The Cloud',
  },
  description: 'Have fun watching weather graphs',
  alternates: {
      canonical: '/',
    },
  icons: {
    icon: '/icon.png',
    apple: '/icon.png',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    // Extend the standalone webview behind the iOS status bar / Dynamic Island so
    // `--safe-top` does not stack on top of an opaque native status bar.
    statusBarStyle: 'black-translucent',
    title: 'SuperApp',
  },
};

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// The mono family is only kept as a CSS variable for future code snippets; it
// is not used by the UI, so preloading it only cost a request and produced a
// Firefox warning about an unused preloaded font.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <ChunkLoadGuard />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased flex flex-col min-h-screen`}>
        <ThemeProvider>
          <AuthProvider>
            <LanguageProvider>
              <ServiceWorkerRegister />
              <PwaZoomController />
              <SafeAreaInsets />
              <header className="flex flex-row justify-between items-center px-4 py-3 bg-white dark:bg-gray-800 shadow-md pt-[calc(0.75rem+var(--safe-top))]">
                <Link href="/" className="flex items-center space-x-2 min-w-0 mr-2">
                  <Image src="/icon.png" alt="Sun Over The Cloud" width={36} height={36} className="shrink-0" />
                  <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">Sun Over The Cloud</h1>
                </Link>
                <div className="shrink-0">
                  <HeaderButtons />
                </div>
              </header>
              {/* On mobile, give <main> a minimum height spanning the viewport below the header
                  so BottomControls and Footer stay below the fold on short pages (e.g. /search
                  before any query) and only appear when the user scrolls down. */}
              <main className="flex-grow min-h-[calc(100dvh-3.75rem-var(--safe-top))] md:min-h-0 bg-gray-100 dark:bg-gray-900 transition-colors duration-300">
                {children}
              </main>
              <BottomControls />
              <Footer />
              {/* Mobile-only sticky footer navigation (Home / Search / My Account).
                  The spacer below reserves the bar's height plus the iOS safe
                  area so the last footer row is never hidden behind it. */}
              <MobileFooterNav />
              <div className="h-[calc(4rem_+_var(--safe-bottom))] shrink-0 md:hidden" aria-hidden="true" />
            </LanguageProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}