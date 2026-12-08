import React, { useEffect, useId, useRef } from 'react';
import {
  AlertCircle,
  Gauge,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  cleanTextForSpeech,
  TTS_SPEECH_SPEED_OPTIONS,
  TtsErrorType,
  TtsSpeechRate,
  useTextToSpeech,
  UseTextToSpeechResult,
} from './useTextToSpeech';

export interface TextToSpeechControlsProps {
  controller?: UseTextToSpeechResult;
  itemId: string;
  text: string;
  hintLang?: string | null;
  className?: string;
}

const LANGUAGE_NATIVE_LABELS: Record<'en' | 'kn' | 'hi', string> = {
  en: 'English',
  kn: 'ಕನ್ನಡ',
  hi: 'हिन्दी',
};

/**
 * Accessible citizen-friendly Text-to-Speech player toolbar with Listen,
 * Pause, Resume, Stop controls and clear browser voice unavailability notices.
 */
export const TextToSpeechControls: React.FC<TextToSpeechControlsProps> = ({
  controller: externalController,
  itemId,
  text,
  hintLang,
  className = '',
}) => {
  const { t } = useTranslation();
  const speedSelectId = useId();
  const internalController = useTextToSpeech();
  const controller = externalController ?? internalController;

  const {
    isSupported,
    status,
    speechRate,
    setSpeechRate,
    activeItemId,
    activeLocale,
    errorItemId,
    errorType,
    errorLocale,
    getVoiceAvailability,
    speak,
    pause,
    resume,
    stop,
    clearError,
  } = controller;

  const prevIdentityRef = useRef<{ itemId: string; text: string }>({
    itemId,
    text,
  });

  useEffect(() => {
    const prev = prevIdentityRef.current;
    if (prev.itemId !== itemId || prev.text !== text) {
      if (activeItemId === prev.itemId && status !== 'idle') {
        stop();
      }
      if (errorItemId === prev.itemId) {
        clearError();
      }
      prevIdentityRef.current = { itemId, text };
    }
  }, [itemId, text, activeItemId, status, errorItemId, stop, clearError]);

  const cleanedText = cleanTextForSpeech(text);
  const hasSpeakableText = cleanedText.length > 0;
  const availability = getVoiceAvailability(text, hintLang);

  const isThisItemActive = activeItemId === itemId;
  const isPlaying = isThisItemActive && status === 'playing';
  const isPaused = isThisItemActive && status === 'paused';

  const displayLangName = t(
    `tts.langName_${availability.languageCode}`,
    LANGUAGE_NATIVE_LABELS[availability.languageCode]
  );

  const itemHasError = errorItemId === itemId && errorType !== null;
  const errorLangCode: 'en' | 'kn' | 'hi' = errorLocale?.startsWith('kn')
    ? 'kn'
    : errorLocale?.startsWith('hi')
      ? 'hi'
      : 'en';
  const errorLangName = t(
    `tts.langName_${errorLangCode}`,
    LANGUAGE_NATIVE_LABELS[errorLangCode]
  );

  const renderErrorMessage = (type: TtsErrorType): string => {
    switch (type) {
      case 'unsupported':
        return t(
          'tts.unsupportedDesc',
          'Your browser does not support text-to-speech playback. Please read the legal text displayed on screen.'
        );
      case 'empty_text':
        return t(
          'tts.emptyTextDesc',
          'No generated explanation text is available to read aloud yet.'
        );
      case 'voice_unavailable':
        return t('tts.voiceUnavailableDesc', {
          lang: errorLangName,
          locale: errorLocale || availability.locale,
          defaultValue:
            'A {{lang}} ({{locale}}) text-to-speech voice is not available in this browser or device. The written explanation remains visible below.',
        });
      case 'playback_error':
      default:
        return t(
          'tts.playbackErrorDesc',
          'Unable to play voice audio right now. Please check your device audio settings or read the written explanation below.'
        );
    }
  };

  const handleListenClick = () => {
    void speak(itemId, text, hintLang);
  };

  const handleSpeedChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSpeechRate(Number(e.target.value) as TtsSpeechRate);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        {!isPlaying && !isPaused ? (
          <button
            type="button"
            onClick={handleListenClick}
            disabled={!isSupported || !hasSpeakableText}
            aria-label={t('tts.listenAria', {
              lang: displayLangName,
              locale: availability.locale,
              defaultValue: 'Listen in {{lang}} ({{locale}})',
            })}
            title={
              !isSupported
                ? t(
                    'tts.unsupportedTitle',
                    'Voice Playback Unavailable'
                  )
                : !hasSpeakableText
                  ? t(
                      'tts.emptyTextDesc',
                      'No generated explanation text is available to read aloud yet.'
                    )
                  : t('tts.listenAria', {
                      lang: displayLangName,
                      locale: availability.locale,
                      defaultValue: 'Listen in {{lang}} ({{locale}})',
                    })
            }
            className={`inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all min-h-[40px] ${
              !isSupported || !hasSpeakableText
                ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300 shadow-2xs cursor-pointer'
            }`}
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>{t('tts.listen', 'Listen')}</span>
          </button>
        ) : (
          <>
            {isPlaying ? (
              <button
                type="button"
                onClick={pause}
                aria-label={t('tts.pauseAria', 'Pause audio playback')}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 transition-all min-h-[40px] shadow-2xs cursor-pointer"
              >
                <Pause className="w-4 h-4 shrink-0" />
                <span>{t('tts.pause', 'Pause')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={resume}
                aria-label={t('tts.resumeAria', 'Resume audio playback')}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 transition-all min-h-[40px] shadow-2xs cursor-pointer"
              >
                <Play className="w-4 h-4 shrink-0" />
                <span>{t('tts.resume', 'Resume')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={stop}
              aria-label={t('tts.stopAria', 'Stop audio playback')}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border bg-white text-slate-700 border-slate-300 hover:bg-slate-100 transition-all min-h-[40px] shadow-2xs cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>{t('tts.stop', 'Stop')}</span>
            </button>
          </>
        )}

        {/* Shared Playback Speed Selector */}
        <div
          className={`inline-flex items-center space-x-1.5 px-2.5 rounded-xl border min-h-[40px] transition-colors shadow-2xs ${
            !isSupported
              ? 'bg-slate-100 border-slate-200 text-slate-400'
              : speechRate !== 1.0
                ? 'bg-indigo-50/60 border-indigo-200 text-[#0F294A]'
                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
          }`}
        >
          <Gauge
            className={`w-3.5 h-3.5 shrink-0 ${
              !isSupported
                ? 'text-slate-400'
                : speechRate !== 1.0
                  ? 'text-indigo-600'
                  : 'text-slate-500'
            }`}
            aria-hidden="true"
          />
          <label
            htmlFor={speedSelectId}
            className="text-[11px] font-semibold text-slate-600 shrink-0 select-none"
          >
            {t('tts.speedLabel', 'Speed')}:
          </label>
          <select
            id={speedSelectId}
            value={String(speechRate)}
            onChange={handleSpeedChange}
            disabled={!isSupported}
            aria-label={t('tts.speedAria', 'Select playback speed')}
            className="bg-transparent text-xs font-bold text-[#0F294A] focus:outline-hidden cursor-pointer disabled:text-slate-400 disabled:cursor-not-allowed py-1 pr-0.5"
          >
            {TTS_SPEECH_SPEED_OPTIONS.map((option) => (
              <option key={option.storageValue} value={String(option.value)}>
                {t(option.labelKey, option.defaultLabel)}
              </option>
            ))}
          </select>
        </div>

        {/* Detected speech locale indicator / active playback state */}
        {isPlaying || isPaused ? (
          <span
            role="status"
            aria-live="polite"
            className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
              isPlaying
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {isPlaying && (
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
            )}
            <span>
              {isPlaying
                ? t('tts.speakingLabel', {
                    lang: displayLangName,
                    locale: activeLocale || availability.locale,
                    defaultValue: 'Reading aloud in {{lang}} ({{locale}})',
                  })
                : t('tts.pausedLabel', {
                    lang: displayLangName,
                    locale: activeLocale || availability.locale,
                    defaultValue: 'Paused ({{lang}}, {{locale}})',
                  })}
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
            {t('tts.readyLocaleHint', {
              lang: displayLangName,
              locale: availability.locale,
              defaultValue: 'Audio: {{lang}} ({{locale}})',
            })}
          </span>
        )}
      </div>

      {!isSupported && (
        <div
          role="status"
          className="flex items-start space-x-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700"
        >
          <AlertCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>{renderErrorMessage('unsupported')}</span>
        </div>
      )}

      {itemHasError && errorType && (
        <div
          role="alert"
          className="flex items-start justify-between space-x-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900"
        >
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{renderErrorMessage(errorType)}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            aria-label={t('tts.dismissError', 'Dismiss audio notice')}
            className="text-amber-700 hover:text-amber-900 p-0.5 rounded-md cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
