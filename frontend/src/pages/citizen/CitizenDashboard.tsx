import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Upload,
  FileText,
  HelpCircle,
  FolderOpen,
  Scale,
  Mic,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Volume2,
  Languages,
  BookOpen,
  Info
} from 'lucide-react';
import { useAuth } from '../../context';
import { LanguageSelector } from '../../components/common';

export const CitizenDashboard: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation();

  // 5 Main Citizen Action Cards — Fully driven by i18next translations
  const mainActions = [
    {
      id: 'upload',
      title: t('citizen.uploadNoticeTitle', 'Upload a Notice'),
      description: t(
        'citizen.uploadNoticeDesc',
        'Take a clear photo of your paper notice or upload a PDF document from a court, bank, or government office.'
      ),
      buttonText: t('citizen.uploadNoticeBtn', 'Upload Notice'),
      path: '/citizen/notices?action=upload',
      icon: Upload,
      borderColor: 'border-slate-300 hover:border-teal-600',
      badgeBg: 'bg-teal-50 text-teal-800 border-teal-200',
      btnBg: 'bg-teal-700 hover:bg-teal-800 text-white',
    },
    {
      id: 'understand',
      title: t('citizen.understandNoticeTitle', 'Understand My Notice'),
      description: t(
        'citizen.understandNoticeDesc',
        'Read or listen to what your notice means in everyday simple words. Find out what you need to do and key dates.'
      ),
      buttonText: t('citizen.understandNoticeBtn', 'Read Notice Meaning'),
      path: '/citizen/notices',
      icon: FileText,
      borderColor: 'border-slate-300 hover:border-teal-600',
      badgeBg: 'bg-blue-50 text-blue-800 border-blue-200',
      btnBg: 'bg-[#0F294A] hover:bg-[#1D4573] text-white',
    },
    {
      id: 'ask',
      title: t('citizen.askQuestionTitle', 'Ask a Legal Question'),
      description: t(
        'citizen.askQuestionDesc',
        'Speak or type any question about land, forest rights, police notices, or disputes under Indian law.'
      ),
      buttonText: t('citizen.askQuestionBtn', 'Ask Question'),
      path: '/citizen/qa',
      icon: HelpCircle,
      borderColor: 'border-slate-300 hover:border-teal-600',
      badgeBg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      btnBg: 'bg-indigo-800 hover:bg-indigo-900 text-white',
    },
    {
      id: 'cases',
      title: t('citizen.myNoticesTitle', 'My Notices and Cases'),
      description: t(
        'citizen.myNoticesDesc',
        'See all your saved notices, replies, and dispute papers safely stored together in your account.'
      ),
      buttonText: t('citizen.myNoticesBtn', 'View My Papers'),
      path: '/citizen/cases',
      icon: FolderOpen,
      borderColor: 'border-slate-300 hover:border-teal-600',
      badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
      btnBg: 'bg-slate-800 hover:bg-slate-900 text-white',
    },
    {
      id: 'lawyer',
      title: t('citizen.lawyerHelpTitle', 'Get Help from a Lawyer'),
      description: t(
        'citizen.lawyerHelpDesc',
        'Connect with a verified legal advocate who can advise you, draft formal responses, and represent you.'
      ),
      buttonText: t('citizen.lawyerHelpBtn', 'Find a Lawyer'),
      path: '/citizen/lawyers',
      icon: Scale,
      borderColor: 'border-slate-300 hover:border-teal-600',
      badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      btnBg: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 max-w-6xl mx-auto pb-10">
      {/* 1. Official Government Header & Portal Badge */}
      <section className="bg-white rounded-xl border border-slate-300 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-200 pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold uppercase tracking-wide">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>{t('citizen.portalBadge', 'Official Government Civic Legal Portal')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0F294A] tracking-tight">
              {t('citizen.welcome', 'Welcome')}, {user?.name || 'Citizen'}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 max-w-2xl leading-relaxed">
              {t(
                'citizen.tagline',
                'A simple, trustworthy public service to help citizens understand legal notices, know their rights, and take the right steps.'
              )}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-300 rounded-xl p-4 text-xs space-y-1 shrink-0">
            <div className="text-slate-600 font-medium">{t('citizen.loggedInAccount', 'Logged in account')}</div>
            <div className="text-sm font-bold text-slate-900 truncate max-w-[220px]">{user?.email}</div>
            <div className="inline-block mt-1 font-semibold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
              {t('citizen.verifiedCitizen', 'Verified Citizen Account')}
            </div>
          </div>
        </div>

        {/* 2. Language Selector Bar */}
        <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-800">
            <Languages className="w-4 h-4 text-teal-700" />
            <span>{t('citizen.selectLanguage', 'Choose Your Language')}:</span>
          </div>

          <LanguageSelector variant="pills" />
        </div>
      </section>

      {/* 3. Prominent Voice Assistance Entry Point */}
      <section className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Mic className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-900 uppercase tracking-wide">
                <Volume2 className="w-4 h-4 text-emerald-700" />
                <span>{t('citizen.voiceHelpBadge', 'Voice Help')}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0F294A]">
                {t('citizen.voiceBannerTitle', 'Voice Assistance — Speak Instead of Typing')}
              </h2>
              <p className="text-sm sm:text-base text-slate-700 max-w-2xl leading-relaxed">
                {t(
                  'citizen.voiceBannerDesc',
                  'You do not need to type. Tap the button to speak your question or listen to explanations read aloud in your language.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <Link
              to="/citizen/qa"
              className="inline-flex items-center justify-center space-x-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-base font-bold px-6 py-3.5 rounded-xl shadow-xs transition-colors"
            >
              <Mic className="w-5 h-5 text-white" />
              <span>{t('citizen.speakButton', 'Speak a Legal Question')}</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </Link>

            <Link
              to="/citizen/notices"
              className="inline-flex items-center justify-center space-x-2 bg-white hover:bg-emerald-100/70 text-emerald-900 border border-emerald-400 text-xs font-bold px-4 py-2.5 rounded-lg transition-colors"
            >
              <Volume2 className="w-4 h-4 text-emerald-700" />
              <span>{t('citizen.listenButton', 'Listen to Instructions')}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. The 5 Main Citizen Action Cards */}
      <section className="space-y-4">
        <div className="border-b border-slate-200 pb-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F294A]">
            {t('citizen.mainServices', 'Main Services')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {t('citizen.mainServicesDesc', 'Choose what you want to do. Each card opens a simple, guided screen.')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {mainActions.map((action) => {
            const Icon = action.icon;
            return (
              <div
                key={action.id}
                className={`bg-white rounded-xl border-2 ${action.borderColor} p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between`}
              >
                <div>
                  {/* Card Header Icon & Badge */}
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${action.badgeBg}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                      {t('citizen.serviceBadge', 'Citizen Service')}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg sm:text-xl font-bold text-[#0F294A] leading-snug">
                    {action.title}
                  </h3>

                  {/* Simple Plain-English Description */}
                  <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                    {action.description}
                  </p>
                </div>

                {/* Prominent Large Action Button */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <Link
                    to={action.path}
                    className={`w-full inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-lg text-sm font-bold transition-colors shadow-2xs ${action.btnBg}`}
                  >
                    <span>{action.buttonText}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Guided Experience: 3 Simple Steps */}
      <section className="bg-white rounded-xl border border-slate-300 p-6 sm:p-7 shadow-xs">
        <div className="border-b border-slate-200 pb-3 mb-5">
          <h3 className="text-lg sm:text-xl font-bold text-[#0F294A] flex items-center space-x-2">
            <BookOpen className="w-5 h-5 text-teal-700" />
            <span>{t('citizen.howItWorks', 'How JANTA-AI Works for You (3 Simple Steps)')}</span>
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            {t('citizen.howItWorksDesc', 'Follow these easy steps to get help with any notice you received.')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Step 1 */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 relative">
            <div className="w-8 h-8 rounded-full bg-[#0F294A] text-white flex items-center justify-center text-sm font-bold mb-3">
              1
            </div>
            <h4 className="text-base font-bold text-slate-900">
              {t('citizen.step1Title', '1. Take Photo or Upload')}
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              {t('citizen.step1Desc', 'Upload your paper notice or court letter.')}
            </p>
          </div>

          {/* Step 2 */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 relative">
            <div className="w-8 h-8 rounded-full bg-[#0F294A] text-white flex items-center justify-center text-sm font-bold mb-3">
              2
            </div>
            <h4 className="text-base font-bold text-slate-900">
              {t('citizen.step2Title', '2. Listen or Read')}
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              {t('citizen.step2Desc', 'Hear or read what it means in simple everyday words.')}
            </p>
          </div>

          {/* Step 3 */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 relative">
            <div className="w-8 h-8 rounded-full bg-[#0F294A] text-white flex items-center justify-center text-sm font-bold mb-3">
              3
            </div>
            <h4 className="text-base font-bold text-slate-900">
              {t('citizen.step3Title', '3. Take Action with Confidence')}
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              {t('citizen.step3Desc', 'Ask follow-up questions or request help from a verified advocate.')}
            </p>
          </div>
        </div>
      </section>

      {/* 6. Citizen Rights & Trust Guarantee */}
      <section className="bg-slate-100 border border-slate-300 rounded-xl p-5 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="p-2 rounded-lg bg-teal-100 text-teal-800 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 text-sm">
              {t('citizen.privacyTitle', 'Your Privacy & Rights are Protected')}
            </div>
            <div className="text-slate-600 mt-0.5 leading-relaxed">
              {t(
                'citizen.privacyNote',
                'This is a free civic public service. Your notices and questions are encrypted and kept strictly confidential under Government of India guidelines.'
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-slate-500 text-[11px] shrink-0 font-medium bg-white px-3 py-1.5 rounded-lg border border-slate-200">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          <span>{t('citizen.noFees', 'No Fees Charged')}</span>
        </div>
      </section>
    </div>
  );
};
