import { useCallback, useEffect, useRef, useState } from 'react';
import { SupportedLanguageCode } from '../../utils/i18n';

export type SpeechLocale = 'en-IN' | 'kn-IN' | 'hi-IN';

export type SpeechLifecycleState =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'processing'
  | 'error';

export type SpeechErrorType =
  | 'unsupported'
  | 'permission_denied'
  | 'no_microphone'
  | 'empty_speech'
  | 'network_error'
  | 'language_not_supported'
  | 'start_failed'
  | 'generic';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

const SPEECH_ERROR_MAP: Record<string, SpeechErrorType> = {
  'not-allowed': 'permission_denied',
  'service-not-allowed': 'permission_denied',
  'audio-capture': 'no_microphone',
  'no-speech': 'empty_speech',
  network: 'network_error',
  'language-not-supported': 'language_not_supported',
};

/**
 * Maps the active JANTA-AI interface language ('en' | 'kn' | 'hi')
 * to the corresponding Indian BCP-47 Web Speech recognition locale.
 */
export function mapLanguageToSpeechLocale(langCode: SupportedLanguageCode): SpeechLocale {
  switch (langCode) {
    case 'kn':
      return 'kn-IN';
    case 'hi':
      return 'hi-IN';
    case 'en':
    default:
      return 'en-IN';
  }
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export interface UseSpeechRecognitionOptions {
  locale: SpeechLocale;
  onFinalTranscript: (transcript: string) => void;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  speechState: SpeechLifecycleState;
  isStarting: boolean;
  isListening: boolean;
  isProcessing: boolean;
  interimTranscript: string;
  errorType: SpeechErrorType | null;
  startListening: () => void;
  stopListening: () => void;
  clearError: () => void;
}

/**
 * Custom hook wrapping the native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 * with explicit lifecycle states (`idle`, `starting`, `listening`, `processing`, `error`),
 * duplicate-session and stale-callback guards, safe buffered stop handling, unmount cleanup,
 * and continuous interim preview. Never auto-starts; requires explicit citizen trigger.
 */
export function useSpeechRecognition({
  locale,
  onFinalTranscript,
}: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionConstructor()));
  const [speechState, setSpeechState] = useState<SpeechLifecycleState>('idle');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [errorType, setErrorType] = useState<SpeechErrorType | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const sessionIdRef = useRef<number>(0);
  const isActiveRef = useRef<boolean>(false);
  const manualStopRef = useRef<boolean>(false);
  const suppressEmptyErrorRef = useRef<boolean>(false);
  const hasErrorRef = useRef<boolean>(false);
  const hasFinalResultRef = useRef<boolean>(false);
  const lastFinalIndexRef = useRef<number>(-1);
  const pendingInterimRef = useRef<string>('');
  const stopFallbackTimerRef = useRef<number | null>(null);
  const onFinalTranscriptRef = useRef(onFinalTranscript);

  useEffect(() => {
    onFinalTranscriptRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const clearStopTimer = useCallback(() => {
    if (stopFallbackTimerRef.current !== null) {
      window.clearTimeout(stopFallbackTimerRef.current);
      stopFallbackTimerRef.current = null;
    }
  }, []);

  const stopSessionInternal = useCallback(
    (silentIfEmpty = false) => {
      const instance = recognitionRef.current;
      if (!instance && !isActiveRef.current) return;

      manualStopRef.current = true;
      if (silentIfEmpty) {
        suppressEmptyErrorRef.current = true;
      }

      setIsListening(false);
      setSpeechState('processing');
      clearStopTimer();

      const activeSessionId = sessionIdRef.current;
      stopFallbackTimerRef.current = window.setTimeout(() => {
        if (sessionIdRef.current !== activeSessionId) return;
        isActiveRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');

        const pending = pendingInterimRef.current.trim();
        pendingInterimRef.current = '';
        if (pending) {
          hasFinalResultRef.current = true;
          onFinalTranscriptRef.current(pending);
        }

        if (!hasFinalResultRef.current && !hasErrorRef.current && !suppressEmptyErrorRef.current) {
          setErrorType('empty_speech');
          setSpeechState('error');
        } else {
          setSpeechState('idle');
        }
      }, 2500);

      if (instance) {
        try {
          instance.stop();
        } catch {
          try {
            instance.abort();
          } catch {
            clearStopTimer();
            isActiveRef.current = false;
            recognitionRef.current = null;
            pendingInterimRef.current = '';
            setInterimTranscript('');
            setSpeechState('idle');
          }
        }
      }
    },
    [clearStopTimer]
  );

  const stopListening = useCallback(() => {
    stopSessionInternal(false);
  }, [stopSessionInternal]);

  const clearError = useCallback(() => {
    setErrorType(null);
    setSpeechState((prev) => (prev === 'error' ? 'idle' : prev));
  }, []);

  const startListening = useCallback(() => {
    const Constructor = getSpeechRecognitionConstructor();
    if (!Constructor) {
      setErrorType('unsupported');
      setSpeechState('error');
      return;
    }

    // Prevent simultaneous duplicate recognition sessions
    if (isActiveRef.current || recognitionRef.current) {
      return;
    }

    clearStopTimer();
    sessionIdRef.current += 1;
    const thisSessionId = sessionIdRef.current;

    setErrorType(null);
    setInterimTranscript('');
    setIsListening(false);
    setSpeechState('starting');

    isActiveRef.current = true;
    manualStopRef.current = false;
    suppressEmptyErrorRef.current = false;
    hasErrorRef.current = false;
    hasFinalResultRef.current = false;
    lastFinalIndexRef.current = -1;
    pendingInterimRef.current = '';

    try {
      const recognition = new Constructor();
      recognition.lang = locale;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (sessionIdRef.current !== thisSessionId || manualStopRef.current) return;
        setIsListening(true);
        setSpeechState('listening');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (sessionIdRef.current !== thisSessionId) return;
        const interimChunks: string[] = [];
        const finalChunks: string[] = [];

        const startIdx = Math.max(0, event.resultIndex || 0);
        for (let i = startIdx; i < event.results.length; i++) {
          const result = event.results[i];
          const rawTranscript = result?.[0]?.transcript || '';
          if (!rawTranscript) continue;

          if (result.isFinal) {
            if (i > lastFinalIndexRef.current) {
              lastFinalIndexRef.current = i;
              const trimmed = rawTranscript.trim();
              if (trimmed) {
                hasFinalResultRef.current = true;
                finalChunks.push(trimmed);
              }
            }
          } else {
            interimChunks.push(rawTranscript);
          }
        }

        const interimText = interimChunks.join(' ').trim();
        pendingInterimRef.current = interimText;

        if (finalChunks.length > 0) {
          onFinalTranscriptRef.current(finalChunks.join(' '));
        }
        setInterimTranscript(interimText);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (sessionIdRef.current !== thisSessionId) return;
        const errCode = event?.error || 'generic';
        if (errCode === 'aborted' && manualStopRef.current) {
          return;
        }

        clearStopTimer();
        hasErrorRef.current = true;
        isActiveRef.current = false;
        recognitionRef.current = null;
        pendingInterimRef.current = '';
        setIsListening(false);
        setInterimTranscript('');
        setErrorType(SPEECH_ERROR_MAP[errCode] ?? 'generic');
        setSpeechState('error');
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== thisSessionId) return;
        clearStopTimer();
        isActiveRef.current = false;
        recognitionRef.current = null;
        setIsListening(false);
        setInterimTranscript('');

        // Commit trailing buffered interim text if user manually stopped before engine finalized
        const buffered = pendingInterimRef.current.trim();
        pendingInterimRef.current = '';
        if (manualStopRef.current && buffered && !hasErrorRef.current) {
          hasFinalResultRef.current = true;
          onFinalTranscriptRef.current(buffered);
        }

        if (!hasFinalResultRef.current && !hasErrorRef.current && !suppressEmptyErrorRef.current) {
          setErrorType('empty_speech');
          setSpeechState('error');
        } else if (!hasErrorRef.current) {
          setSpeechState('idle');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      clearStopTimer();
      isActiveRef.current = false;
      recognitionRef.current = null;
      pendingInterimRef.current = '';
      setIsListening(false);
      setInterimTranscript('');
      setErrorType('start_failed');
      setSpeechState('error');
    }
  }, [clearStopTimer, locale]);

  // Stop active recording cleanly if user switches interface or speech language mid-session
  useEffect(() => {
    if (isActiveRef.current || recognitionRef.current) {
      stopSessionInternal(true);
    }
  }, [locale, stopSessionInternal]);

  // Clean up Web Speech API instance and invalidate session callbacks cleanly on unmount
  useEffect(() => {
    return () => {
      clearStopTimer();
      sessionIdRef.current += 1;
      manualStopRef.current = true;
      isActiveRef.current = false;
      pendingInterimRef.current = '';
      const instance = recognitionRef.current;
      if (instance) {
        instance.onstart = null;
        instance.onresult = null;
        instance.onerror = null;
        instance.onend = null;
        try {
          instance.abort();
        } catch {
          // Ignore unmount abort failure
        }
        recognitionRef.current = null;
      }
    };
  }, [clearStopTimer]);

  return {
    isSupported,
    speechState,
    isStarting: speechState === 'starting',
    isListening,
    isProcessing: speechState === 'processing',
    interimTranscript,
    errorType,
    startListening,
    stopListening,
    clearError,
  };
}
