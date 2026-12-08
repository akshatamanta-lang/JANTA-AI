import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  HelpCircle,
  Sparkles,
  Send,
  BookOpen,
  Scale,
  History,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Info,
  Loader2,
  RotateCcw
} from 'lucide-react';
import { askGeneralQuestionApi, getGeneralQAHistoryApi } from '../../api/qa';
import { GeneralQAResponse } from '../../types/qa';
import { normalizeLanguageCode, SUPPORTED_LANGUAGES } from '../../utils/i18n';
import {
  MarkdownRenderer,
  stripMarkdownForPreview,
} from '../../components/common';
import {
  mapLanguageToSpeechLocale,
  stopAllSpeech,
  TextToSpeechControls,
  useSpeechRecognition,
  VoiceInputButton,
  VoiceStatusRegion,
} from '../../components/voice';

export const LegalQAPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();

  // Active Question & Answer State
  const [questionText, setQuestionText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [activeResponse, setActiveResponse] = useState<GeneralQAResponse | null>(null);
  const [activeError, setActiveError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Voice Input Speech-to-Text Integration mapped from current Interface Language
  const currentLangCode = normalizeLanguageCode(i18n.language);
  const speechLocale = mapLanguageToSpeechLocale(currentLangCode);
  const currentLangInfo =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentLangCode) || SUPPORTED_LANGUAGES[0];

  const handleAppendRecognizedSpeech = useCallback((transcript: string) => {
    const cleaned = transcript.trim();
    if (!cleaned) return;
    setValidationError(null);
    setQuestionText((prev) => {
      if (!prev) return cleaned;
      const needsSpace = !/\s$/.test(prev);
      return needsSpace ? `${prev} ${cleaned}` : `${prev}${cleaned}`;
    });
  }, []);

  const {
    isSupported: isVoiceSupported,
    isListening,
    interimTranscript,
    errorType: voiceErrorType,
    startListening,
    stopListening,
    clearError: clearVoiceError,
  } = useSpeechRecognition({
    locale: speechLocale,
    onFinalTranscript: handleAppendRecognizedSpeech,
  });

  // Pagination State for Conversation History
  const [page, setPage] = useState<number>(1);
  const pageSize = 5;

  // Fetch Citizen's Persistent General Legal Q&A History
  const {
    data: historyData,
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    error: historyQueryError,
    refetch: refetchHistory
  } = useQuery({
    queryKey: ['general-qa-history', page, pageSize],
    queryFn: () => getGeneralQAHistoryApi({ page, page_size: pageSize, order: 'desc' }),
  });

  // Handle Form Submission
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    if (isListening) {
      stopListening();
    }

    const trimmedQuestion = questionText.trim();
    if (!trimmedQuestion) {
      setValidationError(t('qa.emptyQuestionError', 'Please enter a legal question before submitting.'));
      return;
    }

    setValidationError(null);
    setActiveError(null);
    clearVoiceError();
    setIsSubmitting(true);

    try {
      const response = await askGeneralQuestionApi({ question: trimmedQuestion });
      setActiveResponse(response);
      setQuestionText('');
      // Invalidate history cache to immediately show new question in history list
      queryClient.invalidateQueries({ queryKey: ['general-qa-history'] });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : t('qa.genericError', 'An error occurred while answering your legal question.');
      setActiveError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keyboard shortcut: Enter to submit, Shift+Enter for new line
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isSubmitting) {
        handleSubmit();
      }
    }
  };

  // View an existing conversation from history in the main panel
  const handleSelectHistoryItem = (item: GeneralQAResponse) => {
    if (isListening) stopListening();
    stopAllSpeech();
    clearVoiceError();
    setActiveResponse(item);
    setActiveError(null);
    setValidationError(null);
    window.scrollTo({ top: 160, behavior: 'smooth' });
  };

  // Reset to ask a new question
  const handleStartNewQuestion = () => {
    if (isListening) stopListening();
    stopAllSpeech();
    clearVoiceError();
    setActiveResponse(null);
    setActiveError(null);
    setValidationError(null);
    setQuestionText('');
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold mb-2">
              <Scale className="w-3.5 h-3.5 text-indigo-600" />
              <span>{t('qa.badge', 'Statutory Legal Q&A')}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F294A]">
              {t('qa.title', 'Ask Indian Legal Questions')}
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
              {t(
                'qa.subtitle',
                'Query Indian statutory acts, penal codes, civil procedures, and consumer protection rights using voice or text.'
              )}
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-1.5 text-xs text-indigo-700 bg-indigo-50 px-3.5 py-2 rounded-xl border border-indigo-200 font-semibold shadow-2xs">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>{t('qa.actsTitle', 'Statutory Acts Available')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Q&A Interactive Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Top Header of the Q&A Panel */}
        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-slate-800 font-bold text-sm sm:text-base">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <span>
              {activeResponse
                ? t('qa.openConversation', 'Conversation Discussion')
                : t('qa.title', 'Ask Indian Legal Questions')}
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Active Error Notice (429 Rate Limit or Server Error) */}
          {activeError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-rose-800 text-sm">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{activeError}</p>
                {activeError.includes('20 questions per minute') && (
                  <p className="text-xs text-rose-700">
                    {t(
                      'qa.rateLimitNotice',
                      'Rate limit reached. You can ask up to 20 questions per minute. Please wait a few moments before trying again.'
                    )}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Validation Notice */}
          {validationError && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center space-x-2.5 text-amber-800 text-sm">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Display Generated Answer if Available */}
          {activeResponse && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Citizen's Question Display */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-[#0F294A] uppercase tracking-wider">
                    {t('qa.citizenQuestion', 'Your Legal Question')}
                  </span>
                  {activeResponse.created_at && (
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{new Date(activeResponse.created_at).toLocaleString()}</span>
                    </span>
                  )}
                </div>
                <p className="text-base font-semibold text-slate-900 leading-relaxed">
                  {activeResponse.question}
                </p>
              </div>

              {/* AI Answer Content */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-indigo-700 uppercase tracking-wider">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>{t('qa.aiAnswerTitle', 'Statutory Legal Explanation')}</span>
                </div>

                <TextToSpeechControls
                  itemId={`qa-${activeResponse.query_id}`}
                  text={activeResponse.answer || ''}
                />

                <div className="p-5 sm:p-6 rounded-xl bg-white border border-indigo-100 shadow-xs min-w-0">
                  <MarkdownRenderer
                    content={activeResponse.answer}
                    onLegalSourceClick={(sourceNum) => {
                      const target =
                        (sourceNum &&
                          document.getElementById(`qa-legal-source-${sourceNum}`)) ||
                        document.getElementById('qa-legal-sources');
                      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                  />
                </div>

                {/* Statutory AI Disclaimer */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5 text-xs text-slate-500 leading-normal">
                  <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    {t(
                      'qa.disclaimer',
                      'Disclaimer: This response is generated by AI for civic legal information based on indexed Indian statutes. It does not constitute formal legal advice or substitute for consultation with a qualified legal advocate.'
                    )}
                  </span>
                </div>
              </div>

              {/* Insufficient Evidence Notice vs. Verified Statutory Citations */}
              {activeResponse.status === 'insufficient_evidence' ||
              !activeResponse.legal_sources ||
              activeResponse.legal_sources.length === 0 ? (
                /* INSUFFICIENT EVIDENCE CALLOUT */
                <div className="p-5 rounded-xl bg-amber-50/70 border border-amber-200 text-amber-900 space-y-2">
                  <div className="flex items-center space-x-2 font-bold text-sm text-amber-900">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{t('qa.noSourcesTitle', 'No Direct Statutory Citations Available')}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">
                    {t(
                      'qa.insufficientEvidenceNotice',
                      'The available legal knowledge base does not contain sufficient statutory provisions to address this query directly. The current knowledge base covers the Motor Vehicles Act 1988, Consumer Protection Act 2019, and Forest Rights Act 2006.'
                    )}
                  </p>
                </div>
              ) : (
                /* VERIFIED STATUTORY CITATIONS LIST */
                <div id="qa-legal-sources" className="space-y-3 pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                      <BookOpen className="w-4 h-4 text-teal-600" />
                      <span>{t('qa.legalSourcesTitle', 'Supporting Legal Sources & Statutory Provisions')}</span>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 font-semibold">
                      {activeResponse.legal_sources.length} {t('qa.sourcesCount', 'Verified Citations')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {activeResponse.legal_sources.map((src, idx) => (
                      <div
                        key={idx}
                        id={`qa-legal-source-${idx + 1}`}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200/60">
                          <span className="font-bold text-[#0F294A] text-sm flex items-center space-x-1.5">
                            <Scale className="w-3.5 h-3.5 text-indigo-600" />
                            <span>{src.document_title}</span>
                          </span>
                          <div className="flex items-center space-x-2">
                            {(src.section_number || src.section) && (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold">
                                {t('qa.sectionLabel', 'Section')}: {src.section_number || src.section}
                              </span>
                            )}
                            {src.page_number && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-700 font-medium">
                                {t('qa.pageLabel', 'Page')}: {src.page_number}
                              </span>
                            )}
                          </div>
                        </div>

                        {(src.extracted_content || src.chunk_text) && (
                          <div className="pt-1 text-slate-600 text-xs italic bg-white p-2.5 rounded-lg border border-slate-200/60 font-mono leading-relaxed">
                            "{src.extracted_content || src.chunk_text}"
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons to Ask Another Question */}
              <div className="pt-4 flex justify-end">
                <button
                  onClick={handleStartNewQuestion}
                  className="px-5 py-2.5 rounded-xl bg-[#0F294A] text-white hover:bg-slate-800 text-xs font-bold shadow-xs transition-colors flex items-center space-x-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('qa.backToNewQuestion', 'Ask Another Question')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Question Input Form (Shown when no active answer, or ready for input) */}
          {!activeResponse && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="legal-question-input"
                    className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
                  >
                    {t('qa.inputLabel', 'Your Legal Question')}
                  </label>
                  <span className="text-[11px] font-medium text-slate-500">
                    {isVoiceSupported
                      ? t('qa.voiceReadyHint', {
                          lang: currentLangInfo.nativeName,
                          locale: speechLocale,
                          defaultValue: 'Voice input: {{lang}} ({{locale}})',
                        })
                      : t('qa.voiceUnsupportedBadge', 'Voice unavailable in this browser')}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-stretch gap-2.5">
                  <textarea
                    id="legal-question-input"
                    rows={4}
                    value={questionText}
                    onChange={(e) => {
                      setQuestionText(e.target.value);
                      if (validationError) setValidationError(null);
                      if (voiceErrorType) clearVoiceError();
                    }}
                    onKeyDown={handleKeyDown}
                    disabled={isSubmitting}
                    placeholder={t(
                      'qa.inputPlaceholder',
                      'Type your legal question here (e.g., What are the rules for vehicle ownership transfer under Motor Vehicles Act? Press Enter to submit)...'
                    )}
                    className="flex-1 min-w-0 w-full rounded-xl border border-slate-300 p-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 transition-all shadow-2xs resize-y disabled:bg-slate-50 disabled:text-slate-400"
                  />

                  <VoiceInputButton
                    isSupported={isVoiceSupported}
                    isListening={isListening}
                    disabled={isSubmitting}
                    speechLocale={speechLocale}
                    languageLabel={currentLangInfo.nativeName}
                    onStart={startListening}
                    onStop={stopListening}
                  />
                </div>
              </div>

              {/* Listening Indicator, Live Transcript Preview, and Voice Error Handling */}
              <VoiceStatusRegion
                isSupported={isVoiceSupported}
                isListening={isListening}
                interimTranscript={interimTranscript}
                errorType={voiceErrorType}
                speechLocale={speechLocale}
                languageLabel={currentLangInfo.nativeName}
                onStop={stopListening}
                onDismissError={clearVoiceError}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-400 flex items-center space-x-1">
                  <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>
                    {t(
                      'qa.enterHint',
                      'Press Enter to submit, Shift + Enter for a new line.'
                    )}
                  </span>
                </p>

                <button
                  type="submit"
                  disabled={isSubmitting || !questionText.trim()}
                  className="inline-flex items-center justify-center space-x-2 px-6 py-3 min-h-[44px] rounded-xl bg-[#0F294A] hover:bg-slate-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t('qa.askingButton', 'Searching Statutory Knowledge Base...')}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{t('qa.askButton', 'Ask Question')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* 3. Persistent Conversation History Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center space-x-2 text-slate-800">
            <History className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-[#0F294A]">
              {t('qa.historyTitle', 'Your Legal Q&A History')}
            </h2>
          </div>
          {historyData && historyData.total > 0 && (
            <span className="text-xs text-slate-500 font-medium">
              {historyData.total} {t('qa.conversationsRecorded', 'conversations recorded')}
            </span>
          )}
        </div>

        {/* History State Handling */}
        {isHistoryLoading ? (
          <div className="p-8 text-center text-slate-400 space-y-2">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-600" />
            <p className="text-xs font-medium">{t('qa.loadingHistory', 'Loading previous legal inquiries...')}</p>
          </div>
        ) : isHistoryError ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>
              {historyQueryError instanceof Error
                ? historyQueryError.message
                : t('qa.historyLoadError', 'Failed to load conversation history.')}
            </span>
            <button
              onClick={() => refetchHistory()}
              className="text-xs font-bold text-rose-700 underline hover:text-rose-900 shrink-0 ml-3"
            >
              {t('qa.retry', 'Retry')}
            </button>
          </div>
        ) : !historyData || historyData.items.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200/60 text-slate-500 space-y-2">
            <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              {t('qa.noHistory', 'No previous questions asked yet. Enter your first legal question above!')}
            </p>
            <p className="text-xs text-slate-400">
              {t(
                'qa.noHistorySubtitle',
                'Your conversations are saved securely and isolated to your verified citizen account.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {historyData.items.map((item) => (
              <div
                key={item.query_id}
                onClick={() => handleSelectHistoryItem(item)}
                className="group p-4 sm:p-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50/80 hover:border-indigo-200 transition-all cursor-pointer space-y-2 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-900 transition-colors line-clamp-2">
                      {item.question}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {stripMarkdownForPreview(item.answer)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0 mt-1" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-400">
                  <div className="flex items-center space-x-2">
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(item.created_at).toLocaleDateString()}</span>
                    </span>
                    {item.status === 'insufficient_evidence' ||
                    !item.legal_sources ||
                    item.legal_sources.length === 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-2xs font-semibold">
                        {t('qa.outOfKnowledgeBase', 'Out of Knowledge Base')}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-2xs font-semibold flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{t('qa.answeredStatus', 'Answered')}</span>
                      </span>
                    )}
                  </div>

                  <span className="text-2xs font-semibold text-slate-500 group-hover:text-indigo-700 transition-colors">
                    {item.legal_sources && item.legal_sources.length > 0
                      ? `${item.legal_sources.length} ${t('qa.citationsCount', 'citations')}`
                      : `0 ${t('qa.citationsCount', 'citations')}`}
                  </span>
                </div>
              </div>
            ))}

            {/* Pagination Controls */}
            {historyData.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{t('qa.paginationPrev', 'Previous')}</span>
                </button>

                <span className="text-slate-500 font-medium">
                  {t('qa.paginationPageOf', { page, total: historyData.total_pages })}
                </span>

                <button
                  onClick={() => setPage((p) => Math.min(p + 1, historyData.total_pages))}
                  disabled={page >= historyData.total_pages}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span>{t('qa.paginationNext', 'Next')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
