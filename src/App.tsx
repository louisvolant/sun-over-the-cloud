// src/App.tsx
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './app/components/Footer';
import BottomControls from './app/components/BottomControls';
import MobileFooterNav from './app/components/MobileFooterNav';
import { ThemeProvider } from './app/components/ThemeProvider';
import HeaderButtons from './app/components/HeaderButtons';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import PwaZoomController from './app/components/PwaZoomController';
import SafeAreaInsets from './app/components/SafeAreaInsets';
import ServiceWorkerRegister from './app/components/ServiceWorkerRegister';

import HomePage from './app/page';
import AccountPage from './app/account/page';
import FavoritesPage from './app/favorites/page';
import SearchPage from './app/search/page';
import RegisterPage from './app/register/page';
import PrivacyPage from './app/privacy/page';
import TermsPage from './app/terms/page';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen">
        <ThemeProvider>
          <AuthProvider>
            <LanguageProvider>
              <ServiceWorkerRegister />
              <PwaZoomController />
              <SafeAreaInsets />
              <header className="flex flex-row justify-between items-center px-4 py-3 bg-white dark:bg-gray-800 shadow-md pt-[calc(0.75rem+var(--safe-top))]">
                <Link to="/" className="flex items-center space-x-2 min-w-0 mr-2">
                  <img
                    src="/icon.png"
                    alt="Sun Over The Cloud"
                    width={36}
                    height={36}
                    className="shrink-0"
                  />
                  <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">
                    Sun Over The Cloud
                  </h1>
                </Link>
                <div className="shrink-0">
                  <HeaderButtons />
                </div>
              </header>
              {/* On mobile, give <main> a minimum height spanning the viewport below the header
                  so BottomControls and Footer stay below the fold on short pages (e.g. /search
                  before any query) and only appear when the user scrolls down. */}
              <main className="flex-grow min-h-[calc(100dvh-3.75rem-var(--safe-top))] md:min-h-0 bg-gray-100 dark:bg-gray-900 transition-colors duration-300">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
              <BottomControls />
              <Footer />
              {/* Mobile-only sticky footer navigation (Home / Favorites / Search / My Account).
                  The spacer below reserves the bar's height plus the iOS safe area. */}
              <MobileFooterNav />
              <div className="h-[calc(4rem_+_var(--safe-bottom))] shrink-0 md:hidden" aria-hidden="true" />
            </LanguageProvider>
          </AuthProvider>
        </ThemeProvider>
      </div>
    </BrowserRouter>
  );
}
