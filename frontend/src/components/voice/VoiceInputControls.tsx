import React from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Square, AlertCircle, Info, X, Loader2 } from 'lucide-react';
import { SpeechErrorType, SpeechLifecycleState, SpeechLocale } from './useSpeechRecognition';

interface VoiceInputButtonProps {
  isSupported: boolean;
  isListening: boolean;
  speechState?: SpeechLifecycleState;
  disabled?: boolean;
  speechLocale: SpeechLocale;
  languageLabel: string;
  onStart: () => void;
  onStop: () => void;
}

const VOICE_ERROR_TRANSLATION_MAP: Record<
  SpeechErrorType,
  { key: string; defaultText: string; severity: 'info' | 'warning' | 'error' }
> = {
  unsupported: {
    key: 'qa.voiceErrorUnsupported',
    defaultText:
      'Voice input is not supported in this browser. You can type your legal question directly or use Google Chrome / Microsoft Edge.',
    severity: 'warning',
  },
  permission_denied: {
    key: 'qa.voiceErrorPermissionDenied',
    defaultText:
      'Microphone access was denied. Please allow microphone permission in your browser settings and try again, or type your question.',
    severity: 'error',
  },
  no_microphone: {
    key: 'qa.voiceErrorNoMicrophone',
    defaultText:
      'No working microphone device was detected. Please connect or enable a microphone, or type your question directly.',
    severity: 'error',
  },
  empty_speech: {
    key: 'qa.voiceErrorEmptySpeech',
    defaultText:
      'No speech was recognized. Please speak clearly closer to your microphone and try again.',
    severity: 'warning',
  },
  network_error: {
    key: 'qa.voiceErrorNetwork',
    defaultText:
      'Speech recognition service encountered a network issue. Please check your connection or type your question.',
    severity: 'error',
  },
  language_not_supported: {
    key: 'qa.voiceErrorLanguageUnsupported',
    defaultText:
      'The selected voice recognition language is not supported by your browser speech engine. Please type your question or switch language.',
    severity: 'warning',
  },
  start_failed: {
    key: 'qa.voiceErrorStartFailed',
    defaultText:
      'Unable to start voice recording right now. Please try again or type your question.',
    severity: 'error',
  },
  generic: {
    key: 'qa.voiceErrorGeneric',
    defaultText:
      'Voice recognition encountered an unexpected issue. Please try again or type your legal question.',
    severity: 'error',
  },
};

/**
 * Accessible start/stop microphone button placed beside the legal question textarea.
 * Enforces >= 44px touch target dimensions and explicit start/stop toggling.
 */
export const VoiceInputButton: React.FC<VoiceInputButtonProps> = ({
  isSupported,
  isListening,
  speechState,
  disabled = false,
  speechLocale,
  languageLabel,
  onStart,
  onStop,
}) => {
  const { t } = useTranslation();

  const effectiveState: SpeechLifecycleState =
    speechState ?? (isListening ? 'listening' : 'idle');
  const isStarting = effectiveState === 'starting';
  const isProcessing = effectiveState === 'processing';
  const isActiveListening = effectiveState === 'listening';
  const isBusy = isStarting || isProcessing;

  const handleClick = () => {
    if (!isSupported || disabled || isBusy) return;
    if (isActiveListening) {
      onStop();
    } else {
      onStart();
    }
  };

  const ariaLabel = !isSupported
    ? t('qa.voiceUnsupportedBtnAria', 'Voice input not supported in this browser')
    : isStarting
    ? t('qa.voiceStartingShort', 'Starting...')
    : isProcessing
    ? t('qa.voiceProcessingShort', 'Processing...')
    : isActiveListening
    ? t('qa.voiceStopAria', {
        defaultValue: 'Stop voice recording',
      })
    : t('qa.voiceStartAria', {
        lang: languageLabel,
        locale: speechLocale,
        defaultValue: 'Start voice question input in {{lang}} ({{locale}})',
      });

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!isSupported || disabled || isBusy}
      aria-pressed={isActiveListening}
      aria-busy={isBusy}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`min-w-[48px] min-h-[48px] sm:w-28 shrink-0 flex flex-row sm:flex-col items-center justify-center gap-2 sm:gap-1.5 px-4 py-2.5 rounded-xl border font-bold text-xs transition-all shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-offset-1 ${
        !isSupported
          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
          : isActiveListening
          ? 'bg-rose-50 border-rose-400 text-rose-700 hover:bg-rose-100 focus:ring-rose-500 animate-pulse'
          : isBusy
          ? 'bg-amber-50 border-amber-300 text-amber-800 cursor-wait'
          : 'bg-indigo-50/70 border-indigo-200 text-[#0F294A] hover:bg-indigo-100 hover:border-indigo-300 focus:ring-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed'
      }`}
    >
      {isStarting ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-amber-700" />
          <span>{t('qa.voiceStartingShort', 'Starting...')}</span>
        </>
      ) : isProcessing ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-indigo-700" />
          <span>{t('qa.voiceProcessingShort', 'Processing...')}</span>
        </>
      ) : isActiveListening ? (
        <>
          <div className="relative flex items-center justify-center">
            <Square className="w-4 h-4 fill-rose-600 text-rose-600" />
          </div>
          <span>{t('qa.voiceStopShort', 'Stop')}</span>
        </>
      ) : (
        <>
          <Mic className={`w-5 h-5 ${!isSupported ? 'text-slate-400' : 'text-indigo-700'}`} />
          <span>{t('qa.voiceStartShort', 'Speak')}</span>
        </>
      )}
    </button>
  );
};

