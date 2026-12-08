import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sidebar } from './Sidebar';
import { TopNavbar } from './TopNavbar';

export const AuthenticatedLayout: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800">
      {/* Sidebar (Desktop static, Mobile slide-out drawer) */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top App Bar */}
        <TopNavbar onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />

        {/* Dynamic Page View */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        {/* Official Civic Footer */}
        <footer className="bg-white border-t border-slate-200 py-4 px-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
            <span>
              {t(
                'footer.copyright',
                '© 2026 JANTA-AI — Ministry of Electronics & IT / Legal Affairs AI Pilot'
              )}
            </span>
            <span className="text-slate-400">
              {t('footer.securityNote', 'Stateless JWT session • PostgreSQL pgvector')}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
};
