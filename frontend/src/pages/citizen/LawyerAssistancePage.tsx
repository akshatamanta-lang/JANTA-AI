import React from 'react';
import { useTranslation } from 'react-i18next';
import { Scale, Users, ShieldCheck, ArrowRight, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LawyerAssistancePage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold mb-2">
              <Scale className="w-3.5 h-3.5" />
              <span>{t('lawyerAssistance.badge', 'Advocate Consultation')}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#0F294A]">
              {t('lawyerAssistance.title', 'Lawyer Assistance')}
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-xl">
              {t(
                'lawyerAssistance.subtitle',
                'Connect with Bar Council verified advocates for case consultation, legal drafting, and courtroom representation.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Workflow Explanation Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-2xl mx-auto shadow-xs">
        <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl mx-auto flex items-center justify-center mb-4 border border-amber-100">
          <Users className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-[#0F294A]">
          {t('lawyerAssistance.networkTitle', 'Verified Advocate Network')}
        </h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {t(
            'lawyerAssistance.networkDesc',
            'When AI notice analysis indicates court filings or high financial risk, citizens can securely hand off their analyzed notice dossiers to enrolled advocates.'
          )}
        </p>

        <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs text-slate-600 space-y-2">
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5">
            <UserCheck className="w-4 h-4 text-teal-600" />
            <span>{t('lawyerAssistance.barCouncilTitle', 'State Bar Council Verification')}</span>
          </div>
          <p>
            {t(
              'lawyerAssistance.barCouncilDesc',
              'All participating advocates undergo administrative credential checks and Bar Council enrollment validation.'
            )}
          </p>
          <div className="font-semibold text-slate-800 flex items-center space-x-1.5 pt-2">
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>{t('lawyerAssistance.confidentialityTitle', 'Client-Advocate Confidentiality')}</span>
          </div>
          <p>
            {t(
              'lawyerAssistance.confidentialityDesc',
              'Dossier sharing is strictly opt-in and requires your explicit authorization before an advocate can view your notices.'
            )}
          </p>
        </div>

        <div className="mt-6 flex justify-center">
          <Link
            to="/citizen"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-teal-700 hover:text-teal-800"
          >
            <span>{t('lawyerAssistance.returnDashboard', 'Return to Dashboard')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