interface VoiceStatusRegionProps {
  isSupported: boolean;
  isListening: boolean;
  speechState?: SpeechLifecycleState;
  interimTranscript: string;
  errorType: SpeechErrorType | null;
  speechLocale: SpeechLocale;
  languageLabel: string;
  waitingHintText?: string;
  onStop: () => void;
  onDismissError: () => void;
}

/**
 * Accessible live region displaying starting, active recording/listening,
 * speech processing, interim transcript preview, browser support warning, or errors.
 */
export const VoiceStatusRegion: React.FC<VoiceStatusRegionProps> = ({
  isSupported,
  isListening,
  speechState,
  interimTranscript,
  errorType,
  speechLocale,
  languageLabel,
  waitingHintText,
  onStop,
  onDismissError,
}) => {
  const { t } = useTranslation();

  const effectiveState: SpeechLifecycleState =
    speechState ?? (isListening ? 'listening' : errorType ? 'error' : 'idle');

  // If browser lacks Web Speech API support, show static guidance callout
  const activeErrorKey: SpeechErrorType | null = !isSupported ? 'unsupported' : errorType;
  const errorConfig = activeErrorKey ? VOICE_ERROR_TRANSLATION_MAP[activeErrorKey] : null;

  return (
    <div className="space-y-2">
      {/* Microphone Initialization Indicator */}
      {effectiveState === 'starting' && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 flex items-center space-x-2.5 text-xs font-semibold"
        >
          <Loader2 className="w-4 h-4 animate-spin text-amber-700 shrink-0" />
          <span>
            {t('qa.voiceStartingStatus', {
              lang: languageLabel,
              locale: speechLocale,
              defaultValue: 'Starting microphone in {{lang}} ({{locale}})...',
            })}
          </span>
        </div>
      )}

      {/* Live Recording & Listening Banner + Interim Transcript Preview */}
      {effectiveState === 'listening' && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 sm:p-4 rounded-xl bg-rose-50/80 border border-rose-200 text-rose-900 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2 text-xs font-bold text-rose-800">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-600" />
              </span>
              <span>
                {t('qa.voiceListeningStatus', {
                  lang: languageLabel,
                  locale: speechLocale,
                  defaultValue: 'Recording & listening in {{lang}} ({{locale}})... Speak clearly.',
                })}
              </span>
            </div>

            <button
              type="button"
              onClick={onStop}
              className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-bold transition-colors flex items-center space-x-1.5"
            >
              <Square className="w-3 h-3 fill-rose-600 text-rose-600" />
              <span>{t('qa.voiceStopRecording', 'Stop Recording')}</span>
            </button>
          </div>

          <div className="text-xs text-slate-700 bg-white/90 border border-rose-100 rounded-lg px-3 py-2 min-h-[34px] flex items-center">
            {interimTranscript ? (
              <span className="italic text-slate-800">{interimTranscript}</span>
            ) : (
              <span className="text-slate-400">
                {waitingHintText ||
                  t(
                    'qa.voiceInterimWaiting',
                    'Speak your legal question. Recognized words will appear above so you can review and edit before submitting.'
                  )}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Post-Stop Recognition Finalization Indicator */}
      {effectiveState === 'processing' && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-900 space-y-2 text-xs"
        >
          <div className="flex items-center space-x-2.5 font-semibold">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-700 shrink-0" />
            <span>
              {t('qa.voiceProcessingStatus', {
                lang: languageLabel,
                locale: speechLocale,
                defaultValue: 'Processing recognized speech in {{lang}} ({{locale}})...',
              })}
            </span>
          </div>
          {interimTranscript && (
            <div className="text-xs text-slate-700 bg-white/90 border border-indigo-100 rounded-lg px-3 py-2 italic">
              {interimTranscript}
            </div>
          )}
        </div>
      )}

      {/* Voice Error or Browser Unsupported Alert */}
      {effectiveState !== 'starting' &&
        effectiveState !== 'listening' &&
        effectiveState !== 'processing' &&
        errorConfig && (
        <div
          role="alert"
          aria-live="assertive"
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-3 ${
            errorConfig.severity === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start space-x-2.5">
            {errorConfig.severity === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{t(errorConfig.key, errorConfig.defaultText)}</span>
          </div>

          {isSupported && (
            <button
              type="button"
              onClick={onDismissError}
              aria-label={t('qa.dismissNotice', 'Dismiss voice notice')}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-black/5 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
