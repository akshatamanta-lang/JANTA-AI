import { useCallback, useEffect, useRef, useState } from 'react';
import { SupportedLanguageCode } from '../../utils/i18n';
import { mapLanguageToSpeechLocale, SpeechLocale } from './useSpeechRecognition';

export type TtsStatus = 'idle' | 'playing' | 'paused';

export type TtsErrorType =
  | 'unsupported'
  | 'empty_text'
  | 'voice_unavailable'
  | 'playback_error';

export type TtsSpeechRate = 0.75 | 0.9 | 1.0 | 1.25 | 1.5;

export interface TtsSpeechSpeedOption {
  value: TtsSpeechRate;
  storageValue: string;
  labelKey: string;
  defaultLabel: string;
}

export const DEFAULT_TTS_SPEECH_RATE: TtsSpeechRate = 1.0;

export const TTS_SPEED_STORAGE_KEY = 'janta_tts_speech_rate';

export const TTS_SPEECH_SPEED_OPTIONS: readonly TtsSpeechSpeedOption[] = [
  {
    value: 0.75,
    storageValue: '0.75',
    labelKey: 'tts.speedOption_0_75',
    defaultLabel: '0.75x – Slow',
  },
  {
    value: 0.9,
    storageValue: '0.9',
    labelKey: 'tts.speedOption_0_9',
    defaultLabel: '0.9x – Slightly Slow',
  },
  {
    value: 1.0,
    storageValue: '1.0',
    labelKey: 'tts.speedOption_1_0',
    defaultLabel: '1.0x – Normal',
  },
  {
    value: 1.25,
    storageValue: '1.25',
    labelKey: 'tts.speedOption_1_25',
    defaultLabel: '1.25x – Fast',
  },
  {
    value: 1.5,
    storageValue: '1.5',
    labelKey: 'tts.speedOption_1_5',
    defaultLabel: '1.5x – Faster',
  },
];

export interface VoiceAvailabilityInfo {
  locale: SpeechLocale;
  languageCode: SupportedLanguageCode;
  voicesLoaded: boolean;
  available: boolean;
  voice: SpeechSynthesisVoice | null;
}

export interface UseTextToSpeechResult {
  isSupported: boolean;
  status: TtsStatus;
  speechRate: TtsSpeechRate;
  setSpeechRate: (rate: TtsSpeechRate | number) => void;
  activeItemId: string | null;
  activeLocale: SpeechLocale | null;
  errorItemId: string | null;
  errorType: TtsErrorType | null;
  errorLocale: SpeechLocale | null;
  voicesLoaded: boolean;
  availableVoices: SpeechSynthesisVoice[];
  getVoiceAvailability: (
    text: string,
    hintLang?: string | null
  ) => VoiceAvailabilityInfo;
  speak: (
    itemId: string,
    rawText: string,
    hintLang?: string | null
  ) => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  clearError: () => void;
}

const MAX_CHUNK_CHARS = 220;

// Active hook cancellation listeners ensure only one playback runs app-wide.
const activeStopListeners = new Set<() => void>();

/**
 * Validate raw input or stored localStorage values against supported TTS speeds.
 */
export function validateSpeechRate(raw: unknown): TtsSpeechRate {
  if (raw === null || raw === undefined) {
    return DEFAULT_TTS_SPEECH_RATE;
  }
  const numeric =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw.trim())
        : Number.NaN;
  if (!Number.isFinite(numeric)) {
    return DEFAULT_TTS_SPEECH_RATE;
  }
  const matched = TTS_SPEECH_SPEED_OPTIONS.find((opt) => opt.value === numeric);
  return matched ? matched.value : DEFAULT_TTS_SPEECH_RATE;
}

function loadStoredSpeechRate(): TtsSpeechRate {
  if (typeof window === 'undefined') {
    return DEFAULT_TTS_SPEECH_RATE;
  }
  try {
    return validateSpeechRate(window.localStorage.getItem(TTS_SPEED_STORAGE_KEY));
  } catch {
    return DEFAULT_TTS_SPEECH_RATE;
  }
}

