import React from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context';

export const CitizenHome: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
        <div className="flex items-center space-x-3 text-teal-700 bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-100 w-fit text-xs font-semibold mb-4">
          <CheckCircle2 className="w-4 h-4" />
          <span>{t('citizenHome.sessionBadge', 'Authenticated Citizen Session')}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A]">
          {t('citizenHome.welcome', { name: user?.name || 'Citizen', defaultValue: `Welcome, ${user?.name || 'Citizen'}` })}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {t(
            'citizenHome.tagline',
            'Your personal civic legal portal. Here you will be able to upload notices, understand legal implications, and compile case dossiers.'
          )}
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">{t('citizenHome.regEmail', 'Registered Email')}</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block truncate">{user?.email}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">{t('citizenHome.systemRole', 'System Role')}</span>
            <span className="font-semibold text-teal-700 text-sm mt-0.5 block">{user?.role}</span>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200/80">
            <span className="text-slate-500 block">{t('citizenHome.prefLanguage', 'Preferred Language')}</span>
            <span className="font-semibold text-slate-800 text-sm mt-0.5 block">{user?.preferred_language || 'Kannada'}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-[#0F294A] flex items-center space-x-2">
          <FileText className="w-4 h-4 text-teal-600" />
          <span>{t('citizenHome.readinessTitle', 'Citizen Portal Readiness Status')}</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          {t(
            'citizenHome.readinessDesc',
            'Authentication and route authorization are verified. Interactive notice upload, AI analysis, and case modules will unlock in upcoming phases.'
          )}
        </p>
      </div>
    </div>
  );
};
