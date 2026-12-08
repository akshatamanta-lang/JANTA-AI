import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Sparkles,
  ArrowLeft,
  Calendar,
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  Info,
  ShieldCheck,
  FileCheck2,
  Languages,
} from 'lucide-react';
import { getNoticeApi, analyseNoticeApi, updateNoticeExplanationLanguageApi } from '../../api';
import { getErrorMessage } from '../../api/client';
import { NoticeAnalysisView } from '../../components/legal';
import {
  NoticeAnalysisResponse,
  NoticeExplanationLanguage,
} from '../../types';

interface ExplanationLangOption {
  code: NoticeExplanationLanguage;
  name: string;
  nativeName: string;
}

const EXPLANATION_LANGUAGES: ExplanationLangOption[] = [
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'en', name: 'English', nativeName: 'English' },
];

export const NoticeDetailPage: React.FC = () => {
  const { noticeId } = useParams<{ noticeId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const parsedNoticeId = Number(noticeId);
  const activeTab = searchParams.get('tab') || 'analysis';

  const [copied, setCopied] = useState(false);

  // Per-notice explanation language state (strictly separate from interface language)
  const [selectedExplanationLang, setSelectedExplanationLang] =
    useState<NoticeExplanationLanguage>('kn');

  // In-memory cache map for multilingual explanations: { kn: ..., hi: ..., en: ... }
  const [explanationsByLang, setExplanationsByLang] = useState<
    Record<string, NoticeAnalysisResponse | null>
  >({});

  // Available cached languages list from backend
  const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);

  // 1. Fetch Notice Details
  const {
    data: notice,
    isLoading: isLoadingNotice,
    isError: isNoticeError,
    error: noticeError,
    refetch: refetchNotice,
  } = useQuery({
    queryKey: ['notice', parsedNoticeId],
    queryFn: () => getNoticeApi(parsedNoticeId),
    enabled: !isNaN(parsedNoticeId) && parsedNoticeId > 0,
  });

  // Sync notice details into state when data arrives
  useEffect(() => {
    if (notice) {
      if (notice.available_languages) {
        setAvailableLanguages(notice.available_languages);
      }

      // Initial active explanation language: prioritize per-notice saved selection
      const storedLocal = localStorage.getItem(`janta_notice_expl_lang_${notice.id}`) as NoticeExplanationLanguage | null;
      const initialLang: NoticeExplanationLanguage =
        storedLocal && (storedLocal === 'kn' || storedLocal === 'hi' || storedLocal === 'en')
          ? storedLocal
          : notice.explanation_language === 'hi' ||
            notice.explanation_language === 'en' ||
            notice.explanation_language === 'kn'
          ? notice.explanation_language
          : 'kn';

      setSelectedExplanationLang(initialLang);

      // Seed cached explanation if notice has active analysis for that language
      if (
        notice.has_analysis &&
        notice.cached_analysis &&
        notice.explanation_language
      ) {
        setExplanationsByLang((prev) => ({
          ...prev,
          [notice.explanation_language as string]: {
            notice_id: notice.id,
            file_name: notice.file_name,
            language: notice.explanation_language as string,
            analysis: notice.cached_analysis as string,
            retrieved_context: '',
            sources: notice.cached_sources || [],
            related_documents: notice.related_documents || [],
            status: 'success',
            cached: true,
          },
        }));
      }

      // If initialLang is available on backend but not in memory, fetch it seamlessly
      if (
        notice.available_languages &&
        notice.available_languages.includes(initialLang) &&
        initialLang !== notice.explanation_language
      ) {
        analyseNoticeApi(notice.id, { language: initialLang, force_regenerate: false })
          .then((data) => {
            setExplanationsByLang((prev) => ({ ...prev, [initialLang]: data }));
          })
          .catch((err) => {
            console.warn('Could not pre-load cached explanation:', err);
          });
      }
    }
  }, [notice]);

  // 2. Multilingual Analysis Mutation
  const analysisMutation = useMutation({
    mutationFn: (variables: {
      language: NoticeExplanationLanguage;
      force_regenerate?: boolean;
    }) =>
      analyseNoticeApi(parsedNoticeId, {
        language: variables.language,
        force_regenerate: variables.force_regenerate ?? false,
      }),
    onSuccess: (data, variables) => {
      const lang = variables.language;
      setExplanationsByLang((prev) => ({
        ...prev,
        [lang]: data,
      }));

      setAvailableLanguages((prev) => {
        const updated = new Set(prev);
        updated.add(lang);
        return Array.from(updated);
      });

      // Keep notice query synced in cache
      queryClient.invalidateQueries({ queryKey: ['notice', parsedNoticeId] });
    },
  });

  const handleSelectExplanationLanguage = (lang: NoticeExplanationLanguage) => {
    setSelectedExplanationLang(lang);
    localStorage.setItem(`janta_notice_expl_lang_${parsedNoticeId}`, lang);

    // Safely persist selection per-notice without generating
    updateNoticeExplanationLanguageApi(parsedNoticeId, lang).catch((err) => {
      console.warn('Failed to persist notice explanation language to backend:', err);
    });

    // If explanation is already present in client cache, switch immediately
    if (explanationsByLang[lang]) {
      return;
    }

    // If already generated and cached on the backend, fetch it instantly
    if (availableLanguages.includes(lang)) {
      analysisMutation.mutate({ language: lang, force_regenerate: false });
    }
  };

  const handleTriggerAnalysis = (forceRegenerate: boolean = false) => {
    analysisMutation.mutate({
      language: selectedExplanationLang,
      force_regenerate: forceRegenerate,
    });
  };

  const handleCopyText = () => {
    if (notice?.extracted_text) {
      navigator.clipboard.writeText(notice.extracted_text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleTabChange = (tab: 'analysis' | 'text') => {
    setSearchParams({ tab });
  };

  if (isNaN(parsedNoticeId) || parsedNoticeId <= 0) {
    return (
      <div className="bg-red-50 border border-red-300 rounded-xl p-6 text-red-900 max-w-xl mx-auto text-center space-y-4">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
        <h2 className="text-lg font-bold">Invalid Notice ID</h2>
        <Link
          to="/citizen/notices"
          className="inline-flex items-center space-x-2 text-sm font-bold text-teal-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('notices.backToNotices', 'Back to All Notices')}</span>
        </Link>
      </div>
    );
  }

  if (isLoadingNotice) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-xl mx-auto space-y-4 shadow-xs">
        <Loader2 className="w-10 h-10 animate-spin text-teal-700 mx-auto" />
        <p className="text-slate-700 font-medium">
          {t('notices.loadingNoticeDetails', 'Loading notice details...')}
        </p>
      </div>
    );
  }

  if (isNoticeError || !notice) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-xl mx-auto space-y-4 shadow-xs">
        <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">
          {t('notices.errorLoadingNotice', 'Could not load notice details.')}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600">
          {getErrorMessage(noticeError, 'Document could not be retrieved.')}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => refetchNotice()}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors"
          >
            {t('notices.refreshList', 'Try Again')}
          </button>
          <Link
            to="/citizen/notices"
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-lg transition-colors"
          >
            {t('notices.backToNotices', 'Back to All Notices')}
          </Link>
        </div>
      </div>
    );
  }

  const hasExtractedText = Boolean(notice.extracted_text && notice.extracted_text.trim());
  const currentExplanation = explanationsByLang[selectedExplanationLang] || null;
  const currentLangMeta =
    EXPLANATION_LANGUAGES.find((l) => l.code === selectedExplanationLang) ||
    EXPLANATION_LANGUAGES[0];

  return (
    <div className="space-y-6 sm:space-y-8 max-w-5xl mx-auto pb-12">
      {/* 1. Breadcrumb Back Link */}
      <div>
        <Link
          to="/citizen/notices"
          className="inline-flex items-center space-x-2 text-xs sm:text-sm font-bold text-teal-800 hover:text-teal-900 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>{t('notices.backToNotices', 'Back to All Notices')}</span>
        </Link>
      </div>

      {/* 2. Notice Header Card */}
      <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-300">
                  Notice #{notice.id}
                </span>
                {hasExtractedText ? (
                  <span className="inline-flex items-center space-x-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300">
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>{t('notices.hasTextBadge', 'Digital Text Ready')}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{t('notices.noTextBadge', 'No Computer Text')}</span>
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F294A] break-all">
                {notice.file_name}
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-4 text-xs text-slate-500 shrink-0">
            {notice.created_at && (
              <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
                <Calendar className="w-4 h-4 text-slate-400" />
                <span>{notice.created_at.split('T')[0]}</span>
              </div>
            )}
            <div className="flex items-center space-x-1 text-teal-700 font-semibold bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-lg">
              <ShieldCheck className="w-4 h-4" />
              <span>Owner Protected</span>
            </div>
          </div>
        </div>

        {/* 3. Navigation Tabs */}
        <div className="flex space-x-2 pt-2 border-b border-slate-200">
          <button
            onClick={() => handleTabChange('analysis')}
            className={`flex items-center space-x-2 px-5 py-3 border-b-2 text-sm font-bold transition-all ${
              activeTab === 'analysis'
                ? 'border-teal-700 text-teal-900 bg-teal-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4 text-teal-700" />
            <span>{t('notices.tabAnalysis', 'Understand Notice (AI Analysis)')}</span>
          </button>

          <button
            onClick={() => handleTabChange('text')}
            className={`flex items-center space-x-2 px-5 py-3 border-b-2 text-sm font-bold transition-all ${
              activeTab === 'text'
                ? 'border-teal-700 text-teal-900 bg-teal-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            <FileText className="w-4 h-4 text-teal-700" />
            <span>{t('notices.tabExtractedText', 'Extracted Document Text')}</span>
            {hasExtractedText && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                {notice.extracted_text?.length || 0}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* TAB CONTENT 1: AI ANALYSIS */}
      {activeTab === 'analysis' && (
        <section className="space-y-6">
          {!hasExtractedText ? (
            /* Warning if notice has no readable text */
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 sm:p-8 space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-amber-950">
                {t(
                  'notices.noTextTitle',
                  'No Readable Text Found in This Document'
                )}
              </h2>
              <p className="text-sm text-amber-900 leading-relaxed max-w-2xl">
                {t(
                  'notices.noTextDesc',
                  'This notice appears to be a scanned image or photo without embedded digital text. JANTA-AI currently requires readable digital text to generate an AI analysis.'
                )}
              </p>
              <div className="bg-white/80 border border-amber-300 rounded-xl p-4 text-xs sm:text-sm text-amber-950">
                <span className="font-bold">
                  {t(
                    'notices.howToFix',
                    'What you can do: Ask the issuing office for a digital PDF, or use a PDF where text can be selected with your cursor.'
                  )}
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* Dedicated Notice Explanation Language Selector */}
              <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center space-x-2">
                      <Languages className="w-5 h-5 text-teal-700" />
                      <h3 className="text-base font-extrabold text-[#0F294A]">
                        {t(
                          'notices.explanationLanguage',
                          'Notice Explanation Language'
                        )}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      {t(
                        'notices.explanationLangSubtitle',
                        'Select the language you want this notice explained in. This is separate from your website interface language.'
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {EXPLANATION_LANGUAGES.map((lang) => {
                    const isSelected = selectedExplanationLang === lang.code;
                    const isAvailable =
                      availableLanguages.includes(lang.code) ||
                      Boolean(explanationsByLang[lang.code]);

                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => handleSelectExplanationLanguage(lang.code)}
                        className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all ${
                          isSelected
                            ? 'bg-[#0F294A] text-white border-[#0F294A] shadow-sm ring-2 ring-teal-600/30'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-teal-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-sm">{lang.nativeName}</span>
                        <span
                          className={isSelected ? 'text-slate-300' : 'text-slate-500'}
                        >
                          ({lang.name})
                        </span>
                        {isAvailable && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-teal-600 text-white'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {t('notices.cachedBadge', 'Cached')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center space-x-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  <Info className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                  <span>
                    {t(
                      'notices.explanationLangIndependenceHint',
                      'Notice explanation language is saved independently for each notice.'
                    )}
                  </span>
                </div>
              </div>

              {/* Error banner if mutation failed */}
              {analysisMutation.isError && (
                <div className="bg-red-50 border border-red-300 rounded-xl p-4 text-xs sm:text-sm text-red-900 flex items-start space-x-3">
                  <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">
                      {t('notices.errorAnalyzing', 'Notice analysis failed.')}
                    </span>
                    <p className="mt-1">
                      {getErrorMessage(analysisMutation.error, 'Please try again.')}
                    </p>
                  </div>
                </div>
              )}

              {/* Analysis Loading State */}
              {analysisMutation.isPending ? (
                <div className="bg-white rounded-2xl border-2 border-teal-600/30 p-8 sm:p-12 text-center space-y-6 shadow-xs">
                  <div className="space-y-4 max-w-md mx-auto">
                    <div className="flex items-center justify-center space-x-3 text-teal-800 font-bold text-base">
                      <Loader2 className="w-7 h-7 animate-spin text-teal-700" />
                      <span>
                        {t('notices.generatingInLang', {
                          language: currentLangMeta.nativeName,
                          defaultValue: `Generating explanation in ${currentLangMeta.name}...`,
                        })}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 space-y-1.5 pt-2">
                      <p>• {t('notices.analyzingStep1', 'Reading notice clauses and dates...')}</p>
                      <p>• {t('notices.analyzingStep2', 'Searching verified Indian legal statutes...')}</p>
                      <p>• {t('notices.analyzingStep3', 'Synthesizing simple plain-language explanation...')}</p>
                    </div>
                  </div>
                </div>
              ) : currentExplanation ? (
                /* Analysis Result Component */
                <NoticeAnalysisView
                  analysisData={currentExplanation}
                  selectedLanguage={selectedExplanationLang}
                  relatedDocuments={
                    currentExplanation.related_documents || notice.related_documents || []
                  }
                  onReanalyze={() => handleTriggerAnalysis(true)}
                  isAnalyzing={analysisMutation.isPending}
                />
              ) : (
                /* Call to Action: Explanation not generated yet for this language */
                <div className="bg-white rounded-2xl border-2 border-teal-600/30 p-8 sm:p-12 text-center space-y-6 shadow-xs">
                  <div className="w-16 h-16 rounded-3xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center mx-auto shadow-xs">
                    <Sparkles className="w-8 h-8" />
                  </div>

                  <div className="max-w-xl mx-auto space-y-2">
                    <h2 className="text-2xl font-extrabold text-[#0F294A]">
                      {t('notices.generateInThisLang', {
                        language: currentLangMeta.nativeName,
                        defaultValue: `Generate Explanation in ${currentLangMeta.name}`,
                      })}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {t(
                        'notices.notGeneratedYet',
                        'Explanation in this language is not generated yet.'
                      )}{' '}
                      JANTA-AI will analyze this notice and provide plain-language explanations in{' '}
                      <strong>
                        {currentLangMeta.nativeName} ({currentLangMeta.name})
                      </strong>
                      .
                    </p>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => handleTriggerAnalysis(false)}
                      disabled={analysisMutation.isPending}
                      className="inline-flex items-center space-x-2.5 bg-teal-700 hover:bg-teal-800 text-white font-extrabold px-8 py-4 rounded-xl text-base shadow-sm hover:shadow-md transition-all disabled:opacity-60"
                    >
                      <Sparkles className="w-5 h-5 text-teal-200" />
                      <span>
                        {t('notices.generateInThisLang', {
                          language: currentLangMeta.nativeName,
                          defaultValue: `Generate Simple Explanation (${currentLangMeta.nativeName})`,
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB CONTENT 2: EXTRACTED DOCUMENT TEXT */}
      {activeTab === 'text' && (
        <section className="bg-white rounded-2xl border border-slate-300 p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F294A]">
                {t('notices.tabExtractedText', 'Extracted Document Text')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {notice.extracted_text?.length || 0} {t('notices.characters', 'characters')} extracted from PDF
              </p>
            </div>

            {hasExtractedText && (
              <button
                onClick={handleCopyText}
                className="inline-flex items-center space-x-2 text-xs font-bold px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors self-start sm:self-auto"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">{t('notices.textCopied', 'Copied!')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-500" />
                    <span>{t('notices.copyText', 'Copy Text')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {hasExtractedText ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6 overflow-x-auto max-h-[600px] overflow-y-auto">
              <pre className="text-xs sm:text-sm font-mono text-slate-800 whitespace-pre-wrap leading-relaxed">
                {notice.extracted_text}
              </pre>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-6 text-amber-900 text-xs sm:text-sm space-y-2">
              <div className="flex items-center space-x-2 font-bold text-amber-950">
                <Info className="w-4 h-4 text-amber-700" />
                <span>{t('notices.noTextTitle', 'No Readable Text Found in This Document')}</span>
              </div>
              <p>{t('notices.noTextDesc')}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