let sharedSpeechRate: TtsSpeechRate = loadStoredSpeechRate();
const speedChangeListeners = new Set<(rate: TtsSpeechRate) => void>();

function persistSpeechRate(rate: TtsSpeechRate): void {
  if (typeof window === 'undefined') return;
  try {
    const matched = TTS_SPEECH_SPEED_OPTIONS.find((opt) => opt.value === rate);
    window.localStorage.setItem(
      TTS_SPEED_STORAGE_KEY,
      matched ? matched.storageValue : '1.0'
    );
  } catch {
    // Ignore storage quota or restricted-context errors.
  }
}

export function setSharedSpeechRate(rawRate: unknown): TtsSpeechRate {
  const validated = validateSpeechRate(rawRate);
  sharedSpeechRate = validated;
  persistSpeechRate(validated);
  speedChangeListeners.forEach((listener) => listener(validated));
  return validated;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== TTS_SPEED_STORAGE_KEY) return;
    const synced = validateSpeechRate(event.newValue);
    sharedSpeechRate = synced;
    speedChangeListeners.forEach((listener) => listener(synced));
  });
}

/**
 * Stop any active speechSynthesis playback and reset all mounted TTS controls.
 */
export function stopAllSpeech(): void {
  activeStopListeners.forEach((listener) => listener());
  const api = getSpeechSynthesisApi();
  if (!api) return;
  try {
    api.cancel();
  } catch {
    // Ignore browser speechSynthesis cancel errors during global stop.
  }
}

function normalizeBcp47(tag: string | undefined | null): string {
  return (tag || '').replace(/_/g, '-').trim().toLowerCase();
}

/**
 * Determine the spoken language from the actual text script so TTS never reads
 * Kannada, Hindi, or English responses in the wrong UI language.
 */
export function detectResponseSpeechLanguage(
  text: string,
  hintLang?: string | null
): SupportedLanguageCode {
  const trimmed = (text || '').trim();
  const kannadaCount = (trimmed.match(/[\u0C80-\u0CFF]/g) || []).length;
  const devanagariCount = (trimmed.match(/[\u0900-\u097F]/g) || []).length;

  if (kannadaCount >= 2 && kannadaCount >= devanagariCount) {
    return 'kn';
  }
  if (devanagariCount >= 2 && devanagariCount > kannadaCount) {
    return 'hi';
  }
  if (/[A-Za-z]{2,}/.test(trimmed)) {
    return 'en';
  }
  if (hintLang) {
    const lower = hintLang.toLowerCase();
    if (lower.startsWith('kn')) return 'kn';
    if (lower.startsWith('hi')) return 'hi';
    if (lower.startsWith('en')) return 'en';
  }
  return 'en';
}

/**
 * Strip markdown formatting and normalize line breaks into natural pauses
 * for clearer browser text-to-speech pronunciation.
 */
export function cleanTextForSpeech(rawText: string): string {
  if (!rawText) return '';

  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s*[-*•]+\s+/, '')
        .replace(/^\s*>\s?/, '')
        .replace(/^(?:\s*\|)?(?:\s*:?-{2,}:?\s*\|?)+\s*$/, '')
        .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
        .replace(/\s*\|\s*/g, ', ')
        .replace(/[*_`~]+/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^\s*[-=]{3,}\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  if (lines.length === 0) {
    return '';
  }

  return lines
    .map((line) =>
      /[.?!।,:;]$/.test(line) ? line : `${line}.`
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Split long responses at sentence and clause boundaries to avoid Chromium's
 * long-utterance silent stall bug and keep Pause/Resume responsive.
 */
function splitSpeechChunks(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];

  const sentenceParts = normalized.split(/(?<=[.?!।;])\s+/);
  const chunks: string[] = [];
  let buffer = '';

  const pushOversizedPart = (part: string) => {
    const words = part.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > MAX_CHUNK_CHARS && current) {
        chunks.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) {
      chunks.push(current);
    }
  };

  for (const part of sentenceParts) {
    const cleanPart = part.trim();
    if (!cleanPart) continue;

    if (cleanPart.length > MAX_CHUNK_CHARS) {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      const subParts = cleanPart.split(/(?<=,)\s+/);
      for (const sub of subParts) {
        const cleanSub = sub.trim();
        if (!cleanSub) continue;
        if (cleanSub.length > MAX_CHUNK_CHARS) {
          if (buffer) {
            chunks.push(buffer);
            buffer = '';
          }
          pushOversizedPart(cleanSub);
        } else {
          const candidate = buffer ? `${buffer} ${cleanSub}` : cleanSub;
          if (candidate.length > MAX_CHUNK_CHARS && buffer) {
            chunks.push(buffer);
            buffer = cleanSub;
          } else {
            buffer = candidate;
          }
        }
      }
      continue;
    }

    const candidate = buffer ? `${buffer} ${cleanPart}` : cleanPart;
    if (candidate.length > MAX_CHUNK_CHARS && buffer) {
      chunks.push(buffer);
      buffer = cleanPart;
    } else {
      buffer = candidate;
    }
  }

  if (buffer) {
    chunks.push(buffer);
  }

  return chunks;
}

/**
 * Find the best browser voice for the exact target language without ever
 * falling back to another language (e.g. English for Kannada or Hindi).
 */
export function findMatchingVoice(
  voices: SpeechSynthesisVoice[],
  locale: SpeechLocale
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const targetFull = normalizeBcp47(locale);
  const targetLang = targetFull.split('-')[0];

  const exactMatches = voices.filter(
    (v) => normalizeBcp47(v.lang) === targetFull
  );
  if (exactMatches.length > 0) {
    return exactMatches.find((v) => v.localService) || exactMatches[0];
  }

  const sameLanguageMatches = voices.filter((v) => {
    const normalized = normalizeBcp47(v.lang);
    return normalized === targetLang || normalized.startsWith(`${targetLang}-`);
  });

  if (sameLanguageMatches.length > 0) {
    return (
      sameLanguageMatches.find((v) => v.localService) || sameLanguageMatches[0]
    );
  }

  return null;
}

function getSpeechSynthesisApi(): SpeechSynthesis | null {
  if (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  ) {
    return window.speechSynthesis;
  }
  return null;
}

/**
 * Reusable browser Text-to-Speech controller using window.speechSynthesis.
 */
export function useTextToSpeech(): UseTextToSpeechResult {
  const synth = getSpeechSynthesisApi();
  const isSupported = synth !== null;

  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    () => (synth ? synth.getVoices() : [])
  );
  const [voicesLoaded, setVoicesLoaded] = useState<boolean>(
    () => (synth ? synth.getVoices().length > 0 : false)
  );
  const [status, setStatus] = useState<TtsStatus>('idle');
  const [speechRate, setSpeechRateState] = useState<TtsSpeechRate>(() => sharedSpeechRate);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeLocale, setActiveLocale] = useState<SpeechLocale | null>(null);
  const [errorItemId, setErrorItemId] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<TtsErrorType | null>(null);
  const [errorLocale, setErrorLocale] = useState<SpeechLocale | null>(null);

  const playbackTokenRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  const statusRef = useRef<TtsStatus>('idle');
  const speechRateRef = useRef<TtsSpeechRate>(sharedSpeechRate);
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const refreshVoices = useCallback((): SpeechSynthesisVoice[] => {
    const api = getSpeechSynthesisApi();
    if (!api) return [];
    const list = api.getVoices();
    if (mountedRef.current) {
      setAvailableVoices(list);
      if (list.length > 0) {
        setVoicesLoaded(true);
      }
    }
    return list;
  }, []);

  const waitForVoicesIfEmpty = useCallback(async (): Promise<SpeechSynthesisVoice[]> => {
    const initial = refreshVoices();
    if (initial.length > 0) return initial;

    const api = getSpeechSynthesisApi();
    if (!api) return [];

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        api.removeEventListener?.('voiceschanged', handleVoicesChanged);
        window.clearTimeout(timerId);
        resolve(refreshVoices());
      };

      const handleVoicesChanged = () => {
        if (api.getVoices().length > 0) {
          finish();
        }
      };

      api.addEventListener?.('voiceschanged', handleVoicesChanged);
      const timerId = window.setTimeout(finish, 500);
    });
  }, [refreshVoices]);

  const resetLocalState = useCallback((clearErrors = false) => {
    playbackTokenRef.current += 1;
    currentUtteranceRef.current = null;
    if (!mountedRef.current) return;
    setStatus('idle');
    setActiveItemId(null);
    setActiveLocale(null);
    if (clearErrors) {
      setErrorItemId(null);
      setErrorType(null);
      setErrorLocale(null);
    }
  }, []);

  const stop = useCallback(() => {
    resetLocalState();
    const api = getSpeechSynthesisApi();
    if (!api) return;
    try {
      api.cancel();
    } catch {
      // Ignore browser speechSynthesis cancel errors during cleanup.
    }
  }, [resetLocalState]);

  const clearError = useCallback(() => {
    setErrorItemId(null);
    setErrorType(null);
    setErrorLocale(null);
  }, []);

  const failWithError = useCallback(
    (itemId: string, type: TtsErrorType, locale: SpeechLocale) => {
      currentUtteranceRef.current = null;
      if (!mountedRef.current) return;
      setErrorItemId(itemId);
      setErrorType(type);
      setErrorLocale(locale);
      setStatus('idle');
      setActiveItemId(null);
      setActiveLocale(null);
    },
    []
  );

  useEffect(() => {
    mountedRef.current = true;
    const stopThisHook = () => {
      resetLocalState(true);
    };
    const handleSpeedChange = (nextRate: TtsSpeechRate) => {
      speechRateRef.current = nextRate;
      if (currentUtteranceRef.current) {
        try {
          currentUtteranceRef.current.rate = nextRate;
        } catch {
          // Browsers may ignore mid-utterance rate edits; subsequent chunks read speechRateRef.current.
        }
      }
      if (mountedRef.current) {
        setSpeechRateState(nextRate);
      }
    };

    activeStopListeners.add(stopThisHook);
    speedChangeListeners.add(handleSpeedChange);
    handleSpeedChange(sharedSpeechRate);

    const api = getSpeechSynthesisApi();
    const handleVoicesChanged = () => {
      refreshVoices();
    };

    if (api) {
      refreshVoices();
      api.addEventListener?.('voiceschanged', handleVoicesChanged);
    }

    return () => {
      mountedRef.current = false;
      activeStopListeners.delete(stopThisHook);
      speedChangeListeners.delete(handleSpeedChange);
      if (api) {
        api.removeEventListener?.('voiceschanged', handleVoicesChanged);
        if (statusRef.current !== 'idle') {
          try {
            api.cancel();
          } catch {
            // Ignore cleanup errors.
          }
        }
      }
    };
  }, [refreshVoices, resetLocalState]);

  const getVoiceAvailability = useCallback(
    (text: string, hintLang?: string | null): VoiceAvailabilityInfo => {
      const languageCode = detectResponseSpeechLanguage(text, hintLang);
      const locale = mapLanguageToSpeechLocale(languageCode);
      const voice = findMatchingVoice(availableVoices, locale);
      return {
        locale,
        languageCode,
        voicesLoaded,
        available: voice !== null,
        voice,
      };
    },
    [availableVoices, voicesLoaded]
  );

  const speak = useCallback(
    async (itemId: string, rawText: string, hintLang?: string | null) => {
      const api = getSpeechSynthesisApi();
      const targetLang = detectResponseSpeechLanguage(rawText, hintLang);
      const targetLocale = mapLanguageToSpeechLocale(targetLang);

      // Cancel any active playback globally before starting new speech.
      activeStopListeners.forEach((listener) => listener());
      let didCancelExisting = false;
      if (api && (api.speaking || api.pending || api.paused)) {
        didCancelExisting = true;
        try {
          api.cancel();
        } catch {
          // Ignore cancel error prior to new utterance.
        }
      }

      if (!api) {
        failWithError(itemId, 'unsupported', targetLocale);
        return;
      }

      const cleanedText = cleanTextForSpeech(rawText);
      if (!cleanedText) {
        failWithError(itemId, 'empty_text', targetLocale);
        return;
      }

      const generationToken = playbackTokenRef.current + 1;
      playbackTokenRef.current = generationToken;
      setErrorItemId(null);
      setErrorType(null);
      setErrorLocale(null);

      const voices = await waitForVoicesIfEmpty();
      if (!mountedRef.current || playbackTokenRef.current !== generationToken) {
        return;
      }

      // Let Chromium flush an interrupted previous queue cleanly before speak().
      if (didCancelExisting) {
        await new Promise((resolve) => window.setTimeout(resolve, 40));
        if (!mountedRef.current || playbackTokenRef.current !== generationToken) {
          return;
        }
      }

      setVoicesLoaded(true);
      const matchedVoice = findMatchingVoice(voices, targetLocale);

      if (!matchedVoice) {
        failWithError(itemId, 'voice_unavailable', targetLocale);
        return;
      }

      const chunks = splitSpeechChunks(cleanedText);
      if (chunks.length === 0) {
        failWithError(itemId, 'empty_text', targetLocale);
        return;
      }

      setActiveItemId(itemId);
      setActiveLocale(targetLocale);
      setStatus('playing');

      const speakChunkAtIndex = (chunkIndex: number, retriedStart = false) => {
        if (!mountedRef.current || playbackTokenRef.current !== generationToken) {
          return;
        }
        if (chunkIndex >= chunks.length) {
          currentUtteranceRef.current = null;
          setStatus('idle');
          setActiveItemId(null);
          setActiveLocale(null);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[chunkIndex]);
        currentUtteranceRef.current = utterance;
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang || targetLocale;
        utterance.rate = speechRateRef.current;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (
            !mountedRef.current ||
            playbackTokenRef.current !== generationToken
          ) {
            return;
          }
          speakChunkAtIndex(chunkIndex + 1);
        };

        utterance.onerror = (event) => {
          if (
            !mountedRef.current ||
            playbackTokenRef.current !== generationToken
          ) {
            return;
          }
          const code = (event as SpeechSynthesisErrorEvent).error;
          if (
            (code === 'canceled' || code === 'interrupted') &&
            !retriedStart &&
            chunkIndex === 0
          ) {
            window.setTimeout(() => {
              speakChunkAtIndex(0, true);
            }, 60);
            return;
          }
          failWithError(itemId, 'playback_error', targetLocale);
        };

        try {
          api.speak(utterance);
        } catch {
          if (
            mountedRef.current &&
            playbackTokenRef.current === generationToken
          ) {
            failWithError(itemId, 'playback_error', targetLocale);
          }
        }
      };

      speakChunkAtIndex(0);
    },
    [failWithError, waitForVoicesIfEmpty]
  );

  const pause = useCallback(() => {
    const api = getSpeechSynthesisApi();
    if (!api || statusRef.current !== 'playing') return;
    try {
      api.pause();
      if (mountedRef.current) {
        setStatus('paused');
      }
    } catch {
      // Ignore pause errors if synthesis already finished.
    }
  }, []);

  const resume = useCallback(() => {
    const api = getSpeechSynthesisApi();
    if (!api || statusRef.current !== 'paused') return;
    try {
      api.resume();
      if (mountedRef.current) {
        setStatus('playing');
      }
    } catch {
      // Ignore resume errors.
    }
  }, []);

  const setSpeechRate = useCallback((nextRate: TtsSpeechRate | number) => {
    setSharedSpeechRate(nextRate);
  }, []);

  return {
    isSupported,
    status,
    speechRate,
    setSpeechRate,
    activeItemId,
    activeLocale,
    errorItemId,
    errorType,
    errorLocale,
    voicesLoaded,
    availableVoices,
    getVoiceAvailability,
    speak,
    pause,
    resume,
    stop,
    clearError,
  };
}
